import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { type PadSummary } from './api-responses'
import { BrowserPageError } from './browser-page-error'
import { browserNotifications } from './desktop-notifications'
import { narrowAppFrameQuery } from './design-system/design-system'
import { exportedAddresses, servedAddresses } from './browser-route'
import { exportedScratchPad } from './exported-scratch-pad'
import { HomeView } from './home-view'
import { ScratchPadApp } from './scratch-pad-app'
import {
  scratchPadConnection,
  scratchPadsInHome,
  type BrowserNetwork,
} from './scratch-pad-connection'

export class MissingPageRootError extends BrowserPageError {
  constructor() {
    super('The page doesn’t have an element with the id scratch-pad-page and a data-scratch-pad.')
  }
}

export class MissingHomeRootError extends BrowserPageError {
  constructor() {
    super(
      'The home page doesn’t have an element with the id scratch-pad-home and a data-pads-home.',
    )
  }
}

const exportedDataId = 'scratch-pad-export'
const homeRootId = 'scratch-pad-home'

function servedNetwork(): BrowserNetwork {
  return {
    fetch: (url, request) => window.fetch(url, request),
    openChangeStream: (url) => new EventSource(url),
  }
}

// The entry passes this function to the view, so it has to stay the same on every render.
const loadHomePads = (): Promise<readonly PadSummary[]> => scratchPadsInHome(servedNetwork())

function servedScratchPad(pad: string) {
  const connection = scratchPadConnection(pad, servedNetwork())
  return {
    addresses: servedAddresses(pad),
    connection,
    writing: connection,
    search: connection.search,
    notifications: browserNotifications(),
    mode: 'served' as const,
  }
}

// An export of one page names the page that it opens, because the file doesn't carry any other
// page.
const openingPageAttribute = 'data-opening-page'

function exportedScratchPadOf(pad: string, data: Element) {
  const openingFile = data.getAttribute(openingPageAttribute) ?? undefined
  return {
    addresses: exportedAddresses(pad, openingFile),
    connection: exportedScratchPad(String(data.textContent)),
    writing: undefined,
    search: undefined,
    notifications: undefined,
    mode: openingFile === undefined ? ('exported-pad' as const) : ('exported-page' as const),
  }
}

function startHomePage(root: HTMLElement): void {
  const home = root.dataset['padsHome']
  if (home === undefined) {
    throw new MissingHomeRootError()
  }
  createRoot(root).render(
    <StrictMode>
      <HomeView home={home} loadPads={loadHomePads} />
    </StrictMode>,
  )
}

export function startBrowserPage(): void {
  const homeRoot = document.getElementById(homeRootId)
  if (homeRoot !== null) {
    startHomePage(homeRoot)
    return
  }
  const root = document.getElementById('scratch-pad-page')
  const pad = root?.dataset['scratchPad']
  if (root === null || pad === undefined) {
    throw new MissingPageRootError()
  }
  const exportedData = document.getElementById(exportedDataId)
  const scratchPad =
    exportedData === null ? servedScratchPad(pad) : exportedScratchPadOf(pad, exportedData)
  createRoot(root).render(
    <StrictMode>
      <ScratchPadApp
        pad={pad}
        {...scratchPad}
        settings={window.localStorage}
        narrowWindow={window.matchMedia(narrowAppFrameQuery)}
      />
    </StrictMode>,
  )
}
