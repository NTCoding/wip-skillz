import { type ReactNode } from 'react'
import {
  type GlossaryTerm as GlossaryTermEntry,
  type QueuedComment,
  type ThreadType,
} from './api-responses'
import { GlossaryTerm, Highlight } from './design-system/design-system'
import {
  glossaryPreviewParagraphs,
  glossarySpansIn,
  type GlossarySpan,
} from './glossary-highlights'
import { headingTags } from './page-elements'
import { queuedKey } from './queued-items'
import { type BlockSelection } from './selected-block'
import { taskReferenceScheme } from './task-references'
import { isResolved } from './thread-state'
import { type PlacedThread } from './thread-anchors'

export interface TextHighlight {
  readonly thread: string
  readonly kind: ThreadType
  readonly active: boolean
  readonly blockLines: string
  readonly selectedText: string
  readonly occurrence: number
}

// The draft of a new thread, which the page highlights from where Nick selected the text
interface DraftHighlight {
  readonly kind: ThreadType
  readonly selection: BlockSelection
}

// The text that the page highlights: the selected text of each thread, the selected text of each
// comment in the outbox and the text of the draft that Nick is writing. A resolved thread doesn't
// highlight anything, because its card is hidden behind its marker.
export function highlightsOf(
  placed: readonly PlacedThread[],
  queued: readonly PlacedThread<QueuedComment>[],
  active: string | undefined,
  draft: DraftHighlight | undefined,
): TextHighlight[] {
  const ofThreads = placed.flatMap(({ thread, highlight }) =>
    highlight === undefined || isResolved(thread)
      ? []
      : [{ thread: thread.id, kind: thread.type, active: thread.id === active, ...highlight }],
  )
  const ofQueued = queued.flatMap(({ thread, highlight }) => {
    const key = queuedKey(thread)
    return highlight === undefined
      ? []
      : [{ thread: key, kind: 'comment' as const, active: key === active, ...highlight }]
  })
  const ofDraft =
    draft === undefined
      ? []
      : [
          {
            thread: 'draft',
            kind: draft.kind,
            active: true,
            blockLines: draft.selection.lines,
            selectedText: draft.selection.selectedText,
            occurrence: draft.selection.occurrence,
          },
        ]
  return [...ofThreads, ...ofQueued, ...ofDraft]
}

interface TextSpan {
  readonly node: Text
  readonly start: number
  readonly end: number
}

interface CharacterPosition {
  readonly node: Text
  readonly offset: number
}

// After Nick has opened a result of the search, the page highlights every copy of the query in the
// text under the heading of the result. A result without a heading id is before the first heading.
export interface SearchMatchOnPage {
  readonly headingId: string | undefined
  readonly query: string
}

const searchMatch = 'search match'

interface MarkedSpan extends TextSpan {
  readonly highlight: TextHighlight | typeof searchMatch
}

const whitespace = /\s/
const hiddenTags = new Set(['SCRIPT', 'STYLE', 'IFRAME', 'OBJECT', 'EMBED'])

function withoutWhitespace(text: string): string {
  return text.replaceAll(/\s+/g, '')
}

// The text of a task reference, like task:t-4, isn't part of the text that a thread is attached
// to, which visible-text.ts explains.
function textNodesOf(node: Node): Text[] {
  if (node instanceof Text) {
    return [node]
  }
  if (
    node instanceof Element &&
    (hiddenTags.has(node.tagName) ||
      String(node.getAttribute('href')).startsWith(taskReferenceScheme))
  ) {
    return []
  }
  return [...node.childNodes].flatMap(textNodesOf)
}

function visiblePositions(nodes: readonly Text[]): CharacterPosition[] {
  return nodes.flatMap((node) =>
    node.data
      .split('')
      .flatMap((character, offset) => (whitespace.test(character) ? [] : [{ node, offset }])),
  )
}

function placeOf(text: string, target: string, occurrence: number, from = 0): number {
  const found = text.indexOf(target, from)
  return occurrence === 0 || found === -1
    ? found
    : placeOf(text, target, occurrence - 1, found + target.length)
}

export function occurrenceAfter(textBefore: string, selectedText: string): number {
  const target = withoutWhitespace(selectedText)
  const start = withoutWhitespace(textBefore).length
  const text = `${withoutWhitespace(textBefore)}${target}`
  const countFrom = (from: number, count: number): number => {
    const found = text.indexOf(target, from)
    return found === -1 || found >= start ? count : countFrom(found + target.length, count + 1)
  }
  return target === '' ? 0 : countFrom(0, 0)
}

function visibleText(positions: readonly CharacterPosition[]): string {
  return positions.map((position) => position.node.data[position.offset]).join('')
}

export function selectedTextIn(
  block: Element,
  selectedText: string,
  occurrence = 0,
): TextSpan[] | undefined {
  const target = withoutWhitespace(selectedText)
  const nodes = textNodesOf(block)
  const positions = visiblePositions(nodes)
  const at = placeOf(visibleText(positions), target, occurrence)
  return spansBetween(nodes, positions[at], positions[at + target.length - 1])
}

function spansBetween(
  nodes: readonly Text[],
  first: CharacterPosition | undefined,
  last: CharacterPosition | undefined,
): TextSpan[] | undefined {
  if (first === undefined || last === undefined) {
    return undefined
  }
  const covered = nodes.slice(nodes.indexOf(first.node), nodes.indexOf(last.node) + 1)
  return covered.map((node) => ({
    node,
    start: node === first.node ? first.offset : 0,
    end: node === last.node ? last.offset + 1 : node.length,
  }))
}

function topLevelBlock(body: Element, lines: string): Element | undefined {
  return [...body.children].find((child) => child.getAttribute('data-lines') === lines)
}

function markedSpans(body: Element, highlight: TextHighlight): MarkedSpan[] {
  const block = topLevelBlock(body, highlight.blockLines)
  const spans =
    block === undefined
      ? undefined
      : selectedTextIn(block, highlight.selectedText, highlight.occurrence)
  return (spans ?? []).map((span) => ({ ...span, highlight }))
}

// The query is matched in the same way as the server matches it, without upper or lower case. The
// whitespace is left out, in the same way as for the selected text of a thread.
function queryCopiesIn(block: Element, query: string): TextSpan[] {
  const target = withoutWhitespace(query)
  if (target === '') {
    return []
  }
  const nodes = textNodesOf(block)
  const positions = visiblePositions(nodes)
  const pattern = new RegExp(target.replaceAll(/[$()*+.?[\\\]^{|}]/g, String.raw`\$&`), 'giu')
  return [...visibleText(positions).matchAll(pattern)].flatMap((match) =>
    spansOver(positions.slice(match.index, match.index + match[0].length)),
  )
}

// Each text node that contains a part of the copy has one span, from the first character of the
// copy in that node to the last one.
function spansOver(covered: readonly CharacterPosition[]): TextSpan[] {
  return [...new Set(covered.map((position) => position.node))].map((node) => {
    const offsets = covered
      .filter((position) => position.node === node)
      .map((position) => position.offset)
    return { node, start: Math.min(...offsets), end: Math.max(...offsets) + 1 }
  })
}

// The blocks under a heading start with the heading itself and end before the next heading. Without
// a heading id, the blocks are the ones before the first heading. A decision block is left out,
// because the search skips the decisions.
function blocksUnder(body: Element, headingId: string | undefined): Element[] {
  const blocks = [...body.children]
  const isHeading = (block: Element): boolean => headingTags.has(block.tagName)
  const start =
    headingId === undefined
      ? -1
      : blocks.findIndex((block) => isHeading(block) && block.id === headingId)
  if (headingId !== undefined && start === -1) {
    return []
  }
  const next = blocks.findIndex((block, index) => index > start && isHeading(block))
  const end = next === -1 ? blocks.length : next
  return blocks
    .slice(Math.max(start, 0), end)
    .filter((block) => !block.classList.contains('decision'))
}

function searchSpans(body: Element, match: SearchMatchOnPage | undefined): MarkedSpan[] {
  return match === undefined
    ? []
    : blocksUnder(body, match.headingId)
        .flatMap((block) => queryCopiesIn(block, match.query))
        .map((span) => ({ ...span, highlight: searchMatch }))
}

// A search match is shown over the highlight of a thread. The highlight keeps the ids of the threads
// so that their cards are still placed beside the text.
function pieceOf(node: Text, spans: readonly MarkedSpan[], start: number, end: number): ReactNode {
  const text = node.data.slice(start, end)
  const covering = spans.filter((span) => span.start <= start && span.end >= end)
  const threads = covering.flatMap((span) =>
    span.highlight === searchMatch ? [] : [span.highlight],
  )
  const shown = threads.find((highlight) => highlight.active) ?? threads[0]
  const searched = covering.length > threads.length
  if (covering.length === 0) {
    return text
  }
  return (
    <Highlight
      key={start}
      threads={threads.map((highlight) => highlight.thread)}
      kind={shown === undefined || searched ? 'search' : shown.kind}
      active={threads.some((highlight) => highlight.active)}
    >
      {text}
    </Highlight>
  )
}

interface GlossaryHighlightContext {
  readonly terms: readonly GlossaryTermEntry[]
  readonly scopeLabelOf: (term: GlossaryTermEntry) => string
  readonly glossaryHref: (slug: string) => string
  readonly onSelect: (slug: string) => void
}

function renderPlainRange(
  node: Text,
  spans: readonly MarkedSpan[],
  from: number,
  to: number,
): readonly ReactNode[] {
  const cuts = [
    ...new Set([
      to,
      ...spans.flatMap((span) => [span.start, span.end]).filter((cut) => cut > from && cut < to),
    ]),
  ].toSorted((first, second) => first - second)
  return cuts.reduce<{ readonly start: number; readonly pieces: readonly ReactNode[] }>(
    (done, end) => ({
      start: end,
      pieces: [...done.pieces, pieceOf(node, spans, done.start, end)],
    }),
    { start: from, pieces: [] },
  ).pieces
}

function piecesOf(
  node: Text,
  spans: readonly MarkedSpan[],
  glossarySpans: readonly GlossarySpan[],
  glossary: GlossaryHighlightContext | undefined,
): readonly ReactNode[] {
  if (glossary === undefined || glossarySpans.length === 0) {
    return renderPlainRange(node, spans, 0, node.length)
  }
  const done = glossarySpans.reduce<{
    readonly cursor: number
    readonly pieces: readonly ReactNode[]
  }>(
    (state, span) => {
      const before =
        span.start > state.cursor ? renderPlainRange(node, spans, state.cursor, span.start) : []
      const termNode = (
        <GlossaryTerm
          key={`glossary-${span.start}`}
          term={span.term.term}
          scopeLabel={glossary.scopeLabelOf(span.term)}
          paragraphs={glossaryPreviewParagraphs(span.term.html)}
          href={glossary.glossaryHref(span.term.slug)}
          onNavigate={() => glossary.onSelect(span.term.slug)}
        >
          {renderPlainRange(node, spans, span.start, span.end)}
        </GlossaryTerm>
      )
      return {
        cursor: span.end,
        pieces: [...state.pieces, ...before, termNode],
      }
    },
    { cursor: 0, pieces: [] },
  )
  return done.cursor < node.length
    ? [...done.pieces, ...renderPlainRange(node, spans, done.cursor, node.length)]
    : done.pieces
}

export function highlightedTexts(
  body: Element,
  highlights: readonly TextHighlight[],
  match?: SearchMatchOnPage,
  glossary?: GlossaryHighlightContext,
): ReadonlyMap<Node, readonly ReactNode[]> {
  const spans = [
    ...highlights.flatMap((highlight) => markedSpans(body, highlight)),
    ...searchSpans(body, match),
  ]
  const glossarySpans = glossary === undefined ? [] : glossarySpansIn(body, glossary.terms)
  const nodes = [
    ...new Set([...spans.map((span) => span.node), ...glossarySpans.map((span) => span.node)]),
  ]
  return new Map(
    nodes.map((node) => [
      node,
      piecesOf(
        node,
        spans.filter((span) => span.node === node),
        glossarySpans.filter((span) => span.node === node),
        glossary,
      ),
    ]),
  )
}
