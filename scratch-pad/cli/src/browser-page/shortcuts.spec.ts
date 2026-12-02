import { describe, expect, it } from 'vitest'
import {
  keyLabels,
  matchesShortcut,
  shortcutFor,
  shortcutGroups,
  shortcuts,
  takesTheKey,
  type ShortcutAction,
} from './shortcuts'

function keyDown(init: KeyboardEventInit): KeyboardEvent {
  return new KeyboardEvent('keydown', init)
}

function typedInto(element: HTMLElement): KeyboardEvent {
  const event = new KeyboardEvent('keydown', { key: 'c', bubbles: true, cancelable: true })
  element.dispatchEvent(event)
  return event
}

const everyAction = new Set<ShortcutAction>(
  shortcuts.flatMap((shortcut) => (shortcut.action === undefined ? [] : [shortcut.action])),
)

describe('the keys of the page', () => {
  it('finds the action of the key that Nick presses', () => {
    expect(shortcutFor(keyDown({ key: 'k', metaKey: true }))?.action).toBe('search')
    expect(shortcutFor(keyDown({ key: 'j' }))?.action).toBe('next-page')
    expect(shortcutFor(keyDown({ key: 'Enter', metaKey: true }))?.action).toBe('send-outbox')
  })

  it('finds the action of the key that opens the Inbox and of the key that goes to the next thread', () => {
    expect(shortcutFor(keyDown({ key: 'i' }))?.action).toBe('inbox')
    expect(shortcutFor(keyDown({ key: 't' }))?.action).toBe('next-thread')
  })

  it('finds the action of the key that opens the Outbox', () => {
    expect(shortcutFor(keyDown({ key: 'o' }))?.action).toBe('outbox')
  })

  it('keeps a letter with a modifier apart from the letter on its own', () => {
    expect(shortcutFor(keyDown({ key: 'K' }))?.action).toBe('previous-page')
    expect(shortcutFor(keyDown({ key: 'k', metaKey: true }))?.action).toBe('search')
  })

  it('needs the shift that a key of a letter asks for', () => {
    expect(shortcutFor(keyDown({ key: 'c' }))).toBeUndefined()
    expect(shortcutFor(keyDown({ key: 'C', shiftKey: true }))?.action).toBe('collapse-all')
  })

  it('matches a sign whether the layout types it with a shift or without one', () => {
    expect(shortcutFor(keyDown({ key: '?', shiftKey: true }))?.action).toBe('show-shortcuts')
    expect(shortcutFor(keyDown({ key: '?', shiftKey: false }))?.action).toBe('show-shortcuts')
    expect(shortcutFor(keyDown({ key: '[' }))?.action).toBe('sidebar')
  })

  it('leaves a key that the page already answers to the page', () => {
    expect(shortcutFor(keyDown({ key: 'Escape' }))?.action).toBeUndefined()
  })

  it('does not take a key that combines with alt', () => {
    expect(matchesShortcut(keyDown({ key: 'j', altKey: true }), { key: 'j' })).toBe(false)
  })

  it('takes the command key on a Mac and the control key on another machine', () => {
    const mac = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 14_1)'
    const windows = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)'
    const commandK = keyDown({ key: 'k', metaKey: true })
    const controlK = keyDown({ key: 'k', ctrlKey: true })

    expect(matchesShortcut(commandK, { key: 'k', mod: true }, mac)).toBe(true)
    // Ctrl+K deletes the line to the end in a text field of a Mac, so it isn't a shortcut there.
    expect(matchesShortcut(controlK, { key: 'k', mod: true }, mac)).toBe(false)
    expect(matchesShortcut(controlK, { key: 'k', mod: true }, windows)).toBe(true)
    expect(matchesShortcut(commandK, { key: 'k', mod: true }, windows)).toBe(false)
  })

  it('gives each key to one action', () => {
    const keys = shortcuts.map(
      (shortcut) =>
        `${shortcut.key.mod === true ? 'mod+' : ''}${shortcut.key.shift === true ? 'shift+' : ''}${shortcut.key.key.toLowerCase()}`,
    )
    expect(new Set(keys).size).toBe(keys.length)
  })
})

describe('the keys that the panel lists', () => {
  it('lists every key that the view answers and the keys that the page answers itself', () => {
    const listed = shortcutGroups(everyAction).flatMap((group) => group.rows)

    expect(listed).toHaveLength(shortcuts.length)
    expect(listed.map((row) => row.label)).toContain('Close what’s open')
  })

  it('leaves out a key that the view does not answer', () => {
    const groups = shortcutGroups(new Set<ShortcutAction>(['show-shortcuts']))

    expect(groups.flatMap((group) => group.rows.map((row) => row.label))).toStrictEqual([
      'These shortcuts',
      'Close what’s open',
    ])
  })

  it('keeps the groups in the order that Nick reads them', () => {
    expect(shortcutGroups(everyAction).map((group) => group.title)).toStrictEqual([
      'Anywhere',
      'On the page',
      'Reading',
    ])
  })
})

describe('the label of a key', () => {
  it('uses the command key on a Mac and the control key on another machine', () => {
    const mac = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 14_1)'
    const windows = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)'

    expect(keyLabels({ key: 'k', mod: true }, mac)).toStrictEqual(['⌘', 'K'])
    expect(keyLabels({ key: 'k', mod: true }, windows)).toStrictEqual(['Ctrl', 'K'])
  })

  it('prints the name of a key the way a keyboard prints it', () => {
    expect(keyLabels({ key: 'Enter', mod: true }, 'Mac')).toStrictEqual(['⌘', '↵'])
    expect(keyLabels({ key: 'Escape' }, 'Mac')).toStrictEqual(['Esc'])
    expect(keyLabels({ key: 'c', shift: true }, 'Mac')).toStrictEqual(['⇧', 'C'])
  })
})

describe('a key that reaches the shortcuts', () => {
  it('is not taken while Nick types in a field', () => {
    expect(takesTheKey(typedInto(document.createElement('textarea')))).toBe(false)
    expect(takesTheKey(typedInto(document.createElement('input')))).toBe(false)
  })

  it('is not taken when something else has already used it', () => {
    const used = new KeyboardEvent('keydown', { key: 'Escape', cancelable: true })
    used.preventDefault()

    expect(takesTheKey(used)).toBe(false)
  })

  it('is taken when Nick presses it on the page', () => {
    expect(takesTheKey(typedInto(document.body))).toBe(true)
  })
})
