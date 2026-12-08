import { type GlossaryTerm } from './api-responses'

export interface GlossarySpan {
  readonly node: Text
  readonly start: number
  readonly end: number
  readonly term: GlossaryTerm
}

const skippedTags = new Set([
  'SCRIPT',
  'STYLE',
  'IFRAME',
  'OBJECT',
  'EMBED',
  'CODE',
  'PRE',
  'A',
  'H1',
  'H2',
  'H3',
  'H4',
  'H5',
  'H6',
])

const skippedClasses = ['named-block-warning', 'decision-label']
const startsWithWordChar = /^[\p{L}\p{N}_]/u
const endsWithWordChar = /[\p{L}\p{N}_]$/u
const previewBlockSelector = 'p, li, blockquote, h2, h3, h4'

function isSkippedElement(element: Element): boolean {
  return (
    skippedTags.has(element.tagName) ||
    skippedClasses.some((className) => element.classList.contains(className))
  )
}

function glossaryTextNodes(node: Node): Text[] {
  if (node instanceof Text) {
    return [node]
  }
  if (!(node instanceof Element) || isSkippedElement(node)) {
    return []
  }
  return [...node.childNodes].flatMap(glossaryTextNodes)
}

function phrasePattern(phrase: string): string {
  const escaped = phrase.replaceAll(/[$()*+.?[\\\]^{|}]/g, String.raw`\$&`)
  const prefix = startsWithWordChar.test(phrase) ? String.raw`(?<![\p{L}\p{N}_])` : ''
  const suffix = endsWithWordChar.test(phrase) ? String.raw`(?![\p{L}\p{N}_])` : ''
  return `${prefix}${escaped}${suffix}`
}

interface PhraseCandidate {
  readonly phrase: string
  readonly term: GlossaryTerm
}

function candidatesOf(terms: readonly GlossaryTerm[]): {
  readonly byLower: ReadonlyMap<string, GlossaryTerm>
  readonly pattern: RegExp | undefined
} {
  const entries = terms.flatMap((entry): PhraseCandidate[] =>
    [entry.term, ...entry.aliases]
      .map((phrase) => ({ phrase: phrase.trim(), term: entry }))
      .filter((candidate) => candidate.phrase !== ''),
  )
  const byLower = new Map<string, PhraseCandidate>()
  for (const candidate of entries) {
    const key = candidate.phrase.toLowerCase()
    if (!byLower.has(key)) {
      byLower.set(key, candidate)
    }
  }
  const sorted = [...byLower.values()].toSorted(
    (first, second) => second.phrase.length - first.phrase.length,
  )
  const termsByLower = new Map([...byLower.entries()].map(([key, value]) => [key, value.term]))
  const pattern =
    sorted.length === 0
      ? undefined
      : new RegExp(sorted.map((candidate) => phrasePattern(candidate.phrase)).join('|'), 'giu')
  return { byLower: termsByLower, pattern }
}

export function glossarySpansIn(body: Element, terms: readonly GlossaryTerm[]): GlossarySpan[] {
  const { byLower, pattern } = candidatesOf(terms)
  if (pattern === undefined) {
    return []
  }
  return glossaryTextNodes(body).flatMap((node) =>
    [...node.data.matchAll(pattern)].flatMap((match) => {
      const term = byLower.get(match[0].toLowerCase())
      return term === undefined
        ? []
        : [{ node, start: match.index, end: match.index + match[0].length, term }]
    }),
  )
}

function normalisedText(text: string): string {
  return text.replaceAll(/\s+/g, ' ').trim()
}

export function glossaryPreviewParagraphs(html: string): string[] {
  const body = new DOMParser().parseFromString(html, 'text/html').body
  const blocks = [...body.querySelectorAll(previewBlockSelector)]
    .map((element) => normalisedText(String(element.textContent)))
    .filter((text) => text !== '')
  if (blocks.length > 0) {
    return blocks
  }
  const fallback = normalisedText(String(body.textContent))
  return fallback === '' ? [] : [fallback]
}
