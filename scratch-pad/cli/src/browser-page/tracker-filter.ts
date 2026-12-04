import { type ProgressTracker } from './api-responses'

export const trackerFilters = ['all', 'not-done'] as const

// Which tasks the progress tracker shows: all of them, or only the ones that aren't done yet.
export type TrackerFilter = (typeof trackerFilters)[number]

export const trackerFilterLabels: Readonly<Record<TrackerFilter, string>> = {
  all: 'All',
  'not-done': 'Not done',
}

type TaskOnTracker = ProgressTracker['tasks'][number]
type ItemOnTracker = TaskOnTracker | TaskOnTracker['subtasks'][number]

// The number of tasks that the filter keeps, which its pill shows. A subtask counts as part of its
// task rather than as a task of its own, because the state of a task follows its subtasks.
export function taskCount(tracker: ProgressTracker, filter: TrackerFilter): number {
  return tracker.tasks.filter((task) => kept(task, filter, undefined)).length
}

// The tracker without the rows that the filter hides. A task is done when all of its subtasks are
// done, so a done task takes its done subtasks with it. The row that a link points to is always
// kept, because a link to a task that is done still opens its row.
export function filteredTracker(
  tracker: ProgressTracker,
  filter: TrackerFilter,
  pointed: string | undefined,
): ProgressTracker {
  return {
    ...tracker,
    tasks: tracker.tasks
      .filter((task) => kept(task, filter, pointed))
      .map((task) => ({
        ...task,
        subtasks: task.subtasks.filter((subtask) => kept(subtask, filter, pointed)),
      })),
  }
}

function kept(item: ItemOnTracker, filter: TrackerFilter, pointed: string | undefined): boolean {
  return filter === 'all' || item.state !== 'done' || item.id === pointed
}
