import { useEffect, useMemo, useState, type ReactNode } from 'react'
import { type GlossaryTerm, type PageSummary } from './api-responses'
import { PageGlossary } from './design-system/design-system'
import { pageGlossaryTerms, scopedGlossaryTerms, scopeLabelOf } from './glossary-scope'
import { markdownElements, type MarkdownContext } from './pad-views'

function pageGlossaryEntryId(slug: string): string {
  return `page-glossary-${slug}`
}

function combinedEnd(drawer: ReactNode, end: ReactNode): ReactNode {
  if (drawer === undefined) {
    return end
  }
  if (end === undefined) {
    return drawer
  }
  return (
    <>
      {drawer}
      {end}
    </>
  )
}

export function usePageGlossary(
  body: Element,
  glossary: readonly GlossaryTerm[],
  currentPage: string,
  pages: readonly PageSummary[],
  context: MarkdownContext,
) {
  const effectiveTerms = useMemo(
    () => scopedGlossaryTerms(glossary, currentPage, pages),
    [glossary, currentPage, pages],
  )
  const inPageTerms = useMemo(
    () => pageGlossaryTerms(body, effectiveTerms, currentPage),
    [body, effectiveTerms, currentPage],
  )
  const [state, setState] = useState<{
    readonly open: boolean
    readonly activeSlug: string | undefined
    readonly scrollTick: number
  }>({ open: false, activeSlug: undefined, scrollTick: 0 })

  useEffect(() => {
    if (!state.open || state.activeSlug === undefined) {
      return
    }
    const element = document.getElementById(pageGlossaryEntryId(state.activeSlug))
    if (element !== null) {
      element.scrollIntoView({ block: 'nearest' })
      element.focus({ preventScroll: true })
    }
  }, [state])

  const openTerm = (slug: string): void =>
    setState((current) => ({ open: true, activeSlug: slug, scrollTick: current.scrollTick + 1 }))

  const toggle = (): void =>
    setState((current) => ({
      open: !current.open,
      activeSlug: current.open ? undefined : current.activeSlug,
      scrollTick: current.scrollTick,
    }))

  const drawer =
    inPageTerms.length === 0 ? undefined : (
      <PageGlossary
        entries={inPageTerms.map((entry) => ({
          id: pageGlossaryEntryId(entry.slug),
          term: entry.term,
          aliases: entry.aliases,
          scopeLabel: scopeLabelOf(entry.scope, pages, currentPage),
          definition: markdownElements(entry.html, entry.links, context),
          glossaryHref: context.addresses.glossaryHref(entry.slug),
          active: entry.slug === state.activeSlug,
        }))}
        open={state.open}
        onToggle={toggle}
        onNavigate={context.onNavigate}
        glossaryHref={context.addresses.glossaryHref()}
      />
    )

  return {
    highlights: {
      terms: effectiveTerms,
      scopeLabelOf: (term: GlossaryTerm) => scopeLabelOf(term.scope, pages, currentPage),
      glossaryHref: context.addresses.glossaryHref,
      onSelect: openTerm,
    },
    withDrawer: (end: ReactNode) => combinedEnd(drawer, end),
  }
}
