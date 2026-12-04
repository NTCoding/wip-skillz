import { useState, type ReactNode } from 'react'
import { type PageSummary, type ReadMarks, type ViewedPage } from './api-responses'
import { fileOfPage, type BrowserRoute, type PadAddresses } from './browser-route'
import { type DesktopNotifications } from './desktop-notifications'
import {
  ShortcutsPanel,
  Sidebar,
  SidebarLink,
  TableOfContents,
  type Navigate,
} from './design-system/design-system'
import { NotificationsButton } from './inbox-notifications'
import { PadSearch, type SearchMatch } from './pad-search'
import { parentsOf, subPagesOf, topLevelPages } from './page-tree'
import { readMarkOf, sidebarMarkOf } from './read-marks'
import { type ScratchPadSearch } from './scratch-pad-connection'
import { shortcutGroups } from './shortcuts'
import { useAvailableShortcuts, useShortcutAction } from './shortcuts-context'

interface PadSidebarProps {
  readonly addresses: PadAddresses
  readonly title: string
  readonly titleHref: string
  readonly view: BrowserRoute['kind']
  readonly pages: readonly PageSummary[]
  readonly currentFile: string | undefined
  readonly currentPage: ViewedPage | undefined
  readonly currentSection: string | undefined
  readonly collapsed: boolean
  readonly onCollapsedChange: (collapsed: boolean) => void
  readonly onNavigate: Navigate
  readonly readMarks: ReadMarks
  // A single page export only carries one page, so its sidebar doesn't link to the views of the
  // scratch pad and doesn't offer the keys of the scratch pad either.
  readonly withViews: boolean
  readonly withShortcuts: boolean
  // An export of one page doesn't have the pages that the tree shows above it, so they aren't links.
  readonly withPageLinks: boolean
  // The export doesn't have the Inbox or the Outbox, so its sidebar doesn't link to them.
  readonly withInboxOutbox: boolean
  readonly notifications?: DesktopNotifications | undefined
  readonly search?: ScratchPadSearch['search'] | undefined
  readonly onOpenSearchMatch?: ((match: SearchMatch) => void) | undefined
}

export function sectionsOf(page: ViewedPage | undefined): ViewedPage['headings'] {
  return (page?.headings ?? []).filter((heading) => heading.level === 2 || heading.level === 3)
}

// Only the top level page of the open page shows its sub pages, at every depth.
function openBranchOf(pages: readonly PageSummary[], file: string | undefined): string | undefined {
  if (file === undefined) {
    return undefined
  }
  const page = `pages/${file}`
  return parentsOf(pages, page)[0]?.page ?? page
}

export function PadSidebar(props: PadSidebarProps) {
  const { addresses, pages, currentFile, currentPage, onNavigate } = props
  const [shortcutsOpen, setShortcutsOpen] = useState(false)
  const available = useAvailableShortcuts()
  useShortcutAction('sidebar', () => props.onCollapsedChange(!props.collapsed))
  useShortcutAction('show-shortcuts', () => setShortcutsOpen((open) => !open))
  const openBranch = openBranchOf(pages, currentFile)
  // A page that is already above in the tree isn’t shown again so that a cycle in `parent` can't loop forever.
  const pageLink = (
    summary: PageSummary,
    withSubPages: boolean,
    above: ReadonlySet<string>,
  ): ReactNode => {
    const file = fileOfPage(summary.page)
    const title = summary.title ?? file
    const inside = new Set([...above, summary.page])
    const subPages = withSubPages
      ? subPagesOf(pages, summary.page).filter((subPage) => !inside.has(subPage.page))
      : []
    return (
      <SidebarLink
        key={file}
        href={props.withPageLinks ? addresses.pageHref(file) : undefined}
        title={title}
        current={file === currentFile}
        mark={sidebarMarkOf(readMarkOf(props.readMarks, summary.page))}
        onNavigate={onNavigate}
        subPages={
          subPages.length === 0
            ? undefined
            : subPages.map((subPage) => pageLink(subPage, true, inside))
        }
      >
        <TableOfContents
          label={`Sections of ${title}`}
          entries={sectionsOf(currentPage)}
          currentId={props.currentSection}
          hrefOf={(id) => addresses.pageHref(file, id)}
          onNavigate={onNavigate}
        />
      </SidebarLink>
    )
  }
  return (
    <Sidebar
      label="Pages of the scratch pad"
      title={props.title}
      titleHref={props.titleHref}
      onNavigate={onNavigate}
      views={
        <>
          {props.withViews && (
            <SidebarLink
              href={addresses.progressTrackerHref()}
              icon="progress-tracker"
              title="Progress tracker"
              current={props.view === 'progress-tracker'}
              onNavigate={onNavigate}
            />
          )}
          {props.withViews && (
            <SidebarLink
              href={addresses.decisionLogHref}
              icon="decision"
              title="Decisions"
              current={props.view === 'decision-log'}
              onNavigate={onNavigate}
            />
          )}
          {props.withViews && (
            <SidebarLink
              href={addresses.improvementsHref()}
              icon="improvement"
              title="Improvements"
              current={props.view === 'improvements'}
              onNavigate={onNavigate}
            />
          )}
          {props.withInboxOutbox && (
            <SidebarLink
              href={addresses.inboxOutboxHref}
              icon="inbox"
              title="Inbox / Outbox"
              current={props.view === 'inbox-outbox'}
              onNavigate={onNavigate}
            />
          )}
        </>
      }
      heading="Pages"
      collapsed={props.collapsed}
      onCollapsedChange={props.onCollapsedChange}
      footerTools={
        <>
          {props.withShortcuts && (
            <ShortcutsPanel
              groups={shortcutGroups(available)}
              open={shortcutsOpen}
              onOpenChange={setShortcutsOpen}
            />
          )}
          {props.withInboxOutbox &&
            props.search !== undefined &&
            props.onOpenSearchMatch !== undefined && (
              <PadSearch search={props.search} pages={pages} onOpen={props.onOpenSearchMatch} />
            )}
          {props.withInboxOutbox && props.notifications !== undefined && (
            <NotificationsButton notifications={props.notifications} />
          )}
        </>
      }
    >
      {topLevelPages(pages).map((summary) =>
        pageLink(summary, summary.page === openBranch, new Set()),
      )}
    </Sidebar>
  )
}
