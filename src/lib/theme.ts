import { useSyncExternalStore } from 'react'

export type ThemeMode = 'light' | 'dark' | 'system'
export type ResolvedTheme = 'light' | 'dark'

export const THEME_STORAGE_KEY = 'theme'
const DARK_QUERY = '(prefers-color-scheme: dark)'

export function isThemeMode(value: unknown): value is ThemeMode {
  return value === 'light' || value === 'dark' || value === 'system'
}

export function readThemeMode(): ThemeMode {
  try {
    const stored = localStorage.getItem(THEME_STORAGE_KEY)
    return isThemeMode(stored) ? stored : 'system'
  } catch {
    // Storage can be blocked (private mode, disabled cookies); system is the safe default.
    return 'system'
  }
}

export function resolveTheme(mode: ThemeMode): ResolvedTheme {
  if (mode !== 'system') return mode
  if (typeof window === 'undefined' || !window.matchMedia) return 'light'
  return window.matchMedia(DARK_QUERY).matches ? 'dark' : 'light'
}

export function applyTheme(mode: ThemeMode): ResolvedTheme {
  const resolved = resolveTheme(mode)
  if (typeof document !== 'undefined') {
    document.documentElement.dataset.theme = resolved
  }
  return resolved
}

let currentMode: ThemeMode =
  typeof localStorage === 'undefined' ? 'system' : readThemeMode()

const listeners = new Set<() => void>()

function emit() {
  for (const listener of listeners) listener()
}

export function setThemeMode(mode: ThemeMode) {
  currentMode = mode
  applyTheme(mode)
  try {
    localStorage.setItem(THEME_STORAGE_KEY, mode)
  } catch {
    // A mode that cannot be persisted still applies for this session.
  }
  emit()
}

// From system, the first press pins the opposite of what is on screen.
export function toggleThemeMode() {
  setThemeMode(resolveTheme(currentMode) === 'dark' ? 'light' : 'dark')
}

export function subscribeTheme(listener: () => void) {
  listeners.add(listener)

  // In system mode the resolved theme follows the OS, so both events re-apply it.
  const media = window.matchMedia(DARK_QUERY)
  const onSchemeChange = () => {
    if (currentMode === 'system') {
      applyTheme(currentMode)
      emit()
    }
  }

  const onStorage = (event: StorageEvent) => {
    if (event.key !== THEME_STORAGE_KEY) return
    currentMode = isThemeMode(event.newValue) ? event.newValue : 'system'
    applyTheme(currentMode)
    emit()
  }

  media.addEventListener('change', onSchemeChange)
  window.addEventListener('storage', onStorage)

  return () => {
    listeners.delete(listener)
    media.removeEventListener('change', onSchemeChange)
    window.removeEventListener('storage', onStorage)
  }
}

export function useTheme() {
  const mode = useSyncExternalStore(
    subscribeTheme,
    () => currentMode,
    () => 'system' as ThemeMode,
  )

  return {
    mode,
    resolved: resolveTheme(mode),
    setMode: setThemeMode,
    toggle: toggleThemeMode,
  }
}
