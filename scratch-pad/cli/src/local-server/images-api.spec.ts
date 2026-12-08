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
import { getFrom, postTo, startedServer } from './local-server-fixtures'
import { jsonObjectFrom } from './request-body'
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

const uploadedPng = Buffer.concat([
  Buffer.from('89504e470d0a1a0a', 'hex'),
  Buffer.from('a screenshot'),
])

function referenceIn(body: string): string {
  return String(jsonObjectFrom(JSON.parse(body))?.['reference'])
}

function uploadBody(contentType: string, bytes: Buffer): string {
  return JSON.stringify({ contentType, base64: bytes.toString('base64') })
}

describe('the server for an image that Nick adds to a comment', () => {
  it('saves the image in the images folder and answers with its reference', async () => {
    const folder = padWithImage()
    const server = await startedServer(dirname(folder.path))

    const response = await postTo(server, `${padApi}/images`, uploadBody('image/png', uploadedPng))

    const reference = referenceIn(response.body)
    expect(response.status).toBe(201)
    expect(reference).toMatch(/^images\/comment-[0-9a-f]{8}\.png$/u)
    expect(folder.readImageFile(reference)).toStrictEqual(uploadedPng)
  })

  it('then sends the image that it saved, which the comment shows', async () => {
    const server = await startedServer(dirname(padWithImage().path))
    const response = await postTo(server, `${padApi}/images`, uploadBody('image/png', uploadedPng))
    const reference = referenceIn(response.body)

    await expect(getFrom(server, `${padApi}/${reference}`)).resolves.toMatchObject({
      status: 200,
      contentType: 'image/png',
    })
  })

  it('takes an image of 5 MB, which is more than the 1 MB of any other write', async () => {
    const server = await startedServer(dirname(padWithImage().path))
    const largeImage = Buffer.concat([uploadedPng, Buffer.alloc(5_000_000)])

    await expect(
      postTo(server, `${padApi}/images`, uploadBody('image/png', largeImage)),
    ).resolves.toMatchObject({ status: 201 })
  })

  it('returns 413 for a body that is larger than an image of 10 MB can be', async () => {
    const server = await startedServer(dirname(padWithImage().path))

    await expect(postTo(server, `${padApi}/images`, 'a'.repeat(13_400_000))).resolves.toMatchObject(
      { status: 413 },
    )
  })

  it('returns 400 when the file isn’t an image of the type that the browser said', async () => {
    const server = await startedServer(dirname(padWithImage().path))

    await expect(
      postTo(server, `${padApi}/images`, uploadBody('image/png', Buffer.from('not an image'))),
    ).resolves.toMatchObject({
      status: 400,
      body: `{"error":"The image can't be added: the file isn't image/png."}`,
    })
  })

  it('returns 400 when the request has no image', async () => {
    const server = await startedServer(dirname(padWithImage().path))

    await expect(postTo(server, `${padApi}/images`, '{}')).resolves.toMatchObject({
      status: 400,
      body: `{"error":"The body of the request is invalid: \\"contentType\\" is missing."}`,
    })
  })
})
