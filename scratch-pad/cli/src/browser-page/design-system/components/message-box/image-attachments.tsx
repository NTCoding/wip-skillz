import {
  useRef,
  useState,
  type ClipboardEvent,
  type DragEvent,
  type Dispatch,
  type ReactNode,
  type SetStateAction,
} from 'react'
import { useImageUploads, type ImageUploads } from '../../image-uploads-context'
import { IconButton } from '../icon-button/icon-button'

// The image types that the server saves, which are the types of a screenshot and of a photo
const imageTypes = ['image/png', 'image/jpeg', 'image/webp', 'image/gif', 'image/avif']

const refusedFileProblem = 'Only a PNG, JPEG, WebP, GIF or AVIF image can be added.'

class UnshowableImageError extends Error {
  constructor() {
    super('The server didn’t return an image that can be shown.')
  }
}

interface Attachment {
  // The reference that the message shows the image with, like images/comment-4f2a9c1b.png
  readonly reference: string
  readonly address: string
  readonly alt: string
}

// What a message box needs from the images that Nick adds to a message. A box that doesn't take
// images has the empty version of each part, so the box doesn't have to ask whether it takes images.
interface ImageAttachments {
  // One Markdown line for each image, which the message ends with
  readonly lines: readonly string[]
  // Whether an image is still being saved, which a message must wait for
  readonly uploading: boolean
  readonly clear: () => void
  // Whether the box has the picture button, which a box that is empty and that can't be cancelled
  // shows without any other button
  readonly offersImages: boolean
  readonly dropTarget: {
    readonly onDragOver?: (event: DragEvent) => void
    readonly onDragLeave?: (event: DragEvent) => void
    readonly onDrop?: (event: DragEvent) => void
  }
  readonly dragging: boolean
  readonly onPaste: ((event: ClipboardEvent<HTMLTextAreaElement>) => void) | undefined
  readonly previews: ReactNode
  readonly status: ReactNode
  readonly pictureButton: ReactNode
}

const noImages: ImageAttachments = {
  lines: [],
  uploading: false,
  clear: () => undefined,
  offersImages: false,
  dropTarget: {},
  dragging: false,
  onPaste: undefined,
  previews: null,
  status: null,
  pictureButton: null,
}

// The text that says what an image is. It's the name of the file without its extension, like
// failure-screen, and it can't have a bracket because a bracket would end the text in the Markdown.
function altOf(file: File): string {
  const name = file.name
    .replaceAll(/\.[^.]*$/gu, '')
    .replaceAll(/[[\]\n]/gu, ' ')
    .trim()
  return name === '' ? 'image' : name
}

interface AttachmentState {
  readonly setAttachments: Dispatch<SetStateAction<readonly Attachment[]>>
  readonly setUploading: Dispatch<SetStateAction<number>>
  readonly onProblem: (problem: string | undefined) => void
}

async function attach(
  file: File,
  uploads: ImageUploads,
  { setAttachments, setUploading, onProblem }: AttachmentState,
  problemOf: (error: unknown) => string,
): Promise<void> {
  setUploading((count) => count + 1)
  try {
    const reference = await uploads.upload(file)
    const address = uploads.addressOf(reference)
    if (address === undefined) {
      throw new UnshowableImageError()
    }
    setAttachments((current) => [...current, { reference, address, alt: altOf(file) }])
  } catch (error: unknown) {
    onProblem(problemOf(error))
  } finally {
    setUploading((count) => count - 1)
  }
}

function Previews(props: {
  readonly attachments: readonly Attachment[]
  readonly onRemove: (reference: string) => void
}) {
  return (
    props.attachments.length > 0 && (
      <ul className="message-box__images" aria-label="Images in the message">
        {props.attachments.map((entry) => (
          <li key={entry.reference} className="message-box__image">
            <img src={entry.address} alt={entry.alt} />
            <span className="message-box__remove">
              <IconButton
                icon="close"
                label={`Remove ${entry.alt}`}
                onClick={() => props.onRemove(entry.reference)}
              />
            </span>
          </li>
        ))}
      </ul>
    )
  )
}

function PictureButton({ onFiles }: { readonly onFiles: (files: readonly File[]) => void }) {
  const fileInput = useRef<HTMLInputElement>(null)
  return (
    <span className="message-box__attach">
      <input
        ref={fileInput}
        type="file"
        className="message-box__file"
        aria-label="Image file"
        accept={imageTypes.join(',')}
        multiple
        tabIndex={-1}
        onChange={(event) => {
          onFiles(Array.from(event.target.files ?? []))
          event.target.value = ''
        }}
      />
      <IconButton icon="image" label="Add an image" onClick={() => fileInput.current?.click()} />
    </span>
  )
}

// A drag of text onto the field is left to the browser. Only a drag of files is taken.
function carriesFiles(event: DragEvent): boolean {
  return event.dataTransfer.types.includes('Files')
}

function dropTargetOf(
  onFiles: (files: readonly File[]) => void,
  setDragging: (dragging: boolean) => void,
): ImageAttachments['dropTarget'] {
  return {
    onDragOver: (event) => {
      if (carriesFiles(event)) {
        event.preventDefault()
        setDragging(true)
      }
    },
    // The pointer moving from the box onto its field also leaves the box, which isn't the end of
    // the drag.
    onDragLeave: (event) => {
      if (!(
        event.relatedTarget instanceof Node && event.currentTarget.contains(event.relatedTarget)
      )) {
        setDragging(false)
      }
    },
    onDrop: (event) => {
      if (carriesFiles(event)) {
        event.preventDefault()
        setDragging(false)
        onFiles(Array.from(event.dataTransfer.files))
      }
    },
  }
}

// The images that Nick adds to a message, by choosing a file, by dropping it on the box or by
// pasting a screenshot. An image is saved on the server as soon as Nick adds it, so the message only
// has to say which files it shows. A box that doesn't take images, or a page that has no server to
// save them on, like an export, gets noImages.
export function useImageAttachments(
  enabled: boolean,
  onProblem: (problem: string | undefined) => void,
  problemOf: (error: unknown) => string,
): ImageAttachments {
  const uploads = useImageUploads()
  const [attachments, setAttachments] = useState<readonly Attachment[]>([])
  const [uploading, setUploading] = useState(0)
  const [dragging, setDragging] = useState(false)
  if (!enabled || uploads === undefined) {
    return noImages
  }
  const state = { setAttachments, setUploading, onProblem }
  const onFiles = (files: readonly File[]): void => {
    const images = files.filter((file) => imageTypes.includes(file.type))
    onProblem(images.length === files.length ? undefined : refusedFileProblem)
    images.forEach((image) => {
      void attach(image, uploads, state, problemOf)
    })
  }
  return {
    lines: attachments.map((entry) => `![${entry.alt}](${entry.reference})`),
    uploading: uploading > 0,
    clear: () => setAttachments([]),
    offersImages: true,
    dropTarget: dropTargetOf(onFiles, setDragging),
    dragging,
    onPaste: (event) => {
      if (event.clipboardData.files.length > 0) {
        event.preventDefault()
        onFiles(Array.from(event.clipboardData.files))
      }
    },
    previews: (
      <Previews
        attachments={attachments}
        onRemove={(reference) =>
          setAttachments((current) => current.filter((entry) => entry.reference !== reference))
        }
      />
    ),
    status: uploading > 0 && (
      <p className="message-box__status" role="status">
        Adding the image…
      </p>
    ),
    pictureButton: <PictureButton onFiles={onFiles} />,
  }
}
