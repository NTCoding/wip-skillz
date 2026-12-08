import { describe, expect, it } from 'vitest'
import { type ItemLinks } from '../item-links/item-links'
import { type QuestionnaireAnswer } from './questionnaire-answer'
import { questionnaireInboxLines, questionnaireShowLines } from './questionnaire-text'

const links: ItemLinks = { pad: 'invoice-export', origin: 'http://127.0.0.1:4747' }

const answer: QuestionnaireAnswer = {
  id: 'q-1',
  page: 'pages/requirements.md',
  title: 'Export requirements',
  answers: [
    { number: 1, question: 'Retry policy', answer: 'Exponential backoff' },
    { number: 2, question: 'Formats', answer: ['CSV', 'JSON'] },
  ],
  outcome: undefined,
  time: '2026-12-07T17:00:00.000Z',
}

describe('questionnaireInboxLines and questionnaireShowLines', () => {
  it('formats inbox lines with link and answers', () => {
    expect(questionnaireInboxLines(answer, 'pages/1.2-requirements.md', links)).toStrictEqual([
      '[q-1] questionnaire · pages/1.2-requirements.md · "Export requirements"',
      '  link: http://127.0.0.1:4747/invoice-export/requirements.md#q-1',
      '  1. Retry policy: Exponential backoff',
      '  2. Formats: CSV, JSON',
    ])
  })

  it('formats show lines for waiting and done questionnaires', () => {
    expect(questionnaireShowLines(answer, 'pages/1.2-requirements.md', links)).toStrictEqual([
      '[q-1] questionnaire · pages/1.2-requirements.md · "Export requirements" · waits for the agent',
      '  link: http://127.0.0.1:4747/invoice-export/requirements.md#q-1',
      '  1. Retry policy: Exponential backoff',
      '  2. Formats: CSV, JSON',
    ])

    expect(
      questionnaireShowLines(
        { ...answer, outcome: 'Updated the design.' },
        'pages/1.2-requirements.md',
        links,
      ),
    ).toStrictEqual([
      '[q-1] questionnaire · pages/1.2-requirements.md · "Export requirements" · done',
      '  link: http://127.0.0.1:4747/invoice-export/requirements.md#q-1',
      '  1. Retry policy: Exponential backoff',
      '  2. Formats: CSV, JSON',
      '  outcome: Updated the design.',
    ])
  })
})
