import { describe, expect, it } from 'vitest'
import { type ScratchPadEvent } from '../events/scratch-pad-event'
import { changedPages, changesOfEvents } from './pad-change'

const time = '2026-03-14T09:30:00.000Z'

function event(number: number, kind: ScratchPadEvent['kind'], item?: string): ScratchPadEvent {
  return { number, time, kind, by: 'nick', item }
}

describe('changesOfEvents', () => {
  it('returns one thread change per thread when several events change the same thread', () => {
    expect(
      changesOfEvents([
        event(1, 'thread-opened', 'c-1'),
        event(2, 'thread-replied', 'c-1'),
        event(3, 'thread-resolved', 'g-1'),
        event(4, 'note-done', 'i-1'),
      ]),
    ).toStrictEqual([
      { kind: 'thread', id: 'c-1' },
      { kind: 'thread', id: 'g-1' },
      { kind: 'thread', id: 'i-1' },
    ])
  })

  it('returns no changes when the agent has marked a decision as done or the server has found a new decision', () => {
    expect(changesOfEvents([event(1, 'decision-followed', 'd-1')])).toStrictEqual([])
    expect(changesOfEvents([event(2, 'decision-asked', 'd-1')])).toStrictEqual([])
  })

  it('returns the decision and the log of decisions when the agent makes a decision page ready', () => {
    expect(changesOfEvents([event(1, 'decision-ready', 'd-4')])).toStrictEqual([
      { kind: 'decision', id: 'd-4' },
      { kind: 'decision-log' },
    ])
  })

  it('returns the decision and the log of decisions when Nick answers a decision', () => {
    expect(changesOfEvents([event(1, 'decision-answered', 'd-2')])).toStrictEqual([
      { kind: 'decision', id: 'd-2' },
      { kind: 'decision-log' },
    ])
  })

  it('returns only the log of decisions when an answer or a logged decision has no id', () => {
    expect(
      changesOfEvents([event(1, 'decision-answered'), event(2, 'decision-logged')]),
    ).toStrictEqual([{ kind: 'decision-log' }])
  })

  it('returns the improvements when the agent logs an improvement', () => {
    expect(changesOfEvents([event(1, 'improvement-logged')])).toStrictEqual([
      { kind: 'improvements' },
    ])
  })

  it('returns the improvements when an improvement is edited or deleted', () => {
    expect(
      changesOfEvents([event(1, 'improvement-edited'), event(2, 'improvement-deleted')]),
    ).toStrictEqual([{ kind: 'improvements' }])
  })

  it('returns the glossary when a glossary term is added, edited or deleted', () => {
    expect(
      changesOfEvents([
        event(1, 'glossary-term-added', 'csv'),
        event(2, 'glossary-term-edited', 'csv'),
        event(3, 'glossary-term-deleted', 'csv'),
      ]),
    ).toStrictEqual([{ kind: 'glossary' }])
  })

  it('returns one outbox change when Nick queues, edits, removes or sends items of the outbox', () => {
    expect(
      changesOfEvents([
        event(1, 'item-queued'),
        event(2, 'queued-item-edited'),
        event(3, 'queued-item-removed'),
        event(4, 'outbox-sent'),
      ]),
    ).toStrictEqual([{ kind: 'outbox' }])
  })

  it('returns one read marks change when Nick marks a page or a section as read or unread', () => {
    expect(
      changesOfEvents([event(1, 'page-read'), event(2, 'page-unread'), event(3, 'section-read')]),
    ).toStrictEqual([{ kind: 'read-marks' }])
  })

  it('returns one progress tracker change when the goal and the tasks change', () => {
    expect(
      changesOfEvents([
        event(1, 'goal-set'),
        event(2, 'task-added', 'task-1'),
        event(3, 'task-described', 'task-1'),
        event(4, 'task-started', 'task-1'),
        event(5, 'task-done', 'task-1'),
        event(6, 'task-moved', 't-1'),
        event(7, 'task-assigned', 't-1'),
        event(8, 'task-unassigned', 't-1'),
      ]),
    ).toStrictEqual([{ kind: 'progress-tracker' }])
  })

  it('returns questionnaire changes for ready and answered events and empty for asked/followed or undefined', () => {
    expect(
      changesOfEvents([
        event(1, 'questionnaire-ready', 'q-1'),
        event(2, 'questionnaire-ready'),
        event(3, 'questionnaire-answered', 'q-2'),
        event(4, 'questionnaire-asked', 'q-1'),
        event(5, 'questionnaire-followed', 'q-2'),
      ]),
    ).toStrictEqual([
      { kind: 'questionnaire', id: 'q-1' },
      { kind: 'questionnaire', id: 'q-2' },
    ])
  })

  it('returns nothing when the event creates the scratch pad or opens a thread without an id', () => {
    expect(
      changesOfEvents([event(1, 'scratch-pad-created'), event(2, 'thread-opened')]),
    ).toStrictEqual([])
  })
})

describe('changedPages', () => {
  it('returns the added, changed and removed pages in alphabetical order when the versions differ', () => {
    const before = new Map([
      ['pages/index.md', '1'],
      ['pages/queue.md', '1'],
      ['pages/retry.md', '1'],
    ])
    const after = new Map([
      ['pages/index.md', '1'],
      ['pages/retry.md', '2'],
      ['pages/invoice.md', '1'],
    ])

    expect(changedPages(before, after)).toStrictEqual([
      { kind: 'page', page: 'pages/invoice.md' },
      { kind: 'page', page: 'pages/queue.md' },
      { kind: 'page', page: 'pages/retry.md' },
    ])
  })
})
