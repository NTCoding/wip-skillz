import { type Author } from '../threads/thread'

export const eventKinds = [
  'scratch-pad-created',
  'thread-opened',
  'thread-replied',
  'thread-resolved',
  'note-done',
  'decision-asked',
  'decision-answered',
  'decision-followed',
  'decision-changes-requested',
  'decision-ready',
  'decision-reopened',
  'decision-logged',
  'questionnaire-ready',
  'questionnaire-asked',
  'questionnaire-answered',
  'questionnaire-followed',
  'improvement-logged',
  'improvement-edited',
  'improvement-deleted',
  'glossary-term-added',
  'glossary-term-edited',
  'glossary-term-deleted',
  'item-queued',
  'queued-item-edited',
  'queued-item-removed',
  'outbox-sent',
  'page-read',
  'page-unread',
  'section-read',
  'goal-set',
  'task-added',
  'task-described',
  'task-assigned',
  'task-unassigned',
  'task-started',
  'task-done',
  'task-moved',
] as const
export type EventKind = (typeof eventKinds)[number]

// The agent never sees an item in the outbox, so these events don't count as Nick being busy.
export const outboxEventKinds: readonly EventKind[] = [
  'item-queued',
  'queued-item-edited',
  'queued-item-removed',
]

// The read marks are Nick's own state, which the agent never sees. That's why these events don't count as
// Nick being busy either.
export const readMarkEventKinds: readonly EventKind[] = ['page-read', 'page-unread', 'section-read']

export interface ScratchPadEvent {
  readonly number: number
  readonly time: string
  readonly kind: EventKind
  readonly by: Author
  readonly item: string | undefined
}

export type NewEvent = Omit<ScratchPadEvent, 'number'>

export function latestEventNumber(events: readonly ScratchPadEvent[]): number {
  return events.at(-1)?.number ?? 0
}

export function lastEventNumberPerItem(
  events: readonly ScratchPadEvent[],
): ReadonlyMap<string, number> {
  return new Map(
    events.flatMap((event): Array<[string, number]> =>
      event.item === undefined ? [] : [[event.item, event.number]],
    ),
  )
}
