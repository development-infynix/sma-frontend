import { useRouter, type ErrorComponentProps } from '@tanstack/react-router'
import { useState } from 'react'
import { Button } from '@ui-sdk/react/button'
import { RotateCw } from 'lucide-react'
import { clearAuthContext } from '@/api/auth-context'
import { ApiError } from '@/api/session'
import { Illustration404 } from '@/defaultcomponents/illustration-404'

/** The app's error screen: a clear message for an unreachable server, and a retry. */
export function ErrorPage({ error }: ErrorComponentProps) {
  const router = useRouter()
  const [retrying, setRetrying] = useState(false)
  const unreachable = error instanceof ApiError && (error.status === 0 || error.status >= 500)

  async function retry() {
    setRetrying(true)
    try {
      clearAuthContext()
      await router.invalidate()
    } finally {
      setRetrying(false)
    }
  }

  return (
    <main className="error-page" role="alert">
      <Illustration404 className="error-page__art" />
      <h1 className="error-page__title">{unreachable ? "Can't reach the server" : 'Something went wrong'}</h1>
      <p className="error-page__text">
        {unreachable
          ? 'Check your internet connection. If it works, the server may be restarting; try again in a moment.'
          : error instanceof Error && error.message
            ? error.message
            : 'Refresh the page to try again.'}
      </p>
      <Button className="btn" data-variant="primary" disabled={retrying} onClick={() => void retry()}>
        <RotateCw aria-hidden="true" size={16} />
        {retrying ? 'Trying…' : 'Try again'}
      </Button>
    </main>
  )
}
