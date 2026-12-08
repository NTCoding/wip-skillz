import { existsSync, readdirSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { roundsWaitingForAgent } from '../decisions/decision-review'
import { type ScratchPadEvent } from '../events/scratch-pad-event'
import { nickInbox } from '../nick-inbox/nick-inbox'
import { trackerItems } from '../progress-tracker/progress-tracker'
import {
  questionnairePageBlockName,
  readyQuestionnairePageIds,
} from '../questionnaire-pages/questionnaire-page'
import { isDecision } from '../rendered-page/decision-block'
import { pageMarkdownParser } from '../rendered-page/page-markdown-parser'
import { type PadDb } from '../scratch-pad-folder/pad-db'
import { ScratchPadFolder } from '../scratch-pad-folder/scratch-pad-folder'
import { scratchPadNames } from './scratch-pads-home'

// One scratch pad as the home page lists it: when it was created, when it last changed, and how many
// items wait in it for Nick.
interface PadSummary {
  readonly name: string
  // An ISO time
  readonly created: string
  // An ISO time
  readonly updated: string
  readonly waiting: number
}

interface FolderTimes {
  readonly created: string
  readonly updated: string
}

// The decisions of a pad that Nick has answered, or that he sent back for the agent to change. Both
// are out of his hands, so neither waits for him.
interface Decided {
  readonly answered: readonly string[]
  readonly sentBack: readonly string[]
}

const createdKind = 'scratch-pad-created'

export function padSummaries(home: string): PadSummary[] {
  return scratchPadNames(home).map((name) => padSummary(join(home, name), name))
}

// A folder without a pad database, or with one that can't be read, still appears in the list with
// the times of its files and an empty count. The page reports the problem when Nick opens the pad.
export function padSummary(path: string, name: string): PadSummary {
  const folder = new ScratchPadFolder(path)
  const files = folderTimes(folder)
  try {
    const pad = folder.read((database) => {
      const events = database.readEvents()
      const threads = database.readThreads()
      return {
        created: createdTime(events) ?? files.created,
        changed: changedTime(events) ?? files.created,
        replies: nickInbox(threads).length,
        assigned: assignedToNick(database),
        decided: decidedDecisions(database),
        answeredQuestionnaires: new Set(
          database.readQuestionnaireAnswers().map((answer) => answer.id),
        ),
        readyQuestionnaires: readyQuestionnairePageIds(events),
      }
    })
    const updated = pad.changed > files.updated ? pad.changed : files.updated
    const waiting =
      pad.replies +
      pad.assigned +
      undecidedDecisions(folder, pad.decided) +
      unansweredQuestionnaires(folder, pad.readyQuestionnaires, pad.answeredQuestionnaires)
    return { name, created: pad.created, updated, waiting }
  } catch {
    return { name, ...files, waiting: 0 }
  }
}

// The tasks and the subtasks that are assigned to Nick and aren't done. The only assignee is Nick.
function assignedToNick(database: PadDb): number {
  return trackerItems(database.readProgressTracker()).filter(
    (item) => item.assignment !== undefined && item.state !== 'done',
  ).length
}

function decidedDecisions(database: PadDb): Decided {
  return {
    answered: database.readDecisionAnswers().map((answer) => answer.id),
    sentBack: roundsWaitingForAgent(database.readDecisionReviews()).map((review) => review.id),
  }
}

// The decisions that wait for Nick to decide them. They live in the Markdown of the pages rather
// than in the database, so this reads the pages of the pad. It runs outside the transaction of the
// pad database, because a page is a file rather than a row.
function undecidedDecisions(folder: ScratchPadFolder, decided: Decided): number {
  const outOfHisHands = new Set([...decided.answered, ...decided.sentBack])
  return decisionIdsIn(folder).filter((id) => !outOfHisHands.has(id)).length
}

// The ids of the decisions in the pages of the pad, in the order of the pages. The page is read
// rather than rendered, because the home page only needs the ids.
function unansweredQuestionnaires(
  folder: ScratchPadFolder,
  ready: ReadonlySet<string>,
  answered: ReadonlySet<string>,
): number {
  const pattern = new RegExp(`^:::${questionnairePageBlockName}[ \\t]+(q-[1-9]\\d*)`, 'mu')
  return folder.pages().filter((page) => {
    const id = pattern.exec(folder.readPageLines(page).join('\n'))?.[1]
    return id !== undefined && ready.has(id) && !answered.has(id)
  }).length
}

function decisionIdsIn(folder: ScratchPadFolder): string[] {
  return folder.pages().flatMap((page) =>
    pageMarkdownParser
      .parse(folder.readPageLines(page).join('\n'), {})
      .filter((token) => isDecision(token))
      .flatMap((token) => {
        const id = token.info.trim().split(/\s+/)[1]
        return id === undefined ? [] : [id]
      }),
  )
}

// The earliest time that the pad itself recorded is the time it was created. A pad that was created
// before the tool wrote that event doesn't have one, and the folder's birth time is used instead.
function createdTime(events: readonly ScratchPadEvent[]): string | undefined {
  return events.find((event) => event.kind === createdKind)?.time
}

// Every change to a pad writes an event, except for a page that the agent writes. The time of a
// page's file covers that case.
function changedTime(events: readonly ScratchPadEvent[]): string | undefined {
  return events
    .map((event) => event.time)
    .toSorted((first, second) => first.localeCompare(second))
    .at(-1)
}

// The folder's own time isn't used, because reading a pad creates the files of its database in the
// folder and that changes the time of the folder itself.
function folderTimes(folder: ScratchPadFolder): FolderTimes {
  const written = writtenFiles(folder).map((file) => statSync(file))
  const updated = written.reduce((latest, stat) => Math.max(latest, stat.mtimeMs), 0)
  return {
    created: statSync(folder.path).birthtime.toISOString(),
    updated: new Date(updated).toISOString(),
  }
}

function writtenFiles(folder: ScratchPadFolder): string[] {
  const custom = join(folder.path, 'custom')
  return [
    ...folder.pageFiles().map((file) => join(folder.path, file.file)),
    ...(existsSync(custom)
      ? readdirSync(custom)
          .filter((name) => name.endsWith('.html'))
          .map((name) => join(custom, name))
      : []),
  ]
}
