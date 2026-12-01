import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useState } from 'react'
import { describe, expect, it } from 'vitest'
import { ShortcutsPanel, type ShortcutGroup } from './shortcuts-panel'

const groups: readonly ShortcutGroup[] = [
  {
    title: 'Anywhere',
    rows: [
      { label: 'Search the invoices', keys: ['⌘', 'K'] },
      { label: 'These shortcuts', keys: ['?'] },
    ],
  },
  {
    title: 'Reading',
    rows: [{ label: 'Close what’s open', keys: ['Esc'] }],
  },
]

function Panel({ initiallyOpen = false }: { readonly initiallyOpen?: boolean }) {
  const [open, setOpen] = useState(initiallyOpen)
  return <ShortcutsPanel groups={groups} open={open} onOpenChange={setOpen} />
}

describe('ShortcutsPanel', () => {
  it('shows the list of keys once Nick presses the icon', async () => {
    const user = userEvent.setup()
    render(<Panel />)
    expect(screen.queryByRole('dialog', { name: 'Keyboard shortcuts' })).toBeNull()

    await user.click(screen.getByRole('button', { name: 'Keyboard shortcuts' }))

    const panel = screen.getByRole('dialog', { name: 'Keyboard shortcuts' })
    expect(within(panel).getByText('Search the invoices')).toBeTruthy()
    expect(within(panel).getByText('K')).toBeTruthy()
  })

  it('lists every group with the label of each key', () => {
    render(<Panel initiallyOpen={true} />)

    const panel = screen.getByRole('dialog', { name: 'Keyboard shortcuts' })
    for (const group of groups) {
      expect(within(panel).getByRole('heading', { name: group.title })).toBeTruthy()
      for (const row of group.rows) {
        expect(within(panel).getByText(row.label)).toBeTruthy()
        for (const key of row.keys) {
          expect(within(panel).getAllByText(key).length).toBeGreaterThan(0)
        }
      }
    }
  })

  it('closes on Escape and puts the focus back on the icon', async () => {
    const user = userEvent.setup()
    render(<Panel initiallyOpen={true} />)

    await user.keyboard('{Escape}')

    expect(screen.queryByRole('dialog', { name: 'Keyboard shortcuts' })).toBeNull()
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Keyboard shortcuts' }))
  })

  it('stays open when Nick presses a key that isn’t Escape', async () => {
    const user = userEvent.setup()
    render(<Panel initiallyOpen={true} />)

    await user.keyboard('{j}')

    expect(screen.getByRole('dialog', { name: 'Keyboard shortcuts' })).toBeTruthy()
  })

  it('closes on the button that closes it', async () => {
    const user = userEvent.setup()
    render(<Panel initiallyOpen={true} />)

    await user.click(screen.getByRole('button', { name: 'Close the keyboard shortcuts' }))

    expect(screen.queryByRole('dialog', { name: 'Keyboard shortcuts' })).toBeNull()
  })

  it('tells Nick that a key does nothing while he types', () => {
    render(<Panel initiallyOpen={true} />)

    expect(
      screen.getByText('A key does nothing while you type in a comment or in the search.'),
    ).toBeTruthy()
  })
})
