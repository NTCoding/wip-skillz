// Nick adds an image to a comment by choosing a file, by dragging a screenshot onto the comment or
// by pasting it. The browser page sends the bytes to the server, which saves them in the images
// folder of the scratch pad. The comment then refers to the file like a page does, with
// ![screenshot](images/comment-4f2a9c1b.png), so the agent reads the file from the folder.

import { randomUUID } from 'node:crypto'
import { ScratchPadError } from '../scratch-pad-error'
import { type ScratchPadFolder } from '../scratch-pad-folder/scratch-pad-folder'
import { imageReference, takesType } from './pad-images'

export const largestUploadedImageBytes = 10_000_000

// The first bytes of each type of file. The browser says which type a file is, so the server checks
// the bytes before it saves a file that a page will show.
const signatures: ReadonlyMap<string, (bytes: Buffer) => boolean> = new Map([
  ['png', (bytes) => bytes.subarray(0, 8).equals(Buffer.from('89504e470d0a1a0a', 'hex'))],
  ['jpeg', (bytes) => bytes.subarray(0, 3).equals(Buffer.from('ffd8ff', 'hex'))],
  ['gif', (bytes) => ['GIF87a', 'GIF89a'].includes(bytes.subarray(0, 6).toString('latin1'))],
  [
    'webp',
    (bytes) =>
      bytes.subarray(0, 4).toString('latin1') === 'RIFF' &&
      bytes.subarray(8, 12).toString('latin1') === 'WEBP',
  ],
  ['avif', (bytes) => bytes.subarray(4, 12).toString('latin1') === 'ftypavif'],
])

class InvalidUploadedImageError extends ScratchPadError {
  constructor(problem: string) {
    super(`The image can't be added: ${problem}.`)
  }
}

function subtypeOf(contentType: string): string {
  return contentType.slice(contentType.indexOf('/') + 1)
}

// The extension that a file of this content type gets. The images folder calls a JPEG file .jpg.
function extensionOf(contentType: string): string {
  const subtype = subtypeOf(contentType)
  return subtype === 'jpeg' ? 'jpg' : subtype
}

// Saves the image in the images folder under a new name and returns its reference, like
// images/comment-4f2a9c1b.png. A new name never replaces the file of another image.
export function saveUploadedImage(
  folder: ScratchPadFolder,
  contentType: string,
  base64: string,
): string {
  if (!contentType.startsWith('image/') || !takesType(contentType)) {
    throw new InvalidUploadedImageError(
      `"${contentType}" isn't a type that a page can show. Add a PNG, JPEG, WebP, GIF or AVIF image`,
    )
  }
  const bytes = Buffer.from(base64, 'base64')
  if (bytes.length === 0) {
    throw new InvalidUploadedImageError('the image is empty')
  }
  if (bytes.length > largestUploadedImageBytes) {
    throw new InvalidUploadedImageError(
      `the image is larger than ${largestUploadedImageBytes / 1_000_000} MB`,
    )
  }
  if (signatures.get(subtypeOf(contentType))?.(bytes) !== true) {
    throw new InvalidUploadedImageError(`the file isn't ${contentType}`)
  }
  const name = `comment-${randomUUID().slice(0, 8)}.${extensionOf(contentType)}`
  folder.writeImageFile(name, bytes)
  return imageReference(name)
}
