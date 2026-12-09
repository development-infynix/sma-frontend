import { createFileRoute } from '@tanstack/react-router'
import { SalesPage } from '@/modules/sales/sales-page'

export const Route = createFileRoute('/_authed/sales')({
  component: function SalesRoute() {
    // Salons come from the app's bootstrap (already scoped to this user).
    const { actor, bootstrap } = Route.useRouteContext()
    return <SalesPage actor={actor} salons={bootstrap.salons} />
  },
})
