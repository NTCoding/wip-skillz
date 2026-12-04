import { type PageSummary, type ViewedPage } from './api-responses'
import { breadcrumbOf, type Breadcrumb } from './breadcrumb'
import { type BrowserRoute, type PadAddresses } from './browser-route'

// The page that the bundle has opened: the page from the server, or one of the 2 files that an
// export writes. An export leaves out the parts of the pad's frame, and an export of one page only
// has that page and the pages above it.
export type PageMode = 'served' | 'exported-pad' | 'exported-page'

interface PageFrame {
  readonly breadcrumb: Breadcrumb
  readonly titleHref: string
  readonly withViews: boolean
  readonly withShortcuts: boolean
  readonly withPageLists: boolean
  readonly withPageLinks: boolean
  readonly shortcutPages: readonly PageSummary[]
}

interface FrameParts {
  readonly mode: PageMode | undefined
  readonly route: BrowserRoute
  readonly viewedPage: ViewedPage | undefined
  readonly file: string
  readonly pageList: readonly PageSummary[]
  readonly addresses: PadAddresses
}

export function pageFrame(parts: FrameParts): PageFrame {
  const { route, viewedPage, file, pageList, addresses } = parts
  const served = (parts.mode ?? 'served') === 'served'
  const onePage = parts.mode === 'exported-page'
  return {
    breadcrumb: served
      ? breadcrumbOf(route, viewedPage, pageList, addresses)
      : { parents: [], current: undefined },
    titleHref: addresses.pageHref(onePage ? file : 'index.md'),
    withViews: served,
    withShortcuts: served,
    withPageLists: served,
    withPageLinks: !onePage,
    shortcutPages: served ? pageList : [],
  }
}
