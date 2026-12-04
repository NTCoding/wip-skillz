import { readFileSync } from 'node:fs'
import { basename } from 'node:path'
import { countedNoun } from '../counted-noun'
import {
  extensionOf,
  imageReference,
  imagesFolder,
  takesType,
  withImageFiles,
  type ImageFile,
  type InlineImage,
} from '../pad-images/pad-images'
import { findPage } from '../pages/page-markdown'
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

interface ExtractedImage {
  // The file of the page that showed the image, like pages/1.1-retry-limit.md
  readonly page: string
  readonly reference: string
  readonly bytes: number
}

interface ImageExtraction {
  readonly images: readonly ExtractedImage[]
  readonly pages: readonly string[]
  // The number of images that the images folder doesn't take, which stay in the page
  readonly left: number
}

interface Collected {
  readonly images: ExtractedImage[]
  readonly pages: string[]
  readonly files: Map<string, ImageFile>
  left: number
}

// The screenshots that are base64 text inside a page are moved to the images folder, and the page
// links to each one. The line numbers of a page don't change, because each data address was on a
// line of its own, so the threads and the decisions on the page keep their place.
export function extractImages(
  folder: ScratchPadFolder,
  requested: readonly string[],
): ImageExtraction {
  const pages = folder.pages()
  const found = new Set(requested.map((page) => findPage(pages, page, folder.name)))
  const checked = requested.length === 0 ? pages : pages.filter((page) => found.has(page))
  const collected: Collected = { images: [], pages: [], files: new Map(), left: 0 }
  checked.forEach((page) => extractedPage(folder, page, collected))
  return { images: collected.images, pages: collected.pages, left: collected.left }
}

function extractedPage(folder: ScratchPadFolder, page: string, collected: Collected): void {
  const markdown = folder.readPageLines(page).join('\n')
  const { file: shownFile } = folder.readPage(page)
  const extracted = withImageFiles(markdown, (image) => {
    const kept = collected.files.get(image.base64)
    if (kept !== undefined) {
      return kept.path
    }
    const file = newFile(folder, page, image, collected.files)
    const bytes = Buffer.from(image.base64, 'base64')
    folder.writeImageFile(file.name, bytes)
    collected.files.set(image.base64, file)
    collected.images.push({ page: shownFile, reference: file.path, bytes: bytes.length })
    return file.path
  })
  collected.left += extracted.left
  if (extracted.markdown === markdown) {
    return
  }
  folder.writePageText(page, extracted.markdown)
  collected.pages.push(page)
}

function newFile(
  folder: ScratchPadFolder,
  page: string,
  image: InlineImage,
  files: ReadonlyMap<string, ImageFile>,
): ImageFile {
  const name = nextName(folder, page, image, files)
  return { path: imageReference(name), name, contentType: image.contentType }
}

function nextName(
  folder: ScratchPadFolder,
  page: string,
  image: InlineImage,
  files: ReadonlyMap<string, ImageFile>,
): string {
  const extension = extensionOf(image.contentType)
  const stem = basename(page).replace(/\.md$/u, '')
  const names = [...folder.imageNames(), ...[...files.values()].map((file) => file.name)]
  // The number after the highest one that the folder has for this page, so a name that the author
  // has removed meanwhile doesn't give a name to two images
  const used = names.flatMap((name) => numberIn(name, stem, extension))
  return `${stem}-${used.reduce((highest, number) => Math.max(highest, number), 0) + 1}.${extension}`
}

// The number of a file that this page already has for this type of image, like 3 for
// images/retry-policy-3.png
function numberIn(name: string, stem: string, extension: string): number[] {
  const prefix = `${stem}-`
  const suffix = `.${extension}`
  const number =
    name.startsWith(prefix) && name.endsWith(suffix)
      ? name.slice(prefix.length, name.length - suffix.length)
      : ''
  return /^\d+$/u.test(number) ? [Number(number)] : []
}

export function imageExtractionText(extraction: ImageExtraction): string {
  const moved = `moved ${countedNoun(extraction.images.length, 'image')} from ${countedNoun(extraction.pages.length, 'page')} to ${imagesFolder}/`
  const left =
    extraction.left === 0
      ? []
      : [
          `${countedNoun(extraction.left, 'image')} left in the pages, because ${imagesFolder}/ doesn't take their type`,
        ]
  return [
    moved,
    ...extraction.images.map(
      (image) => `${image.reference}  ${countedNoun(image.bytes, 'byte')} from ${image.page}`,
    ),
    ...left,
  ].join('\n')
}
