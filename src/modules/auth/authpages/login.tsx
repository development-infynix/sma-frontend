import { useState } from 'react'
import { useNavigate } from '@tanstack/react-router'
import { clearAuthContext } from '@/api/auth-context'
import { ApiError, login } from '@/api/session'
import { landingRoute } from '@/lib/menus'
import { LoginForm } from '@/modules/auth/authcomponents/loginform'

type QuickAccount = { label: string; username: string; password: string }

/**
 * Quick login: one pill per role signs straight in. The accounts come from VITE_QUICK_LOGIN_ACCOUNTS in
 * frontend/.env (never committed: the repo is public), as JSON [{label, username, password}]. Shown only
 * in local development, or a build made with VITE_QUICK_LOGIN=true; a normal production build has none.
 * Cloudflare Pages reads both variables at build time: after changing them, redeploy.
 */
const QUICK_LOGIN: QuickAccount[] =
  import.meta.env.DEV || import.meta.env.VITE_QUICK_LOGIN === 'true' ? readQuickAccounts(import.meta.env.VITE_QUICK_LOGIN_ACCOUNTS) : []

function readQuickAccounts(raw: string | undefined): QuickAccount[] {
  if (!raw) return []
  try {
    const list: unknown = JSON.parse(raw)
    if (!Array.isArray(list)) return []
    return list.filter(
      (item): item is QuickAccount =>
        typeof item === 'object' && item !== null && typeof item.label === 'string' && typeof item.username === 'string' && typeof item.password === 'string',
    )
  } catch {
    return []
  }
}

export function LoginPage() {
  const navigate = useNavigate()
  const [quick, setQuick] = useState<string | null>(null)
  const [quickError, setQuickError] = useState<string | null>(null)

  async function handleLogin(credentials: { username: string; password: string }) {
    const actor = await login(credentials)
    clearAuthContext()
    await navigate({ to: landingRoute(actor), replace: true })
  }

  async function quickLogin(account: QuickAccount) {
    if (quick) return
    setQuick(account.username)
    setQuickError(null)
    try {
      await handleLogin({ username: account.username, password: account.password })
    } catch (caught) {
      setQuickError(caught instanceof ApiError ? caught.message : 'Could not sign in. Try again.')
      setQuick(null)
    }
  }

  return (
    <main className="auth">
      <section className="auth__panel" aria-labelledby="auth-title">
        <p className="wordmark">
          Salon Manager
          <span className="wordmark__dot" aria-hidden="true">
            .
          </span>
        </p>

        <header className="auth__header">
          <h1 className="auth__title" id="auth-title">
            Sign in
          </h1>
          <p className="auth__subtitle">Daily operations for your salon.</p>
          {QUICK_LOGIN.length > 0 && (
            <div className="auth__quick" role="group" aria-label="Quick login">
              {QUICK_LOGIN.map((account) => (
                <button
                  key={account.username}
                  type="button"
                  className="auth__pill"
                  disabled={quick !== null}
                  aria-busy={quick === account.username || undefined}
                  title={`Sign in as ${account.username}`}
                  onClick={() => void quickLogin(account)}
                >
                  {account.label}
                </button>
              ))}
            </div>
          )}
          {quickError && (
            <p className="auth__error" role="alert">
              {quickError}
            </p>
          )}
        </header>

        <LoginForm onLogin={handleLogin} />

        <p className="auth__footer">
          Access is limited to allocated salon staff.
        </p>
      </section>
    </main>
  )
}