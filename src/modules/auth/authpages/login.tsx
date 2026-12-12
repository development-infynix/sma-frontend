import { useEffect, useState } from 'react'
import { useNavigate } from '@tanstack/react-router'
import { Popover, PopoverContent, PopoverTitle, PopoverTrigger } from '@ui-sdk/react/popover'
import { KeyRound } from 'lucide-react'
import { clearAuthContext } from '@/api/auth-context'
import { ApiError, login } from '@/api/session'
import { landingRoute } from '@/lib/menus'
import { LoginForm } from '@/modules/auth/authcomponents/loginform'

type QuickAccount = { label: string; username: string; password: string }

/**
 * Quick login: the Login credentials popup lists one account per role; choosing one signs straight in. In local development the accounts come from
 * VITE_QUICK_LOGIN_ACCOUNTS in frontend/.env (never committed: the repo is public). On Cloudflare Pages
 * they come at run time from the /quick-login Function, which serves them only when the Pages
 * variable VITE_QUICK_LOGIN is "true" (Text variables reach Functions, not the build).
 */
const DEV_ACCOUNTS: QuickAccount[] = import.meta.env.DEV ? readQuickAccounts(import.meta.env.VITE_QUICK_LOGIN_ACCOUNTS) : []

function readQuickAccounts(raw: string | undefined): QuickAccount[] {
  if (!raw) return []
  try {
    return validAccounts(JSON.parse(raw))
  } catch {
    return []
  }
}

function validAccounts(list: unknown): QuickAccount[] {
  if (!Array.isArray(list)) return []
  return list.filter(
    (item): item is QuickAccount =>
      typeof item === 'object' && item !== null && typeof item.label === 'string' && typeof item.username === 'string' && typeof item.password === 'string',
  )
}

/** The popup's accounts: the local .env in development, else the /quick-login Function (none if it is off or absent). */
function useQuickAccounts(): QuickAccount[] {
  const [accounts, setAccounts] = useState<QuickAccount[]>(DEV_ACCOUNTS)
  useEffect(() => {
    if (import.meta.env.DEV) return
    let alive = true
    fetch('/quick-login', { headers: { accept: 'application/json' } })
      .then((response) => (response.ok && response.headers.get('content-type')?.includes('json') ? response.json() : []))
      .then((list: unknown) => { if (alive) setAccounts(validAccounts(list)) })
      .catch(() => {})
    return () => {
      alive = false
    }
  }, [])
  return accounts
}

export function LoginPage() {
  const navigate = useNavigate()
  const quickAccounts = useQuickAccounts()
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
          {quickAccounts.length > 0 && (
            <div className="auth__quick">
              <Popover>
                <PopoverTrigger className="btn auth__credentials" data-variant="secondary">
                  <KeyRound aria-hidden="true" size={16} />
                  Login credentials
                </PopoverTrigger>
                <PopoverContent className="reports-filter__popup auth__roles" align="start" sideOffset={8}>
                  <PopoverTitle className="auth__roles-title">Sign in as</PopoverTitle>
                  {quickAccounts.map((account) => (
                    <button
                      key={account.username}
                      type="button"
                      className="auth__role"
                      disabled={quick !== null}
                      aria-busy={quick === account.username || undefined}
                      onClick={() => void quickLogin(account)}
                    >
                      <span>{account.label}</span>
                      <span className="auth__role-user">{quick === account.username ? 'Signing in…' : account.username}</span>
                    </button>
                  ))}
                  {quickError && (
                    <p className="auth__error" role="alert">
                      {quickError}
                    </p>
                  )}
                </PopoverContent>
              </Popover>
            </div>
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