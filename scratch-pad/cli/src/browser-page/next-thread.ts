import { type Thread } from './api-responses'
import { isResolved } from './thread-state'

// The next thread that the key goes to, which is the first thread that isn't resolved when the
// open thread isn't one of them, like a decision in the margin. The threads are in the order that
// they appear on the page, so the key goes down the page, and it goes back to the first thread
// that isn't resolved after the last one.
export function nextThreadAfter(
  threads: readonly Thread[],
  open: string | undefined,
): Thread | undefined {
  const waiting = threads.filter((thread) => !isResolved(thread))
  const index = waiting.findIndex((thread) => thread.id === open)
  return waiting[index + 1] ?? waiting[0]
}
