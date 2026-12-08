import { type DatabaseSync } from 'node:sqlite'
import { z } from 'zod'
import { type GlossaryTerm } from '../glossary/glossary'
import { BrokenPadDbError } from './pad-db-errors'
import { readSavedValues, type SavedValues } from './saved-values'

const aliasesSchema = z.array(z.string())

export class StoredGlossary {
  constructor(
    private readonly db: DatabaseSync,
    private readonly padName: string,
  ) {}

  read(): GlossaryTerm[] {
    return readSavedValues(
      this.db,
      this.padName,
      'glossary_terms',
      'SELECT slug, term, scope, aliases_json, definition, time FROM glossary_terms ORDER BY slug',
    ).map((row) => this.termFrom(row))
  }

  save(entry: GlossaryTerm): void {
    this.db
      .prepare(
        'INSERT INTO glossary_terms (slug, term, scope, aliases_json, definition, time) VALUES (?, ?, ?, ?, ?, ?)',
      )
      .run(
        entry.slug,
        entry.term,
        entry.scope ?? null,
        JSON.stringify(entry.aliases),
        entry.definition,
        entry.time,
      )
  }

  update(entry: GlossaryTerm): void {
    this.db
      .prepare('UPDATE glossary_terms SET aliases_json = ?, definition = ? WHERE slug = ?')
      .run(JSON.stringify(entry.aliases), entry.definition, entry.slug)
  }

  delete(slug: string): void {
    this.db.prepare('DELETE FROM glossary_terms WHERE slug = ?').run(slug)
  }

  private termFrom(row: SavedValues): GlossaryTerm {
    return {
      slug: row.text('slug'),
      term: row.text('term'),
      scope: row.optionalText('scope'),
      aliases: this.parseAliases(row.text('aliases_json')),
      definition: row.text('definition'),
      time: row.text('time'),
    }
  }

  private parseAliases(json: string): string[] {
    try {
      return aliasesSchema.parse(JSON.parse(json))
    } catch {
      throw new BrokenPadDbError(
        this.padName,
        'the column aliases_json of the table glossary_terms must be a JSON list of strings',
      )
    }
  }
}
