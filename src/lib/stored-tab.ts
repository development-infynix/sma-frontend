import { useState } from 'react'

/**
 * A page's open tab, kept in this browser (localStorage) so a reload reopens it. A stored value that is
 * not one of `tabs` (renamed, or no longer allowed for this person) gives `first` instead, the first tab unless named.
 */
export function useStoredTab<T extends string>(key: string, tabs: readonly T[], first: T = tabs[0]!): [T, (tab: T) => void] {
  const [chosen, setChosen] = useState<T | null>(() => read(key, tabs))
  const current = chosen && tabs.includes(chosen) ? chosen : first

  function choose(tab: T) {
    setChosen(tab)
    try {
      localStorage.setItem(key, tab)
    } catch {
      // Storage off (private mode): the tab simply is not remembered.
    }
  }

  return [current, choose]
}

function read<T extends string>(key: string, tabs: readonly T[]): T | null {
  try {
    const stored = localStorage.getItem(key)
    return tabs.includes(stored as T) ? (stored as T) : null
  } catch {
    return null
  }
}
