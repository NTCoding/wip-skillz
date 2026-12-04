import { screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  exportedPadJson,
  exportPad,
  fakeNarrowWindow,
  indexPage,
  pageSummaries,
  progressTracker,
} from './browser-page-fixtures'
import { MissingHomeRootError, MissingPageRootError, startBrowserPage } from './start-browser-page'

const responses: Readonly<Record<string, unknown>> = {
  '/api/scratch-pads': {
    scratchPads: [
      {
        name: '2026-03-04-retry-limit',
        created: '2026-03-04T09:00:00.000Z',
        updated: '2026-03-04T09:00:00.000Z',
        waiting: 1,
      },
      {
        name: '2026-03-14-export-job',
        created: '2026-03-14T09:30:00.000Z',
        updated: '2026-03-14T10:00:00.000Z',
        waiting: 0,
      },
    ],
  },
  [`/api/scratch-pads/${exportPad}/pages`]: { pages: pageSummaries },
  [`/api/scratch-pads/${exportPad}/pages/index.md`]: indexPage,
  [`/api/scratch-pads/${exportPad}/progress-tracker`]: progressTracker,
  [`/api/scratch-pads/${exportPad}/decision-log`]: { decisions: [] },
  [`/api/scratch-pads/${exportPad}/improvements`]: { improvements: [], notes: [] },
}

class FakeEventSource {
  static readonly opened: string[] = []

  constructor(url: string) {
    FakeEventSource.opened.push(url)
  }

  addEventListener(): void {
    return undefined
  }

  close(): void {
    return undefined
  }
}

beforeEach(() => {
  vi.stubGlobal('EventSource', FakeEventSource)
  vi.stubGlobal('matchMedia', () => fakeNarrowWindow())
  vi.spyOn(window, 'scrollTo').mockImplementation(() => undefined)
  vi.spyOn(window, 'fetch').mockImplementation((url) =>
    Promise.resolve(
      new Response(JSON.stringify(responses[String(url)], (_key, value: unknown) => value ?? null)),
    ),
  )
  window.history.replaceState(null, '', `/${exportPad}/`)
})

afterEach(() => {
  document.body.replaceChildren()
})

describe('startBrowserPage', () => {
  it('renders the scratch pad of the page and opens its stream of changes when the page has a root', async () => {
    document.body.innerHTML = `<div id="scratch-pad-page" data-scratch-pad="${exportPad}"></div>`
    startBrowserPage()
    expect((await screen.findByRole('heading', { level: 1, name: 'Invoice export' })).id).toBe(
      'invoice-export',
    )
    expect(FakeEventSource.opened).toContain(`/api/scratch-pads/${exportPad}/changes`)
  })

  it('renders the scratch pad from the data of the export without the server when the page is an export', async () => {
    document.body.innerHTML = [
      `<div id="scratch-pad-page" data-scratch-pad="${exportPad}"></div>`,
      `<script type="application/json" id="scratch-pad-export">${exportedPadJson}</script>`,
    ].join('')
    window.history.replaceState(null, '', '/Users/jo/export.html#/invoice-template.md')
    startBrowserPage()
    expect((await screen.findByRole('heading', { level: 1, name: 'Invoice template' })).id).toBe(
      'invoice-template',
    )
    expect(window.fetch).not.toHaveBeenCalled()
  })

  it('opens the page that a single page export names, without the views of the scratch pad', async () => {
    document.body.innerHTML = [
      `<div id="scratch-pad-page" data-scratch-pad="${exportPad}"></div>`,
      `<script type="application/json" id="scratch-pad-export" data-opening-page="invoice-template.md">${exportedPadJson}</script>`,
    ].join('')
    window.history.replaceState(null, '', '/Users/jo/invoice-template.html')
    startBrowserPage()
    expect((await screen.findByRole('heading', { level: 1, name: 'Invoice template' })).id).toBe(
      'invoice-template',
    )
    expect(screen.queryByRole('link', { name: 'Progress tracker' })).toBeNull()
    expect(screen.queryByRole('button', { name: 'Keyboard shortcuts' })).toBeNull()
  })

  it('shows the button for the desktop notifications when the browser has the Notification API', async () => {
    vi.stubGlobal('Notification', { permission: 'default' })
    document.body.innerHTML = `<div id="scratch-pad-page" data-scratch-pad="${exportPad}"></div>`
    startBrowserPage()
    expect(
      (await screen.findByRole('button', { name: 'Turn on desktop notifications' })).title,
    ).toBe('Turn on desktop notifications')
  })

  it('doesn’t show the button for the desktop notifications when the page is an export', async () => {
    vi.stubGlobal('Notification', { permission: 'default' })
    document.body.innerHTML = [
      `<div id="scratch-pad-page" data-scratch-pad="${exportPad}"></div>`,
      `<script type="application/json" id="scratch-pad-export">${exportedPadJson}</script>`,
    ].join('')
    window.history.replaceState(null, '', '/Users/jo/export.html#/invoice-template.md')
    startBrowserPage()
    await screen.findByRole('heading', { level: 1, name: 'Invoice template' })
    expect(screen.queryByRole('button', { name: /desktop notifications/ })).toBeNull()
  })

  it('throws MissingPageRootError when the page doesn’t have a root', () => {
    expect(() => startBrowserPage()).toThrow(MissingPageRootError)
    expect(() => startBrowserPage()).toThrow(
      'The page doesn’t have an element with the id scratch-pad-page and a data-scratch-pad.',
    )
  })

  it('throws MissingPageRootError when the root doesn’t name a scratch pad', () => {
    document.body.innerHTML = '<div id="scratch-pad-page"></div>'
    expect(() => startBrowserPage()).toThrow(MissingPageRootError)
  })
})

describe('startBrowserPage on the home page', () => {
  it('renders the scratch pads of the folder when the page has the root of the home page', async () => {
    document.body.innerHTML =
      '<div id="scratch-pad-home" data-pads-home="/Users/jo/scratchpads"></div>'
    window.history.replaceState(null, '', '/')
    startBrowserPage()

    const links = await screen.findAllByRole('link')
    expect(links.map((link) => link.getAttribute('href'))).toStrictEqual([
      '/2026-03-14-export-job/',
      '/2026-03-04-retry-limit/',
    ])
  })

  it('throws MissingHomeRootError when the root of the home page doesn’t name the folder', () => {
    document.body.innerHTML = '<div id="scratch-pad-home"></div>'
    expect(() => startBrowserPage()).toThrow(MissingHomeRootError)
    expect(() => startBrowserPage()).toThrow(
      'The home page doesn’t have an element with the id scratch-pad-home and a data-pads-home.',
    )
  })
})

describe('the entry of the bundle', () => {
  it('starts the browser page when the bundle is loaded', async () => {
    document.body.innerHTML = `<div id="scratch-pad-page" data-scratch-pad="${exportPad}"></div>`
    await import('./browser-page')
    expect((await screen.findByRole('heading', { level: 1, name: 'Invoice export' })).tagName).toBe(
      'H1',
    )
  })
})
