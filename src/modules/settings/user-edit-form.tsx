import { useState, type FormEvent } from 'react'
import { Button } from '@ui-sdk/react/button'
import { Field, FieldError, FieldLabel } from '@ui-sdk/react/field'
import { Input } from '@ui-sdk/react/input'
import { Radio, RadioGroup, RadioIndicator } from '@ui-sdk/react/radio'
import { ApiError, type Role } from '@/api/session'
import { updateUser, type UserRow } from '@/api/users'

/** Admin stays an option so the admin's own role shows, but only the admin may hold it. */
const ROLES: Array<{ value: Role; label: string; hint: string }> = [
  { value: 'manager', label: 'Salon manager', hint: 'Runs one salon' },
  { value: 'cluster', label: 'Cluster manager', hint: 'Supervises a group of salons' },
  { value: 'admin', label: 'Admin', hint: 'Only one admin account' },
]

type FieldName = 'username' | 'email'

type UserEditFormProps = {
  user: UserRow
  onCancel: () => void
  onSaved: (user: UserRow) => void
}

/**
 * The edit half of the user details drawer. It is a plain form, not a drawer of its
 * own: the details drawer swaps to it in place and back again.
 */
export function UserEditForm({ user, onCancel, onSaved }: UserEditFormProps) {
  const [role, setRole] = useState<Role>(user.role)
  const [pending, setPending] = useState(false)
  const [formError, setFormError] = useState<string | null>(null)
  const [fieldErrors, setFieldErrors] = useState<Partial<Record<FieldName, string>>>({})

  const isAdmin = user.role === 'admin'

  function clearFieldError(field: FieldName) {
    setFieldErrors((current) => ({ ...current, [field]: undefined }))
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (pending) return

    const data = new FormData(event.currentTarget)
    const text = (name: string) => String(data.get(name) ?? '').trim()

    setPending(true)
    setFormError(null)
    try {
      const updated = await updateUser(user.id, {
        name: text('name'),
        role,
        username: text('username').toLowerCase(),
        email: text('email'),
        phone: text('phone'),
      })
      onSaved(updated)
    } catch (error) {
      if (error instanceof ApiError && error.status === 409) {
        const field = (error.details as { field?: FieldName } | undefined)?.field ?? 'username'
        setFieldErrors({ [field]: error.message })
      } else if (error instanceof ApiError && error.status === 400) {
        const messages = (error.details as { message?: unknown } | undefined)?.message
        setFormError(Array.isArray(messages) ? messages.join(' ') : error.message)
      } else {
        setFormError(error instanceof Error ? error.message : 'Could not save the user. Try again.')
      }
    } finally {
      setPending(false)
    }
  }

  return (
    <form className="user-form user-form--compact" onSubmit={handleSubmit}>
      <div className="user-form__body">
        {formError && (
          <p className="user-form__error" role="alert">
            {formError}
          </p>
        )}

        <Field name="name">
          <FieldLabel>Full name</FieldLabel>
          <Input
            autoComplete="off"
            defaultValue={user.name}
            disabled={pending}
            maxLength={80}
            required
          />
          <FieldError match="valueMissing">Enter a name.</FieldError>
        </Field>

        <Field name="role">
          <FieldLabel>Role</FieldLabel>
          <RadioGroup
            className="user-form__roles"
            value={role}
            onValueChange={(value) => {
              setRole(value as Role)
              setFormError(null)
            }}
            disabled={pending}
          >
            {ROLES.map((option) => {
              // The admin's role is locked; everyone else cannot be made admin.
              const disabled = isAdmin ? option.value !== 'admin' : option.value === 'admin'
              return (
                <label key={option.value} className="user-form__role" data-disabled={disabled || undefined}>
                  <Radio value={option.value} disabled={disabled}>
                    <RadioIndicator />
                  </Radio>
                  <span>
                    <strong>{option.label}</strong>
                    <small>{option.hint}</small>
                  </span>
                </label>
              )
            })}
          </RadioGroup>
        </Field>

        <Field name="username" invalid={fieldErrors.username ? true : undefined}>
          <FieldLabel>Username</FieldLabel>
          <Input
            autoCapitalize="none"
            autoComplete="off"
            defaultValue={user.username}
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
            defaultValue={user.email ?? ''}
            disabled={pending}
            onValueChange={() => clearFieldError('email')}
            type="email"
          />
          <FieldError match="typeMismatch">Enter a valid email address.</FieldError>
          {fieldErrors.email && <FieldError match>{fieldErrors.email}</FieldError>}
        </Field>

        <Field name="phone">
          <FieldLabel>Phone (optional)</FieldLabel>
          <Input
            autoComplete="off"
            defaultValue={user.phone ?? ''}
            disabled={pending}
            inputMode="tel"
            maxLength={20}
          />
        </Field>

        <p className="muted">
          {user.role === 'admin'
            ? 'There is one admin account, so their role cannot change.'
            : 'Changing the role away from salon or cluster manager frees any salon they run.'}
        </p>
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
          pendingAnnouncement="Saving changes"
        >
          {pending ? 'Saving…' : 'Save changes'}
        </Button>
      </div>
    </form>
  )
}
