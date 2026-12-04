import { createRootRoute } from '@tanstack/react-router'
import { RootLayout } from '@/defaultcomponents/root-layout'
import { ErrorPage } from '@/defaultpages/error-page'
import { NotFoundPage } from '@/defaultpages/not-found'

export const Route = createRootRoute({
  component: RootLayout,
  notFoundComponent: NotFoundPage,
  errorComponent: ErrorPage,
})
