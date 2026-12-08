import { type DatabaseSync } from 'node:sqlite'
import { type AgentWait, type LastPrintedEvents } from '../agent-inbox/agent-inbox'
import { type DecisionAnswer } from '../decisions/decision-answer'
import { type DecisionLogEntry } from '../decisions/decision-log'
import { type DecisionReview } from '../decisions/decision-review'
import { type NewEvent, type ScratchPadEvent } from '../events/scratch-pad-event'
import { type GlossaryTerm } from '../glossary/glossary'
import { type Improvement, type NewImprovement } from '../improvements/improvements'
import {
  type NewQueuedItem,
  type QueuedComment,
  type QueuedItem,
  type QueuedReply,
} from '../outbox/outbox'
import { type ProgressTracker } from '../progress-tracker/progress-tracker'
import { type QuestionnaireAnswer } from '../questionnaire-pages/questionnaire-answer'
import { type ReadMarks, type SectionHash } from '../read-marks/read-marks'
import { type Thread } from '../threads/thread'
import { type ThreadReads } from '../threads/thread-reads'
import { StoredAgentInbox } from './stored-agent-inbox'
import { StoredAgentWait } from './stored-agent-wait'
import { StoredDecisionAnswers } from './stored-decision-answers'
import { StoredDecisionLog } from './stored-decision-log'
import { StoredDecisionReviews } from './stored-decision-reviews'
import { StoredEvents } from './stored-events'
import { StoredGlossary } from './stored-glossary'
import { StoredImprovements } from './stored-improvements'
import { StoredOutbox } from './stored-outbox'
import { StoredProgressTracker } from './stored-progress-tracker'
import { StoredQuestionnaireAnswers } from './stored-questionnaire-answers'
import { StoredReadMarks } from './stored-read-marks'
import { StoredThreadReads } from './stored-thread-reads'
import { StoredThreads } from './stored-threads'

export class PadDb {
  private readonly progressTracker: StoredProgressTracker
  private readonly threads: StoredThreads
  private readonly decisionAnswers: StoredDecisionAnswers
  private readonly decisionLog: StoredDecisionLog
  private readonly decisionReviews: StoredDecisionReviews
  private readonly improvements: StoredImprovements
  private readonly glossary: StoredGlossary
  private readonly outbox: StoredOutbox
  private readonly events: StoredEvents
  private readonly agentInbox: StoredAgentInbox
  private readonly agentWait: StoredAgentWait
  private readonly readMarks: StoredReadMarks
  private readonly threadReads: StoredThreadReads
  private readonly questionnaireAnswers: StoredQuestionnaireAnswers

  constructor(db: DatabaseSync, padName: string) {
    this.progressTracker = new StoredProgressTracker(db, padName)
    this.threads = new StoredThreads(db, padName)
    this.decisionAnswers = new StoredDecisionAnswers(db, padName)
    this.decisionLog = new StoredDecisionLog(db, padName)
    this.decisionReviews = new StoredDecisionReviews(db, padName)
    this.improvements = new StoredImprovements(db, padName)
    this.glossary = new StoredGlossary(db, padName)
    this.outbox = new StoredOutbox(db, padName)
    this.events = new StoredEvents(db, padName)
    this.agentInbox = new StoredAgentInbox(db, padName)
    this.agentWait = new StoredAgentWait(db, padName)
    this.readMarks = new StoredReadMarks(db, padName)
    this.threadReads = new StoredThreadReads(db, padName)
    this.questionnaireAnswers = new StoredQuestionnaireAnswers(db, padName)
  }

  readProgressTracker(): ProgressTracker {
    return this.progressTracker.read()
  }

  writeProgressTracker(tracker: ProgressTracker): void {
    this.progressTracker.write(tracker)
  }

  readThreads(): Thread[] {
    return this.threads.readAll()
  }

  readThread(id: string): Thread {
    return this.threads.read(id)
  }

  writeThread(thread: Thread): void {
    this.threads.write(thread)
  }

  readThreadReads(): ThreadReads {
    return this.threadReads.read()
  }

  markThreadRead(thread: Thread): void {
    this.threadReads.write(thread)
  }

  readDecisionAnswers(): DecisionAnswer[] {
    return this.decisionAnswers.readAll()
  }

  readDecisionAnswer(id: string): DecisionAnswer {
    return this.decisionAnswers.read(id)
  }

  writeDecisionAnswer(decision: DecisionAnswer): void {
    this.decisionAnswers.write(decision)
  }

  readQuestionnaireAnswers(): QuestionnaireAnswer[] {
    return this.questionnaireAnswers.readAll()
  }

  readQuestionnaireAnswer(id: string): QuestionnaireAnswer {
    return this.questionnaireAnswers.read(id)
  }

  writeQuestionnaireAnswer(questionnaire: QuestionnaireAnswer): void {
    this.questionnaireAnswers.write(questionnaire)
  }

  readDecisionReviews(): DecisionReview[] {
    return this.decisionReviews.readAll()
  }

  readDecisionRounds(id: string): DecisionReview[] {
    return this.decisionReviews.readRounds(id)
  }

  writeDecisionReview(review: DecisionReview): void {
    this.decisionReviews.write(review)
  }

  readEvents(): ScratchPadEvent[] {
    return this.events.read()
  }

  appendEvent(event: NewEvent): ScratchPadEvent {
    return this.events.append(event)
  }

  readDecisionLog(): DecisionLogEntry[] {
    return this.decisionLog.read()
  }

  saveDecisionLogEntry(entry: DecisionLogEntry): void {
    this.decisionLog.save(entry)
  }

  readImprovements(): Improvement[] {
    return this.improvements.read()
  }

  saveImprovement(improvement: NewImprovement): Improvement {
    return this.improvements.save(improvement)
  }

  updateImprovement(improvement: Improvement): void {
    this.improvements.update(improvement)
  }

  deleteImprovement(number: number): void {
    this.improvements.delete(number)
  }

  readGlossaryTerms(): GlossaryTerm[] {
    return this.glossary.read()
  }

  saveGlossaryTerm(term: GlossaryTerm): void {
    this.glossary.save(term)
  }

  updateGlossaryTerm(term: GlossaryTerm): void {
    this.glossary.update(term)
  }

  deleteGlossaryTerm(slug: string): void {
    this.glossary.delete(slug)
  }

  readOutbox(): QueuedItem[] {
    return this.outbox.read()
  }

  saveQueuedItem(item: NewQueuedItem): QueuedItem {
    return this.outbox.save(item)
  }

  updateQueuedItem(item: QueuedComment | QueuedReply): void {
    this.outbox.updateText(item)
  }

  deleteQueuedItem(number: number): void {
    this.outbox.delete(number)
  }

  readAgentWait(): AgentWait | undefined {
    return this.agentWait.read()
  }

  writeAgentWait(wait: AgentWait): void {
    this.agentWait.write(wait)
  }

  clearAgentWait(): void {
    this.agentWait.clear()
  }

  readLastPrintedEvents(): LastPrintedEvents {
    return this.agentInbox.readLastPrintedEvents()
  }

  writeLastPrintedEvents(lastPrinted: LastPrintedEvents): void {
    this.agentInbox.writeLastPrintedEvents(lastPrinted)
  }

  readReadMarks(): ReadMarks {
    return this.readMarks.read()
  }

  markPageRead(page: string, sections: readonly SectionHash[]): void {
    this.readMarks.markPageRead(page, sections)
  }

  markPageUnread(page: string): void {
    this.readMarks.markPageUnread(page)
  }

  markSectionRead(page: string, section: SectionHash): void {
    this.readMarks.markSectionRead(page, section)
  }
}
