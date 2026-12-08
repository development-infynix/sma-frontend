import { createFileRoute } from '@tanstack/react-router'
import { ApiError } from '@/api/session'
import { listEvents } from '@/api/calendar'
import { Loader } from '@/defaultcomponents/loader'
import { todayInKolkata } from '@/lib/dates'
import { CalendarPage } from '@/modules/calendar/calendar-page'
import { monthRange } from '@/modules/calendar/labels'
import { SettingsError } from '@/modules/settings/settings-page'

export const Route = createFileRoute('/_authed/calendar')({
  shouldReload: true,
  loader: async () => {
    const month = todayInKolkata().slice(0, 7)
    return { month, events: await listEvents(monthRange(month)) }
  },
  component: function CalendarRoute() {
    const { actor, bootstrap } = Route.useRouteContext()
    const data = Route.useLoaderData()
    return <CalendarPage actor={actor} salons={bootstrap.salons} initialMonth={data.month} initial={data.events} />
  },
  pendingMs: 0,
  pendingMinMs: 280,
  pendingComponent: () => <Loader fill label="Loading calendar…" />,
  errorComponent: ({ error }) => (
    <SettingsError message={error instanceof ApiError ? error.message : 'Something went wrong. Refresh to try again.'} />
  ),
})
