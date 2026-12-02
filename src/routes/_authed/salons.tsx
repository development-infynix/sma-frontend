import { createFileRoute, redirect, useRouter } from '@tanstack/react-router'
import { ApiError, landingRoute } from '@/api/session'
import { listUsers } from '@/api/users'
import { Loader } from '@/defaultcomponents/loader'
import { SettingsError, SettingsPage } from '@/modules/settings/settings-page'
import { AuthenticatedScreen } from '@/modules/shell/authenticated-screen'

/** Cluster managers: "Salons & Users", their own salons and the people in them (BR-39). */
export const Route = createFileRoute('/_authed/salons')({
  beforeLoad: ({ context }) => {
    const { role } = context.actor
    if (role !== 'admin' && role !== 'cluster') throw redirect({ to: landingRoute(role) })
  },
  loader: ({ context }) => (context.actor.role === 'cluster' ? listUsers() : []),
  component: function SalonsRoute() {
    const { actor, bootstrap } = Route.useRouteContext()
    const users = Route.useLoaderData()
    const router = useRouter()
    if (actor.role !== 'cluster') return <AuthenticatedScreen title="Salons" />
    return (
      <SettingsPage
        viewer="cluster"
        users={users}
        salons={bootstrap.salons}
        onUserCreated={() => void router.invalidate()}
        onUserUpdated={() => void router.invalidate()}
      />
    )
  },
  pendingMs: 200,
  pendingMinMs: 300,
  pendingComponent: () => <Loader fill label="Loading users…" />,
  errorComponent: ({ error }) => (
    <SettingsError
      message={error instanceof ApiError ? error.message : 'Something went wrong. Refresh to try again.'}
    />
  ),
})
