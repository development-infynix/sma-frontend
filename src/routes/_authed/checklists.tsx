import { createFileRoute } from '@tanstack/react-router'
import { getDay, listDays } from '@/api/checklists'
import { ApiError } from '@/api/session'
import { Loader } from '@/defaultcomponents/loader'
import { todayInKolkata } from '@/lib/dates'
import { ChecklistsPage } from '@/modules/checklists/checklists-page'
import { SettingsError } from '@/modules/settings/settings-page'

export const Route = createFileRoute('/_authed/checklists')({
  loader: async ({ context }) => {
    const { actor, bootstrap } = context
    const salon = bootstrap.salons[0]
    if (actor.role === 'manager') {
      return salon ? { today: await getDay(salon.id, todayInKolkata()) } : {}
    }
    if (actor.role !== 'admin' && bootstrap.salons.length === 0) return {}
    // The first page: this month, every salon.
    return { days: await listDays({ month: todayInKolkata().slice(0, 7) }) }
  },
  component: function ChecklistsRoute() {
    const { actor, bootstrap } = Route.useRouteContext()
    const data = Route.useLoaderData()
    return <ChecklistsPage role={actor.role} salons={bootstrap.salons} today={data.today} days={data.days} />
  },
  pendingMs: 60,
  pendingMinMs: 280,
  pendingComponent: () => <Loader fill label="Loading checklists…" />,
  errorComponent: ({ error }) => (
    <SettingsError message={error instanceof ApiError ? error.message : 'Something went wrong. Refresh to try again.'} />
  ),
})
