import { act, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { type PadSummary } from './api-responses'
import { BrowserPageError } from './browser-page-error'
import { HomeView } from './home-view'

class MissingRowError extends Error {}

const home = '/Users/jo/scratchpads'

const hour = 60 * 60 * 1000
const day = 24 * hour

function ago(milliseconds: number): string {
  return new Date(Date.now() - milliseconds).toISOString()
}

// The list is not in the order of the table, so a test that reads the table checks the sort.
function twoPads(): PadSummary[] {
  return [
    {
      name: '2026-03-14-export-job',
      created: '2026-03-14T09:30:00.000Z',
      updated: ago(3 * day),
      waiting: 3,
    },
    {
      name: '2026-03-04-retry-limit',
      created: '2026-03-04T09:00:00.000Z',
      updated: ago(hour),
      waiting: 0,
    },
  ]
}

const twoPadsLoaded = (): Promise<readonly PadSummary[]> => Promise.resolve(twoPads())
const onePad = (): Promise<readonly PadSummary[]> => Promise.resolve(twoPads().slice(0, 1))
const noPads = (): Promise<readonly PadSummary[]> => Promise.resolve([])
const unreachable = (): Promise<readonly PadSummary[]> =>
  Promise.reject(new BrowserPageError('The server didn’t respond.'))

function rowOf(title: string): HTMLElement {
  const row = screen.getByText(title).closest('tr')
  if (row === null) {
    throw new MissingRowError(`The table has no row for ${title}.`)
  }
  return row
}

function pill(label: RegExp): HTMLElement {
  return screen.getByRole('button', { name: label })
}

describe('HomeView', () => {
  it('links to each scratch pad in the folder when the folder has scratch pads', async () => {
    render(<HomeView home={home} loadPads={twoPadsLoaded} />)

    const links = await screen.findAllByRole('link')
    expect(links.map((link) => link.getAttribute('href'))).toStrictEqual([
      '/2026-03-04-retry-limit/',
      '/2026-03-14-export-job/',
    ])
  })

  it('writes the topic of each scratch pad rather than its folder name', async () => {
    render(<HomeView home={home} loadPads={twoPadsLoaded} />)

    expect((await screen.findByText('Export job')).closest('a')?.getAttribute('href')).toBe(
      '/2026-03-14-export-job/',
    )
  })

  it('writes when each scratch pad was created and when it last changed', async () => {
    render(<HomeView home={home} loadPads={twoPadsLoaded} />)
    await screen.findByText('Export job')

    expect(within(rowOf('Export job')).getByText('14 Mar 2026, 09:30')).toBeDefined()
  })

  it('counts the items that wait in each scratch pad for Nick', async () => {
    render(<HomeView home={home} loadPads={twoPadsLoaded} />)
    await screen.findByText('Export job')

    expect(within(rowOf('Export job')).getByText('3')).toBeDefined()
    expect(within(rowOf('Retry limit')).getByText('none')).toBeDefined()
  })

  it('counts the scratch pads that it lists', async () => {
    render(<HomeView home={home} loadPads={twoPadsLoaded} />)

    expect(await screen.findByText(`2 scratch pads in ${home}`)).toBeDefined()
  })

  it('counts one scratch pad in the singular when the folder has one', async () => {
    render(<HomeView home={home} loadPads={onePad} />)

    expect(await screen.findByText(`1 scratch pad in ${home}`)).toBeDefined()
  })

  it('shows a notice instead of a table when the folder doesn’t have any scratch pads', async () => {
    render(<HomeView home={home} loadPads={noPads} />)

    expect(
      await screen.findByText('There aren’t any scratch pads in this folder yet.'),
    ).toBeDefined()
    expect(screen.queryByRole('table')).toBeNull()
  })

  it('shows the problem when the server can’t be reached', async () => {
    render(<HomeView home={home} loadPads={unreachable} />)

    expect((await screen.findByRole('note')).textContent).toBe('The server didn’t respond.')
  })

  it('says that it is loading while the scratch pads are on their way', () => {
    render(<HomeView home={home} loadPads={twoPadsLoaded} />)

    expect(screen.getByRole('status').textContent).toBe('Loading…')
  })

  it('writes how many scratch pads changed in each window, next to the button of the window', async () => {
    render(<HomeView home={home} loadPads={twoPadsLoaded} />)

    expect((await screen.findByText('1 day')).closest('button')?.textContent).toBe('1 day1')
    expect(pill(/^All/u).textContent).toBe('All2')
  })

  it('keeps only the scratch pads that changed in the last day when Nick picks that window', async () => {
    render(<HomeView home={home} loadPads={twoPadsLoaded} />)

    await userEvent.click(await screen.findByRole('button', { name: /^1 day/u }))

    expect(screen.queryByText('Export job')).toBeNull()
    expect(screen.getByText('Retry limit')).toBeDefined()
  })

  it('keeps only the scratch pads that changed in the last two days when Nick picks that window', async () => {
    render(<HomeView home={home} loadPads={twoPadsLoaded} />)

    await userEvent.click(await screen.findByRole('button', { name: /^2 days/u }))

    expect(screen.queryByText('Export job')).toBeNull()
  })

  it('shows the number of days that Nick can type when he picks the N days window', async () => {
    render(<HomeView home={home} loadPads={twoPadsLoaded} />)

    await userEvent.click(await screen.findByRole('button', { name: /^N days/u }))

    expect(screen.getByRole('spinbutton', { name: 'Changed in the last' })).toBeDefined()
  })

  it('keeps the scratch pads that changed in the number of days that Nick types', async () => {
    render(<HomeView home={home} loadPads={twoPadsLoaded} />)

    await userEvent.click(await screen.findByRole('button', { name: /^N days/u }))
    const field = screen.getByRole('spinbutton', { name: 'Changed in the last' })
    expect(field.getAttribute('value')).toBe('7')
    await userEvent.clear(field)
    await userEvent.type(field, '4')

    expect(screen.getByText('Export job')).toBeDefined()
    expect(
      screen.getByRole('table', { name: 'Scratch pads that changed in the last 4 days' }),
    ).toBeDefined()
  })

  it('shows a notice when no scratch pad changed in the window that Nick picked', async () => {
    render(<HomeView home={home} loadPads={onePad} />)

    await userEvent.click(await screen.findByRole('button', { name: /^1 day/u }))

    expect(screen.getByRole('status').textContent).toBe(
      'There aren’t any scratch pads that match the filters.',
    )
    expect(screen.queryByRole('table')).toBeNull()
  })

  it('counts the scratch pads that wait for Nick next to the buttons of that filter', async () => {
    render(<HomeView home={home} loadPads={twoPadsLoaded} />)
    await screen.findByText('Export job')

    expect(screen.getByRole('button', { name: /^Any/u }).textContent).toBe('Any2')
    expect(screen.getByRole('button', { name: /^Unread only/u }).textContent).toBe('Unread only1')
  })

  it('keeps only the scratch pads that wait for Nick when Nick picks that filter', async () => {
    render(<HomeView home={home} loadPads={twoPadsLoaded} />)
    await screen.findByText('Export job')

    await userEvent.click(screen.getByRole('button', { name: /^Unread only/u }))

    expect(screen.getByText('Export job')).toBeDefined()
    expect(screen.queryByText('Retry limit')).toBeNull()
    expect(screen.getByRole('table', { name: 'Scratch pads that wait for Nick' })).toBeDefined()
  })

  it('keeps the window and the filter of the pads that wait for Nick at the same time', async () => {
    render(<HomeView home={home} loadPads={twoPadsLoaded} />)
    await screen.findByText('Export job')

    await userEvent.click(screen.getByRole('button', { name: /^Unread only/u }))
    await userEvent.click(screen.getByRole('button', { name: /^1 day/u }))

    expect(screen.getByRole('button', { name: /^All/u }).textContent).toBe('All1')
    expect(screen.getByRole('status').textContent).toBe(
      'There aren’t any scratch pads that match the filters.',
    )
  })

  it('reads the list again two minutes later, so a pad that changed moves up the table', async () => {
    const interval = vi.spyOn(globalThis, 'setInterval')
    const loadPads = vi.fn(twoPadsLoaded)
    render(<HomeView home={home} loadPads={loadPads} />)
    await screen.findByText('Export job')

    expect(interval).toHaveBeenCalledWith(expect.any(Function), 120_000)
    await act(async () => {
      interval.mock.calls[0]?.[0]()
      await Promise.resolve()
    })

    expect(loadPads).toHaveBeenCalledTimes(2)
  })

  it('keeps the window that Nick picked when it reads the list again', async () => {
    const interval = vi.spyOn(globalThis, 'setInterval')
    render(<HomeView home={home} loadPads={twoPadsLoaded} />)
    await userEvent.click(await screen.findByRole('button', { name: /^1 day/u }))

    await act(async () => {
      interval.mock.calls[0]?.[0]()
      await Promise.resolve()
    })

    expect(screen.queryByText('Export job')).toBeNull()
  })
})
