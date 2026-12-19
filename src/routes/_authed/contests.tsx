import { createFileRoute } from '@tanstack/react-router'
import { ContestsPage } from '@/modules/contests/contests-page'

export const Route = createFileRoute('/_authed/contests')({
  component: function ContestsRoute() {
    const { actor, bootstrap } = Route.useRouteContext()
    return <ContestsPage actor={actor} salons={bootstrap.salons} />
  },
})
