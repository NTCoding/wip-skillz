import { existsSync, readdirSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { itemsWaitingForAgent } from '../agent-inbox/agent-inbox'
import { type ScratchPadEvent } from '../events/scratch-pad-event'
import { ScratchPadFolder } from '../scratch-pad-folder/scratch-pad-folder'
import { scratchPadNames } from './scratch-pads-home'

// One scratch pad as the home page lists it: when it was created, when it last changed and how many
// items wait in its inbox for the agent.
interface PadSummary {
  readonly name: string
  // An ISO time
  readonly created: string
  // An ISO time
  readonly updated: string
  readonly inbox: number
}

interface FolderTimes {
  readonly created: string
  readonly updated: string
}

const createdKind = 'scratch-pad-created'

export function padSummaries(home: string): PadSummary[] {
  return scratchPadNames(home).map((name) => padSummary(join(home, name), name))
}

// A folder without a pad database, or with one that can't be read, still appears in the list with
// the times of its files and an empty inbox. The page reports the problem when Nick opens the pad.
export function padSummary(path: string, name: string): PadSummary {
  const folder = new ScratchPadFolder(path)
  const files = folderTimes(folder)
  try {
    const pad = folder.read((database) => ({
      created: createdTime(database.readEvents()) ?? files.created,
      changed: changedTime(database.readEvents()) ?? files.created,
      inbox: itemsWaitingForAgent(
        database.readThreads(),
        database.readDecisionAnswers(),
        database.readDecisionReviews(),
      ).length,
    }))
    const updated = pad.changed > files.updated ? pad.changed : files.updated
    return { name, created: pad.created, updated, inbox: pad.inbox }
  } catch {
    return { name, ...files, inbox: 0 }
  }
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
