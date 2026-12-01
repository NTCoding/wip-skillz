import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { type DecisionReview, type ViewedPage } from './api-responses'
import { exportPadAddresses, indexPage } from './browser-page-fixtures'
import { PageOutline } from './page-outline'

type DecisionOnPage = ViewedPage['decisions'][number]

const question = 'will-the-export-job-retry-8-times'

const openDecision: DecisionOnPage = {
  id: 'd-1',
  question: 'Will the export job retry 8 times?',
  headingId: question,
  answer: undefined,
  reviews: [],
  options: undefined,
}

const review: DecisionReview = {
  id: 'd-1',
  page: 'pages/index.md',
  line: 26,
  question: 'Will the export job retry 8 times?',
  round: 1,
  reason: 'Show the retry limit of the other job too.',
  outcome: undefined,
  time: '2026-11-20T21:10:00.000Z',
}

function renderOutline(
  decisions: DecisionOnPage[],
  onNavigate: (href: string) => void = () => undefined,
) {
  const page: ViewedPage = { ...indexPage, decisions }
  return render(
    <PageOutline
      addresses={exportPadAddresses}
      page={page}
      onNavigate={onNavigate}
      address={{ section: undefined, navigations: 0 }}
    />,
  )
}

function nextButton(): HTMLElement {
  return screen.getByRole('button', {
    name: '1 decision waits for you. Go to the next one.',
  })
}

describe('the outline of a page', () => {
  it('marks the heading of a decision that waits for Nick and offers to go to it', () => {
    const { container } = renderOutline([openDecision])
    expect(nextButton()).toBeDefined()
    expect(container.querySelector('.outline__decision-dot')?.getAttribute('data-state')).toBe(
      'open',
    )
    expect(screen.getByText('Decision')).toBeDefined()
  })

  it('goes to the heading of the decision when Nick presses the button of the next decision', async () => {
    const onNavigate = vi.fn<(href: string) => void>()
    renderOutline([openDecision], onNavigate)
    await userEvent.click(nextButton())
    expect(onNavigate).toHaveBeenCalledWith(expect.stringContaining(`#${question}`))
  })

  it('leaves out the next decision when Nick has decided every decision of the page', () => {
    const decided = { ...openDecision, answer: { choice: 'proposal' }, reviews: [] }
    renderOutline([decided])
    expect(screen.queryByRole('button', { name: /Go to the next one/u })).toBeNull()
    expect(screen.getByText('Decided')).toBeDefined()
  })

  it('waits for the agent rather than Nick when the agent hasn’t reopened a decision with changes requested', () => {
    const sentBack = { ...openDecision, reviews: [review] }
    renderOutline([sentBack])
    expect(screen.queryByRole('button', { name: /Go to the next one/u })).toBeNull()
    expect(screen.getByText('Changes requested')).toBeDefined()
  })

  it('offers the decision again when the agent has reopened a decision that waits for Nick', () => {
    const reopened = { ...openDecision, reviews: [{ ...review, outcome: 'Rewrote it.' }] }
    renderOutline([reopened])
    expect(nextButton()).toBeDefined()
  })
})
