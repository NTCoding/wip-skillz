import { describe, expect, it } from 'vitest'
import { InvalidQuestionnaireIdError } from '../items/item-id'
import { EmptyOutcomeError } from '../threads/thread'
import {
  answerQuestionnaire,
  followQuestionnaire,
  QuestionnaireAlreadyAnsweredError,
  RequiredQuestionMissingError,
  UnknownQuestionError,
} from './questionnaire-answer'
import { type QuestionnaireQuestion } from './questionnaire-page'

const questions: readonly QuestionnaireQuestion[] = [
  {
    number: 1,
    title: 'Retry policy',
    required: true,
    type: 'radio',
    hint: undefined,
    placeholder: undefined,
    options: ['Backoff', 'Once'],
    otherLabel: 'Other',
  },
  {
    number: 2,
    title: 'Formats',
    required: true,
    type: 'checkbox',
    hint: undefined,
    placeholder: undefined,
    options: ['CSV', 'JSON'],
    otherLabel: undefined,
  },
  {
    number: 3,
    title: 'Notes',
    required: false,
    type: 'textarea',
    hint: undefined,
    placeholder: undefined,
    options: [],
    otherLabel: undefined,
  },
]

describe('answerQuestionnaire', () => {
  it('normalizes answers in question order and drops empty optional answers', () => {
    const answer = answerQuestionnaire(
      {
        id: 'q-1',
        page: 'pages/requirements.md',
        title: 'Export requirements',
        answers: [
          { number: 3, question: 'Ignored', answer: '   ' },
          { number: 2, question: 'Ignored', answer: [' CSV ', '', 'JSON'] },
          { number: 1, question: 'Ignored', answer: ' Backoff ' },
        ],
      },
      questions,
      '2026-12-07T17:00:00.000Z',
    )

    expect(answer).toStrictEqual({
      id: 'q-1',
      page: 'pages/requirements.md',
      title: 'Export requirements',
      answers: [
        { number: 1, question: 'Retry policy', answer: 'Backoff' },
        { number: 2, question: 'Formats', answer: ['CSV', 'JSON'] },
      ],
      outcome: undefined,
      time: '2026-12-07T17:00:00.000Z',
    })
  })

  it('rejects invalid id, unknown question number and missing required questions', () => {
    expect(() =>
      answerQuestionnaire(
        { id: 'd-1', page: 'pages/requirements.md', title: 'T', answers: [] },
        questions,
        '2026-12-07T17:00:00.000Z',
      ),
    ).toThrow(InvalidQuestionnaireIdError)

    expect(() =>
      answerQuestionnaire(
        {
          id: 'q-1',
          page: 'pages/requirements.md',
          title: 'T',
          answers: [{ number: 9, question: '?', answer: 'x' }],
        },
        questions,
        '2026-12-07T17:00:00.000Z',
      ),
    ).toThrow(UnknownQuestionError)

    expect(() =>
      answerQuestionnaire(
        {
          id: 'q-1',
          page: 'pages/requirements.md',
          title: 'T',
          answers: [
            { number: 1, question: 'Retry policy', answer: 'Backoff' },
            { number: 2, question: 'Formats', answer: [] },
          ],
        },
        questions,
        '2026-12-07T17:00:00.000Z',
      ),
    ).toThrow(RequiredQuestionMissingError)

    expect(() => {
      throw new QuestionnaireAlreadyAnsweredError('q-1')
    }).toThrow('Questionnaire q-1 has already been answered.')
  })
})

describe('followQuestionnaire', () => {
  it('stores trimmed outcome and rejects empty outcome', () => {
    const answered = answerQuestionnaire(
      {
        id: 'q-1',
        page: 'pages/requirements.md',
        title: 'Export requirements',
        answers: [
          { number: 1, question: 'Retry policy', answer: 'Backoff' },
          { number: 2, question: 'Formats', answer: ['CSV'] },
        ],
      },
      questions,
      '2026-12-07T17:00:00.000Z',
    )

    expect(() => followQuestionnaire(answered, '  ')).toThrow(EmptyOutcomeError)
    expect(followQuestionnaire(answered, ' Applied answers to design. ').outcome).toBe(
      'Applied answers to design.',
    )
  })
})
