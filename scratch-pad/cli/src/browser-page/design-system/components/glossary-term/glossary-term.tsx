import { useEffect, useId, useRef, useState, type MouseEvent, type ReactNode } from 'react'
import { navigationClick, type Navigate } from '../../navigation-click'
import { Icon } from '../icon/icon'
import './glossary-term.css'

export const glossaryHoverDelayMilliseconds = 150

interface GlossaryTermProps {
  readonly term: string
  readonly scopeLabel: string
  readonly paragraphs: readonly string[]
  readonly href: string
  readonly onNavigate: Navigate
  readonly children: ReactNode
}

export function GlossaryTerm({
  term,
  scopeLabel,
  paragraphs,
  href,
  onNavigate,
  children,
}: GlossaryTermProps) {
  const id = useId()
  const [open, setOpen] = useState(false)
  const timer = useRef(0)
  useEffect(() => () => clearTimeout(timer.current), [])
  const showDelayed = (): void => {
    clearTimeout(timer.current)
    timer.current = window.setTimeout(() => setOpen(true), glossaryHoverDelayMilliseconds)
  }
  const showNow = (): void => {
    clearTimeout(timer.current)
    setOpen(true)
  }
  const hide = (): void => {
    clearTimeout(timer.current)
    setOpen(false)
  }
  const handleMouseEnter = (event: MouseEvent): void => {
    if (event.buttons === 0) {
      showDelayed()
    }
  }
  return (
    <span className="glossary-term" onMouseEnter={handleMouseEnter} onMouseLeave={hide}>
      <a
        className="glossary-term__anchor"
        href={href}
        aria-describedby={open ? id : undefined}
        onClick={navigationClick(href, onNavigate)}
        onMouseDown={hide}
        onFocus={showNow}
        onBlur={hide}
      >
        <span className="glossary-term__icon" aria-hidden="true">
          <Icon name="glossary" />
        </span>
        {children}
      </a>
      {open && (
        <span className="glossary-term__popover" role="tooltip" id={id}>
          <span className="glossary-term__popover-head">
            <span className="glossary-term__popover-icon" aria-hidden="true">
              <Icon name="glossary" />
            </span>
            <span className="glossary-term__popover-title">{term}</span>
            <span className="glossary-term__popover-label">{scopeLabel}</span>
          </span>
          <span className="glossary-term__popover-body">
            {paragraphs.map((paragraph, index) => (
              <span key={index} className="glossary-term__paragraph">
                {paragraph}
              </span>
            ))}
          </span>
        </span>
      )}
    </span>
  )
}
