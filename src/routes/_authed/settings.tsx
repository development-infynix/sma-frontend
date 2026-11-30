import { createFileRoute } from '@tanstack/react-router'
import { ApiError } from '@/api/session'
import { Loader } from '@/defaultcomponents/loader'
import { listUsers } from '@/api/users'
import { SettingsError, SettingsPage } from '@/modules/settings/settings-page'

export const Route = createFileRoute('/_authed/settings')({
  loader: () => listUsers(),
  component: function SettingsRoute() {
    return <SettingsPage users={Route.useLoaderData()} />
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
