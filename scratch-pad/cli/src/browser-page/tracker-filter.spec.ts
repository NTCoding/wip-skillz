import { describe, expect, it } from 'vitest'
import { type ProgressTracker } from './api-responses'
import { taskCount, filteredTracker } from './tracker-filter'
import { progressTracker } from './tracker-fixtures'

// The ids of the rows that the tracker shows, in the order of the tracker
function shownIds(pointed: string | undefined, filter: 'all' | 'not-done'): string[] {
  const shown = filteredTracker(progressTracker, filter, pointed)
  return shown.tasks.flatMap((task) => [task.id, ...task.subtasks.map((subtask) => subtask.id)])
}

// The fixture tracker with task 2 and all of its subtasks done
const taskTwoDone: ProgressTracker = {
  ...progressTracker,
  tasks: progressTracker.tasks.map((task) =>
    task.number === 2
      ? {
          ...task,
          state: 'done' as const,
          subtasks: task.subtasks.map((each) => ({ ...each, state: 'done' as const })),
        }
      : task,
  ),
}

describe('the filter of the progress tracker', () => {
  it('counts the tasks that are done, and those that are not', () => {
    expect(taskCount(progressTracker, 'all')).toBe(3)
    expect(taskCount(progressTracker, 'not-done')).toBe(2)
  })

  it("keeps every task when the filter doesn't hide anything", () => {
    expect(shownIds(undefined, 'all')).toStrictEqual(['t-1', 't-2', 't-4', 't-5', 't-3'])
  })

  it('hides the done task with its subtasks and keeps the subtasks of a task in progress', () => {
    expect(shownIds(undefined, 'not-done')).toStrictEqual(['t-2', 't-4', 't-5', 't-3'])
  })

  it('hides a task whose subtasks are all done, with those subtasks', () => {
    const shown = filteredTracker(taskTwoDone, 'not-done', undefined)
    expect(shown.tasks.map((task) => task.id)).toStrictEqual(['t-3'])
  })

  it('keeps the done task that a link points to', () => {
    expect(shownIds('t-1', 'not-done')).toStrictEqual(['t-1', 't-2', 't-4', 't-5', 't-3'])
  })

  it('keeps the done task that a link to one of its subtasks points to', () => {
    const shown = filteredTracker(taskTwoDone, 'not-done', 't-4')
    expect(shown.tasks.map((task) => task.id)).toStrictEqual(['t-2', 't-3'])
  })

  it('numbers the tasks that it keeps as they were, because a number is how a command finds a task', () => {
    const shown = filteredTracker(progressTracker, 'not-done', undefined)
    expect(
      shown.tasks.map((task) => [task.number, task.subtasks.map((each) => each.number)]),
    ).toStrictEqual([
      [2, ['2.1', '2.2']],
      [3, []],
    ])
  })
})
