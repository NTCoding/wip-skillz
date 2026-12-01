import { cloneElement, Fragment, isValidElement, type ReactNode } from 'react'
import { blocksOfPage, pageSectionsOf, type PageSection } from './page-sections'
import {
  keyedBlocks,
  noMarks,
  nodeElement,
  sectionHeading,
  type PageElementContext,
  type PageMarks,
} from './page-elements'
import { type PageSectionState } from './page-section-state'

// The section that a block starts, with the state that the page keeps for its sections
interface SectionStart {
  readonly section: PageSection
  readonly state: PageSectionState
}

interface PageBlockElement {
  readonly index: number
  readonly node: ChildNode
  readonly key: string
  readonly section: SectionStart | undefined
  readonly markRead: (() => void) | undefined
}

const sectionTags = new Set(['H1', 'H2', 'H3'])

// Each block of the page belongs to the section of the heading of level 2 or 3 above it. A heading
// of level 1 ends the section above it.
function sectionsOfBlocks(blocks: readonly ChildNode[]): (string | undefined)[] {
  return blocks.reduce<(string | undefined)[]>((sections, block) => {
    const above = sections.at(-1)
    if (!(block instanceof Element) || !sectionTags.has(block.tagName)) {
      return [...sections, above]
    }
    return [...sections, block.tagName === 'H1' ? undefined : block.id]
  }, [])
}

interface ChangedSectionProps {
  readonly 'data-changed-section'?: string
  readonly onClick?: () => void
}

// A click anywhere inside the block marks its section as read. That includes a click on a link and
// the click at the end of a selection, because the click event bubbles up to the block.
function markedChanged(element: ReactNode, markRead: () => void): ReactNode {
  return isValidElement<ChangedSectionProps>(element) && typeof element.type === 'string'
    ? cloneElement(element, { 'data-changed-section': '', onClick: markRead })
    : element
}

// Shows the blocks of a page in their order, with the title of each section and the blocks of that
// section below it when the section is open. page-elements.tsx turns each block into its element.
// movedDecisions contains the ids of the answered decisions that the margin shows, which
// answeredDecisions returns, so those decisions are left out of the text. A page that the browser
// doesn't show section by section, like the details of an improvement, leaves out sectionState.
export function pageElements(
  context: PageElementContext,
  body: Element,
  highlightedText: ReadonlyMap<Node, readonly ReactNode[]>,
  marks: PageMarks = noMarks,
  movedDecisions: ReadonlySet<string> = new Set(),
  sectionState: PageSectionState | undefined = undefined,
): ReactNode[] {
  const conversion = { ...context, highlightedText, movedDecisions }
  const blocks = blocksOfPage(body)
  const readMarks = sectionsOfBlocks(blocks)
  const starts =
    sectionState === undefined
      ? []
      : pageSectionsOf(blocks).map((section) => ({ section, state: sectionState }))
  const startsAt = new Map(starts.map((start) => [start.section.headingIndex, start]))
  const title = blocks.findIndex((node) => node instanceof Element && node.tagName === 'H1')
  const afterTitle =
    marks.afterTitle === undefined
      ? []
      : [<Fragment key="after-title">{marks.afterTitle}</Fragment>]
  const closed = sectionState?.closed ?? new Set<string>()
  const entries = keyedBlocks(blocks).map(({ node, key }, index): PageBlockElement => {
    const changed = readMarks[index]
    return {
      index,
      node,
      key,
      section: startsAt.get(index),
      markRead: changed === undefined ? undefined : marks.changedSections.get(changed),
    }
  })
  const elementOf = (entry: PageBlockElement): ReactNode => {
    const element =
      entry.section === undefined
        ? nodeElement(entry.node, entry.key, conversion)
        : sectionHeading(entry.section.section, entry.key, conversion, entry.section.state)
    const shown = entry.markRead === undefined ? element : markedChanged(element, entry.markRead)
    return (
      <Fragment key={entry.key}>
        {shown}
        {entry.index === title ? afterTitle : undefined}
      </Fragment>
    )
  }
  const group = (from: number, to: number): ReactNode[] => {
    const first = entries[from]
    if (first === undefined || from >= to) {
      return []
    }
    const end = first.section === undefined ? from + 1 : first.section.section.endIndex
    const collapsed = first.section === undefined || closed.has(first.section.section.id)
    return [elementOf(first), ...(collapsed ? [] : group(from + 1, end)), ...group(end, to)]
  }
  const elements = group(0, entries.length)
  return title === -1 ? [...afterTitle, ...elements] : elements
}
