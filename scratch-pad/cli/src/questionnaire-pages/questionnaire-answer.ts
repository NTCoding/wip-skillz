import { InvalidQuestionnaireIdError, isQuestionnaireId } from '../items/item-id'
import { ScratchPadError } from '../scratch-pad-error'
import { EmptyOutcomeError } from '../threads/thread'
import { type QuestionnaireQuestion } from './questionnaire-page'

export interface QuestionResponse {
  readonly number: number
  readonly question: string
  readonly answer: string | readonly string[]
}

export interface QuestionnaireAnswer {
  readonly id: string
  readonly page: string
  readonly title: string
  readonly answers: readonly QuestionResponse[]
  readonly outcome: string | undefined
  readonly time: string
}

export type NewQuestionnaireAnswer = Omit<QuestionnaireAnswer, 'outcome' | 'time'>

export class QuestionnaireAlreadyAnsweredError extends ScratchPadError {
  constructor(id: string) {
    super(`Questionnaire ${id} has already been answered.`)
  }
}

export class RequiredQuestionMissingError extends ScratchPadError {
  constructor(question: QuestionnaireQuestion) {
    super(`Question ${question.number} ("${question.title}") is required.`)
  }
}

export class UnknownQuestionError extends ScratchPadError {
  constructor(number: number, id: string) {
    super(`Question ${number} doesn't exist in questionnaire ${id}.`)
  }
}

function normalizedResponse(
  question: QuestionnaireQuestion,
  raw: QuestionResponse | undefined,
): QuestionResponse | undefined {
  if (raw === undefined) {
    return undefined
  }
  if (typeof raw.answer !== 'string') {
    const items = raw.answer.map((item) => item.trim()).filter((item) => item !== '')
    return items.length === 0
      ? undefined
      : { number: question.number, question: question.title, answer: items }
  }
  const text = raw.answer.trim()
  return text === ''
    ? undefined
    : { number: question.number, question: question.title, answer: text }
}

export function answerQuestionnaire(
  input: NewQuestionnaireAnswer,
  questions: readonly QuestionnaireQuestion[],
  time: string,
): QuestionnaireAnswer {
  if (!isQuestionnaireId(input.id)) {
    throw new InvalidQuestionnaireIdError(input.id)
  }
  const knownNumbers = new Set(questions.map((question) => question.number))
  const unknown = input.answers.find((response) => !knownNumbers.has(response.number))
  if (unknown !== undefined) {
    throw new UnknownQuestionError(unknown.number, input.id)
  }
  const answers = questions.flatMap((question) => {
    const raw = input.answers.find((response) => response.number === question.number)
    const normalized = normalizedResponse(question, raw)
    if (normalized === undefined) {
      if (question.required) {
        throw new RequiredQuestionMissingError(question)
      }
      return []
    }
    return [normalized]
  })
  return {
    id: input.id,
    page: input.page,
    title: input.title,
    answers,
    outcome: undefined,
    time,
  }
}

export function followQuestionnaire(
  questionnaire: QuestionnaireAnswer,
  outcome: string,
): QuestionnaireAnswer {
  const line = outcome.trim()
  if (line === '') {
    throw new EmptyOutcomeError()
  }
  return { ...questionnaire, outcome: line }
}
