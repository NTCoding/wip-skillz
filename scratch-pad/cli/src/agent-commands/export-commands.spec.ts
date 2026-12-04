import { mkdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'
import { exportedPadData } from '../browser-page/api-responses'
import {
  exportJobScratchPad,
  removeTemporaryHomes,
  temporaryHome,
  writeFileInPad,
} from '../scratch-pad-folder/scratch-pad-folder-fixtures'
import { type ScratchPadFolder } from '../scratch-pad-folder/scratch-pad-folder'
import { commentAndGrammarNoteAndDecision } from './agent-commands-fixtures'
import { ExportNotWrittenError, exportPage, exportScratchPad } from './export-commands'
import { addTaskToTracker } from './progress-tracker-commands'
import { UnknownPageError } from '../pages/page-markdown'

const bundle = { script: 'startBrowserPage()', stylesheet: '.page{color:var(--text)}' }

afterEach(() => {
  removeTemporaryHomes()
})

function exportedData(html: string): unknown {
  const json =
    /<script type="application\/json" id="scratch-pad-export"[^>]*>(.*?)<\/script>/su.exec(
      html,
    )?.[1]
  return JSON.parse(json ?? 'null')
}

function scratchPadWithTwoPages(): ScratchPadFolder {
  const folder = exportJobScratchPad(temporaryHome())
  writeFileInPad(
    folder,
    'pages/retry-policy.md',
    '# Retry policy\n\nEach retry waits 30 seconds.\n',
  )
  commentAndGrammarNoteAndDecision(folder)
  return folder
}

describe('exportScratchPad', () => {
  it('writes export.html in the scratch pad and prints the counts when --out isn’t given', () => {
    const folder = scratchPadWithTwoPages()
    const path = join(folder.path, 'export.html')

    expect(exportScratchPad(folder, { out: undefined, bundle })).toBe(`exported 2 pages to ${path}`)
    expect(readFileSync(path, 'utf8')).toContain('<title>Export job</title>')
  })

  it('writes every page of the scratch pad in the data of the export', () => {
    const folder = scratchPadWithTwoPages()
    exportScratchPad(folder, { out: undefined, bundle })
    const data = exportedPadData.parse(
      exportedData(readFileSync(join(folder.path, 'export.html'), 'utf8')),
    )

    expect(data.pages).toHaveLength(2)
    expect(data.viewedPages.map((page) => page.title)).toStrictEqual(['Export job', 'Retry policy'])
  })

  it('leaves the comments and the tasks of the pad out of the data of the export', () => {
    const folder = scratchPadWithTwoPages()
    addTaskToTracker(folder, 'Write the retry policy')
    exportScratchPad(folder, { out: undefined, bundle })
    const data = exportedPadData.parse(
      exportedData(readFileSync(join(folder.path, 'export.html'), 'utf8')),
    )

    expect(data.threads).toStrictEqual([])
    expect(data.progressTracker.tasks).toStrictEqual([])
    expect(data.progressTracker.title).toBe('Export job')
  })

  it('leaves the decisions and the views of the pad out of the data of the export', () => {
    const folder = scratchPadWithTwoPages()
    exportScratchPad(folder, { out: undefined, bundle })
    const data = exportedPadData.parse(
      exportedData(readFileSync(join(folder.path, 'export.html'), 'utf8')),
    )

    expect(data.decisionLog).toStrictEqual([])
    expect(data.decisions).toStrictEqual({ open: [], reviews: [] })
    expect(data.improvements).toStrictEqual({ improvements: [], notes: [] })
  })

  it('leaves the decision block out of the HTML of each page of the export', () => {
    const folder = scratchPadWithTwoPages()
    writeFileInPad(
      folder,
      'pages/retry-policy.md',
      [
        '# Retry policy',
        '',
        '## Will the export retry?',
        '',
        ':::decision d-1',
        'proposal: Retry 8 times.',
        'alternative: Retry 5 times.',
        'pick: proposal',
        ':::',
        '',
      ].join('\n'),
    )
    exportScratchPad(folder, { out: undefined, bundle })
    const data = exportedPadData.parse(
      exportedData(readFileSync(join(folder.path, 'export.html'), 'utf8')),
    )

    expect(data.viewedPages.map((page) => page.html).join('')).not.toContain('data-decision')
    expect(data.viewedPages.flatMap((page) => page.decisions)).toStrictEqual([])
  })

  it('carries the bytes of an image in the file, because a reader opens an export without a server', () => {
    const folder = scratchPadWithTwoPages()
    folder.writeImageFile('board.png', Buffer.from('the board'))
    writeFileInPad(
      folder,
      'pages/retry-policy.md',
      '# Retry policy\n\n![The board](images/board.png)\n',
    )

    exportScratchPad(folder, { out: undefined, bundle })
    const data = exportedPadData.parse(
      exportedData(readFileSync(join(folder.path, 'export.html'), 'utf8')),
    )

    expect(data.viewedPages.map((page) => page.html).join('')).toContain(
      'src="data:image/png;base64,dGhlIGJvYXJk"',
    )
  })

  it('leaves the path of an image that the images folder doesn’t have, so the reader sees that it is missing', () => {
    const folder = scratchPadWithTwoPages()
    writeFileInPad(
      folder,
      'pages/retry-policy.md',
      '# Retry policy\n\n![The board](images/board.png)\n',
    )

    exportScratchPad(folder, { out: undefined, bundle })
    const data = exportedPadData.parse(
      exportedData(readFileSync(join(folder.path, 'export.html'), 'utf8')),
    )

    expect(data.viewedPages.map((page) => page.html).join('')).toContain('src="images/board.png"')
  })

  it('writes the file that --out names and creates its folder when the folder doesn’t exist', () => {
    const folder = scratchPadWithTwoPages()
    const path = join(temporaryHome(), 'shared', 'retry-policy.html')

    expect(exportScratchPad(folder, { out: path, bundle })).toBe(`exported 2 pages to ${path}`)
    expect(readFileSync(path, 'utf8')).toContain(
      '<script type="module">startBrowserPage()</script>',
    )
  })

  it('throws ExportNotWrittenError when --out names a folder', () => {
    const folder = scratchPadWithTwoPages()
    const path = join(temporaryHome(), 'shared')
    mkdirSync(path)

    expect(() => exportScratchPad(folder, { out: path, bundle })).toThrow(ExportNotWrittenError)
    expect(() => exportScratchPad(folder, { out: path, bundle })).toThrow(
      `The export can't be written to ${path} (Error: EISDIR: illegal operation on a directory, open '${path}'). Pick another file with --out <file>.`,
    )
  })
})

describe('exportPage', () => {
  it('writes the HTML of one page beside export.html, with the pages above it and the page that the file opens', () => {
    const folder = scratchPadWithTwoPages()
    const path = join(folder.path, 'retry-policy.html')

    expect(
      exportPage(folder, { page: 'retry-policy.md', format: 'html', out: undefined, bundle }),
    ).toBe(`exported 1 page to ${path}`)
    const html = readFileSync(path, 'utf8')
    expect(html).toContain(
      '<script type="application/json" id="scratch-pad-export" data-opening-page="retry-policy.md">',
    )
    const data = exportedPadData.parse(exportedData(html))
    expect(data.pages.map((page) => page.title)).toStrictEqual(['Retry policy'])
    expect(data.viewedPages.map((page) => page.title)).toStrictEqual(['Retry policy'])
  })

  it('leaves the views of the scratch pad out of the data of a single page export', () => {
    const folder = scratchPadWithTwoPages()
    exportPage(folder, { page: 'retry-policy.md', format: 'html', out: undefined, bundle })
    const data = exportedPadData.parse(
      exportedData(readFileSync(join(folder.path, 'retry-policy.html'), 'utf8')),
    )

    expect(data.decisionLog).toStrictEqual([])
    expect(data.decisions).toStrictEqual({ open: [], reviews: [] })
    expect(data.improvements).toStrictEqual({ improvements: [], notes: [] })
  })

  it('leaves the comments of the page and the tasks of the scratch pad out of the data', () => {
    const folder = scratchPadWithTwoPages()
    addTaskToTracker(folder, 'Write the retry policy')
    exportPage(folder, { page: 'index.md', format: 'html', out: undefined, bundle })
    const data = exportedPadData.parse(
      exportedData(readFileSync(join(folder.path, 'index.html'), 'utf8')),
    )

    expect(data.threads).toStrictEqual([])
    expect(data.progressTracker.tasks).toStrictEqual([])
    expect(data.progressTracker.title).toBe('Export job')
  })

  it('writes the Markdown of the page when the format is markdown', () => {
    const folder = scratchPadWithTwoPages()
    const path = join(folder.path, 'retry-policy.md')

    expect(
      exportPage(folder, { page: 'retry-policy.md', format: 'markdown', out: undefined, bundle }),
    ).toBe(`exported 1 page to ${path}`)
    expect(readFileSync(path, 'utf8')).toBe('# Retry policy\n\nEach retry waits 30 seconds.\n')
  })

  it('writes the file that --out names and creates its folder', () => {
    const folder = scratchPadWithTwoPages()
    const path = join(temporaryHome(), 'shared', 'retry-policy.md')

    expect(
      exportPage(folder, { page: 'retry-policy.md', format: 'markdown', out: path, bundle }),
    ).toBe(`exported 1 page to ${path}`)
    expect(readFileSync(path, 'utf8')).toContain('# Retry policy')
  })

  it('names the file after the scratch pad when the page doesn’t have a title', () => {
    const folder = scratchPadWithTwoPages()
    writeFileInPad(folder, 'pages/untitled.md', 'This page has no heading.\n')
    const path = join(folder.path, 'untitled.html')

    expect(
      exportPage(folder, { page: 'untitled.md', format: 'html', out: undefined, bundle }),
    ).toBe(`exported 1 page to ${path}`)
    expect(readFileSync(path, 'utf8')).toContain(`<title>${folder.name}</title>`)
  })

  it('throws UnknownPageError when the scratch pad doesn’t have the page', () => {
    const folder = scratchPadWithTwoPages()

    expect(() =>
      exportPage(folder, { page: 'queue.md', format: 'markdown', out: undefined, bundle }),
    ).toThrow(UnknownPageError)
  })
})
