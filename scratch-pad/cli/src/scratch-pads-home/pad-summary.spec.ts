import { mkdirSync, statSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'
import {
  nickAnswersRetryQuestion,
  writeInvoiceDecisionsPage,
} from '../nick-views/nick-views-fixtures'
import {
  exportJobIndexPage,
  exportJobPadName,
  exportJobScratchPad,
  firstVersionScratchPad,
  removeTemporaryHomes,
  runSqlOnPadDb,
  temporaryHome,
  writeFileInPad,
} from '../scratch-pad-folder/scratch-pad-folder-fixtures'
import { type ScratchPadFolder } from '../scratch-pad-folder/scratch-pad-folder'
import { padSummaries, padSummary } from './pad-summary'

const createdAt = '2026-03-14T09:30:00.000Z'
const later = new Date(Date.now() + 60_000).toISOString()

afterEach(() => {
  removeTemporaryHomes()
})

function created(folder: ScratchPadFolder): void {
  folder.read((pad) =>
    pad.appendEvent({ time: createdAt, kind: 'scratch-pad-created', by: 'agent', item: undefined }),
  )
}

function goalSet(folder: ScratchPadFolder): void {
  folder.read((pad) =>
    pad.appendEvent({ time: later, kind: 'goal-set', by: 'agent', item: undefined }),
  )
}

function bareFolder(home: string, name: string): string {
  const path = join(home, name)
  mkdirSync(join(path, 'pages'), { recursive: true })
  writeFileSync(join(path, 'pages', 'index.md'), exportJobIndexPage)
  return path
}

describe('padSummaries', () => {
  it('lists each scratch pad of the home folder', () => {
    const home = temporaryHome()
    exportJobScratchPad(home)
    bareFolder(home, '2026-03-15-retry-limit')

    expect(padSummaries(home).map((summary) => summary.name)).toStrictEqual([
      '2026-03-14-export-job',
      '2026-03-15-retry-limit',
    ])
  })

  it('lists nothing when the home folder has no scratch pads', () => {
    expect(padSummaries(temporaryHome())).toStrictEqual([])
  })
})

describe('padSummary', () => {
  it('takes the time that the scratch pad recorded when it was created', () => {
    const home = temporaryHome()
    const folder = exportJobScratchPad(home)
    created(folder)

    expect(padSummary(folder.path, exportJobPadName).created).toBe(createdAt)
  })

  it('takes the birth time of the folder when the scratch pad doesn’t record its creation', () => {
    const home = temporaryHome()
    const folder = exportJobScratchPad(home)

    expect(padSummary(folder.path, exportJobPadName).created).toBe(
      statSync(folder.path).birthtime.toISOString(),
    )
  })

  it('takes the time of the last thing that happened in the scratch pad', () => {
    const home = temporaryHome()
    const folder = exportJobScratchPad(home)
    created(folder)
    goalSet(folder)

    expect(padSummary(folder.path, exportJobPadName).updated).toBe(later)
  })

  it('takes the time of a page when the page changed after the last thing that happened', () => {
    const home = temporaryHome()
    const folder = exportJobScratchPad(home)
    created(folder)

    expect(Date.parse(padSummary(folder.path, exportJobPadName).updated)).toBeGreaterThan(
      Date.parse(createdAt),
    )
  })

  it('takes the time of a custom file when the custom file changed after the last thing', () => {
    const home = temporaryHome()
    const folder = exportJobScratchPad(home)
    created(folder)
    mkdirSync(join(folder.path, 'custom'))
    writeFileSync(join(folder.path, 'custom', 'export-steps.html'), '<p>1. Read the invoices</p>')

    expect(Date.parse(padSummary(folder.path, exportJobPadName).updated)).toBeGreaterThan(
      Date.parse(createdAt),
    )
  })

  it('still lists a folder that has no pad database, with the times of its files', () => {
    const home = temporaryHome()
    const path = bareFolder(home, '2026-03-15-retry-limit')
    const folderStat = statSync(path)
    const pageStat = statSync(join(path, 'pages', 'index.md'))

    expect(padSummary(path, '2026-03-15-retry-limit')).toStrictEqual({
      name: '2026-03-15-retry-limit',
      created: folderStat.birthtime.toISOString(),
      updated: new Date(pageStat.mtimeMs).toISOString(),
      waiting: 0,
    })
  })
})

describe('the items that wait in a scratch pad for Nick', () => {
  it('counts the replies that Nick has not answered', () => {
    const home = temporaryHome()
    const folder = firstVersionScratchPad(home)
    runSqlOnPadDb(folder, "UPDATE threads SET waits_for = 'nick' WHERE id = 'c-1'")

    expect(padSummary(folder.path, exportJobPadName).waiting).toBe(1)
  })

  it('counts the tasks that are assigned to Nick and that he has not done', () => {
    const home = temporaryHome()
    const folder = exportJobScratchPad(home)
    runSqlOnPadDb(
      folder,
      `INSERT INTO tasks (id, parent_id, position, title, state, assignee, assignment_do,
        assignment_why) VALUES
        ('t-2', NULL, 1, 'Run the export job', 'to-do', 'user', 'Run it.', 'Only Nick can.'),
        ('t-3', NULL, 2, 'Read the retry page', 'done', 'user', 'Read it.', 'Only Nick can.'),
        ('t-4', NULL, 3, 'Write the runbook', 'to-do', NULL, NULL, NULL)`,
    )

    expect(padSummary(folder.path, exportJobPadName).waiting).toBe(1)
  })

  it('counts the decisions that Nick has not decided', () => {
    const home = temporaryHome()
    const folder = exportJobScratchPad(home)
    writeInvoiceDecisionsPage(folder)

    expect(padSummary(folder.path, exportJobPadName).waiting).toBe(2)
  })

  it('leaves out a decision that Nick has already decided', () => {
    const home = temporaryHome()
    const folder = exportJobScratchPad(home)
    writeInvoiceDecisionsPage(folder)
    nickAnswersRetryQuestion(folder)

    expect(padSummary(folder.path, exportJobPadName).waiting).toBe(1)
  })

  it('leaves out a decision that the agent has to change first', () => {
    const home = temporaryHome()
    const folder = exportJobScratchPad(home)
    writeInvoiceDecisionsPage(folder)
    runSqlOnPadDb(
      folder,
      `INSERT INTO decision_reviews (id, round, page, line, question, reason, outcome, time)
        VALUES ('d-1', 1, 'pages/invoice-decisions.md', 5, 'Will the export job retry 8 times?',
        'Say why the limit is 8.', NULL, '2026-03-14T09:30:00.000Z')`,
    )

    expect(padSummary(folder.path, exportJobPadName).waiting).toBe(1)
  })

  it('leaves out a decision block that has no id', () => {
    const home = temporaryHome()
    const folder = exportJobScratchPad(home)
    writeFileInPad(
      folder,
      'pages/1-decisions.md',
      [
        '# Decisions',
        '',
        ':::decision',
        'proposal: Raise it.',
        'alternative: Keep it.',
        'pick: proposal',
        ':::',
        '',
      ].join('\n'),
    )

    expect(padSummary(folder.path, exportJobPadName).waiting).toBe(0)
  })

  it('counts open ready questionnaires and ignores answered ones', () => {
    const home = temporaryHome()
    const folder = exportJobScratchPad(home)
    writeFileInPad(
      folder,
      'pages/1-requirements.md',
      [
        ':::questionnaire-page q-1',
        ':::',
        '# Requirements',
        'Intro.',
        '## 1. Format {required}',
        'type: text',
      ].join('\n'),
    )
    folder.change((pad) => {
      pad.appendEvent({ time: later, kind: 'questionnaire-ready', by: 'agent', item: 'q-1' })
    })
    expect(padSummary(folder.path, exportJobPadName).waiting).toBe(1)

    folder.change((pad) => {
      pad.writeQuestionnaireAnswer({
        id: 'q-1',
        page: 'pages/1-requirements.md',
        title: 'Requirements',
        answers: [{ number: 1, question: 'Format', answer: 'CSV' }],
        outcome: undefined,
        time: later,
      })
    })
    expect(padSummary(folder.path, exportJobPadName).waiting).toBe(0)
  })

  it('counts nothing when nothing in the scratch pad waits for Nick', () => {
    const home = temporaryHome()
    const folder = exportJobScratchPad(home)

    expect(padSummary(folder.path, exportJobPadName).waiting).toBe(0)
  })
})
