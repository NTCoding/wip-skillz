import { type ShortcutGroup, type ShortcutRow } from './design-system/design-system'

// The keys of the browser page, in the order that the panel shows them. Each key does the same
// thing as a control that the page already has, so a key never adds an action that Nick can only
// reach from the keyboard.

export type ShortcutAction =
  | 'search'
  | 'send-outbox'
  | 'inbox'
  | 'outbox'
  | 'show-shortcuts'
  | 'collapse-all'
  | 'next-decision'
  | 'next-thread'
  | 'next-page'
  | 'previous-page'
  | 'sidebar'

type ShortcutGroupName = 'anywhere' | 'page' | 'reading'

interface ShortcutKey {
  readonly key: string
  // The command key on a Mac and the control key on every other machine
  readonly mod?: true
  readonly shift?: true
}

interface Shortcut {
  // A key without an action is one that the page already answers, like Escape. It's in the list so
  // that the panel tells the whole story of the keyboard without taking the listener away from the
  // page, which closes a card in the margin on the same Escape.
  readonly action: ShortcutAction | undefined
  readonly group: ShortcutGroupName
  readonly label: string
  readonly key: ShortcutKey
}

export const shortcuts: readonly Shortcut[] = [
  { action: 'search', group: 'anywhere', label: 'Search the pages', key: { key: 'k', mod: true } },
  {
    action: 'send-outbox',
    group: 'anywhere',
    label: 'Send everything in the Outbox',
    key: { key: 'Enter', mod: true },
  },
  {
    action: 'inbox',
    group: 'anywhere',
    label: 'Open your Inbox',
    key: { key: 'i' },
  },
  {
    action: 'outbox',
    group: 'anywhere',
    label: 'Open your Outbox',
    key: { key: 'o' },
  },
  {
    action: 'show-shortcuts',
    group: 'anywhere',
    label: 'These shortcuts',
    key: { key: '?' },
  },
  {
    action: 'collapse-all',
    group: 'page',
    label: 'Collapse or expand every section',
    key: { key: 'c', shift: true },
  },
  {
    action: 'next-decision',
    group: 'page',
    label: 'Go to the next decision that waits',
    key: { key: 'd' },
  },
  {
    action: 'next-thread',
    group: 'page',
    label: 'Go to the next thread that isn’t resolved',
    key: { key: 't' },
  },
  { action: 'next-page', group: 'page', label: 'Next page', key: { key: 'j' } },
  { action: 'previous-page', group: 'page', label: 'Previous page', key: { key: 'k' } },
  {
    action: 'sidebar',
    group: 'reading',
    label: 'Collapse or expand the sidebar',
    key: { key: '[' },
  },
  {
    action: undefined,
    group: 'reading',
    label: 'Close what’s open',
    key: { key: 'Escape' },
  },
]

const groupTitles: Readonly<Record<ShortcutGroupName, string>> = {
  anywhere: 'Anywhere',
  page: 'On the page',
  reading: 'Reading',
}

const groupOrder: readonly ShortcutGroupName[] = ['anywhere', 'page', 'reading']

// The panel lists only a key whose action is registered, because a key that does nothing in a view
// is worse than a key that isn't listed. A key without an action is always listed, because the
// view may still answer it.
export function shortcutGroups(available: ReadonlySet<ShortcutAction>): ShortcutGroup[] {
  return groupOrder.flatMap((group) => {
    const rows = shortcuts.flatMap((shortcut): ShortcutRow[] =>
      shortcut.group === group && (shortcut.action === undefined || available.has(shortcut.action))
        ? [{ label: shortcut.label, keys: keyLabels(shortcut.key) }]
        : [],
    )
    return rows.length === 0 ? [] : [{ title: groupTitles[group], rows }]
  })
}

const letter = /^[a-z]$/iu

const keyNames: Readonly<Record<string, string>> = {
  Enter: '↵',
  Escape: 'Esc',
  ArrowUp: '↑',
  ArrowDown: '↓',
  ArrowLeft: '←',
  ArrowRight: '→',
  ' ': 'Space',
}

// A Mac types the command key where another machine types the control key. The test browser
// reports darwin, which is why darwin counts as a Mac too.
function isMac(userAgent: string): boolean {
  return /mac|darwin/iu.test(userAgent)
}

// The key as a keyboard prints it. A reader of an export on Windows holds Ctrl, so the panel names
// the key that the machine has.
function modLabel(userAgent: string): string {
  return isMac(userAgent) ? '⌘' : 'Ctrl'
}

export function keyLabels(key: ShortcutKey, userAgent: string = navigator.userAgent): string[] {
  return [
    ...(key.mod === true ? [modLabel(userAgent)] : []),
    ...(key.shift === true ? ['⇧'] : []),
    keyNames[key.key] ?? key.key.toUpperCase(),
  ]
}

// Shift only counts for a letter, because a sign like ? or [ carries the shift in the character
// itself, and a layout can type the sign without one.
function shiftMatches(event: KeyboardEvent, key: ShortcutKey): boolean {
  return letter.test(key.key) ? event.shiftKey === (key.shift === true) : true
}

// Ctrl+K in a text field of a Mac deletes the line to the end, so the command key of a Mac is the
// only key that a shortcut with a modifier accepts there. Another machine has no such key and uses
// the control key.
function withMod(event: KeyboardEvent, userAgent: string): boolean {
  return isMac(userAgent) ? event.metaKey : event.ctrlKey
}

export function matchesShortcut(
  event: KeyboardEvent,
  key: ShortcutKey,
  userAgent: string = navigator.userAgent,
): boolean {
  return (
    withMod(event, userAgent) === (key.mod === true) &&
    shiftMatches(event, key) &&
    !event.altKey &&
    event.key.toLowerCase() === key.key.toLowerCase()
  )
}

export function shortcutFor(event: KeyboardEvent): Shortcut | undefined {
  return shortcuts.find(
    (shortcut) => shortcut.action !== undefined && matchesShortcut(event, shortcut.key),
  )
}

const typingElements = new Set(['INPUT', 'TEXTAREA', 'SELECT'])

// A key never runs while Nick types in a field, and never runs on a key that something else has
// already used, like Escape in the search palette or in a panel that closes on Escape.
export function takesTheKey(event: KeyboardEvent): boolean {
  if (event.defaultPrevented || event.repeat) {
    return false
  }
  const target = event.target
  return !(
    target instanceof HTMLElement &&
    (target.isContentEditable || typingElements.has(target.tagName))
  )
}
