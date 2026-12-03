import { createFileRoute, redirect } from '@tanstack/react-router'
import { ApiError, sessionQuery } from '@/api/session'
import { landingRoute } from '@/lib/menus'

export const Route = createFileRoute('/')({
  beforeLoad: async () => {
    let actor
    try {
      actor = await sessionQuery()
    } catch (error) {
      if (error instanceof ApiError && (error.status === 0 || error.status >= 500)) {
        throw redirect({ to: '/login' })
      }
      throw error
    }
    throw redirect({ to: actor ? landingRoute(actor) : '/login' })
  },
})