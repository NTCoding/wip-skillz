import { mkdirSync, writeFileSync } from 'node:fs'
import { basename, dirname, join, resolve } from 'node:path'
import { fileOfPage } from '../browser-page/pad-paths'
import { countedNoun } from '../counted-noun'
import { type ExportFormat } from '../command-line/command-words'
import { imageDataAddress, type ImageFile } from '../pad-images/pad-images'
import { exportedBrowserPageHtml } from '../local-server/browser-page'
import { type BrowserPageBundle } from '../local-server/browser-page-bundle'
import { pageSummaries, viewPage, viewPages } from '../nick-views/nick-views'
import { progressTrackerOf } from '../nick-views/progress-tracker-of'
import { branchOf } from '../pages/page-branch'
import { findPage, pageTitle } from '../pages/page-markdown'
import { ScratchPadError } from '../scratch-pad-error'
import { type ScratchPadFolder } from '../scratch-pad-folder/scratch-pad-folder'

const exportFile = 'export.html'

function pageFileName(folder: ScratchPadFolder, page: string): string {
  return basename(folder.readPage(page).file).replace(/\.md$/u, '')
}

// The exported page sits beside export.html in the scratch pad, so the Markdown of a page can't
// overwrite the page that it comes from.
function pageExportPath(folder: ScratchPadFolder, page: string, format: ExportFormat): string {
  const extension = format === 'markdown' ? 'md' : 'html'
  return join(folder.path, `${pageFileName(folder, page)}.${extension}`)
}

export class ExportNotWrittenError extends ScratchPadError {
  constructor(path: string, error: unknown) {
    super(
      `The export can't be written to ${path} (${String(error)}). Pick another file with --out <file>.`,
    )
  }
}

// The Markdown of the whole scratch pad is more than one file, so --format markdown names a page.
export class PageNeededForMarkdownError extends ScratchPadError {
  constructor(usage: string) {
    super(
      `--format markdown writes the Markdown of one page, so it needs --page. Usage: scratch-pad ${usage}`,
    )
  }
}

interface ExportOptions {
  readonly out: string | undefined
  readonly bundle: BrowserPageBundle
}

interface PageExportOptions extends ExportOptions {
  readonly page: string
  readonly format: ExportFormat
}

// A reader opens the export from the disk, where there isn't a server to ask for a file. So the
// export carries the bytes of each image, and an image that isn't in the pad stays a link that the
// reader can't open.
function exportedImageAddress(folder: ScratchPadFolder): (file: ImageFile) => string {
  return (file) => {
    const bytes = folder.readImageFile(file.path)
    return bytes === undefined ? file.path : imageDataAddress(file, bytes)
  }
}

function writeExport(path: string, text: string): void {
  try {
    mkdirSync(dirname(path), { recursive: true })
    writeFileSync(path, text)
  } catch (error) {
    throw new ExportNotWrittenError(path, error)
  }
}

// The comments, the tasks, the decisions and the views of the pad belong to the scratch pad rather
// than to a page, so an export leaves all of them out and a reader only gets the pages.
function exportedData(
  folder: ScratchPadFolder,
  pages: ReturnType<typeof pageSummaries>,
  viewedPages: ReturnType<typeof viewPages>,
) {
  return {
    pages,
    viewedPages,
    threads: [],
    // The title of the tracker names the scratch pad, but a task would link a reader away from the
    // pages, so the tracker has no tasks.
    progressTracker: { ...progressTrackerOf(folder), tasks: [] },
    decisionLog: [],
    decisions: { open: [], reviews: [] },
    improvements: { improvements: [], notes: [] },
  }
}

export function exportScratchPad(folder: ScratchPadFolder, options: ExportOptions): string {
  const pages = pageSummaries(folder)
  const html = exportedBrowserPageHtml({
    padName: folder.name,
    title: progressTrackerOf(folder).title,
    openingPage: undefined,
    data: exportedData(
      folder,
      pages,
      viewPages(
        folder,
        pages.map((summary) => summary.page),
        exportedImageAddress(folder),
        'left-out',
      ),
    ),
    bundle: options.bundle,
  })
  const path = options.out === undefined ? join(folder.path, exportFile) : resolve(options.out)
  writeExport(path, html)
  return `exported ${countedNoun(pages.length, 'page')} to ${path}`
}

function pageExportHtml(folder: ScratchPadFolder, page: string, bundle: BrowserPageBundle): string {
  return exportedBrowserPageHtml({
    padName: folder.name,
    title: pageTitle(folder.readPageLines(page)) ?? folder.name,
    openingPage: fileOfPage(page),
    data: exportedData(folder, branchOf(pageSummaries(folder), page), [
      viewPage(folder, page, exportedImageAddress(folder), 'left-out'),
    ]),
    bundle,
  })
}

export function exportPage(folder: ScratchPadFolder, options: PageExportOptions): string {
  const page = findPage(folder.pages(), options.page, folder.name)
  const path =
    options.out === undefined ? pageExportPath(folder, page, options.format) : resolve(options.out)
  const text =
    options.format === 'markdown'
      ? folder.readPageLines(page).join('\n')
      : pageExportHtml(folder, page, options.bundle)
  writeExport(path, text)
  return `exported ${countedNoun(1, 'page')} to ${path}`
}
