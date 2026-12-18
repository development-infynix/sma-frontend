import { createFileRoute } from '@tanstack/react-router'
import { ApiError } from '@/api/session'
import { listEvents } from '@/api/calendar'
import { Loader } from '@/defaultcomponents/loader'
import { CalendarPage } from '@/modules/calendar/calendar-page'
import { SettingsError } from '@/modules/settings/settings-page'

export const Route = createFileRoute('/_authed/calendar')({
  shouldReload: true,
  loader: async () => {
    return { events: await listEvents({ page: 1, except: 'announcement' }) }
  },
  component: function CalendarRoute() {
    const { actor, bootstrap } = Route.useRouteContext()
    const data = Route.useLoaderData()
    return <CalendarPage actor={actor} salons={bootstrap.salons} initial={data.events} />
  },
  pendingMs: 0,
  pendingMinMs: 280,
  pendingComponent: () => <Loader fill label="Loading tasks and meetings…" />,
  errorComponent: ({ error }) => (
    <SettingsError message={error instanceof ApiError ? error.message : 'Something went wrong. Refresh to try again.'} />
  ),
})
