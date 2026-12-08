import { type Answer, type DecisionAnswer } from '../decisions/decision-answer'
import { type DecisionReview } from '../decisions/decision-review'
import {
  nickAnswersDecision,
  nickQueuesDecision,
  nickRequestsChanges,
} from '../nick-actions/nick-actions'
import {
  nickAnswersQuestionnaire,
  nickQueuesQuestionnaire,
} from '../nick-actions/questionnaire-nick-actions'
import { viewPage } from '../nick-views/nick-views'
import { type DecisionBlock } from '../rendered-page/decision-block'
import { ScratchPadError } from '../scratch-pad-error'
import { type ScratchPadFolder } from '../scratch-pad-folder/scratch-pad-folder'
import { type AnswerRequest, type QuestionnaireRequest, type ReviewRequest } from './request-body'

export class UnknownDecisionBlockError extends ScratchPadError {
  constructor(id: string, page: string) {
    super(`There isn't any decision ${id} on ${page}.`)
  }
}

export class UnknownChoiceError extends ScratchPadError {
  constructor(id: string, choice: string, page: string, valid: readonly string[]) {
    super(
      `Decision ${id} on ${page} doesn't have the choice ${choice}. The choices are ${valid.join(', ')}.`,
    )
  }
}

export class DecisionWithoutQuestionError extends ScratchPadError {
  constructor(id: string, page: string) {
    super(
      `Decision ${id} on ${page} doesn't have a heading above it, so it can't be answered. The agent has to add a heading with the question.`,
    )
  }
}

class UnknownQuestionnaireBlockError extends ScratchPadError {
  constructor(id: string, page: string) {
    super(`There isn't any questionnaire ${id} on ${page}.`)
  }
}

interface DecisionBlockOnPage {
  readonly block: DecisionBlock
  readonly question: string
  readonly page: string
}

function decisionBlockOn(folder: ScratchPadFolder, id: string, file: string): DecisionBlockOnPage {
  const page = viewPage(folder, file)
  const block = page.decisions.find((decision) => decision.id === id)
  if (block === undefined) {
    throw new UnknownDecisionBlockError(id, page.page)
  }
  if (block.question === undefined) {
    throw new DecisionWithoutQuestionError(id, page.page)
  }
  return { block, question: block.question, page: page.page }
}

// The text of the option that Nick chose. A decision page has options that are numbered, whereas
// an inline block has a proposal and an alternative.
function chosenOptionOf(block: DecisionBlock, answer: Answer): string | undefined {
  if (!('choice' in answer)) {
    return undefined
  }
  if (block.options === undefined) {
    return answer.choice === 'proposal' ? block.proposal : block.alternative
  }
  return block.options.find((option) => option.choice === answer.choice)?.label
}

function assertChoiceOnDecision(block: DecisionBlock, answer: Answer, page: string): void {
  if (!('choice' in answer)) {
    return
  }
  const valid =
    block.options === undefined
      ? ['proposal', 'alternative']
      : block.options.map((option) => option.choice)
  if (!valid.includes(answer.choice)) {
    throw new UnknownChoiceError(block.id, answer.choice, page, valid)
  }
}

export function nickAnswersDecisionBlock(
  folder: ScratchPadFolder,
  id: string,
  request: AnswerRequest,
): DecisionAnswer {
  const { block, question, page } = decisionBlockOn(folder, id, request.page)
  assertChoiceOnDecision(block, request.answer, page)
  return nickAnswersDecision(
    folder,
    { id: block.id, page, line: block.firstLine, question, answer: request.answer },
    chosenOptionOf(block, request.answer),
  )
}

export function nickQueuesDecisionBlock(
  folder: ScratchPadFolder,
  id: string,
  request: AnswerRequest,
): void {
  const { block, question, page } = decisionBlockOn(folder, id, request.page)
  assertChoiceOnDecision(block, request.answer, page)
  nickQueuesDecision(
    folder,
    { id: block.id, page, line: block.firstLine, question, answer: request.answer },
    chosenOptionOf(block, request.answer),
  )
}

export function nickRequestsDecisionBlockChanges(
  folder: ScratchPadFolder,
  id: string,
  request: ReviewRequest,
): DecisionReview {
  const { block, question, page } = decisionBlockOn(folder, id, request.page)
  return nickRequestsChanges(folder, {
    id: block.id,
    page,
    line: block.firstLine,
    question,
    reason: request.reason,
  })
}

function questionnaireOn(folder: ScratchPadFolder, id: string, file: string) {
  const page = viewPage(folder, file)
  const { questionnaire } = page
  if (questionnaire?.id !== id || questionnaire.state === 'draft') {
    throw new UnknownQuestionnaireBlockError(id, page.page)
  }
  return { page: page.page, questionnaire }
}

export function nickSubmitsQuestionnaire(
  folder: ScratchPadFolder,
  id: string,
  request: QuestionnaireRequest,
) {
  const { page, questionnaire } = questionnaireOn(folder, id, request.page)
  return nickAnswersQuestionnaire(
    folder,
    { id, page, title: questionnaire.title, answers: request.answers },
    questionnaire.questions,
  )
}

export function nickQueuesQuestionnaireAnswers(
  folder: ScratchPadFolder,
  id: string,
  request: QuestionnaireRequest,
): void {
  const { page, questionnaire } = questionnaireOn(folder, id, request.page)
  nickQueuesQuestionnaire(
    folder,
    { id, page, title: questionnaire.title, answers: request.answers },
    questionnaire.questions,
  )
}
