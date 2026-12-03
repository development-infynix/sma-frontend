import { createFileRoute, useRouter } from '@tanstack/react-router'
import { ApiError } from '@/api/session'
import { listUsers } from '@/api/users'
import { Loader } from '@/defaultcomponents/loader'
import { SettingsError, SettingsPage } from '@/modules/settings/settings-page'
import { AuthenticatedScreen } from '@/modules/shell/authenticated-screen'

/** "Salons & Users" for either manager: their own salons and the people in them (BR-39). */
export const Route = createFileRoute('/_authed/salons')({
  loader: ({ context }) => (context.actor.role === 'cluster' || context.actor.role === 'manager' ? listUsers() : []),
  component: function SalonsRoute() {
    const { actor, bootstrap } = Route.useRouteContext()
    const users = Route.useLoaderData()
    const router = useRouter()
    if (actor.role !== 'cluster' && actor.role !== 'manager') return <AuthenticatedScreen title="Salons" />
    return (
      <SettingsPage
        viewer={actor.role}
        users={users}
        salons={bootstrap.salons}
        onUserCreated={() => void router.invalidate()}
        onUserUpdated={() => void router.invalidate()}
      />
    )
  },
  pendingMs: 60,
  pendingMinMs: 280,
  pendingComponent: () => <Loader fill label="Loading users…" />,
  errorComponent: ({ error }) => (
    <SettingsError
      message={error instanceof ApiError ? error.message : 'Something went wrong. Refresh to try again.'}
    />
  ),
})
