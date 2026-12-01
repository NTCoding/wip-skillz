import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { ShortcutsProvider, useAvailableShortcuts, useShortcutAction } from './shortcuts-context'

interface PressAKeyProps {
  readonly onRun: () => void
}

function PressAKey({ onRun }: PressAKeyProps) {
  useShortcutAction('next-page', onRun)
  return <p data-count={useAvailableShortcuts().size}>The page of the invoice export</p>
}

function ViewWithoutTheKey() {
  useShortcutAction('next-page', undefined)
  return <p>A view that has no page to step to</p>
}

// The browser keeps a key that no handler prevents, which is how a test tells the 2 apart.
function pressJ(): KeyboardEvent {
  const event = new KeyboardEvent('keydown', { key: 'j', bubbles: true, cancelable: true })
  document.body.dispatchEvent(event)
  return event
}

describe('the shortcuts that the page registers', () => {
  it('runs the action of the key that Nick presses', () => {
    const onRun = vi.fn()
    render(
      <ShortcutsProvider>
        <PressAKey onRun={onRun} />
      </ShortcutsProvider>,
    )

    expect(pressJ().defaultPrevented).toBe(true)

    expect(onRun).toHaveBeenCalledTimes(1)
  })

  it('runs the handler of the latest render', () => {
    const before = vi.fn()
    const after = vi.fn()
    const { rerender } = render(
      <ShortcutsProvider>
        <PressAKey onRun={before} />
      </ShortcutsProvider>,
    )

    rerender(
      <ShortcutsProvider>
        <PressAKey onRun={after} />
      </ShortcutsProvider>,
    )
    pressJ()

    expect(before).not.toHaveBeenCalled()
    expect(after).toHaveBeenCalledTimes(1)
  })

  it('leaves a key to the browser when this view has no action for it', () => {
    render(
      <ShortcutsProvider>
        <ViewWithoutTheKey />
      </ShortcutsProvider>,
    )

    expect(pressJ().defaultPrevented).toBe(false)
  })

  it('stops answering a key once the part of the page is gone', () => {
    const onRun = vi.fn()
    const { unmount } = render(
      <ShortcutsProvider>
        <PressAKey onRun={onRun} />
      </ShortcutsProvider>,
    )

    unmount()

    expect(pressJ().defaultPrevented).toBe(false)
    expect(onRun).not.toHaveBeenCalled()
  })

  it('counts the actions of the view for the panel', () => {
    render(
      <ShortcutsProvider>
        <PressAKey onRun={vi.fn()} />
      </ShortcutsProvider>,
    )

    expect(screen.getByText('The page of the invoice export').dataset['count']).toBe('1')
  })

  it('registers nothing without the provider, so a loose part of the page still renders', () => {
    const onRun = vi.fn()
    render(<PressAKey onRun={onRun} />)

    expect(screen.getByText('The page of the invoice export').dataset['count']).toBe('0')
    fireEvent.keyDown(document.body, { key: 'j' })
    expect(onRun).not.toHaveBeenCalled()
  })
})
