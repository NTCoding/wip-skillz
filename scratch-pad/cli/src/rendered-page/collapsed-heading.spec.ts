import { describe, expect, it } from 'vitest'
import { collapsedHeadingProblems } from './collapsed-heading'
import { pageMarkdownParser } from './page-markdown-parser'
import { invoiceHtml, renderedInvoicePage } from './rendered-page-fixtures'

describe('the {collapsed} marker of a heading', () => {
  it('marks the section of a heading as collapsed and takes the marker out of the title', () => {
    const rendered = renderedInvoicePage([
      '## Retry limit {collapsed}',
      '',
      'The job retries 5 times.',
    ])
    expect(rendered.html).toContain('id="retry-limit">Retry limit</h2>')
    expect(rendered.html).toContain('data-collapsed="true"')
    expect(rendered.headings.map((heading) => heading.text)).toStrictEqual(['Retry limit'])
  })

  it('leaves the section of a heading expanded when the heading doesn’t have the marker', () => {
    expect(invoiceHtml(['## Retry limit'])).toBe(
      '<h2 data-lines="1-1" id="retry-limit">Retry limit</h2>\n',
    )
  })

  it('marks a heading of level 3 or 4 as collapsed too', () => {
    expect(renderedInvoicePage(['### Wait between retries {collapsed}']).html).toContain(
      'data-collapsed="true" data-lines="1-1" id="wait-between-retries">Wait between retries</h3>',
    )
    expect(renderedInvoicePage(['#### The first wait {collapsed}']).html).toContain(
      'data-collapsed="true" data-lines="1-1" id="the-first-wait">The first wait</h4>',
    )
  })

  it('reports a marker on a heading that doesn’t have a section', () => {
    const rendered = renderedInvoicePage(['# Invoice template {collapsed}'])
    expect(rendered.problems).toStrictEqual([
      {
        line: 1,
        text: 'the {collapsed} marker only collapses a heading of level 2, 3 or 4. Write this heading with ##, ### or ####',
      },
    ])
  })

  it('reports a marker on a heading without lines at the first line of the page', () => {
    const tokens = pageMarkdownParser.parse('# Invoice template {collapsed}', {})
    tokens.forEach((token) => {
      token.map = null
    })
    expect(collapsedHeadingProblems(tokens).map((problem) => problem.line)).toStrictEqual([1])
  })

  it('leaves a marker alone when it isn’t at the end of the heading', () => {
    expect(invoiceHtml(['## What {collapsed} means'])).toBe(
      '<h2 data-lines="1-1" id="what-collapsed-means">What {collapsed} means</h2>\n',
    )
  })
})
