import { type Glossary, type PageSummary } from './api-responses'
import { GlossaryList, Notice, ReadingColumn } from './design-system/design-system'
import { groupedGlossary } from './glossary-scope'
import { markdownElements, type MarkdownContext } from './pad-views'

interface GlossaryViewProps {
  readonly glossary: Glossary
  readonly pages: readonly PageSummary[]
  readonly openTerm: string | undefined
  readonly context: MarkdownContext
}

export function GlossaryView({ glossary, pages, openTerm, context }: GlossaryViewProps) {
  const groups = groupedGlossary(glossary.terms, pages, context.addresses).map((group) => ({
    id: group.id,
    title: group.title,
    href: group.href,
    entries: group.terms.map((entry) => ({
      slug: entry.slug,
      term: entry.term,
      aliases: entry.aliases,
      definition: markdownElements(entry.html, entry.links, context),
      active: entry.slug === openTerm,
    })),
  }))
  return (
    <ReadingColumn>
      <h1>Glossary</h1>
      {groups.length === 0 ? (
        <Notice tone="info">There aren’t any glossary terms yet.</Notice>
      ) : (
        <GlossaryList label="Glossary" groups={groups} onNavigate={context.onNavigate} />
      )}
    </ReadingColumn>
  )
}
