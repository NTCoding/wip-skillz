import { readFileSync } from 'node:fs'
import { act, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { createRef, useEffect, useRef, type ReactNode } from 'react'
import { describe, expect, it, vi } from 'vitest'
import { MarginLane } from '../margin-lane/margin-lane'
import { TopBarPanel, type TopBarPanelControls, type TopBarPanelHandle } from './top-bar-panel'

function Exports({ controls }: { readonly controls: TopBarPanelControls }) {
  return (
    <>
      <p>The export of the paid invoices is running.</p>
      <button type="button" onClick={controls.close}>
        Close
      </button>
      <button type="button" onClick={controls.closeAndFocusButton}>
        Back to the button
      </button>
      <button type="button" onClick={controls.focusPanel}>
        Focus the panel
      </button>
      <ul id={controls.popupId} role="menu" aria-label="Running exports">
        <li role="menuitem">Paid invoices</li>
      </ul>
    </>
  )
}

function renderPanel(count = 2, popup: 'menu' | 'none' = 'menu') {
  render(
    <>
      <TopBarPanel
        icon="inbox"
        label="Exports"
        countText={`${count} exports are running`}
        count={count}
        tone="outbox"
        popup={popup === 'none' ? undefined : popup}
      >
        {(controls) => <Exports controls={controls} />}
      </TopBarPanel>
      <button type="button">Elsewhere</button>
    </>,
  )
  return screen.getByRole('button', { name: /^Exports/ })
}

function panel(): HTMLElement | null {
  return screen.queryByRole('group', { name: 'Exports' })
}

// A menu takes the focus when the panel opens, like the menu of the Inbox does.
function FocusOnOpen() {
  const first = useRef<HTMLButtonElement>(null)
  useEffect(() => {
    first.current?.focus()
  }, [])
  return (
    <button ref={first} type="button">
      Paid invoices
    </button>
  )
}

function renderPanelWithHandle(content: (controls: TopBarPanelControls) => ReactNode) {
  const handle = createRef<TopBarPanelHandle>()
  render(
    <TopBarPanel
      ref={handle}
      icon="inbox"
      label="Exports"
      countText="2 exports are running"
      count={2}
      tone="outbox"
      popup="menu"
    >
      {content}
    </TopBarPanel>,
  )
  return { handle, button: screen.getByRole('button', { name: /^Exports/ }) }
}

describe('TopBarPanel', () => {
  it('shows the icon and the count on the button and describes the count to a screen reader', () => {
    const button = renderPanel()
    expect(button.textContent).toBe('2')
    expect(button.getAttribute('aria-label')).toBe('Exports: 2 exports are running')
    expect(button.getAttribute('aria-haspopup')).toBe('menu')
    expect(button.querySelector('[data-tone="outbox"]')?.textContent).toBe('2')
  })

  it('doesn’t show a count when the count is 0', () => {
    const button = renderPanel(0)
    expect(button.textContent).toBe('')
    expect(button.querySelector('.top-bar-panel__dot')).toBeNull()
  })

  it('shows a dot without a number when the count is 0 and the panel asks for a dot', () => {
    render(
      <TopBarPanel
        icon="inbox"
        label="Exports"
        countText="a file has been written"
        count={0}
        dot={true}
        tone="inbox"
      >
        {() => <p>The export of the paid invoices has written a file.</p>}
      </TopBarPanel>,
    )
    const button = screen.getByRole('button', { name: 'Exports: a file has been written' })
    expect(button.textContent).toBe('')
    expect(button.querySelector('.top-bar-panel__dot')).not.toBeNull()
  })

  it('shows the count rather than the dot when the count isn’t 0', () => {
    render(
      <TopBarPanel
        icon="inbox"
        label="Exports"
        countText="2 exports are running"
        count={2}
        dot={true}
        tone="inbox"
      >
        {() => <p>The export of the paid invoices is running.</p>}
      </TopBarPanel>,
    )
    const button = screen.getByRole('button', { name: 'Exports: 2 exports are running' })
    expect(button.textContent).toBe('2')
    expect(button.querySelector('.top-bar-panel__dot')).toBeNull()
  })

  it('opens the panel and points the button at the popup when Nick clicks the button', async () => {
    const button = renderPanel()
    await userEvent.click(button)
    expect(panel()?.textContent).toContain('The export of the paid invoices is running.')
    expect(button.getAttribute('aria-expanded')).toBe('true')
    expect(button.getAttribute('aria-controls')).toBe(screen.getByRole('menu').id)
  })

  it('points the button at the panel when the panel doesn’t have a popup', async () => {
    const button = renderPanel(2, 'none')
    await userEvent.click(button)
    expect(button.getAttribute('aria-haspopup')).toBeNull()
    expect(button.getAttribute('aria-controls')).toBe(panel()?.id)
  })

  it('closes the panel when Nick clicks the button again', async () => {
    const button = renderPanel()
    await userEvent.click(button)
    await userEvent.click(button)
    expect(panel()).toBeNull()
    expect(button.getAttribute('aria-controls')).toBeNull()
  })

  it('opens the panel and moves the focus into it when the page asks it to', () => {
    const { handle, button } = renderPanelWithHandle((controls) => <Exports controls={controls} />)

    act(() => handle.current?.open())

    expect(panel()).not.toBeNull()
    expect(button.getAttribute('aria-expanded')).toBe('true')
    expect(document.activeElement).toBe(panel())
  })

  it('leaves the focus on the first item that the content focuses when the page asks it to open', () => {
    const { handle } = renderPanelWithHandle(() => <FocusOnOpen />)

    act(() => handle.current?.open())

    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Paid invoices' }))
  })

  it('moves the focus into a panel that is already open without closing it', () => {
    const { handle, button } = renderPanelWithHandle((controls) => <Exports controls={controls} />)
    act(() => handle.current?.open())
    const opened = panel()

    act(() => button.focus())
    act(() => handle.current?.open())
    expect(document.activeElement).toBe(opened)

    // The focus stays where it is when it's already in the panel.
    act(() => handle.current?.open())
    expect(document.activeElement).toBe(opened)
    expect(panel()).toBe(opened)
  })

  it('leaves the focus on the button when Nick opens the panel with a click', async () => {
    const { button } = renderPanelWithHandle((controls) => <Exports controls={controls} />)

    await userEvent.click(button)

    expect(document.activeElement).toBe(button)
  })

  it('closes the panel and focuses the button when Nick presses Escape', async () => {
    const button = renderPanel()
    await userEvent.click(button)
    screen.getByRole('button', { name: 'Close' }).focus()
    await userEvent.keyboard('{ArrowDown}')
    expect(panel()).not.toBeNull()
    await userEvent.keyboard('{Escape}')
    expect(panel()).toBeNull()
    expect(document.activeElement).toBe(button)
  })

  it('only closes the panel, rather than the open card in the margin too, when Nick presses Escape', async () => {
    const onClosePopup = vi.fn<() => void>()
    render(
      <MarginLane
        label="Comments and notes"
        items={[
          {
            key: 'c-1',
            anchorLines: '3-3',
            content: <p>Is 5 retries enough?</p>,
            marker: undefined,
            popup: true,
          },
        ]}
        onClosePopup={onClosePopup}
      />,
    )
    renderPanel().focus()
    await userEvent.keyboard('{Enter}')
    expect(panel()).not.toBeNull()
    await userEvent.keyboard('{Escape}')
    expect(panel()).toBeNull()
    expect(onClosePopup).not.toHaveBeenCalled()
    await userEvent.keyboard('{Escape}')
    expect(onClosePopup).toHaveBeenCalledTimes(1)
  })

  it('closes the panel from its content and leaves the focus where it is when the content calls close', async () => {
    await userEvent.click(renderPanel())
    await userEvent.click(screen.getByRole('button', { name: 'Close' }))
    expect(panel()).toBeNull()
  })

  it('closes the panel and focuses the button when the content calls closeAndFocusButton', async () => {
    const button = renderPanel()
    await userEvent.click(button)
    await userEvent.click(screen.getByRole('button', { name: 'Back to the button' }))
    expect(panel()).toBeNull()
    expect(document.activeElement).toBe(button)
  })

  it('keeps the panel open and focuses the panel when the content calls focusPanel', async () => {
    await userEvent.click(renderPanel())
    await userEvent.click(screen.getByRole('button', { name: 'Focus the panel' }))
    expect(document.activeElement).toBe(panel())
  })

  it('closes the panel when the focus leaves the button and the panel', async () => {
    await userEvent.click(renderPanel())
    await userEvent.click(screen.getByRole('button', { name: 'Elsewhere' }))
    expect(panel()).toBeNull()
  })
})

// jsdom doesn't lay out the page, so this test reads the CSS. The Inbox at 375px is checked in Chrome
// by scripts/browser-page-screenshots.mjs.
describe('TopBarPanel in a window that is narrower than 600px', () => {
  it('places the panel at the right edge of the window and keeps it clear of the sidebar rail', () => {
    const css = readFileSync(
      'src/browser-page/design-system/components/top-bar-panel/top-bar-panel.css',
      'utf8',
    )
    const narrowRules = css.slice(css.indexOf('@media (width < 600px) {'))
    expect(narrowRules).toContain(
      [
        '  .top-bar-panel__panel {',
        '    position: fixed;',
        '    top: calc((var(--top-bar-h) + var(--control-h)) / 2 + var(--space-md));',
        '    right: var(--space-md);',
        '    max-width: calc(100% - var(--sidebar-rail-w) - var(--space-md) * 2);',
        '  }',
      ].join('\n'),
    )
  })
})
