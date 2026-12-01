import { useState } from 'react'
import { type Meta, type StoryObj } from '@storybook/react-vite'
import { ShortcutsPanel, type ShortcutGroup } from './shortcuts-panel'

const groups: readonly ShortcutGroup[] = [
  {
    title: 'Anywhere',
    rows: [
      { label: 'Search the invoices', keys: ['⌘', 'K'] },
      { label: 'Send every invoice', keys: ['⌘', '↵'] },
      { label: 'These shortcuts', keys: ['?'] },
    ],
  },
  {
    title: 'On the page',
    rows: [
      { label: 'Collapse or expand every section', keys: ['⇧', 'C'] },
      { label: 'Next page', keys: ['J'] },
    ],
  },
  {
    title: 'Reading',
    rows: [
      { label: 'Collapse or expand the sidebar', keys: ['['] },
      { label: 'Close what’s open', keys: ['Esc'] },
    ],
  },
]

const meta = {
  title: 'Design system/ShortcutsPanel',
  component: ShortcutsPanel,
  args: { groups, open: true, onOpenChange: () => undefined },
} satisfies Meta<typeof ShortcutsPanel>

export default meta

type Story = StoryObj<typeof meta>

export const Open: Story = {}

export const Closed: Story = {
  args: { open: false },
}

// The icon is the way into the panel for the mouse, so the story presses it rather than setting
// open.
function PanelOpenedByTheIcon() {
  const [open, setOpen] = useState(false)
  return <ShortcutsPanel groups={groups} open={open} onOpenChange={setOpen} />
}

export const PressTheIcon: Story = {
  render: () => <PanelOpenedByTheIcon />,
}
