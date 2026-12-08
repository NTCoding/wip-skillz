import { describe, expect, it } from 'vitest'
import { z } from 'zod'
import { exportPad } from './browser-page-fixtures'
import { scratchPadConnection } from './scratch-pad-connection'
import { networkWith } from './scratch-pad-connection-fixtures'

const api = `/api/scratch-pads/${exportPad}`
const sentImage = z.object({ contentType: z.string(), base64: z.string() })

describe('scratchPadConnection for an image that Nick adds to a comment', () => {
  it('posts the type and the bytes of an image as base64 text and returns its reference', async () => {
    const network = networkWith({ reference: 'images/comment-4f2a9c1b.png' })
    const image = new File([new Uint8Array([137, 80, 78, 71, 255, 0])], 'shot.png', {
      type: 'image/png',
    })

    await expect(scratchPadConnection(exportPad, network).uploadImage(image)).resolves.toBe(
      'images/comment-4f2a9c1b.png',
    )

    expect(network.sent).toStrictEqual([
      {
        url: `${api}/images`,
        method: 'POST',
        body: JSON.stringify({ contentType: 'image/png', base64: 'iVBOR/8A' }),
      },
    ])
  })

  it('sends an image of 5 MB in one request without overflowing the stack', async () => {
    const network = networkWith({ reference: 'images/comment-4f2a9c1b.png' })
    const image = new Blob([new Uint8Array(5_000_000)], { type: 'image/png' })

    await scratchPadConnection(exportPad, network).uploadImage(image)

    const { base64 } = sentImage.parse(JSON.parse(String(network.sent[0]?.body)))
    expect(base64).toHaveLength(Math.ceil(5_000_000 / 3) * 4)
  })
})
