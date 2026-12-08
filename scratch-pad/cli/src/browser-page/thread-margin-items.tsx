import { type QueuedItem, type Thread } from './api-responses'
import { anchorLinesOf } from './answered-decision-items'
import {
  MarginMarker,
  ThreadCard,
  ThreadDraft,
  threadKindLabels,
  type MarginItem,
  type ThreadKindName,
} from './design-system/design-system'
import { shownTime } from './message-time'
import { type AnsweredDecision } from './page-elements'
import { queuedItemMessage, queuedRepliesTo, type QueuedItemActions } from './queued-items'
import { type ResolvedThreads } from './resolved-threads'
import { type BlockSelection } from './selected-block'
import { type PlacedThread } from './thread-anchors'
import { threadStates } from './thread-state'

export interface ThreadDraftState {
  readonly kind: ThreadKindName
  readonly selection: BlockSelection
}

export interface ThreadCardActions {
  readonly onReply: (text: string) => Promise<void>
  readonly replySubmitLabel?: string | undefined
  readonly onResolve: () => Promise<void>
}

export function draftMarginItems(
  draft: ThreadDraftState | undefined,
  draftMode: boolean,
  handlers: {
    readonly onSend: (draft: ThreadDraftState, message: string) => Promise<void>
    readonly onQueue: (draft: ThreadDraftState, message: string) => Promise<void>
    readonly onCancel: () => void
  },
): MarginItem[] {
  if (draft === undefined) {
    return []
  }
  const queue = draftMode && draft.kind === 'comment'
  return [
    {
      key: 'draft',
      anchorLines: draft.selection.lines,
      content: (
        <ThreadDraft
          key={`${draft.kind} ${draft.selection.lines} ${draft.selection.selectedText}`}
          kind={draft.kind}
          selectedText={draft.selection.selectedText}
          submitLabel={queue ? 'Outbox' : undefined}
          onSend={(message) =>
            queue ? handlers.onQueue(draft, message) : handlers.onSend(draft, message)
          }
          onCancel={handlers.onCancel}
        />
      ),
      marker: undefined,
      popup: true,
    },
  ]
}

export function placedThreadItem(
  placedThread: PlacedThread,
  decisions: readonly AnsweredDecision[],
  options: {
    readonly active: string | undefined
    readonly hasDraft: boolean
    readonly outbox: readonly QueuedItem[]
    readonly actions: QueuedItemActions | undefined
    readonly cardActionsFor: (thread: Thread) => ThreadCardActions | undefined
    readonly resolvedThreads: ResolvedThreads
    readonly hide: (thread: Thread) => void
    readonly setActive: (id: string) => void
    readonly toggle: (key: string) => void
  },
): MarginItem {
  const { thread, blockLines, textChanged } = placedThread
  const { actions } = options
  const isThreadActive = thread.id === options.active
  const open = !options.hasDraft && isThreadActive
  const cardActions = options.cardActionsFor(thread)
  return {
    key: thread.id,
    anchorLines: anchorLinesOf(blockLines, decisions),
    content: (
      <ThreadCard
        id={thread.id}
        kind={thread.type}
        quote={thread.anchor}
        messages={thread.messages.map((message) => ({
          ...message,
          shownTime: shownTime(message.time),
        }))}
        state={threadStates[thread.waitsFor]}
        outcome={thread.outcome}
        textChanged={textChanged}
        active={isThreadActive}
        onActivate={() => options.setActive(thread.id)}
        {...(cardActions ?? {})}
        onHide={() => options.hide(thread)}
        outbox={
          actions === undefined
            ? undefined
            : queuedRepliesTo(options.outbox, thread.id).map((item) =>
                queuedItemMessage(actions, item, 'Reply'),
              )
        }
      />
    ),
    marker: (
      <MarginMarker
        label={`${threadKindLabels[thread.type]} ${thread.id}`}
        kind={thread.type}
        messages={thread.messages.length}
        open={open}
        onClick={() => options.toggle(thread.id)}
      />
    ),
    popup: open,
    behindMarker: options.resolvedThreads.behindMarker(thread),
  }
}
