import { imageFileOf, type ImageFile } from '../pad-images/pad-images'
import { pageMarkdownParser } from './page-markdown-parser'

// markdown-it renders ![The board](images/board.png) as <img src="images/board.png" alt="The
// board">. The browser page and the export don't load that path in the same way, so the address of
// the file replaces the path in the html. The rewrite runs on the html rather than on the tokens,
// because an image inside an :::agent-note block or a decision is rendered by a parse of its own.
const imageSourcePattern = / src="(images\/[^"]+)"/gu

export type ImageAddress = (file: ImageFile) => string

export function withImageAddresses(html: string, addressOf: ImageAddress): string {
  return html.replaceAll(imageSourcePattern, (found: string, reference: string) => {
    const file = imageFileOf(reference)
    return file === undefined
      ? found
      : ` src="${pageMarkdownParser.utils.escapeHtml(addressOf(file))}"`
  })
}
