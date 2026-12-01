import { type Outbox as LoadedOutbox, type ThreadOfPad } from './api-responses'
import { type ScratchPadReading } from './scratch-pad-connection'
import { type BrowserRoute } from './browser-route'
import { useLoadedValue, type LoadedValue } from './loaded-value'

const noThreads = (): Promise<ThreadOfPad[]> => Promise.resolve([])

// The Inbox / Outbox view shows every thread of the scratch pad. The progress tracker shows the
// threads on its tasks. The Outbox in the top bar needs the thread of each queued reply to show the
// place of the reply.
export function useThreadsOfPad(
  connection: ScratchPadReading,
  route: BrowserRoute,
  outbox: LoadedOutbox,
  revision: number,
): LoadedValue<ThreadOfPad[]> {
  const withThreads = route.kind === 'inbox-outbox' || route.kind === 'progress-tracker'
  const needed = withThreads || outbox.items.some((item) => item.kind === 'reply')
  return useLoadedValue(
    needed ? 'threads of the pad' : 'no threads',
    revision,
    needed ? connection.threadsOfPad : noThreads,
  )
}
