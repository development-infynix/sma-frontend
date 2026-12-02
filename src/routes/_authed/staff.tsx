import { createFileRoute, redirect, useRouter } from '@tanstack/react-router'
import { ApiError, landingRoute } from '@/api/session'
import { listUsers } from '@/api/users'
import { Loader } from '@/defaultcomponents/loader'
import { SettingsError } from '@/modules/settings/settings-page'
import { StaffPage } from '@/modules/settings/staff-page'

/** Salon managers only: admin and cluster managers manage staff from their Users tab. */
export const Route = createFileRoute('/_authed/staff')({
  beforeLoad: ({ context }) => {
    if (context.actor.role !== 'manager') throw redirect({ to: landingRoute(context.actor.role) })
  },
  loader: () => listUsers(),
  component: function StaffRoute() {
    const { bootstrap } = Route.useRouteContext()
    const router = useRouter()
    return (
      <StaffPage
        staff={Route.useLoaderData()}
        salonName={bootstrap.salons[0]?.name ?? ''}
        onStaffCreated={() => void router.invalidate()}
        onStaffUpdated={() => void router.invalidate()}
      />
    )
  },
  pendingMs: 200,
  pendingMinMs: 300,
  pendingComponent: () => <Loader fill label="Loading staff…" />,
  errorComponent: ({ error }) => (
    <SettingsError
      message={error instanceof ApiError ? error.message : 'Something went wrong. Refresh to try again.'}
    />
  ),
})
