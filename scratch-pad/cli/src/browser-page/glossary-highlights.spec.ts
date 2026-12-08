import { describe, expect, it } from 'vitest'
import { type GlossaryTerm } from './api-responses'
import { glossaryPreviewParagraphs, glossarySpansIn } from './glossary-highlights'
import { parsedPageBody } from './page-elements'

const time = '2026-03-14T09:30:00.000Z'

function termOf(overrides: Partial<GlossaryTerm>): GlossaryTerm {
  return {
    slug: 'tax-number',
    term: 'Tax number',
    scope: undefined,
    aliases: [],
    definition: 'VAT registration number.',
    html: '<p>VAT registration number.</p>',
    links: [],
    time,
    ...overrides,
  }
}

describe('glossarySpansIn', () => {
  it('returns nothing when there are no glossary terms', () => {
    const body = parsedPageBody('<p>Each invoice shows the tax number.</p>')
    expect(glossarySpansIn(body, [])).toStrictEqual([])
  })

  it('matches terms and aliases case-insensitively with longest-first priority and word boundaries', () => {
    const tax = termOf({ slug: 'tax', term: 'Tax', aliases: ['taxes'] })
    const taxNumber = termOf({
      slug: 'tax-number',
      term: 'Tax number',
      aliases: ['tax numbers', 'VAT ID', 'tax'],
    })
    const body = parsedPageBody(
      '<p>A tax number and tax numbers differ from taxi fares and tax.</p>',
    )
    const spans = glossarySpansIn(body, [tax, taxNumber])

    expect(
      spans.map((span) => [span.node.data.slice(span.start, span.end), span.term.slug]),
    ).toStrictEqual([
      ['tax number', 'tax-number'],
      ['tax numbers', 'tax-number'],
      ['tax', 'tax'],
    ])
  })

  it('matches terms starting or ending with symbols without requiring word boundaries', () => {
    const envVar = termOf({ slug: 'pad-var', term: '$PAD' })
    const cpp = termOf({ slug: 'cpp', term: 'C++' })
    const body = parsedPageBody('<p>Use $PAD! with C++ code.</p>')
    const spans = glossarySpansIn(body, [envVar, cpp])

    expect(spans.map((span) => span.node.data.slice(span.start, span.end))).toStrictEqual([
      '$PAD',
      'C++',
    ])
  })

  it('skips code, links, headings, scripts, warnings and decision labels', () => {
    const csv = termOf({ slug: 'csv', term: 'CSV' })
    const body = parsedPageBody(
      [
        '<h1>CSV</h1>',
        '<h2>CSV</h2>',
        '<p>Write <code>CSV</code> to <a href="csv.md">CSV</a> and CSV.</p>',
        '<pre><code>CSV</code></pre>',
        '<div class="named-block-warning">CSV</div>',
        '<div class="decision-label">CSV</div>',
        '<script>CSV</script>',
      ].join(''),
    )
    const spans = glossarySpansIn(body, [csv])

    expect(spans).toHaveLength(1)
    expect(spans[0]?.node.parentElement?.tagName).toBe('P')
  })

  it('ignores Unicode case-folding mismatches that do not map back to a candidate key', () => {
    const letterS = termOf({ slug: 's', term: 's' })
    const body = parsedPageBody('<p>\u017F</p>')
    expect(glossarySpansIn(body, [letterS])).toStrictEqual([])
  })
})

describe('glossaryPreviewParagraphs', () => {
  it('extracts normalised text paragraphs from HTML blocks', () => {
    expect(
      glossaryPreviewParagraphs('<p>First   paragraph.</p><ul><li>List item.</li></ul><p>   </p>'),
    ).toStrictEqual(['First paragraph.', 'List item.'])
  })

  it('falls back to body text when there are no block elements, and returns empty for blank HTML', () => {
    expect(glossaryPreviewParagraphs('Plain   definition')).toStrictEqual(['Plain definition'])
    expect(glossaryPreviewParagraphs('   ')).toStrictEqual([])
  })
})
