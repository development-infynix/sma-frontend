import { createFileRoute } from '@tanstack/react-router'
import { listClients } from '@/api/clients'
import { ApiError } from '@/api/session'
import { Loader } from '@/defaultcomponents/loader'
import { ClientsPage } from '@/modules/clients/clients-page'
import { SettingsError } from '@/modules/settings/settings-page'

export const Route = createFileRoute('/_authed/clients')({
  shouldReload: true,
  loader: async () => ({ first: await listClients({}) }),
  component: function ClientsRoute() {
    const { actor } = Route.useRouteContext()
    const { first } = Route.useLoaderData()
    return <ClientsPage role={actor.role} initial={first} />
  },
  pendingMs: 0,
  pendingMinMs: 280,
  pendingComponent: () => <Loader fill label="Loading clients…" />,
  errorComponent: ({ error }) => (
    <SettingsError message={error instanceof ApiError ? error.message : 'Something went wrong. Refresh to try again.'} />
  ),
})
