import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { Outline, type NextDecision, type OutlineEntry } from './outline'

const entries: OutlineEntry[] = [
  { id: 'retry-limit', text: 'Retry limit', level: 2 },
  { id: 'wait', text: 'Wait between retries', level: 3, decision: 'open' },
  { id: 'jitter', text: 'Jitter', level: 4, decision: 'decided' },
]

const nextDecision: NextDecision = { id: 'wait', waiting: 1 }

interface RenderOptions {
  readonly onNavigate?: (href: string) => void
  readonly nextDecision?: NextDecision | undefined
}

class MissingBarError extends Error {}

function barOf(container: HTMLElement, href: string): HTMLElement {
  const bar = container.querySelector<HTMLElement>(`a.outline__bar-link[href="${href}"]`)
  if (bar === null) {
    throw new MissingBarError(`There isn't a bar for ${href}.`)
  }
  return bar
}

function renderOutline(shown: readonly OutlineEntry[], options: RenderOptions = {}) {
  return render(
    <Outline
      label="Sections of this page"
      entries={shown}
      currentId="wait"
      hrefOf={(id) => `/pad/#${id}`}
      onNavigate={options.onNavigate ?? (() => undefined)}
      nextDecision={options.nextDecision}
    />,
  )
}

describe('Outline', () => {
  it('draws one bar for each section and marks the bar of the current section when it is rendered', () => {
    const { container } = renderOutline(entries)
    const bars = [...container.querySelectorAll('.outline__bar')]
    expect(bars.map((bar) => bar.getAttribute('data-level'))).toStrictEqual(['2', '3', '4'])
    expect(bars.map((bar) => bar.getAttribute('data-current'))).toStrictEqual([
      'false',
      'true',
      'false',
    ])
  })

  it('lists the sections as links and marks the current one when it is rendered', () => {
    renderOutline(entries)
    const outline = screen.getByRole('navigation', { name: 'Sections of this page' })
    expect(outline.querySelectorAll('.outline__link')).toHaveLength(3)
    expect(
      screen.getByRole('link', { name: 'Wait between retries' }).getAttribute('aria-current'),
    ).toBe('location')
    expect(screen.getByRole('link', { name: 'Jitter' }).getAttribute('aria-current')).toBeNull()
  })

  it('navigates to the section when Nick clicks it in the card', async () => {
    const onNavigate = vi.fn<(href: string) => void>()
    renderOutline(entries, { onNavigate })
    await userEvent.click(screen.getByRole('link', { name: 'Retry limit' }))
    expect(onNavigate).toHaveBeenCalledWith('/pad/#retry-limit')
  })

  it('goes to the section when Nick clicks the bar of the section', async () => {
    const onNavigate = vi.fn<(href: string) => void>()
    const { container } = renderOutline(entries, { onNavigate })
    expect(container.querySelectorAll('.outline__bar-link')).toHaveLength(3)
    await userEvent.click(barOf(container, '/pad/#jitter'))
    expect(onNavigate).toHaveBeenCalledWith('/pad/#jitter')
  })

  it('goes to the decision when Nick clicks the state of the decision in the card', async () => {
    const onNavigate = vi.fn<(href: string) => void>()
    renderOutline(entries, { onNavigate })
    await userEvent.click(screen.getByRole('link', { name: 'Decision' }))
    expect(onNavigate).toHaveBeenCalledWith('/pad/#wait')
  })

  it('shows a dot with the state of the decision beside the bar of a heading that asks one', () => {
    const { container } = renderOutline(entries)
    const dots = [...container.querySelectorAll('.outline__decision-dot')]
    expect(dots.map((dot) => dot.parentElement?.getAttribute('data-level'))).toStrictEqual([
      '3',
      '4',
    ])
    expect(dots.map((dot) => dot.getAttribute('data-state'))).toStrictEqual(['open', 'decided'])
  })

  it('names the state of the decision under its question in the card', () => {
    renderOutline(entries)
    expect(screen.getByText('Decision')).toBeDefined()
    expect(screen.getByText('Decided')).toBeDefined()
  })

  it('goes to the next decision that waits for Nick when he clicks the button above the bars', async () => {
    const onNavigate = vi.fn<(href: string) => void>()
    renderOutline(entries, { onNavigate, nextDecision })
    await userEvent.click(
      screen.getByRole('button', { name: '1 decision waits for you. Go to the next one.' }),
    )
    expect(onNavigate).toHaveBeenCalledWith('/pad/#wait')
  })

  it('says how many decisions wait for Nick when more than one decision waits', () => {
    renderOutline(entries, { nextDecision: { id: 'wait', waiting: 3 } })
    expect(
      screen.getByRole('button', { name: '3 decisions wait for you. Go to the next one.' }),
    ).toBeDefined()
  })

  it('leaves out the button when no decision waits for Nick', () => {
    renderOutline(entries, { nextDecision: undefined })
    expect(screen.queryByRole('button', { name: /Go to the next one/u })).toBeNull()
  })

  it('renders nothing when the page has fewer than 2 sections', () => {
    const { container } = renderOutline(entries.slice(0, 1))
    expect(container.innerHTML).toBe('')
  })

  it('shows the button to the next decision when the page has a single section', async () => {
    const onNavigate = vi.fn<(href: string) => void>()
    renderOutline(entries.slice(0, 1), { onNavigate, nextDecision })
    await userEvent.click(
      screen.getByRole('button', { name: '1 decision waits for you. Go to the next one.' }),
    )
    expect(onNavigate).toHaveBeenCalledWith('/pad/#wait')
  })
})
