import { Outlet, useRouterState } from '@tanstack/react-router'
import { useEffect } from 'react'
import { ThemeToggle } from '@/defaultcomponents/theme-toggle'
import { Toaster } from '@/defaultcomponents/toast'
import { applyTheme, useTheme } from '@/lib/theme'

export function RootLayout() {
  const { mode } = useTheme()
  // The app shell carries its own toggle in the top bar.
  const inAppShell = useRouterState({
    select: (state) => state.matches.some((match) => match.routeId === '/_authed'),
  })

  useEffect(() => {
    const handleUnauthorized = () => window.location.replace('/login')
    window.addEventListener('session:unauthorized', handleUnauthorized)
    return () =>
      window.removeEventListener('session:unauthorized', handleUnauthorized)
  }, [])

  // index.html applies the theme before first paint; this keeps the attribute
  // correct for later changes and when that script couldn't run.
  useEffect(() => {
    applyTheme(mode)
  }, [mode])

  return (
    <>
      {!inAppShell && <ThemeToggle />}
      <Outlet />
      <Toaster />
    </>
  )
}
