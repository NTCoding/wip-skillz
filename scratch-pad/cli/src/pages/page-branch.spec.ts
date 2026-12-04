import { describe, expect, it } from 'vitest'
import { branchOf } from './page-branch'

const pages = [
  { page: 'pages/index.md', parent: undefined },
  { page: 'pages/draft-deck.md', parent: 'pages/index.md' },
  { page: 'pages/slide-feedback.md', parent: 'pages/draft-deck.md' },
]

function pagesOf(page: string): string[] {
  return branchOf(pages, page).map((each) => each.page)
}

describe('branchOf', () => {
  it('returns the page and the pages above it from the top level page down', () => {
    expect(pagesOf('pages/slide-feedback.md')).toStrictEqual([
      'pages/index.md',
      'pages/draft-deck.md',
      'pages/slide-feedback.md',
    ])
  })

  it('returns only the page when no page is above it', () => {
    expect(pagesOf('pages/index.md')).toStrictEqual(['pages/index.md'])
  })

  it('returns nothing when the list of pages doesn’t have the page', () => {
    expect(pagesOf('pages/queue.md')).toStrictEqual([])
  })
})
