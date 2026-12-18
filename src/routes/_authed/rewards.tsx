import { createFileRoute } from '@tanstack/react-router'
import { RewardsPage } from '@/modules/rewards/rewards-page'

export const Route = createFileRoute('/_authed/rewards')({
  component: function RewardsRoute() {
    const { actor } = Route.useRouteContext()
    return <RewardsPage actor={actor} />
  },
})
