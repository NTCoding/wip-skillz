import { timeFormat } from '../../time-format'
import './pad-table.css'

// One scratch pad in the table. The times are ISO times, and the inbox is the number that the Inbox
// column shows: the items of the pad that Nick hasn't dealt with.
export interface PadTableRow {
  readonly href: string
  readonly title: string
  readonly created: string
  readonly updated: string
  readonly inbox: number
}

interface PadTableProps {
  readonly label: string
  readonly rows: readonly PadTableRow[]
}

function Time({ time }: { readonly time: string }) {
  return <time dateTime={time}>{timeFormat.format(new Date(time))}</time>
}

// A link to another page of the server, so the whole page loads rather than the pad view opening.
// The rows arrive in the order that the table shows them, which is the order by the Updated column.
export function PadTable({ label, rows }: PadTableProps) {
  return (
    <div className="pad-table">
      <table className="pad-table__table" aria-label={label}>
        <thead>
          <tr>
            <th scope="col">Scratch pad</th>
            <th scope="col" data-narrow="hidden">
              Created
            </th>
            <th scope="col" aria-sort="descending">
              Updated
            </th>
            <th scope="col" data-align="right">
              Inbox
            </th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.href}>
              <th className="pad-table__title" scope="row">
                <a className="pad-table__link" href={row.href}>
                  {row.title}
                </a>
              </th>
              <td className="pad-table__time" data-narrow="hidden">
                <Time time={row.created} />
              </td>
              <td className="pad-table__time">
                <Time time={row.updated} />
              </td>
              <td data-align="right">
                {row.inbox === 0 ? (
                  <span className="pad-table__none">none</span>
                ) : (
                  <span className="pad-table__inbox">{row.inbox}</span>
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
