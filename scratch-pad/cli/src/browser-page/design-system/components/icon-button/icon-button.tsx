import { type Ref } from 'react'
import { Icon, type IconName } from '../icon/icon'
import './icon-button.css'

interface IconButtonProps {
  readonly icon: IconName
  readonly label: string
  readonly onClick: () => void
  readonly pressed?: boolean
  // A button that opens a panel names the kind of panel in popup, and expanded says whether the
  // panel is open.
  readonly popup?: 'dialog' | undefined
  readonly expanded?: boolean | undefined
  readonly tone?: 'page' | 'code'
  readonly ref?: Ref<HTMLButtonElement>
}

export function IconButton({
  icon,
  label,
  onClick,
  pressed,
  popup,
  expanded,
  tone = 'page',
  ref,
}: IconButtonProps) {
  return (
    <button
      ref={ref}
      type="button"
      className={`icon-button icon-button--${tone}`}
      aria-label={label}
      title={label}
      aria-pressed={pressed}
      aria-haspopup={popup}
      aria-expanded={expanded}
      onClick={() => onClick()}
    >
      <Icon name={icon} />
    </button>
  )
}
