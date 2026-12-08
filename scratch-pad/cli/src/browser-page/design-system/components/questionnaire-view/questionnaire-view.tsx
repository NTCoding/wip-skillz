import { useState, type ReactNode } from 'react'
import { usePendingAction } from '../../pending-action'
import { Button } from '../button/button'
import { Notice } from '../notice/notice'
import {
  answerForQuestion,
  collectResponses,
  emptyDraft,
  initialDraftFrom,
  QuestionControl,
  StatusLine,
  SummaryView,
  type DraftValues,
  type QuestionnaireQuestionItem,
  type QuestionnaireResponseItem,
} from './questionnaire-fields'
import './questionnaire-view.css'

export type { QuestionnaireQuestionItem, QuestionnaireResponseItem }

export interface QuestionnaireViewProps {
  readonly state: 'draft' | 'open' | 'outbox' | 'answered'
  readonly intro: string
  readonly questions: readonly QuestionnaireQuestionItem[]
  readonly answers?: readonly QuestionnaireResponseItem[] | undefined
  readonly queuedAnswers?: readonly QuestionnaireResponseItem[] | undefined
  readonly draftMode?: boolean | undefined
  readonly warnings?: ReactNode
  readonly onSubmit?: ((answers: readonly QuestionnaireResponseItem[]) => Promise<void>) | undefined
  readonly onRemoveFromOutbox?: (() => Promise<void>) | undefined
}

function remainingText(remaining: number): string {
  const noun = remaining === 1 ? 'question' : 'questions'
  return `${remaining} required ${noun} remaining`
}

function OutboxSummary({
  questions,
  responses,
  onEdit,
  onRemove,
  removePending,
}: {
  readonly questions: readonly QuestionnaireQuestionItem[]
  readonly responses: readonly QuestionnaireResponseItem[]
  readonly onEdit: () => void
  readonly onRemove: (() => void) | undefined
  readonly removePending: boolean
}) {
  return (
    <>
      <div className="questionnaire-view__outbox-banner">
        <p className="questionnaire-view__outbox-text">
          Your responses are saved in the Outbox. Send them whenever you’re ready.
        </p>
        <div className="questionnaire-view__outbox-actions">
          <Button size="small" onClick={onEdit}>
            Edit
          </Button>
          {onRemove !== undefined && (
            <Button size="small" pending={removePending} onClick={onRemove}>
              Remove
            </Button>
          )}
        </div>
      </div>
      <SummaryView questions={questions} responses={responses} />
    </>
  )
}

function QuestionnaireForm({
  questions,
  draft,
  readOnly,
  draftMode,
  canSubmit,
  remaining,
  submitPending,
  onDraftChange,
  onClear,
  onSubmit,
}: {
  readonly questions: readonly QuestionnaireQuestionItem[]
  readonly draft: DraftValues
  readonly readOnly: boolean
  readonly draftMode: boolean
  readonly canSubmit: boolean
  readonly remaining: number
  readonly submitPending: boolean
  readonly onDraftChange: (next: DraftValues) => void
  readonly onClear: () => void
  readonly onSubmit: () => void
}) {
  return (
    <>
      <div className="questionnaire-view__questions">
        {questions.map((question) => (
          <section key={question.number} className="questionnaire-view__question">
            <div className="questionnaire-view__question-head">
              <h2 className="questionnaire-view__question-title">
                <span className="questionnaire-view__question-number">{question.number}. </span>
                {question.title}
              </h2>
              <span className="questionnaire-view__tag" data-required={question.required}>
                {question.required ? 'Required' : 'Optional'}
              </span>
            </div>
            {question.hint !== undefined && (
              <p className="questionnaire-view__hint">{question.hint}</p>
            )}
            <QuestionControl
              question={question}
              draft={draft}
              readOnly={readOnly}
              onDraftChange={onDraftChange}
            />
          </section>
        ))}
      </div>
      {!readOnly && (
        <div className="questionnaire-view__submit-bar">
          <div className="questionnaire-view__submit-meta">
            <span className="questionnaire-view__submit-title">
              {canSubmit ? 'Ready to submit' : remainingText(remaining)}
            </span>
            <span className="questionnaire-view__submit-sub">
              {draftMode
                ? 'Draft mode is on: answers will wait in your Outbox.'
                : 'Submitting notifies the agent and logs your responses.'}
            </span>
          </div>
          <div className="questionnaire-view__submit-actions">
            <Button variant="quiet" onClick={onClear}>
              Clear
            </Button>
            <Button
              variant="primary"
              disabled={!canSubmit}
              pending={submitPending}
              onClick={onSubmit}
            >
              {draftMode ? 'Add to outbox' : 'Submit answers'}
            </Button>
          </div>
        </div>
      )}
    </>
  )
}

function QuestionnaireBody({
  state,
  showingOutbox,
  questions,
  answers,
  queuedAnswers,
  draft,
  draftMode,
  answeredRequired,
  totalRequired,
  submitPending,
  removePending,
  onEditOutbox,
  onRemoveFromOutbox,
  onDraftChange,
  onClear,
  onSubmit,
}: {
  readonly state: QuestionnaireViewProps['state']
  readonly showingOutbox: boolean
  readonly questions: readonly QuestionnaireQuestionItem[]
  readonly answers: readonly QuestionnaireResponseItem[] | undefined
  readonly queuedAnswers: readonly QuestionnaireResponseItem[] | undefined
  readonly draft: DraftValues
  readonly draftMode: boolean
  readonly answeredRequired: number
  readonly totalRequired: number
  readonly submitPending: boolean
  readonly removePending: boolean
  readonly onEditOutbox: () => void
  readonly onRemoveFromOutbox: (() => void) | undefined
  readonly onDraftChange: (next: DraftValues) => void
  readonly onClear: () => void
  readonly onSubmit: (() => void) | undefined
}) {
  if (state === 'answered') {
    return <SummaryView questions={questions} responses={answers ?? []} />
  }
  if (showingOutbox) {
    return (
      <OutboxSummary
        questions={questions}
        responses={queuedAnswers ?? []}
        onEdit={onEditOutbox}
        onRemove={onRemoveFromOutbox}
        removePending={removePending}
      />
    )
  }
  return (
    <QuestionnaireForm
      questions={questions}
      draft={draft}
      readOnly={onSubmit === undefined}
      draftMode={draftMode}
      canSubmit={answeredRequired === totalRequired}
      remaining={totalRequired - answeredRequired}
      submitPending={submitPending}
      onDraftChange={onDraftChange}
      onClear={onClear}
      onSubmit={() => onSubmit?.()}
    />
  )
}

export function QuestionnaireView({
  state,
  intro,
  questions,
  answers,
  queuedAnswers,
  draftMode = false,
  warnings,
  onSubmit,
  onRemoveFromOutbox,
}: QuestionnaireViewProps) {
  const [editing, setEditing] = useState(false)
  const [draft, setDraft] = useState<DraftValues>(() => initialDraftFrom(questions, queuedAnswers))

  const submitAction = usePendingAction(async () => {
    await onSubmit?.(collectResponses(questions, draft))
    setEditing(false)
  })

  const removeAction = usePendingAction(async () => {
    await onRemoveFromOutbox?.()
    setDraft(emptyDraft)
    setEditing(false)
  })

  if (state === 'draft') {
    return (
      <div className="questionnaire-view">
        <StatusLine state="draft" answeredRequired={0} totalRequired={0} />
        <Notice tone="info">
          Draft questionnaire. You cannot view or fill it in while it is in draft.
        </Notice>
      </div>
    )
  }

  const required = questions.filter((question) => question.required)
  const answeredRequired = required.filter(
    (question) => answerForQuestion(question, draft) !== undefined,
  ).length
  const totalRequired = required.length
  const showingOutbox = state === 'outbox' && !editing && !submitAction.pending
  const shownState = state === 'outbox' && editing ? 'open' : state
  const actionProblem = submitAction.problem ?? removeAction.problem

  return (
    <div className="questionnaire-view">
      <StatusLine
        state={shownState}
        answeredRequired={answeredRequired}
        totalRequired={totalRequired}
      />
      {warnings}
      <p className="questionnaire-view__intro">{intro}</p>
      <hr className="questionnaire-view__divider" />
      <QuestionnaireBody
        state={state}
        showingOutbox={showingOutbox}
        questions={questions}
        answers={answers}
        queuedAnswers={queuedAnswers}
        draft={draft}
        draftMode={draftMode}
        answeredRequired={answeredRequired}
        totalRequired={totalRequired}
        submitPending={submitAction.pending}
        removePending={removeAction.pending}
        onEditOutbox={() => {
          setDraft(initialDraftFrom(questions, queuedAnswers))
          setEditing(true)
        }}
        onRemoveFromOutbox={onRemoveFromOutbox === undefined ? undefined : removeAction.run}
        onDraftChange={setDraft}
        onClear={() => setDraft(emptyDraft)}
        onSubmit={onSubmit === undefined ? undefined : submitAction.run}
      />
      {actionProblem !== undefined && <Notice tone="warning">{actionProblem}</Notice>}
    </div>
  )
}
