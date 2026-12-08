import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { type ViewedQuestionnaire } from './api-responses'
import { renderPage, withHtml } from './page-elements-fixtures'

const sampleQuestionnaire: ViewedQuestionnaire = {
  id: 'q-1',
  state: 'open',
  title: 'Export requirements',
  intro: 'Confirm constraints before designing.',
  questions: [
    {
      number: 1,
      title: 'Run time (UTC)',
      required: true,
      type: 'text',
      hint: undefined,
      placeholder: '02:00 UTC',
      options: [],
      otherLabel: undefined,
    },
  ],
  answer: undefined,
}

describe('questionnairePageElement', () => {
  it('renders nothing when the marker id does not match page.questionnaire', () => {
    renderPage({
      ...withHtml('<div class="questionnaire-page" data-questionnaire="q-9"></div>'),
      questionnaire: sampleQuestionnaire,
    })

    expect(screen.queryByText('Confirm constraints before designing.')).toBeNull()
  })

  it('renders draft notice without questions or intro when state is draft', () => {
    renderPage({
      ...withHtml('<div class="questionnaire-page" data-questionnaire="q-1"></div>'),
      questionnaire: { ...sampleQuestionnaire, state: 'draft', intro: '', questions: [] },
    })

    expect(screen.getByText('Draft')).not.toBeNull()
    expect(
      screen.getByText('Draft questionnaire. You cannot view or fill it in while it is in draft.'),
    ).not.toBeNull()
  })

  it('submits open questionnaire answers and renders warnings if present', async () => {
    const onAnswerQuestionnaire = vi.fn(async () => undefined)
    renderPage(
      {
        ...withHtml(
          '<div class="questionnaire-page" data-questionnaire="q-1"><p class="named-block-warning">Broken line</p></div>',
        ),
        questionnaire: sampleQuestionnaire,
      },
      { onAnswerQuestionnaire },
    )

    expect(screen.getByText('Broken line')).not.toBeNull()
    await userEvent.type(screen.getByRole('textbox', { name: 'Run time (UTC)' }), '02:00 UTC')
    await userEvent.click(screen.getByRole('button', { name: 'Submit answers' }))

    expect(onAnswerQuestionnaire).toHaveBeenCalledWith('q-1', [
      { number: 1, question: 'Run time (UTC)', answer: '02:00 UTC' },
    ])
  })

  it('renders outbox state and removes queued questionnaire', async () => {
    const onRemoveQueuedItem = vi.fn(async () => undefined)
    renderPage(
      {
        ...withHtml('<div class="questionnaire-page" data-questionnaire="q-1"></div>'),
        questionnaire: sampleQuestionnaire,
      },
      {
        draftMode: true,
        queuedQuestionnaire: {
          kind: 'questionnaire',
          number: 7,
          questionnaire: 'q-1',
          page: 'pages/index.md',
          title: 'Export requirements',
          answers: [{ number: 1, question: 'Run time (UTC)', answer: '02:00 UTC' }],
          time: '2026-12-07T17:00:00.000Z',
        },
        onRemoveQueuedItem,
      },
    )

    expect(screen.getByText('In outbox')).not.toBeNull()
    await userEvent.click(screen.getByRole('button', { name: 'Remove' }))
    expect(onRemoveQueuedItem).toHaveBeenCalledWith(7)
  })

  it('submits array answers for checkbox questions alongside text questions', async () => {
    const onAnswerQuestionnaire = vi.fn(async () => undefined)
    renderPage(
      {
        ...withHtml('<div class="questionnaire-page" data-questionnaire="q-1"></div>'),
        questionnaire: {
          ...sampleQuestionnaire,
          questions: [
            ...sampleQuestionnaire.questions,
            {
              number: 2,
              title: 'Formats',
              required: false,
              type: 'checkbox',
              hint: undefined,
              placeholder: undefined,
              options: ['CSV', 'JSON'],
              otherLabel: undefined,
            },
          ],
        },
      },
      { onAnswerQuestionnaire },
    )

    await userEvent.type(screen.getByRole('textbox', { name: 'Run time (UTC)' }), '02:00 UTC')
    await userEvent.click(screen.getByRole('checkbox', { name: 'CSV' }))
    await userEvent.click(screen.getByRole('button', { name: 'Submit answers' }))

    expect(onAnswerQuestionnaire).toHaveBeenCalledWith('q-1', [
      { number: 1, question: 'Run time (UTC)', answer: '02:00 UTC' },
      { number: 2, question: 'Formats', answer: ['CSV'] },
    ])
  })

  it('renders answered state', () => {
    renderPage({
      ...withHtml('<div class="questionnaire-page" data-questionnaire="q-1"></div>'),
      questionnaire: {
        ...sampleQuestionnaire,
        state: 'answered',
        answer: {
          id: 'q-1',
          page: 'pages/index.md',
          title: 'Export requirements',
          answers: [{ number: 1, question: 'Run time (UTC)', answer: '03:00 UTC' }],
          outcome: undefined,
          time: '2026-12-07T17:00:00.000Z',
        },
      },
    })
    expect(screen.getAllByText('Answered').length).toBeGreaterThan(0)
  })
})
