import { describe, expect, it } from 'vitest'
import { type Message } from './thread'
import { aThread } from './thread-fixtures'
import { unreadMessages, type ThreadReads } from './thread-reads'

const firstMessage: Message = {
  author: 'nick',
  text: 'Is 5 retries enough on a slow network?',
  time: '2026-03-14T09:30:00.000Z',
}
const replyOfAgent: Message = {
  author: 'agent',
  text: 'I raised the limit to 8.',
  time: '2026-03-14T09:34:00.000Z',
}
const followUp: Message = {
  author: 'nick',
  text: 'And is 30 seconds enough between 2 retries?',
  time: '2026-03-14T09:36:00.000Z',
}
const threadWithFollowUp = aThread({ messages: [firstMessage, replyOfAgent, followUp] })
const threadWithReplyOfAgent = aThread({ messages: [firstMessage, replyOfAgent] })

function readsOf(id: string, messages: number): ThreadReads {
  return new Map([[id, messages]])
}

describe('unreadMessages', () => {
  it('returns the message of Nick that came after the messages that the agent read', () => {
    expect(unreadMessages(threadWithFollowUp, readsOf('c-1', 2))).toStrictEqual([followUp])
  })

  it("returns every message of Nick when the agent hasn't read the thread", () => {
    expect(unreadMessages(threadWithFollowUp, new Map())).toStrictEqual([firstMessage, followUp])
  })

  it('returns nothing when the agent has read every message', () => {
    expect(unreadMessages(threadWithFollowUp, readsOf('c-1', 3))).toStrictEqual([])
  })

  it("doesn't count the messages of the agent", () => {
    expect(unreadMessages(threadWithReplyOfAgent, readsOf('c-1', 1))).toStrictEqual([])
  })
})
