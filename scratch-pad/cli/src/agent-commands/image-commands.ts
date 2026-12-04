import { readFileSync } from 'node:fs'
import { basename } from 'node:path'
import { imageReference, imagesFolder, takesType } from '../pad-images/pad-images'
import { ScratchPadError } from '../scratch-pad-error'
import { type ScratchPadFolder } from '../scratch-pad-folder/scratch-pad-folder'

export class UnknownSourceImageError extends ScratchPadError {
  constructor(path: string) {
    super(`"${path}" can't be read as an image file.`)
  }
}

export class ImageTypeError extends ScratchPadError {
  constructor(name: string) {
    super(
      `"${name}" isn't an image that a page can show. Save the screenshot as a PNG, JPEG, WebP, GIF or AVIF file.`,
    )
  }
}

// Copies a screenshot from the disk of the agent into the images folder of the scratch pad and
// prints the line that shows it on a page. A page that holds the base64 text of a screenshot makes
// every view of the scratch pad read the bytes of the image, so an image is always a file.
export function addImage(folder: ScratchPadFolder, source: string, alt: string): string {
  const name = basename(source)
  if (!takesType(name)) {
    throw new ImageTypeError(name)
  }
  folder.writeImageFile(name, readBytes(source))
  return `added ${imagesFolder}/${name}\nShow it on a page as: ![${alt}](${imageReference(name)})`
}

function readBytes(path: string): Buffer {
  try {
    return readFileSync(path)
  } catch {
    throw new UnknownSourceImageError(path)
  }
}
