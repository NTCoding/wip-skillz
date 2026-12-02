import { render, screen, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { PadTable } from './pad-table'

class MissingRowError extends Error {}

const rows = [
  {
    href: '/2026-11-29-invoice-export/',
    title: 'Invoice export',
    created: '2026-11-29T09:12:00.000Z',
    updated: '2026-11-30T14:05:00.000Z',
    inbox: 3,
  },
  {
    href: '/2026-11-28-retry-limit/',
    title: 'Retry limit',
    created: '2026-11-28T08:00:00.000Z',
    updated: '2026-11-28T10:30:00.000Z',
    inbox: 0,
  },
]

function firstBodyRow(): HTMLElement {
  const [, first] = screen.getAllByRole('row')
  if (first === undefined) {
    throw new MissingRowError('The table has no row for a scratch pad.')
  }
  return first
}

describe('PadTable', () => {
  it('links to each scratch pad with its title as the text of the link', () => {
    render(<PadTable label="Scratch pads" rows={rows} />)

    expect(screen.getByText('Invoice export').closest('a')?.getAttribute('href')).toBe(
      '/2026-11-29-invoice-export/',
    )
  })

  it('names the columns so a screen reader reads the numbers', () => {
    render(<PadTable label="Scratch pads" rows={rows} />)

    const headers = screen.getAllByRole('columnheader').map((header) => header.textContent)
    expect(headers).toStrictEqual(['Scratch pad', 'Created', 'Updated', 'Inbox'])
  })

  it('writes when each scratch pad was created and when it last changed', () => {
    render(<PadTable label="Scratch pads" rows={rows} />)

    expect(within(firstBodyRow()).getByText('29 Nov 2026, 09:12')).toBeDefined()
    expect(within(firstBodyRow()).getByText('30 Nov 2026, 14:05')).toBeDefined()
  })

  it('says that the Updated column is the one that the rows are sorted by', () => {
    render(<PadTable label="Scratch pads" rows={rows} />)

    expect(screen.getByRole('columnheader', { name: 'Updated' }).getAttribute('aria-sort')).toBe(
      'descending',
    )
  })

  it('counts the items that wait in the inbox of each scratch pad', () => {
    render(<PadTable label="Scratch pads" rows={rows} />)

    expect(within(firstBodyRow()).getByText('3')).toBeDefined()
  })

  it('writes none rather than a zero when the inbox of a scratch pad is empty', () => {
    render(<PadTable label="Scratch pads" rows={rows} />)

    const rowsOfBody = screen.getAllByRole('row')
    const last = rowsOfBody[rowsOfBody.length - 1]
    expect(last === undefined ? '' : within(last).getByText('none')).toBeDefined()
  })
})
