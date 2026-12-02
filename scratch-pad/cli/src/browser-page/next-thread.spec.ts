import { describe, expect, it } from 'vitest'
import { type Thread } from './api-responses'
import { nextThreadAfter } from './next-thread'
import { retryQuestion, toneNote } from './pad-thread-fixtures'

const resolved: Thread = { ...retryQuestion, id: 'c-5', waitsFor: 'nobody' }

// The order of the threads on the page, which is the order that the page places them in.
const onThePage = [toneNote, retryQuestion, resolved]

describe('the thread that the key goes to', () => {
  it('goes to the next thread that isn’t resolved', () => {
    expect(nextThreadAfter(onThePage, toneNote.id)).toBe(retryQuestion)
  })

  it('goes back to the first thread that isn’t resolved after the last one', () => {
    expect(nextThreadAfter(onThePage, retryQuestion.id)).toBe(toneNote)
  })

  it('starts at the first thread that isn’t resolved when another card is open', () => {
    expect(nextThreadAfter(onThePage, 'd-1')).toBe(toneNote)
    expect(nextThreadAfter(onThePage, undefined)).toBe(toneNote)
  })

  it('skips a thread that Nick has resolved', () => {
    expect(nextThreadAfter([toneNote, resolved], toneNote.id)).toBe(toneNote)
  })

  it('has nowhere to go when every thread is resolved', () => {
    expect(nextThreadAfter([resolved], undefined)).toBeUndefined()
    expect(nextThreadAfter([], undefined)).toBeUndefined()
  })
})
