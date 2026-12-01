import { describe, expect, it } from 'vitest'
import {
  blocksOfPage,
  closedSectionAround,
  collapsedSectionsOf,
  pageSectionsOf,
  sectionsToOpen,
} from './page-sections'

const pageHtml = [
  '<h1 data-lines="1-1" id="title">Invoice export</h1>',
  '<p data-lines="3-3">The job writes one file per shop.</p>',
  '<h2 data-lines="5-5" id="retry-limit" data-collapsed="true">Retry limit</h2>',
  '<p data-lines="7-7">The job retries 5 times.</p>',
  '<h3 data-lines="9-9" id="wait">Wait between retries</h3>',
  '<p data-lines="11-11">The wait doubles.</p>',
  '<h2 data-lines="13-13" id="what-happens-next">What happens next</h2>',
  '<p data-lines="15-15">The agent reads the invoices.</p>',
  '<h5 data-lines="17-17" id="a-small-title">A small title</h5>',
].join('\n')

function bodyOf(html: string): Element {
  return new DOMParser().parseFromString(html, 'text/html').body
}

function sectionsOf(html: string) {
  return pageSectionsOf(blocksOfPage(bodyOf(html)))
}

describe('the blocks of a page', () => {
  it('leaves out a text node that is only white space but keeps every element', () => {
    const body = bodyOf('<p>One</p>\n\n<p>Two</p>')
    expect(blocksOfPage(body).map((node) => node.textContent)).toStrictEqual(['One', 'Two'])
  })
})

describe('the sections of a page', () => {
  it('gives each heading of level 2, 3 or 4 a section that ends before the next heading of its level or above', () => {
    expect(
      sectionsOf(pageHtml).map((section) => ({
        id: section.id,
        level: section.level,
        headingIndex: section.headingIndex,
        endIndex: section.endIndex,
        firstLine: section.firstLine,
        lastLine: section.lastLine,
        collapsed: section.collapsed,
      })),
    ).toStrictEqual([
      {
        id: 'retry-limit',
        level: 2,
        headingIndex: 2,
        endIndex: 6,
        firstLine: 5,
        lastLine: 11,
        collapsed: true,
      },
      {
        id: 'wait',
        level: 3,
        headingIndex: 4,
        endIndex: 6,
        firstLine: 9,
        lastLine: 11,
        collapsed: false,
      },
      {
        id: 'what-happens-next',
        level: 2,
        headingIndex: 6,
        endIndex: 9,
        firstLine: 13,
        lastLine: 17,
        collapsed: false,
      },
    ])
  })

  it('keeps the lines of the heading as the anchor of the section', () => {
    expect(sectionsOf(pageHtml).map((section) => section.headingLines)).toStrictEqual([
      '5-5',
      '9-9',
      '13-13',
    ])
  })

  it('gives a heading without a section its blocks but no section of its own when it is the title of the page', () => {
    expect(sectionsOf(pageHtml).some((section) => section.id === 'title')).toBe(false)
  })

  it('leaves out a heading of level 5 and a heading without an id', () => {
    const sections = sectionsOf('<h2 id="">No id</h2>\n<h5 id="small">Small</h5>')
    expect(sections).toStrictEqual([])
  })

  it('leaves the lines of a section unknown when its heading has no lines', () => {
    expect(sectionsOf('<h2 id="no-lines">No lines</h2>')[0]).toMatchObject({
      headingLines: undefined,
      firstLine: undefined,
      lastLine: undefined,
    })
  })

  it('gives the sections that are collapsed by the marker after their heading', () => {
    expect([...collapsedSectionsOf(sectionsOf(pageHtml))]).toStrictEqual(['retry-limit'])
  })
})

describe('a block inside a collapsed section', () => {
  const sections = sectionsOf(pageHtml)

  it('finds the outermost collapsed section that holds the lines of the block', () => {
    const closed = new Set(['retry-limit', 'wait'])
    expect(closedSectionAround(sections, closed, '11-11')?.id).toBe('retry-limit')
  })

  it('doesn’t find a section when the block is the heading of the section itself', () => {
    expect(closedSectionAround(sections, new Set(['retry-limit']), '5-5')).toBeUndefined()
  })

  it('doesn’t find a section when nothing is collapsed at the lines of the block', () => {
    expect(closedSectionAround(sections, new Set(), '11-11')).toBeUndefined()
  })

  it('doesn’t find a section when the block doesn’t have any lines', () => {
    expect(closedSectionAround(sections, new Set(['retry-limit']), undefined)).toBeUndefined()
  })

  it('doesn’t find a section whose heading doesn’t have any lines', () => {
    const withoutLines = sectionsOf('<h2 id="no-lines">No lines</h2>\n<p data-lines="3-3">Text</p>')
    expect(closedSectionAround(withoutLines, new Set(['no-lines']), '3-3')).toBeUndefined()
  })
})

describe('the sections that a link to a section opens', () => {
  const sections = sectionsOf(pageHtml)

  it('gives the section and the sections above it, outermost first', () => {
    expect(sectionsToOpen(sections, 'wait')).toStrictEqual(['retry-limit', 'wait'])
  })

  it('gives the section of a top level heading without the sections above it', () => {
    expect(sectionsToOpen(sections, 'what-happens-next')).toStrictEqual(['what-happens-next'])
  })

  it('gives nothing when the address doesn’t point to a section', () => {
    expect(sectionsToOpen(sections, 'c-1')).toStrictEqual([])
    expect(sectionsToOpen(sections, undefined)).toStrictEqual([])
  })
})
