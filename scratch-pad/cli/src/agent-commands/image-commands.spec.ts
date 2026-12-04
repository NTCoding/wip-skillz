import { writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'
import {
  exportJobScratchPad,
  removeTemporaryHomes,
  temporaryHome,
} from '../scratch-pad-folder/scratch-pad-folder-fixtures'
import {
  ImageFileExistsError,
  type ScratchPadFolder,
} from '../scratch-pad-folder/scratch-pad-folder'
import { addImage, ImageTypeError, UnknownSourceImageError } from './image-commands'

const board = Buffer.from('89504e470d0a1a0a', 'hex')
const chart = Buffer.from('89504e470d0a1a0b', 'hex')

afterEach(() => {
  removeTemporaryHomes()
})

function screenshot(bytes: Buffer, name = 'board.png'): string {
  const path = join(temporaryHome(), name)
  writeFileSync(path, bytes)
  return path
}

function pad(): ScratchPadFolder {
  return exportJobScratchPad(temporaryHome())
}

describe('addImage', () => {
  it('copies the image into the images folder and prints the line that shows it on a page', () => {
    const folder = pad()

    expect(addImage(folder, screenshot(board), 'The board after the fix')).toBe(
      'added images/board.png\nShow it on a page as: ![The board after the fix](images/board.png)',
    )
    expect(folder.readImageFile('images/board.png')).toStrictEqual(board)
  })

  it('throws ImageTypeError for a file that a page can’t show', () => {
    expect(() => addImage(pad(), screenshot(board, 'board.svg'), 'A drawing')).toThrow(
      ImageTypeError,
    )
  })

  it('throws UnknownSourceImageError when the file isn’t on the disk', () => {
    const missing = join(temporaryHome(), 'missing.png')

    expect(() => addImage(pad(), missing, 'A board')).toThrow(UnknownSourceImageError)
  })

  it('throws ImageFileExistsError instead of replacing an image that a page shows', () => {
    const folder = pad()
    addImage(folder, screenshot(board), 'The board')

    expect(() => addImage(folder, screenshot(chart), 'The chart')).toThrow(ImageFileExistsError)
  })
})
