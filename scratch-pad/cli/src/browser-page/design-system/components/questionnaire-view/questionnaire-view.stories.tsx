import { type Meta, type StoryObj } from '@storybook/react-vite'
import { QuestionnaireView, type QuestionnaireQuestionItem } from './questionnaire-view'

const sampleQuestions: readonly QuestionnaireQuestionItem[] = [
  {
    number: 1,
    title: 'How should failed shop exports be retried?',
    required: true,
    type: 'radio',
    hint: 'Each shop uploads its CSV independently after generation.',
    placeholder: undefined,
    options: [
      'Retry with exponential backoff up to 8 times',
      'Retry once after 10 minutes, then fail',
    ],
    otherLabel: 'Other policy',
  },
  {
    number: 2,
    title: 'Which output formats do shops need in v1?',
    required: true,
    type: 'checkbox',
    hint: 'Select all that apply.',
    placeholder: undefined,
    options: ['CSV (RFC 4180, UTF-8)', 'JSON lines', 'Excel (.xlsx)'],
    otherLabel: undefined,
  },
  {
    number: 3,
    title: 'What time should the nightly export run (UTC)?',
    required: true,
    type: 'text',
    hint: undefined,
    placeholder: 'e.g. 02:00 UTC',
    options: [],
    otherLabel: undefined,
  },
  {
    number: 4,
    title: 'Any special tax or currency rules?',
    required: false,
    type: 'textarea',
    hint: 'Include shop names or edge cases to test against.',
    placeholder: 'List any special rules...',
    options: [],
    otherLabel: undefined,
  },
]

const sampleAnswers = [
  {
    number: 1,
    question: 'How should failed shop exports be retried?',
    answer: 'Retry with exponential backoff up to 8 times',
  },
  {
    number: 2,
    question: 'Which output formats do shops need in v1?',
    answer: ['CSV (RFC 4180, UTF-8)', 'Excel (.xlsx)'],
  },
  { number: 3, question: 'What time should the nightly export run (UTC)?', answer: '02:00 UTC' },
]

const meta = {
  title: 'Design system/QuestionnaireView',
  component: QuestionnaireView,
  args: {
    state: 'open',
    intro: 'Confirm a few operational constraints before I design the export job.',
    questions: sampleQuestions,
    onSubmit: async () => undefined,
  },
} satisfies Meta<typeof QuestionnaireView>

export default meta

export const Open: StoryObj<typeof meta> = {}

export const Draft: StoryObj<typeof meta> = {
  args: { state: 'draft', intro: '', questions: [] },
}

export const InOutbox: StoryObj<typeof meta> = {
  args: {
    state: 'outbox',
    draftMode: true,
    queuedAnswers: sampleAnswers,
    onRemoveFromOutbox: async () => undefined,
  },
}

export const Answered: StoryObj<typeof meta> = {
  args: { state: 'answered', answers: sampleAnswers },
}
