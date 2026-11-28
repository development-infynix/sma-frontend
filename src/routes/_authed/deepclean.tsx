import { createFileRoute } from '@tanstack/react-router'
import { AuthenticatedScreen } from '@/modules/shell/authenticated-screen'

export const Route = createFileRoute('/_authed/deepclean')({
  component: () => <AuthenticatedScreen title="Deep clean" />,
})
