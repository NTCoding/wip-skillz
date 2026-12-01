import { type Meta, type StoryObj } from '@storybook/react-vite'
import { PageSectionToggle } from './page-section-toggle'

// The button belongs inside the heading of its section, where it floats at the right edge.
const meta = {
  title: 'Design system/PageSectionToggle',
  component: PageSectionToggle,
  args: { level: 2, title: 'What a shop sees', open: true, onToggle: () => undefined },
  decorators: [
    (story) => (
      <h2>
        {story()}
        What a shop sees
      </h2>
    ),
  ],
} satisfies Meta<typeof PageSectionToggle>

export default meta

type Story = StoryObj<typeof meta>

export const OpenSection: Story = {}

export const CollapsedSection: Story = { args: { open: false } }

export const Level3: Story = { args: { level: 3 } }
