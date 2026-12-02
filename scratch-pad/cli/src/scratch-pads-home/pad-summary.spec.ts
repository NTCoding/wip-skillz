import { mkdirSync, statSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'
import {
  exportJobIndexPage,
  exportJobPadName,
  exportJobScratchPad,
  firstVersionScratchPad,
  removeTemporaryHomes,
  temporaryHome,
} from '../scratch-pad-folder/scratch-pad-folder-fixtures'
import { type ScratchPadFolder } from '../scratch-pad-folder/scratch-pad-folder'
import { padSummaries, padSummary } from './pad-summary'

const createdAt = '2026-03-14T09:30:00.000Z'
const later = new Date(Date.now() + 60_000).toISOString()

afterEach(() => {
  removeTemporaryHomes()
})

function created(folder: ScratchPadFolder): void {
  folder.read((pad) =>
    pad.appendEvent({ time: createdAt, kind: 'scratch-pad-created', by: 'agent', item: undefined }),
  )
}

function goalSet(folder: ScratchPadFolder): void {
  folder.read((pad) =>
    pad.appendEvent({ time: later, kind: 'goal-set', by: 'agent', item: undefined }),
  )
}

function bareFolder(home: string, name: string): string {
  const path = join(home, name)
  mkdirSync(join(path, 'pages'), { recursive: true })
  writeFileSync(join(path, 'pages', 'index.md'), exportJobIndexPage)
  return path
}

describe('padSummaries', () => {
  it('lists each scratch pad of the home folder', () => {
    const home = temporaryHome()
    exportJobScratchPad(home)
    bareFolder(home, '2026-03-15-retry-limit')

    expect(padSummaries(home).map((summary) => summary.name)).toStrictEqual([
      '2026-03-14-export-job',
      '2026-03-15-retry-limit',
    ])
  })

  it('lists nothing when the home folder has no scratch pads', () => {
    expect(padSummaries(temporaryHome())).toStrictEqual([])
  })
})

describe('padSummary', () => {
  it('takes the time that the scratch pad recorded when it was created', () => {
    const home = temporaryHome()
    const folder = exportJobScratchPad(home)
    created(folder)

    expect(padSummary(folder.path, exportJobPadName).created).toBe(createdAt)
  })

  it('takes the birth time of the folder when the scratch pad doesn’t record its creation', () => {
    const home = temporaryHome()
    const folder = exportJobScratchPad(home)

    expect(padSummary(folder.path, exportJobPadName).created).toBe(
      statSync(folder.path).birthtime.toISOString(),
    )
  })

  it('takes the time of the last thing that happened in the scratch pad', () => {
    const home = temporaryHome()
    const folder = exportJobScratchPad(home)
    created(folder)
    goalSet(folder)

    expect(padSummary(folder.path, exportJobPadName).updated).toBe(later)
  })

  it('takes the time of a page when the page changed after the last thing that happened', () => {
    const home = temporaryHome()
    const folder = exportJobScratchPad(home)
    created(folder)

    expect(Date.parse(padSummary(folder.path, exportJobPadName).updated)).toBeGreaterThan(
      Date.parse(createdAt),
    )
  })

  it('takes the time of a custom file when the custom file changed after the last thing', () => {
    const home = temporaryHome()
    const folder = exportJobScratchPad(home)
    created(folder)
    mkdirSync(join(folder.path, 'custom'))
    writeFileSync(join(folder.path, 'custom', 'export-steps.html'), '<p>1. Read the invoices</p>')

    expect(Date.parse(padSummary(folder.path, exportJobPadName).updated)).toBeGreaterThan(
      Date.parse(createdAt),
    )
  })

  it('counts the items that wait in the inbox of the scratch pad for the agent', () => {
    const home = temporaryHome()
    const folder = firstVersionScratchPad(home)

    expect(padSummary(folder.path, exportJobPadName).inbox).toBe(1)
  })

  it('counts none when the inbox of the scratch pad is empty', () => {
    const home = temporaryHome()
    const folder = exportJobScratchPad(home)

    expect(padSummary(folder.path, exportJobPadName).inbox).toBe(0)
  })

  it('still lists a folder that has no pad database, with the times of its files', () => {
    const home = temporaryHome()
    const path = bareFolder(home, '2026-03-15-retry-limit')
    const folderStat = statSync(path)
    const pageStat = statSync(join(path, 'pages', 'index.md'))

    expect(padSummary(path, '2026-03-15-retry-limit')).toStrictEqual({
      name: '2026-03-15-retry-limit',
      created: folderStat.birthtime.toISOString(),
      updated: new Date(pageStat.mtimeMs).toISOString(),
      inbox: 0,
    })
  })
})
