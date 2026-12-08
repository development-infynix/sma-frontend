import { clearAuthContext } from '@/api/auth-context'
import { createFileRoute, useRouter } from '@tanstack/react-router'
import { ApiError } from '@/api/session'
import { listUsers } from '@/api/users'
import { Loader } from '@/defaultcomponents/loader'
import { SettingsError } from '@/modules/settings/settings-page'
import { StaffPage } from '@/modules/settings/staff-page'

/** Staff of the salon manager's salon, or of the cluster manager's salons (BR-39). */
export const Route = createFileRoute('/_authed/staff')({
  loader: () => listUsers(),
  component: function StaffRoute() {
    const { actor, bootstrap } = Route.useRouteContext()
    const router = useRouter()
    // Users or salons changed: drop the cached bootstrap too, then reload the screen.
    const reload = () => {
      clearAuthContext()
      void router.invalidate()
    }
    return (
      <StaffPage
        viewer={actor.role === 'cluster' ? 'cluster' : 'manager'}
        staff={Route.useLoaderData().filter((user) => user.role === 'staff')}
        salons={bootstrap.salons}
        salonName={actor.role === 'cluster' ? 'Your salons' : (bootstrap.salons[0]?.name ?? '')}
        onStaffCreated={reload}
        onStaffUpdated={reload}
      />
    )
  },
  pendingMs: 60,
  pendingMinMs: 280,
  pendingComponent: () => <Loader fill label="Loading staff…" />,
  errorComponent: ({ error }) => (
    <SettingsError
      message={error instanceof ApiError ? error.message : 'Something went wrong. Refresh to try again.'}
    />
  ),
})
