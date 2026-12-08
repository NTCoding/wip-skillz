import { describe, expect, it } from 'vitest'
import { exportPad, exportPadAddresses, pageSummaries } from './browser-page-fixtures'
import { nickInboxEntries } from './nick-inbox-entries'
import { scratchPadConnection } from './scratch-pad-connection'
import { jsonResponse, networkReturning, networkWith } from './scratch-pad-connection-fixtures'

const api = `/api/scratch-pads/${exportPad}`
const noReadMarks = { pages: [] }

describe('nickInboxEntries for questionnaires', () => {
  it('lists open questionnaires with singular and plural question counts', () => {
    const entries = nickInboxEntries(
      exportPadAddresses,
      {
        threads: [],
        decisions: [],
        questionnaires: [
          {
            page: 'pages/index.md',
            id: 'q-1',
            title: 'One question',
            questionCount: 1,
            time: '2026-11-20T21:10:00.000Z',
          },
          {
            page: 'pages/index.md',
            id: 'q-2',
            title: 'Many questions',
            questionCount: 3,
            time: '2026-11-20T21:15:00.000Z',
          },
        ],
      },
      pageSummaries,
      noReadMarks,
      undefined,
    )
    expect(entries.map((entry) => [entry.key, entry.quote])).toStrictEqual([
      ['q-2', 'Many questions (3 questions)'],
      ['q-1', 'One question (1 question)'],
    ])
  })
})

describe('scratchPadConnection for questionnaires', () => {
  it('parses viewed questionnaire pages with and without an answer', async () => {
    const page = {
      page: 'pages/requirements.md',
      title: 'Requirements',
      html: '<div class="questionnaire-page" data-questionnaire="q-1"></div>',
      headings: [],
      links: [],
      decisions: [],
      questionnaire: {
        id: 'q-1',
        state: 'answered',
        title: 'Requirements',
        intro: 'Intro.',
        questions: [],
        answer: {
          id: 'q-1',
          page: 'pages/requirements.md',
          title: 'Requirements',
          answers: [{ number: 1, question: 'Time', answer: '02:00' }],
          outcome: null,
          time: '2026-12-07T17:00:00.000Z',
        },
      },
    }
    const network = networkReturning(jsonResponse(page))
    const viewed = await scratchPadConnection(exportPad, network).page('requirements.md')
    expect(viewed.questionnaire?.answer?.outcome).toBeUndefined()

    const unansweredPage = {
      ...page,
      questionnaire: { ...page.questionnaire, state: 'open', answer: null },
    }
    const openNetwork = networkReturning(jsonResponse(unansweredPage))
    const openViewed = await scratchPadConnection(exportPad, openNetwork).page('requirements.md')
    expect(openViewed.questionnaire?.answer).toBeUndefined()
  })

  it('posts questionnaire answers and queued questionnaire answers', async () => {
    const answerResponse = {
      questionnaire: {
        id: 'q-1',
        page: 'pages/requirements.md',
        title: 'Requirements',
        answers: [{ number: 1, question: 'Time', answer: '02:00' }],
        outcome: null,
        time: '2026-12-07T17:00:00.000Z',
      },
    }
    const answerNetwork = networkWith(answerResponse)
    await scratchPadConnection(exportPad, answerNetwork).answerQuestionnaire(
      'q-1',
      'pages/requirements.md',
      [{ number: 1, question: 'Time', answer: '02:00' }],
    )
    expect(answerNetwork.sent[0]).toMatchObject({
      url: `${api}/questionnaires/q-1`,
      method: 'POST',
    })

    const outboxNetwork = networkWith({ items: [] })
    await scratchPadConnection(exportPad, outboxNetwork).queueQuestionnaire(
      'q-1',
      'pages/requirements.md',
      [{ number: 1, question: 'Time', answer: '02:00' }],
    )
    expect(outboxNetwork.sent[0]).toMatchObject({
      url: `${api}/outbox/questionnaires/q-1`,
      method: 'POST',
    })
  })
})
