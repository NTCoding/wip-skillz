import { type Key, type ReactNode } from 'react'
import { type QuestionResponse, type ViewedQuestionnaire } from './api-responses'
import {
  Notice,
  QuestionnaireView,
  type QuestionnaireResponseItem,
} from './design-system/design-system'
import { type PageElementContext } from './page-elements'

function stateOf(
  questionnaire: ViewedQuestionnaire,
  answered: readonly QuestionResponse[] | undefined,
  queued: boolean,
): 'draft' | 'open' | 'outbox' | 'answered' {
  if (questionnaire.state === 'draft') {
    return 'draft'
  }
  if (answered !== undefined) {
    return 'answered'
  }
  return queued ? 'outbox' : 'open'
}

function warningNotices(element: Element, id: string): ReactNode {
  const warnings = [...element.querySelectorAll(':scope > .named-block-warning')]
  if (warnings.length === 0) {
    return undefined
  }
  return warnings.map((warning, index) => (
    <Notice key={`${id}-warning-${String(index)}`} tone="warning">
      {warning.textContent}
    </Notice>
  ))
}

function mutableAnswers(answers: readonly QuestionnaireResponseItem[]) {
  return answers.map((each) => ({
    number: each.number,
    question: each.question,
    answer: typeof each.answer === 'string' ? each.answer : [...each.answer],
  }))
}

function queuedQuestionnaireFor(context: PageElementContext, id: string) {
  const queuedItem = context.queuedQuestionnaire
  return queuedItem?.kind === 'questionnaire' && queuedItem.questionnaire === id
    ? queuedItem
    : undefined
}

function submitQuestionnaireHandler(context: PageElementContext, id: string) {
  const onAnswer = context.onAnswerQuestionnaire
  return onAnswer === undefined
    ? undefined
    : (responses: readonly QuestionnaireResponseItem[]) => onAnswer(id, mutableAnswers(responses))
}

function removeQueuedHandler(context: PageElementContext, queuedNumber: number | undefined) {
  const onRemove = context.onRemoveQueuedItem
  return queuedNumber === undefined || onRemove === undefined
    ? undefined
    : () => onRemove(queuedNumber)
}

export function questionnairePageElement(
  element: Element,
  key: Key,
  context: PageElementContext,
): ReactNode {
  if (!element.classList.contains('questionnaire-page')) {
    return undefined
  }
  const id = String(element.getAttribute('data-questionnaire'))
  const { questionnaire } = context.page
  if (questionnaire?.id !== id) {
    return null
  }
  const answered = questionnaire.answer?.answers ?? context.questionnaireAnswers?.get(id)
  const queued = queuedQuestionnaireFor(context, id)
  return (
    <div key={key} id={id} tabIndex={-1}>
      <QuestionnaireView
        state={stateOf(questionnaire, answered, queued !== undefined)}
        intro={questionnaire.intro}
        questions={questionnaire.questions}
        answers={answered}
        queuedAnswers={queued?.answers}
        draftMode={context.draftMode}
        warnings={warningNotices(element, id)}
        onSubmit={submitQuestionnaireHandler(context, id)}
        onRemoveFromOutbox={removeQueuedHandler(context, queued?.number)}
      />
    </div>
  )
}
