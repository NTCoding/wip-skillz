import { render, screen } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import {
  exportPad,
  exportPadAddresses,
  fakeConnection,
  fakeNarrowWindow,
  retryQuestion,
} from './browser-page-fixtures'
import { ScratchPadApp } from './scratch-pad-app'

beforeEach(() => {
  vi.spyOn(window, 'scrollTo').mockImplementation(() => undefined)
})

describe('the images in the comments', () => {
  it('shows an image of a comment from the server and offers the image button in the reply box', async () => {
    const fake = fakeConnection()
    vi.spyOn(fake.connection, 'threads').mockResolvedValue([
      {
        ...retryQuestion,
        messages: [
          ...retryQuestion.messages,
          {
            author: 'nick',
            text: 'It fails: ![the failure](images/failure.png)',
            time: '2026-11-20T21:30:00.000Z',
          },
        ],
      },
    ])
    window.history.replaceState(null, '', `/${exportPad}/`)
    render(
      <ScratchPadApp
        pad={exportPad}
        addresses={exportPadAddresses}
        connection={fake.connection}
        writing={fake.connection}
        settings={window.localStorage}
        narrowWindow={fakeNarrowWindow()}
      />,
    )
    await screen.findByRole('heading', { level: 1, name: 'Invoice export' })

    const image = await screen.findByRole('button', { name: 'Open the failure at full size' })

    expect(image.querySelector('img')?.getAttribute('src')).toBe(
      `/api/scratch-pads/${exportPad}/images/failure.png`,
    )
    expect(screen.getAllByRole('button', { name: 'Add an image' }).length).toBeGreaterThan(0)
  })
})
