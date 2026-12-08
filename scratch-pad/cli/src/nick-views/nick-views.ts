import { readyDecisionPages } from '../decision-pages/ready-decision-pages'
import { type Answer, type DecisionAnswer } from '../decisions/decision-answer'
import { type DecisionLogEntry } from '../decisions/decision-log'
import { isSentBack, type DecisionReview } from '../decisions/decision-review'
import { nickInbox } from '../nick-inbox/nick-inbox'
import { imageAddress, type ImageFile } from '../pad-images/pad-images'
import {
  type QueuedComment,
  type QueuedDecision,
  type QueuedQuestionnaire,
  type QueuedReply,
} from '../outbox/outbox'
import { isUnderNumber, pageFileOf, parentNumberOf, type PageFile } from '../pages/page-files'
import { existingPage, findPage, pageTitle } from '../pages/page-markdown'
import { searchResultsOf, type SearchResult } from '../pages/page-search'
import { type PageSummary, type WaitingForNick } from '../pages/page-text'
import { type QuestionnaireAnswer } from '../questionnaire-pages/questionnaire-answer'
import { questionnairePageBlockName } from '../questionnaire-pages/questionnaire-page'
import { readyQuestionnairePages } from '../questionnaire-pages/ready-questionnaire-pages'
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
import { type ScratchPadFolder } from '../scratch-pad-folder/scratch-pad-folder'
import { type Thread } from '../threads/thread'
import {
  currentPosition,
  positionedThread,
  type PositionedThread,
  type ThreadPosition,
} from '../threads/thread-position'
import {
  openQuestionnaireEntries,
  viewedQuestionnaireOf,
  type OpenQuestionnaire,
  type ViewedQuestionnaire,
} from './questionnaire-views'

interface DecisionOnPage extends DecisionBlock {
  readonly answer: Answer | undefined
  // The rounds of changes that Nick has requested on the decision, oldest first
  readonly reviews: readonly DecisionReview[]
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

interface ViewedPage {
  readonly page: string
  readonly title: string | undefined
  readonly html: string
  readonly headings: readonly Heading[]
  readonly links: readonly PageLink[]
  readonly decisions: readonly DecisionOnPage[]
  readonly questionnaire: ViewedQuestionnaire | undefined
}

interface NickInboxItems {
  readonly threads: readonly PositionedThread[]
  readonly decisions: readonly UnansweredDecision[]
  readonly questionnaires: readonly OpenQuestionnaire[]
}

type QueuedItemOnPage =
  | (QueuedComment & { readonly position: ThreadPosition })
  | QueuedReply
  | QueuedDecision
  | QueuedQuestionnaire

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

const draftQuestionnaireMarker = new RegExp(
  `^:::${questionnairePageBlockName}[ \\t]+(q-[1-9]\\d*)`,
  'mu',
)

function isDraftQuestionnaireLines(
  lines: readonly string[],
  readyQuestionnaires: ReadonlySet<string>,
): boolean {
  const id = draftQuestionnaireMarker.exec(lines.join('\n'))?.[1]
  return id !== undefined && !readyQuestionnaires.has(id)
}

export function pageSummaries(folder: ScratchPadFolder): PageSummary[] {
  const openThreads = folder
    .read((pad) => pad.readThreads())
    .filter((thread) => thread.waitsFor !== 'nobody')
  const inbox = nickInboxItems(folder)
  const readyQuestionnaires = readyQuestionnairePages(folder)
  const files = pageFilesOnce(folder.pageFiles())
  const waitingOn = (pages: readonly string[]): WaitingForNick => ({
    decisions:
      inbox.decisions.filter((decision) => pages.includes(decision.page)).length +
      inbox.questionnaires.filter((questionnaire) => pages.includes(questionnaire.page)).length,
    replies: inbox.threads.filter((thread) => pages.some((page) => page === thread.page)).length,
  })
  return files.map((file) => {
    const lines = folder.readPageLines(file.page)
    const draftQuestionnaire = isDraftQuestionnaireLines(lines, readyQuestionnaires)
    const pagesUnder = files.filter((other) => isUnderNumber(other.number, file.number))
    return {
      page: file.page,
      file: file.file,
      number: file.number,
      parent: parentOf(file, files),
      title: pageTitle(lines),
      description: draftQuestionnaire ? undefined : pageDescription(lines.join('\n')),
      headings: draftQuestionnaire ? [] : shownHeadings(file.page, pageHeadings(lines.join('\n'))),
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
  readonly readyQuestionnaires: ReadonlySet<string>
  readonly answers: readonly DecisionAnswer[]
  readonly reviews: readonly DecisionReview[]
  readonly questionnaireAnswers: readonly QuestionnaireAnswer[]
}

function padData(folder: ScratchPadFolder): PadData {
  return {
    ready: readyDecisionPages(folder),
    readyQuestionnaires: readyQuestionnairePages(folder),
    ...folder.read((pad) => ({
      answers: pad.readDecisionAnswers(),
      reviews: pad.readDecisionReviews(),
      questionnaireAnswers: pad.readQuestionnaireAnswers(),
    })),
  }
}

export function viewPage(
  folder: ScratchPadFolder,
  requested: string,
  imageAddressOf: PageImageAddress = (file) => imageAddress(folder.name, file),
): ViewedPage {
  const page = findPage(folder.pages(), requested, folder.name)
  return pageView(folder, page, padData(folder), imageAddressOf)
}

// The view of every page from one read of pad.db, for a command that renders the whole scratch pad
export function viewPages(
  folder: ScratchPadFolder,
  requested: readonly string[],
  imageAddressOf: PageImageAddress,
): ViewedPage[] {
  const data = padData(folder)
  return requested.map((page) => pageView(folder, page, data, imageAddressOf))
}

function pageView(
  folder: ScratchPadFolder,
  page: string,
  data: PadData,
  imageAddressOf?: PageImageAddress,
): ViewedPage {
  const rendered = renderedPage(folder, page, data.ready, data.readyQuestionnaires, imageAddressOf)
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
    questionnaire: viewedQuestionnaireOf(rendered, data.questionnaireAnswers),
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
  const views = folder.pages().map((page) => ({ page, view: pageView(folder, page, data) }))
  const decisions = views.flatMap(({ page, view }) =>
    view.decisions.flatMap((decision): OpenDecision[] =>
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
  const questionnaires = openQuestionnaireEntries(views)
  return {
    threads: withPositions(folder, nickInbox(folder.read((pad) => pad.readThreads()))),
    decisions: askedItems(folder, decisions, 'decision-asked', (pad) =>
      pad.readDecisionAnswers().map((answer) => answer.id),
    ).map((decision) => ({
      ...decision,
      context:
        decision.context === undefined
          ? undefined
          : contextSummary(decision.context, decision.page),
    })),
    questionnaires: askedItems(folder, questionnaires, 'questionnaire-asked', (pad) =>
      pad.readQuestionnaireAnswers().map((answer) => answer.id),
    ),
  }
}

function askedItemIds(
  pad: PadDb,
  kind: 'decision-asked' | 'questionnaire-asked',
  answeredIds: (pad: PadDb) => readonly string[],
): Set<string | undefined> {
  return new Set([
    ...pad
      .readEvents()
      .filter((event) => event.kind === kind)
      .map((event) => event.item),
    ...answeredIds(pad),
  ])
}

// The time of a decision or questionnaire is the time of its *-asked event. The server records that
// event the first time that it finds the item on a saved page.
function askedItems<T extends { readonly id: string; readonly page: string }>(
  folder: ScratchPadFolder,
  items: readonly T[],
  kind: 'decision-asked' | 'questionnaire-asked',
  answeredIds: (pad: PadDb) => readonly string[],
): (T & { readonly time: string })[] {
  const asked = new Map(
    folder
      .read((pad) => pad.readEvents())
      .filter((event) => event.kind === kind)
      .map((event) => [event.item, event.time]),
  )
  const timed = items.map((item) => ({
    ...item,
    time: asked.get(item.id) ?? folder.pageChangedTime(item.page),
  }))
  const missing = timed.filter((item) => !asked.has(item.id))
  if (missing.length > 0) {
    folder.change((pad) => {
      const known = askedItemIds(pad, kind, answeredIds)
      missing
        .filter((item) => !known.has(item.id))
        .forEach((item) =>
          pad.appendEvent({
            time: item.time,
            kind,
            by: 'agent',
            item: item.id,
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

// The results are in the order of the pages in the sidebar, and in the order of the lines in each
// page.
export function searchPages(folder: ScratchPadFolder, query: string): SearchResult[] {
  const ready = readyDecisionPages(folder)
  const readyQuestionnaires = readyQuestionnairePages(folder)
  return searchResultsOf(
    folder.pages().map((page) => {
      const lines = folder.readPageLines(page)
      const rendered = renderedPage(folder, page, ready, readyQuestionnaires)
      const draftQuestionnaire = rendered.draft && rendered.questionnairePage !== undefined
      return {
        page,
        title: pageTitle(lines),
        markdown: draftQuestionnaire ? '' : lines.join('\n'),
        headings: rendered.headings,
      }
    }),
    query,
  )
}

function renderedPage(
  folder: ScratchPadFolder,
  page: string,
  ready: ReadonlySet<string>,
  readyQuestionnaires: ReadonlySet<string>,
  imageAddressOf?: PageImageAddress,
): RenderedPage {
  return renderPage({
    page,
    markdown: folder.readPageLines(page).join('\n'),
    readCustomFile: (file) => folder.readCustomFile(file),
    imageAddress: imageAddressOf,
    readyDecisionPages: ready,
    readyQuestionnairePages: readyQuestionnaires,
  })
}
