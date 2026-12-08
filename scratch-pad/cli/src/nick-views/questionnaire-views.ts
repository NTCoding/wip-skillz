import { type QuestionnaireAnswer } from '../questionnaire-pages/questionnaire-answer'
import { type QuestionnaireQuestion } from '../questionnaire-pages/questionnaire-page'
import { type RenderedPage } from '../rendered-page/rendered-page'

export interface ViewedQuestionnaire {
  readonly id: string
  readonly state: 'draft' | 'open' | 'answered'
  readonly title: string
  readonly intro: string
  readonly questions: readonly QuestionnaireQuestion[]
  readonly answer: QuestionnaireAnswer | undefined
}

export interface OpenQuestionnaire {
  readonly page: string
  readonly id: string
  readonly title: string
  readonly questionCount: number
  readonly time: string
}

export function viewedQuestionnaireOf(
  rendered: RenderedPage,
  answers: readonly QuestionnaireAnswer[],
): ViewedQuestionnaire | undefined {
  const { questionnairePage } = rendered
  if (questionnairePage?.id === undefined) {
    return undefined
  }
  const { id } = questionnairePage
  if (rendered.draft) {
    return {
      id,
      state: 'draft',
      title: questionnairePage.title ?? `Questionnaire ${id}`,
      intro: '',
      questions: [],
      answer: undefined,
    }
  }
  const answer = answers.find((each) => each.id === id)
  return {
    id,
    state: answer === undefined ? 'open' : 'answered',
    title: questionnairePage.title ?? `Questionnaire ${id}`,
    intro: questionnairePage.intro,
    questions: questionnairePage.questions,
    answer,
  }
}

export function openQuestionnaireEntries(
  views: readonly {
    readonly page: string
    readonly view: { readonly questionnaire: ViewedQuestionnaire | undefined }
  }[],
): Omit<OpenQuestionnaire, 'time'>[] {
  return views.flatMap(({ page, view }) => {
    const { questionnaire } = view
    return questionnaire?.state === 'open' && questionnaire.questions.length > 0
      ? [
          {
            page,
            id: questionnaire.id,
            title: questionnaire.title,
            questionCount: questionnaire.questions.length,
          },
        ]
      : []
  })
}
