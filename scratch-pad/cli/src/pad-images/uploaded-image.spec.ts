import { afterEach, describe, expect, it } from 'vitest'
import {
  exportJobScratchPad,
  removeTemporaryHomes,
  temporaryHome,
} from '../scratch-pad-folder/scratch-pad-folder-fixtures'
import { largestUploadedImageBytes, saveUploadedImage } from './uploaded-image'

afterEach(() => {
  removeTemporaryHomes()
})

const pngBytes = Buffer.concat([Buffer.from('89504e470d0a1a0a', 'hex'), Buffer.from('the board')])
const imageSignatures: ReadonlyArray<readonly [string, Buffer, string]> = [
  ['image/png', pngBytes, 'png'],
  ['image/jpeg', Buffer.from('ffd8ffe000104a464946', 'hex'), 'jpg'],
  ['image/gif', Buffer.from('GIF89a the board'), 'gif'],
  ['image/gif', Buffer.from('GIF87a the board'), 'gif'],
  ['image/webp', Buffer.from('RIFF....WEBPVP8 '), 'webp'],
  ['image/avif', Buffer.from('....ftypavif'), 'avif'],
]

describe('saveUploadedImage', () => {
  it.each(imageSignatures)(
    'saves a %s image in the images folder under a new name',
    (contentType, bytes, extension) => {
      const folder = exportJobScratchPad(temporaryHome())

      const reference = saveUploadedImage(folder, contentType, bytes.toString('base64'))

      expect(reference).toMatch(new RegExp(`^images/comment-[0-9a-f]{8}\\.${extension}$`, 'u'))
      expect(folder.readImageFile(reference)).toStrictEqual(bytes)
    },
  )

  it('gives two images that are the same picture two files', () => {
    const folder = exportJobScratchPad(temporaryHome())
    const base64 = pngBytes.toString('base64')

    expect(saveUploadedImage(folder, 'image/png', base64)).not.toBe(
      saveUploadedImage(folder, 'image/png', base64),
    )
  })

  it.each(['image/svg+xml', 'text/html', 'application/pdf', 'png'])(
    'refuses %s, which a page can’t show',
    (contentType) => {
      expect(() =>
        saveUploadedImage(exportJobScratchPad(temporaryHome()), contentType, 'aGk='),
      ).toThrow(`The image can't be added: "${contentType}" isn't a type that a page can show.`)
    },
  )

  it('refuses an empty image', () => {
    expect(() => saveUploadedImage(exportJobScratchPad(temporaryHome()), 'image/png', '')).toThrow(
      "The image can't be added: the image is empty.",
    )
  })

  it('refuses an image that is larger than 10 MB', () => {
    const tooLarge = Buffer.alloc(largestUploadedImageBytes + 1).toString('base64')

    expect(() =>
      saveUploadedImage(exportJobScratchPad(temporaryHome()), 'image/png', tooLarge),
    ).toThrow("The image can't be added: the image is larger than 10 MB.")
  })

  it('refuses a file whose first bytes aren’t the type that the browser said', () => {
    const folder = exportJobScratchPad(temporaryHome())

    expect(() =>
      saveUploadedImage(
        folder,
        'image/png',
        Buffer.from('<script>alert(1)</script>').toString('base64'),
      ),
    ).toThrow("The image can't be added: the file isn't image/png.")
    expect(folder.imageNames()).toStrictEqual([])
  })
})
