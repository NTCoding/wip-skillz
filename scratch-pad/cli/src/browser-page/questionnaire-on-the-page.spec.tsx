import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import {
  exportPad,
  exportPadAddresses,
  fakeConnection,
  fakeNarrowWindow,
  indexPage,
  type FakeConnection,
} from './browser-page-fixtures'
import { ScratchPadApp } from './scratch-pad-app'

function setupQuestionnairePad(): FakeConnection {
  const fake = fakeConnection()
  fake.pages.set('index.md', {
    ...indexPage,
    html: '<h1 id="export-requirements">Export requirements</h1>\n<div class="questionnaire-page" data-questionnaire="q-1" data-state="ready"></div>\n',
    decisions: [],
    questionnaire: {
      id: 'q-1',
      state: 'open',
      title: 'Export requirements',
      intro: 'Confirm constraints.',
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
    },
  })
  return fake
}

function renderApp(fake: FakeConnection) {
  window.history.replaceState(null, '', `/${exportPad}/`)
  render(
    <ScratchPadApp
      pad={exportPad}
      addresses={exportPadAddresses}
      connection={fake.connection}
      writing={fake.connection}
      settings={window.localStorage}
      narrowWindow={fakeNarrowWindow()}
    />,
  )
}

beforeEach(() => {
  window.localStorage.clear()
  vi.spyOn(window, 'scrollTo').mockImplementation(() => undefined)
})

describe('questionnaires in ScratchPadApp', () => {
  it('submits questionnaire answers directly when draft mode is off', async () => {
    const fake = setupQuestionnairePad()
    const answerQuestionnaire = vi.spyOn(fake.connection, 'answerQuestionnaire')
    renderApp(fake)

    await userEvent.type(
      await screen.findByRole('textbox', { name: 'Run time (UTC)' }),
      '02:00 UTC',
    )
    await userEvent.click(screen.getByRole('switch', { name: 'Draft mode' }))
    await userEvent.click(screen.getByRole('button', { name: 'Submit answers' }))

    expect(answerQuestionnaire).toHaveBeenCalledWith('q-1', 'pages/index.md', [
      { number: 1, question: 'Run time (UTC)', answer: '02:00 UTC' },
    ])
    expect(await screen.findByText('Answered')).not.toBeNull()
  })

  it('queues questionnaire answers when draft mode is on and shows outbox state', async () => {
    const fake = setupQuestionnairePad()
    fake.outbox.push({
      kind: 'questionnaire',
      number: 99,
      questionnaire: 'q-99',
      page: 'pages/other.md',
      title: 'Other',
      answers: [],
      time: '2026-12-07T17:00:00.000Z',
    })
    const queueQuestionnaire = vi.spyOn(fake.connection, 'queueQuestionnaire')
    renderApp(fake)

    await userEvent.type(
      await screen.findByRole('textbox', { name: 'Run time (UTC)' }),
      '04:00 UTC',
    )
    await userEvent.click(screen.getByRole('button', { name: 'Add to outbox' }))

    expect(queueQuestionnaire).toHaveBeenCalledWith('q-1', 'pages/index.md', [
      { number: 1, question: 'Run time (UTC)', answer: '04:00 UTC' },
    ])
    expect(await screen.findByText('In outbox')).not.toBeNull()
  })
})
