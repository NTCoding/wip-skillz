import { describe, expect, it } from 'vitest'
import {
  extensionOf,
  imageAddress,
  imageDataAddress,
  imageFileOf,
  imageReference,
  imagesOnPage,
  inlineImages,
  InvalidImageNameError,
  takesType,
  UnknownImageError,
  withImageFiles,
} from './pad-images'

const png = Buffer.from('89504e470d0a1a0a', 'hex')

describe('imageFileOf', () => {
  it('reads the name and the content type of a file in the images folder', () => {
    expect(imageFileOf('images/board.png')).toStrictEqual({
      path: 'images/board.png',
      name: 'board.png',
      contentType: 'image/png',
    })
  })

  it('takes each type of image that a page can show', () => {
    expect(
      ['png', 'jpg', 'jpeg', 'webp', 'gif', 'avif'].map(
        (extension) => imageFileOf(`images/board.${extension}`)?.contentType,
      ),
    ).toStrictEqual([
      'image/png',
      'image/jpeg',
      'image/jpeg',
      'image/webp',
      'image/gif',
      'image/avif',
    ])
  })

  it('returns undefined for a link, for a file outside the folder and for a type that the folder doesn’t take', () => {
    expect(
      [
        'https://example.com/board.png',
        'pages/board.png',
        'images/nested/board.png',
        'images/board.svg',
        'images/board',
      ].map((reference) => imageFileOf(reference)),
    ).toStrictEqual([undefined, undefined, undefined, undefined, undefined])
  })
})

describe('imageReference', () => {
  it('returns the path that a page writes to show the image', () => {
    expect(imageReference('board.png')).toBe('images/board.png')
  })
})

describe('imageAddress', () => {
  it('returns the address that the browser page loads the bytes from', () => {
    expect(
      imageAddress('2026-03-14-export-job', { path: '', name: 'board one.png', contentType: '' }),
    ).toBe('/api/scratch-pads/2026-03-14-export-job/images/board%20one.png')
  })

  it('encodes the name of the scratch pad', () => {
    expect(imageAddress('a pad', { path: '', name: 'board.png', contentType: '' })).toBe(
      '/api/scratch-pads/a%20pad/images/board.png',
    )
  })
})

describe('imageDataAddress', () => {
  it('returns an address that carries the bytes of the image, which an export opens without a server', () => {
    expect(imageDataAddress({ path: '', name: 'board.png', contentType: 'image/png' }, png)).toBe(
      'data:image/png;base64,iVBORw0KGgo=',
    )
  })
})

describe('inlineImages', () => {
  it('returns each image that is still base64 text inside the page', () => {
    expect(
      inlineImages(
        ['![The board](data:image/png;base64,iVBORw0KGgo=)', '', '![A note](images/note.png)'].join(
          '\n',
        ),
      ),
    ).toStrictEqual([{ alt: 'The board', contentType: 'image/png', base64: 'iVBORw0KGgo=' }])
  })

  it('returns nothing for a page that has no base64 image', () => {
    expect(inlineImages('![The board](images/board.png)')).toStrictEqual([])
  })
})

describe('takesType', () => {
  it('takes a type of image that the folder has a name for', () => {
    expect(takesType('image/webp')).toBe(true)
  })

  it('doesn’t take an SVG or a type that isn’t an image', () => {
    expect([takesType('image/svg+xml'), takesType('text/plain')]).toStrictEqual([false, false])
  })
})

describe('extensionOf', () => {
  it('returns the extension of a content type, of a file name and of a word without either', () => {
    expect(['image/png', 'board.webp', 'png'].map((text) => extensionOf(text))).toStrictEqual([
      'png',
      'webp',
      'png',
    ])
  })
})

describe('withImageFiles', () => {
  const markdown = [
    '# Board',
    '',
    '![The board](data:image/png;base64,iVBORw0KGgo=)',
    '',
    '![A chart](data:image/svg+xml;base64,PHN2Zz4=)',
  ].join('\n')

  it('replaces the base64 text of an image that the folder takes with the reference of its file', () => {
    const extracted = withImageFiles(markdown, () => 'images/board-1.png')

    expect(extracted.markdown).toBe(
      [
        '# Board',
        '',
        '![The board](images/board-1.png)',
        '',
        '![A chart](data:image/svg+xml;base64,PHN2Zz4=)',
      ].join('\n'),
    )
    expect(extracted.replaced).toStrictEqual([
      { alt: 'The board', contentType: 'image/png', base64: 'iVBORw0KGgo=' },
    ])
  })

  it('counts the images that the folder doesn’t take and leaves them in the page', () => {
    expect(withImageFiles(markdown, () => 'images/board-1.png').left).toBe(1)
  })
})

describe('imagesOnPage', () => {
  it('returns the line and the file of each image in the Markdown', () => {
    expect(
      imagesOnPage(['# Board', '', '![The board](images/board.png)'].join('\n')),
    ).toStrictEqual([
      { line: 3, file: imageFileOf('images/board.png'), inline: false, shown: 'images/board.png' },
    ])
  })

  it('returns a base64 image with a shortened address, because the address is megabytes long', () => {
    const [image] = imagesOnPage(`![The board](data:image/png;base64,${'A'.repeat(1000)})`)

    expect(image?.inline).toBe(true)
    expect(image?.shown).toBe('data:image/png;…')
  })

  it('returns a data address without a type as it is', () => {
    const [image] = imagesOnPage('![The board](data:not-an-image)')

    expect(image?.shown).toBe('data:not-an-image;…')
  })

  it('returns a link with the file undefined, because the browser loads it itself', () => {
    const [image] = imagesOnPage('![The board](https://example.com/board.png)')

    expect(image).toStrictEqual({
      line: 1,
      file: undefined,
      inline: false,
      shown: 'https://example.com/board.png',
    })
  })

  it('returns nothing for a page without an image', () => {
    expect(imagesOnPage('The export job retries 8 times.')).toStrictEqual([])
  })
})

describe('InvalidImageNameError', () => {
  it('names the types of image that a page can show', () => {
    expect(new InvalidImageNameError('board.svg').message).toBe(
      '"board.svg" isn\'t the name of an image. A name ends with png, jpg, jpeg, webp, gif, avif.',
    )
  })
})

describe('UnknownImageError', () => {
  it('says which file the images folder doesn’t have', () => {
    expect(new UnknownImageError('images/board.png').message).toBe(
      "There isn't any file images/board.png in images/ of this scratch pad.",
    )
  })
})
