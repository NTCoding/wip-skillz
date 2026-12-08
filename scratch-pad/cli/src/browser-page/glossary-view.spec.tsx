import { act, fireEvent, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { type Glossary } from './api-responses'
import {
  exportPad,
  exportPadAddresses,
  fakeConnection,
  fakeNarrowWindow,
  glossary,
  type FakeConnection,
} from './browser-page-fixtures'
import { ScratchPadApp } from './scratch-pad-app'
import { scratchPadConnection } from './scratch-pad-connection'
import { networkReturning } from './scratch-pad-connection-fixtures'

function renderApp(path: string, fake: FakeConnection = fakeConnection()) {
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
  return { fake }
}

async function shownPage(name: string): Promise<HTMLElement> {
  return screen.findByRole('heading', { level: 1, name })
}

const sampleGlossary: Glossary = {
  terms: [
    {
      slug: 'export-job',
      term: 'export job',
      scope: undefined,
      aliases: ['export jobs'],
      definition: 'The nightly batch described in [the first retry](first-retry.md).',
      html: '<p>The nightly batch described in <a href="first-retry.md">the first retry</a>.</p>\n',
      links: [
        {
          kind: 'page',
          href: 'first-retry.md',
          page: 'pages/first-retry.md',
          headingId: undefined,
        },
      ],
      time: '2026-11-20T21:20:00.000Z',
    },
    {
      slug: 'invoice-template--tax-number',
      term: 'tax number',
      scope: 'pages/invoice-template.md',
      aliases: [],
      definition: 'VAT number shown on an invoice.',
      html: '<p>VAT number shown on an invoice.</p>\n',
      links: [],
      time: '2026-11-20T21:21:00.000Z',
    },
  ],
}

beforeEach(() => {
  vi.spyOn(window, 'scrollTo').mockImplementation(() => undefined)
})

describe('ScratchPadApp on the glossary', () => {
  it('opens the Glossary as the last view in the left navigation and shows its definitions', async () => {
    renderApp(`/${exportPad}/`)
    await shownPage('Invoice export')

    const sidebar = screen.getByRole('navigation', { name: 'Pages of the scratch pad' })
    const viewLinks = [...(sidebar.querySelector('ul')?.querySelectorAll('a') ?? [])].map(
      (link) => link.textContent,
    )
    expect(viewLinks.at(-1)).toBe('Glossary')

    await userEvent.click(screen.getByRole('link', { name: 'Glossary' }))
    await shownPage('Glossary')
    expect(screen.getByRole('link', { name: 'Glossary' }).getAttribute('aria-current')).toBe('page')
    expect(screen.getByRole('navigation', { name: 'Breadcrumb' }).textContent).toBe(
      'Invoice export/Glossary',
    )
    expect(document.getElementById('backoff-window')?.textContent).toContain('Backoff window')
  })

  it('scrolls to and marks the active term when opened with a term hash', async () => {
    const scrolled = vi.spyOn(Element.prototype, 'scrollIntoView')
    renderApp(`/${exportPad}/glossary#backoff-window`)
    await shownPage('Glossary')

    const entry = document.getElementById('backoff-window')
    await waitFor(() => expect(scrolled.mock.contexts).toContain(entry))
    expect(entry?.getAttribute('data-active')).toBe('true')
  })

  it('opens a page linked inside a glossary definition', async () => {
    renderApp(`/${exportPad}/glossary`)
    await shownPage('Glossary')

    await userEvent.click(screen.getByRole('link', { name: 'the first retry' }))
    await shownPage('First retry')
    expect(window.location.pathname).toBe(`/${exportPad}/first-retry.md`)
  })

  it('shows an empty-state notice when no glossary terms exist and loading while reading', async () => {
    const fake = fakeConnection()
    vi.spyOn(fake.connection, 'glossary').mockResolvedValue({ terms: [] })
    renderApp(`/${exportPad}/glossary`, fake)

    expect(screen.getByRole('status').textContent).toBe('Loading…')
    await shownPage('Glossary')
    expect(screen.getByRole('status').textContent).toBe('There aren’t any glossary terms yet.')
  })

  it('highlights scoped terms on a page, previews scope on hover, opens the in-page drawer on click and links to Glossary', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true })
    const fake = fakeConnection()
    vi.spyOn(fake.connection, 'glossary').mockResolvedValue(sampleGlossary)
    renderApp(`/${exportPad}/`, fake)
    await shownPage('Invoice export')

    expect(screen.queryByRole('link', { name: 'tax number' })).toBeNull()
    const termLink = await screen.findByRole('link', { name: 'export job' })
    fireEvent.mouseEnter(termLink, { buttons: 0 })
    await act(async () => {
      vi.advanceTimersByTime(200)
      await Promise.resolve()
    })
    expect(screen.getByRole('tooltip').textContent).toContain(
      'Pad-wideThe nightly batch described in the first retry.',
    )

    vi.useRealTimers()
    await userEvent.click(termLink)
    expect(document.getElementById('page-glossary-export-job')?.getAttribute('data-active')).toBe(
      'true',
    )

    await userEvent.click(screen.getByRole('link', { name: 'In glossary' }))
    await shownPage('Glossary')
    expect(window.location.hash).toBe('#export-job')
  })

  it('updates the glossary view live when a glossary SSE event arrives', async () => {
    const fake = fakeConnection()
    const glossarySpy = vi.spyOn(fake.connection, 'glossary').mockResolvedValue(sampleGlossary)
    renderApp(`/${exportPad}/glossary`, fake)
    await shownPage('Glossary')

    glossarySpy.mockResolvedValue({
      terms: [
        ...sampleGlossary.terms,
        {
          slug: 'csv',
          term: 'CSV',
          scope: undefined,
          aliases: [],
          definition: 'Comma-separated values.',
          html: '<p>Comma-separated values.</p>\n',
          links: [],
          time: '2026-11-20T21:25:00.000Z',
        },
      ],
    })
    act(() => fake.sendChange({ kind: 'glossary' }))
    await waitFor(() => expect(document.getElementById('csv')).not.toBeNull())
  })

  it('shows page-scoped terms on their own page with This page scope and groups them in Glossary', async () => {
    const fake = fakeConnection()
    vi.spyOn(fake.connection, 'glossary').mockResolvedValue(sampleGlossary)
    renderApp(`/${exportPad}/invoice-template.md`, fake)
    await shownPage('Invoice template')

    const [scopedLink] = await screen.findAllByRole('link', { name: 'tax number' })
    fireEvent.focus(scopedLink ?? document.body)
    expect(screen.getByRole('tooltip').textContent).toContain('This page')

    await userEvent.click(screen.getByRole('button', { name: /Terms on this page/ }))
    expect(
      document.getElementById('page-glossary-invoice-template--tax-number')?.textContent,
    ).toContain('This page')

    await userEvent.click(screen.getByRole('link', { name: 'All terms' }))
    await shownPage('Glossary')
    expect(screen.getByRole('heading', { level: 2, name: /Invoice template/ })).toBeDefined()
  })

  it('reads the glossary from the API connection', async () => {
    const body = JSON.stringify(glossary, (_key, value: unknown) => value ?? null)
    const network = networkReturning(new Response(body))

    await expect(scratchPadConnection(exportPad, network).glossary()).resolves.toStrictEqual(
      glossary,
    )
    expect(network.fetched).toStrictEqual([`/api/scratch-pads/${exportPad}/glossary`])
  })
})
