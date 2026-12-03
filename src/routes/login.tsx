import { createFileRoute, redirect } from '@tanstack/react-router'
import { ApiError, sessionQuery } from '@/api/session'
import { landingRoute } from '@/lib/menus'
import { LoginPage } from '@/modules/auth/authpages/login'

export const Route = createFileRoute('/login')({
  beforeLoad: async () => {
    let actor
    try {
      actor = await sessionQuery()
    } catch (error) {
      if (error instanceof ApiError && (error.status === 0 || error.status >= 500)) {
        return
      }
      throw error
    }
    if (actor) throw redirect({ to: landingRoute(actor) })
  },
  component: LoginPage,
})