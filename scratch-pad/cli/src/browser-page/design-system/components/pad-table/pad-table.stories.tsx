import { type Meta, type StoryObj } from '@storybook/react-vite'
import { PadTable } from './pad-table'

const meta = {
  title: 'Design system/PadTable',
  component: PadTable,
  args: {
    label: 'Scratch pads',
    rows: [
      {
        href: '#invoice-export',
        title: 'Invoice export',
        created: '2026-11-29T09:12:00.000Z',
        updated: '2026-11-30T14:05:00.000Z',
        inbox: 3,
      },
      {
        href: '#retry-limit',
        title: 'Retry limit',
        created: '2026-11-28T08:00:00.000Z',
        updated: '2026-11-29T16:40:00.000Z',
        inbox: 1,
      },
      {
        href: '#walkthrough-research',
        title: 'Walkthrough research',
        created: '2026-11-21T11:20:00.000Z',
        updated: '2026-11-21T11:20:00.000Z',
        inbox: 0,
      },
    ],
  },
} satisfies Meta<typeof PadTable>

export default meta

type Story = StoryObj<typeof meta>

export const ThreeScratchPads: Story = {}

export const OneScratchPad: Story = {
  args: { rows: meta.args.rows.slice(0, 1) },
}
