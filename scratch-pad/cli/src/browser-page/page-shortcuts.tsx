import { type PageSummary } from './api-responses'
import { fileOfPage, type PadAddresses } from './browser-route'
import { type Navigate } from './design-system/design-system'
import { neighbourPage } from './page-tree'
import { useShortcutAction } from './shortcuts-context'

interface PageShortcutsProps {
  readonly pages: readonly PageSummary[]
  readonly file: string | undefined
  readonly addresses: PadAddresses
  readonly onNavigate: Navigate
}

// The keys that step from a page to the page before or after it. It renders nothing, because it
// only registers the 2 steps with the shortcuts of the app, which is why it has to be inside the
// provider.
export function PageShortcuts({ pages, file, addresses, onNavigate }: PageShortcutsProps) {
  const after = file === undefined ? undefined : neighbourPage(pages, file, 'after')
  const before = file === undefined ? undefined : neighbourPage(pages, file, 'before')
  useShortcutAction(
    'next-page',
    after === undefined ? undefined : () => onNavigate(addresses.pageHref(fileOfPage(after.file))),
  )
  useShortcutAction(
    'previous-page',
    before === undefined
      ? undefined
      : () => onNavigate(addresses.pageHref(fileOfPage(before.file))),
  )
  return null
}
