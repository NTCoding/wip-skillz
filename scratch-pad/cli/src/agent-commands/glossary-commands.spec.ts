import { afterEach, describe, expect, it } from 'vitest'
import { DuplicateGlossaryTermError, UnknownGlossaryTermError } from '../glossary/glossary'
import {
  exportJobAddress,
  missingLinksText,
  servedLinks,
  unservedLinks,
} from '../item-links/item-links-fixtures'
import {
  exportJobScratchPad,
  freezeClockAt,
  removeTemporaryHomes,
  temporaryHome,
  writeFileInPad,
} from '../scratch-pad-folder/scratch-pad-folder-fixtures'
import {
  addGlossaryTerm,
  deleteGlossaryTermFromPad,
  editGlossaryTermInPad,
  listGlossaryTerms,
} from './glossary-commands'

const time = '2026-03-14T09:30:00.000Z'

freezeClockAt(time)

afterEach(() => {
  removeTemporaryHomes()
})

describe('listGlossaryTerms', () => {
  it('prints that there are no terms yet with a link to the glossary when empty', () => {
    expect(listGlossaryTerms(exportJobScratchPad(temporaryHome()), servedLinks)).toBe(
      `There aren't any glossary terms yet.\nlink: ${exportJobAddress}glossary`,
    )
  })

  it('lists terms alphabetically with slugs, optional scopes, aliases and links', () => {
    const folder = exportJobScratchPad(temporaryHome())
    writeFileInPad(folder, 'pages/3-invoice-template.md', '# Invoice template\n')
    addGlossaryTerm(
      folder,
      'Tax number',
      'Registration number.',
      ['VAT ID'],
      servedLinks,
      'invoice-template.md',
    )
    addGlossaryTerm(folder, 'CSV', 'Comma-separated values.', [], servedLinks)

    expect(listGlossaryTerms(folder, servedLinks)).toBe(
      [
        'CSV [csv]',
        `  link: ${exportJobAddress}glossary#csv`,
        'Tax number [invoice-template--tax-number] (pages/invoice-template.md) (aliases: VAT ID)',
        `  link: ${exportJobAddress}glossary#invoice-template--tax-number`,
      ].join('\n'),
    )
    expect(listGlossaryTerms(folder, servedLinks, '3-invoice-template.md')).toBe(
      [
        'Tax number [invoice-template--tax-number] (pages/invoice-template.md) (aliases: VAT ID)',
        `  link: ${exportJobAddress}glossary#invoice-template--tax-number`,
      ].join('\n'),
    )
    expect(listGlossaryTerms(folder, servedLinks, 'index.md')).toBe(
      `There aren't any glossary terms for pages/index.md yet.\nlink: ${exportJobAddress}glossary`,
    )
  })

  it("notes that links are unavailable when the server isn't running", () => {
    const folder = exportJobScratchPad(temporaryHome())
    addGlossaryTerm(folder, 'CSV', 'Comma-separated values.', [], unservedLinks)

    expect(listGlossaryTerms(folder, unservedLinks)).toBe(`CSV [csv]\n${missingLinksText}`)
  })
})

describe('addGlossaryTerm', () => {
  it('saves the term, appends a glossary-term-added event and prints the link', () => {
    const folder = exportJobScratchPad(temporaryHome())

    expect(
      addGlossaryTerm(folder, 'Tax number', 'Registration number.', ['tax numbers'], servedLinks),
    ).toBe(`Tax number is added to the glossary\nlink: ${exportJobAddress}glossary#tax-number`)
    expect(folder.read((pad) => pad.readGlossaryTerms())).toStrictEqual([
      {
        slug: 'tax-number',
        term: 'Tax number',
        scope: undefined,
        aliases: ['tax numbers'],
        definition: 'Registration number.',
        time,
      },
    ])
    expect(folder.read((pad) => pad.readEvents().at(-1))).toStrictEqual({
      number: 1,
      time,
      kind: 'glossary-term-added',
      by: 'agent',
      item: 'tax-number',
    })
  })

  it('throws DuplicateGlossaryTermError without appending an event when the term exists', () => {
    const folder = exportJobScratchPad(temporaryHome())
    addGlossaryTerm(folder, 'CSV', 'Comma-separated values.', [], servedLinks)

    expect(() => addGlossaryTerm(folder, 'csv', 'Duplicate.', [], servedLinks)).toThrow(
      DuplicateGlossaryTermError,
    )
    expect(folder.read((pad) => pad.readEvents())).toHaveLength(1)
  })
})

describe('editGlossaryTermInPad', () => {
  it('updates the term, appends a glossary-term-edited event and prints the link', () => {
    const folder = exportJobScratchPad(temporaryHome())
    addGlossaryTerm(folder, 'Tax number', 'Old definition.', ['VAT ID'], servedLinks)

    expect(
      editGlossaryTermInPad(folder, 'tax-number', 'New definition.', ['TIN'], servedLinks),
    ).toBe(`Tax number is updated in the glossary\nlink: ${exportJobAddress}glossary#tax-number`)
    expect(folder.read((pad) => pad.readGlossaryTerms())).toStrictEqual([
      {
        slug: 'tax-number',
        term: 'Tax number',
        scope: undefined,
        aliases: ['TIN'],
        definition: 'New definition.',
        time,
      },
    ])
    expect(folder.read((pad) => pad.readEvents().at(-1))).toStrictEqual({
      number: 2,
      time,
      kind: 'glossary-term-edited',
      by: 'agent',
      item: 'tax-number',
    })
  })

  it('throws UnknownGlossaryTermError when the term is not in the glossary', () => {
    const folder = exportJobScratchPad(temporaryHome())

    expect(() =>
      editGlossaryTermInPad(folder, 'csv', 'Definition.', undefined, servedLinks),
    ).toThrow(UnknownGlossaryTermError)
  })
})

describe('deleteGlossaryTermFromPad', () => {
  it('deletes the term, appends a glossary-term-deleted event and prints the glossary link', () => {
    const folder = exportJobScratchPad(temporaryHome())
    addGlossaryTerm(folder, 'CSV', 'Comma-separated values.', [], servedLinks)

    expect(deleteGlossaryTermFromPad(folder, 'CSV', servedLinks)).toBe(
      `CSV is deleted from the glossary\nlink: ${exportJobAddress}glossary`,
    )
    expect(
      folder.read((pad) => ({
        terms: pad.readGlossaryTerms(),
        event: pad.readEvents().at(-1),
      })),
    ).toStrictEqual({
      terms: [],
      event: {
        number: 2,
        time,
        kind: 'glossary-term-deleted',
        by: 'agent',
        item: 'csv',
      },
    })
  })

  it('edits and deletes the right entry when two pages define the same term', () => {
    const folder = exportJobScratchPad(temporaryHome())
    writeFileInPad(folder, 'pages/2-retry-limit.md', '# Retry limit\n')
    writeFileInPad(folder, 'pages/3-invoice-template.md', '# Invoice template\n')
    addGlossaryTerm(folder, 'Timeout', 'Retry wait.', [], servedLinks, 'retry-limit.md')
    addGlossaryTerm(folder, 'Timeout', 'Render limit.', [], servedLinks, 'invoice-template.md')

    editGlossaryTermInPad(
      folder,
      'Timeout',
      'Updated wait.',
      undefined,
      servedLinks,
      '2-retry-limit.md',
    )
    deleteGlossaryTermFromPad(folder, 'Timeout', servedLinks, 'invoice-template.md')

    expect(folder.read((pad) => pad.readGlossaryTerms())).toStrictEqual([
      {
        slug: 'retry-limit--timeout',
        term: 'Timeout',
        scope: 'pages/retry-limit.md',
        aliases: [],
        definition: 'Updated wait.',
        time,
      },
    ])
  })
})
