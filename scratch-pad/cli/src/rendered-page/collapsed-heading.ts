import { type Token } from 'markdown-it'
import { type PageProblem } from './page-problem'

// The agent writes {collapsed} at the end of a heading to make the section below that heading start
// collapsed. A heading without the marker starts expanded. The marker is taken out of the heading
// so it never shows on the page, in the outline or in the text of a section.
const collapsedMarker = '{collapsed}'
const collapsedAttribute = 'data-collapsed'

// The levels of the headings that a page has a section for. A heading of another level can't
// collapse the blocks below it.
const sectionLevels = new Set([2, 3, 4])

interface HeadingTokens {
  readonly open: Token
  readonly text: Token
}

// markdown-it always puts the inline token of a heading between its opening and closing tokens.
function headingTokens(tokens: readonly Token[]): HeadingTokens[] {
  return tokens.flatMap((token, index) => {
    const text = tokens[index + 1]
    return token.type === 'heading_open' && text?.type === 'inline' ? [{ open: token, text }] : []
  })
}

// A core rule runs before markdown-it parses the text of a heading into its children, so the
// marker is gone from the text and from each child.
export function markCollapsedHeadings(tokens: readonly Token[]): void {
  headingTokens(tokens)
    .filter(({ text }) => text.content.trimEnd().endsWith(collapsedMarker))
    .forEach(({ open, text }) => {
      open.attrSet(collapsedAttribute, 'true')
      text.content = withoutMarker(text.content)
    })
}

function withoutMarker(content: string): string {
  return content.trimEnd().slice(0, -collapsedMarker.length).trimEnd()
}

function lineOf(token: Token): number {
  return (token.map?.[0] ?? 0) + 1
}

// A marker on a heading that doesn't have a section does nothing on the page, so the check command
// reports it rather than leaving the agent to wonder why the section isn't collapsed.
export function collapsedHeadingProblems(tokens: readonly Token[]): PageProblem[] {
  return headingTokens(tokens).flatMap(({ open }) => {
    const level = Number(open.tag.slice(1))
    if (open.attrGet(collapsedAttribute) === null || sectionLevels.has(level)) {
      return []
    }
    return [
      {
        line: lineOf(open),
        text: `the ${collapsedMarker} marker only collapses a heading of level 2, 3 or 4. Write this heading with ##, ### or ####`,
      },
    ]
  })
}
