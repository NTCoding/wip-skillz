import { afterEach, describe, expect, it } from 'vitest'
import { nickComments } from '../nick-actions/nick-actions'
import {
  exportJobScratchPad,
  removeTemporaryHomes,
  runSqlOnPadDb,
  temporaryHome,
} from './scratch-pad-folder-fixtures'
import { type ScratchPadFolder } from './scratch-pad-folder'
import { retryAnchor } from '../threads/thread-fixtures'

afterEach(() => {
  removeTemporaryHomes()
})

function scratchPadWithComment(): ScratchPadFolder {
  const folder = exportJobScratchPad(temporaryHome())
  nickComments(folder, {
    type: 'comment',
    page: 'pages/index.md',
    anchor: retryAnchor,
    text: 'Is 5 retries enough?',
  })
  return folder
}

describe('the read marks of the threads', () => {
  it("doesn't mark any thread as read when the scratch pad is created", () => {
    expect(scratchPadWithComment().read((pad) => pad.readThreadReads())).toStrictEqual(new Map())
  })

  it('marks every thread as read when a scratch pad of version 11 is migrated to version 12', () => {
    const folder = scratchPadWithComment()
    runSqlOnPadDb(folder, 'DROP TABLE thread_reads; PRAGMA user_version = 11')

    expect(folder.read((pad) => pad.readThreadReads())).toStrictEqual(new Map([['c-1', 1]]))
  })
})
