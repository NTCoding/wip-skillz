import { type ReactNode } from 'react'
import { navigationClick, type Navigate } from '../../navigation-click'
import { Icon } from '../icon/icon'
import './glossary-list.css'

export interface GlossaryRow {
  readonly slug: string
  readonly term: string
  readonly aliases: readonly string[]
  readonly definition: ReactNode
  readonly active: boolean
}

export interface GlossaryGroup {
  readonly id: string
  readonly title: string
  readonly href?: string | undefined
  readonly entries: readonly GlossaryRow[]
}

interface GlossaryListProps {
  readonly label: string
  readonly groups: readonly GlossaryGroup[]
  readonly onNavigate: Navigate
}

function GroupHeading({
  group,
  onNavigate,
}: {
  readonly group: GlossaryGroup
  readonly onNavigate: Navigate
}) {
  return (
    <h2 className="glossary-list__group-title">
      {group.href === undefined ? (
        <span>{group.title}</span>
      ) : (
        <a
          className="glossary-list__group-link"
          href={group.href}
          onClick={navigationClick(group.href, onNavigate)}
        >
          {group.title}
        </a>
      )}
      <span className="glossary-list__group-count">{group.entries.length}</span>
    </h2>
  )
}

export function GlossaryList({ label, groups, onNavigate }: GlossaryListProps) {
  const showGroupHeadings = groups.length > 1 || groups.some((group) => group.id !== 'pad-wide')
  return (
    <div className="glossary-list" role="region" aria-label={label}>
      {groups.map((group) => (
        <section key={group.id} className="glossary-list__group">
          {showGroupHeadings && <GroupHeading group={group} onNavigate={onNavigate} />}
          <dl className="glossary-list__entries">
            {group.entries.map((entry) => (
              <div
                key={entry.slug}
                id={entry.slug}
                tabIndex={-1}
                className="glossary-list__entry"
                data-active={entry.active || undefined}
              >
                <dt className="glossary-list__term">
                  <span className="glossary-list__icon" aria-hidden="true">
                    <Icon name="glossary" />
                  </span>
                  <span>{entry.term}</span>
                </dt>
                {entry.aliases.length > 0 && (
                  <dd className="glossary-list__aliases">Also: {entry.aliases.join(', ')}</dd>
                )}
                <dd className="glossary-list__definition">{entry.definition}</dd>
              </div>
            ))}
          </dl>
        </section>
      ))}
    </div>
  )
}
