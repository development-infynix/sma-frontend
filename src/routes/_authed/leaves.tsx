import { createFileRoute } from '@tanstack/react-router'
import { LeavesPage } from '@/modules/leaves/leaves-page'

export const Route = createFileRoute('/_authed/leaves')({
  component: function LeavesRoute() {
    // Salons come from the app's bootstrap (already scoped to this user; every salon for HR).
    const { actor, bootstrap } = Route.useRouteContext()
    return <LeavesPage actor={actor} salons={bootstrap.salons} />
  },
})
