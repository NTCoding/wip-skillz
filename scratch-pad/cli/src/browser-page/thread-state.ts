import { type Thread } from './api-responses'
import { type ThreadState } from './design-system/design-system'

export const threadStates: Readonly<Record<Thread['waitsFor'], ThreadState>> = {
  agent: 'waits-for-agent',
  nick: 'waits-for-nick',
  nobody: 'resolved',
}

export function isResolved(thread: Thread): boolean {
  return threadStates[thread.waitsFor] === 'resolved'
}
