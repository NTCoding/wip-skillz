import {
  type DecisionLogEntry,
  type DecisionsOfPad,
  type Glossary,
  type Improvements,
  type NickInbox,
  type Outbox as LoadedOutbox,
  type PageReadMark,
  type PageSummary,
  type ProgressTracker,
  type Thread,
  type ThreadOfPad,
  type ViewedPage,
} from './api-responses'
import { type BrowserRoute, type PadAddresses } from './browser-route'
import { DecisionsRoute } from './decisions-view'
import {
  FullTree,
  Notice,
  PageList,
  ReadingColumn,
  type InboxEntry,
  type Navigate,
  type PreviewContent,
} from './design-system/design-system'
import { GlossaryView } from './glossary-view'
import { InboxOutboxView } from './inbox-outbox-view'
import { loadedOr, type LoadedValue } from './loaded-value'
import { MissingPageView } from './missing-page-view'
import { type SearchMatch, searchMatchOn } from './pad-search'
import { ImprovementsView, LoadingView, ProgressTrackerView } from './pad-views'
import { fullTreeNodes, pageListEntries } from './page-tree'
import { PageWithThreads, type PageActions } from './page-with-threads'
import { type ResolvedThreads } from './resolved-threads'
import { taskChipsOn, type FindTask } from './task-references'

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
  readonly glossary: LoadedValue<Glossary>
  readonly page: LoadedValue<ViewedPage>
  readonly pages: LoadedValue<PageSummary[]>
  readonly threads: readonly Thread[]
  readonly outbox: LoadedOutbox
  readonly inboxThreads: readonly Thread[]
  readonly inboxEntries: readonly InboxEntry[]
  readonly threadsOfPad: readonly ThreadOfPad[]
  readonly readMark: PageReadMark | undefined
  readonly pageContext: PageContext
  readonly actions: PageActions | undefined
  readonly navigations: number
  readonly resolvedThreads: ResolvedThreads
  readonly searchMatch: SearchMatch | undefined
  readonly draftMode: boolean
}

const emptyGlossary: Glossary = { terms: [] }

function isMissing(pages: LoadedValue<PageSummary[]>, file: string): boolean {
  return (
    pages.status === 'loaded' && !pages.value.some((summary) => summary.page === `pages/${file}`)
  )
}

// Returns the page whose cards a link can point to. It also returns whether every list of those
// cards is loaded. MissingPageView shows the cards of a deleted page, which include the threads from the Inbox.
// That's why a deleted page waits for the Inbox too.
export function cardsShownOn(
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

function PageRouteView(
  props: RouteViewProps & { readonly route: Extract<BrowserRoute, { kind: 'page' }> },
) {
  const { route, page, threads, pageContext, actions } = props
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
      glossary={loadedOr(props.glossary, emptyGlossary).terms}
      pages={loadedOr(props.pages, [])}
      draftMode={props.draftMode}
      end={
        route.file === 'index.md' ? (
          <>
            <PageList
              label="Pages"
              entries={pageListEntries(pageContext.addresses, loadedOr(props.pages, []))}
              onNavigate={pageContext.onNavigate}
            />
            <FullTree
              label="Full tree"
              nodes={fullTreeNodes(pageContext.addresses, loadedOr(props.pages, []))}
              onNavigate={pageContext.onNavigate}
            />
          </>
        ) : undefined
      }
    />
  ) : (
    <LoadingView loaded={page} />
  )
}

export function RouteView(props: RouteViewProps) {
  const { route, tracker, log, pageContext, actions } = props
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
  if (route.kind === 'glossary') {
    const { glossary } = props
    return glossary.status === 'loaded' ? (
      <GlossaryView
        glossary={glossary.value}
        pages={loadedOr(props.pages, [])}
        openTerm={route.section}
        context={pageContext}
      />
    ) : (
      <LoadingView loaded={glossary} />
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
  return <PageRouteView {...props} route={route} />
}
