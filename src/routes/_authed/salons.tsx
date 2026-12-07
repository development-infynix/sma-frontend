import { createFileRoute, redirect } from '@tanstack/react-router'
import { landingRoute } from '@/lib/menus'

export const Route = createFileRoute('/_authed/salons')({
  beforeLoad: ({ context }) => {
    if (context.actor.role === 'admin' || context.actor.role === 'cluster') {
      throw redirect({ to: '/settings' })
    }
    throw redirect({ to: landingRoute(context.actor) })
  },
  component: () => null,
})
