import { type DatabaseSync } from 'node:sqlite'
import { z } from 'zod'
import { byItemNumber, InvalidQuestionnaireIdError, isQuestionnaireId } from '../items/item-id'
import {
  type QuestionResponse,
  type QuestionnaireAnswer,
} from '../questionnaire-pages/questionnaire-answer'
import { ScratchPadError } from '../scratch-pad-error'
import { readSavedValues, type SavedValues } from './saved-values'

export class UnknownQuestionnaireError extends ScratchPadError {
  constructor(id: string, padName: string) {
    super(`There isn't any answered questionnaire called ${id} in ${padName}.`)
  }
}

export class StoredQuestionnaireAnswers {
  constructor(
    private readonly db: DatabaseSync,
    private readonly padName: string,
  ) {}

  readAll(): QuestionnaireAnswer[] {
    return readSavedValues(
      this.db,
      this.padName,
      'questionnaire_answers',
      'SELECT * FROM questionnaire_answers',
    )
      .map(questionnaireFrom)
      .toSorted((first, second) => byItemNumber(first.id, second.id))
  }

  read(id: string): QuestionnaireAnswer {
    if (!isQuestionnaireId(id)) {
      throw new InvalidQuestionnaireIdError(id)
    }
    const [row] = readSavedValues(
      this.db,
      this.padName,
      'questionnaire_answers',
      'SELECT * FROM questionnaire_answers WHERE id = ?',
      id,
    )
    if (row === undefined) {
      throw new UnknownQuestionnaireError(id, this.padName)
    }
    return questionnaireFrom(row)
  }

  write(questionnaire: QuestionnaireAnswer): void {
    this.db
      .prepare(
        `INSERT INTO questionnaire_answers
           (id, page, title, answers_json, outcome, time)
         VALUES (?, ?, ?, ?, ?, ?)
         ON CONFLICT (id) DO UPDATE SET
           page = excluded.page, title = excluded.title, answers_json = excluded.answers_json,
           outcome = excluded.outcome, time = excluded.time`,
      )
      .run(
        questionnaire.id,
        questionnaire.page,
        questionnaire.title,
        JSON.stringify(questionnaire.answers),
        questionnaire.outcome ?? null,
        questionnaire.time,
      )
  }
}

const questionResponsesSchema = z.array(
  z.object({
    number: z.number(),
    question: z.string(),
    answer: z.union([z.string(), z.array(z.string())]),
  }),
)

export function parseQuestionResponses(json: string): QuestionResponse[] {
  return questionResponsesSchema.parse(JSON.parse(json))
}

function questionnaireFrom(row: SavedValues): QuestionnaireAnswer {
  return {
    id: row.text('id'),
    page: row.text('page'),
    title: row.text('title'),
    answers: parseQuestionResponses(row.text('answers_json')),
    outcome: row.optionalText('outcome'),
    time: row.text('time'),
  }
}
