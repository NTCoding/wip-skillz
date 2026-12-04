import { type ProgressTracker } from './api-responses'

export const trackerFilters = ['all', 'not-done'] as const

// Which tasks the progress tracker shows: all of them, or only the ones that aren't done yet.
export type TrackerFilter = (typeof trackerFilters)[number]

export const trackerFilterLabels: Readonly<Record<TrackerFilter, string>> = {
  all: 'All',
  'not-done': 'Not done',
}

type TaskOnTracker = ProgressTracker['tasks'][number]

// The number of tasks that the filter keeps, which its pill shows. A subtask counts as part of its
// task, because a task is done only when all of its subtasks are done.
export function taskCount(tracker: ProgressTracker, filter: TrackerFilter): number {
  return tracker.tasks.filter((task) => kept(task, filter, undefined)).length
}

// The tracker without the tasks that the filter hides. A task is done only when it and all of its
// subtasks are done, so a hidden task takes its subtasks with it. The subtasks of a task that stays
// are shown whatever their states are. The task that a link points to is always kept, because a
// link to a task that is done still opens its row.
export function filteredTracker(
  tracker: ProgressTracker,
  filter: TrackerFilter,
  pointed: string | undefined,
): ProgressTracker {
  return { ...tracker, tasks: tracker.tasks.filter((task) => kept(task, filter, pointed)) }
}

function kept(task: TaskOnTracker, filter: TrackerFilter, pointed: string | undefined): boolean {
  return filter === 'all' || task.state !== 'done' || pointsAt(task, pointed)
}

// A link points at the id of a task or at the id of one of its subtasks
function pointsAt(task: TaskOnTracker, pointed: string | undefined): boolean {
  return (
    pointed !== undefined &&
    (task.id === pointed || task.subtasks.some((subtask) => subtask.id === pointed))
  )
}
