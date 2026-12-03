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
import {
  PasswordInput,
  PasswordInputControl,
  PasswordInputToggle,
} from '@ui-sdk/react/password-input'
import { Eye, EyeOff, X } from 'lucide-react'
import { ApiError, changeOwnPassword } from '@/api/session'
import { passwordError } from '@/modules/settings/password-policy'
import { PasswordRules } from '@/modules/settings/password-rules'

type PasswordFieldProps = {
  name: string
  label: string
  autoComplete: 'current-password' | 'new-password'
  missing: string
  value: string
  disabled: boolean
  onChange: (value: string) => void
}

function PasswordField({ name, label, autoComplete, missing, value, disabled, onChange }: PasswordFieldProps) {
  return (
    <Field name={name}>
      <FieldLabel>{label}</FieldLabel>
      <PasswordInput
        autoComplete={autoComplete}
        disabled={disabled}
        name={name}
        onValueChange={onChange}
        required
        value={value}
      >
        <PasswordInputControl />
        <PasswordInputToggle aria-label={`Show ${label.toLowerCase()}`}>
          {(state) => (state.visible ? <EyeOff aria-hidden="true" /> : <Eye aria-hidden="true" />)}
        </PasswordInputToggle>
      </PasswordInput>
      <FieldError match="valueMissing">{missing}</FieldError>
    </Field>
  )
}

type FormProps = { onClose: () => void; onBusyChange: (busy: boolean) => void }

function ChangePasswordForm({ onClose, onBusyChange }: FormProps) {
  const [current, setCurrent] = useState('')
  const [next, setNext] = useState('')
  const [again, setAgain] = useState('')
  const [pending, setPending] = useState(false)
  const [done, setDone] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (pending) return
    const problem =
      passwordError(next) ?? (next === again ? null : 'The new passwords do not match.')
    if (problem) {
      setError(problem)
      return
    }
    setPending(true)
    onBusyChange(true)
    setError(null)
    try {
      await changeOwnPassword(current, next)
      setDone(true)
    } catch (caught) {
      setError(caught instanceof ApiError ? caught.message : 'Could not change the password. Try again.')
    } finally {
      setPending(false)
      onBusyChange(false)
    }
  }

  if (done) {
    return (
      <div className="user-form">
        <div className="user-form__body">
          <p role="status">Password changed. You are signed out on your other devices.</p>
        </div>
        <div className="user-form__actions">
          <Button className="btn" data-variant="primary" type="button" onClick={onClose}>
            Done
          </Button>
        </div>
      </div>
    )
  }

  const edit = (set: (value: string) => void) => (value: string) => {
    set(value)
    setError(null)
  }

  return (
    <form className="user-form" onSubmit={handleSubmit}>
      <div className="user-form__body">
        {error && (
          <p className="user-form__error" role="alert">
            {error}
          </p>
        )}
        <PasswordField
          name="currentPassword"
          label="Current password"
          autoComplete="current-password"
          missing="Enter your current password."
          value={current}
          disabled={pending}
          onChange={edit(setCurrent)}
        />
        <div className="password-with-rules">
          <PasswordField
            name="newPassword"
            label="New password"
            autoComplete="new-password"
            missing="Enter a new password."
            value={next}
            disabled={pending}
            onChange={edit(setNext)}
          />
          <PasswordRules password={next} />
        </div>
        <PasswordField
          name="repeatPassword"
          label="Repeat new password"
          autoComplete="new-password"
          missing="Repeat the new password."
          value={again}
          disabled={pending}
          onChange={edit(setAgain)}
        />
      </div>
      <div className="user-form__actions">
        <Button className="btn" data-variant="neutral" type="button" onClick={onClose} disabled={pending}>
          Cancel
        </Button>
        <Button
          className="btn"
          data-variant="primary"
          type="submit"
          disabled={pending}
          pendingAnnouncement="Changing password"
        >
          {pending ? 'Saving…' : 'Change password'}
        </Button>
      </div>
    </form>
  )
}

type Props = { open: boolean; onOpenChange: (open: boolean) => void }

/** Anyone signed in changes their own password. Closing is blocked while it saves. */
export function ChangePasswordDrawer({ open, onOpenChange }: Props) {
  const [busy, setBusy] = useState(false)
  return (
    <Drawer side="right" open={open} onOpenChange={(value) => { if (!busy) onOpenChange(value) }}>
      <DrawerBackdrop className="shell-drawer__backdrop" />
      <DrawerContent className="user-drawer">
        <div className="user-drawer__head">
          <DrawerTitle className="user-drawer__title">Change password</DrawerTitle>
          <DrawerClose className="shell-icon-button" aria-label="Close" title="Close" disabled={busy}>
            <X aria-hidden="true" size={20} />
          </DrawerClose>
        </div>
        {/* Remounted on every open, so no password is left in it. */}
        {open && <ChangePasswordForm onClose={() => onOpenChange(false)} onBusyChange={setBusy} />}
      </DrawerContent>
    </Drawer>
  )
}
