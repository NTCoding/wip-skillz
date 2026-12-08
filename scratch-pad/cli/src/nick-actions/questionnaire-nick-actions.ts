import { type QueuedItem } from '../outbox/outbox'
import { queueQuestionnaire } from '../outbox/outbox'
import { findPage } from '../pages/page-markdown'
import {
  answerQuestionnaire,
  QuestionnaireAlreadyAnsweredError,
  type NewQuestionnaireAnswer,
  type QuestionnaireAnswer,
} from '../questionnaire-pages/questionnaire-answer'
import { type QuestionnaireQuestion } from '../questionnaire-pages/questionnaire-page'
import { type PadDb } from '../scratch-pad-folder/pad-db'
import { type ScratchPadFolder } from '../scratch-pad-folder/scratch-pad-folder'

export function saveQuestionnaireAnswer(
  pad: PadDb,
  answered: QuestionnaireAnswer,
  time: string,
): QuestionnaireAnswer {
  if (pad.readQuestionnaireAnswers().some((existing) => existing.id === answered.id)) {
    throw new QuestionnaireAlreadyAnsweredError(answered.id)
  }
  pad.writeQuestionnaireAnswer(answered)
  pad.appendEvent({ time, kind: 'questionnaire-answered', by: 'nick', item: answered.id })
  return answered
}

export function nickAnswersQuestionnaire(
  folder: ScratchPadFolder,
  input: NewQuestionnaireAnswer,
  questions: readonly QuestionnaireQuestion[],
): QuestionnaireAnswer {
  const time = new Date().toISOString()
  const page = findPage(folder.pages(), input.page, folder.name)
  const answered = answerQuestionnaire({ ...input, page }, questions, time)
  return folder.change((pad) => saveQuestionnaireAnswer(pad, answered, time))
}

export function nickQueuesQuestionnaire(
  folder: ScratchPadFolder,
  input: NewQuestionnaireAnswer,
  questions: readonly QuestionnaireQuestion[],
): QueuedItem {
  const time = new Date().toISOString()
  const page = findPage(folder.pages(), input.page, folder.name)
  const queued = queueQuestionnaire({ ...input, page }, questions, time)
  return folder.change((pad) => {
    if (pad.readQuestionnaireAnswers().some((existing) => existing.id === input.id)) {
      throw new QuestionnaireAlreadyAnsweredError(input.id)
    }
    pad
      .readOutbox()
      .filter(
        (existing) => existing.kind === 'questionnaire' && existing.questionnaire === input.id,
      )
      .forEach((existing) => pad.deleteQueuedItem(existing.number))
    const item = pad.saveQueuedItem(queued)
    pad.appendEvent({ time, kind: 'item-queued', by: 'nick', item: undefined })
    return item
  })
}
