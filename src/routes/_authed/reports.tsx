import { createFileRoute } from '@tanstack/react-router'
import { ApiError } from '@/api/session'
import { getReportSettings, listReports } from '@/api/reports'
import { Loader } from '@/defaultcomponents/loader'
import { ReportsPage } from '@/modules/reports/reports-page'
import { SettingsError } from '@/modules/settings/settings-page'

export const Route = createFileRoute('/_authed/reports')({
  shouldReload: true,
  loader: async () => {
    // Both at once: the list and the settings do not depend on each other.
    const [page, settings] = await Promise.all([listReports({ limit: 100 }), getReportSettings()])
    return { page, settings }
  },
  component: function ReportsRoute() {
    const { actor, bootstrap } = Route.useRouteContext()
    const data = Route.useLoaderData()
    return (
      <ReportsPage
        userId={actor.id}
        role={actor.role}
        salons={bootstrap.salons}
        initial={data.page}
        settings={data.settings}
      />
    )
  },
  pendingMs: 0,
  pendingMinMs: 280,
  pendingComponent: () => <Loader fill label="Loading reports…" />,
  errorComponent: ({ error }) => (
    <SettingsError message={error instanceof ApiError ? error.message : 'Something went wrong. Refresh to try again.'} />
  ),
})
