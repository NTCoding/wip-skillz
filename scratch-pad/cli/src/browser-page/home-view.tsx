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

type UnreadChoice = 'any' | 'unread'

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

// A scratch pad is in the table when it changed in the window that Nick picked, and when it has
// something that waits for him if he asked for those pads only.
function matches(
  pad: PadSummary,
  days: number | undefined,
  unreadOnly: boolean,
  readAt: number,
): boolean {
  if (days !== undefined && !changedWithin(pad, days, readAt)) {
    return false
  }
  return !unreadOnly || pad.waiting > 0
}

// The number of buttons of one group counts the pads that the other group would show, so the
// numbers of both groups always add up to what the table holds.
function countOf(
  pads: readonly PadSummary[],
  days: number | undefined,
  unreadOnly: boolean,
  readAt: number,
): number {
  return pads.filter((pad) => matches(pad, days, unreadOnly, readAt)).length
}

function rowOf(pad: PadSummary): PadTableRow {
  return {
    href: `/${encodeURIComponent(pad.name)}/`,
    title: padNameParts(pad.name).title,
    created: pad.created,
    updated: pad.updated,
    inbox: pad.waiting,
  }
}

function tableLabel(shown: number | undefined, unreadOnly: boolean): string {
  if (shown === undefined) {
    return unreadOnly ? 'Scratch pads that wait for Nick' : 'Scratch pads'
  }
  return unreadOnly
    ? `Scratch pads that wait for Nick and changed in the last ${daysText(shown)}`
    : `Scratch pads that changed in the last ${daysText(shown)}`
}

function listOf(rows: readonly PadTableRow[], label: string): ReactNode {
  return rows.length === 0 ? (
    <Notice tone="info">There aren’t any scratch pads that match the filters.</Notice>
  ) : (
    <PadTable label={label} rows={rows} />
  )
}

// The home page lists the scratch pads in the home of the server so Nick can open one, newest
// change first, with the number of items that wait in the inbox of each pad. He can keep the pads
// that changed in a window of days, and the pads that have something waiting for him. The list is
// the only thing on the page, so it doesn't have the top bar or the sidebar of a scratch pad.
export function HomeView({ home, loadPads }: HomeViewProps) {
  const [revision, setRevision] = useState(0)
  const [choice, setChoice] = useState<WindowChoice>('all')
  const [days, setDays] = useState(daysOfNewest)
  const [unread, setUnread] = useState<UnreadChoice>('any')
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
  const unreadOnly = unread === 'unread'
  const rows = pads.filter((pad) => matches(pad, shown, unreadOnly, readAt)).map(rowOf)
  const windows: readonly FilterPill<WindowChoice>[] = [
    { value: 'all', label: 'All', count: countOf(pads, undefined, unreadOnly, readAt) },
    { value: 'one-day', label: '1 day', count: countOf(pads, 1, unreadOnly, readAt) },
    { value: 'two-days', label: '2 days', count: countOf(pads, 2, unreadOnly, readAt) },
    { value: 'days', label: 'N days', count: countOf(pads, days, unreadOnly, readAt) },
  ]
  const waitings: readonly FilterPill<UnreadChoice>[] = [
    { value: 'any', label: 'Any', count: countOf(pads, shown, false, readAt) },
    { value: 'unread', label: 'Unread only', count: countOf(pads, shown, true, readAt) },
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
          pills={windows}
          selected={choice}
          onSelect={setChoice}
        />
      )}
      {choice === 'days' && pads.length > 0 && (
        <NumberField label="Changed in the last" value={days} onChange={setDays} />
      )}
      {pads.length > 0 && (
        <FilterPills
          label="Only the scratch pads that wait for Nick"
          pills={waitings}
          selected={unread}
          onSelect={setUnread}
        />
      )}
      {pads.length > 0 && listOf(rows, tableLabel(shown, unreadOnly))}
    </ReadingColumn>
  )
}
