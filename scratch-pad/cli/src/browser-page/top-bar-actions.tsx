import { useRef } from 'react'
import {
  DraftToggle,
  Inbox,
  Outbox,
  StatusPill,
  type InboxEntry,
  type Navigate,
  type OutboxEntry,
  type TopBarPanelHandle,
} from './design-system/design-system'
import { type PageReadMark } from './api-responses'
import { fileOfPage } from './browser-route'
import { type PageActions } from './page-with-threads'
import { useShortcutAction } from './shortcuts-context'

// The button after the name of the current page marks a new page as read and a read page as unread.
export function pageActionOf(actions: PageActions | undefined, mark: PageReadMark | undefined) {
  if (actions === undefined || mark === undefined) {
    return undefined
  }
  const file = fileOfPage(mark.page)
  return mark.state === 'new'
    ? { label: 'Mark as read', onClick: () => actions.markPageRead(file, mark.sections) }
    : { label: 'Mark as unread', onClick: () => actions.markPageUnread(file) }
}

interface TopBarActionsProps {
  readonly serverStopped: boolean
  readonly actions: PageActions | undefined
  readonly draftMode: boolean
  readonly onDraftModeChange: (enabled: boolean) => void
  readonly inboxEntries: readonly InboxEntry[]
  readonly outboxCount: number
  readonly outboxEntries: readonly OutboxEntry[]
  readonly outboxEditing: boolean
  readonly onNavigate: Navigate
}

export function TopBarActions({
  serverStopped,
  actions,
  draftMode,
  onDraftModeChange,
  ...props
}: TopBarActionsProps) {
  const showOutbox = draftMode || props.outboxCount > 0
  const inbox = useRef<TopBarPanelHandle>(null)
  const outbox = useRef<TopBarPanelHandle>(null)
  // The key sends every item in the Outbox, which is the button of the same panel.
  useShortcutAction(
    'send-outbox',
    actions === undefined
      ? undefined
      : () => {
          void actions.sendOutbox()
        },
  )
  // The other keys open the Inbox and the Outbox and put the focus in them, which a click on the
  // button does too. The Outbox is only in the top bar while draft mode is on or an item is in it,
  // so the key is left out of the panel while there's no Outbox to open.
  useShortcutAction('inbox', actions === undefined ? undefined : () => inbox.current?.open())
  useShortcutAction(
    'outbox',
    actions === undefined || !showOutbox ? undefined : () => outbox.current?.open(),
  )
  return (
    <>
      {serverStopped && (
        <StatusPill>The server has stopped. The page will update when it’s back.</StatusPill>
      )}
      {actions !== undefined && (
        <>
          <Inbox
            ref={inbox}
            entries={props.inboxEntries}
            onNavigate={props.onNavigate}
            onMarkDone={actions.markTaskDone}
          />
          {showOutbox && (
            <Outbox
              ref={outbox}
              count={props.outboxCount}
              entries={props.outboxEntries}
              editing={props.outboxEditing}
              onSendAll={actions.sendOutbox}
              onNavigate={props.onNavigate}
            />
          )}
          <DraftToggle enabled={draftMode} onChange={onDraftModeChange} />
        </>
      )}
    </>
  )
}
