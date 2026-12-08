import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { PageGlossary, type PageGlossaryRow } from './page-glossary'

const entries: readonly PageGlossaryRow[] = [
  {
    id: 'page-glossary-csv',
    term: 'CSV',
    aliases: [],
    scopeLabel: 'Pad-wide',
    definition: <p>Comma-separated values file.</p>,
    glossaryHref: '/pad/glossary#csv',
    active: false,
  },
  {
    id: 'page-glossary-invoice-template--tax-number',
    term: 'Tax number',
    aliases: ['tax numbers'],
    scopeLabel: 'This page',
    definition: <p>Registration number shown on each invoice.</p>,
    glossaryHref: '/pad/glossary#invoice-template--tax-number',
    active: true,
  },
]

describe('PageGlossary', () => {
  it('shows the collapsed header with the term count and toggles on click', async () => {
    const onToggle = vi.fn<() => void>()
    const onNavigate = vi.fn<(href: string) => void>()
    render(
      <PageGlossary
        entries={entries}
        open={false}
        onToggle={onToggle}
        onNavigate={onNavigate}
        glossaryHref="/pad/glossary"
      />,
    )

    const toggle = screen.getByRole('button', { name: /Terms on this page/ })
    expect(toggle.getAttribute('aria-expanded')).toBe('false')
    expect(screen.queryByText('Registration number shown on each invoice.')).toBeNull()

    await userEvent.click(toggle)
    expect(onToggle).toHaveBeenCalledOnce()

    await userEvent.click(screen.getByRole('link', { name: 'All terms' }))
    expect(onNavigate).toHaveBeenCalledWith('/pad/glossary')
  })

  it('renders open entries with scope badges, aliases, active state and glossary links', async () => {
    const onNavigate = vi.fn<(href: string) => void>()
    const { container } = render(
      <PageGlossary
        entries={entries}
        open={true}
        onToggle={() => undefined}
        onNavigate={onNavigate}
        glossaryHref="/pad/glossary"
      />,
    )

    expect(screen.getByText('This page')).toBeDefined()
    expect(screen.getByText('Also: tax numbers')).toBeDefined()
    expect(
      container
        .querySelector('#page-glossary-invoice-template--tax-number')
        ?.getAttribute('data-active'),
    ).toBe('true')

    await userEvent.click(screen.getAllByRole('link', { name: 'In glossary' })[1] ?? container)
    expect(onNavigate).toHaveBeenCalledWith('/pad/glossary#invoice-template--tax-number')
  })
})
