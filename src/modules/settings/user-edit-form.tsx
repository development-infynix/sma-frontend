import { useState, type FormEvent } from 'react'
import { Button } from '@ui-sdk/react/button'
import { Field, FieldError, FieldLabel } from '@ui-sdk/react/field'
import { Input } from '@ui-sdk/react/input'
import {
  PasswordInput,
  PasswordInputControl,
  PasswordInputToggle,
} from '@ui-sdk/react/password-input'
import { Radio, RadioGroup, RadioIndicator } from '@ui-sdk/react/radio'
import { ApiError, type Role, type SalonSummary } from '@/api/session'
import { Eye, EyeOff } from 'lucide-react'
import { setUserPassword, updateUser, type UpdateUserInput, type UserRow } from '@/api/users'
import { AssignSelect, UNASSIGNED } from './assign-select'
import { passwordError } from './password-policy'
import { PasswordRules } from './password-rules'
import { mayChooseSalon, type Viewer } from './viewer'

/** Admin stays an option so the admin's own role shows, but only the admin may hold it. */
const ROLES: Array<{ value: Role; label: string; hint: string }> = [
  { value: 'manager', label: 'Salon manager', hint: 'Runs one salon' },
  { value: 'cluster', label: 'Cluster manager', hint: 'Supervises a group of salons' },
  { value: 'staff', label: 'Staff', hint: 'Works at one salon' },
  { value: 'hr', label: 'HR', hint: 'Handles leave for every salon' },
  { value: 'admin', label: 'Admin', hint: 'Only one admin account' },
]

/** The salon a staff member works at; managers' salons are allocated from the salon. */
function staffSalon(user: UserRow): string | null {
  return user.role === 'staff' ? (user.salons[0]?.id ?? null) : null
}

type FieldName = 'username' | 'email'

type UserEditFormProps = {
  /** Who is looking; a cluster manager gets fewer controls (BR-39). */
  viewer?: Viewer
  user: UserRow
  /** Where staff can be placed. */
  salons?: SalonSummary[]
  onCancel: () => void
  /** `passwordChanged` is true when a new password was also set. */
  onSaved: (user: UserRow, result: { passwordChanged: boolean }) => void
  /** The details saved but the password did not; the form stays open. */
  onDetailsSaved?: (user: UserRow) => void
  /** True while a save runs; the drawer stays open until it settles. */
  onBusyChange?: (busy: boolean) => void
}

/**
 * The edit half of the user details drawer. It is a plain form, not a drawer of its
 * own: the details drawer swaps to it in place and back again.
 */
export function UserEditForm({ viewer = 'admin', user, salons = [], onCancel, onSaved, onDetailsSaved, onBusyChange }: UserEditFormProps) {
  // What the form opened with, and what is known to be saved. Only fields that differ
  // from `saved` are sent, so an old form cannot undo a change made elsewhere.
  const [initial] = useState(user)
  const [saved, setSaved] = useState(user)
  const [role, setRole] = useState<Role>(user.role)
  const [salonId, setSalonId] = useState(staffSalon(user) ?? UNASSIGNED)
  // Optional: blank keeps the current password.
  const [password, setPassword] = useState('')
  const [pending, setPending] = useState(false)
  const [formError, setFormError] = useState<string | null>(null)
  const [fieldErrors, setFieldErrors] = useState<Partial<Record<FieldName, string>>>({})

  const isAdmin = user.role === 'admin'
  // Managers may not change a role. A cluster manager may move staff between their salons.
  const staffOnly = viewer !== 'admin'

  function clearFieldError(field: FieldName) {
    setFieldErrors((current) => ({ ...current, [field]: undefined }))
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (pending) return
    const problem = password ? passwordError(password) : null
    if (problem) {
      setFormError(problem)
      return
    }

    const data = new FormData(event.currentTarget)
    const text = (name: string) => String(data.get(name) ?? '').trim()

    setPending(true)
    onBusyChange?.(true)
    setFormError(null)
    try {
      const next = {
        name: text('name'),
        username: text('username').toLowerCase(),
        email: text('email'),
        phone: text('phone'),
      }
      const changes: UpdateUserInput = {}
      if (next.name !== saved.name) changes.name = next.name
      if (role !== saved.role) changes.role = role
      if (next.username !== saved.username) changes.username = next.username
      if (next.email !== (saved.email ?? '')) changes.email = next.email
      if (next.phone !== (saved.phone ?? '')) changes.phone = next.phone
      const nextSalon = role === 'staff' && salonId !== UNASSIGNED ? salonId : null
      if (role === 'staff' && nextSalon !== staffSalon(saved)) changes.salonId = nextSalon
      const updated = await updateUser(user.id, changes)
      if (password) {
        try {
          await setUserPassword(user.id, password)
        } catch (error) {
          // The details are already saved; say exactly what did not happen.
          setSaved(updated)
          onDetailsSaved?.(updated)
          const reason = error instanceof Error ? error.message : 'Try again.'
          setFormError(`Details saved, but the password was not changed. ${reason}`)
          return
        }
      }
      onSaved(updated, { passwordChanged: Boolean(password) })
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
      onBusyChange?.(false)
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
            defaultValue={initial.name}
            disabled={pending}
            maxLength={80}
            required
          />
          <FieldError match="valueMissing">Enter a name.</FieldError>
        </Field>

        {!staffOnly && (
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
        )}

        {role === 'staff' && mayChooseSalon(viewer) && (
          <AssignSelect
            label={staffOnly ? 'Salon' : 'Salon (optional)'}
            required={staffOnly}
            hint="Where they work. Their salon manager approves what they submit."
            options={salons.map((salon) => ({ value: salon.id, label: salon.name }))}
            value={salonId}
            onChange={setSalonId}
            disabled={pending || !user.active}
          />
        )}

        <Field name="username" invalid={fieldErrors.username ? true : undefined}>
          <FieldLabel>Username</FieldLabel>
          <Input
            autoCapitalize="none"
            autoComplete="off"
            defaultValue={initial.username}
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
            defaultValue={initial.email ?? ''}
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
            defaultValue={initial.phone ?? ''}
            disabled={pending}
            inputMode="tel"
            maxLength={20}
          />
        </Field>

        {isAdmin ? (
          // The one admin is always the viewer here: their own password goes through Change password (gap 15).
          <p className="muted">To change your own password, use Change password at the bottom of the sidebar.</p>
        ) : (
          <Field name="newPassword">
            <FieldLabel>New password (optional)</FieldLabel>
            <PasswordInput
              autoComplete="new-password"
              disabled={pending}
              onValueChange={(value) => {
                setPassword(value)
                setFormError(null)
              }}
              value={password}
            >
              <PasswordInputControl />
              <PasswordInputToggle aria-label="Show password">
                {(state) => (state.visible ? <EyeOff aria-hidden="true" /> : <Eye aria-hidden="true" />)}
              </PasswordInputToggle>
            </PasswordInput>
            {password ? (
              <PasswordRules password={password} />
            ) : (
              <p className="muted">
                Leave blank to keep the current password.{' '}
                A new one signs them out everywhere.
              </p>
            )}
            {/* A reset works on a deactivated account, but it does not let them in (gap 7). */}
            {!user.active && (
              <p className="muted user-form__note--inactive">
                This account is deactivated: a new password is saved, but they cannot sign in until the account is
                activated again.
              </p>
            )}
          </Field>
        )}

        {!staffOnly && (
          <p className="muted">
            {user.role === 'admin'
              ? 'There is one admin account, so their role cannot change.'
              : 'Changing the role takes away the salons they have now: any they run, supervise or work at.'}
          </p>
        )}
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
