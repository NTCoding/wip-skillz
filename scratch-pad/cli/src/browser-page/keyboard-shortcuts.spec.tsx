import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import {
  exportPad,
  exportPadAddresses,
  fakeConnection,
  fakeNarrowWindow,
  type FakeConnection,
} from './browser-page-fixtures'
import { ScratchPadApp } from './scratch-pad-app'
import { shortcuts } from './shortcuts'

function renderApp(path: string, fake: FakeConnection = fakeConnection()) {
  window.history.replaceState(null, '', path)
  const rendered = render(
    <ScratchPadApp
      pad={exportPad}
      addresses={exportPadAddresses}
      connection={fake.connection}
      writing={fake.connection}
      settings={window.localStorage}
      narrowWindow={fakeNarrowWindow()}
      search={fake.connection.search}
    />,
  )
  return { ...rendered, fake }
}

async function shownPage(name: string): Promise<HTMLElement> {
  return screen.findByRole('heading', { level: 1, name })
}

function press(init: KeyboardEventInit): void {
  fireEvent.keyDown(document.body, init)
}

// The index page of the fake has 3 sections, which are the 2 headings of level 2 and the heading
// of level 3 below the first one.
const sectionsOnTheIndex = 3

// The control that collapses the sidebar is labelled the same way as the control of a section, so
// the count of the sections leaves it out.
function sectionToggles(direction: 'Collapse' | 'Expand'): HTMLElement[] {
  return screen.getAllByRole('button').filter((button) => {
    const label = button.getAttribute('aria-label')
    return (
      label !== null && label.startsWith(`${direction} `) && label !== `${direction} the sidebar`
    )
  })
}

beforeEach(() => {
  vi.spyOn(window, 'scrollTo').mockImplementation(() => undefined)
})

describe('the keyboard shortcuts of the page', () => {
  it('lists every key that the page answers in the panel when Nick presses the question mark', async () => {
    renderApp(`/${exportPad}/`)
    await shownPage('Invoice export')

    press({ key: '?' })

    const panel = await screen.findByRole('dialog', { name: 'Keyboard shortcuts' })
    // The index page is the first page, so there is no page before it to go back to.
    const answered = shortcuts.filter((shortcut) => shortcut.action !== 'previous-page')
    for (const shortcut of answered) {
      expect(within(panel).getByText(shortcut.label)).toBeTruthy()
    }
  })

  it('leaves the keys out of the panel that this page does not answer', async () => {
    renderApp(`/${exportPad}/`)
    await shownPage('Invoice export')

    press({ key: '?' })

    const panel = await screen.findByRole('dialog', { name: 'Keyboard shortcuts' })
    expect(within(panel).queryByText('Previous page')).toBeNull()
  })

  it('collapses every section of the page when Nick presses Shift and C', async () => {
    renderApp(`/${exportPad}/`)
    await shownPage('Invoice export')
    await waitFor(() => expect(sectionToggles('Collapse')).toHaveLength(sectionsOnTheIndex))

    press({ key: 'C', shiftKey: true })

    expect(sectionToggles('Collapse')).toHaveLength(0)
    // The heading of the section inside "Retry limit" goes with the section above it, so only the
    // sections that aren't inside another one are left to count.
    expect(sectionToggles('Expand').length).toBeGreaterThan(0)
  })

  it('opens every section again when Nick presses Shift and C a second time', async () => {
    renderApp(`/${exportPad}/`)
    await shownPage('Invoice export')
    await waitFor(() => expect(sectionToggles('Collapse')).toHaveLength(sectionsOnTheIndex))

    press({ key: 'C', shiftKey: true })
    press({ key: 'C', shiftKey: true })

    expect(sectionToggles('Collapse')).toHaveLength(sectionsOnTheIndex)
    expect(sectionToggles('Expand')).toHaveLength(0)
  })

  it('goes to the next page when Nick presses J', async () => {
    renderApp(`/${exportPad}/`)
    await shownPage('Invoice export')
    // The key steps through the pages of the sidebar, so the list of pages has to be there first.
    await screen.findByRole('link', { name: 'Invoice template' })

    press({ key: 'j' })

    await shownPage('Invoice template')
    expect(screen.queryByRole('heading', { level: 1, name: 'Invoice export' })).toBeNull()
  })

  it('goes to the decision that waits for an answer when Nick presses D', async () => {
    renderApp(`/${exportPad}/`)
    await shownPage('Invoice export')

    press({ key: 'd' })

    await waitFor(() => expect(window.location.hash).toBe('#will-the-export-job-retry-8-times'))
  })

  it('opens the Inbox in the top bar and moves the focus into it when Nick presses I', async () => {
    renderApp(`/${exportPad}/`)
    await shownPage('Invoice export')

    press({ key: 'i' })

    const menu = await screen.findByRole('menu', { name: 'Needs your answer' })
    const [first] = within(menu).getAllByRole('menuitem')
    expect(document.activeElement).toBe(first)
  })

  it('goes to the next thread that isn’t resolved when Nick presses T', async () => {
    renderApp(`/${exportPad}/`)
    await shownPage('Invoice export')

    // The grammar note is above the question of Nick, so the key goes down the page and it starts
    // again at the note after the question.
    press({ key: 't' })
    await waitFor(() => expect(window.location.hash).toBe('#g-1'))

    press({ key: 't' })
    await waitFor(() => expect(window.location.hash).toBe('#c-1'))

    press({ key: 't' })
    await waitFor(() => expect(window.location.hash).toBe('#g-1'))
  })

  it('collapses the sidebar when Nick presses [', async () => {
    renderApp(`/${exportPad}/`)
    await shownPage('Invoice export')
    expect(screen.getByRole('button', { name: 'Collapse the sidebar' })).toBeTruthy()

    press({ key: '[' })

    await waitFor(() =>
      expect(screen.getByRole('button', { name: 'Expand the sidebar' })).toBeTruthy(),
    )
  })

  it('goes to the previous page when Nick presses K', async () => {
    renderApp(`/${exportPad}/invoice-template.md`)
    await shownPage('Invoice template')
    await screen.findByRole('link', { name: 'Invoice template' })

    press({ key: 'k' })

    await shownPage('Invoice export')
    expect(screen.queryByRole('heading', { level: 1, name: 'Invoice template' })).toBeNull()
  })

  it('sends every item in the Outbox when Nick presses Command and Enter', async () => {
    const fake = fakeConnection()
    const sendOutbox = vi.spyOn(fake.connection, 'sendOutbox')
    renderApp(`/${exportPad}/`, fake)
    await shownPage('Invoice export')

    press({ key: 'Enter', metaKey: true })

    expect(sendOutbox).toHaveBeenCalledWith()
  })

  it('opens the Outbox in the top bar with the focus in it when Nick presses O', async () => {
    renderApp(`/${exportPad}/`)
    await shownPage('Invoice export')

    press({ key: 'o' })

    // The fake has an empty Outbox, which doesn't have an item to put the focus on.
    const panel = await screen.findByRole('group', { name: 'Outbox' })
    expect(document.activeElement).toBe(panel)
  })

  it('does nothing while Nick types in the search', async () => {
    const user = userEvent.setup()
    renderApp(`/${exportPad}/`)
    await shownPage('Invoice export')
    press({ key: 'k', metaKey: true })
    const field = await screen.findByRole('combobox', { name: 'Search the pages' })

    await user.type(field, 'c')

    await waitFor(() => expect(sectionToggles('Collapse')).toHaveLength(sectionsOnTheIndex))
  })
})
