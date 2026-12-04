import { readyDecisionPages } from '../decision-pages/ready-decision-pages'
import { type Answer, type DecisionAnswer } from '../decisions/decision-answer'
import { type DecisionLogEntry } from '../decisions/decision-log'
import { isSentBack, type DecisionReview } from '../decisions/decision-review'
import { nickInbox } from '../nick-inbox/nick-inbox'
import { imageAddress, type ImageFile } from '../pad-images/pad-images'
import { type QueuedComment, type QueuedDecision, type QueuedReply } from '../outbox/outbox'
import { isUnderNumber, pageFileOf, parentNumberOf, type PageFile } from '../pages/page-files'
import { existingPage, findPage, pageTitle } from '../pages/page-markdown'
import { searchResultsOf, type SearchResult } from '../pages/page-search'
import { type PageSummary, type WaitingForNick } from '../pages/page-text'
import {
  pageReadState,
  sectionTexts,
  type SectionHash,
  type SectionText,
} from '../read-marks/read-marks'
import { type DecisionBlock } from '../rendered-page/decision-block'
import { contextSummary, type ContextSummary } from '../rendered-page/decision-context'
import { shownHeadings } from '../rendered-page/index-page'
import { pageDescription } from '../rendered-page/page-description'
import { type Heading } from '../rendered-page/page-headings'
import { type PageLink } from '../rendered-page/page-links'
import { pageHeadings, renderPage, type RenderedPage } from '../rendered-page/rendered-page'
import { type PadDb } from '../scratch-pad-folder/pad-db'
import { renderedDetails } from './progress-tracker-of'
import { type ScratchPadFolder } from '../scratch-pad-folder/scratch-pad-folder'
import { type Thread } from '../threads/thread'
import {
  currentPosition,
  positionedThread,
  type PositionedThread,
  type ThreadPosition,
} from '../threads/thread-position'

interface DecisionOnPage extends DecisionBlock {
  readonly answer: Answer | undefined
  // The rounds of changes that Nick has requested on the decision, oldest first
  readonly reviews: readonly DecisionReview[]
}

interface ViewedPage {
  readonly page: string
  readonly title: string | undefined
  readonly html: string
  readonly headings: readonly Heading[]
  readonly links: readonly PageLink[]
  readonly decisions: readonly DecisionOnPage[]
}

interface UnansweredDecision {
  readonly page: string
  readonly id: string
  readonly line: number
  readonly question: string
  // The time of the decision's decision-asked event
  readonly time: string
  readonly context: ContextSummary | undefined
}

type OpenDecision = Omit<UnansweredDecision, 'time' | 'context'> & {
  readonly context: string | undefined
}

interface ImprovementOnTab {
  readonly number: number
  readonly time: string
  readonly title: string
  readonly details: string | undefined
  readonly html: string | undefined
  readonly links: readonly PageLink[]
}

interface NoteOnTab {
  readonly id: string
  readonly type: 'grammar' | 'improvement'
  readonly page: string
  readonly text: string
  readonly time: string
  readonly outcome: string | undefined
}

interface ImprovementsTab {
  readonly improvements: readonly ImprovementOnTab[]
  readonly notes: readonly NoteOnTab[]
}

interface NickInboxItems {
  readonly threads: readonly PositionedThread[]
  readonly decisions: readonly UnansweredDecision[]
}

type QueuedItemOnPage =
  (QueuedComment & { readonly position: ThreadPosition }) | QueuedReply | QueuedDecision

interface Outbox {
  readonly items: readonly QueuedItemOnPage[]
}

interface PageReadMark {
  readonly page: string
  readonly state: 'new' | 'read'
  // The time that the page's file was last written
  readonly changedTime: string
  // The hash of each section's text, which the browser posts back when Nick marks the page as read
  readonly sections: readonly SectionHash[]
  readonly changedSections: readonly SectionText[]
}

type ThreadOfPad = PositionedThread & { readonly resolvedTime: string | undefined }

export function pageSummaries(folder: ScratchPadFolder): PageSummary[] {
  const openThreads = folder
    .read((pad) => pad.readThreads())
    .filter((thread) => thread.waitsFor !== 'nobody')
  const inbox = nickInboxItems(folder)
  const files = pageFilesOnce(folder.pageFiles())
  const waitingOn = (pages: readonly string[]): WaitingForNick => ({
    decisions: inbox.decisions.filter((decision) => pages.includes(decision.page)).length,
    replies: inbox.threads.filter((thread) => pages.some((page) => page === thread.page)).length,
  })
  return files.map((file) => {
    const lines = folder.readPageLines(file.page)
    const pagesUnder = files.filter((other) => isUnderNumber(other.number, file.number))
    return {
      page: file.page,
      file: file.file,
      number: file.number,
      parent: parentOf(file, files),
      title: pageTitle(lines),
      description: pageDescription(lines.join('\n')),
      headings: shownHeadings(file.page, pageHeadings(lines.join('\n'))),
      openThreads: openThreads.filter((thread) => thread.page === file.page).length,
      waitingForNick: waitingOn([file.page]),
      waitingForNickWithSubPages: waitingOn([file, ...pagesUnder].map((each) => each.page)),
    }
  })
}

function pageFilesOnce(files: readonly PageFile[]): PageFile[] {
  return files.filter(
    (file, index) => files.findIndex((other) => other.page === file.page) === index,
  )
}

function parentOf(file: PageFile, files: readonly PageFile[]): string | undefined {
  const parentNumber = parentNumberOf(file.number)
  return parentNumber === undefined
    ? undefined
    : files.find((other) => other.number === parentNumber)?.page
}

// The address of each image, which the browser page and the export don't load in the same way
type PageImageAddress = (file: ImageFile) => string

// What pad.db says about the pages of a scratch pad. A request that renders every page reads this
// once, because a read of pad.db for each page is what made the Inbox slow.
interface PadData {
  readonly ready: ReadonlySet<string>
  readonly answers: readonly DecisionAnswer[]
  readonly reviews: readonly DecisionReview[]
}

function padData(folder: ScratchPadFolder): PadData {
  return {
    ready: readyDecisionPages(folder),
    ...folder.read((pad) => ({
      answers: pad.readDecisionAnswers(),
      reviews: pad.readDecisionReviews(),
    })),
  }
}

// An export of one page leaves the decisions out, because they belong to the scratch pad rather
// than to the page.
export function viewPage(
  folder: ScratchPadFolder,
  requested: string,
  imageAddressOf: PageImageAddress = (file) => imageAddress(folder.name, file),
  decisions: 'shown' | 'left-out' = 'shown',
): ViewedPage {
  const page = findPage(folder.pages(), requested, folder.name)
  return pageView(folder, page, padData(folder), imageAddressOf, decisions === 'shown')
}

// The view of every page from one read of pad.db, for a command that renders the whole scratch pad
export function viewPages(
  folder: ScratchPadFolder,
  requested: readonly string[],
  imageAddressOf: PageImageAddress,
  decisions: 'shown' | 'left-out' = 'shown',
): ViewedPage[] {
  const data = padData(folder)
  return requested.map((page) =>
    pageView(folder, page, data, imageAddressOf, decisions === 'shown'),
  )
}

function pageView(
  folder: ScratchPadFolder,
  page: string,
  data: PadData,
  imageAddressOf?: PageImageAddress,
  withDecisions = true,
): ViewedPage {
  const rendered = renderedPage(folder, page, data.ready, imageAddressOf, withDecisions)
  return {
    page,
    title: pageTitle(folder.readPageLines(page)),
    html: rendered.html,
    headings: rendered.headings,
    links: rendered.links,
    decisions: rendered.decisions.map((decision) => ({
      ...decision,
      answer: data.answers.find((answer) => answer.id === decision.id)?.answer,
      reviews: data.reviews.filter((review) => review.id === decision.id),
    })),
  }
}

// The agent can delete a page that still has threads. The threads of a deleted page are returned
// too, because Nick can still reply to them in the browser and edit the replies in his outbox.
export function threadsOfPage(folder: ScratchPadFolder, requested: string): PositionedThread[] {
  const page = existingPage(folder.pages(), requested) ?? pageFileOf(`pages/${requested}`).page
  return withPositions(
    folder,
    folder.read((pad) => pad.readThreads()).filter((thread) => thread.page === page),
  )
}

// A thread on a task doesn't have a position, because it isn't on a page.
export function withPositions(
  folder: ScratchPadFolder,
  threads: readonly Thread[],
): PositionedThread[] {
  const pages = [
    ...new Set(threads.flatMap((thread) => (thread.page === undefined ? [] : [thread.page]))),
  ]
  const markdowns = new Map(pages.map((page) => [page, folder.readPageLines(page).join('\n')]))
  return threads.map((thread) =>
    thread.page === undefined
      ? { ...thread, position: undefined }
      : positionedThread(thread, String(markdowns.get(thread.page))),
  )
}

export function nickInboxItems(folder: ScratchPadFolder): NickInboxItems {
  const data = padData(folder)
  const decisions = folder.pages().flatMap((page) =>
    pageView(folder, page, data).decisions.flatMap((decision): OpenDecision[] =>
      decision.answer === undefined &&
      !isSentBack(decision.reviews) &&
      decision.question !== undefined
        ? [
            {
              page,
              id: decision.id,
              line: decision.firstLine,
              question: decision.question,
              context: decision.context,
            },
          ]
        : [],
    ),
  )
  return {
    threads: withPositions(folder, nickInbox(folder.read((pad) => pad.readThreads()))),
    decisions: askedDecisions(folder, decisions).map((decision) => ({
      ...decision,
      context:
        decision.context === undefined
          ? undefined
          : contextSummary(decision.context, decision.page),
    })),
  }
}

function askedDecisionIds(pad: PadDb): Set<string | undefined> {
  return new Set([
    ...pad
      .readEvents()
      .filter((event) => event.kind === 'decision-asked')
      .map((event) => event.item),
    ...pad.readDecisionAnswers().map((answer) => answer.id),
  ])
}

// The time of a decision is the time of its decision-asked event. The server records that event the
// first time that it finds the decision on a saved page. The time of the event is the time that
// the page's file was last written, because the server might not read the page before the browser
// asks for the Inbox. That can be long after the agent wrote the page. A decision on an older
// scratch pad is recorded in the same way the first time that this version of the server finds the
// decision.
function askedDecisions(
  folder: ScratchPadFolder,
  decisions: readonly OpenDecision[],
): (OpenDecision & { readonly time: string })[] {
  const asked = new Map(
    folder
      .read((pad) => pad.readEvents())
      .filter((event) => event.kind === 'decision-asked')
      .map((event) => [event.item, event.time]),
  )
  const timed = decisions.map((decision) => ({
    ...decision,
    time: asked.get(decision.id) ?? folder.pageChangedTime(decision.page),
  }))
  const missing = timed.filter((decision) => !asked.has(decision.id))
  if (missing.length > 0) {
    // Another process can record the decision or Nick can answer it in the meantime. That's why
    // the ids are read again in the same transaction as the new events.
    folder.change((pad) => {
      const known = askedDecisionIds(pad)
      missing
        .filter((decision) => !known.has(decision.id))
        .forEach((decision) =>
          pad.appendEvent({
            time: decision.time,
            kind: 'decision-asked',
            by: 'agent',
            item: decision.id,
          }),
        )
    })
  }
  return timed
}

export function outboxOf(folder: ScratchPadFolder): Outbox {
  return {
    items: folder
      .read((pad) => pad.readOutbox())
      .map((item) =>
        item.kind === 'comment'
          ? {
              ...item,
              position: currentPosition(item.anchor, folder.readPageLines(item.page).join('\n')),
            }
          : item,
      ),
  }
}

// Every page is listed, including a sub page that the sidebar doesn't show. The hash of each
// section is the hash of the text that the browser shows, which the browser posts back when Nick
// marks the page or the section as read.
export function readMarksOf(folder: ScratchPadFolder): { readonly pages: PageReadMark[] } {
  const marks = folder.read((pad) => pad.readReadMarks())
  return {
    pages: folder.pages().map((page) => {
      const sections = sectionTexts(folder.readPageLines(page).join('\n'), page)
      const state = pageReadState(page, sections, marks)
      return {
        page,
        state: state.kind,
        changedTime: folder.pageChangedTime(page),
        sections: sections.map((section) => ({ id: section.id, hash: section.hash })),
        changedSections: state.kind === 'new' ? [] : state.changedSections,
      }
    }),
  }
}

// Every thread of the scratch pad, with the time that Nick last resolved it
export function threadsOfPad(folder: ScratchPadFolder): ThreadOfPad[] {
  const { threads, events } = folder.read((pad) => ({
    threads: pad.readThreads(),
    events: pad.readEvents(),
  }))
  return withPositions(folder, threads).map((thread) => ({
    ...thread,
    resolvedTime: events.findLast(
      (event) => event.kind === 'thread-resolved' && event.item === thread.id,
    )?.time,
  }))
}

export function decisionLogOf(folder: ScratchPadFolder): DecisionLogEntry[] {
  return folder.read((pad) => pad.readDecisionLog())
}

function decisionReviewsOf(folder: ScratchPadFolder): DecisionReview[] {
  return folder.read((pad) => pad.readDecisionReviews())
}

// The decisions on the Decisions page. The open decisions are the ones that wait for Nick. The
// reviews are every round of changes that Nick has requested, oldest first for each decision.
export function decisionsOfPad(folder: ScratchPadFolder): {
  readonly open: readonly UnansweredDecision[]
  readonly reviews: readonly DecisionReview[]
} {
  return { open: nickInboxItems(folder).decisions, reviews: decisionReviewsOf(folder) }
}

export function improvementsOf(folder: ScratchPadFolder): ImprovementsTab {
  const { improvements, threads } = folder.read((pad) => ({
    improvements: pad.readImprovements(),
    threads: pad.readThreads(),
  }))
  return {
    improvements: improvements.map((improvement) => {
      const details = renderedDetails(folder, improvement.details)
      return {
        number: improvement.number,
        time: improvement.time,
        title: improvement.title,
        details: improvement.details,
        html: details?.html,
        links: details?.links ?? [],
      }
    }),
    notes: threads.flatMap((thread) =>
      thread.type === 'comment'
        ? []
        : [
            {
              id: thread.id,
              type: thread.type,
              page: thread.page,
              text: thread.messages[0].text,
              time: thread.messages[0].time,
              outcome: thread.outcome,
            },
          ],
    ),
  }
}

// The results are in the order of the pages in the sidebar, and in the order of the lines in each
// page.
export function searchPages(folder: ScratchPadFolder, query: string): SearchResult[] {
  const ready = readyDecisionPages(folder)
  return searchResultsOf(
    folder.pages().map((page) => {
      const lines = folder.readPageLines(page)
      return {
        page,
        title: pageTitle(lines),
        markdown: lines.join('\n'),
        headings: renderedPage(folder, page, ready).headings,
      }
    }),
    query,
  )
}

function renderedPage(
  folder: ScratchPadFolder,
  page: string,
  ready: ReadonlySet<string>,
  imageAddressOf?: PageImageAddress,
  withDecisions = true,
): RenderedPage {
  return renderPage({
    page,
    markdown: folder.readPageLines(page).join('\n'),
    readCustomFile: (file) => folder.readCustomFile(file),
    imageAddress: imageAddressOf,
    readyDecisionPages: ready,
    withDecisions,
  })
}
