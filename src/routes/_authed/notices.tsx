import { createFileRoute } from '@tanstack/react-router'
import { ApiError } from '@/api/session'
import { listEvents } from '@/api/calendar'
import { Loader } from '@/defaultcomponents/loader'
import { CalendarPage } from '@/modules/calendar/calendar-page'
import { SettingsError } from '@/modules/settings/settings-page'

/** Notices: every announcement (notice or event) the person may see, apart from Updates' tasks and meetings. */
export const Route = createFileRoute('/_authed/notices')({
  shouldReload: true,
  loader: async () => {
    return { events: await listEvents({ page: 1, type: 'announcement' }) }
  },
  component: function NoticesRoute() {
    const { actor, bootstrap } = Route.useRouteContext()
    const data = Route.useLoaderData()
    return <CalendarPage section="notices" actor={actor} salons={bootstrap.salons} initial={data.events} />
  },
  pendingMs: 0,
  pendingMinMs: 280,
  pendingComponent: () => <Loader fill label="Loading notices…" />,
  errorComponent: ({ error }) => (
    <SettingsError message={error instanceof ApiError ? error.message : 'Something went wrong. Refresh to try again.'} />
  ),
})
