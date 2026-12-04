import { describe, expect, it } from 'vitest'
import { taskCount, filteredTracker } from './tracker-filter'
import { progressTracker } from './tracker-fixtures'

// The ids of the rows that the tracker shows, in the order of the tracker
function shownIds(pointed: string | undefined, filter: 'all' | 'not-done'): string[] {
  const shown = filteredTracker(progressTracker, filter, pointed)
  return shown.tasks.flatMap((task) => [task.id, ...task.subtasks.map((subtask) => subtask.id)])
}

describe('the filter of the progress tracker', () => {
  it('counts the tasks that are done, and those that are not', () => {
    expect(taskCount(progressTracker, 'all')).toBe(3)
    expect(taskCount(progressTracker, 'not-done')).toBe(2)
  })

  it("keeps every row when the filter doesn't hide anything", () => {
    expect(shownIds(undefined, 'all')).toStrictEqual(['t-1', 't-2', 't-4', 't-5', 't-3'])
  })

  it('hides a done task and the done subtasks of a task that is in progress', () => {
    expect(shownIds(undefined, 'not-done')).toStrictEqual(['t-2', 't-5', 't-3'])
  })

  it('keeps the done task that a link points to', () => {
    expect(shownIds('t-1', 'not-done')).toStrictEqual(['t-1', 't-2', 't-5', 't-3'])
  })

  it('keeps the done subtask that a link points to', () => {
    expect(shownIds('t-4', 'not-done')).toStrictEqual(['t-2', 't-4', 't-5', 't-3'])
  })

  it('numbers the rows that it keeps as they were, because a number is the name of a task', () => {
    const shown = filteredTracker(progressTracker, 'not-done', undefined)
    expect(
      shown.tasks.map((task) => [task.number, task.subtasks.map((subtask) => subtask.number)]),
    ).toStrictEqual([
      [2, ['2.2']],
      [3, []],
    ])
  })
})
