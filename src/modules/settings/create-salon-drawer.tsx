import { useState, type FormEvent } from 'react'
import { Button } from '@ui-sdk/react/button'
import {
  Drawer,
  DrawerBackdrop,
  DrawerClose,
  DrawerContent,
  DrawerTitle,
} from '@ui-sdk/react/drawer'
import { Field, FieldDescription, FieldError, FieldLabel } from '@ui-sdk/react/field'
import { Input } from '@ui-sdk/react/input'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@ui-sdk/react/select'
import { ChevronDown, X } from 'lucide-react'
import type { SalonSummary } from '@/api/session'
import { ApiError } from '@/api/session'
import { createSalon } from '@/api/salons'
import type { UserRow } from '@/api/users'

/** The Select needs a value for "nobody assigned", and forms submit strings. */
const UNASSIGNED = 'none'

type CreateSalonDrawerProps = {
  open: boolean
  /** Everyone in the admin's scope, used for the optional manager dropdowns. */
  users: UserRow[]
  onOpenChange: (open: boolean) => void
  onCreated: (salon: SalonSummary) => void
}

export function CreateSalonDrawer({ open, users, onOpenChange, onCreated }: CreateSalonDrawerProps) {
  return (
    <Drawer side="right" open={open} onOpenChange={onOpenChange}>
      <DrawerBackdrop className="shell-drawer__backdrop" />
      <DrawerContent className="user-drawer">
        <div className="user-drawer__head">
          <DrawerTitle className="user-drawer__title">Create salon</DrawerTitle>
          <DrawerClose className="shell-icon-button" aria-label="Close" title="Close">
            <X aria-hidden="true" size={20} />
          </DrawerClose>
        </div>
        {/* Remounted on every open, so the form always starts empty. */}
        {open && (
          <CreateSalonForm users={users} onCancel={() => onOpenChange(false)} onCreated={onCreated} />
        )}
      </DrawerContent>
    </Drawer>
  )
}

type Option = { value: string; label: string }

function AssignSelect({
  label,
  hint,
  options,
  value,
  onChange,
  disabled,
}: {
  label: string
  hint: string
  options: Option[]
  value: string
  onChange: (value: string) => void
  disabled: boolean
}) {
  return (
    <Field>
      <FieldLabel>{label}</FieldLabel>
      <Select
        items={[{ value: UNASSIGNED, label: 'Unassigned' }, ...options]}
        value={value}
        onValueChange={(next) => onChange(String(next ?? UNASSIGNED))}
        disabled={disabled}
      >
        <SelectTrigger>
          <SelectValue />
          <ChevronDown aria-hidden="true" size={16} />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value={UNASSIGNED}>Unassigned</SelectItem>
          {options.map((option) => (
            <SelectItem key={option.value} value={option.value}>
              {option.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      <FieldDescription>{hint}</FieldDescription>
    </Field>
  )
}

function CreateSalonForm({
  users,
  onCancel,
  onCreated,
}: {
  users: UserRow[]
  onCancel: () => void
  onCreated: (salon: SalonSummary) => void
}) {
  const [managerId, setManagerId] = useState(UNASSIGNED)
  const [clusterId, setClusterId] = useState(UNASSIGNED)
  const [pending, setPending] = useState(false)
  const [formError, setFormError] = useState<string | null>(null)
  const [fieldErrors, setFieldErrors] = useState<{ code?: string; managerId?: string }>({})

  // A salon manager runs one salon, so anyone already running one is not offered.
  const managers = users.filter((user) => user.role === 'manager' && user.active && user.salons.length === 0)
  // A cluster manager supervises many salons, so all of them are offered.
  const clusters = users.filter((user) => user.role === 'cluster' && user.active)

  function clearError(field: 'code' | 'managerId') {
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
      const salon = await createSalon({
        name: text('name'),
        code: text('code').toUpperCase(),
        location: text('location'),
        managerId: managerId === UNASSIGNED ? undefined : managerId,
        clusterId: clusterId === UNASSIGNED ? undefined : clusterId,
      })
      onCreated(salon)
    } catch (error) {
      if (error instanceof ApiError && error.status === 409) {
        const field = (error.details as { field?: string } | undefined)?.field
        if (field === 'code') setFieldErrors({ code: error.message })
        else if (field === 'managerId') setFieldErrors({ managerId: error.message })
        else setFormError(error.message)
      } else if (error instanceof ApiError && error.status === 400) {
        const messages = (error.details as { message?: unknown } | undefined)?.message
        setFormError(Array.isArray(messages) ? messages.join(' ') : error.message)
      } else {
        setFormError(error instanceof Error ? error.message : 'Could not create the salon. Try again.')
      }
    } finally {
      setPending(false)
    }
  }

  return (
    <form className="user-form" onSubmit={handleSubmit}>
      <div className="user-form__body">
        {formError && (
          <p className="user-form__error" role="alert">
            {formError}
          </p>
        )}

        <Field name="name">
          <FieldLabel>Salon name</FieldLabel>
          <Input autoComplete="off" disabled={pending} maxLength={80} required />
          <FieldError match="valueMissing">Enter a salon name.</FieldError>
        </Field>

        <Field name="code" invalid={fieldErrors.code ? true : undefined}>
          <FieldLabel>Code</FieldLabel>
          <Input
            autoCapitalize="characters"
            autoComplete="off"
            disabled={pending}
            maxLength={6}
            onValueChange={() => clearError('code')}
            pattern="[A-Za-z0-9]{2,6}"
            required
            spellCheck={false}
          />
          <FieldError match="valueMissing">Enter a code.</FieldError>
          <FieldError match="patternMismatch">2–6 letters or numbers.</FieldError>
          {fieldErrors.code && <FieldError match>{fieldErrors.code}</FieldError>}
        </Field>

        <Field name="location">
          <FieldLabel>Location</FieldLabel>
          <Input autoComplete="off" disabled={pending} maxLength={120} required />
          <FieldError match="valueMissing">Enter a location.</FieldError>
        </Field>

        <AssignSelect
          label="Salon manager (optional)"
          hint={
            managers.length === 0
              ? 'Every salon manager already runs a salon. Create one first, or leave this unassigned.'
              : 'Only managers who do not already run a salon are listed.'
          }
          options={managers.map((user) => ({ value: user.id, label: user.name }))}
          value={managerId}
          onChange={(value) => {
            setManagerId(value)
            clearError('managerId')
          }}
          disabled={pending}
        />
        {fieldErrors.managerId && (
          <p className="user-form__error" role="alert">
            {fieldErrors.managerId}
          </p>
        )}

        <AssignSelect
          label="Cluster manager (optional)"
          hint="Supervises this salon; a cluster manager can have several salons."
          options={clusters.map((user) => ({ value: user.id, label: user.name }))}
          value={clusterId}
          onChange={setClusterId}
          disabled={pending}
        />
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
          pendingAnnouncement="Creating salon"
        >
          {pending ? 'Creating…' : 'Create salon'}
        </Button>
      </div>
    </form>
  )
}
