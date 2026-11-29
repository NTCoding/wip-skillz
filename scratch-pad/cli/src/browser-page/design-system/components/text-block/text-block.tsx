import { type ReactNode } from 'react'
import './text-block.css'

interface TextBlockProps {
  readonly children: ReactNode
}

// A preview of Markdown, in its own box. The header holds the preview icon and the name of the
// type, so the block reads as a preview rather than as text on the page. The header is a figcaption
// so that the text of the block leaves the label out, in the same way as the bar of a code block.
// The server builds the same text from the Markdown of the block.
export function TextBlock({ children }: TextBlockProps) {
  return (
    <figure className="text-block">
      <figcaption className="text-block__header">
        <svg className="text-block__icon" viewBox="0 0 16 16" aria-hidden="true" focusable="false">
          <path d="M1 8s2.5-4.5 7-4.5S15 8 15 8s-2.5 4.5-7 4.5S1 8 1 8Z" />
          <circle cx="8" cy="8" r="2" />
        </svg>
        <span className="text-block__type">Markdown</span>
      </figcaption>
      <div className="text-block__body">{children}</div>
    </figure>
  )
}
