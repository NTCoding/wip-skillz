import { type GlossaryTerm, type PageSummary } from './api-responses'
import { fileOfPage, type PadAddresses } from './browser-route'
import { glossarySpansIn } from './glossary-highlights'
import { parentsOf } from './page-tree'

interface GlossaryTermGroup {
  readonly id: string
  readonly title: string
  readonly href: string | undefined
  readonly terms: readonly GlossaryTerm[]
}

function scopeRank(scope: string | undefined, chain: readonly string[]): number {
  return scope === undefined ? chain.length : chain.indexOf(scope)
}

export function scopedGlossaryTerms(
  terms: readonly GlossaryTerm[],
  page: string,
  pages: readonly PageSummary[],
): GlossaryTerm[] {
  const chain = [
    page,
    ...parentsOf(pages, page)
      .toReversed()
      .map((summary) => summary.page),
  ]
  return terms
    .filter((entry) => entry.scope === undefined || chain.includes(entry.scope))
    .toSorted((first, second) => scopeRank(first.scope, chain) - scopeRank(second.scope, chain))
}

export function scopeLabelOf(
  scope: string | undefined,
  pages: readonly PageSummary[],
  currentPage?: string,
): string {
  if (scope === undefined) {
    return 'Pad-wide'
  }
  if (scope === currentPage) {
    return 'This page'
  }
  const summary = pages.find((page) => page.page === scope)
  return summary?.title ?? fileOfPage(scope)
}

export function pageGlossaryTerms(
  body: Element,
  effectiveTerms: readonly GlossaryTerm[],
  currentPage: string,
): GlossaryTerm[] {
  const matched = glossarySpansIn(body, effectiveTerms).map((span) => span.term)
  const own = effectiveTerms.filter((entry) => entry.scope === currentPage)
  const bySlug = new Map([...matched, ...own].map((entry) => [entry.slug, entry]))
  return [...bySlug.values()].toSorted((first, second) =>
    first.term.localeCompare(second.term, 'en', { sensitivity: 'base' }),
  )
}

export function groupedGlossary(
  terms: readonly GlossaryTerm[],
  pages: readonly PageSummary[],
  addresses: PadAddresses,
): GlossaryTermGroup[] {
  const padWide = terms.filter((entry) => entry.scope === undefined)
  const padWideGroup: readonly GlossaryTermGroup[] =
    padWide.length === 0
      ? []
      : [{ id: 'pad-wide', title: 'Pad-wide', href: undefined, terms: padWide }]
  const knownPages = new Set(pages.map((summary) => summary.page))
  const pageGroups = pages.flatMap((summary): readonly GlossaryTermGroup[] => {
    const entries = terms.filter((entry) => entry.scope === summary.page)
    return entries.length === 0
      ? []
      : [
          {
            id: summary.page,
            title: summary.title ?? fileOfPage(summary.page),
            href: addresses.pageHref(fileOfPage(summary.page)),
            terms: entries,
          },
        ]
  })
  const orphanedScopes = [
    ...new Set(
      terms.flatMap((entry) =>
        entry.scope !== undefined && !knownPages.has(entry.scope) ? [entry.scope] : [],
      ),
    ),
  ].toSorted((first, second) => first.localeCompare(second, 'en', { sensitivity: 'base' }))
  const orphanedGroups: readonly GlossaryTermGroup[] = orphanedScopes.map((scope) => ({
    id: scope,
    title: fileOfPage(scope),
    href: undefined,
    terms: terms.filter((entry) => entry.scope === scope),
  }))
  return [...padWideGroup, ...pageGroups, ...orphanedGroups]
}
