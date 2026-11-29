import { type Meta, type StoryObj } from '@storybook/react-vite'
import { PadList } from './pad-list'

const meta = {
  title: 'Design system/PadList',
  component: PadList,
  args: {
    label: 'Scratch pads',
    entries: [
      { href: '#invoice-export', title: 'Invoice export', time: '29 Nov 2026' },
      { href: '#retry-limit', title: 'Retry limit', time: '28 Nov 2026' },
      { href: '#walkthrough-research', title: 'walkthrough-research', time: undefined },
    ],
  },
} satisfies Meta<typeof PadList>

export default meta

type Story = StoryObj<typeof meta>

export const ThreeScratchPads: Story = {}
