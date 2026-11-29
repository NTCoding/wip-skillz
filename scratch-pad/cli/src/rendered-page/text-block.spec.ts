import { describe, expect, it } from 'vitest'
import { renderedInvoicePage } from './rendered-page-fixtures'

describe('the text block of a rendered page', () => {
  it('renders the Markdown of the block when the type is markdown', () => {
    const page = renderedInvoicePage([
      ':::text type=markdown',
      'The **goal** of this MR is one sentence.',
      ':::',
    ])

    expect(page.problems).toStrictEqual([])
    expect(page.html).toBe(
      [
        '<div class="text-block" data-lines="1-3">',
        '<p>The <strong>goal</strong> of this MR is one sentence.</p>',
        '</div>',
        '',
      ].join('\n'),
    )
  })

  it('renders the lists and the paragraphs of the block like any other Markdown', () => {
    const page = renderedInvoicePage([
      ':::text type=markdown',
      'The goal is one sentence.',
      '',
      '- the first point',
      '- the second point',
      ':::',
    ])

    expect(page.problems).toStrictEqual([])
    expect(page.html).toContain('<li>the first point</li>')
    expect(page.html).toContain('<li>the second point</li>')
  })

  it('reports a block without a type', () => {
    const page = renderedInvoicePage([':::text', 'Some text.', ':::'])

    expect(page.problems).toStrictEqual([
      { line: 1, text: 'the :::text block needs a type. Write :::text type=markdown' },
    ])
  })

  it("reports a type that the block doesn't know", () => {
    const page = renderedInvoicePage([':::text type=html', 'Some text.', ':::'])

    expect(page.problems).toStrictEqual([
      { line: 1, text: '"html" isn\'t a type of the :::text block. Write type=markdown' },
    ])
  })
})
