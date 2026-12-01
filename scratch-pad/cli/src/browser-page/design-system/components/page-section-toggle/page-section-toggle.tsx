import { Icon } from '../icon/icon'
import './page-section-toggle.css'

interface PageSectionToggleProps {
  // The level of the heading, which decides the height of the button so that it stays on the
  // first line of the title
  readonly level: number
  // The title of the section, which the label of the button names
  readonly title: string
  // Whether the section is on the page. A button with aria-expanded tells a screen reader that the
  // title controls the blocks below it.
  readonly open: boolean
  readonly onToggle: (open: boolean) => void
}

// The control at the right edge of a title, which collapses the section below the title. The title
// itself doesn't collapse the section, because a click on the title of a section that has changed
// marks that section as read.
export function PageSectionToggle({ level, title, open, onToggle }: PageSectionToggleProps) {
  return (
    <button
      type="button"
      className="page-section-toggle"
      data-level={level}
      data-open={open}
      aria-expanded={open}
      aria-label={`${open ? 'Collapse' : 'Expand'} ${title}`}
      onClick={() => onToggle(!open)}
    >
      <Icon name="chevron" />
    </button>
  )
}
