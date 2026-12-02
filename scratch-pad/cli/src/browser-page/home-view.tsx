import { useCallback, useEffect, useState, type ReactNode } from 'react'
import { type PadSummary } from './api-responses'
import {
  FilterPills,
  type FilterPill,
  Notice,
  NumberField,
  PadTable,
  ReadingColumn,
  type PadTableRow,
} from './design-system/design-system'
import { useLoadedValue } from './loaded-value'
import { LoadingView } from './pad-views'
import { padNameParts } from './pad-name'

interface HomeViewProps {
  readonly home: string
  // The folder of the server, which the page passes as the subject of the load
  readonly loadPads: (home: string) => Promise<readonly PadSummary[]>
}

// The scratch pads of a load and the time of the load, which is what the window of the filter counts
// back from.
interface ListedPads {
  readonly pads: readonly PadSummary[]
  readonly readAt: number
}

// The page reads the list again so that a scratch pad whose inbox gains an item moves up the table
// while Nick looks at it.
const refreshMilliseconds = 120_000

const dayMilliseconds = 24 * 60 * 60 * 1000

const daysOfNewest = 7

type WindowChoice = 'all' | 'one-day' | 'two-days' | 'days'

function countedPads(count: number): string {
  return count === 1 ? '1 scratch pad' : `${count} scratch pads`
}

// The number of days that the choice filters on, or undefined when Nick reads the whole list.
function daysOf(choice: WindowChoice, days: number): number | undefined {
  if (choice === 'all') {
    return undefined
  }
  if (choice === 'one-day') {
    return 1
  }
  return choice === 'two-days' ? 2 : days
}

function daysText(days: number): string {
  return days === 1 ? '1 day' : `${days} days`
}

function changedWithin(pad: PadSummary, days: number, readAt: number): boolean {
  return readAt - Date.parse(pad.updated) <= days * dayMilliseconds
}

function rowOf(pad: PadSummary): PadTableRow {
  return {
    href: `/${encodeURIComponent(pad.name)}/`,
    title: padNameParts(pad.name).title,
    created: pad.created,
    updated: pad.updated,
    inbox: pad.inbox,
  }
}

// What the page shows under the buttons of the window: the table, or the notice of a window that has
// no scratch pad in it.
function listOf(rows: readonly PadTableRow[], shown: number | undefined): ReactNode {
  if (shown === undefined) {
    return <PadTable label="Scratch pads" rows={rows} />
  }
  if (rows.length === 0) {
    return (
      <Notice tone="info">
        There aren’t any scratch pads that changed in the last {daysText(shown)}.
      </Notice>
    )
  }
  return <PadTable label={`Scratch pads that changed in the last ${daysText(shown)}`} rows={rows} />
}

// The home page lists the scratch pads in the home of the server so Nick can open one, newest
// change first, with the number of items that wait in the inbox of each pad. The list is the only
// thing on the page, so it doesn't have the top bar or the sidebar of a scratch pad.
export function HomeView({ home, loadPads }: HomeViewProps) {
  const [revision, setRevision] = useState(0)
  const [choice, setChoice] = useState<WindowChoice>('all')
  const [days, setDays] = useState(daysOfNewest)
  useEffect(() => {
    const timer = setInterval(() => setRevision((count) => count + 1), refreshMilliseconds)
    return () => clearInterval(timer)
  }, [])
  const load = useCallback(
    (subject: string): Promise<ListedPads> =>
      loadPads(subject).then((pads) => ({ pads, readAt: Date.now() })),
    [loadPads],
  )
  const loaded = useLoadedValue(home, revision, load)
  if (loaded.status !== 'loaded') {
    return <LoadingView loaded={loaded} />
  }
  const { pads: listed, readAt } = loaded.value
  const pads = listed.toSorted((first, second) => second.updated.localeCompare(first.updated))
  const shown = daysOf(choice, days)
  const rows = (
    shown === undefined ? pads : pads.filter((pad) => changedWithin(pad, shown, readAt))
  ).map(rowOf)
  const pills: readonly FilterPill<WindowChoice>[] = [
    { value: 'all', label: 'All', count: pads.length },
    { value: 'one-day', label: '1 day', count: within(pads, 1, readAt) },
    { value: 'two-days', label: '2 days', count: within(pads, 2, readAt) },
    { value: 'days', label: 'N days', count: within(pads, days, readAt) },
  ]
  return (
    <ReadingColumn>
      <h1>Scratch pads</h1>
      <p>
        {countedPads(pads.length)} in {home}
      </p>
      {pads.length === 0 ? (
        <Notice tone="info">There aren’t any scratch pads in this folder yet.</Notice>
      ) : (
        <FilterPills
          label="Only the scratch pads that changed in the last"
          pills={pills}
          selected={choice}
          onSelect={setChoice}
        />
      )}
      {choice === 'days' && pads.length > 0 && (
        <NumberField label="Changed in the last" value={days} onChange={setDays} />
      )}
      {pads.length > 0 && listOf(rows, shown)}
    </ReadingColumn>
  )
}

function within(pads: readonly PadSummary[], days: number, readAt: number): number {
  return pads.filter((pad) => changedWithin(pad, days, readAt)).length
}
