import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { PadList } from './pad-list'

const entries = [
  { href: '/2026-11-29-invoice-export/', title: 'Invoice export', time: '29 Nov 2026' },
  { href: '/2026-11-28-retry-limit/', title: 'Retry limit', time: '28 Nov 2026' },
]

describe('PadList', () => {
  it('links to each scratch pad with its title as the text of the link', () => {
    render(<PadList label="Scratch pads" entries={entries} />)

    expect(screen.getByText('Invoice export').closest('a')?.getAttribute('href')).toBe(
      '/2026-11-29-invoice-export/',
    )
  })

  it('shows the date of the scratch pad under its title', () => {
    render(<PadList label="Scratch pads" entries={entries} />)

    expect(screen.getByText('29 Nov 2026')).toBeDefined()
  })

  it('leaves out the date when the scratch pad doesn’t have one', () => {
    render(
      <PadList
        label="Scratch pads"
        entries={[{ href: '#research', title: 'Research', time: undefined }]}
      />,
    )

    expect(screen.getByRole('link').textContent).toBe('Research')
  })

  it('names the list of scratch pads so a keyboard and a screen reader can find it', () => {
    render(<PadList label="Scratch pads" entries={entries} />)

    expect(screen.getByRole('list', { name: 'Scratch pads' })).toBeDefined()
  })
})
