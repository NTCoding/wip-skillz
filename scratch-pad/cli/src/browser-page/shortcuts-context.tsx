import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react'
import { shortcutFor, takesTheKey, type ShortcutAction } from './shortcuts'

interface Shortcuts {
  // Returns the function that removes the action again, which is the cleanup of the effect that
  // registers it.
  readonly register: (action: ShortcutAction, handler: () => void) => () => void
  // The actions of the view that is on the page, which is what the panel lists.
  readonly available: ReadonlySet<ShortcutAction>
}

const shortcutsContext = createContext<Shortcuts | undefined>(undefined)

interface ShortcutsProviderProps {
  readonly children: ReactNode
  // An export of one page doesn't answer any key, because a reader of the file doesn't know the
  // keys of the scratch pad.
  readonly enabled?: boolean | undefined
}

// The page has one listener for every key. Each part of the page registers the action that it
// owns, which means that a key runs the same function as the button beside it.
export function ShortcutsProvider({ enabled = true, children }: ShortcutsProviderProps) {
  const [handlers] = useState(() => new Map<ShortcutAction, () => void>())
  const [available, setAvailable] = useState<ReadonlySet<ShortcutAction>>(new Set())
  const register = useCallback(
    (action: ShortcutAction, handler: () => void): (() => void) => {
      if (!enabled) {
        return () => undefined
      }
      handlers.set(action, handler)
      setAvailable((current) => new Set([...current, action]))
      return () => {
        handlers.delete(action)
        setAvailable((current) => {
          const without = new Set(current)
          without.delete(action)
          return without
        })
      }
    },
    [enabled, handlers],
  )
  useEffect(() => {
    const runOnShortcut = (event: KeyboardEvent): void => {
      if (!takesTheKey(event)) {
        return
      }
      const shortcut = shortcutFor(event)
      const handler = shortcut?.action === undefined ? undefined : handlers.get(shortcut.action)
      // A key that the view doesn't answer stays with the browser, which is why the default is
      // only prevented once there's something to run.
      if (handler === undefined) {
        return
      }
      event.preventDefault()
      handler()
    }
    document.addEventListener('keydown', runOnShortcut)
    return () => document.removeEventListener('keydown', runOnShortcut)
  }, [handlers])
  const shortcuts = useMemo(() => ({ register, available }), [register, available])
  return <shortcutsContext.Provider value={shortcuts}>{children}</shortcutsContext.Provider>
}

// The part of the page that owns an action registers the handler that it has. A part that has
// nothing to do in this view passes undefined, and the panel then leaves the key out.
export function useShortcutAction(action: ShortcutAction, handler: (() => void) | undefined): void {
  // Only the function is read here. The whole context changes when a key registers, and an effect
  // that depended on it would remove and register the same key on every one of those changes.
  const register = useContext(shortcutsContext)?.register
  const latest = useRef(handler)
  // The handler changes on every render, but the registration must not, so the latest one is kept
  // in the ref that the registered function reads.
  useEffect(() => {
    latest.current = handler
  })
  const enabled = handler !== undefined
  useEffect(() => {
    if (!enabled || register === undefined) {
      return undefined
    }
    return register(action, () => latest.current?.())
  }, [register, action, enabled])
}

export function useAvailableShortcuts(): ReadonlySet<ShortcutAction> {
  return useContext(shortcutsContext)?.available ?? new Set<ShortcutAction>()
}
