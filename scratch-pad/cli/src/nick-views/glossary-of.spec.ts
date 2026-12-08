import { mkdirSync } from 'node:fs'
import { join } from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'
import { addGlossaryTerm } from '../agent-commands/glossary-commands'
import { unservedLinks } from '../item-links/item-links-fixtures'
import {
  exportJobScratchPad,
  freezeClockAt,
  removeTemporaryHomes,
  temporaryHome,
  writeFileInPad,
} from '../scratch-pad-folder/scratch-pad-folder-fixtures'
import { glossaryOf } from './glossary-of'

const time = '2026-03-14T09:30:00.000Z'

freezeClockAt(time)

afterEach(() => {
  removeTemporaryHomes()
})

describe('glossaryOf', () => {
  it('returns an empty list when no glossary terms exist', () => {
    expect(glossaryOf(exportJobScratchPad(temporaryHome()))).toStrictEqual({ terms: [] })
  })

  it('sorts terms alphabetically and renders Markdown definitions with page links', () => {
    const folder = exportJobScratchPad(temporaryHome())
    writeFileInPad(folder, 'pages/1-retry-limit.md', '# Retry limit\n\nUp to 5 retries.\n')
    addGlossaryTerm(
      folder,
      'Tax number',
      'Shown on each invoice. See [the retry limit](retry-limit.md).',
      ['VAT ID'],
      unservedLinks,
      'retry-limit.md',
    )
    addGlossaryTerm(folder, 'CSV', 'Comma-separated values.', [], unservedLinks)

    expect(glossaryOf(folder)).toStrictEqual({
      terms: [
        {
          slug: 'csv',
          term: 'CSV',
          scope: undefined,
          aliases: [],
          definition: 'Comma-separated values.',
          html: '<p data-lines="1-1">Comma-separated values.</p>\n',
          links: [],
          time,
        },
        {
          slug: 'retry-limit--tax-number',
          term: 'Tax number',
          scope: 'pages/retry-limit.md',
          aliases: ['VAT ID'],
          definition: 'Shown on each invoice. See [the retry limit](retry-limit.md).',
          html: '<p data-lines="1-1">Shown on each invoice. See <a href="retry-limit.md">the retry limit</a>.</p>\n',
          links: [
            {
              kind: 'page',
              href: 'retry-limit.md',
              page: 'pages/retry-limit.md',
              headingId: undefined,
              line: 1,
            },
          ],
          time,
        },
      ],
    })
  })

  it('reads custom HTML block files referenced from a glossary definition', () => {
    const folder = exportJobScratchPad(temporaryHome())
    mkdirSync(join(folder.path, 'custom'), { recursive: true })
    writeFileInPad(folder, 'custom/box.html', '<p>Custom diagram</p>')
    addGlossaryTerm(folder, 'CSV', ':::html file=custom/box.html\n:::', [], unservedLinks)

    expect(glossaryOf(folder).terms[0]?.html).toContain('<p>Custom diagram</p>')
  })
})
