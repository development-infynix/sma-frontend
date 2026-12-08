import { useEffect } from 'react'
import { useRouteContext, useRouter } from '@tanstack/react-router'
import { onAuthContextChange } from '@/api/auth-context'
import { AppShell } from './app-shell'

export function AuthenticatedLayout() {
  const { actor, bootstrap } = useRouteContext({ from: '/_authed' })
  const router = useRouter()
  // The background check found the signed-in context changed (a menu turned off, a new salon, a
  // signed-out session): reload with it, so the menus update and BR-42 sends the person on.
  useEffect(() => onAuthContextChange(() => void router.invalidate()), [router])
  return <AppShell actor={actor} unreadCount={bootstrap.unreadCount} />
}
