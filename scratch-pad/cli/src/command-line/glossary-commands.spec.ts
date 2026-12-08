import { afterEach, describe, expect, it } from 'vitest'
import { missingLinksText } from '../item-links/item-links-fixtures'
import {
  removeTemporaryHomes,
  writeFileInPad,
} from '../scratch-pad-folder/scratch-pad-folder-fixtures'
import { chooseScratchPad } from '../scratch-pads-home/scratch-pads-home'
import { environmentWithScratchPad, runScratchPad } from './command-line-fixtures'

afterEach(() => {
  removeTemporaryHomes()
})

describe('glossary commands', () => {
  it('lists an empty glossary when no terms have been defined', async () => {
    const environment = environmentWithScratchPad()

    expect(await runScratchPad(['glossary'], environment)).toStrictEqual({
      exitCode: 0,
      stdout: `There aren't any glossary terms yet.\n${missingLinksText}\n`,
      stderr: '',
    })
  })

  it('adds a term with --definition and --aliases and lists it', async () => {
    const environment = environmentWithScratchPad()

    const added = await runScratchPad(
      [
        'glossary',
        'add',
        'Tax',
        'number',
        '--definition',
        'VAT registration number.',
        '--aliases',
        'tax numbers, VAT ID',
      ],
      environment,
    )

    expect(added).toStrictEqual({
      exitCode: 0,
      stdout: `Tax number is added to the glossary\n${missingLinksText}\n`,
      stderr: '',
    })
    expect((await runScratchPad(['glossary'], environment)).stdout).toBe(
      `Tax number [tax-number] (aliases: tax numbers, VAT ID)\n${missingLinksText}\n`,
    )
  })

  it('adds a term reading its Markdown definition from standard input when --definition is omitted', async () => {
    const environment = environmentWithScratchPad()

    const added = await runScratchPad(['glossary', 'add', 'CSV'], environment, {
      readStandardInput: () => Promise.resolve('Comma-separated values.\n'),
    })

    expect(added.exitCode).toBe(0)
    const terms = chooseScratchPad(environment.SCRATCH_PADS_HOME, environment.SCRATCH_PAD).read(
      (pad) => pad.readGlossaryTerms(),
    )
    expect(terms.map((entry) => entry.definition)).toStrictEqual(['Comma-separated values.'])
  })

  it('edits a term from standard input preserving aliases when --aliases is omitted and replacing when given', async () => {
    const environment = environmentWithScratchPad()
    await runScratchPad(
      ['glossary', 'add', 'CSV', '--definition', 'Old.', '--aliases', 'CSV file'],
      environment,
    )

    await runScratchPad(['glossary', 'edit', 'csv'], environment, {
      readStandardInput: () => Promise.resolve('Updated from stdin.'),
    })
    await runScratchPad(
      ['glossary', 'edit', 'CSV', '--definition', 'Final.', '--aliases', ''],
      environment,
    )

    const terms = chooseScratchPad(environment.SCRATCH_PADS_HOME, environment.SCRATCH_PAD).read(
      (pad) => pad.readGlossaryTerms(),
    )
    expect(terms.map(({ definition, aliases }) => ({ definition, aliases }))).toStrictEqual([
      { definition: 'Final.', aliases: [] },
    ])
  })

  it('deletes a term and returns exit code 1 when deleting an unknown term', async () => {
    const environment = environmentWithScratchPad()
    await runScratchPad(['glossary', 'add', 'CSV', '--definition', 'File format.'], environment)

    expect(await runScratchPad(['glossary', 'delete', 'csv'], environment)).toStrictEqual({
      exitCode: 0,
      stdout: `CSV is deleted from the glossary\n${missingLinksText}\n`,
      stderr: '',
    })
    expect(await runScratchPad(['glossary', 'delete', 'csv'], environment)).toStrictEqual({
      exitCode: 1,
      stdout: '',
      stderr: 'There isn\'t any glossary term "csv" because the glossary is empty.\n',
    })
  })

  it('scopes, filters, edits and deletes glossary terms with --page', async () => {
    const environment = environmentWithScratchPad((folder) => {
      writeFileInPad(folder, 'pages/2-retry-limit.md', '# Retry limit\n')
    })

    await runScratchPad(
      ['glossary', 'add', '--page', '2-retry-limit.md', 'Timeout', '--definition', 'Storage wait.'],
      environment,
    )
    expect(
      (await runScratchPad(['glossary', '--page', 'retry-limit.md'], environment)).stdout,
    ).toBe(`Timeout [retry-limit--timeout] (pages/retry-limit.md)\n${missingLinksText}\n`)
    await runScratchPad(
      ['glossary', 'edit', 'Timeout', '--page', 'retry-limit.md', '--definition', 'Updated wait.'],
      environment,
    )
    expect(
      await runScratchPad(
        ['glossary', 'delete', 'Timeout', '--page', 'retry-limit.md'],
        environment,
      ),
    ).toStrictEqual({
      exitCode: 0,
      stdout: `Timeout is deleted from the glossary\n${missingLinksText}\n`,
      stderr: '',
    })
    expect(
      (await runScratchPad(['glossary', '--page', 'retry-limit.md'], environment)).stdout,
    ).toBe(`There aren't any glossary terms for pages/retry-limit.md yet.\n${missingLinksText}\n`)
  })
})
