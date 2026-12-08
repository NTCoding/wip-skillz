import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { GlossaryList } from './glossary-list'

describe('GlossaryList', () => {
  it('omits the group heading when there is only a pad-wide group', () => {
    render(
      <GlossaryList
        label="Glossary"
        onNavigate={() => undefined}
        groups={[
          {
            id: 'pad-wide',
            title: 'Pad-wide',
            entries: [
              {
                slug: 'csv',
                term: 'CSV',
                aliases: [],
                definition: <p>Comma-separated values file.</p>,
                active: false,
              },
            ],
          },
        ]}
      />,
    )

    expect(screen.getByText('CSV')).toBeDefined()
    expect(screen.queryByRole('heading', { level: 2 })).toBeNull()
  })

  it('renders scoped groups with links, counts, aliases and active state', async () => {
    const onNavigate = vi.fn<(href: string) => void>()
    const { container } = render(
      <GlossaryList
        label="Glossary"
        onNavigate={onNavigate}
        groups={[
          {
            id: 'pad-wide',
            title: 'Pad-wide',
            entries: [
              {
                slug: 'csv',
                term: 'CSV',
                aliases: [],
                definition: <p>Comma-separated values file.</p>,
                active: false,
              },
            ],
          },
          {
            id: 'pages/invoice-template.md',
            title: 'Invoice template',
            href: '/pad/invoice-template.md',
            entries: [
              {
                slug: 'invoice-template--tax-number',
                term: 'Tax number',
                aliases: ['tax numbers', 'VAT ID'],
                definition: <p>Registration number shown on each invoice.</p>,
                active: true,
              },
            ],
          },
        ]}
      />,
    )

    expect(screen.getByRole('heading', { level: 2, name: /Pad-wide/ })).toBeDefined()
    expect(screen.getByText('Also: tax numbers, VAT ID')).toBeDefined()
    expect(
      container.querySelector('#invoice-template--tax-number')?.getAttribute('data-active'),
    ).toBe('true')
    await userEvent.click(screen.getByRole('link', { name: 'Invoice template' }))
    expect(onNavigate).toHaveBeenCalledWith('/pad/invoice-template.md')
  })
})
