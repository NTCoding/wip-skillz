import { Icon } from '../icon/icon'
import './pad-list.css'

// One scratch pad on the home page. The time is the date that the folder starts with, which is
// undefined for a folder that doesn't start with one.
export interface PadListEntry {
  readonly href: string
  readonly title: string
  readonly time: string | undefined
}

interface PadListProps {
  readonly label: string
  readonly entries: readonly PadListEntry[]
}

// A link to another page of the server, so the whole page loads rather than the pad view opening.
export function PadList({ label, entries }: PadListProps) {
  return (
    <ul className="pad-list" aria-label={label}>
      {entries.map((entry) => (
        <li key={entry.href} className="pad-list__entry">
          <a className="pad-list__link" href={entry.href}>
            <span className="pad-list__mark">
              <Icon name="page" />
            </span>
            <span className="pad-list__text">
              <span className="pad-list__title">{entry.title}</span>
              {entry.time !== undefined && <span className="pad-list__time">{entry.time}</span>}
            </span>
            <Icon name="chevron" />
          </a>
        </li>
      ))}
    </ul>
  )
}
