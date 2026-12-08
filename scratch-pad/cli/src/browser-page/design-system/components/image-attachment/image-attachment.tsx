import { FullSizeView } from '../full-size-view/full-size-view'
import './image-attachment.css'

interface ImageAttachmentProps {
  readonly src: string
  readonly alt: string
}

// An image that Nick or the agent attached to a message. It's shown small, so a screenshot doesn't
// push the text of the thread out of the card. Nick presses the image to see it at full size.
export function ImageAttachment({ src, alt }: ImageAttachmentProps) {
  return (
    <FullSizeView label="image">
      {({ open, openFullSize }) =>
        open ? (
          <img className="image-attachment__full" src={src} alt={alt} />
        ) : (
          <button
            type="button"
            className="image-attachment"
            aria-label={`Open ${alt} at full size`}
            onClick={openFullSize}
          >
            <img className="image-attachment__thumbnail" src={src} alt="" />
          </button>
        )
      }
    </FullSizeView>
  )
}
