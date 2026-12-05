import { createFileRoute, redirect } from '@tanstack/react-router'
import { bootstrapQuery, sessionQuery } from '@/api/session'
import { Loader } from '@/defaultcomponents/loader'
import { landingRoute, mayOpen, screensFor } from '@/lib/menus'
import { AuthenticatedLayout } from '@/modules/shell/authenticated-layout'

export const Route = createFileRoute('/_authed')({
  beforeLoad: async ({ location }) => {
    const actor = await sessionQuery()
    if (!actor) throw redirect({ to: '/login' })
    // BR-42: a screen whose menu is off; the server refuses its data as well.
    if (!mayOpen(actor, location.pathname) && screensFor(actor).length > 0) {
      throw redirect({ to: landingRoute(actor) })
    }
    const bootstrap = await bootstrapQuery()
    return { actor, bootstrap }
  },
  pendingMs: 0,
  pendingMinMs: 280,
  pendingComponent: () => <Loader fill label="Loading screen…" />,
  component: AuthenticatedLayout,
})
