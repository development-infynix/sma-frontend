import { Button } from '@ui-sdk/react/button'
import { Field, FieldError, FieldLabel } from '@ui-sdk/react/field'
import { Input } from '@ui-sdk/react/input'
import {
  PasswordInput,
  PasswordInputControl,
  PasswordInputToggle,
} from '@ui-sdk/react/password-input'
import { Eye, EyeOff } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import type { LoginCredentials } from '@/api/session'

type LoginFormProps = {
  onLogin: (credentials: LoginCredentials) => Promise<void>
}

export function LoginForm({ onLogin }: LoginFormProps) {
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [pending, setPending] = useState(false)

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (pending) return

    setPending(true)
    setError(null)
    try {
      await onLogin({ username, password })
    } catch (cause) {
      setError(
        cause instanceof Error ? cause.message : 'Unable to sign in. Try again.',
      )
    } finally {
      setPending(false)
    }
  }

  return (
    <form className="auth__form" onSubmit={handleSubmit}>
      {error && (
        <p className="auth__error" role="alert">
          {error}
        </p>
      )}

      <Field name="username">
        <FieldLabel>Username</FieldLabel>
        <Input
          autoCapitalize="none"
          autoComplete="username"
          disabled={pending}
          onValueChange={(value) => {
            setUsername(value)
            setError(null)
          }}
          required
          spellCheck={false}
          value={username}
        />
        <FieldError match="valueMissing">Enter your username.</FieldError>
      </Field>

      <Field name="password">
        <FieldLabel>Password</FieldLabel>
        <PasswordInput
          disabled={pending}
          name="password"
          onValueChange={(value) => {
            setPassword(value)
            setError(null)
          }}
          required
          value={password}
        >
          <PasswordInputControl />
          <PasswordInputToggle aria-label="Show password">
            {(state) =>
              state.visible ? (
                <EyeOff aria-hidden="true" />
              ) : (
                <Eye aria-hidden="true" />
              )
            }
          </PasswordInputToggle>
        </PasswordInput>
        <FieldError match="valueMissing">Enter your password.</FieldError>
      </Field>

      <Button
        className="btn auth__submit"
        data-variant="primary"
        disabled={pending}
        pendingAnnouncement="Signing in"
        type="submit"
      >
        Sign in
      </Button>
    </form>
  )
}