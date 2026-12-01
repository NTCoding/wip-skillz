import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { PageSectionToggle } from './page-section-toggle'

function toggle(open: boolean, onToggle: (next: boolean) => void = () => undefined) {
  return (
    <h2 aria-label="What a shop sees">
      <PageSectionToggle level={2} title="What a shop sees" open={open} onToggle={onToggle} />
      What a shop sees
    </h2>
  )
}

describe('PageSectionToggle', () => {
  it('tells a screen reader that the section is open and names the button after the title', () => {
    render(toggle(true))
    const button = screen.getByRole('button', { name: 'Collapse What a shop sees' })
    expect(button.getAttribute('aria-expanded')).toBe('true')
  })

  it('offers to expand the section when the section is collapsed', () => {
    render(toggle(false))
    expect(
      screen.getByRole('button', { name: 'Expand What a shop sees' }).getAttribute('aria-expanded'),
    ).toBe('false')
  })

  it('collapses the section when Nick clicks the button of an open section', async () => {
    const onToggle = vi.fn<(next: boolean) => void>()
    render(toggle(true, onToggle))
    await userEvent.click(screen.getByRole('button', { name: 'Collapse What a shop sees' }))
    expect(onToggle).toHaveBeenCalledWith(false)
  })

  it('expands the section when Nick clicks the button of a collapsed section', async () => {
    const onToggle = vi.fn<(next: boolean) => void>()
    render(toggle(false, onToggle))
    await userEvent.click(screen.getByRole('button', { name: 'Expand What a shop sees' }))
    expect(onToggle).toHaveBeenCalledWith(true)
  })
})
