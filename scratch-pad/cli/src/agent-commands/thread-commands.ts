import { countedNoun } from '../counted-noun'
import { followDecision } from '../decisions/decision-answer'
import { DecisionDoneError, isSentBack, reopenDecision } from '../decisions/decision-review'
import {
  decisionReviewHistoryLines,
  decisionReviewShowLines,
  decisionShowLines,
} from '../decisions/decision-text'
import { isQuestionnaireId, itemTypeOf } from '../items/item-id'
import {
  pageLink,
  taskLink,
  textWithLink,
  withLinksNote,
  type ItemLinks,
} from '../item-links/item-links'
import { itemWithId, type ProgressTracker } from '../progress-tracker/progress-tracker'
import { followQuestionnaire } from '../questionnaire-pages/questionnaire-answer'
import { questionnaireShowLines } from '../questionnaire-pages/questionnaire-text'
import { brokenPageLinesOf } from './decision-page-commands'
import { type PadDb } from '../scratch-pad-folder/pad-db'
import { type ScratchPadFolder } from '../scratch-pad-folder/scratch-pad-folder'
import { ScratchPadError } from '../scratch-pad-error'
import { addAgentMessage, finishNote, type Thread } from '../threads/thread'
import { unreadMessages } from '../threads/thread-reads'
import { taskThreadShowLines, threadShowLines } from '../threads/thread-text'

export class DecisionReplyError extends ScratchPadError {
  constructor(id: string) {
    super(
      `${id} is a decision, which can't be replied to. Change the page so that it follows Nick's answer. Then mark ${id} as done with the done command.`,
    )
  }
}

export class ReopenNotDecisionError extends ScratchPadError {
  constructor(id: string) {
    super(`${id} isn't a decision. Only a decision with changes requested can be reopened.`)
  }
}

export class QuestionnaireReplyError extends ScratchPadError {
  constructor(id: string) {
    super(
      `${id} is a questionnaire, which can't be replied to. Apply Nick's answers and mark ${id} as done with the done command.`,
    )
  }
}

// The agent has to answer every message of Nick, so a reply that would answer only an older one is
// refused. Reading the thread with show records the messages as read, so that a second reply works.
export class UnreadMessagesError extends ScratchPadError {
  constructor(id: string, count: number, padName: string) {
    super(
      `${id} has ${countedNoun(count, 'message')} from Nick that the agent hasn't read. Run "scratch-pad show ${id} --pad ${padName}" to read the whole thread, then reply again.`,
    )
  }
}

export function showItem(folder: ScratchPadFolder, id: string, links: ItemLinks): string {
  if (isQuestionnaireId(id)) {
    const questionnaire = folder.read((pad) => pad.readQuestionnaireAnswer(id))
    const page = folder.readPage(questionnaire.page)
    return withLinksNote(links, questionnaireShowLines(questionnaire, page.file, links).join('\n'))
  }
  if (itemTypeOf(id) === 'decision') {
    return withLinksNote(links, decisionLinesOf(folder, id, links).join('\n'))
  }
  const { thread, tracker } = showThread(folder, id)
  const lines =
    thread.page === undefined
      ? taskThreadShowLines(thread, itemWithId(tracker, thread.task), links)
      : threadShowLines(thread, folder.readPage(thread.page), links)
  return withLinksNote(links, lines.join('\n'))
}

// Showing a thread is how the agent reads it, so the whole thread counts as read afterwards.
function showThread(
  folder: ScratchPadFolder,
  id: string,
): { readonly thread: Thread; readonly tracker: ProgressTracker } {
  return folder.change((pad) => {
    const thread = pad.readThread(id)
    pad.markThreadRead(thread)
    return { thread, tracker: pad.readProgressTracker() }
  })
}

// The link of a thread on a task opens the thread on the progress tracker.
function threadLink(links: ItemLinks, thread: Thread): string | undefined {
  return thread.page === undefined
    ? taskLink(links, thread.id)
    : pageLink(links, thread.page, thread.id)
}

// A decision has the answer of Nick, its rounds of changes requested or both. The rounds of a
// reopened decision stay as history after Nick has answered the decision.
function decisionLinesOf(folder: ScratchPadFolder, id: string, links: ItemLinks): string[] {
  const { answered, rounds } = folder.read((pad) => ({
    answered: pad.readDecisionAnswers().find((decision) => decision.id === id),
    rounds: pad.readDecisionRounds(id),
  }))
  const newest = rounds.at(-1)
  if (answered === undefined && newest !== undefined) {
    return decisionReviewShowLines(newest, rounds, folder.readPage(newest.page).file, links)
  }
  const decision = folder.read((pad) => pad.readDecisionAnswer(id))
  const page = folder.readPage(decision.page)
  return [
    ...decisionShowLines(decision, page.file, links, page.lines),
    ...decisionReviewHistoryLines(rounds),
  ]
}

export function replyToThread(
  folder: ScratchPadFolder,
  id: string,
  text: string,
  links: ItemLinks,
): string {
  const time = new Date().toISOString()
  const thread = folder.change((pad) => {
    const read = readThreadToChange(pad, id)
    const unread = unreadMessages(read, pad.readThreadReads())
    if (unread.length > 0) {
      throw new UnreadMessagesError(read.id, unread.length, folder.name)
    }
    const replied = addAgentMessage(read, text, time)
    pad.writeThread(replied)
    pad.markThreadRead(replied)
    pad.appendEvent({ time, kind: 'thread-replied', by: 'agent', item: id })
    return replied
  })
  return textWithLink(links, `${id} now waits for Nick`, threadLink(links, thread))
}

export function finishItem(
  folder: ScratchPadFolder,
  id: string,
  outcome: string,
  links: ItemLinks,
): string {
  const time = new Date().toISOString()
  const page = folder.change((pad) => {
    if (isQuestionnaireId(id)) {
      const questionnaire = followQuestionnaire(pad.readQuestionnaireAnswer(id), outcome)
      pad.writeQuestionnaireAnswer(questionnaire)
      pad.appendEvent({ time, kind: 'questionnaire-followed', by: 'agent', item: id })
      return questionnaire.page
    }
    if (itemTypeOf(id) === 'decision') {
      if (isSentBack(pad.readDecisionRounds(id))) {
        throw new DecisionDoneError(id)
      }
      const decision = followDecision(pad.readDecisionAnswer(id), outcome)
      pad.writeDecisionAnswer(decision)
      pad.appendEvent({ time, kind: 'decision-followed', by: 'agent', item: id })
      return decision.page
    }
    const thread = finishNote(pad.readThread(id), outcome)
    pad.writeThread(thread)
    pad.appendEvent({ time, kind: 'note-done', by: 'agent', item: id })
    return thread.page
  })
  return textWithLink(links, `${id} is done`, pageLink(links, page, id))
}

export function reopenItem(
  folder: ScratchPadFolder,
  id: string,
  outcome: string,
  links: ItemLinks,
): string {
  if (isQuestionnaireId(id) || itemTypeOf(id) !== 'decision') {
    throw new ReopenNotDecisionError(id)
  }
  const time = new Date().toISOString()
  const page = folder.change((pad) => {
    const review = reopenDecision(id, pad.readDecisionRounds(id), outcome)
    pad.writeDecisionReview(review)
    pad.appendEvent({ time, kind: 'decision-reopened', by: 'agent', item: id })
    return review.page
  })
  return [
    textWithLink(links, `${id} is open again`, pageLink(links, page, id)),
    ...brokenPageLinesOf(folder, page),
  ].join('\n')
}

function readThreadToChange(pad: PadDb, id: string): Thread {
  if (isQuestionnaireId(id)) {
    throw new QuestionnaireReplyError(id)
  }
  if (itemTypeOf(id) === 'decision') {
    throw new DecisionReplyError(id)
  }
  return pad.readThread(id)
}
