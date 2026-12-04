import { join } from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'
import { commentAndGrammarNoteAndDecision } from '../agent-commands/agent-commands-fixtures'
import { removeTemporaryHomes } from '../scratch-pad-folder/scratch-pad-folder-fixtures'
import { type Environment } from '../scratch-pads-home/scratch-pads-home'
import { environmentWithScratchPad, runScratchPad } from './command-line-fixtures'

afterEach(() => {
  removeTemporaryHomes()
})

function environmentWithItems() {
  return environmentWithScratchPad(commentAndGrammarNoteAndDecision)
}

// The folder of the scratch pad of the environment, which is where an export goes unless --out
// names another file.
function padFolder(environment: ReturnType<typeof environmentWithItems>): string {
  return join(environment.SCRATCH_PADS_HOME, environment.SCRATCH_PAD)
}

async function output(
  argv: readonly string[],
  environment: Environment = environmentWithItems(),
): Promise<string> {
  const result = await runScratchPad(argv, environment)
  return `${result.stdout}${result.stderr}`
}

describe('the export command', () => {
  it('export prints the file that --out names when the scratch pad is exported', async () => {
    const environment = environmentWithItems()
    const file = join(environment.SCRATCH_PADS_HOME, 'export-job.html')

    expect(await output(['export', '--out', file], environment)).toBe(
      `exported 1 page to ${file}\n`,
    )
  })

  it('export writes export.html in the scratch pad when --out isn’t given', async () => {
    const environment = environmentWithItems()

    expect(await output(['export'], environment)).toBe(
      `exported 1 page to ${padFolder(environment)}/export.html\n`,
    )
  })

  it('export --page writes the page beside export.html', async () => {
    const environment = environmentWithItems()

    expect(await output(['export', '--page', 'index.md'], environment)).toBe(
      `exported 1 page to ${padFolder(environment)}/index.html\n`,
    )
  })

  it('export --page --format markdown writes the Markdown of the page', async () => {
    const environment = environmentWithItems()

    expect(
      await output(['export', '--page', 'index.md', '--format', 'markdown'], environment),
    ).toBe(`exported 1 page to ${padFolder(environment)}/index.md\n`)
  })

  it('export --format markdown prints the option that it needs when --page isn’t given', async () => {
    expect(await output(['export', '--format', 'markdown'])).toBe(
      '--format markdown writes the Markdown of one page, so it needs --page. Usage: scratch-pad export [--page <page>] [--format <html|markdown>] [--out <file>]\n',
    )
  })
})
