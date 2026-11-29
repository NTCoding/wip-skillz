import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { BrowserPageError } from './browser-page-error'
import { HomeView } from './home-view'

const home = '/Users/jo/scratchpads'

// The view loads once, so each test passes a function that is always the same.
const twoPads = (): Promise<string[]> =>
  Promise.resolve(['2026-03-04-retry-limit', '2026-03-14-export-job'])
const onePad = (): Promise<string[]> => Promise.resolve(['2026-03-14-export-job'])
const noPads = (): Promise<string[]> => Promise.resolve([])
const unreachable = (): Promise<string[]> =>
  Promise.reject(new BrowserPageError('The server didn’t respond.'))

describe('HomeView', () => {
  it('links to each scratch pad in the folder when the folder has scratch pads', async () => {
    render(<HomeView home={home} loadPads={twoPads} />)

    const links = await screen.findAllByRole('link')
    expect(links.map((link) => link.getAttribute('href'))).toStrictEqual([
      '/2026-03-04-retry-limit/',
      '/2026-03-14-export-job/',
    ])
  })

  it('writes the topic and the date of each scratch pad rather than its folder name', async () => {
    render(<HomeView home={home} loadPads={twoPads} />)

    expect((await screen.findByText('Export job')).closest('a')?.getAttribute('href')).toBe(
      '/2026-03-14-export-job/',
    )
    expect(screen.getByText('14 Mar 2026')).toBeDefined()
  })

  it('counts the scratch pads that it lists', async () => {
    render(<HomeView home={home} loadPads={twoPads} />)

    expect(await screen.findByText(`2 scratch pads in ${home}`)).toBeDefined()
  })

  it('counts one scratch pad in the singular when the folder has one', async () => {
    render(<HomeView home={home} loadPads={onePad} />)

    expect(await screen.findByText(`1 scratch pad in ${home}`)).toBeDefined()
  })

  it('shows the folder of the scratch pads under the heading', async () => {
    render(<HomeView home={home} loadPads={twoPads} />)

    expect((await screen.findByRole('heading', { level: 1, name: 'Scratch pads' })).tagName).toBe(
      'H1',
    )
    expect(screen.getByText(`2 scratch pads in ${home}`)).toBeDefined()
  })

  it('shows a notice instead of a list when the folder doesn’t have any scratch pads', async () => {
    render(<HomeView home={home} loadPads={noPads} />)

    expect(
      await screen.findByText('There aren’t any scratch pads in this folder yet.'),
    ).toBeDefined()
    expect(screen.queryByRole('list')).toBeNull()
  })

  it('shows the problem when the server can’t be reached', async () => {
    render(<HomeView home={home} loadPads={unreachable} />)

    expect((await screen.findByRole('note')).textContent).toBe('The server didn’t respond.')
  })

  it('says that it is loading while the names of the scratch pads are on their way', () => {
    render(<HomeView home={home} loadPads={twoPads} />)

    expect(screen.getByRole('status').textContent).toBe('Loading…')
  })
})
