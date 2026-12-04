import { mkdirSync, symlinkSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'
import { InvalidImageNameError } from '../pad-images/pad-images'
import {
  exportJobScratchPad,
  removeTemporaryHomes,
  temporaryHome,
  writeFileInPad,
} from './scratch-pad-folder-fixtures'
import { ImageFileExistsError, type ScratchPadFolder } from './scratch-pad-folder'

const png = Buffer.from('89504e470d0a1a0a', 'hex')

afterEach(() => {
  removeTemporaryHomes()
})

function padWithImage(name: string, bytes: Buffer): ScratchPadFolder {
  const folder = exportJobScratchPad(temporaryHome())
  mkdirSync(join(folder.path, 'images'), { recursive: true })
  writeFileSync(join(folder.path, 'images', name), bytes)
  return folder
}

describe('ScratchPadFolder.writeImageFile', () => {
  it('writes the bytes of an image in the images folder, which the folder creates the first time', () => {
    const folder = exportJobScratchPad(temporaryHome())

    folder.writeImageFile('board.png', png)

    expect(folder.readImageFile('images/board.png')).toStrictEqual(png)
  })

  it('throws InvalidImageNameError for a name that a page can’t show', () => {
    const folder = exportJobScratchPad(temporaryHome())

    expect(() => folder.writeImageFile('board.svg', png)).toThrow(InvalidImageNameError)
  })

  it('throws ImageFileExistsError instead of overwriting an image that a page shows', () => {
    const folder = exportJobScratchPad(temporaryHome())
    folder.writeImageFile('board.png', png)

    expect(() => folder.writeImageFile('board.png', Buffer.from('other'))).toThrow(
      ImageFileExistsError,
    )
    expect(folder.readImageFile('images/board.png')).toStrictEqual(png)
  })
})

describe('ScratchPadFolder.readImageFile', () => {
  it('returns the bytes of an image in the images folder', () => {
    expect(padWithImage('board.png', png).readImageFile('images/board.png')).toStrictEqual(png)
  })

  it('returns undefined for a file that isn’t there, for another folder and for a nested path', () => {
    const folder = padWithImage('board.png', png)

    expect([
      folder.readImageFile('images/missing.png'),
      folder.readImageFile('custom/board.png'),
      folder.readImageFile('images/nested/board.png'),
    ]).toStrictEqual([undefined, undefined, undefined])
  })

  it('returns undefined when the scratch pad doesn’t have an images folder', () => {
    expect(exportJobScratchPad(temporaryHome()).readImageFile('images/board.png')).toBeUndefined()
  })

  it('returns undefined when the images folder is a link to a folder outside the scratch pad', () => {
    const folder = exportJobScratchPad(temporaryHome())
    const outside = join(temporaryHome(), 'outside')
    mkdirSync(outside, { recursive: true })
    writeFileSync(join(outside, 'board.png'), png)
    symlinkSync(outside, join(folder.path, 'images'))

    expect(folder.readImageFile('images/board.png')).toBeUndefined()
  })
})

describe('ScratchPadFolder.imageNames', () => {
  it('returns the names of the images in the images folder', () => {
    const folder = padWithImage('board.png', png)
    writeFileInPad(folder, 'images/notes.txt', 'not an image')

    expect(folder.imageNames()).toStrictEqual(['board.png'])
  })

  it('returns nothing when the scratch pad doesn’t have an images folder', () => {
    expect(exportJobScratchPad(temporaryHome()).imageNames()).toStrictEqual([])
  })
})

describe('ScratchPadFolder.writePageText', () => {
  it('replaces the whole text of a page that already exists', () => {
    const folder = exportJobScratchPad(temporaryHome())

    folder.writePageText('pages/index.md', '# Export job\n\nThe retry policy.\n')

    expect(folder.readPageLines('pages/index.md')).toStrictEqual([
      '# Export job',
      '',
      'The retry policy.',
      '',
    ])
  })
})
