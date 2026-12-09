import { createFileRoute, redirect } from '@tanstack/react-router'
import { landingRoute } from '@/lib/menus'

/** The Notifications menu was removed; old links go to the person's usual screen. */
export const Route = createFileRoute('/_authed/notifications')({
  beforeLoad: ({ context }) => {
    throw redirect({ to: landingRoute(context.actor) })
  },
  component: () => null,
})
