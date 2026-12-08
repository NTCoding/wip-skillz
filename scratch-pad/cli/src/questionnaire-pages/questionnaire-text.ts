import { linkLines, pageLink, type ItemLinks } from '../item-links/item-links'
import { type QuestionResponse, type QuestionnaireAnswer } from './questionnaire-answer'

function formattedResponse(response: QuestionResponse): string {
  const value = Array.isArray(response.answer)
    ? response.answer.join(', ')
    : String(response.answer)
  return `  ${response.number}. ${response.question}: ${value}`
}

function questionnaireHeader(questionnaire: QuestionnaireAnswer, file: string): string {
  return `[${questionnaire.id}] questionnaire · ${file} · "${questionnaire.title}"`
}

export function questionnaireInboxLines(
  questionnaire: QuestionnaireAnswer,
  file: string,
  links: ItemLinks,
): string[] {
  return [
    questionnaireHeader(questionnaire, file),
    ...linkLines(pageLink(links, questionnaire.page, questionnaire.id), '  '),
    ...questionnaire.answers.map(formattedResponse),
  ]
}

export function questionnaireShowLines(
  questionnaire: QuestionnaireAnswer,
  file: string,
  links: ItemLinks,
): string[] {
  const state = questionnaire.outcome === undefined ? 'waits for the agent' : 'done'
  return [
    `${questionnaireHeader(questionnaire, file)} · ${state}`,
    ...linkLines(pageLink(links, questionnaire.page, questionnaire.id), '  '),
    ...questionnaire.answers.map(formattedResponse),
    ...(questionnaire.outcome === undefined ? [] : [`  outcome: ${questionnaire.outcome}`]),
  ]
}
