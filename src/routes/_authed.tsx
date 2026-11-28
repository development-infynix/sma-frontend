import { createFileRoute, redirect } from '@tanstack/react-router'
import { bootstrapQuery, sessionQuery } from '@/api/session'
import { AuthenticatedLayout } from '@/modules/shell/authenticated-layout'

export const Route = createFileRoute('/_authed')({
  beforeLoad: async () => {
    const actor = await sessionQuery()
    if (!actor) throw redirect({ to: '/login' })
    const bootstrap = await bootstrapQuery()
    return { actor, bootstrap }
  },
  component: AuthenticatedLayout,
})
