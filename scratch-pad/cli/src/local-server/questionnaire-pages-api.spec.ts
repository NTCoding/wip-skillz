import { afterEach, describe, expect, it } from 'vitest'
import { chooseScratchPad } from '../scratch-pads-home/scratch-pads-home'
import { nickSendsOutbox } from '../nick-actions/nick-actions'
import { finishedQuestionnaireMarkdown } from '../questionnaire-pages/questionnaire-page-fixtures'
import {
  exportJobPadName,
  exportJobScratchPad,
  freezeClockAt,
  removeTemporaryHomes,
  temporaryHome,
  writeFileInPad,
} from '../scratch-pad-folder/scratch-pad-folder-fixtures'
import { respondToApiRequest, type ApiResponse } from './scratch-pad-api'

const time = '2026-12-07T17:00:00.000Z'
const padApi = `/api/scratch-pads/${exportJobPadName}`
freezeClockAt(time)

afterEach(() => {
  removeTemporaryHomes()
})

function homeWithQuestionnairePage(ready = true): string {
  const home = temporaryHome()
  const folder = exportJobScratchPad(home)
  writeFileInPad(folder, 'pages/1-requirements.md', finishedQuestionnaireMarkdown('q-1'))
  if (ready) {
    folder.change((pad) =>
      pad.appendEvent({ time, kind: 'questionnaire-ready', by: 'agent', item: 'q-1' }),
    )
  }
  return home
}

function get(home: string, path: string): ApiResponse {
  return respondToApiRequest({ home, method: 'GET', path, body: '' })
}

function post(home: string, path: string, body: unknown): ApiResponse {
  return respondToApiRequest({ home, method: 'POST', path, body: JSON.stringify(body) })
}

function jsonBody(response: ApiResponse): unknown {
  return response.kind === 'json' ? response.body : response.kind
}

describe('the API for a questionnaire page', () => {
  it('hides questions in draft state and exposes them once ready', () => {
    const draftHome = homeWithQuestionnairePage(false)
    const draftPage = jsonBody(get(draftHome, `${padApi}/pages/requirements.md`))

    expect(draftPage).toMatchObject({
      questionnaire: {
        id: 'q-1',
        state: 'draft',
        questions: [],
        intro: '',
      },
    })
    expect(JSON.stringify(jsonBody(get(draftHome, `${padApi}/nick-inbox`)))).not.toContain('q-1')

    const readyHome = homeWithQuestionnairePage(true)
    const readyPage = jsonBody(get(readyHome, `${padApi}/pages/requirements.md`))
    expect(readyPage).toMatchObject({
      questionnaire: {
        id: 'q-1',
        state: 'open',
        title: 'Export requirements',
      },
    })
    expect(jsonBody(get(readyHome, `${padApi}/nick-inbox`))).toMatchObject({
      questionnaires: [{ id: 'q-1', title: 'Export requirements', questionCount: 4 }],
    })
  })

  it('submits answers directly and rejects submitting to a draft or answered questionnaire', () => {
    const draftHome = homeWithQuestionnairePage(false)
    expect(() =>
      post(draftHome, `${padApi}/questionnaires/q-1`, {
        page: 'requirements',
        answers: [],
      }),
    ).toThrow("There isn't any questionnaire q-1 on pages/requirements.md.")

    const home = homeWithQuestionnairePage(true)
    const result = jsonBody(
      post(home, `${padApi}/questionnaires/q-1`, {
        page: 'requirements',
        answers: [
          { number: 1, question: 'Q1', answer: 'Retry once after 10 minutes' },
          { number: 2, question: 'Q2', answer: ['CSV', 'JSON lines'] },
          { number: 3, question: 'Q3', answer: '02:00 UTC' },
        ],
      }),
    )

    expect(result).toMatchObject({
      questionnaire: {
        id: 'q-1',
        answers: [
          { number: 1, answer: 'Retry once after 10 minutes' },
          { number: 2, answer: ['CSV', 'JSON lines'] },
          { number: 3, answer: '02:00 UTC' },
        ],
      },
    })
    expect(() =>
      post(home, `${padApi}/questionnaires/q-1`, {
        page: 'requirements',
        answers: [
          { number: 1, question: 'Q1', answer: 'Retry once after 10 minutes' },
          { number: 2, question: 'Q2', answer: ['CSV'] },
          { number: 3, question: 'Q3', answer: '02:00 UTC' },
        ],
      }),
    ).toThrow('Questionnaire q-1 has already been answered.')
  })

  it('queues questionnaire answers in the outbox, replaces older queued answers, and sends them', () => {
    const home = homeWithQuestionnairePage(true)
    post(home, `${padApi}/outbox/questionnaires/q-1`, {
      page: 'requirements',
      answers: [
        { number: 1, question: 'Q1', answer: 'Retry once after 10 minutes' },
        { number: 2, question: 'Q2', answer: ['CSV'] },
        { number: 3, question: 'Q3', answer: '01:00 UTC' },
      ],
    })
    const replaced = jsonBody(
      post(home, `${padApi}/outbox/questionnaires/q-1`, {
        page: 'requirements',
        answers: [
          { number: 1, question: 'Q1', answer: 'Retry with exponential backoff' },
          { number: 2, question: 'Q2', answer: ['CSV'] },
          { number: 3, question: 'Q3', answer: '02:00 UTC' },
        ],
      }),
    )

    expect(replaced).toMatchObject({
      items: [
        {
          kind: 'questionnaire',
          questionnaire: 'q-1',
          answers: [
            { number: 1, answer: 'Retry with exponential backoff' },
            { number: 2, answer: ['CSV'] },
            { number: 3, answer: '02:00 UTC' },
          ],
        },
      ],
    })

    const folder = chooseScratchPad(home, exportJobPadName)
    nickSendsOutbox(folder)
    expect(folder.read((pad) => pad.readQuestionnaireAnswer('q-1')).answers[0]?.answer).toBe(
      'Retry with exponential backoff',
    )
    expect(() =>
      post(home, `${padApi}/outbox/questionnaires/q-1`, {
        page: 'requirements',
        answers: [
          { number: 1, question: 'Q1', answer: 'Retry with exponential backoff' },
          { number: 2, question: 'Q2', answer: ['CSV'] },
          { number: 3, question: 'Q3', answer: '02:00 UTC' },
        ],
      }),
    ).toThrow('Questionnaire q-1 has already been answered.')
  })

  it('rejects malformed questionnaire answer payloads', () => {
    const home = homeWithQuestionnairePage(true)
    expect(() =>
      post(home, `${padApi}/questionnaires/q-1`, {
        page: 'requirements',
        answers: [{ number: '1', question: 'Q1', answer: 'x' }],
      }),
    ).toThrow(
      'each item of "answers" must have a whole number "number", text "question" and text or list "answer"',
    )
    expect(() =>
      post(home, `${padApi}/questionnaires/q-1`, {
        page: 'requirements',
        answers: [{ number: 1, question: 'Q1', answer: [42] }],
      }),
    ).toThrow(
      'each item of "answers" must have a whole number "number", text "question" and text or list "answer"',
    )
  })
})
