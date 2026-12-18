import { createFileRoute } from '@tanstack/react-router'
import { DeepCleanPage } from '@/modules/deepclean/deepclean-page'

export const Route = createFileRoute('/_authed/deepclean')({
  component: function DeepCleanRoute() {
    const { actor, bootstrap } = Route.useRouteContext()
    return <DeepCleanPage role={actor.role} salons={bootstrap.salons} />
  },
})
