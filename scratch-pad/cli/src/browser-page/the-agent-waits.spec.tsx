import { render, screen } from '@testing-library/react'
import { beforeEach, describe, expect, it } from 'vitest'
import { type ProgressTracker } from './api-responses'
import {
  exportPad,
  exportPadAddresses,
  fakeConnection,
  fakeNarrowWindow,
  progressTracker,
} from './browser-page-fixtures'
import { type ScratchPadConnection } from './scratch-pad-connection'
import { ScratchPadApp } from './scratch-pad-app'

// The connection of the fake server, with another progress tracker in place of the fixture
function connectionWith(waiting: string | undefined): ScratchPadConnection {
  const tracker: ProgressTracker = { ...progressTracker, waiting }
  const fake = fakeConnection()
  return { ...fake.connection, progressTracker: () => Promise.resolve(tracker) }
}

function renderApp(path: string, connection: ScratchPadConnection) {
  window.history.replaceState(null, '', path)
  render(
    <ScratchPadApp
      pad={exportPad}
      addresses={exportPadAddresses}
      connection={connection}
      writing={connection}
      settings={window.localStorage}
      narrowWindow={fakeNarrowWindow()}
    />,
  )
}

describe('the item that the agent waits for', () => {
  beforeEach(() => {
    window.localStorage.clear()
  })

  it('names the item and its title when the item is on the tracker', async () => {
    renderApp(`/${exportPad}/progress-tracker`, connectionWith('t-5'))

    expect(
      await screen.findByText('The agent is waiting for t-5: Show the bank details.'),
    ).toBeDefined()
  })

  it("shows the id when the item isn't on the tracker", async () => {
    renderApp(`/${exportPad}/progress-tracker`, connectionWith('d-1'))

    expect(await screen.findByText('The agent is waiting for d-1.')).toBeDefined()
  })

  it("doesn't show a line when the agent isn't waiting", async () => {
    renderApp(`/${exportPad}/progress-tracker`, connectionWith(undefined))

    await screen.findByRole('heading', { name: 'Progress tracker' })
    expect(screen.queryByText(/^The agent is waiting for/u)).toBeNull()
  })
})
