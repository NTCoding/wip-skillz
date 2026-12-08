import { selectAgentInbox, type AgentInboxSelection } from '../agent-inbox/agent-inbox'
import { agentInboxText } from '../agent-inbox/agent-inbox-text'
import { type ItemType } from '../items/item-id'
import { nickInboxItems } from '../nick-views/nick-views'
import { itemWithId } from '../progress-tracker/progress-tracker'
import { type ItemLinks } from '../item-links/item-links'
import { type PadDb } from '../scratch-pad-folder/pad-db'
import { type ScratchPadFolder } from '../scratch-pad-folder/scratch-pad-folder'
import { statusText } from '../status/status-text'
import { type Thread } from '../threads/thread'
import { brokenDecisionPageLines } from './decision-page-commands'
import { brokenQuestionnairePageLines } from './questionnaire-page-commands'

interface InboxRequest {
  readonly types: readonly ItemType[]
  readonly includeSeen: boolean
}

export function readAgentInbox(
  folder: ScratchPadFolder,
  request: InboxRequest,
  links: ItemLinks,
): string {
  const selection = folder.change((pad) => {
    const selected = selectFromPadDb(pad, request)
    recordAsPrinted(pad, selected)
    return selected
  })
  return printedInboxText(folder, selection, request.includeSeen, links)
}

export function selectFromPadDb(pad: PadDb, request: InboxRequest): AgentInboxSelection {
  return selectAgentInbox({
    threads: pad.readThreads(),
    decisions: pad.readDecisionAnswers(),
    reviews: pad.readDecisionReviews(),
    questionnaires: pad.readQuestionnaireAnswers(),
    tracker: pad.readProgressTracker(),
    events: pad.readEvents(),
    lastPrinted: pad.readLastPrintedEvents(),
    types: request.types,
    includeSeen: request.includeSeen,
  })
}

export function recordAsPrinted(pad: PadDb, selected: AgentInboxSelection): void {
  pad.writeLastPrintedEvents(selected.lastPrinted)
  printedThreads(selected).forEach((thread) => pad.markThreadRead(thread))
}

function printedThreads(selected: AgentInboxSelection): Thread[] {
  return selected.printed.flatMap((item) => (item.kind === 'thread' ? [item.thread] : []))
}

export function printedInboxText(
  folder: ScratchPadFolder,
  selection: AgentInboxSelection,
  includeSeen: boolean,
  links: ItemLinks,
): string {
  return [
    agentInboxText(selection, {
      links,
      includeSeen,
      readPage: (page) => folder.readPage(page),
      readTask: (id) =>
        itemWithId(
          folder.read((pad) => pad.readProgressTracker()),
          id,
        ),
    }),
    ...brokenDecisionPageLines(folder),
    ...brokenQuestionnairePageLines(folder),
  ].join('\n')
}

export function scratchPadStatus(folder: ScratchPadFolder, links: ItemLinks): string {
  const nickInbox = nickInboxItems(folder)
  return folder.read((pad) =>
    statusText({
      padPath: folder.path,
      links,
      tracker: pad.readProgressTracker(),
      threads: pad.readThreads(),
      decisions: pad.readDecisionAnswers(),
      reviews: pad.readDecisionReviews(),
      questionnaires: pad.readQuestionnaireAnswers(),
      events: pad.readEvents(),
      lastPrinted: pad.readLastPrintedEvents(),
      nickInbox,
    }),
  )
}
