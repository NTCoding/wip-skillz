import { useCallback, useEffect } from 'react'
import {
  type DecisionLogEntry,
  type DecisionsOfPad,
  type Improvements,
  type NickInbox,
  type Outbox as LoadedOutbox,
  type PageReadMark,
  type PageSummary,
  type ProgressTracker,
  type ReadMarks,
  type Thread,
  type ThreadOfPad,
  type ViewedPage,
} from './api-responses'
import { tabTitleOf, useBlinkingTabTitle } from './blinking-tab-title'
import { scrollTargetOf, useBrowserNavigation, useScrollOnNavigation } from './browser-navigation'
import { fileOfPage, type BrowserRoute, type PadAddresses } from './browser-route'
import { useCurrentSection } from './current-section'
import {
  AppFrame,
  NavigationProvider,
  Notice,
  ReadingColumn,
  TopBar,
  type InboxEntry,
  type Navigate,
  type PreviewContent,
} from './design-system/design-system'
import { type DesktopNotifications } from './desktop-notifications'
import { useInboxNotifications } from './inbox-notifications'
import { InboxOutboxView } from './inbox-outbox-view'
import { useLoadedValue, type LoadedValue } from './loaded-value'
import { MissingPageView } from './missing-page-view'
import { nickInboxEntries } from './nick-inbox-entries'
import { outboxEntries } from './outbox-entries'
import { usePageActions } from './page-actions'
import { PadSidebar, sectionsOf } from './pad-sidebar'
import { IndexPageLists } from './index-page-lists'
import { pageFrame, type PageMode } from './page-frame'
import { searchMatchOn, useSearchMatch, type SearchMatch } from './pad-search'
import { PageOutline } from './page-outline'
import { pageOfFileName } from './page-tree'
import { pageRevisionOf, usePadRevisions } from './pad-revisions'
import { pagePreview } from './page-preview'
import { useDraftMode, type SavedSettings } from './saved-settings'
import { PageWithThreads, type PageActions } from './page-with-threads'
import { useOutboxEdits } from './queued-items'
import { readMarkOf } from './read-marks'
import { useResolvedThreads, type ResolvedThreads } from './resolved-threads'
import {
  type ScratchPadReading,
  type ScratchPadSearch,
  type ScratchPadWriting,
} from './scratch-pad-connection'
import { useSidebarState, type NarrowWindow } from './sidebar-state'
import { PageShortcuts } from './page-shortcuts'
import { ShortcutsProvider } from './shortcuts-context'
import { useThreadsOfPad } from './threads-of-pad'
import { taskChipsOn, taskFinder, type FindTask } from './task-references'
import { pageActionOf, TopBarActions } from './top-bar-actions'
import { DecisionsRoute } from './decisions-view'
import { ImprovementsView, LoadingView, ProgressTrackerView } from './pad-views'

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
  // An export leaves out the parts of the pad's frame, which page-frame.ts works out.
  readonly mode?: PageMode | undefined
}

const emptyNickInbox: NickInbox = { threads: [], decisions: [] }
const emptyOutbox: LoadedOutbox = { items: [] }
const noReadMarks: ReadMarks = { pages: [] }

function loadedOr<T>(loaded: LoadedValue<T>, fallback: T): T {
  return loaded.status === 'loaded' ? loaded.value : fallback
}

interface PageContext {
  readonly addresses: PadAddresses
  readonly onNavigate: Navigate
  readonly loadPreview: (
    file: string,
    section: string | undefined,
  ) => Promise<PreviewContent | undefined>
  readonly findTask: FindTask
}

interface RouteViewProps {
  readonly route: BrowserRoute
  readonly tracker: LoadedValue<ProgressTracker>
  readonly log: LoadedValue<DecisionLogEntry[]>
  readonly decisions: LoadedValue<DecisionsOfPad>
  readonly improvements: LoadedValue<Improvements>
  readonly page: LoadedValue<ViewedPage>
  readonly pages: LoadedValue<PageSummary[]>
  readonly threads: readonly Thread[]
  readonly outbox: LoadedOutbox
  readonly inboxThreads: readonly Thread[]
  readonly inboxEntries: readonly InboxEntry[]
  readonly threadsOfPad: readonly ThreadOfPad[]
  readonly readMark: PageReadMark | undefined
  readonly pageContext: PageContext
  readonly withPageLists: boolean
  readonly actions: PageActions | undefined
  readonly navigations: number
  readonly resolvedThreads: ResolvedThreads
  readonly searchMatch: SearchMatch | undefined
  readonly draftMode: boolean
}

function isMissing(pages: LoadedValue<PageSummary[]>, file: string): boolean {
  return (
    pages.status === 'loaded' && !pages.value.some((summary) => summary.page === `pages/${file}`)
  )
}

// Returns the page whose cards a link can point to. It also returns whether every list of those
// cards is loaded. MissingPageView shows the cards of a deleted page, which include the threads from the Inbox.
// That's why a deleted page waits for the Inbox too.
function cardsShownOn(
  route: BrowserRoute,
  page: LoadedValue<ViewedPage>,
  pages: LoadedValue<PageSummary[]>,
  cardLists: {
    readonly onPage: readonly LoadedValue<unknown>[]
    readonly inbox: LoadedValue<NickInbox>
  },
): { readonly page: string | undefined; readonly cardsRead: boolean } {
  const deleted = route.kind === 'page' && page.status === 'failed' && isMissing(pages, route.file)
  const lists = deleted ? [...cardLists.onPage, cardLists.inbox] : cardLists.onPage
  return {
    page: deleted ? `pages/${route.file}` : loadedOr(page, undefined)?.page,
    cardsRead: lists.every((list) => list.status !== 'loading'),
  }
}

function RouteView(props: RouteViewProps) {
  const { route, tracker, log, page, threads, pageContext, actions } = props
  if (route.kind === 'progress-tracker') {
    return tracker.status === 'loaded' ? (
      <ProgressTrackerView
        tracker={tracker.value}
        context={pageContext}
        openSection={route.section}
        navigations={props.navigations}
        threads={props.threadsOfPad}
        actions={actions}
      />
    ) : (
      <LoadingView loaded={tracker} />
    )
  }
  if (route.kind === 'decision-log') {
    return (
      <DecisionsRoute
        addresses={pageContext.addresses}
        pages={loadedOr(props.pages, [])}
        log={log}
        decisions={props.decisions}
        onNavigate={pageContext.onNavigate}
      />
    )
  }
  if (route.kind === 'improvements') {
    const { improvements } = props
    return improvements.status === 'loaded' ? (
      <ImprovementsView
        improvements={improvements.value}
        openEntry={route.section}
        context={pageContext}
        actions={actions}
      />
    ) : (
      <LoadingView loaded={improvements} />
    )
  }
  if (route.kind === 'inbox-outbox') {
    return actions === undefined ? (
      <ReadingColumn>
        <Notice tone="info">The export doesn’t include the Inbox and the Outbox.</Notice>
      </ReadingColumn>
    ) : (
      <InboxOutboxView
        addresses={pageContext.addresses}
        pages={loadedOr(props.pages, [])}
        inboxEntries={props.inboxEntries}
        threads={props.threadsOfPad}
        outbox={props.outbox.items}
        onNavigate={pageContext.onNavigate}
      />
    )
  }
  if (page.status === 'failed' && isMissing(props.pages, route.file)) {
    return (
      <MissingPageView
        file={route.file}
        threads={props.inboxThreads.filter((thread) => thread.page === `pages/${route.file}`)}
        pageThreads={threads}
        outbox={props.outbox.items}
        actions={actions}
      />
    )
  }
  return page.status === 'loaded' ? (
    <PageWithThreads
      key={page.value.page}
      page={page.value}
      threads={threads}
      outbox={props.outbox.items}
      context={pageContext}
      actions={actions}
      address={{ section: route.section, navigations: props.navigations }}
      readMark={props.readMark}
      resolvedThreads={props.resolvedThreads}
      taskChips={taskChipsOn(props.tracker, props.pages, page.value.page, pageContext)}
      searchMatch={searchMatchOn(props.searchMatch, page.value.page)}
      draftMode={props.draftMode}
      end={
        route.file === 'index.md' ? (
          <IndexPageLists
            pages={loadedOr(props.pages, [])}
            addresses={pageContext.addresses}
            onNavigate={pageContext.onNavigate}
            withPageLists={props.withPageLists}
          />
        ) : undefined
      }
    />
  ) : (
    <LoadingView loaded={page} />
  )
}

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
      [tracker, improvements, loadedThreadsOfPad].every((loaded) => loaded.status !== 'loading'),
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
  const frame = pageFrame({ mode: props.mode, route, viewedPage, file, pageList, addresses })
  const readMark = route.kind === 'page' ? readMarkOf(readMarks, `pages/${route.file}`) : undefined
  const findTask = taskFinder(loadedOr(tracker, undefined))
  const [searchMatch, openSearchMatch] = useSearchMatch(navigate, addresses.pageHref)

  return (
    <ShortcutsProvider enabled={frame.withShortcuts}>
      <PageShortcuts
        pages={frame.shortcutPages}
        file={route.kind === 'page' ? route.file : undefined}
        addresses={addresses}
        onNavigate={navigate}
      />
      <NavigationProvider onNavigate={navigate}>
        <AppFrame
          sidebarCollapsed={collapsed}
          onSidebarCollapse={() => changeCollapsed(true)}
          topBar={
            <TopBar
              title={padTitle}
              titleHref={frame.titleHref}
              parents={frame.breadcrumb.parents}
              current={frame.breadcrumb.current}
              subtree={frame.breadcrumb.subtree}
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
              titleHref={frame.titleHref}
              view={route.kind}
              pages={pageList}
              currentFile={route.kind === 'page' ? route.file : undefined}
              currentPage={viewedPage}
              currentSection={currentSection}
              collapsed={collapsed}
              onCollapsedChange={changeCollapsed}
              onNavigate={navigate}
              readMarks={readMarks}
              withViews={frame.withViews}
              withShortcuts={frame.withShortcuts}
              withPageLinks={frame.withPageLinks}
              withInboxOutbox={actions !== undefined}
              notifications={props.notifications}
              search={props.search}
              onOpenSearchMatch={openSearchMatch}
            />
          }
        >
          <RouteView
            route={route}
            withPageLists={frame.withPageLists}
            tracker={tracker}
            log={log}
            decisions={decisions}
            improvements={improvements}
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
      </NavigationProvider>
    </ShortcutsProvider>
  )
}
