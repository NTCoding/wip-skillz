import { act, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { type GlossaryTerm } from './api-responses'
import { exportPadAddresses, pageSummaries } from './browser-page-fixtures'
import { parsedPageBody } from './page-elements'
import { usePageGlossary } from './page-glossary-section'

const csvTerm: GlossaryTerm = {
  slug: 'csv',
  term: 'CSV',
  scope: undefined,
  aliases: [],
  definition: 'Comma-separated values.',
  html: '<p>Comma-separated values.</p>',
  links: [],
  time: '2026-03-14T09:30:00.000Z',
}

function Harness({
  terms,
  html,
  endText,
}: {
  readonly terms: readonly GlossaryTerm[]
  readonly html: string
  readonly endText?: string
}) {
  const body = parsedPageBody(html)
  const glossary = usePageGlossary(body, terms, 'pages/retry-limit.md', pageSummaries, {
    addresses: exportPadAddresses,
    onNavigate: () => undefined,
    loadPreview: () => Promise.resolve(undefined),
    findTask: () => undefined,
  })
  return (
    <div>
      <button type="button" onClick={() => glossary.highlights.onSelect('missing-slug')}>
        Missing
      </button>
      {glossary.withDrawer(endText === undefined ? undefined : <p>{endText}</p>)}
    </div>
  )
}

describe('usePageGlossary', () => {
  it('returns the original end content unchanged when the page has no glossary terms', () => {
    render(<Harness terms={[csvTerm]} html="<p>No matching terms.</p>" endText="Footer" />)

    expect(screen.queryByRole('region', { name: 'Terms on this page' })).toBeNull()
    expect(screen.getByText('Footer')).toBeDefined()
  })

  it('opens, toggles closed, and tolerates selecting a slug absent from the DOM', async () => {
    const scrollIntoView = vi.spyOn(Element.prototype, 'scrollIntoView')
    render(<Harness terms={[csvTerm]} html="<p>Write CSV files.</p>" />)

    await userEvent.click(screen.getByRole('button', { name: /Terms on this page/ }))
    expect(screen.getByText('Comma-separated values.')).toBeDefined()

    await userEvent.click(screen.getByRole('button', { name: /Terms on this page/ }))
    expect(screen.queryByText('Comma-separated values.')).toBeNull()

    await act(async () => {
      await userEvent.click(screen.getByRole('button', { name: 'Missing' }))
    })
    expect(scrollIntoView).not.toHaveBeenCalled()
  })
})
