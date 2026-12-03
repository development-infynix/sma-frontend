import { useEffect, useState } from 'react'
import { ApiError } from '@/api/session'

type Loaded<T> = { key: string | null; data?: T; error?: string }

/**
 * Loads data for `key` and loads again when it changes; null loads nothing. `initial` is used
 * for `initialKey` instead of a first request (data already loaded by the route).
 */
export function useLoad<T>(key: string | null, load: () => Promise<T>, initial?: { key: string; data: T }) {
  const [state, setState] = useState<Loaded<T>>(initial ?? { key })
  // A new key starts empty (React's pattern for resetting state when a prop changes).
  if (state.key !== key) setState({ key })

  useEffect(() => {
    if (key === null || (initial && initial.key === key && state.data !== undefined)) return
    let alive = true
    load().then(
      (data) => alive && setState({ key, data }),
      (caught: unknown) =>
        alive && setState({ key, error: caught instanceof ApiError ? caught.message : 'Something went wrong. Try again.' }),
    )
    return () => {
      alive = false
    }
    // Only the key decides when to load.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key])

  const current = state.key === key ? state : { key }
  return {
    data: current.data,
    error: current.error,
    /** Replace the loaded value, e.g. with what a save returned. */
    set: (data: T) => setState({ key, data }),
  }
}
