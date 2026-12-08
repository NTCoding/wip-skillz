import { useEffect, useRef, useState, type KeyboardEvent, type ReactNode } from 'react'
import { Button } from '../button/button'
import { type IconName } from '../icon/icon'
import { useImageAttachments } from './image-attachments'
import './message-box.css'

// The second submit is a quiet button before the main one, such as "Outbox" before "Send". The
// button shows its icon before buttonText, which is short so that the button fits in a narrow card.
// A screen reader reads out the label instead, like "Add to outbox". Enter always submits with the
// main button.
interface SecondSubmit {
  readonly label: string
  readonly buttonText: string
  readonly icon: IconName
  readonly onSubmit: (text: string) => Promise<void>
}

// The second submit of a box whose message can wait in the outbox, like a reply to a thread
export const addToOutbox: Omit<SecondSubmit, 'onSubmit'> = {
  label: 'Add to outbox',
  buttonText: 'Outbox',
  icon: 'plus',
}

interface MessageBoxProps {
  readonly label: string
  readonly submitLabel: string
  readonly onSubmit: (text: string) => Promise<void>
  readonly secondSubmit?: SecondSubmit | undefined
  readonly onCancel?: () => void
  readonly focusOnMount?: boolean
  readonly initialText?: string
  // Nick can add an image to the message by choosing a file, by dragging it onto the box or by
  // pasting a screenshot. The message then shows the image below its text.
  readonly images?: boolean
}

export function problemOf(error: unknown): string {
  return error instanceof Error ? error.message : 'The server didn’t accept the message.'
}

interface MessageBoxActionsProps {
  readonly submitLabel: string
  readonly secondSubmit: SecondSubmit | undefined
  readonly onCancel: (() => void) | undefined
  readonly pictureButton: ReactNode
  readonly showButtons: boolean
  readonly disabled: boolean
  readonly submit: (send?: (text: string) => Promise<void>) => Promise<void>
}

function MessageBoxActions(props: MessageBoxActionsProps) {
  const { submitLabel, secondSubmit, onCancel, showButtons, disabled, submit } = props
  return (
    <div className="message-box__actions">
      {props.pictureButton}
      {showButtons && onCancel !== undefined && <Button onClick={onCancel}>Cancel</Button>}
      {showButtons && secondSubmit !== undefined && (
        <Button
          label={secondSubmit.label}
          icon={secondSubmit.icon}
          onClick={() => {
            void submit(secondSubmit.onSubmit)
          }}
          disabled={disabled}
        >
          {secondSubmit.buttonText}
        </Button>
      )}
      {showButtons && (
        <Button
          variant="primary"
          icon={submitLabel === 'Outbox' ? 'plus' : undefined}
          onClick={() => {
            void submit()
          }}
          disabled={disabled}
        >
          {submitLabel}
        </Button>
      )}
    </div>
  )
}

// The text that is sent: what Nick wrote, then a line for each image
function sentText(message: string, imageLines: readonly string[]): string {
  return [message, ...imageLines].filter((part) => part !== '').join('\n\n')
}

export function MessageBox({
  label,
  submitLabel,
  onSubmit,
  secondSubmit,
  onCancel,
  focusOnMount = false,
  initialText = '',
  images = false,
}: MessageBoxProps) {
  const field = useRef<HTMLTextAreaElement>(null)
  const [text, setText] = useState(initialText)
  const [pending, setPending] = useState(false)
  const [problem, setProblem] = useState<string | undefined>(undefined)
  const pictures = useImageAttachments(images, setProblem, problemOf)
  useEffect(() => {
    if (focusOnMount) {
      field.current?.focus({ preventScroll: true })
      field.current?.setSelectionRange(initialText.length, initialText.length)
    }
  }, [focusOnMount, initialText])
  const message = text.trim()
  const hasContent = message !== '' || pictures.lines.length > 0
  const disabled = !hasContent || pictures.uploading || pending
  // A box that isn't empty or that can be cancelled has buttons to send the message. A box that
  // takes images has the button for an image besides.
  const showButtons = hasContent || onCancel !== undefined
  const submit = async (send = onSubmit): Promise<void> => {
    if (disabled) {
      return
    }
    setPending(true)
    setProblem(undefined)
    try {
      await send(sentText(message, pictures.lines))
      setText('')
      pictures.clear()
    } catch (error: unknown) {
      setProblem(problemOf(error))
    } finally {
      setPending(false)
    }
  }
  const handleKey = (event: KeyboardEvent<HTMLTextAreaElement>): void => {
    if (event.key === 'Enter' && !event.shiftKey) {
      event.preventDefault()
      void submit()
    }
    if (event.key === 'Escape' && onCancel !== undefined) {
      event.preventDefault()
      onCancel()
    }
  }
  return (
    <div
      className="message-box"
      data-dragging={pictures.dragging ? 'true' : undefined}
      {...pictures.dropTarget}
    >
      <textarea
        ref={field}
        className="message-box__field"
        aria-label={label}
        placeholder={label}
        rows={1}
        value={text}
        onChange={(event) => setText(event.target.value)}
        onKeyDown={handleKey}
        onPaste={pictures.onPaste}
      />
      {pictures.previews}
      {pictures.status}
      {problem !== undefined && (
        <p className="message-box__problem" role="alert">
          {problem}
        </p>
      )}
      {(showButtons || pictures.offersImages) && (
        <MessageBoxActions
          submitLabel={submitLabel}
          secondSubmit={secondSubmit}
          onCancel={onCancel}
          pictureButton={pictures.pictureButton}
          showButtons={showButtons}
          disabled={disabled}
          submit={submit}
        />
      )}
    </div>
  )
}
