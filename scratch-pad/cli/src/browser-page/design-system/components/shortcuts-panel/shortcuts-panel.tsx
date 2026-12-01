import { useEffect, useRef } from 'react'
import { IconButton } from '../icon-button/icon-button'
import './shortcuts-panel.css'

export interface ShortcutRow {
  readonly label: string
  readonly keys: readonly string[]
}

export interface ShortcutGroup {
  readonly title: string
  readonly rows: readonly ShortcutRow[]
}

interface ShortcutsPanelProps {
  readonly groups: readonly ShortcutGroup[]
  readonly open: boolean
  readonly onOpenChange: (open: boolean) => void
}

const panelLabel = 'Keyboard shortcuts'

// The panel lists the keys of the page above the icon that opens it. It shows the panel in the
// same place as the button, which is the corner of the sidebar, so a key and the button that it
// stands for are never far apart.
export function ShortcutsPanel({ groups, open, onOpenChange }: ShortcutsPanelProps) {
  const trigger = useRef<HTMLButtonElement>(null)
  const closeButton = useRef<HTMLButtonElement>(null)
  useEffect(() => {
    if (!open) {
      return undefined
    }
    closeButton.current?.focus()
    // The listener runs in the capture phase and stops the propagation of the Escape that closes
    // the panel. So the same Escape doesn't close a card in the margin or a draft below the panel.
    const closeOnEscape = (event: KeyboardEvent): void => {
      if (event.key !== 'Escape') {
        return
      }
      event.preventDefault()
      event.stopPropagation()
      onOpenChange(false)
      trigger.current?.focus()
    }
    document.addEventListener('keydown', closeOnEscape, true)
    return () => document.removeEventListener('keydown', closeOnEscape, true)
  }, [open, onOpenChange])
  const close = (): void => {
    onOpenChange(false)
    trigger.current?.focus()
  }
  return (
    <div className="shortcuts-panel">
      <IconButton
        ref={trigger}
        icon="keyboard"
        label={panelLabel}
        pressed={open}
        popup="dialog"
        expanded={open}
        onClick={() => onOpenChange(!open)}
      />
      {open && (
        <div className="shortcuts-panel__panel" role="dialog" aria-label={panelLabel}>
          <div className="shortcuts-panel__head">
            <h2 className="shortcuts-panel__title">{panelLabel}</h2>
            <IconButton
              ref={closeButton}
              icon="close"
              label="Close the keyboard shortcuts"
              onClick={close}
            />
          </div>
          {groups.map((group) => (
            <div key={group.title} className="shortcuts-panel__group">
              <h3 className="shortcuts-panel__group-title">{group.title}</h3>
              <dl className="shortcuts-panel__rows">
                {group.rows.map((row) => (
                  <div key={row.label} className="shortcuts-panel__row">
                    <dt className="shortcuts-panel__label">{row.label}</dt>
                    <dd className="shortcuts-panel__keys">
                      {row.keys.map((key) => (
                        <kbd key={key} className="shortcuts-panel__key">
                          {key}
                        </kbd>
                      ))}
                    </dd>
                  </div>
                ))}
              </dl>
            </div>
          ))}
          <p className="shortcuts-panel__note">
            A key does nothing while you type in a comment or in the search.
          </p>
        </div>
      )}
    </div>
  )
}
