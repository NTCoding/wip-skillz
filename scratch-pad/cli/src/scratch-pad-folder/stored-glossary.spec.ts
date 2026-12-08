import { afterEach, describe, expect, it } from 'vitest'
import { type GlossaryTerm } from '../glossary/glossary'
import { BrokenPadDbError } from './pad-db-errors'
import {
  exportJobScratchPad,
  exportJobIndexPage,
  firstVersionScratchPad,
  inMemoryPadDb,
  removeTemporaryHomes,
  runSqlOnPadDb,
  temporaryHome,
} from './scratch-pad-folder-fixtures'
import { StoredGlossary } from './stored-glossary'

const time = '2026-03-14T09:30:00.000Z'

afterEach(() => {
  removeTemporaryHomes()
})

const storedGlossary = () => new StoredGlossary(inMemoryPadDb(), '2026-03-14-export-job')

const taxNumber: GlossaryTerm = {
  slug: 'invoice-template--tax-number',
  term: 'Tax number',
  scope: 'pages/invoice-template.md',
  aliases: ['tax numbers', 'VAT ID'],
  definition: 'Registration number on an invoice.',
  time,
}

const csvTerm: GlossaryTerm = {
  slug: 'csv',
  term: 'CSV',
  scope: undefined,
  aliases: [],
  definition: 'Comma-separated values file.',
  time,
}

describe('StoredGlossary', () => {
  it('saves pad-wide and page-scoped terms and reads them back ordered by slug', () => {
    const stored = storedGlossary()
    stored.save(taxNumber)
    stored.save(csvTerm)

    expect(stored.read()).toStrictEqual([csvTerm, taxNumber])
  })

  it('updates the aliases and definition of an existing term', () => {
    const stored = storedGlossary()
    stored.save(taxNumber)
    const updated: GlossaryTerm = {
      ...taxNumber,
      aliases: ['TIN'],
      definition: 'Tax identifier shown at the top right.',
    }
    stored.update(updated)

    expect(stored.read()).toStrictEqual([updated])
  })

  it('removes only the deleted term', () => {
    const stored = storedGlossary()
    stored.save(taxNumber)
    stored.save(csvTerm)
    stored.delete('invoice-template--tax-number')

    expect(stored.read()).toStrictEqual([csvTerm])
  })

  it('throws BrokenPadDbError when aliases_json is not a JSON list of strings', () => {
    const db = inMemoryPadDb()
    const stored = new StoredGlossary(db, '2026-03-14-export-job')
    db.prepare(
      'INSERT INTO glossary_terms (slug, term, aliases_json, definition, time) VALUES (?, ?, ?, ?, ?)',
    ).run('csv', 'CSV', '{"bad":true}', 'File format.', time)

    expect(() => stored.read()).toThrow(BrokenPadDbError)
    expect(() => stored.read()).toThrow(
      'the column aliases_json of the table glossary_terms must be a JSON list of strings',
    )
  })

  it('migrates pad.db from version 1 to version 14 and stores glossary terms', () => {
    const folder = firstVersionScratchPad(temporaryHome())
    folder.change((pad) => pad.saveGlossaryTerm(csvTerm))

    expect(folder.read((pad) => pad.readGlossaryTerms())).toStrictEqual([csvTerm])
  })

  it('migrates a version 13 pad.db to version 14 and preserves pages while adding glossary_terms', () => {
    const folder = exportJobScratchPad(temporaryHome())
    runSqlOnPadDb(folder, 'DROP TABLE glossary_terms; PRAGMA user_version = 13;')
    folder.change((pad) => pad.saveGlossaryTerm(taxNumber))

    expect(folder.read((pad) => pad.readGlossaryTerms())).toStrictEqual([taxNumber])
    expect(folder.readPageLines('pages/index.md')).toStrictEqual(exportJobIndexPage.split('\n'))
  })
})
