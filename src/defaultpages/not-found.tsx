import { Link } from '@tanstack/react-router'
import { Illustration404 } from '@/defaultcomponents/illustration-404'

/** Any address the app does not know: the 404 illustration, a message and the way back. */
export function NotFoundPage() {
  return (
    <main className="error-page">
      <Illustration404 className="error-page__art" />
      <h1 className="error-page__title">Page not found</h1>
      <p className="error-page__text">The page you are looking for does not exist or has moved.</p>
      <Link className="btn" data-variant="primary" to="/">
        Back to start
      </Link>
    </main>
  )
}
