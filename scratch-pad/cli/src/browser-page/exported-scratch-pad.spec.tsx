import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import {
  decisionLog,
  exportedPadJson,
  exportPad,
  fakeNarrowWindow,
  improvements,
  invoiceTemplatePage,
  progressTracker,
} from './browser-page-fixtures'
import { exportedAddresses } from './browser-route'
import {
  BrokenExportError,
  exportedScratchPad,
  UnknownExportedPageError,
} from './exported-scratch-pad'
import { ScratchPadApp } from './scratch-pad-app'

const exportPath = '/Users/jo/invoice-export/export.html'

function renderExport(hash = '', json = exportedPadJson) {
  window.history.replaceState(null, '', `${exportPath}${hash}`)
  return render(
    <ScratchPadApp
      pad={exportPad}
      addresses={exportedAddresses(exportPad)}
      connection={exportedScratchPad(json)}
      writing={undefined}
      settings={window.localStorage}
      narrowWindow={fakeNarrowWindow()}
    />,
  )
}

beforeEach(() => {
  vi.spyOn(window, 'scrollTo').mockImplementation(() => undefined)
})

describe('exportedScratchPad', () => {
  const exported = exportedScratchPad(exportedPadJson)

  it('returns the page, its threads, the progress tracker and the log of decisions from the data of the export', async () => {
    expect(await exported.page('invoice-template.md')).toStrictEqual(invoiceTemplatePage)
    expect((await exported.threads('index.md')).map((thread) => thread.id)).toStrictEqual([
      'c-1',
      'g-1',
    ])
    expect(await exported.progressTracker()).toStrictEqual(progressTracker)
    expect(await exported.decisionLog()).toStrictEqual(decisionLog)
  })

  it('returns the improvements from the data of the export', async () => {
    expect(await exported.improvements()).toStrictEqual(improvements)
  })

  it('returns an empty Inbox and doesn’t return any threads when the page doesn’t have any', async () => {
    expect(await exported.nickInbox()).toStrictEqual({ threads: [], decisions: [] })
    expect(await exported.threads('invoice-template.md')).toStrictEqual([])
  })

  it('doesn’t return any read marks or any threads for the Inbox / Outbox', async () => {
    expect(await exported.readMarks()).toStrictEqual({ pages: [] })
    expect(await exported.threadsOfPad()).toStrictEqual([])
  })

  it('returns a stream of changes that never changes when the export is open', () => {
    const listener = vi.fn<() => void>()
    exported.onChange({ changed: listener, connection: listener })()
    expect(listener).not.toHaveBeenCalled()
  })

  it('rejects with UnknownExportedPageError when the export doesn’t have the page', async () => {
    await expect(exported.page('queue.md')).rejects.toThrow(UnknownExportedPageError)
    await expect(exported.page('queue.md')).rejects.toThrow(
      'The export doesn’t have a page called queue.md.',
    )
  })

  it('throws BrokenExportError when the data of the export isn’t valid', () => {
    expect(() => exportedScratchPad('{"pages":')).toThrow(BrokenExportError)
    expect(() => exportedScratchPad('{"pages":[]}')).toThrow(
      'The data of the export is broken. Export the scratch pad again with scratch-pad export.',
    )
  })
})

describe('ScratchPadApp in an export', () => {
  it('shows the page with each thread beside its block without a reply box when the export is opened', async () => {
    renderExport()
    const card = await screen.findByRole('region', { name: 'Comment c-1' })
    expect(within(card).getByText('I have raised the limit to 8.').tagName).toBe('P')
    expect(within(card).queryByRole('textbox')).toBeNull()
    expect(screen.queryByRole('button', { name: /Resolve/u })).toBeNull()
  })

  it('closes the card of a resolved thread and moves the focus to its marker when the reader presses Hide in the export', async () => {
    renderExport('', exportedPadJson.replace('"waitsFor":"nick"', '"waitsFor":"nobody"'))
    const marker = await screen.findByRole('button', { name: 'Comment c-1' })
    await userEvent.click(marker)
    await userEvent.click(screen.getByRole('button', { name: 'Hide c-1' }))
    expect(document.querySelector('[data-key="c-1"]')?.getAttribute('data-popup')).toBe('false')
    expect(document.activeElement).toBe(marker)
  })

  it('doesn’t show the Inbox, the buttons of a decision or the comment button of an html block when the export is opened', async () => {
    renderExport()
    await screen.findByRole('heading', { level: 1, name: 'Invoice export' })
    expect(screen.queryByRole('button', { name: /Inbox/u })).toBeNull()
    expect(screen.queryByRole('button', { name: 'Proposal' })).toBeNull()
    expect(screen.queryByRole('button', { name: 'Comment on the HTML block' })).toBeNull()
  })

  it('shows a decision that Nick has answered in the margin beside its question when the export is opened', async () => {
    const answered = exportedPadJson.replace('"answer":null', '"answer":{"choice":"proposal"}')
    renderExport('#/index.md/d-1', answered)
    const card = await screen.findByRole('region', { name: 'Decision d-1' })
    expect(card.textContent).toContain("Nick's answer: proposal")
    expect(card.closest('[data-key]')?.getAttribute('data-anchor-lines')).toBe('26-26')
    await userEvent.click(within(card).getByRole('button', { name: 'Open d-1 at full size' }))
    expect(screen.getByRole('dialog').textContent).toContain('Decision for Nick')
  })

  it('puts the frame of the html block in the page when the export is opened', async () => {
    renderExport()
    const frame = await screen.findByTitle('HTML block')
    expect(frame.getAttribute('src')).toBeNull()
    expect(frame.getAttribute('srcdoc')).toContain('html-block-frame-ready')
  })

  it('goes to another page and keeps the address in the hash when the reader clicks a page in the sidebar', async () => {
    renderExport()
    const sidebar = await screen.findByRole('navigation', { name: 'Pages of the scratch pad' })
    await userEvent.click(await within(sidebar).findByRole('link', { name: 'Invoice template' }))
    await screen.findByRole('heading', { level: 1, name: 'Invoice template' })
    expect(`${window.location.pathname}${window.location.hash}`).toBe(
      `${exportPath}#/invoice-template.md`,
    )
  })

  it('shows the list of pages on the index page and goes to a page of the list in the hash', async () => {
    renderExport()
    const list = await screen.findByRole('list', { name: 'Pages' })
    expect(
      within(list)
        .getAllByRole('link')
        .map((link) => link.getAttribute('href')),
    ).toStrictEqual(['#/invoice-template.md', '#/retry-limit.md', '#/shop-storage.md'])
    await userEvent.click(within(list).getByText('Invoice template'))
    await screen.findByRole('heading', { level: 1, name: 'Invoice template' })
    expect(window.location.hash).toBe('#/invoice-template.md')
  })

  it('shows the full tree under the list of pages and goes to a section of the tree in the hash', async () => {
    renderExport()
    await userEvent.click(await screen.findByRole('button', { name: /^Full tree/ }))
    const tree = screen.getByRole('list', { name: 'Full tree' })
    expect(within(tree).getByRole('link', { name: 'The logo' }).getAttribute('href')).toBe(
      '#/invoice-template.md/the-logo',
    )
    await userEvent.click(within(tree).getByRole('link', { name: 'The logo' }))
    await screen.findByRole('heading', { level: 1, name: 'Invoice template' })
    expect(window.location.hash).toBe('#/invoice-template.md/the-logo')
  })

  it('shows the parents of a sub page in the breadcrumb and the sidebar of the export', async () => {
    renderExport('#/first-retry.md')
    await screen.findByRole('heading', { level: 1, name: 'First retry' })
    const breadcrumb = screen.getByRole('navigation', { name: 'Breadcrumb' })
    await waitFor(() =>
      expect(breadcrumb.textContent).toBe(
        'Invoice export/retry-limit.md/Wait between retries/First retry',
      ),
    )
    const sidebar = screen.getByRole('navigation', { name: 'Pages of the scratch pad' })
    expect(
      within(sidebar).getByRole('link', { name: 'Wait between retries' }).getAttribute('href'),
    ).toBe('#/wait-between-retries.md')
  })

  it('shows the subtree of the current page when the reader hovers on its name in the breadcrumb of the export', async () => {
    renderExport('#/first-retry.md')
    await screen.findByRole('heading', { level: 1, name: 'First retry' })
    const breadcrumb = screen.getByRole('navigation', { name: 'Breadcrumb' })
    await userEvent.hover(await within(breadcrumb).findByRole('button', { name: 'First retry' }))
    const subtree = screen.getByRole('list', { name: 'Where you are' })
    expect(
      within(subtree)
        .getAllByRole('listitem')
        .map((item) => item.firstElementChild?.textContent),
    ).toStrictEqual([
      '2 retry-limit.md',
      '2.1 Wait between retries',
      '2.1.1 First retryYou are here',
    ])
    expect(within(subtree).queryAllByRole('link')).toStrictEqual([])
  })

  it('opens a page from the name of its file with the number in the hash of the export', async () => {
    renderExport('#/2.1.1-first-retry.md')
    await screen.findByRole('heading', { level: 1, name: 'First retry' })
    expect(window.location.hash).toBe('#/first-retry.md')
  })

  it('shows the progress tracker when the hash of the export names it', async () => {
    renderExport('#/progress-tracker')
    await screen.findByRole('heading', { level: 1, name: 'Progress tracker' })
    expect(screen.getByRole('link', { name: 'Decisions' }).getAttribute('href')).toBe('#/decisions')
    expect(screen.getByRole('link', { name: 'Improvements' }).getAttribute('href')).toBe(
      '#/improvements',
    )
  })

  it('shows the description of a task below the list of tasks in the export', async () => {
    renderExport('#/progress-tracker/t-1')
    await screen.findByRole('heading', { level: 1, name: 'Progress tracker' })
    expect(screen.getByRole('link', { name: 'Design the export job' }).getAttribute('href')).toBe(
      '#/progress-tracker/t-1',
    )
    expect(screen.getByRole('heading', { level: 2, name: '1. Design the export job' }).id).toBe(
      't-1',
    )
    expect(screen.getByRole('link', { name: 'the first retry' }).getAttribute('href')).toBe(
      '#/first-retry.md',
    )
  })

  it('shows the chips of the tasks that a page is part of in the export', async () => {
    renderExport('#/first-retry.md')
    await screen.findByRole('heading', { level: 1, name: 'First retry' })
    expect(
      within(screen.getByRole('list', { name: 'Tasks' }))
        .getAllByRole('link')
        .map((link) => [link.textContent, link.getAttribute('href')]),
    ).toStrictEqual([
      ['1 Design the export job', '#/progress-tracker/t-1'],
      ['3 Check the retry limit', '#/progress-tracker/t-3'],
    ])
  })

  it('doesn’t offer to comment on a selection when the export is opened', async () => {
    renderExport()
    await screen.findByRole('region', { name: 'Comment c-1' })
    const text = document.querySelector('[data-lines="3-4"]')?.firstChild ?? document.body
    const range = document.createRange()
    range.setStart(text, 4)
    range.setEnd(text, 14)
    document.getSelection()?.removeAllRanges()
    document.getSelection()?.addRange(range)
    fireEvent.mouseUp(document.body)
    expect(document.getSelection()?.toString()).toBe('export job')
    expect(screen.queryByRole('button', { name: 'Comment' })).toBeNull()
  })

  it('doesn’t show the edit and delete buttons of an improvement when the export is opened', async () => {
    renderExport('#/improvements')
    await screen.findByRole('heading', { level: 1, name: 'Improvements' })
    expect(screen.queryByRole('button', { name: 'Edit improvement 1' })).toBeNull()
    expect(screen.queryByRole('button', { name: 'Delete improvement 1' })).toBeNull()
  })
})

describe('ScratchPadApp in an export of one page', () => {
  function renderPageExport(hash = '') {
    window.history.replaceState(null, '', `${exportPath}${hash}`)
    return render(
      <ScratchPadApp
        pad={exportPad}
        addresses={exportedAddresses(exportPad, 'invoice-template.md')}
        connection={exportedScratchPad(exportedPadJson)}
        writing={undefined}
        settings={window.localStorage}
        narrowWindow={fakeNarrowWindow()}
        mode="exported-page"
      />,
    )
  }

  it('opens the page that the export names and keeps the map of its sections', async () => {
    renderPageExport()
    await screen.findByRole('heading', { level: 1, name: 'Invoice template' })
    expect(screen.getByRole('navigation', { name: 'Outline of Invoice template' })).toBeTruthy()
  })

  it('shows only the name of the scratch pad in the breadcrumb when one page is exported', async () => {
    renderPageExport()
    await screen.findByRole('heading', { level: 1, name: 'Invoice template' })
    const breadcrumb = screen.getByRole('navigation', { name: 'Breadcrumb' })
    expect(breadcrumb.textContent).toBe('Invoice export')
    expect(
      within(breadcrumb)
        .getAllByRole('link')
        .map((link) => link.getAttribute('href')),
    ).toStrictEqual(['#/invoice-template.md'])
  })

  it('leaves the views of the scratch pad out of the sidebar when one page is exported', async () => {
    renderPageExport()
    await screen.findByRole('heading', { level: 1, name: 'Invoice template' })
    expect(screen.queryByRole('link', { name: 'Progress tracker' })).toBeNull()
    expect(screen.queryByRole('link', { name: 'Decisions' })).toBeNull()
    expect(screen.queryByRole('link', { name: 'Improvements' })).toBeNull()
    expect(screen.getByRole('navigation', { name: 'Pages of the scratch pad' })).toBeTruthy()
  })

  it('doesn’t offer the keys of the scratch pad when one page is exported', async () => {
    renderPageExport()
    await screen.findByRole('heading', { level: 1, name: 'Invoice template' })
    expect(screen.queryByRole('button', { name: 'Keyboard shortcuts' })).toBeNull()
  })

  it('leaves the lists of the pages under the index page when one page is exported', async () => {
    renderPageExport('#/index.md')
    await screen.findByRole('heading', { level: 1, name: 'Invoice export' })
    expect(screen.queryByRole('list', { name: 'Pages' })).toBeNull()
    expect(screen.queryByRole('button', { name: /^Full tree/u })).toBeNull()
  })

  it('shows the pages of the file in the sidebar without a link to them', async () => {
    renderPageExport()
    const sidebar = await screen.findByRole('navigation', { name: 'Pages of the scratch pad' })
    expect(within(sidebar).getAllByRole('listitem').length).toBeGreaterThan(0)
    expect(sidebar.querySelector('a.sidebar-link__anchor')).toBeNull()
  })
})

describe('ScratchPadApp in an export of the whole pad', () => {
  function renderPadExport() {
    window.history.replaceState(null, '', exportPath)
    return render(
      <ScratchPadApp
        pad={exportPad}
        addresses={exportedAddresses(exportPad)}
        connection={exportedScratchPad(exportedPadJson)}
        writing={undefined}
        settings={window.localStorage}
        narrowWindow={fakeNarrowWindow()}
        mode="exported-pad"
      />,
    )
  }

  it('keeps the links between the pages and leaves the views of the pad out', async () => {
    renderPadExport()
    const sidebar = await screen.findByRole('navigation', { name: 'Pages of the scratch pad' })
    expect(within(sidebar).getByRole('link', { name: 'Invoice template' })).toBeTruthy()
    expect(screen.queryByRole('link', { name: 'Progress tracker' })).toBeNull()
  })
})
