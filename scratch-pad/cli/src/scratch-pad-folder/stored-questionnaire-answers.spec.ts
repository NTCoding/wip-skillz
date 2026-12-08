import { afterEach, describe, expect, it } from 'vitest'
import { InvalidQuestionnaireIdError } from '../items/item-id'
import {
  exportJobPadName,
  exportJobScratchPad,
  inMemoryPadDb,
  removeTemporaryHomes,
  runSqlOnPadDb,
  temporaryHome,
} from './scratch-pad-folder-fixtures'
import {
  StoredQuestionnaireAnswers,
  UnknownQuestionnaireError,
} from './stored-questionnaire-answers'

afterEach(() => {
  removeTemporaryHomes()
})

const sample = {
  id: 'q-1',
  page: 'pages/requirements.md',
  title: 'Export requirements',
  answers: [
    { number: 1, question: 'Retry policy', answer: 'Backoff' },
    { number: 2, question: 'Formats', answer: ['CSV', 'JSON'] },
  ],
  outcome: undefined,
  time: '2026-12-07T17:00:00.000Z',
} as const

describe('StoredQuestionnaireAnswers', () => {
  it('saves, updates and reads questionnaire answers sorted by id', () => {
    const stored = new StoredQuestionnaireAnswers(inMemoryPadDb(), exportJobPadName)
    stored.write({ ...sample, id: 'q-10' })
    stored.write(sample)
    stored.write({ ...sample, outcome: 'Applied to design.' })

    expect(stored.readAll()).toStrictEqual([
      { ...sample, outcome: 'Applied to design.' },
      { ...sample, id: 'q-10' },
    ])
    expect(stored.read('q-1')).toStrictEqual({ ...sample, outcome: 'Applied to design.' })
  })

  it('rejects invalid or unknown questionnaire ids', () => {
    const stored = new StoredQuestionnaireAnswers(inMemoryPadDb(), exportJobPadName)

    expect(() => stored.read('d-1')).toThrow(InvalidQuestionnaireIdError)
    expect(() => stored.read('q-9')).toThrow(UnknownQuestionnaireError)
  })

  it('creates questionnaire_answers when migrating a pad from version 12 to 13', () => {
    const folder = exportJobScratchPad(temporaryHome())
    runSqlOnPadDb(folder, 'DROP TABLE questionnaire_answers; PRAGMA user_version = 12')
    folder.change((pad) => pad.writeQuestionnaireAnswer(sample))

    expect(folder.read((pad) => pad.readQuestionnaireAnswers())).toStrictEqual([sample])
  })
})
