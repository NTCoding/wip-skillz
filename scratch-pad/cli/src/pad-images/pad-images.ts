// A page refers to a screenshot or a diagram with a file in the images folder of the scratch pad,
// like ![The board](images/board.png). The images are files rather than base64 text inside the
// Markdown, because every view of a scratch pad reads every page of it. A pad whose screenshots
// were inline was 8.9 MB, of which 8.7 MB was base64, and the Inbox, the sidebar, the read marks
// and the search re-read all of it on every change.

import { ScratchPadError } from '../scratch-pad-error'

export const imagesFolder = 'images'

// The image types that the images folder takes. An SVG isn't one of them, because a browser runs
// the script inside an SVG file.
const imageTypes: ReadonlyMap<string, string> = new Map([
  ['png', 'image/png'],
  ['jpg', 'image/jpeg'],
  ['jpeg', 'image/jpeg'],
  ['webp', 'image/webp'],
  ['gif', 'image/gif'],
  ['avif', 'image/avif'],
])

const imagePathPattern = /^images\/([^/]+)\.([a-z0-9]+)$/u

const inlineImagePattern = /!\[([^\n]*?)\]\(data:(image\/[a-z0-9.+-]+);base64,([A-Za-z0-9+/=]+)\)/gu

export interface ImageFile {
  // The reference in the Markdown of a page, like images/board.png
  readonly path: string
  // The name of the file in the images folder, like board.png
  readonly name: string
  readonly contentType: string
}

// A screenshot that is still base64 text inside a page
export interface InlineImage {
  readonly alt: string
  readonly contentType: string
  readonly base64: string
}

// An image in the Markdown of a page, with the line that it is on
interface ImageOnPage {
  readonly line: number
  // The file in the images folder, or undefined when the page shows a link or the base64 text of an
  // image that is still inside the page
  readonly file: ImageFile | undefined
  readonly inline: boolean
  // What the page says, shortened when it is a data address of several megabytes
  readonly shown: string
}

interface ExtractedImages {
  readonly markdown: string
  readonly replaced: readonly InlineImage[]
  // The number of images that the images folder doesn't take, which stay in the page
  readonly left: number
}

// The file that a reference in the Markdown points at, or undefined when the text isn't a reference
// to an image in the images folder. A full URL is undefined too, because the browser loads that
// itself.
export function imageFileOf(reference: string): ImageFile | undefined {
  const match = imagePathPattern.exec(reference)
  const contentType = match === null ? undefined : imageTypes.get(String(match[2]))
  return match === null || contentType === undefined
    ? undefined
    : {
        path: reference,
        name: `${String(match[1])}.${String(match[2])}`,
        contentType,
      }
}

// The reference to an image file in the Markdown of a page, like images/board.png
export function imageReference(name: string): string {
  return `${imagesFolder}/${name}`
}

// The address of an image file in the browser page, which the server sends the bytes of
export function imageAddress(pad: string, file: ImageFile): string {
  return `/api/scratch-pads/${encodeURIComponent(pad)}/${imagesFolder}/${encodeURIComponent(file.name)}`
}

// The address of an image file in an export, which a reader opens from the disk without a server.
// The bytes become part of the file, so the export shows the images too.
export function imageDataAddress(file: ImageFile, bytes: Buffer): string {
  return `data:${file.contentType};base64,${bytes.toString('base64')}`
}

const markdownImagePattern = /!\[[^\]\n]*\]\(([^)\n]*)\)/gu

// Every image in the Markdown of a page. The check reports the ones that aren't in the images
// folder, which a page either can't load or has to read the whole of on every request.
export function imagesOnPage(markdown: string): ImageOnPage[] {
  return markdown.split('\n').flatMap((text, index) =>
    [...text.matchAll(markdownImagePattern)].map((found) => {
      const target = String(found[1]).trim()
      return {
        line: index + 1,
        file: imageFileOf(target),
        inline: target.startsWith('data:'),
        shown: target.startsWith('data:') ? `${typeOfDataAddress(target)};…` : target,
      }
    }),
  )
}

// The type of a data address, like data:image/png
function typeOfDataAddress(address: string): string {
  const end = address.indexOf(';')
  return end === -1 ? address : address.slice(0, end)
}

// The images that are still base64 text inside the Markdown of a page
export function inlineImages(markdown: string): InlineImage[] {
  return [...markdown.matchAll(inlineImagePattern)].map((found) => ({
    alt: String(found[1]),
    contentType: String(found[2]),
    base64: String(found[3]),
  }))
}

// The Markdown with each inline image replaced by the reference that referenceOf returns. An image
// that the images folder doesn't take stays in the page, so the caller can say how many are left.
export function withImageFiles(
  markdown: string,
  referenceOf: (image: InlineImage) => string,
): ExtractedImages {
  const images = inlineImages(markdown)
  const replaced = images.filter((image) => takesType(image.contentType))
  return {
    markdown: markdown.replaceAll(
      inlineImagePattern,
      (found: string, alt: string, contentType: string, base64: string) =>
        takesType(contentType) ? `![${alt}](${referenceOf({ alt, contentType, base64 })})` : found,
    ),
    replaced,
    left: images.length - replaced.length,
  }
}

export class InvalidImageNameError extends ScratchPadError {
  constructor(name: string) {
    super(
      `"${name}" isn't the name of an image. A name ends with ${[...imageTypes.keys()].join(', ')}.`,
    )
  }
}

export class UnknownImageError extends ScratchPadError {
  constructor(file: string) {
    super(`There isn't any file ${file} in ${imagesFolder}/ of this scratch pad.`)
  }
}

// Whether the images folder takes an image of this content type
export function takesType(contentType: string): boolean {
  return imageTypes.has(extensionOf(contentType))
}

// The extension of a content type or of a file name, like png
export function extensionOf(type: string): string {
  const cut = Math.max(type.lastIndexOf('/'), type.lastIndexOf('.'))
  return cut === -1 ? type : type.slice(cut + 1)
}
