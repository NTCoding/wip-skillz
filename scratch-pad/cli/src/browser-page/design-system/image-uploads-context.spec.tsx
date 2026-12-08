import { describe, expect, it } from 'vitest'
import { imageAddressOf } from './image-uploads-context'

describe('imageAddressOf', () => {
  it('gives the address of an image in the images folder on the server', () => {
    expect(imageAddressOf('2026-11-29-invoice-export', 'images/comment-4f2a9c1b.png')).toBe(
      '/api/scratch-pads/2026-11-29-invoice-export/images/comment-4f2a9c1b.png',
    )
  })

  it.each([
    'images/board.jpg',
    'images/board.jpeg',
    'images/board.webp',
    'images/board.gif',
    'images/board.avif',
  ])('takes the image %s', (reference) => {
    expect(imageAddressOf('export-job', reference)).toBe(
      `/api/scratch-pads/export-job/${reference}`,
    )
  })

  it.each([
    'https://example.com/board.png',
    'images/board.svg',
    'images/nested/board.png',
    'other/board.png',
    '../images/board.png',
  ])('doesn’t take %s, which isn’t a file in the images folder', (reference) => {
    expect(imageAddressOf('export-job', reference)).toBeUndefined()
  })

  it('writes a name with a space so that the address stays one address', () => {
    expect(imageAddressOf('export-job', 'images/the board.png')).toBe(
      '/api/scratch-pads/export-job/images/the%20board.png',
    )
  })
})
