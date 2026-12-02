import { type Message, type Thread } from './thread'

// The number of messages of a thread that the agent has read. The commands that print a thread for
// the agent record it: inbox, wait and show. A thread without a number hasn't been read at all.
export type ThreadReads = ReadonlyMap<string, number>

// The messages of Nick that the agent hasn't read yet. Every one of them needs an answer, so a
// reply is refused while the thread has one.
export function unreadMessages(thread: Thread, reads: ThreadReads): readonly Message[] {
  return thread.messages
    .slice(reads.get(thread.id) ?? 0)
    .filter((message) => message.author === 'nick')
}
