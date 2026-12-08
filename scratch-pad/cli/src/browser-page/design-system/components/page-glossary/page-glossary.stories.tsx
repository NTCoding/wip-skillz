import { type Meta, type StoryObj } from '@storybook/react-vite'
import { PageGlossary } from './page-glossary'

const meta = {
  title: 'Design system/PageGlossary',
  component: PageGlossary,
  args: {
    open: true,
    glossaryHref: '/2026-11-20-invoice-export/glossary',
    onToggle: () => undefined,
    onNavigate: () => undefined,
    entries: [
      {
        id: 'page-glossary-csv',
        term: 'CSV',
        aliases: [],
        scopeLabel: 'Pad-wide',
        definition: <p>Comma-separated values file written once per shop every night.</p>,
        glossaryHref: '/2026-11-20-invoice-export/glossary#csv',
        active: false,
      },
      {
        id: 'page-glossary-invoice-template--tax-number',
        term: 'Tax number',
        aliases: ['tax numbers'],
        scopeLabel: 'This page',
        definition: <p>The VAT registration identifier printed at the top right of an invoice.</p>,
        glossaryHref: '/2026-11-20-invoice-export/glossary#invoice-template--tax-number',
        active: true,
      },
    ],
  },
} satisfies Meta<typeof PageGlossary>

export default meta

type Story = StoryObj<typeof meta>

export const Open: Story = {}

export const Collapsed: Story = {
  args: {
    open: false,
  },
}
