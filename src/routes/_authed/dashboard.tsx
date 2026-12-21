import { createFileRoute } from '@tanstack/react-router'
import { DashboardPage } from '@/modules/dashboard/dashboard-page'
import { MyDashboardPage } from '@/modules/dashboard/my-dashboard'
import { SalonDashboardPage } from '@/modules/dashboard/salon-dashboard'

export const Route = createFileRoute('/_authed/dashboard')({
  component: function DashboardRoute() {
    const { actor, bootstrap: { salons } } = Route.useRouteContext()
    if (actor.role === 'staff') return <MyDashboardPage actor={actor} salons={salons} />
    if (actor.role === 'manager') return <SalonDashboardPage salons={salons} />
    return <DashboardPage role={actor.role} salons={salons} />
  },
})
