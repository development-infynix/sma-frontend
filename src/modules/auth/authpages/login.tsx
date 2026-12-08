import { useNavigate } from '@tanstack/react-router'
import { clearAuthContext } from '@/api/auth-context'
import { login } from '@/api/session'
import { landingRoute } from '@/lib/menus'
import { LoginForm } from '@/modules/auth/authcomponents/loginform'

export function LoginPage() {
  const navigate = useNavigate()

  async function handleLogin(credentials: { username: string; password: string }) {
    const actor = await login(credentials)
    clearAuthContext()
    await navigate({ to: landingRoute(actor), replace: true })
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
        </header>

        <LoginForm onLogin={handleLogin} />

        <p className="auth__footer">
          Access is limited to allocated salon staff.
        </p>
      </section>
    </main>
  )
}