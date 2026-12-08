import { clearAuthContext } from '@/api/auth-context'
import { createFileRoute, redirect, useRouter } from '@tanstack/react-router'
import { ApiError } from '@/api/session'
import { landingRoute } from '@/lib/menus'
import { Loader } from '@/defaultcomponents/loader'
import { listUsers } from '@/api/users'
import { SettingsError, SettingsPage } from '@/modules/settings/settings-page'

export const Route = createFileRoute('/_authed/settings')({
  beforeLoad: ({ context }) => {
    if (context.actor.role !== 'admin' && context.actor.role !== 'cluster') {
      throw redirect({ to: landingRoute(context.actor) })
    }
  },
  loader: () => listUsers(),
  component: function SettingsRoute() {
    // Salons come from the app's bootstrap (already scoped to this user).
    const { actor, bootstrap } = Route.useRouteContext()
    const router = useRouter()
    // Users or salons changed: drop the cached bootstrap too, then reload the screen.
    const reload = () => {
      clearAuthContext()
      void router.invalidate()
    }
    return (
      <SettingsPage
        viewer={actor.role === 'cluster' ? 'cluster' : 'admin'}
        users={Route.useLoaderData()}
        salons={bootstrap.salons}
        // Reload the users list so the new person appears.
        onUserCreated={reload}
        // Reload after an edit, so the table shows the saved values.
        onUserUpdated={reload}
        // Reload bootstrap so the new salon appears in the Salons tab.
        onSalonCreated={reload}
        // Reload after a salon edit, so the table shows the saved values.
        onSalonUpdated={reload}
        // Reload bootstrap so a deleted salon leaves the table and the users' lists.
        onSalonArchived={reload}
      />
    )
  },
  pendingMs: 0,
  pendingMinMs: 280,
  pendingComponent: () => <Loader fill label="Loading users…" />,
  errorComponent: ({ error }) => (
    <SettingsError
      message={error instanceof ApiError ? error.message : 'Something went wrong. Refresh to try again.'}
    />
  ),
})
