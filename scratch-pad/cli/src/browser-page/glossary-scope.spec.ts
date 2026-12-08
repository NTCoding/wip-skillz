import { describe, expect, it } from 'vitest'
import { type GlossaryTerm, type PageSummary } from './api-responses'
import { exportPadAddresses } from './browser-page-fixtures'
import {
  groupedGlossary,
  pageGlossaryTerms,
  scopedGlossaryTerms,
  scopeLabelOf,
} from './glossary-scope'
import { parsedPageBody } from './page-elements'

const time = '2026-03-14T09:30:00.000Z'

function pageSummary(
  page: string,
  title: string | undefined,
  parent: string | undefined = undefined,
): PageSummary {
  return {
    page,
    file: page,
    number: undefined,
    parent,
    title,
    description: undefined,
    headings: [],
    openThreads: 0,
    waitingForNickWithSubPages: { decisions: 0, replies: 0 },
  }
}

function termOf(overrides: Partial<GlossaryTerm>): GlossaryTerm {
  return {
    slug: 'csv',
    term: 'CSV',
    scope: undefined,
    aliases: [],
    definition: 'Comma-separated values.',
    html: '<p>Comma-separated values.</p>',
    links: [],
    time,
    ...overrides,
  }
}

const pages: readonly PageSummary[] = [
  pageSummary('pages/index.md', 'Invoice export'),
  pageSummary('pages/retry-limit.md', 'Retry limit'),
  pageSummary('pages/wait-between-retries.md', 'Wait between retries', 'pages/retry-limit.md'),
  pageSummary('pages/first-retry.md', undefined, 'pages/wait-between-retries.md'),
  pageSummary('pages/invoice-template.md', 'Invoice template'),
]

describe('scopedGlossaryTerms', () => {
  const padTimeout = termOf({ slug: 'timeout', term: 'Timeout', scope: undefined })
  const retryTimeout = termOf({
    slug: 'retry-limit--timeout',
    term: 'Timeout',
    scope: 'pages/retry-limit.md',
  })
  const firstRetryTimeout = termOf({
    slug: 'first-retry--timeout',
    term: 'Timeout',
    scope: 'pages/first-retry.md',
  })
  const taxNumber = termOf({
    slug: 'invoice-template--tax-number',
    term: 'Tax number',
    scope: 'pages/invoice-template.md',
  })

  it('orders terms from current page to ancestors to pad-wide and excludes sibling scopes', () => {
    const terms = [padTimeout, retryTimeout, firstRetryTimeout, taxNumber]

    expect(scopedGlossaryTerms(terms, 'pages/first-retry.md', pages)).toStrictEqual([
      firstRetryTimeout,
      retryTimeout,
      padTimeout,
    ])
    expect(scopedGlossaryTerms(terms, 'pages/invoice-template.md', pages)).toStrictEqual([
      taxNumber,
      padTimeout,
    ])
  })
})

describe('scopeLabelOf', () => {
  it('labels pad-wide, current page, titled pages and deleted or untitled pages', () => {
    expect([
      scopeLabelOf(undefined, pages, 'pages/retry-limit.md'),
      scopeLabelOf('pages/retry-limit.md', pages, 'pages/retry-limit.md'),
      scopeLabelOf('pages/retry-limit.md', pages, 'pages/first-retry.md'),
      scopeLabelOf('pages/first-retry.md', pages),
      scopeLabelOf('pages/removed.md', pages),
    ]).toStrictEqual(['Pad-wide', 'This page', 'Retry limit', 'first-retry.md', 'removed.md'])
  })
})

describe('pageGlossaryTerms', () => {
  it('combines matched terms with terms scoped directly to the page without duplicates', () => {
    const csv = termOf({ slug: 'csv', term: 'CSV', scope: undefined })
    const own = termOf({
      slug: 'retry-limit--backoff',
      term: 'Backoff',
      scope: 'pages/retry-limit.md',
    })
    const unused = termOf({
      slug: 'unused',
      term: 'Unused',
      scope: 'pages/index.md',
    })
    const body = parsedPageBody('<p>Write CSV with exponential Backoff.</p>')

    expect(pageGlossaryTerms(body, [csv, own, unused], 'pages/retry-limit.md')).toStrictEqual([
      own,
      csv,
    ])
  })
})

describe('groupedGlossary', () => {
  it('groups pad-wide terms first, known pages in sidebar order and orphaned scopes last', () => {
    const csv = termOf({ slug: 'csv', term: 'CSV', scope: undefined })
    const untitledTerm = termOf({
      slug: 'first-retry--jitter',
      term: 'Jitter',
      scope: 'pages/first-retry.md',
    })
    const deletedTerm = termOf({
      slug: 'removed--legacy',
      term: 'Legacy',
      scope: 'pages/removed.md',
    })
    const archivedTerm = termOf({
      slug: 'archived--alpha',
      term: 'Alpha',
      scope: 'pages/archived.md',
    })

    expect(
      groupedGlossary([deletedTerm, untitledTerm, archivedTerm, csv], pages, exportPadAddresses),
    ).toStrictEqual([
      { id: 'pad-wide', title: 'Pad-wide', href: undefined, terms: [csv] },
      {
        id: 'pages/first-retry.md',
        title: 'first-retry.md',
        href: exportPadAddresses.pageHref('first-retry.md'),
        terms: [untitledTerm],
      },
      { id: 'pages/archived.md', title: 'archived.md', href: undefined, terms: [archivedTerm] },
      { id: 'pages/removed.md', title: 'removed.md', href: undefined, terms: [deletedTerm] },
    ])
  })

  it('omits the pad-wide group when every term is page-scoped', () => {
    const retryTerm = termOf({
      slug: 'retry-limit--timeout',
      term: 'Timeout',
      scope: 'pages/retry-limit.md',
    })

    expect(groupedGlossary([retryTerm], pages, exportPadAddresses)).toStrictEqual([
      {
        id: 'pages/retry-limit.md',
        title: 'Retry limit',
        href: exportPadAddresses.pageHref('retry-limit.md'),
        terms: [retryTerm],
      },
    ])
  })
})
