import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { Notice } from '../notice/notice'
import {
  QuestionnaireView,
  type QuestionnaireQuestionItem,
  type QuestionnaireResponseItem,
} from './questionnaire-view'

class ActionFailureError extends Error {}

const questions: readonly QuestionnaireQuestionItem[] = [
  {
    number: 1,
    title: 'Retry policy',
    required: true,
    type: 'radio',
    hint: 'Pick one policy.',
    placeholder: undefined,
    options: ['Backoff', 'Once'],
    otherLabel: 'Other policy',
  },
  {
    number: 2,
    title: 'Output formats',
    required: true,
    type: 'checkbox',
    hint: undefined,
    placeholder: undefined,
    options: ['CSV', 'JSON'],
    otherLabel: undefined,
  },
  {
    number: 3,
    title: 'Run time (UTC)',
    required: true,
    type: 'text',
    hint: undefined,
    placeholder: 'e.g. 02:00 UTC',
    options: [],
    otherLabel: undefined,
  },
  {
    number: 4,
    title: 'Notes',
    required: false,
    type: 'textarea',
    hint: 'Optional notes.',
    placeholder: 'Write notes...',
    options: [],
    otherLabel: undefined,
  },
]

describe('QuestionnaireView', () => {
  it('hides intro, questions and submit controls when in agent draft state', () => {
    render(
      <QuestionnaireView
        state="draft"
        intro="Should not appear"
        questions={questions}
        onSubmit={vi.fn(async () => undefined)}
      />,
    )

    expect(screen.getByText('Draft')).not.toBeNull()
    expect(screen.queryByText('Should not appear')).toBeNull()
    expect(screen.queryByText('Retry policy')).toBeNull()
    expect(screen.queryByRole('button', { name: 'Submit answers' })).toBeNull()
  })

  it('disables submit until all required questions are answered', async () => {
    render(
      <QuestionnaireView
        state="open"
        intro="Confirm requirements."
        questions={questions}
        onSubmit={vi.fn(async () => undefined)}
      />,
    )

    const submit = screen.getByRole('button', { name: 'Submit answers' })
    expect(submit).toHaveProperty('disabled', true)

    await userEvent.click(screen.getByRole('radio', { name: 'Other policy' }))
    await userEvent.type(screen.getByRole('textbox', { name: 'Other policy' }), 'Retry 3 times')
    await userEvent.click(screen.getByRole('checkbox', { name: 'CSV' }))
    await userEvent.click(screen.getByRole('checkbox', { name: 'CSV' }))
    expect(submit).toHaveProperty('disabled', true)

    await userEvent.click(screen.getByRole('checkbox', { name: 'JSON' }))
    await userEvent.type(screen.getByRole('textbox', { name: 'Run time (UTC)' }), '02:00 UTC')
    expect(submit).toHaveProperty('disabled', false)
  })

  it('submits responses and resets when Clear is clicked', async () => {
    const onSubmit = vi.fn<(answers: readonly QuestionnaireResponseItem[]) => Promise<void>>(
      async () => undefined,
    )
    render(
      <QuestionnaireView
        state="open"
        intro="Confirm requirements."
        questions={questions}
        onSubmit={onSubmit}
      />,
    )

    await userEvent.click(screen.getByRole('radio', { name: 'Other policy' }))
    await userEvent.type(screen.getByRole('textbox', { name: 'Other policy' }), 'Retry 3 times')
    await userEvent.click(screen.getByRole('checkbox', { name: 'CSV' }))
    await userEvent.type(screen.getByRole('textbox', { name: 'Run time (UTC)' }), '02:00 UTC')
    await userEvent.type(screen.getByRole('textbox', { name: 'Notes' }), 'None')

    const submit = screen.getByRole('button', { name: 'Submit answers' })
    await userEvent.click(submit)
    expect(onSubmit).toHaveBeenCalledWith([
      { number: 1, question: 'Retry policy', answer: 'Retry 3 times' },
      { number: 2, question: 'Output formats', answer: ['CSV'] },
      { number: 3, question: 'Run time (UTC)', answer: '02:00 UTC' },
      { number: 4, question: 'Notes', answer: 'None' },
    ])

    await userEvent.click(screen.getByRole('button', { name: 'Clear' }))
    expect(submit).toHaveProperty('disabled', true)
  })

  it('supports single required question text grammar and displays submission errors', async () => {
    const singleRequired = questions.slice(2, 3).map((question) => ({ ...question, number: 1 }))
    const onSubmit = vi.fn(async () => {
      throw new ActionFailureError('Server offline')
    })
    render(
      <QuestionnaireView
        state="open"
        intro="One question."
        questions={singleRequired}
        onSubmit={onSubmit}
      />,
    )

    expect(screen.getByText('1 required question remaining')).not.toBeNull()
    await userEvent.type(screen.getByRole('textbox', { name: 'Run time (UTC)' }), '03:00')
    await userEvent.click(screen.getByRole('button', { name: 'Submit answers' }))

    expect(await screen.findByText('Server offline')).not.toBeNull()
  })

  it('shows summary in outbox state and removes on Remove click', async () => {
    const queued: readonly QuestionnaireResponseItem[] = [
      { number: 1, question: 'Retry policy', answer: 'Custom backoff' },
      { number: 2, question: 'Output formats', answer: ['CSV', 'JSON'] },
      { number: 3, question: 'Run time (UTC)', answer: '02:00 UTC' },
    ]
    const onRemove = vi.fn<() => Promise<void>>(async () => undefined)

    render(
      <QuestionnaireView
        state="outbox"
        draftMode={true}
        intro="Confirm requirements."
        questions={questions}
        queuedAnswers={queued}
        onSubmit={vi.fn(async () => undefined)}
        onRemoveFromOutbox={onRemove}
      />,
    )

    expect(screen.getByText('In outbox')).not.toBeNull()
    expect(screen.getByText('Custom backoff')).not.toBeNull()
    expect(screen.getByText('No response provided (optional)')).not.toBeNull()

    await userEvent.click(screen.getByRole('button', { name: 'Remove' }))
    expect(onRemove).toHaveBeenCalledWith()
  })

  it('prefills Other answer on Edit and updates the outbox on Add to outbox', async () => {
    const queued: readonly QuestionnaireResponseItem[] = [
      { number: 1, question: 'Retry policy', answer: 'Custom backoff' },
      { number: 2, question: 'Output formats', answer: ['CSV', 'JSON'] },
      { number: 3, question: 'Run time (UTC)', answer: '02:00 UTC' },
    ]
    const onSubmit = vi.fn<(answers: readonly QuestionnaireResponseItem[]) => Promise<void>>(
      async () => undefined,
    )

    render(
      <QuestionnaireView
        state="outbox"
        draftMode={true}
        intro="Confirm requirements."
        questions={questions}
        queuedAnswers={queued}
        onSubmit={onSubmit}
      />,
    )

    await userEvent.click(screen.getByRole('button', { name: 'Edit' }))
    expect(screen.getByRole('textbox', { name: 'Other policy' })).toHaveProperty(
      'value',
      'Custom backoff',
    )

    await userEvent.click(screen.getByRole('radio', { name: 'Backoff' }))
    await userEvent.click(screen.getByRole('button', { name: 'Add to outbox' }))
    expect(onSubmit).toHaveBeenCalledWith([
      { number: 1, question: 'Retry policy', answer: 'Backoff' },
      { number: 2, question: 'Output formats', answer: ['CSV', 'JSON'] },
      { number: 3, question: 'Run time (UTC)', answer: '02:00 UTC' },
    ])
  })

  it('displays remove error when removing from outbox fails', async () => {
    const onRemove = vi.fn(async () => {
      throw new ActionFailureError('Could not remove')
    })
    render(
      <QuestionnaireView
        state="outbox"
        intro="Confirm requirements."
        questions={questions}
        queuedAnswers={[{ number: 1, question: 'Retry policy', answer: 'Backoff' }]}
        onRemoveFromOutbox={onRemove}
      />,
    )

    await userEvent.click(screen.getByRole('button', { name: 'Remove' }))
    expect(await screen.findByText('Could not remove')).not.toBeNull()
  })

  it('shows read-only answered summary', () => {
    render(
      <QuestionnaireView
        state="answered"
        intro="Confirm requirements."
        questions={questions}
        warnings={<Notice tone="warning">Broken template</Notice>}
        answers={[
          { number: 1, question: 'Retry policy', answer: 'Backoff' },
          { number: 2, question: 'Output formats', answer: ['CSV'] },
          { number: 3, question: 'Run time (UTC)', answer: '02:00 UTC' },
        ]}
      />,
    )

    expect(screen.getByText('Answered')).not.toBeNull()
    expect(screen.getByText('Broken template')).not.toBeNull()
    expect(screen.getByText('CSV')).not.toBeNull()
  })

  it('treats whitespace-only required text as unanswered', async () => {
    const singleRequired = questions.slice(2, 3).map((question) => ({ ...question, number: 1 }))
    render(
      <QuestionnaireView
        state="open"
        intro="Whitespace test."
        questions={singleRequired}
        onSubmit={vi.fn(async () => undefined)}
      />,
    )

    await userEvent.type(screen.getByRole('textbox', { name: 'Run time (UTC)' }), '   ')
    expect(screen.getByRole('button', { name: 'Submit answers' })).toHaveProperty('disabled', true)
  })

  it('handles missing answers in answered and outbox summary states', () => {
    render(<QuestionnaireView state="answered" intro="Empty." questions={questions} />)
    expect(screen.getAllByText('No response provided (optional)')).toHaveLength(4)

    render(
      <QuestionnaireView
        state="outbox"
        intro="Empty outbox."
        questions={questions}
        onSubmit={vi.fn(async () => undefined)}
      />,
    )
    expect(screen.getByText('In outbox')).not.toBeNull()
  })

  it('renders read-only fields without submit bar when onSubmit is omitted', () => {
    render(<QuestionnaireView state="open" intro="Read only export." questions={questions} />)

    expect(screen.queryByRole('button', { name: 'Submit answers' })).toBeNull()
    expect(screen.getByRole('textbox', { name: 'Run time (UTC)' })).toHaveProperty('disabled', true)
  })
})
