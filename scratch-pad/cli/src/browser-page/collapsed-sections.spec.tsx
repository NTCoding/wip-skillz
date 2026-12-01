import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { type PageThread, type ViewedPage } from './api-responses'
import {
  exportPad,
  exportPadAddresses,
  fakeConnection,
  fakeNarrowWindow,
  type FakeConnection,
} from './browser-page-fixtures'
import { ScratchPadApp } from './scratch-pad-app'

// A page whose "Retry limit" section starts collapsed, because the agent wrote {collapsed} after the
// heading. The heading of "Wait between retries" is inside that section.
const collapsedPage: ViewedPage = {
  page: 'pages/index.md',
  title: 'Invoice export',
  html: [
    '<h1 data-lines="1-1" id="invoice-export">Invoice export</h1>',
    '<p data-lines="3-3">The job writes one file per shop.</p>',
    '<h2 data-lines="5-5" id="retry-limit" data-collapsed="true">Retry limit</h2>',
    '<p data-lines="7-7">The job retries 5 times.</p>',
    '<h3 data-lines="9-9" id="wait-between-retries">Wait between retries</h3>',
    '<p data-lines="11-11">The wait doubles with each retry.</p>',
    '<h2 data-lines="13-13" id="what-happens-next">What happens next</h2>',
    '<p data-lines="15-15">The agent reads the invoices of the day.</p>',
  ].join('\n'),
  headings: [
    { level: 1, text: 'Invoice export', id: 'invoice-export', line: 1 },
    { level: 2, text: 'Retry limit', id: 'retry-limit', line: 5 },
    { level: 3, text: 'Wait between retries', id: 'wait-between-retries', line: 9 },
    { level: 2, text: 'What happens next', id: 'what-happens-next', line: 13 },
  ],
  links: [],
  decisions: [],
}

const retriesFiveTimes: PageThread = {
  id: 'c-9',
  type: 'comment',
  page: 'pages/index.md',
  anchor: {
    firstLine: 7,
    lastLine: 7,
    selectedText: 'retries 5 times',
    prefix: 'The job',
    suffix: '.',
  },
  position: {
    kind: 'attached',
    firstLine: 7,
    lastLine: 7,
    text: 'retries 5 times',
    occurrence: 0,
    match: 'exact',
    score: 1,
  },
  waitsFor: 'nick',
  outcome: undefined,
  messages: [{ author: 'nick', text: 'Is 5 retries enough?', time: '2026-11-20T21:09:00.000Z' }],
}

function fakeWithSections(path: string, threads: PageThread[] = []): FakeConnection {
  const fake = fakeConnection()
  fake.pages.set('index.md', collapsedPage)
  fake.threads.set('index.md', threads)
  window.history.replaceState(null, '', path)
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
  return fake
}

async function renderCollapsedPage(): Promise<FakeConnection> {
  const fake = fakeWithSections(`/${exportPad}/`)
  await screen.findByRole('heading', { level: 1, name: 'Invoice export' })
  return fake
}

function outlineLink(name: string): HTMLElement {
  const outline = screen.getByRole('navigation', { name: 'Outline of Invoice export' })
  return within(outline).getByRole('link', { name })
}

beforeEach(() => {
  vi.spyOn(window, 'scrollTo').mockImplementation(() => undefined)
})

describe('a section that the agent has collapsed', () => {
  it('shows only the title of the section until Nick expands it', async () => {
    await renderCollapsedPage()
    expect(screen.getByRole('button', { name: 'Expand Retry limit' })).toBeDefined()
    expect(screen.queryByText('The job retries 5 times.')).toBeNull()
    expect(screen.getByText('The agent reads the invoices of the day.')).toBeDefined()
  })

  it('shows the blocks of the section when Nick expands it', async () => {
    await renderCollapsedPage()
    await userEvent.click(screen.getByRole('button', { name: 'Expand Retry limit' }))
    expect(screen.getByText('The job retries 5 times.')).toBeDefined()
    expect(screen.getByRole('button', { name: 'Collapse Retry limit' })).toBeDefined()
  })

  it('hides the blocks of the section again when Nick collapses it', async () => {
    await renderCollapsedPage()
    await userEvent.click(screen.getByRole('button', { name: 'Expand Retry limit' }))
    await userEvent.click(screen.getByRole('button', { name: 'Collapse Retry limit' }))
    expect(screen.queryByText('The job retries 5 times.')).toBeNull()
  })

  it('opens the section when Nick follows a link to a heading inside it', async () => {
    await renderCollapsedPage()
    await userEvent.click(outlineLink('Wait between retries'))
    expect(await screen.findByText('The wait doubles with each retry.')).toBeDefined()
    expect(screen.getByText('The job retries 5 times.')).toBeDefined()
  })

  it('shows the card of a comment in a collapsed section beside the title of that section', async () => {
    fakeWithSections(`/${exportPad}/`, [retriesFiveTimes])
    await screen.findByRole('heading', { level: 1, name: 'Invoice export' })
    expect(screen.getByRole('region', { name: 'Comment c-9' })).toBeDefined()
    expect(document.querySelector('[data-key="c-9"]')?.getAttribute('data-anchor-lines')).toBe(
      '5-5',
    )
  })

  it('opens the section that a link points into, with the sections above it', async () => {
    fakeWithSections(`/${exportPad}/#wait-between-retries`)
    expect(await screen.findByText('The wait doubles with each retry.')).toBeDefined()
    expect(screen.getByText('The job retries 5 times.')).toBeDefined()
  })
})
