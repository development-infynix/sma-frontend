import { createFileRoute } from '@tanstack/react-router'
import { ApiError } from '@/api/session'
import { getReportSettings, listReports } from '@/api/reports'
import { Loader } from '@/defaultcomponents/loader'
import { ReportsPage } from '@/modules/reports/reports-page'
import { SettingsError } from '@/modules/settings/settings-page'

export const Route = createFileRoute('/_authed/reports')({
  shouldReload: true,
  loader: async () => ({
    page: await listReports({ limit: 100 }),
    settings: await getReportSettings(),
  }),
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
