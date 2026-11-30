import { createFileRoute } from '@tanstack/react-router'
import { ApiError } from '@/api/session'
import { listUsers } from '@/api/users'
import { SettingsError, SettingsPage } from '@/modules/settings/settings-page'

export const Route = createFileRoute('/_authed/settings')({
  loader: () => listUsers(),
  component: function SettingsRoute() {
    return <SettingsPage users={Route.useLoaderData()} />
  },
  pendingComponent: () => <p className="settings-loading">Loading users…</p>,
  errorComponent: ({ error }) => (
    <SettingsError
      message={error instanceof ApiError ? error.message : 'Something went wrong. Refresh to try again.'}
    />
  ),
})
