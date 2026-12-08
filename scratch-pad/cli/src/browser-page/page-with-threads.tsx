import { useMemo, useRef, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import {
  type Answer,
  type PageReadMark,
  type QuestionResponse,
  type QueuedItem,
  type Thread,
  type ViewedPage,
} from './api-responses'
import {
  MarginLane,
  ReadingColumn,
  SelectionTools,
  type ImprovementEdit,
  type MarginItem,
  type ThreadKindName,
} from './design-system/design-system'
import {
  queuedCommentItems,
  queuedCommentsOnPage,
  queuedDecisionsOnPage,
  queuedQuestionnaireOnPage,
  type QueuedItemActions,
} from './queued-items'
import { anchorLinesOf, decisionMarginItems } from './answered-decision-items'
import {
  elementContextOf,
  type DecisionChangeRequests,
  type PageContext,
} from './page-element-context'
import { fileOfPage } from './browser-route'
import { changedSectionItems, usePageMarks, type ReadMarkActions } from './changed-section-items'
import { pageElements } from './page-block-elements'
import { answeredDecisions, parsedPageBody } from './page-elements'
import {
  anchoredInOpenSections,
  blocksOfPage,
  pageSectionsOf,
  sectionsToOpen,
} from './page-sections'
import { useCollapsedSections, type PageSectionState } from './page-section-state'
import { type PageAddress } from './current-section'
import { type NewThread } from './scratch-pad-connection'
import { type BlockSelection, type SelectedBlockText } from './selected-block'
import { useSelectionTools } from './selection-tools-state'
import { nextThreadAfter } from './next-thread'
import { useShortcutAction } from './shortcuts-context'
import { highlightedTexts, highlightsOf, type SearchMatchOnPage } from './text-highlights'
import { type ResolvedThreads } from './resolved-threads'
import { withTaskChips } from './task-references'
import { placeThreads, type PlacedThread } from './thread-anchors'
import {
  draftMarginItems,
  placedThreadItem,
  type ThreadCardActions,
  type ThreadDraftState,
} from './thread-margin-items'
import { isResolved } from './thread-state'

export interface PageActions extends QueuedItemActions, ReadMarkActions, DecisionChangeRequests {
  readonly startThread: (thread: NewThread) => Promise<Thread>
  readonly startTaskThread: (task: string, message: string) => Promise<Thread>
  readonly replyToThread: (id: string, message: string) => Promise<Thread>
  readonly resolveThread: (id: string) => Promise<Thread>
  readonly answerDecision: (id: string, page: string, answer: Answer) => Promise<void>
  readonly answerQuestionnaire: (
    id: string,
    page: string,
    answers: readonly QuestionResponse[],
  ) => Promise<void>
  readonly markTaskDone: (id: string) => Promise<void>
  readonly editImprovement: (number: number, edit: ImprovementEdit) => Promise<void>
  readonly deleteImprovement: (number: number) => Promise<void>
  readonly queueComment: (thread: NewThread) => Promise<void>
  readonly queueReply: (id: string, message: string) => Promise<void>
  readonly queueDecision: (id: string, page: string, answer: Answer) => Promise<void>
  readonly queueQuestionnaire: (
    id: string,
    page: string,
    answers: readonly QuestionResponse[],
  ) => Promise<void>
  readonly sendOutbox: () => Promise<void>
}

// When Nick goes to the address of a thread, for example from his Inbox, that thread becomes active.
interface PageWithThreadsProps {
  readonly page: ViewedPage
  readonly threads: readonly Thread[]
  // Every item in the outbox. The page shows the queued comments on this page and the queued
  // replies to the threads of this page.
  readonly outbox: readonly QueuedItem[]
  readonly context: PageContext
  readonly actions: PageActions | undefined
  readonly address: PageAddress
  // What the page shows under the last block of the agent's text, like the list of pages on the index page
  readonly end?: ReactNode
  // Whether Nick has read the page and which sections have changed since he read it. The export
  // doesn't have any read marks.
  readonly readMark?: PageReadMark | undefined
  readonly resolvedThreads: ResolvedThreads
  // The chips under the title for the tasks that the page is part of
  readonly taskChips?: ReactNode
  // The match that Nick has opened from the search, which is highlighted on the page
  readonly searchMatch?: SearchMatchOnPage | undefined
  readonly draftMode: boolean
}

type Draft = ThreadDraftState

function isBehind(loaded: Thread, posted: Thread): boolean {
  const resolvedByNick = isResolved(posted) && !isResolved(loaded)
  return (
    loaded.messages.length < posted.messages.length ||
    (loaded.messages.length === posted.messages.length && resolvedByNick)
  )
}

export function withPostedThreads(
  loaded: readonly Thread[],
  posted: ReadonlyMap<string, Thread>,
): Thread[] {
  const shown = loaded.map((thread) => {
    const mine = posted.get(thread.id)
    return mine !== undefined && isBehind(thread, mine) ? mine : thread
  })
  const added = [...posted.values()].filter(
    (thread) => !loaded.some((each) => each.id === thread.id),
  )
  return [...shown, ...added]
}

export function threadCardActions(
  actions: PageActions,
  id: string,
  remember: (thread: Thread) => void,
  queueReply = false,
): ThreadCardActions {
  return {
    onReply: queueReply
      ? (message) => actions.queueReply(id, message)
      : async (message) => remember(await actions.replyToThread(id, message)),
    replySubmitLabel: queueReply ? 'Outbox' : undefined,
    onResolve: async () => remember(await actions.resolveThread(id)),
  }
}

function newThreadOf(draft: Draft, page: string, message: string): NewThread {
  const { firstLine, lastLine, selectedText, prefix, suffix } = draft.selection
  return { type: draft.kind, page, firstLine, lastLine, selectedText, prefix, suffix, message }
}

// The heading of the section that the address points to. A link to a decision points to the
// decision rather than to the heading of its question.
function headingIdOf(page: ViewedPage, section: string | undefined): string | undefined {
  return page.decisions.find((decision) => decision.id === section)?.headingId ?? section
}

function useActiveThread(
  address: PageAddress,
): [string | undefined, (thread: string | undefined) => void] {
  const [active, setActive] = useState(address.section)
  const [followed, setFollowed] = useState(address)
  if (followed.navigations !== address.navigations) {
    setFollowed(address)
    setActive(address.section)
  }
  return [active, setActive]
}

function PageWithThreadsBody(
  elementContext: ReturnType<typeof elementContextOf>,
  body: ReturnType<typeof parsedPageBody>,
  highlighted: ReturnType<typeof highlightedTexts>,
  taskMarks: ReturnType<typeof withTaskChips>,
  answeredDecisionIds: ReadonlySet<string>,
  sectionState: PageSectionState,
) {
  return pageElements(
    elementContext,
    body,
    highlighted,
    taskMarks,
    answeredDecisionIds,
    sectionState,
  )
}

function nextThreadNavigator(
  context: PageContext,
  file: string,
  placed: readonly PlacedThread[],
  active: string | undefined,
): (() => void) | undefined {
  const nextThread = nextThreadAfter(
    placed.map(({ thread }) => thread),
    active,
  )
  return nextThread === undefined
    ? undefined
    : () => context.onNavigate(context.addresses.pageHref(file, nextThread.id))
}

function selectionToolsPortal(
  selected: SelectedBlockText | undefined,
  actions: PageActions | undefined,
  toolsHolder: { current: HTMLDivElement | null },
  onPick: (kind: ThreadKindName, selection: BlockSelection) => void,
  onLeave: () => void,
) {
  if (selected === undefined || actions === undefined) {
    return undefined
  }
  return createPortal(
    <div ref={toolsHolder}>
      <SelectionTools
        top={selected.top}
        centre={selected.centre}
        onPick={(kind) => onPick(kind, selected)}
        onLeave={onLeave}
      />
    </div>,
    document.body,
  )
}

function draftItemsOf(
  actions: PageActions | undefined,
  draft: Draft | undefined,
  draftMode: boolean,
  handlers: {
    readonly onSend: (actions: PageActions, currentDraft: Draft, message: string) => Promise<void>
    readonly onQueue: (actions: PageActions, currentDraft: Draft, message: string) => Promise<void>
    readonly onCancel: () => void
  },
) {
  if (actions === undefined) {
    return []
  }
  return draftMarginItems(draft, draftMode, {
    onSend: (currentDraft, message) => handlers.onSend(actions, currentDraft, message),
    onQueue: (currentDraft, message) => handlers.onQueue(actions, currentDraft, message),
    onCancel: handlers.onCancel,
  })
}

export function PageWithThreads(props: PageWithThreadsProps) {
  const { page, threads, context, actions } = props
  const pageText = useRef<HTMLElement>(null)
  const toolsHolder = useRef<HTMLDivElement>(null)
  const [selected, setSelected] = useSelectionTools(pageText, toolsHolder)
  const [draft, setDraft] = useState<Draft | undefined>(undefined)
  const [active, setActive] = useActiveThread(props.address)
  const [posted, setPosted] = useState<ReadonlyMap<string, Thread>>(new Map())
  const [choices, setChoices] = useState<ReadonlyMap<string, Answer>>(new Map())
  const [questionnaireAnswers, setQuestionnaireAnswers] = useState<
    ReadonlyMap<string, readonly QuestionResponse[]>
  >(new Map())
  const file = fileOfPage(page.page)
  const readMarks = usePageMarks(props.readMark, actions, file, setActive)
  const body = useMemo(() => parsedPageBody(page.html), [page.html])
  const sections = useMemo(() => pageSectionsOf(blocksOfPage(body)), [body])
  // A section inside a closed section isn't on the page, so a link to a section opens it and the
  // sections above it.
  const opening = sectionsToOpen(sections, headingIdOf(page, props.address.section))
  const {
    closed,
    toggle: changeSection,
    toggleAll,
  } = useCollapsedSections(sections, opening, body, props.address)
  useShortcutAction('collapse-all', toggleAll)
  const sectionState: PageSectionState = { closed, onToggle: changeSection }
  const shownThreads = useMemo(() => withPostedThreads(threads, posted), [threads, posted])
  const placed = useMemo(() => placeThreads(body, shownThreads), [body, shownThreads])
  // The key goes to the next thread that isn't resolved, which is the address that the Inbox links
  // to as well, so the card of the thread opens and the page scrolls to it.
  useShortcutAction('next-thread', nextThreadNavigator(context, file, placed, active))
  const placedQueued = useMemo(
    () => placeThreads(body, queuedCommentsOnPage(props.outbox, page.page)),
    [body, props.outbox, page.page],
  )
  // Only Nick's own resolve returns a resolved thread. In a wide reading column, the card of that
  // thread is hidden behind its marker afterwards.
  const remember = (thread: Thread): void => {
    setPosted((current) => new Map([...current, [thread.id, thread]]))
    if (thread.waitsFor === 'nobody') {
      props.resolvedThreads.resolvedByNick(thread)
    }
  }
  // Nick's Hide button puts the card of a resolved thread behind its marker in the same way as his
  // own resolve does. If the card is open below its text, it will be closed too, because the card
  // is only open there while its thread is active.
  const hide = (thread: Thread): void => {
    props.resolvedThreads.resolvedByNick(thread)
    if (thread.id === active) {
      setActive(undefined)
    }
  }
  const startDraft = (kind: ThreadKindName, selection: BlockSelection): void => {
    setDraft({ kind, selection })
    setSelected(undefined)
    document.getSelection()?.removeAllRanges()
  }
  const sendDraft = async (
    writing: PageActions,
    current: Draft,
    message: string,
  ): Promise<void> => {
    const thread = await writing.startThread(newThreadOf(current, page.page, message))
    remember(thread)
    setDraft(undefined)
    setActive(thread.id)
  }
  const queueDraft = async (writing: PageActions, current: Draft, message: string) => {
    await writing.queueComment(newThreadOf(current, page.page, message))
    setDraft(undefined)
  }
  const { draftMode } = props
  const queuedDecisions = queuedDecisionsOnPage(props.outbox, page.page, choices)
  const queuedQuestionnaire = queuedQuestionnaireOnPage(props.outbox, page.page)
  const elementContext = elementContextOf(
    context,
    page,
    queuedDecisions.answers,
    draftMode ? actions?.queueDecision : actions?.answerDecision,
    actions,
    {
      startDraft,
      answered: (id, choice) => {
        if (!draftMode) {
          setChoices((current) => new Map([...current, [id, choice]]))
        }
        setActive(id)
      },
      answeredQuestionnaire: (id, answers) => {
        if (!draftMode) {
          setQuestionnaireAnswers((current) => new Map([...current, [id, answers]]))
        }
      },
    },
    queuedDecisions.numbers,
    actions?.removeQueuedItem,
    {
      answers: questionnaireAnswers,
      answerQuestionnaire: draftMode ? actions?.queueQuestionnaire : actions?.answerQuestionnaire,
      queuedQuestionnaire,
      draftMode,
    },
  )
  const decisions = answeredDecisions(elementContext, body)
  const toggle = (key: string): void => {
    if (draft === undefined) {
      setActive(key === active ? undefined : key)
    }
  }
  const decisionItems = decisionMarginItems(
    decisions,
    draft === undefined ? active : undefined,
    toggle,
    actions?.removeQueuedItem,
  )
  const items: MarginItem[] = placed.map((placedThread) =>
    placedThreadItem(placedThread, decisions, {
      active,
      hasDraft: draft !== undefined,
      outbox: props.outbox,
      actions,
      cardActionsFor: (thread) =>
        actions === undefined
          ? undefined
          : threadCardActions(actions, thread.id, remember, draftMode && thread.type === 'comment'),
      resolvedThreads: props.resolvedThreads,
      hide,
      setActive,
      toggle,
    }),
  )
  const queuedItems = queuedCommentItems(
    placedQueued,
    actions,
    (blockLines) => anchorLinesOf(blockLines, decisions),
    { active, hasDraft: draft !== undefined, setActive, toggle },
  )
  const draftItems = draftItemsOf(actions, draft, draftMode, {
    onSend: sendDraft,
    onQueue: queueDraft,
    onCancel: () => setDraft(undefined),
  })
  const changedItems = changedSectionItems(props.readMark, actions, {
    body,
    active: draft === undefined ? active : undefined,
    toggle,
    problems: readMarks.problems,
  })
  const highlights = highlightsOf(placed, placedQueued, active, draft)
  const highlighted = highlightedTexts(body, highlights, props.searchMatch)
  return (
    <>
      <ReadingColumn
        textRef={pageText}
        end={props.end}
        margin={
          <MarginLane
            label="Comments and notes"
            items={anchoredInOpenSections(
              [...items, ...decisionItems, ...queuedItems, ...changedItems, ...draftItems],
              sections,
              closed,
            )}
            onClosePopup={draft === undefined ? () => setActive(undefined) : undefined}
          />
        }
      >
        {PageWithThreadsBody(
          elementContext,
          body,
          highlighted,
          withTaskChips(readMarks.marks, props.taskChips),
          new Set(decisions.map((decision) => decision.id)),
          sectionState,
        )}
      </ReadingColumn>
      {selectionToolsPortal(selected, actions, toolsHolder, startDraft, () =>
        setSelected(undefined),
      )}
    </>
  )
}
