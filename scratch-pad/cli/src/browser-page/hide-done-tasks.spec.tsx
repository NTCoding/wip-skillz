import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { type ProgressTracker } from './api-responses'
import {
  exportPad,
  exportPadAddresses,
  fakeConnection,
  fakeNarrowWindow,
  progressTracker,
} from './browser-page-fixtures'
import { type ScratchPadConnection } from './scratch-pad-connection'
import { ScratchPadApp } from './scratch-pad-app'

// The connection of the fake server, with another progress tracker in place of the fixture
function connectionWith(tracker: ProgressTracker): ScratchPadConnection {
  const fake = fakeConnection()
  return { ...fake.connection, progressTracker: () => Promise.resolve(tracker) }
}

function renderApp(path: string, connection: ScratchPadConnection = fakeConnection().connection) {
  window.history.replaceState(null, '', path)
  render(
    <ScratchPadApp
      pad={exportPad}
      addresses={exportPadAddresses}
      connection={connection}
      writing={connection}
      settings={window.localStorage}
      narrowWindow={fakeNarrowWindow()}
    />,
  )
}

const taskRows = (): (string | null)[] =>
  [...document.querySelectorAll('.task-list__task')].map((row) => row.textContent)

const sectionTitles = (level: number): (string | null)[] =>
  screen.queryAllByRole('heading', { level }).map((heading) => heading.textContent)

const pillTexts = (): (string | null)[] =>
  within(screen.getByRole('group', { name: 'Show' }))
    .getAllByRole('button')
    .map((pill) => pill.textContent)

async function hideDoneTasks(): Promise<void> {
  await userEvent.click(screen.getByRole('button', { name: /^Not done/u }))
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

// The fixture tracker with every task done, including the subtasks that a task takes its state from
const taskDone = { state: 'done' } as const
const everyTaskDone: ProgressTracker = {
  ...progressTracker,
  tasks: progressTracker.tasks.map((task) => ({
    ...task,
    ...taskDone,
    subtasks: task.subtasks.map((subtask) => ({ ...subtask, ...taskDone })),
  })),
}

beforeEach(() => {
  vi.spyOn(window, 'scrollTo').mockImplementation(() => undefined)
  window.localStorage.clear()
})

describe('the filter that hides the tasks that are done', () => {
  it('shows every task at first and counts the tasks in each pill', async () => {
    renderApp(`/${exportPad}/progress-tracker`)
    await screen.findByRole('heading', { name: 'Progress tracker' })

    expect(pillTexts()).toStrictEqual(['All3', 'Not done2'])
    expect(taskRows()).toHaveLength(5)
  })

  it('hides a done task and keeps every subtask of a task that stays', async () => {
    renderApp(`/${exportPad}/progress-tracker`)
    await screen.findByRole('heading', { name: 'Progress tracker' })
    expect(sectionTitles(2)).toStrictEqual([
      '1. Design the export job',
      '2. Write the invoice template',
      '3. Check the retry limit',
    ])

    await hideDoneTasks()

    expect(taskRows()).toStrictEqual([
      '2Write the invoice templateIn progress',
      '2.1Show the tax numberDone',
      '2.2Show the bank detailsIn progress',
      '3Check the retry limitTo do',
    ])
    expect(sectionTitles(2)).toStrictEqual([
      '2. Write the invoice template',
      '3. Check the retry limit',
    ])
    expect(sectionTitles(3)).toStrictEqual(['2.1 Show the tax number'])
  })

  it('shows every task again when Nick picks All', async () => {
    renderApp(`/${exportPad}/progress-tracker`)
    await screen.findByRole('heading', { name: 'Progress tracker' })

    await hideDoneTasks()
    await userEvent.click(screen.getByRole('button', { name: /^All/u }))

    expect(taskRows()).toHaveLength(5)
    expect(screen.getByRole('button', { name: /^Not done/u }).getAttribute('aria-pressed')).toBe(
      'false',
    )
  })

  it('says that every task is done when the filter leaves no task', async () => {
    renderApp(`/${exportPad}/progress-tracker`, connectionWith(everyTaskDone))
    await screen.findByRole('heading', { name: 'Progress tracker' })

    await hideDoneTasks()

    expect(screen.getByText('Every task is done.')).toBeDefined()
    expect(document.querySelector('.task-list')).toBeNull()
  })

  it('keeps the task that a link points to, so the link still opens a done task', async () => {
    renderApp(`/${exportPad}/progress-tracker#t-1`)
    await screen.findByRole('heading', { name: 'Progress tracker' })

    await hideDoneTasks()

    expect(taskRows()).toStrictEqual([
      '1Design the export jobDone',
      '2Write the invoice templateIn progress',
      '2.1Show the tax numberDone',
      '2.2Show the bank detailsIn progress',
      '3Check the retry limitTo do',
    ])
  })

  it('brings a done task back when a link points at one of its subtasks, with its subtasks open', async () => {
    renderApp(`/${exportPad}/progress-tracker#t-4`, connectionWith(taskTwoDone))
    await screen.findByRole('heading', { name: 'Progress tracker' })

    await hideDoneTasks()

    expect(taskRows()).toStrictEqual([
      '2Write the invoice templateDone',
      '2.1Show the tax numberDone',
      '2.2Show the bank detailsDone',
      '3Check the retry limitTo do',
    ])
  })
})
