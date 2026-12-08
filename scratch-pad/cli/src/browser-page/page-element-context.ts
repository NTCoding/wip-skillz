import {
  type Answer,
  type QuestionResponse,
  type QueuedItem,
  type ViewedPage,
} from './api-responses'
import { type ThreadKindName } from './design-system/design-system'
import { type PageElementContext } from './page-elements'
import { wholeBlockSelection, type BlockSelection } from './selected-block'

export type PageContext = Omit<
  PageElementContext,
  | 'page'
  | 'onAnswerDecision'
  | 'onAnswerQuestionnaire'
  | 'onRequestDecisionChanges'
  | 'onCommentOnBlock'
  | 'answersOnThisPage'
  | 'questionnaireAnswers'
  | 'queuedDecisions'
  | 'queuedQuestionnaire'
  | 'draftMode'
  | 'onRemoveQueuedItem'
>

type AnswerDecision = (id: string, page: string, answer: Answer) => Promise<void>
type AnswerQuestionnaire = (
  id: string,
  page: string,
  answers: readonly QuestionResponse[],
) => Promise<void>
type RequestDecisionChanges = (id: string, page: string, reason: string) => Promise<void>

// Nick asks the agent to change the page of a decision. He has to write a reason.
export interface DecisionChangeRequests {
  readonly requestDecisionChanges: RequestDecisionChanges
}

interface ElementEvents {
  readonly startDraft: (kind: ThreadKindName, selection: BlockSelection) => void
  // After Nick has answered a decision, its card is opened in the margin.
  readonly answered: (id: string, choice: Answer) => void
  readonly answeredQuestionnaire?: (id: string, answers: readonly QuestionResponse[]) => void
}

export function queuedDecisionField(
  id: string,
  decision: ViewedPage['decisions'][number] | undefined,
  context: Pick<PageElementContext, 'queuedDecisions'>,
): { readonly queuedNumber?: number } {
  const number = decision?.answer === undefined ? context.queuedDecisions?.get(id) : undefined
  return number === undefined ? {} : { queuedNumber: number }
}

export function removeQueuedDecision(
  id: string,
  decision: ViewedPage['decisions'][number] | undefined,
  context: Pick<PageElementContext, 'queuedDecisions' | 'onRemoveQueuedItem'>,
): (() => Promise<void>) | undefined {
  const { queuedNumber } = queuedDecisionField(id, decision, context)
  const remove = context.onRemoveQueuedItem
  return queuedNumber !== undefined && remove !== undefined ? () => remove(queuedNumber) : undefined
}

// Without answerDecision, the page is read only, so Nick can't comment on a block or answer a
// decision.
export function elementContextOf(
  context: PageContext,
  page: ViewedPage,
  choices: ReadonlyMap<string, Answer>,
  answerDecision: AnswerDecision | undefined,
  changeRequests: DecisionChangeRequests | undefined,
  events: ElementEvents,
  queuedDecisions?: ReadonlyMap<string, number>,
  onRemoveQueuedItem?: (number: number) => Promise<void>,
  questionnaireOptions?: {
    readonly answers: ReadonlyMap<string, readonly QuestionResponse[]>
    readonly answerQuestionnaire: AnswerQuestionnaire | undefined
    readonly queuedQuestionnaire:
      Extract<QueuedItem, { readonly kind: 'questionnaire' }> | undefined
    readonly draftMode: boolean
  },
): PageElementContext {
  const submitQuestionnaire = questionnaireOptions?.answerQuestionnaire
  return {
    ...context,
    page,
    answersOnThisPage: choices,
    questionnaireAnswers: questionnaireOptions?.answers,
    queuedDecisions,
    queuedQuestionnaire: questionnaireOptions?.queuedQuestionnaire,
    draftMode: questionnaireOptions?.draftMode,
    onRemoveQueuedItem,
    onCommentOnBlock:
      answerDecision === undefined
        ? undefined
        : (lines) => {
            const selection = wholeBlockSelection(lines)
            if (selection !== undefined) {
              events.startDraft('comment', selection)
            }
          },
    onRequestDecisionChanges:
      changeRequests === undefined
        ? undefined
        : (id, reason) => changeRequests.requestDecisionChanges(id, page.page, reason),
    onAnswerDecision:
      answerDecision === undefined
        ? undefined
        : async (id, choice) => {
            await answerDecision(id, page.page, choice)
            events.answered(id, choice)
          },
    onAnswerQuestionnaire:
      submitQuestionnaire === undefined
        ? undefined
        : async (id, answers) => {
            await submitQuestionnaire(id, page.page, answers)
            events.answeredQuestionnaire?.(id, answers)
          },
  }
}
