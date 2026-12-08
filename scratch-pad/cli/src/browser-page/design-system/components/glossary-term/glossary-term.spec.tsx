import { act, fireEvent, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { glossaryHoverDelayMilliseconds, GlossaryTerm } from './glossary-term'

afterEach(() => {
  vi.useRealTimers()
})

function renderTerm(onNavigate = vi.fn<(href: string) => void>()) {
  render(
    <GlossaryTerm
      term="Tax number"
      scopeLabel="This page"
      paragraphs={['The registration number shown on each invoice.', 'Left out for guests.']}
      href="/pad/glossary#tax-number"
      onNavigate={onNavigate}
    >
      tax number
    </GlossaryTerm>,
  )
  return screen.getByRole('link', { name: 'tax number' })
}

describe('GlossaryTerm', () => {
  it('shows the definition popover after the hover delay and hides it on mouse leave', async () => {
    vi.useFakeTimers()
    const link = renderTerm()

    fireEvent.mouseEnter(link, { buttons: 0 })
    await act(async () => {
      vi.advanceTimersByTime(glossaryHoverDelayMilliseconds)
      await Promise.resolve()
    })

    const tooltip = screen.getByRole('tooltip')
    expect(tooltip.textContent).toContain('Tax numberThis page')
    expect(tooltip.textContent).toContain('The registration number shown on each invoice.')
    expect(link.getAttribute('aria-describedby')).toBe(tooltip.id)

    fireEvent.mouseLeave(link)
    expect(screen.queryByRole('tooltip')).toBeNull()
  })

  it('does not open the popover when the pointer leaves before the delay or drags with a button pressed', async () => {
    vi.useFakeTimers()
    const link = renderTerm()

    fireEvent.mouseEnter(link, { buttons: 1 })
    await act(async () => {
      vi.advanceTimersByTime(glossaryHoverDelayMilliseconds)
      await Promise.resolve()
    })
    expect(screen.queryByRole('tooltip')).toBeNull()

    fireEvent.mouseEnter(link, { buttons: 0 })
    await act(async () => {
      vi.advanceTimersByTime(glossaryHoverDelayMilliseconds / 2)
      await Promise.resolve()
    })
    fireEvent.mouseLeave(link)
    await act(async () => {
      vi.advanceTimersByTime(glossaryHoverDelayMilliseconds)
      await Promise.resolve()
    })
    expect(screen.queryByRole('tooltip')).toBeNull()
  })

  it('shows the definition immediately on focus, hides on mousedown and blur, and navigates on click', async () => {
    const onNavigate = vi.fn<(href: string) => void>()
    const link = renderTerm(onNavigate)

    fireEvent.focus(link)
    expect(screen.getByRole('tooltip').textContent).toContain('Left out for guests.')

    fireEvent.mouseDown(link)
    expect(screen.queryByRole('tooltip')).toBeNull()

    fireEvent.focus(link)
    fireEvent.blur(link)
    expect(screen.queryByRole('tooltip')).toBeNull()

    await userEvent.click(link)
    expect(onNavigate).toHaveBeenCalledWith('/pad/glossary#tax-number')
  })
})
