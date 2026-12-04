import { writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'
import {
  exportJobScratchPad,
  removeTemporaryHomes,
  temporaryHome,
  writeFileInPad,
} from '../scratch-pad-folder/scratch-pad-folder-fixtures'
import {
  ImageFileExistsError,
  type ScratchPadFolder,
} from '../scratch-pad-folder/scratch-pad-folder'
import {
  addImage,
  extractImages,
  imageExtractionText,
  ImageTypeError,
  UnknownSourceImageError,
} from './image-commands'

const board = Buffer.from('89504e470d0a1a0a', 'hex')
const chart = Buffer.from('89504e470d0a1a0b', 'hex')

afterEach(() => {
  removeTemporaryHomes()
})

function screenshot(bytes: Buffer): string {
  const path = join(temporaryHome(), 'board.png')
  writeFileSync(path, bytes)
  return path
}

function pageWith(markdown: readonly string[], bytes: Buffer): string {
  return [
    '# Export job',
    '',
    ...markdown,
    '',
    `![The board](data:image/png;base64,${bytes.toString('base64')})`,
  ].join('\n')
}

describe('addImage', () => {
  it('copies the image into the images folder and prints the line that shows it on a page', () => {
    const folder = exportJobScratchPad(temporaryHome())

    expect(addImage(folder, screenshot(board), 'The board after the fix')).toBe(
      'added images/board.png\nShow it on a page as: ![The board after the fix](images/board.png)',
    )
    expect(folder.readImageFile('images/board.png')).toStrictEqual(board)
  })

  it('throws ImageTypeError for a file that a page can’t show', () => {
    const folder = exportJobScratchPad(temporaryHome())

    expect(() => addImage(folder, screenshot(board).replace('.png', '.svg'), 'A drawing')).toThrow(
      ImageTypeError,
    )
  })

  it('throws UnknownSourceImageError when the file isn’t on the disk', () => {
    const folder = exportJobScratchPad(temporaryHome())
    const missing = join(temporaryHome(), 'missing.png')

    expect(() => addImage(folder, missing, 'A board')).toThrow(UnknownSourceImageError)
  })

  it('throws ImageFileExistsError instead of replacing an image that a page shows', () => {
    const folder = exportJobScratchPad(temporaryHome())
    addImage(folder, screenshot(board), 'The board')

    expect(() => addImage(folder, screenshot(chart), 'The chart')).toThrow(ImageFileExistsError)
  })
})

function padWithInlineImage(): ScratchPadFolder {
  const folder = exportJobScratchPad(temporaryHome())
  writeFileInPad(folder, 'pages/retry-policy.md', pageWith(['Each retry waits 30 seconds.'], board))
  return folder
}

describe('extractImages', () => {
  it('writes each base64 image to the images folder and links to it from the page', () => {
    const folder = padWithInlineImage()

    const extraction = extractImages(folder, [])

    expect(extraction.images).toStrictEqual([
      { page: 'pages/retry-policy.md', reference: 'images/retry-policy-1.png', bytes: 8 },
    ])
    expect(extraction.pages).toStrictEqual(['pages/retry-policy.md'])
    expect(folder.readPageLines('pages/retry-policy.md')).toStrictEqual([
      '# Export job',
      '',
      'Each retry waits 30 seconds.',
      '',
      '![The board](images/retry-policy-1.png)',
    ])
    expect(folder.readImageFile('images/retry-policy-1.png')).toStrictEqual(board)
  })

  it('writes a screenshot that two pages show once, and links both pages to it', () => {
    const folder = padWithInlineImage()
    writeFileInPad(
      folder,
      'pages/retry-limit.md',
      pageWith(['The job retries 5 times.'], board).replace('The board', 'The same board'),
    )

    const extraction = extractImages(folder, [])

    expect(extraction.images.map((image) => image.reference)).toStrictEqual([
      'images/retry-limit-1.png',
    ])
    expect(folder.imageNames()).toStrictEqual(['retry-limit-1.png'])
    expect(folder.readPageLines('pages/retry-policy.md')).toContain(
      '![The board](images/retry-limit-1.png)',
    )
  })

  it('numbers a new image after the highest number that the page already has for that type', () => {
    const folder = padWithInlineImage()
    folder.writeImageFile('retry-policy-1.png', chart)
    folder.writeImageFile('retry-policy-4.png', chart)
    folder.writeImageFile('retry-policy-9.webp', chart)
    folder.writeImageFile('retry-policy-draft.png', chart)
    folder.writeImageFile('board.png', chart)

    expect(extractImages(folder, []).images.map((image) => image.reference)).toStrictEqual([
      'images/retry-policy-5.png',
    ])
  })

  it('gives each image of a page its own name when the pad has more than one page of images', () => {
    const folder = padWithInlineImage()
    writeFileInPad(folder, 'pages/retry-limit.md', pageWith(['The job retries 5 times.'], chart))

    expect(extractImages(folder, []).images.map((image) => image.reference)).toStrictEqual([
      'images/retry-limit-1.png',
      'images/retry-policy-1.png',
    ])
  })

  it('leaves an image in the page that the images folder doesn’t take, and counts it', () => {
    const folder = exportJobScratchPad(temporaryHome())
    writeFileInPad(
      folder,
      'pages/retry-policy.md',
      '# Retry policy\n\n![A chart](data:image/svg+xml;base64,PHN2Zz4=)\n',
    )

    const extraction = extractImages(folder, [])

    expect([extraction.images, extraction.pages, extraction.left]).toStrictEqual([[], [], 1])
  })

  it('only moves the images of the pages that are named', () => {
    const folder = padWithInlineImage()
    writeFileInPad(folder, 'pages/retry-limit.md', pageWith(['The job retries 5 times.'], chart))

    expect(
      extractImages(folder, ['retry-limit.md']).images.map((image) => image.page),
    ).toStrictEqual(['pages/retry-limit.md'])
    expect(folder.readPageLines('pages/retry-policy.md')).toContain(
      `![The board](data:image/png;base64,${board.toString('base64')})`,
    )
  })
})

describe('imageExtractionText', () => {
  it('says how many images moved, from which page each one came, and how many stayed', () => {
    expect(
      imageExtractionText({
        images: [
          { page: 'pages/retry-policy.md', reference: 'images/retry-policy-1.png', bytes: 8 },
          { page: 'pages/retry-limit.md', reference: 'images/retry-limit-1.png', bytes: 8 },
        ],
        pages: ['pages/retry-policy.md', 'pages/retry-limit.md'],
        left: 1,
      }),
    ).toBe(
      [
        'moved 2 images from 2 pages to images/',
        'images/retry-policy-1.png  8 bytes from pages/retry-policy.md',
        'images/retry-limit-1.png  8 bytes from pages/retry-limit.md',
        "1 image left in the pages, because images/ doesn't take their type",
      ].join('\n'),
    )
  })

  it('says nothing about the images that stayed when every image moved', () => {
    expect(
      imageExtractionText({
        images: [{ page: 'pages/retry-policy.md', reference: 'images/a.png', bytes: 8 }],
        pages: ['pages/retry-policy.md'],
        left: 0,
      }),
    ).toBe('moved 1 image from 1 page to images/\nimages/a.png  8 bytes from pages/retry-policy.md')
  })
})
