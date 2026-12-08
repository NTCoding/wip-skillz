import { rmSync } from 'node:fs'
import { afterEach, describe, expect, it } from 'vitest'
import { mainAgentTypes } from '../agent-inbox/agent-inbox'
import { exportJobAddress, servedLinks } from '../item-links/item-links-fixtures'
import { nickAnswersQuestionnaire } from '../nick-actions/questionnaire-nick-actions'
import { nickInboxItems, pageSummaries, searchPages, viewPage } from '../nick-views/nick-views'
import { pageCheckProblems } from '../page-check/page-check'
import { questionnairePageTemplate } from '../questionnaire-pages/questionnaire-page'
import { finishedQuestionnaireMarkdown } from '../questionnaire-pages/questionnaire-page-fixtures'
import { readyQuestionnairePages } from '../questionnaire-pages/ready-questionnaire-pages'
import { padSummary } from '../scratch-pads-home/pad-summary'
import {
  exportJobPadName,
  exportJobScratchPad,
  freezeClockAt,
  removeTemporaryHomes,
  temporaryHome,
  writeFileInPad,
} from '../scratch-pad-folder/scratch-pad-folder-fixtures'
import { checkPages } from './check-commands'
import { createPage, makePageReady } from './decision-page-commands'
import { readAgentInbox, scratchPadStatus } from './inbox-commands'
import {
  brokenQuestionnairePageLines,
  QuestionnairePageProblemsError,
  QuestionnairePageReadyError,
  UnknownQuestionnairePageError,
} from './questionnaire-page-commands'
import {
  finishItem,
  QuestionnaireReplyError,
  reopenItem,
  ReopenNotDecisionError,
  replyToThread,
  showItem,
} from './thread-commands'

const time = '2026-12-07T17:00:00.000Z'
freezeClockAt(time)

afterEach(() => {
  removeTemporaryHomes()
})

const usage = 'page <parent> <file-name> [--type=decision|questionnaire]'

function createdDraftPad() {
  const folder = exportJobScratchPad(temporaryHome())
  writeFileInPad(folder, 'pages/1-how-the-job-runs.md', '# How the job runs\n')
  const created = createPage(
    folder,
    { words: ['how-the-job-runs', 'export-requirements.md'], type: 'questionnaire', usage },
    servedLinks,
  )
  return { folder, created }
}

function readyRequirementsPad() {
  const { folder } = createdDraftPad()
  writeFileInPad(folder, 'pages/1.1-export-requirements.md', finishedQuestionnaireMarkdown('q-1'))
  writeFileInPad(
    folder,
    'pages/1-how-the-job-runs.md',
    '# How the job runs\n\nFill in [Export requirements](export-requirements.md).\n',
  )
  return folder
}

describe('questionnaire page commands', () => {
  it('creates a draft questionnaire page with the next free q-id', () => {
    const { folder, created } = createdDraftPad()

    expect(created).toBe(
      [
        `created ${folder.path}/pages/1.1-export-requirements.md (questionnaire q-1, a draft sub page of pages/1-how-the-job-runs.md)`,
        'Write the content of the page. Run ready q-1 to make the page ready for Nick.',
        `link: ${exportJobAddress}export-requirements.md#q-1`,
      ].join('\n'),
    )
    expect(folder.readPageLines('pages/export-requirements.md').join('\n')).toBe(
      questionnairePageTemplate('q-1'),
    )
  })

  it('hides draft questionnaires from Nick, inbox, summaries, search, and rejects ready', () => {
    const { folder } = createdDraftPad()

    expect(viewPage(folder, 'export-requirements')).toMatchObject({
      questionnaire: {
        id: 'q-1',
        state: 'draft',
        title: '<title>',
        intro: '',
        questions: [],
        answer: undefined,
      },
    })
    expect(nickInboxItems(folder).questionnaires).toStrictEqual([])
    expect(padSummary(folder.path, exportJobPadName).waiting).toBe(0)
    expect(
      pageSummaries(folder).find((p) => p.page === 'pages/export-requirements.md'),
    ).toMatchObject({ description: undefined, headings: [] })
  })

  it('rejects ready on draft, already-ready, and unknown questionnaires', () => {
    const { folder } = createdDraftPad()
    expect(() => makePageReady(folder, 'q-1', servedLinks)).toThrow(QuestionnairePageProblemsError)

    writeFileInPad(folder, 'pages/1.1-export-requirements.md', finishedQuestionnaireMarkdown('q-1'))
    expect(makePageReady(folder, 'q-1', servedLinks)).toBe(
      `q-1 is ready. Nick can answer the questionnaire.\nlink: ${exportJobAddress}export-requirements.md#q-1`,
    )
    expect(() => makePageReady(folder, 'q-1', servedLinks)).toThrow(QuestionnairePageReadyError)
    expect(() => makePageReady(folder, 'q-9', servedLinks)).toThrow(UnknownQuestionnairePageError)
  })

  it('exposes ready questionnaires in check, search, inbox, and status', () => {
    const folder = readyRequirementsPad()
    expect(searchPages(folder, 'exponential')).toStrictEqual([])

    makePageReady(folder, 'q-1', servedLinks)

    expect(checkPages(folder, [], undefined).problemCount).toBe(0)
    expect(searchPages(folder, 'exponential')).toHaveLength(1)
    expect(nickInboxItems(folder).questionnaires).toMatchObject([
      {
        page: 'pages/export-requirements.md',
        id: 'q-1',
        title: 'Export requirements',
        questionCount: 4,
      },
    ])
  })

  it('counts waiting ready questionnaires in pad summary, page summaries, and status', () => {
    const folder = readyRequirementsPad()
    makePageReady(folder, 'q-1', servedLinks)

    expect(padSummary(folder.path, exportJobPadName).waiting).toBe(1)
    expect(
      pageSummaries(folder).find((p) => p.page === 'pages/export-requirements.md'),
    ).toMatchObject({ waitingForNick: { decisions: 1, replies: 0 } })
    expect(scratchPadStatus(folder, servedLinks)).toContain('waiting for Nick: 1 questionnaire')
  })

  it('uses fallback title when a draft or ready questionnaire lacks an H1 title and renders duplicate markers cleanly', () => {
    const folder = exportJobScratchPad(temporaryHome())
    writeFileInPad(
      folder,
      'pages/1-untitled.md',
      [
        ':::questionnaire-page q-1',
        ':::',
        ':::questionnaire-page q-1',
        ':::',
        '## 1. Pick',
        'type: text',
      ].join('\n'),
    )
    expect(viewPage(folder, 'untitled').questionnaire?.title).toBe('Questionnaire q-1')

    folder.change((pad) =>
      pad.appendEvent({ time, kind: 'questionnaire-ready', by: 'agent', item: 'q-1' }),
    )
    const viewed = viewPage(folder, 'untitled')
    expect(viewed.questionnaire?.title).toBe('Questionnaire q-1')
    expect(checkPages(folder, [], undefined).text).toContain(
      'the page has more than one :::questionnaire-page marker',
    )
  })

  it('surfaces submitted questionnaire answers in agent inbox, show, and done', () => {
    const folder = readyRequirementsPad()
    makePageReady(folder, 'q-1', servedLinks)
    const viewed = viewPage(folder, 'export-requirements')
    nickAnswersQuestionnaire(
      folder,
      {
        id: 'q-1',
        page: 'export-requirements',
        title: 'Export requirements',
        answers: [
          { number: 1, question: 'Ignored', answer: 'Retry with exponential backoff' },
          { number: 2, question: 'Ignored', answer: ['CSV'] },
          { number: 3, question: 'Ignored', answer: '02:00 UTC' },
        ],
      },
      viewed.questionnaire?.questions ?? [],
    )

    expect(scratchPadStatus(folder, servedLinks)).toContain(
      'waiting for the agent: 1 questionnaire',
    )
    expect(readAgentInbox(folder, { types: mainAgentTypes, includeSeen: false }, servedLinks)).toBe(
      [
        `1 new item in ${exportJobPadName}`,
        '',
        '[q-1] questionnaire · pages/1.1-export-requirements.md · "Export requirements"',
        `  link: ${exportJobAddress}export-requirements.md#q-1`,
        '  1. How should failed shop exports be retried?: Retry with exponential backoff',
        '  2. Which output formats do shops need?: CSV',
        '  3. What time should the job run (UTC)?: 02:00 UTC',
      ].join('\n'),
    )
    expect(showItem(folder, 'q-1', servedLinks)).toContain('waits for the agent')
    expect(finishItem(folder, 'q-1', 'Used answers in job design.', servedLinks)).toBe(
      `q-1 is done\nlink: ${exportJobAddress}export-requirements.md#q-1`,
    )
  })

  it('rejects reply and reopen on questionnaires and records done outcome', () => {
    const folder = readyRequirementsPad()
    makePageReady(folder, 'q-1', servedLinks)
    const viewed = viewPage(folder, 'export-requirements')
    nickAnswersQuestionnaire(
      folder,
      {
        id: 'q-1',
        page: 'export-requirements',
        title: 'Export requirements',
        answers: [
          { number: 1, question: 'Ignored', answer: 'Retry with exponential backoff' },
          { number: 2, question: 'Ignored', answer: ['CSV'] },
          { number: 3, question: 'Ignored', answer: '02:00 UTC' },
        ],
      },
      viewed.questionnaire?.questions ?? [],
    )

    expect(() => replyToThread(folder, 'q-1', 'Thanks', servedLinks)).toThrow(
      QuestionnaireReplyError,
    )
    expect(() => reopenItem(folder, 'q-1', 'Changed', servedLinks)).toThrow(ReopenNotDecisionError)
    finishItem(folder, 'q-1', 'Used answers in job design.', servedLinks)
    expect(showItem(folder, 'q-1', servedLinks)).toContain('outcome: Used answers in job design.')

    writeFileInPad(folder, 'pages/1.2-follow-up.md', finishedQuestionnaireMarkdown('q-2'))
    makePageReady(folder, 'q-2', servedLinks)
    expect(nickInboxItems(folder).questionnaires).toMatchObject([{ id: 'q-2' }])
  })

  it('reports broken ready questionnaires, duplicate questionnaire ids, and missing parent links', () => {
    const folder = exportJobScratchPad(temporaryHome())
    writeFileInPad(folder, 'pages/1-how-the-job-runs.md', '# How the job runs\n')
    writeFileInPad(folder, 'pages/1.1-first.md', finishedQuestionnaireMarkdown('q-1'))
    writeFileInPad(folder, 'pages/1.2-second.md', finishedQuestionnaireMarkdown('q-1'))

    expect(brokenQuestionnairePageLines(folder)).toStrictEqual([])
    makePageReady(folder, 'q-1', servedLinks)
    writeFileInPad(folder, 'pages/1.1-first.md', questionnairePageTemplate('q-1'))

    expect(brokenQuestionnairePageLines(folder)[1]).toContain(
      'pages/1.1-first.md is a broken questionnaire page.',
    )
    const check = checkPages(folder, [], undefined)
    expect(check.text).toContain("the questionnaire page isn't linked from its parent page")
    expect(check.text).toContain('questionnaire q-1 is used twice')
  })

  it('keeps deleted ready questionnaire ids reserved', () => {
    const folder = exportJobScratchPad(temporaryHome())
    writeFileInPad(folder, 'pages/1-how-the-job-runs.md', '# How the job runs\n')
    writeFileInPad(folder, 'pages/1.1-first.md', finishedQuestionnaireMarkdown('q-1'))
    makePageReady(folder, 'q-1', servedLinks)

    rmSync(`${folder.path}/pages/1.1-first.md`)
    createPage(
      folder,
      { words: ['how-the-job-runs', 'third.md'], type: 'questionnaire', usage },
      servedLinks,
    )
    expect(readyQuestionnairePages(folder).has('q-2')).toBe(false)
    expect(folder.readPageLines('pages/third.md')[0]).toBe(':::questionnaire-page q-2')
  })

  it('skips written, answered, and event-recorded q-ids when picking the next id', () => {
    const folder = readyRequirementsPad()
    folder.change((pad) => {
      pad.appendEvent({ time, kind: 'goal-set', by: 'nick', item: undefined })
      pad.writeQuestionnaireAnswer({
        id: 'q-2',
        page: 'pages/other.md',
        title: 'Other',
        answers: [{ number: 1, question: 'Q', answer: 'Yes' }],
        outcome: undefined,
        time,
      })
    })
    createPage(
      folder,
      { words: ['how-the-job-runs', 'next.md'], type: 'questionnaire', usage },
      servedLinks,
    )
    expect(folder.readPageLines('pages/next.md')[0]).toBe(':::questionnaire-page q-3')
  })

  it('reports broken answered questionnaires appropriately and checks pageCheckProblems', () => {
    const folder = exportJobScratchPad(temporaryHome())
    writeFileInPad(folder, 'pages/1-parent.md', '# Parent\n\n[Q](q.md)\n')
    writeFileInPad(folder, 'pages/1.1-q.md', finishedQuestionnaireMarkdown('q-1'))
    makePageReady(folder, 'q-1', servedLinks)
    const viewed = viewPage(folder, 'q')
    nickAnswersQuestionnaire(
      folder,
      {
        id: 'q-1',
        page: 'q',
        title: 'Export requirements',
        answers: [
          { number: 1, question: 'Q1', answer: 'Retry with exponential backoff' },
          { number: 2, question: 'Q2', answer: ['CSV'] },
          { number: 3, question: 'Q3', answer: '02:00' },
        ],
      },
      viewed.questionnaire?.questions ?? [],
    )
    writeFileInPad(folder, 'pages/1.1-q.md', questionnairePageTemplate('q-1'))
    expect(brokenQuestionnairePageLines(folder)[1]).toContain(
      "Nick has answered q-1 and his answers are kept, but the page doesn't match the template.",
    )
    expect(pageCheckProblems([], [], [], [], [], () => [])).toStrictEqual([])
  })
})
