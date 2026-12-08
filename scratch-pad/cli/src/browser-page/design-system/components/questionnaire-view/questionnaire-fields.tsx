export interface QuestionnaireQuestionItem {
  readonly number: number
  readonly title: string
  readonly required: boolean
  readonly type: 'radio' | 'checkbox' | 'text' | 'textarea'
  readonly hint: string | undefined
  readonly placeholder: string | undefined
  readonly options: readonly string[]
  readonly otherLabel: string | undefined
}

export interface QuestionnaireResponseItem {
  readonly number: number
  readonly question: string
  readonly answer: string | readonly string[]
}

export interface DraftValues {
  readonly values: Readonly<Record<number, string | readonly string[]>>
  readonly otherSelected: ReadonlySet<number>
  readonly otherTexts: Readonly<Record<number, string>>
}

export const emptyDraft: DraftValues = {
  values: {},
  otherSelected: new Set(),
  otherTexts: {},
}

export function initialDraftFrom(
  questions: readonly QuestionnaireQuestionItem[],
  responses: readonly QuestionnaireResponseItem[] | undefined,
): DraftValues {
  if (responses === undefined) {
    return emptyDraft
  }
  const values: Record<number, string | readonly string[]> = {}
  const otherSelected = new Set<number>()
  const otherTexts: Record<number, string> = {}
  responses.forEach((response) => {
    const question = questions.find((each) => each.number === response.number)
    if (
      question?.type === 'radio' &&
      question.otherLabel !== undefined &&
      typeof response.answer === 'string' &&
      !question.options.includes(response.answer)
    ) {
      otherSelected.add(response.number)
      otherTexts[response.number] = response.answer
      return
    }
    values[response.number] = response.answer
  })
  return { values, otherSelected, otherTexts }
}

export function answerForQuestion(
  question: QuestionnaireQuestionItem,
  draft: DraftValues,
): string | readonly string[] | undefined {
  if (question.type === 'radio' && draft.otherSelected.has(question.number)) {
    const rawOther = draft.otherTexts[question.number]
    const other = rawOther === undefined ? '' : rawOther.trim()
    return other === '' ? undefined : other
  }
  const value = draft.values[question.number]
  if (value === undefined) {
    return undefined
  }
  if (typeof value !== 'string') {
    return value.length === 0 ? undefined : value
  }
  const text = value.trim()
  return text === '' ? undefined : text
}

export function collectResponses(
  questions: readonly QuestionnaireQuestionItem[],
  draft: DraftValues,
): QuestionnaireResponseItem[] {
  return questions.flatMap((question) => {
    const answer = answerForQuestion(question, draft)
    return answer === undefined
      ? []
      : [{ number: question.number, question: question.title, answer }]
  })
}

export function StatusLine({
  state,
  answeredRequired,
  totalRequired,
}: {
  readonly state: 'draft' | 'open' | 'outbox' | 'answered'
  readonly answeredRequired: number
  readonly totalRequired: number
}) {
  if (state === 'draft') {
    return (
      <p className="questionnaire-view__status">
        <span className="questionnaire-view__badge" data-state="draft">
          Draft
        </span>
        <span>
          The agent is still preparing this questionnaire. You’ll see the questions once it’s marked
          ready.
        </span>
      </p>
    )
  }
  if (state === 'outbox') {
    return (
      <p className="questionnaire-view__status">
        <span className="questionnaire-view__badge" data-state="outbox">
          In outbox
        </span>
        <span>Queued to send with your other drafts.</span>
      </p>
    )
  }
  if (state === 'answered') {
    return (
      <p className="questionnaire-view__status">
        <span className="questionnaire-view__badge" data-state="answered">
          Answered
        </span>
        <span>Responses submitted.</span>
      </p>
    )
  }
  return (
    <p className="questionnaire-view__status">
      <span className="questionnaire-view__badge" data-state="open">
        Needs your answer
      </span>
      <span>
        {answeredRequired} of {totalRequired} required answered
      </span>
    </p>
  )
}

function SummaryResponse({ answer }: { readonly answer: string | readonly string[] | undefined }) {
  if (answer === undefined) {
    return <p className="questionnaire-view__summary-empty">No response provided (optional)</p>
  }
  if (typeof answer === 'string') {
    return <p className="questionnaire-view__summary-answer">{answer}</p>
  }
  return (
    <div className="questionnaire-view__chips">
      {answer.map((choice) => (
        <span key={choice} className="questionnaire-view__chip">
          {choice}
        </span>
      ))}
    </div>
  )
}

export function SummaryView({
  questions,
  responses,
}: {
  readonly questions: readonly QuestionnaireQuestionItem[]
  readonly responses: readonly QuestionnaireResponseItem[]
}) {
  return (
    <div className="questionnaire-view__summary">
      {questions.map((question) => {
        const answer = responses.find((each) => each.number === question.number)?.answer
        return (
          <section key={question.number} className="questionnaire-view__summary-card">
            <h2 className="questionnaire-view__summary-question">
              {question.number}. {question.title}
            </h2>
            <SummaryResponse answer={answer} />
          </section>
        )
      })}
    </div>
  )
}

export interface QuestionFieldProps {
  readonly question: QuestionnaireQuestionItem
  readonly draft: DraftValues
  readonly readOnly: boolean
  readonly onDraftChange: (next: DraftValues) => void
}

function RadioQuestion({ question, draft, readOnly, onDraftChange }: QuestionFieldProps) {
  const isOther = draft.otherSelected.has(question.number)
  const chosen = draft.values[question.number]
  const rawOther = draft.otherTexts[question.number]
  const otherText = typeof rawOther === 'string' ? rawOther : ''
  const otherRadioId = `q-${question.number}-other`
  const selectOption = (option: string): void => {
    const nextOther = new Set(draft.otherSelected)
    nextOther.delete(question.number)
    onDraftChange({
      ...draft,
      otherSelected: nextOther,
      values: { ...draft.values, [question.number]: option },
    })
  }
  const selectOther = (): void => {
    const nextOther = new Set(draft.otherSelected)
    nextOther.add(question.number)
    onDraftChange({ ...draft, otherSelected: nextOther })
  }
  return (
    <div className="questionnaire-view__options">
      {question.options.map((option, index) => {
        const checked = !isOther && chosen === option
        const controlId = `q-${question.number}-opt-${index}`
        return (
          <div key={option} className="questionnaire-view__option" data-checked={checked}>
            <input
              id={controlId}
              type="radio"
              className="questionnaire-view__control"
              name={`question-${question.number}`}
              value={option}
              checked={checked}
              disabled={readOnly}
              onChange={() => selectOption(option)}
            />
            <span className="questionnaire-view__option-body">
              <label htmlFor={controlId} className="questionnaire-view__option-label">
                {option}
              </label>
            </span>
          </div>
        )
      })}
      {question.otherLabel !== undefined && (
        <div className="questionnaire-view__option" data-checked={isOther}>
          <input
            id={otherRadioId}
            type="radio"
            className="questionnaire-view__control"
            name={`question-${question.number}`}
            value="__other__"
            checked={isOther}
            disabled={readOnly}
            onChange={selectOther}
          />
          <span className="questionnaire-view__option-body">
            <label htmlFor={otherRadioId} className="questionnaire-view__option-label">
              {question.otherLabel}
            </label>
            {isOther && (
              <input
                type="text"
                className="questionnaire-view__field"
                aria-label={question.otherLabel}
                placeholder="Write your answer..."
                value={otherText}
                disabled={readOnly}
                onChange={(event) =>
                  onDraftChange({
                    ...draft,
                    otherTexts: { ...draft.otherTexts, [question.number]: event.target.value },
                  })
                }
              />
            )}
          </span>
        </div>
      )}
    </div>
  )
}

function CheckboxQuestion({ question, draft, readOnly, onDraftChange }: QuestionFieldProps) {
  const current = draft.values[question.number]
  const selected: readonly string[] =
    current === undefined || typeof current === 'string' ? [] : current
  const toggleOption = (option: string): void => {
    const next = selected.includes(option)
      ? selected.filter((item) => item !== option)
      : [...selected, option]
    onDraftChange({
      ...draft,
      values: { ...draft.values, [question.number]: next },
    })
  }
  return (
    <div className="questionnaire-view__options">
      {question.options.map((option, index) => {
        const checked = selected.includes(option)
        const controlId = `q-${question.number}-chk-${index}`
        return (
          <div key={option} className="questionnaire-view__option" data-checked={checked}>
            <input
              id={controlId}
              type="checkbox"
              className="questionnaire-view__control"
              name={`question-${question.number}`}
              value={option}
              checked={checked}
              disabled={readOnly}
              onChange={() => toggleOption(option)}
            />
            <span className="questionnaire-view__option-body">
              <label htmlFor={controlId} className="questionnaire-view__option-label">
                {option}
              </label>
            </span>
          </div>
        )
      })}
    </div>
  )
}

function TextQuestion({ question, draft, readOnly, onDraftChange }: QuestionFieldProps) {
  const raw = draft.values[question.number]
  const value = typeof raw === 'string' ? raw : ''
  const update = (next: string): void =>
    onDraftChange({ ...draft, values: { ...draft.values, [question.number]: next } })
  return question.type === 'textarea' ? (
    <textarea
      className="questionnaire-view__field"
      aria-label={question.title}
      placeholder={question.placeholder}
      value={value}
      disabled={readOnly}
      onChange={(event) => update(event.target.value)}
    />
  ) : (
    <input
      type="text"
      className="questionnaire-view__field"
      aria-label={question.title}
      placeholder={question.placeholder}
      value={value}
      disabled={readOnly}
      onChange={(event) => update(event.target.value)}
    />
  )
}

export function QuestionControl(props: QuestionFieldProps) {
  if (props.question.type === 'radio') {
    return <RadioQuestion {...props} />
  }
  if (props.question.type === 'checkbox') {
    return <CheckboxQuestion {...props} />
  }
  return <TextQuestion {...props} />
}
