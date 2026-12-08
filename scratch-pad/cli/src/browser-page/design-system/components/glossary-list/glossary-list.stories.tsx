import { type Meta, type StoryObj } from '@storybook/react-vite'
import { GlossaryList } from './glossary-list'

const meta = {
  title: 'Design system/GlossaryList',
  component: GlossaryList,
  args: {
    label: 'Glossary',
    onNavigate: () => undefined,
    groups: [
      {
        id: 'pad-wide',
        title: 'Pad-wide',
        entries: [
          {
            slug: 'csv',
            term: 'CSV',
            aliases: [],
            definition: <p>Comma-separated values file written for each shop every night.</p>,
            active: false,
          },
        ],
      },
      {
        id: 'pages/invoice-template.md',
        title: 'Invoice template',
        href: '/2026-11-20-invoice-export/invoice-template.md',
        entries: [
          {
            slug: 'invoice-template--tax-number',
            term: 'Tax number',
            aliases: ['tax numbers', 'VAT ID'],
            definition: (
              <p>The VAT registration number shown at the top right of each shop invoice.</p>
            ),
            active: true,
          },
        ],
      },
    ],
  },
} satisfies Meta<typeof GlossaryList>

export default meta

type Story = StoryObj<typeof meta>

export const GroupedTerms: Story = {}
