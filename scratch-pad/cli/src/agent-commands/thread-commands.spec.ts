import { afterEach, describe, expect, it } from 'vitest'
import {
  exportJobAddress,
  missingLinksText,
  servedLinks,
  unservedLinks,
} from '../item-links/item-links-fixtures'
import { PadDbFailureError } from '../scratch-pad-folder/pad-db-errors'
import {
  exportJobScratchPad,
  freezeClockAt,
  refuseNewEvents,
  removeTemporaryHomes,
  temporaryHome,
} from '../scratch-pad-folder/scratch-pad-folder-fixtures'
import {
  agentReadsEveryThread,
  commentAndGrammarNoteAndDecision,
  threadOnAssignedSubtask,
} from './agent-commands-fixtures'
import { nickReplies } from '../nick-actions/nick-actions'
import { readAgentInbox } from './inbox-commands'
import {
  DecisionReplyError,
  finishItem,
  replyToThread,
  showItem,
  UnreadMessagesError,
} from './thread-commands'

const time = '2026-03-14T09:30:00.000Z'
const mainTypes = { types: ['comment'] as const, includeSeen: false }
const followUp = 'And is 30 seconds enough between 2 retries?'

freezeClockAt(time)

afterEach(() => {
  removeTemporaryHomes()
})

function preparedScratchPad() {
  const folder = exportJobScratchPad(temporaryHome())
  commentAndGrammarNoteAndDecision(folder)
  agentReadsEveryThread(folder)
  return folder
}

function scratchPadWithThreadOnTask() {
  const folder = exportJobScratchPad(temporaryHome())
  threadOnAssignedSubtask(folder)
  agentReadsEveryThread(folder)
  return folder
}

describe('showItem', () => {
  it('prints the whole thread of a task with its task and a link to the thread', () => {
    expect(showItem(scratchPadWithThreadOnTask(), 'c-1', servedLinks)).toBe(
      [
        '[c-1] comment · subtask 2.2: Log each retry · waits for the agent',
        `  link: ${exportJobAddress}progress-tracker#c-1`,
        '  Nick (2026-03-14 09:30): Which log should I check?',
      ].join('\n'),
    )
  })

  it('prints the whole thread with its block', () => {
    expect(showItem(preparedScratchPad(), 'c-1', servedLinks)).toBe(
      [
        '[c-1] comment · pages/index.md:5-6 · section "Retry policy" · waits for the agent',
        `  link: ${exportJobAddress}#c-1`,
        '  selected: "The export job retries 5 times."',
        '  block:',
        '    5 | The export job retries 5 times.',
        '    6 | Each retry waits 30 seconds.',
        '  Nick (2026-03-14 09:30): Is 5 retries enough on a slow network?',
      ].join('\n'),
    )
  })

  it('prints a decision answer', () => {
    expect(showItem(preparedScratchPad(), 'd-1', servedLinks)).toBe(
      [
        '[d-1] decision · pages/index.md:9 · "Will the invoice template show the tax number?" · waits for the agent',
        `  link: ${exportJobAddress}#d-1`,
        '  Nick chose: proposal',
      ].join('\n'),
    )
  })

  it("prints that there aren't any links at the end when the server isn't running", () => {
    expect(showItem(preparedScratchPad(), 'd-1', unservedLinks)).toBe(
      [
        '[d-1] decision · pages/index.md:9 · "Will the invoice template show the tax number?" · waits for the agent',
        '  Nick chose: proposal',
        missingLinksText,
      ].join('\n'),
    )
  })

  it('records that the agent has read every message of the thread', () => {
    const folder = exportJobScratchPad(temporaryHome())
    commentAndGrammarNoteAndDecision(folder)

    showItem(folder, 'c-1', servedLinks)

    expect(folder.read((pad) => pad.readThreadReads())).toStrictEqual(new Map([['c-1', 1]]))
  })
})

describe('replyToThread', () => {
  it('prints the link to the thread on the progress tracker when the thread is on a task', () => {
    expect(replyToThread(scratchPadWithThreadOnTask(), 'c-1', 'The export log.', servedLinks)).toBe(
      `c-1 now waits for Nick\nlink: ${exportJobAddress}progress-tracker#c-1`,
    )
  })

  it('prints that the thread now waits for Nick', () => {
    expect(
      replyToThread(preparedScratchPad(), 'c-1', 'I raised the limit to 8.', servedLinks),
    ).toBe(`c-1 now waits for Nick\nlink: ${exportJobAddress}#c-1`)
  })

  it("prints that there aren't any links when the server isn't running", () => {
    expect(
      replyToThread(preparedScratchPad(), 'c-1', 'I raised the limit to 8.', unservedLinks),
    ).toBe(`c-1 now waits for Nick\n${missingLinksText}`)
  })

  it('saves the reply of the agent', () => {
    const folder = preparedScratchPad()

    replyToThread(folder, 'c-1', 'I raised the limit to 8.', servedLinks)

    expect(folder.read((pad) => pad.readThread('c-1')).messages.at(-1)).toStrictEqual({
      author: 'agent',
      text: 'I raised the limit to 8.',
      time,
    })
  })

  it('appends a thread-replied event by the agent', () => {
    const folder = preparedScratchPad()

    replyToThread(folder, 'c-1', 'I raised the limit to 8.', servedLinks)

    expect(folder.read((pad) => pad.readEvents()).at(-1)).toStrictEqual({
      number: 4,
      time,
      kind: 'thread-replied',
      by: 'agent',
      item: 'c-1',
    })
  })

  it('saves no reply when the event of the reply cannot be saved', () => {
    const folder = preparedScratchPad()
    refuseNewEvents(folder)

    expect(() => replyToThread(folder, 'c-1', 'I raised the limit to 8.', servedLinks)).toThrow(
      PadDbFailureError,
    )
    expect(folder.read((pad) => pad.readThread('c-1').messages)).toStrictEqual([
      { author: 'nick', text: 'Is 5 retries enough on a slow network?', time },
    ])
  })

  it('records the thread as read up to the reply of the agent', () => {
    const folder = preparedScratchPad()

    replyToThread(folder, 'c-1', 'I raised the limit to 8.', servedLinks)

    expect(folder.read((pad) => pad.readThreadReads()).get('c-1')).toBe(2)
  })

  it('refuses a reply when Nick wrote a message after the inbox printed the thread', () => {
    const folder = preparedScratchPad()
    readAgentInbox(folder, mainTypes, servedLinks)
    nickReplies(folder, 'c-1', followUp)

    expect(() => replyToThread(folder, 'c-1', 'I raised the limit to 8.', servedLinks)).toThrow(
      UnreadMessagesError,
    )
  })

  it('names the messages of Nick that the agent has not read', () => {
    const folder = preparedScratchPad()
    readAgentInbox(folder, mainTypes, servedLinks)
    nickReplies(folder, 'c-1', followUp)

    expect(() => replyToThread(folder, 'c-1', 'I raised the limit to 8.', servedLinks)).toThrow(
      `c-1 has 1 message from Nick that the agent hasn't read. Run "scratch-pad show c-1 --pad 2026-03-14-export-job" to read the whole thread, then reply again.`,
    )
  })

  it('keeps the thread waiting for the agent when it refuses the reply', () => {
    const folder = preparedScratchPad()
    readAgentInbox(folder, mainTypes, servedLinks)
    nickReplies(folder, 'c-1', followUp)

    expect(() => replyToThread(folder, 'c-1', 'I raised the limit to 8.', servedLinks)).toThrow(
      UnreadMessagesError,
    )
    expect(folder.read((pad) => pad.readThread('c-1').messages)).toStrictEqual([
      { author: 'nick', text: 'Is 5 retries enough on a slow network?', time },
      { author: 'nick', text: followUp, time },
    ])
    expect(folder.read((pad) => pad.readThread('c-1').waitsFor)).toBe('agent')
  })

  it('replies once show has printed the whole thread to the agent', () => {
    const folder = preparedScratchPad()
    readAgentInbox(folder, mainTypes, servedLinks)
    nickReplies(folder, 'c-1', followUp)
    showItem(folder, 'c-1', servedLinks)

    expect(replyToThread(folder, 'c-1', 'I raised the limit to 8.', servedLinks)).toBe(
      `c-1 now waits for Nick\nlink: ${exportJobAddress}#c-1`,
    )
  })

  it('throws DecisionReplyError when the id is a decision', () => {
    const folder = preparedScratchPad()

    expect(() => replyToThread(folder, 'd-1', 'Noted.', servedLinks)).toThrow(DecisionReplyError)
    expect(() => replyToThread(folder, 'd-1', 'Noted.', servedLinks)).toThrow(
      "d-1 is a decision, which can't be replied to. Change the page so that it follows Nick's answer. Then mark d-1 as done with the done command.",
    )
  })
})

describe('finishItem', () => {
  it('prints that the note is done', () => {
    expect(finishItem(preparedScratchPad(), 'g-1', 'Changed the verb.', servedLinks)).toBe(
      `g-1 is done\nlink: ${exportJobAddress}#g-1`,
    )
  })

  it('prints that the decision is done with the link to the decision', () => {
    expect(finishItem(preparedScratchPad(), 'd-1', 'Rewrote the section.', servedLinks)).toBe(
      `d-1 is done\nlink: ${exportJobAddress}#d-1`,
    )
  })

  it('saves the outcome of the note', () => {
    const folder = preparedScratchPad()

    finishItem(folder, 'g-1', 'Changed "waits" to "waits for".', servedLinks)

    expect(folder.read((pad) => pad.readThread('g-1')).outcome).toBe(
      'Changed "waits" to "waits for".',
    )
  })

  it('appends a note-done event by the agent', () => {
    const folder = preparedScratchPad()

    finishItem(folder, 'g-1', 'Changed the verb.', servedLinks)

    expect(folder.read((pad) => pad.readEvents()).at(-1)?.kind).toBe('note-done')
  })

  it('saves the outcome of the decision when the id is a decision', () => {
    const folder = preparedScratchPad()

    finishItem(folder, 'd-1', 'Rewrote the section for 8 retries.', servedLinks)

    expect(folder.read((pad) => pad.readDecisionAnswer('d-1')).outcome).toBe(
      'Rewrote the section for 8 retries.',
    )
  })

  it('appends a decision-followed event by the agent when the id is a decision', () => {
    const folder = preparedScratchPad()

    finishItem(folder, 'd-1', 'Rewrote the section for 8 retries.', servedLinks)

    expect(folder.read((pad) => pad.readEvents()).at(-1)).toMatchObject({
      kind: 'decision-followed',
      by: 'agent',
      item: 'd-1',
    })
  })
})
