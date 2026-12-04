import { dirname } from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'
import { viewPage } from '../nick-views/nick-views'
import { UnknownImageError } from '../pad-images/pad-images'
import {
  exportJobPadName,
  exportJobScratchPad,
  removeTemporaryHomes,
  temporaryHome,
  writeFileInPad,
} from '../scratch-pad-folder/scratch-pad-folder-fixtures'
import { type ScratchPadFolder } from '../scratch-pad-folder/scratch-pad-folder'
import { getFrom, startedServer } from './local-server-fixtures'
import { respondToApiRequest, type ApiResponse } from './scratch-pad-api'

const padApi = `/api/scratch-pads/${exportJobPadName}`
const board = 'the bytes of the board'

afterEach(() => {
  removeTemporaryHomes()
})

function padWithImage(): ScratchPadFolder {
  const folder: ScratchPadFolder = exportJobScratchPad(temporaryHome())
  folder.writeImageFile('board.png', Buffer.from(board))
  writeFileInPad(
    folder,
    'pages/retry-policy.md',
    '# Retry policy\n\n![The board](images/board.png)\n',
  )
  return folder
}

function imageResponse(folder: ScratchPadFolder, file: string): ApiResponse {
  return respondToApiRequest({
    home: dirname(folder.path),
    method: 'GET',
    path: `${padApi}/images/${file}`,
    body: '',
  })
}

describe('respondToApiRequest for the images', () => {
  it('returns the bytes of an image in the images folder with the content type of the file', () => {
    expect(imageResponse(padWithImage(), 'board.png')).toStrictEqual({
      kind: 'image',
      contentType: 'image/png',
      bytes: Buffer.from(board),
    })
  })

  it('says that the file isn’t there when the images folder doesn’t have it', () => {
    const folder = padWithImage()

    expect(() => imageResponse(folder, 'missing.png')).toThrow(
      "There isn't any file images/missing.png in images/ of this scratch pad.",
    )
  })

  it('says that the file isn’t there for a name that isn’t an image, like a custom html block', () => {
    const folder = padWithImage()

    expect(() => imageResponse(folder, 'board.html')).toThrow(UnknownImageError)
  })

  it('returns the address of the image in the html of a page, which the browser page loads', () => {
    expect(viewPage(padWithImage(), 'retry-policy.md').html).toContain(
      `<img src="${padApi}/images/board.png" alt="The board">`,
    )
  })
})

describe('the server for the images', () => {
  it('sends an image with the type of the file and without a store, so a changed image shows up', async () => {
    const server = await startedServer(dirname(padWithImage().path))

    const response = await getFrom(server, `${padApi}/images/board.png`)

    expect(response).toMatchObject({
      status: 200,
      contentType: 'image/png',
      body: board,
      headers: { 'cache-control': 'no-store', 'content-length': String(board.length) },
    })
  })

  it('sends 404 when the image isn’t there', async () => {
    const server = await startedServer(dirname(padWithImage().path))

    await expect(getFrom(server, `${padApi}/images/missing.png`)).resolves.toMatchObject({
      status: 404,
    })
  })
})
