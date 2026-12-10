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
import { Eye, EyeOff, X } from 'lucide-react'
import { ApiError, type Role, type SalonSummary } from '@/api/session'
import { createUser, type UserRow } from '@/api/users'
import { AssignSelect, UNASSIGNED } from './assign-select'
import { passwordError } from './password-policy'
import { PasswordRules } from './password-rules'
import { mayChooseSalon, type Viewer } from './viewer'

/** Admin is shown but not selectable: there is one head-office admin account (the server enforces it too). */
const ROLES: Array<{ value: Role; label: string; hint: string; disabled?: boolean }> = [
  { value: 'manager', label: 'Salon manager', hint: 'Runs one salon' },
  { value: 'cluster', label: 'Cluster manager', hint: 'Supervises a group of salons' },
  { value: 'staff', label: 'Staff', hint: 'Works at one salon' },
  { value: 'hr', label: 'HR', hint: 'Handles leave for every salon' },
  { value: 'admin', label: 'Admin', hint: 'Only one admin account', disabled: true },
]

type FieldName = 'username' | 'email'

type CreateUserDrawerProps = {
  /** Who is looking; a cluster manager gets fewer controls (BR-39). */
  viewer?: Viewer
  open: boolean
  /** Where staff can be placed. */
  salons?: SalonSummary[]
  onOpenChange: (open: boolean) => void
  onCreated: (user: UserRow) => void
}

export function CreateUserDrawer({ viewer = 'admin', open, salons = [], onOpenChange, onCreated }: CreateUserDrawerProps) {
  const [busy, setBusy] = useState(false)
  return (
    <Drawer side="right" open={open} onOpenChange={(next) => { if (!busy) onOpenChange(next) }}>
      <DrawerBackdrop className="shell-drawer__backdrop" />
      <DrawerContent className="user-drawer">
        <div className="user-drawer__head">
          <DrawerTitle className="user-drawer__title">{viewer === 'manager' ? 'Create staff' : 'Create user'}</DrawerTitle>
          <DrawerClose className="shell-icon-button" aria-label="Close" title="Close" disabled={busy}>
            <X aria-hidden="true" size={20} />
          </DrawerClose>
        </div>
        {/* Remounted on every open, so the form always starts empty. */}
        {open && (
          <CreateUserForm
            viewer={viewer}
            salons={salons}
            onCancel={() => onOpenChange(false)}
            onCreated={onCreated}
            onBusyChange={setBusy}
          />
        )}
      </DrawerContent>
    </Drawer>
  )
}

function CreateUserForm({
  viewer,
  salons,
  onCancel,
  onCreated,
  onBusyChange,
}: {
  viewer: Viewer
  salons: SalonSummary[]
  onCancel: () => void
  onCreated: (user: UserRow) => void
  /** True while a save runs; the drawer stays open until it settles. */
  onBusyChange?: (busy: boolean) => void
}) {
  // Managers create staff only: a cluster manager in one of their salons, a salon manager
  // in their own, which the server fills in (BR-39).
  const staffOnly = viewer !== 'admin'
  const [role, setRole] = useState<Role>(staffOnly ? 'staff' : 'manager')
  const [salonId, setSalonId] = useState(
    staffOnly && salons.length === 1 ? salons[0]!.id : UNASSIGNED,
  )
  const [password, setPassword] = useState('')
  const [pending, setPending] = useState(false)
  const [formError, setFormError] = useState<string | null>(null)
  const [fieldErrors, setFieldErrors] = useState<Partial<Record<FieldName, string>>>({})

  function clearFieldError(field: FieldName) {
    setFieldErrors((current) => ({ ...current, [field]: undefined }))
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (pending) return
    if (staffOnly && mayChooseSalon(viewer) && salonId === UNASSIGNED) {
      setFormError('Choose a salon.')
      return
    }
    const problem = passwordError(password)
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
      const user = await createUser({
        name: text('name'),
        role,
        username: text('username').toLowerCase(),
        email: text('email') || undefined,
        phone: text('phone') || undefined,
        ...(role === 'staff' && salonId !== UNASSIGNED && { salonId }),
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
      onBusyChange?.(false)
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

        {staffOnly ? (
          <p className="muted">
            {viewer === 'manager'
              ? 'They are added to your salon and can sign in straight away.'
              : 'The new account is a staff account.'}
          </p>
        ) : (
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
        )}

        {role === 'staff' && mayChooseSalon(viewer) && (
          <AssignSelect
            label={staffOnly ? 'Salon' : 'Salon (optional)'}
            required={staffOnly}
            hint="Where they work. Their salon manager approves what they submit."
            options={salons.map((salon) => ({ value: salon.id, label: salon.name }))}
            value={salonId}
            onChange={(value) => {
              setSalonId(value)
              setFormError(null)
            }}
            disabled={pending}
          />
        )}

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
          <PasswordRules password={password} />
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
          {pending ? 'Creating…' : viewer === 'manager' ? 'Create staff' : 'Create user'}
        </Button>
      </div>
    </form>
  )
}
