import { createFileRoute, redirect, useRouter } from '@tanstack/react-router'
import { ApiError, landingRoute } from '@/api/session'
import { Loader } from '@/defaultcomponents/loader'
import { listUsers } from '@/api/users'
import { SettingsError, SettingsPage } from '@/modules/settings/settings-page'

export const Route = createFileRoute('/_authed/settings')({
  beforeLoad: ({ context }) => {
    if (context.actor.role !== 'admin') throw redirect({ to: landingRoute(context.actor.role) })
  },
  loader: () => listUsers(),
  component: function SettingsRoute() {
    // Salons come from the app's bootstrap (already scoped to this user).
    const { bootstrap } = Route.useRouteContext()
    const router = useRouter()
    return (
      <SettingsPage
        users={Route.useLoaderData()}
        salons={bootstrap.salons}
        // Reload the users list so the new person appears.
        onUserCreated={() => void router.invalidate()}
        // Reload after an edit, so the table shows the saved values.
        onUserUpdated={() => void router.invalidate()}
        // Reload bootstrap so the new salon appears in the Salons tab.
        onSalonCreated={() => void router.invalidate()}
        // Reload after a salon edit, so the table shows the saved values.
        onSalonUpdated={() => void router.invalidate()}
        // Reload bootstrap so a deleted salon leaves the table and the users' lists.
        onSalonArchived={() => void router.invalidate()}
      />
    )
  },
  // Show the loader quickly (200ms) and keep it at least 300ms so it never flashes.
  pendingMs: 200,
  pendingMinMs: 300,
  pendingComponent: () => <Loader fill label="Loading users…" />,
  errorComponent: ({ error }) => (
    <SettingsError
      message={error instanceof ApiError ? error.message : 'Something went wrong. Refresh to try again.'}
    />
  ),
})
