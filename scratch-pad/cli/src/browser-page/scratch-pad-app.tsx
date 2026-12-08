import { useCallback, useEffect, useMemo } from 'react'
import { type NickInbox, type Outbox as LoadedOutbox, type ReadMarks } from './api-responses'
import { tabTitleOf, useBlinkingTabTitle } from './blinking-tab-title'
import { breadcrumbOf } from './breadcrumb'
import { scrollTargetOf, useBrowserNavigation, useScrollOnNavigation } from './browser-navigation'
import { fileOfPage, type PadAddresses } from './browser-route'
import { useCurrentSection } from './current-section'
import {
  AppFrame,
  ImageUploadsProvider,
  imageAddressOf,
  NavigationProvider,
  TopBar,
} from './design-system/design-system'
import { type DesktopNotifications } from './desktop-notifications'
import { useInboxNotifications } from './inbox-notifications'
import { loadedOr, useLoadedValue } from './loaded-value'
import { nickInboxEntries } from './nick-inbox-entries'
import { outboxEntries } from './outbox-entries'
import { usePageActions } from './page-actions'
import { PadSidebar, sectionsOf } from './pad-sidebar'
import { useSearchMatch } from './pad-search'
import { PageOutline } from './page-outline'
import { pageOfFileName } from './page-tree'
import { pageRevisionOf, usePadRevisions } from './pad-revisions'
import { pagePreview } from './page-preview'
import { useDraftMode, type SavedSettings } from './saved-settings'
import { useOutboxEdits } from './queued-items'
import { readMarkOf } from './read-marks'
import { useResolvedThreads } from './resolved-threads'
import { cardsShownOn, RouteView } from './route-view'
import {
  type ScratchPadReading,
  type ScratchPadSearch,
  type ScratchPadWriting,
} from './scratch-pad-connection'
import { useSidebarState, type NarrowWindow } from './sidebar-state'
import { PageShortcuts } from './page-shortcuts'
import { ShortcutsProvider } from './shortcuts-context'
import { useThreadsOfPad } from './threads-of-pad'
import { taskFinder } from './task-references'
import { pageActionOf, TopBarActions } from './top-bar-actions'

interface ScratchPadAppProps {
  readonly pad: string
  readonly addresses: PadAddresses
  readonly connection: ScratchPadReading
  readonly writing: ScratchPadWriting | undefined
  readonly settings: SavedSettings
  readonly narrowWindow: NarrowWindow
  // The export and a browser without the Notification API don't have any desktop notifications.
  readonly notifications?: DesktopNotifications | undefined
  readonly search?: ScratchPadSearch['search'] | undefined
}

const emptyNickInbox: NickInbox = { threads: [], decisions: [] }
const emptyOutbox: LoadedOutbox = { items: [] }
const noReadMarks: ReadMarks = { pages: [] }

export function ScratchPadApp(props: ScratchPadAppProps) {
  const { pad, addresses, connection, writing, settings, narrowWindow } = props
  const { route, navigate, replace, navigations } = useBrowserNavigation(addresses.routeOf)
  const { collapsed, changeCollapsed } = useSidebarState(settings, narrowWindow, navigations)
  const [draftMode, changeDraftMode] = useDraftMode(settings)
  const { revisions, serverStopped, changed } = usePadRevisions(connection)

  const file = route.kind === 'page' ? route.file : 'index.md'
  const pages = useLoadedValue(pad, revisions.pages, connection.pages)
  const tracker = useLoadedValue(pad, revisions.progressTracker, connection.progressTracker)
  const log = useLoadedValue(pad, revisions.decisionLog, connection.decisionLog)
  const decisions = useLoadedValue(
    pad,
    revisions.decisionLog + revisions.nickInbox,
    connection.decisions,
  )
  const improvements = useLoadedValue(pad, revisions.improvements, connection.improvements)
  const glossary = useLoadedValue(pad, revisions.glossary, connection.glossary)
  const inbox = useLoadedValue(pad, revisions.nickInbox, connection.nickInbox)
  const loadedOutbox = useLoadedValue(pad, revisions.outbox, connection.outbox)
  const outbox = loadedOr(loadedOutbox, emptyOutbox)
  const page = useLoadedValue(file, pageRevisionOf(revisions, file), connection.page)
  const threads = useLoadedValue(file, revisions.threads, connection.threads)
  const readMarks = loadedOr(
    useLoadedValue(pad, revisions.readMarks, connection.readMarks),
    noReadMarks,
  )
  const loadedThreadsOfPad = useThreadsOfPad(connection, route, outbox, revisions.threads)
  const threadsOfPad = loadedOr(loadedThreadsOfPad, [])
  const viewedPage = route.kind === 'page' ? loadedOr(page, undefined) : undefined
  const padTitle = loadedOr(tracker, undefined)?.title ?? pad
  useInboxNotifications(props.notifications, padTitle, inbox, tracker)
  const address = { section: route.kind === 'page' ? route.section : undefined, navigations }
  const resolvedThreads = useResolvedThreads(loadedOr(threads, []))
  const currentSection = useCurrentSection(
    sectionsOf(viewedPage).map((heading) => heading.id),
    address,
  )
  // A link can point to the card of a thread or of a comment in the outbox, so the page only
  // scrolls once both are loaded.
  const cards = cardsShownOn(route, page, pages, { onPage: [threads, loadedOutbox], inbox })
  useScrollOnNavigation(
    scrollTargetOf(
      route,
      cards.page,
      cards.cardsRead,
      [tracker, improvements, glossary, loadedThreadsOfPad].every(
        (loaded) => loaded.status !== 'loading',
      ),
    ),
    navigations,
  )
  const loadPreview = useCallback(
    async (target: string, section: string | undefined) =>
      pagePreview(await connection.page(target), padTitle, section),
    [connection, padTitle],
  )
  const [outboxEditing, editingQueuedItem] = useOutboxEdits()
  const actions = usePageActions(writing, changed, editingQueuedItem)
  const imageUploads = useMemo(
    () =>
      writing === undefined
        ? undefined
        : {
            upload: writing.uploadImage,
            addressOf: (reference: string) => imageAddressOf(pad, reference),
          },
    [pad, writing],
  )
  const pageList = loadedOr(pages, [])
  const pageOfFile = route.kind === 'page' ? pageOfFileName(pageList, route.file) : undefined
  useEffect(() => {
    if (route.kind === 'page' && pageOfFile !== undefined) {
      replace(addresses.pageHref(fileOfPage(pageOfFile), route.section))
    }
  }, [route, pageOfFile, replace, addresses])
  const inboxEntries = nickInboxEntries(
    addresses,
    loadedOr(inbox, emptyNickInbox),
    pageList,
    readMarks,
    loadedOr(tracker, undefined),
  )
  useBlinkingTabTitle(tabTitleOf(viewedPage?.title, padTitle), padTitle, inboxEntries)
  const queuedEntries = outboxEntries(addresses, outbox.items, pageList, threadsOfPad)
  const breadcrumb = breadcrumbOf(route, viewedPage, pageList, addresses)
  const readMark = route.kind === 'page' ? readMarkOf(readMarks, `pages/${route.file}`) : undefined
  const findTask = taskFinder(loadedOr(tracker, undefined))
  const [searchMatch, openSearchMatch] = useSearchMatch(navigate, addresses.pageHref)

  return (
    <ShortcutsProvider>
      <PageShortcuts
        pages={pageList}
        file={route.kind === 'page' ? route.file : undefined}
        addresses={addresses}
        onNavigate={navigate}
      />
      <NavigationProvider onNavigate={navigate}>
        <ImageUploadsProvider uploads={imageUploads}>
          <AppFrame
            sidebarCollapsed={collapsed}
            onSidebarCollapse={() => changeCollapsed(true)}
            topBar={
              <TopBar
                title={padTitle}
                titleHref={addresses.pageHref('index.md')}
                parents={breadcrumb.parents}
                current={breadcrumb.current}
                subtree={breadcrumb.subtree}
                pageAction={pageActionOf(actions, readMark)}
                onNavigate={navigate}
                actions={
                  <TopBarActions
                    serverStopped={serverStopped}
                    actions={actions}
                    draftMode={draftMode}
                    onDraftModeChange={changeDraftMode}
                    inboxEntries={inboxEntries}
                    outboxCount={outbox.items.length}
                    outboxEntries={queuedEntries}
                    outboxEditing={outboxEditing}
                    onNavigate={navigate}
                  />
                }
              />
            }
            sidebar={
              <PadSidebar
                addresses={addresses}
                title={padTitle}
                view={route.kind}
                pages={pageList}
                currentFile={route.kind === 'page' ? route.file : undefined}
                currentPage={viewedPage}
                currentSection={currentSection}
                collapsed={collapsed}
                onCollapsedChange={changeCollapsed}
                onNavigate={navigate}
                readMarks={readMarks}
                withInboxOutbox={actions !== undefined}
                notifications={props.notifications}
                search={props.search}
                onOpenSearchMatch={openSearchMatch}
              />
            }
          >
            <RouteView
              route={route}
              tracker={tracker}
              log={log}
              decisions={decisions}
              improvements={improvements}
              glossary={glossary}
              page={page}
              pages={pages}
              threads={loadedOr(threads, [])}
              outbox={outbox}
              inboxThreads={loadedOr(inbox, emptyNickInbox).threads}
              inboxEntries={inboxEntries}
              threadsOfPad={threadsOfPad}
              readMark={readMark}
              pageContext={{ addresses, onNavigate: navigate, loadPreview, findTask }}
              actions={actions}
              navigations={navigations}
              resolvedThreads={resolvedThreads}
              searchMatch={searchMatch}
              draftMode={draftMode}
            />
            {viewedPage !== undefined && (
              <PageOutline
                addresses={addresses}
                page={viewedPage}
                onNavigate={navigate}
                address={address}
              />
            )}
          </AppFrame>
        </ImageUploadsProvider>
      </NavigationProvider>
    </ShortcutsProvider>
  )
}
