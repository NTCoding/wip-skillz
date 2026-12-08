import { type Meta, type StoryObj } from '@storybook/react-vite'
import { GlossaryTerm } from './glossary-term'

const meta = {
  title: 'Design system/GlossaryTerm',
  component: GlossaryTerm,
  args: {
    term: 'Tax number',
    scopeLabel: 'Invoice template',
    paragraphs: [
      'The VAT registration number shown at the top right of each shop invoice.',
      'Guests without a company do not have a tax number.',
    ],
    href: '/2026-11-20-invoice-export/glossary#tax-number',
    onNavigate: () => undefined,
    children: 'tax number',
  },
  render: (args) => (
    <p>
      Each invoice shows the <GlossaryTerm {...args} /> of the shop. Hover over the term to read its
      definition or click to jump to the glossary.
    </p>
  ),
} satisfies Meta<typeof GlossaryTerm>

export default meta

type Story = StoryObj<typeof meta>

export const InAParagraph: Story = {}
