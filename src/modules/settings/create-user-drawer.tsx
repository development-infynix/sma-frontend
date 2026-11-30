import { useState, type FormEvent } from 'react'
import { Button } from '@ui-sdk/react/button'
import {
  Drawer,
  DrawerBackdrop,
  DrawerClose,
  DrawerContent,
  DrawerTitle,
} from '@ui-sdk/react/drawer'
import { Field, FieldError, FieldLabel } from '@ui-sdk/react/field'
import { Input } from '@ui-sdk/react/input'
import {
  PasswordInput,
  PasswordInputControl,
  PasswordInputToggle,
} from '@ui-sdk/react/password-input'
import { Radio, RadioGroup, RadioIndicator } from '@ui-sdk/react/radio'
import { Check, Eye, EyeOff, X } from 'lucide-react'
import { ApiError, type Role } from '@/api/session'
import { createUser, type UserRow } from '@/api/users'

/** The server's password rule (backend/src/auth/password-policy.ts), checked as you type. */
const PASSWORD_RULES: Array<{ label: string; test: (value: string) => boolean }> = [
  { label: 'At least 8 characters', test: (v) => v.length >= 8 },
  { label: 'A lowercase letter', test: (v) => /[a-z]/.test(v) },
  { label: 'An uppercase letter', test: (v) => /[A-Z]/.test(v) },
  { label: 'A number', test: (v) => /[0-9]/.test(v) },
  { label: 'A special character', test: (v) => /[^A-Za-z0-9\s]/.test(v) },
]

/** Admin is shown but not selectable: there is one head-office admin account (the server enforces it too). */
const ROLES: Array<{ value: Role; label: string; hint: string; disabled?: boolean }> = [
  { value: 'manager', label: 'Salon manager', hint: 'Runs one salon' },
  { value: 'cluster', label: 'Cluster manager', hint: 'Supervises a group of salons' },
  { value: 'admin', label: 'Admin', hint: 'Only one admin account', disabled: true },
]

type FieldName = 'username' | 'email'

type CreateUserDrawerProps = {
  open: boolean
  onOpenChange: (open: boolean) => void
  onCreated: (user: UserRow) => void
}

export function CreateUserDrawer({ open, onOpenChange, onCreated }: CreateUserDrawerProps) {
  return (
    <Drawer side="right" open={open} onOpenChange={onOpenChange}>
      <DrawerBackdrop className="shell-drawer__backdrop" />
      <DrawerContent className="user-drawer">
        <div className="user-drawer__head">
          <DrawerTitle className="user-drawer__title">Create user</DrawerTitle>
          <DrawerClose className="shell-icon-button" aria-label="Close" title="Close">
            <X aria-hidden="true" size={20} />
          </DrawerClose>
        </div>
        {/* Remounted on every open, so the form always starts empty. */}
        {open && <CreateUserForm onCancel={() => onOpenChange(false)} onCreated={onCreated} />}
      </DrawerContent>
    </Drawer>
  )
}

function CreateUserForm({ onCancel, onCreated }: { onCancel: () => void; onCreated: (user: UserRow) => void }) {
  const [role, setRole] = useState<Role>('manager')
  const [password, setPassword] = useState('')
  const [pending, setPending] = useState(false)
  const [formError, setFormError] = useState<string | null>(null)
  const [fieldErrors, setFieldErrors] = useState<Partial<Record<FieldName, string>>>({})

  const passwordOk = PASSWORD_RULES.every((rule) => rule.test(password))

  function clearFieldError(field: FieldName) {
    setFieldErrors((current) => ({ ...current, [field]: undefined }))
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (pending) return
    if (!passwordOk) {
      setFormError('The password does not meet every rule yet.')
      return
    }

    const data = new FormData(event.currentTarget)
    const text = (name: string) => String(data.get(name) ?? '').trim()

    setPending(true)
    setFormError(null)
    try {
      const user = await createUser({
        name: text('name'),
        role,
        username: text('username').toLowerCase(),
        email: text('email') || undefined,
        phone: text('phone') || undefined,
        password,
      })
      onCreated(user)
    } catch (error) {
      if (error instanceof ApiError && error.status === 409) {
        const field = (error.details as { field?: FieldName } | undefined)?.field ?? 'username'
        setFieldErrors({ [field]: error.message })
      } else if (error instanceof ApiError && error.status === 400) {
        const messages = (error.details as { message?: unknown } | undefined)?.message
        setFormError(Array.isArray(messages) ? messages.join(' ') : error.message)
      } else {
        setFormError(error instanceof Error ? error.message : 'Could not create the user. Try again.')
      }
    } finally {
      setPending(false)
    }
  }

  return (
    <form className="user-form" onSubmit={handleSubmit} noValidate={false}>
      <div className="user-form__body">
        {formError && (
          <p className="user-form__error" role="alert">
            {formError}
          </p>
        )}

        <Field name="name">
          <FieldLabel>Full name</FieldLabel>
          <Input autoComplete="off" disabled={pending} maxLength={80} required />
          <FieldError match="valueMissing">Enter a name.</FieldError>
        </Field>

        <Field name="role">
          <FieldLabel>Role</FieldLabel>
          <RadioGroup
            className="user-form__roles"
            value={role}
            onValueChange={(value) => setRole(value as Role)}
            disabled={pending}
          >
            {ROLES.map((option) => (
              <label
                key={option.value}
                className="user-form__role"
                data-disabled={option.disabled || undefined}
              >
                <Radio value={option.value} disabled={option.disabled}>
                  <RadioIndicator />
                </Radio>
                <span>
                  <strong>{option.label}</strong>
                  <small>{option.hint}</small>
                </span>
              </label>
            ))}
          </RadioGroup>
        </Field>

        <Field name="username" invalid={fieldErrors.username ? true : undefined}>
          <FieldLabel>Username</FieldLabel>
          <Input
            autoCapitalize="none"
            autoComplete="off"
            disabled={pending}
            onValueChange={() => clearFieldError('username')}
            pattern="[A-Za-z0-9._-]{3,32}"
            required
            spellCheck={false}
          />
          <FieldError match="valueMissing">Enter a username.</FieldError>
          <FieldError match="patternMismatch">
            3–32 characters: letters, numbers, dot, dash or underscore.
          </FieldError>
          {fieldErrors.username && <FieldError match>{fieldErrors.username}</FieldError>}
        </Field>

        <Field name="email" invalid={fieldErrors.email ? true : undefined}>
          <FieldLabel>Email (optional)</FieldLabel>
          <Input
            autoComplete="off"
            disabled={pending}
            onValueChange={() => clearFieldError('email')}
            type="email"
          />
          <FieldError match="typeMismatch">Enter a valid email address.</FieldError>
          {fieldErrors.email && <FieldError match>{fieldErrors.email}</FieldError>}
        </Field>

        <Field name="phone">
          <FieldLabel>Phone (optional)</FieldLabel>
          <Input autoComplete="off" disabled={pending} inputMode="tel" maxLength={20} />
        </Field>

        <Field name="password">
          <FieldLabel>Password</FieldLabel>
          <PasswordInput
            autoComplete="new-password"
            disabled={pending}
            name="password"
            onValueChange={(value) => {
              setPassword(value)
              setFormError(null)
            }}
            required
            value={password}
          >
            <PasswordInputControl />
            <PasswordInputToggle aria-label="Show password">
              {(state) => (state.visible ? <EyeOff aria-hidden="true" /> : <Eye aria-hidden="true" />)}
            </PasswordInputToggle>
          </PasswordInput>
          <FieldError match="valueMissing">Enter a password.</FieldError>
          <ul className="user-form__rules" aria-label="Password rules">
            {PASSWORD_RULES.map((rule) => {
              const met = rule.test(password)
              return (
                <li key={rule.label} data-met={met || undefined}>
                  <Check aria-hidden="true" size={14} />
                  <span>{rule.label}</span>
                  <span className="visually-hidden">{met ? ' (met)' : ' (not yet)'}</span>
                </li>
              )
            })}
          </ul>
        </Field>
      </div>

      <div className="user-form__actions">
        <Button className="btn" data-variant="neutral" type="button" onClick={onCancel} disabled={pending}>
          Cancel
        </Button>
        <Button
          className="btn"
          data-variant="primary"
          type="submit"
          disabled={pending}
          pendingAnnouncement="Creating user"
        >
          {pending ? 'Creating…' : 'Create user'}
        </Button>
      </div>
    </form>
  )
}
