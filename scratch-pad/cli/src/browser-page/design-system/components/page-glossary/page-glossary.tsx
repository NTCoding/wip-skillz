import { type ReactNode } from 'react'
import { navigationClick, type Navigate } from '../../navigation-click'
import { Icon } from '../icon/icon'
import './page-glossary.css'

export interface PageGlossaryRow {
  readonly id: string
  readonly term: string
  readonly aliases: readonly string[]
  readonly scopeLabel: string
  readonly definition: ReactNode
  readonly glossaryHref: string
  readonly active: boolean
}

interface PageGlossaryProps {
  readonly entries: readonly PageGlossaryRow[]
  readonly open: boolean
  readonly onToggle: () => void
  readonly onNavigate: Navigate
  readonly glossaryHref: string
}

export function PageGlossary({
  entries,
  open,
  onToggle,
  onNavigate,
  glossaryHref,
}: PageGlossaryProps) {
  return (
    <section className="page-glossary" aria-label="Terms on this page">
      <div className="page-glossary__header">
        <button
          type="button"
          className="page-glossary__toggle"
          aria-expanded={open}
          data-open={open || undefined}
          onClick={onToggle}
        >
          <span className="page-glossary__icon" aria-hidden="true">
            <Icon name="glossary" />
          </span>
          <span className="page-glossary__heading">Terms on this page</span>
          <span className="page-glossary__count">{entries.length}</span>
          <span className="page-glossary__chevron" aria-hidden="true">
            <Icon name="chevron" />
          </span>
        </button>
        <a
          className="page-glossary__all-link"
          href={glossaryHref}
          onClick={navigationClick(glossaryHref, onNavigate)}
        >
          All terms
        </a>
      </div>
      {open && (
        <dl className="page-glossary__list">
          {entries.map((entry) => (
            <div
              key={entry.id}
              id={entry.id}
              tabIndex={-1}
              className="page-glossary__entry"
              data-active={entry.active || undefined}
            >
              <dt className="page-glossary__term">
                <span className="page-glossary__term-title">{entry.term}</span>
                <span className="page-glossary__scope">{entry.scopeLabel}</span>
                <a
                  className="page-glossary__entry-link"
                  href={entry.glossaryHref}
                  onClick={navigationClick(entry.glossaryHref, onNavigate)}
                >
                  In glossary
                </a>
              </dt>
              {entry.aliases.length > 0 && (
                <dd className="page-glossary__aliases">Also: {entry.aliases.join(', ')}</dd>
              )}
              <dd className="page-glossary__definition">{entry.definition}</dd>
            </div>
          ))}
        </dl>
      )}
    </section>
  )
}
