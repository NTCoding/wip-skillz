import { type MarginItem } from './design-system/design-system'

// A heading of level 2, 3 or 4 collapses the blocks below it, up to the next heading of the same
// level or a higher level. That's the section of the heading. A section inside a section is
// collapsed with the section above it, because its heading is one of the blocks that is hidden.
// A heading of level 1 is the title of the page, so it doesn't collapse anything, and a heading of
// level 5 or 6 isn't part of the outline of the page.
export interface PageSection {
  readonly id: string
  readonly level: number
  readonly heading: Element
  readonly title: string
  readonly headingIndex: number
  // The index of the first block after the section
  readonly endIndex: number
  // The lines of the heading's block, which is the anchor of the section's cards in the margin
  readonly headingLines: string | undefined
  readonly firstLine: number | undefined
  readonly lastLine: number | undefined
  // Whether the agent has written {collapsed} after the heading
  readonly collapsed: boolean
}

const sectionLevels = new Set([2, 3, 4])
const headingTag = /^H([1-6])$/u
const linesPattern = /^(\d+)-(\d+)$/u

interface OpenSection {
  readonly id: string
  readonly level: number
  readonly heading: Element
  readonly title: string
  readonly headingIndex: number
  readonly headingLines: string | undefined
  readonly firstLine: number | undefined
  readonly lastLine: number | undefined
  readonly collapsed: boolean
}

interface Walk {
  readonly open: readonly OpenSection[]
  readonly closed: readonly PageSection[]
}

// The blocks of the page, which are the children of the page's body. The server adds an empty
// element where a decision page shows its status, so an empty text node is not a block.
export function blocksOfPage(body: Element): ChildNode[] {
  return [...body.childNodes].filter(
    (node) => node instanceof Element || String(node.textContent).trim() !== '',
  )
}

export function pageSectionsOf(blocks: readonly ChildNode[]): PageSection[] {
  const walked = blocks.reduce<Walk>(walkBlock, { open: [], closed: [] })
  return [
    ...walked.closed,
    ...walked.open.map((section) => closedAt(section, blocks.length)),
  ].toSorted((first, second) => first.headingIndex - second.headingIndex)
}

function walkBlock(walk: Walk, block: ChildNode, index: number): Walk {
  const heading = sectionHeadingOf(block, index)
  const closed = walk.open.filter(
    (section) => heading !== undefined && heading.level <= section.level,
  )
  const open = walk.open.filter((section) => !closed.includes(section))
  const lines = lastLineOf(block)
  return {
    open: [
      ...open.map((section) => withLastLine(section, lines)),
      ...(heading === undefined ? [] : [withLastLine(heading, lines)]),
    ],
    closed: [...walk.closed, ...closed.map((section) => closedAt(section, index))],
  }
}

function sectionHeadingOf(block: ChildNode, index: number): OpenSection | undefined {
  if (!(block instanceof Element)) {
    return undefined
  }
  const level = Number(headingTag.exec(block.tagName)?.[1] ?? 0)
  const id = block.id
  if (!sectionLevels.has(level) || id === '') {
    return undefined
  }
  const lines = block.getAttribute('data-lines') ?? undefined
  return {
    id,
    level,
    heading: block,
    title: String(block.textContent).trim(),
    headingIndex: index,
    headingLines: lines,
    firstLine: firstLineOf(lines),
    lastLine: lastLineOf(block),
    collapsed: block.getAttribute('data-collapsed') === 'true',
  }
}

// A block extends each section that holds it, because the last line of the section is the last
// line of its last block.
function withLastLine(section: OpenSection, lines: number | undefined): OpenSection {
  return lines === undefined ? section : { ...section, lastLine: lines }
}

function closedAt(section: OpenSection, endIndex: number): PageSection {
  return { ...section, endIndex }
}

function firstLineOf(lines: string | undefined): number | undefined {
  return numberAt(lines, 1)
}

function lastLineOf(block: ChildNode): number | undefined {
  const lines = block instanceof Element ? block.getAttribute('data-lines') : null
  return numberAt(lines ?? undefined, 2)
}

function numberAt(lines: string | undefined, part: 1 | 2): number | undefined {
  const found = lines === undefined ? undefined : linesPattern.exec(lines)?.[part]
  return found === undefined ? undefined : Number(found)
}

function holds(section: PageSection, line: number | undefined): boolean {
  return (
    line !== undefined &&
    section.firstLine !== undefined &&
    section.lastLine !== undefined &&
    line > section.firstLine &&
    line <= section.lastLine
  )
}

// The closed section that hides the block with these lines, or undefined when the block is on the
// page. The first section in the list is the outermost closed section, whose heading Nick can see.
export function closedSectionAround(
  sections: readonly PageSection[],
  closed: ReadonlySet<string>,
  lines: string | undefined,
): PageSection | undefined {
  const line = firstLineOf(lines)
  return sections.find((section) => closed.has(section.id) && holds(section, line))
}

// The ids of the sections that hold the section with this id, outermost first. Following a link to
// a section opens each of them, because a section inside a closed section isn't on the page.
export function sectionsToOpen(
  sections: readonly PageSection[],
  id: string | undefined,
): readonly string[] {
  const target = sections.find((section) => section.id === id)
  if (target === undefined) {
    return []
  }
  return [
    ...sections.filter((section) => holds(section, target.firstLine)).map((section) => section.id),
    target.id,
  ]
}

// The cards of a section that Nick has collapsed are shown beside the heading of that section,
// because the text that they belong to isn't on the page.
export function anchoredInOpenSections(
  items: readonly MarginItem[],
  sections: readonly PageSection[],
  closed: ReadonlySet<string>,
): MarginItem[] {
  return items.map((item) => {
    const section = closedSectionAround(sections, closed, item.anchorLines)
    return section?.headingLines === undefined
      ? item
      : { ...item, anchorLines: section.headingLines }
  })
}

export function collapsedSectionsOf(sections: readonly PageSection[]): ReadonlySet<string> {
  return new Set(sections.filter((section) => section.collapsed).map((section) => section.id))
}
