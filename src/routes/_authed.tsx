import { createFileRoute, redirect } from '@tanstack/react-router'
import { authContext } from '@/api/auth-context'
import { Loader } from '@/defaultcomponents/loader'
import { landingRoute, mayOpen, screensFor } from '@/lib/menus'
import { AuthenticatedLayout } from '@/modules/shell/authenticated-layout'

export const Route = createFileRoute('/_authed')({
  beforeLoad: async ({ location }) => {
    // Cached for the tab (authContext): a menu switch does not wait on /auth/me and /bootstrap.
    const context = await authContext()
    if (!context) throw redirect({ to: '/login' })
    const { actor, bootstrap } = context
    // BR-42: a screen whose menu is off; the server refuses its data as well.
    if (!mayOpen(actor, location.pathname) && screensFor(actor).length > 0) {
      throw redirect({ to: landingRoute(actor) })
    }
    return { actor, bootstrap }
  },
  pendingMs: 0,
  pendingMinMs: 280,
  pendingComponent: () => <Loader fill label="Loading screen…" />,
  component: AuthenticatedLayout,
})
