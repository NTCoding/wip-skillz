import { describe, expect, it } from 'vitest'
import { type ImageFile } from '../pad-images/pad-images'
import { withImageAddresses } from './page-images'

function addressOf(file: ImageFile): string {
  return `/api/scratch-pads/export-job/images/${file.name}`
}

describe('withImageAddresses', () => {
  it('replaces the path of an image in the images folder with the address that the page loads it from', () => {
    expect(
      withImageAddresses('<p><img src="images/board.png" alt="The board"></p>', addressOf),
    ).toBe('<p><img src="/api/scratch-pads/export-job/images/board.png" alt="The board"></p>')
  })

  it('leaves an image that the browser loads itself, like a link or a file that isn’t in the folder', () => {
    const html =
      '<p><img src="https://example.com/board.png" alt="A"></p><p><img src="images/board.svg" alt="B"></p>'

    expect(withImageAddresses(html, addressOf)).toBe(html)
  })

  it('escapes the address, because it goes into an attribute of the html', () => {
    expect(withImageAddresses('<img src="images/board.png">', () => 'a&b.png')).toBe(
      '<img src="a&amp;b.png">',
    )
  })
})
