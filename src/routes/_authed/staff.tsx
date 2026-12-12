import { createFileRoute, redirect } from '@tanstack/react-router'

/** Salon managers' Staff is the Settings screen; old links go there. */
export const Route = createFileRoute('/_authed/staff')({
  beforeLoad: () => {
    throw redirect({ to: '/settings' })
  },
  component: () => null,
})
