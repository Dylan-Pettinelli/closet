import { useCallback, useState } from 'react'

/** In-memory state that survives navigating away and back (not reloads). Good for filters. */
const mem = new Map<string, unknown>()

/** Set sticky state from outside a component (e.g. "Open in builder"). */
export function setSticky<T>(key: string, value: T) {
  mem.set(key, value)
}

export function useStickyState<T>(key: string, initial: T): [T, (v: T | ((p: T) => T)) => void] {
  const [v, setV] = useState<T>(() => (mem.has(key) ? (mem.get(key) as T) : initial))
  const set = useCallback(
    (next: T | ((p: T) => T)) => {
      setV((prev) => {
        const val = typeof next === 'function' ? (next as (p: T) => T)(prev) : next
        mem.set(key, val)
        return val
      })
    },
    [key],
  )
  return [v, set]
}
