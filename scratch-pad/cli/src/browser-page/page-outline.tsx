import { type ViewedPage } from './api-responses'
import { fileOfPage, type PadAddresses } from './browser-route'
import { useCurrentSection, type PageAddress } from './current-section'
import { useShortcutAction } from './shortcuts-context'
import {
  Outline,
  type Navigate,
  type NextDecision,
  type OutlineDecisionState,
  type OutlineEntry,
} from './design-system/design-system'

interface PageOutlineProps {
  readonly addresses: PadAddresses
  readonly page: ViewedPage
  readonly onNavigate: Navigate
  readonly address: PageAddress
}

type DecisionOnPage = ViewedPage['decisions'][number]

function outlineOf(page: ViewedPage): ViewedPage['headings'] {
  return page.headings.filter((heading) => heading.level >= 2 && heading.level <= 4)
}

// The state of a decision follows its newest round of changes, because a round without an outcome
// is the round that the agent has to answer. So a decision with changes requested waits for the
// agent rather than for Nick.
function decisionState(decision: DecisionOnPage): OutlineDecisionState {
  const newest = decision.reviews.at(-1)
  if (newest !== undefined && newest.outcome === undefined) {
    return 'changes-requested'
  }
  return decision.answer === undefined ? 'open' : 'decided'
}

// The state of the decision whose question is each heading. A heading that asks a decision is the
// heading directly above the block of that decision.
function decisionStatesOf(page: ViewedPage): ReadonlyMap<string, OutlineDecisionState> {
  return new Map(
    page.decisions.flatMap((decision) =>
      decision.headingId === undefined
        ? []
        : [[decision.headingId, decisionState(decision)] as const],
    ),
  )
}

function entriesOf(page: ViewedPage): OutlineEntry[] {
  const states = decisionStatesOf(page)
  return outlineOf(page).map((heading) => ({
    id: heading.id,
    text: heading.text,
    level: heading.level,
    decision: states.get(heading.id),
  }))
}

// The decision after the section that Nick is reading, or the first decision of the page when he is
// below the last one.
function nextDecisionOf(
  entries: readonly OutlineEntry[],
  currentId: string | undefined,
): NextDecision | undefined {
  const waiting = entries.flatMap((entry, index) =>
    entry.decision === 'open' ? [{ id: entry.id, index }] : [],
  )
  const current = entries.findIndex((entry) => entry.id === currentId)
  const next = waiting.find((each) => each.index > current) ?? waiting[0]
  return next === undefined ? undefined : { id: next.id, waiting: waiting.length }
}

export function PageOutline({ addresses, page, onNavigate, address }: PageOutlineProps) {
  const entries = entriesOf(page)
  const currentSection = useCurrentSection(
    entries.map((heading) => heading.id),
    address,
  )
  const file = fileOfPage(page.page)
  const nextDecision = nextDecisionOf(entries, currentSection)
  useShortcutAction(
    'next-decision',
    nextDecision === undefined
      ? undefined
      : () => onNavigate(addresses.pageHref(file, nextDecision.id)),
  )
  return (
    <Outline
      label={`Outline of ${page.title ?? file}`}
      entries={entries}
      currentId={currentSection}
      hrefOf={(id) => addresses.pageHref(file, id)}
      onNavigate={onNavigate}
      nextDecision={nextDecision}
    />
  )
}
