import { mkdirSync, writeFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { countedNoun } from '../counted-noun'
import { imageDataAddress, type ImageFile } from '../pad-images/pad-images'
import { exportedBrowserPageHtml } from '../local-server/browser-page'
import { type BrowserPageBundle } from '../local-server/browser-page-bundle'
import { glossaryOf } from '../nick-views/glossary-of'
import { improvementsOf } from '../nick-views/improvements-of'
import {
  decisionLogOf,
  decisionsOfPad,
  pageSummaries,
  threadsOfPage,
  viewPages,
} from '../nick-views/nick-views'
import { progressTrackerOf } from '../nick-views/progress-tracker-of'
import { ScratchPadError } from '../scratch-pad-error'
import { type ScratchPadFolder } from '../scratch-pad-folder/scratch-pad-folder'

const exportFile = 'export.html'

export class ExportNotWrittenError extends ScratchPadError {
  constructor(path: string, error: unknown) {
    super(
      `The export can't be written to ${path} (${String(error)}). Pick another file with --out <file>.`,
    )
  }
}

interface ExportOptions {
  readonly out: string | undefined
  readonly bundle: BrowserPageBundle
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

export function exportScratchPad(folder: ScratchPadFolder, options: ExportOptions): string {
  const pages = pageSummaries(folder)
  const threads = pages.flatMap((summary) => threadsOfPage(folder, summary.page))
  const progressTracker = progressTrackerOf(folder)
  const html = exportedBrowserPageHtml({
    padName: folder.name,
    title: progressTracker.title,
    data: {
      pages,
      viewedPages: viewPages(
        folder,
        pages.map((summary) => summary.page),
        exportedImageAddress(folder),
      ),
      threads,
      progressTracker,
      decisionLog: decisionLogOf(folder),
      decisions: decisionsOfPad(folder),
      improvements: improvementsOf(folder),
      glossary: glossaryOf(folder),
    },
    bundle: options.bundle,
  })
  const path = options.out === undefined ? join(folder.path, exportFile) : resolve(options.out)
  try {
    mkdirSync(dirname(path), { recursive: true })
    writeFileSync(path, html)
  } catch (error) {
    throw new ExportNotWrittenError(path, error)
  }
  return `exported ${countedNoun(pages.length, 'page')} and ${countedNoun(threads.length, 'thread')} to ${path}`
}
