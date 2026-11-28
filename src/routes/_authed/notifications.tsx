import { createFileRoute } from '@tanstack/react-router'
import { AuthenticatedScreen } from '@/modules/shell/authenticated-screen'

export const Route = createFileRoute('/_authed/notifications')({
  component: () => <AuthenticatedScreen title="Notifications" />,
})
