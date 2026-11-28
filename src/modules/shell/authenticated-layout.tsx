import { useRouteContext } from '@tanstack/react-router'
import { AppShell } from './app-shell'

export function AuthenticatedLayout() {
  const { actor, bootstrap } = useRouteContext({ from: '/_authed' })
  return <AppShell actor={actor} unreadCount={bootstrap.unreadCount} />
}
