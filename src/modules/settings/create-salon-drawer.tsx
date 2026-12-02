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
import { X } from 'lucide-react'
import type { SalonSummary } from '@/api/session'
import { ApiError } from '@/api/session'
import { createSalon } from '@/api/salons'
import type { UserRow } from '@/api/users'
import { AssignSelect, UNASSIGNED } from './assign-select'
import { hoursError } from './hours'
import { HoursFields } from './hours-fields'
import { clusterOptions, managerOptions } from './manager-move'
import { ManagerMoveWarning } from './manager-move-warning'

type CreateSalonDrawerProps = {
  open: boolean
  /** Everyone in the admin's scope, used for the optional manager dropdowns. */
  users: UserRow[]
  onOpenChange: (open: boolean) => void
  onCreated: (salon: SalonSummary) => void
}

export function CreateSalonDrawer({ open, users, onOpenChange, onCreated }: CreateSalonDrawerProps) {
  const [busy, setBusy] = useState(false)
  return (
    <Drawer side="right" open={open} onOpenChange={(next) => { if (!busy) onOpenChange(next) }}>
      <DrawerBackdrop className="shell-drawer__backdrop" />
      <DrawerContent className="user-drawer">
        <div className="user-drawer__head">
          <DrawerTitle className="user-drawer__title">Create salon</DrawerTitle>
          <DrawerClose className="shell-icon-button" aria-label="Close" title="Close" disabled={busy}>
            <X aria-hidden="true" size={20} />
          </DrawerClose>
        </div>
        {/* Remounted on every open, so the form always starts empty. */}
        {open && (
          <CreateSalonForm
            users={users}
            onCancel={() => onOpenChange(false)}
            onCreated={onCreated}
            onBusyChange={setBusy}
          />
        )}
      </DrawerContent>
    </Drawer>
  )
}

function CreateSalonForm({
  users,
  onCancel,
  onCreated,
  onBusyChange,
}: {
  users: UserRow[]
  onCancel: () => void
  onCreated: (salon: SalonSummary) => void
  /** True while a save runs; the drawer stays open until it settles. */
  onBusyChange?: (busy: boolean) => void
}) {
  const [managerId, setManagerId] = useState(UNASSIGNED)
  const [clusterId, setClusterId] = useState(UNASSIGNED)
  const [pending, setPending] = useState(false)
  const [formError, setFormError] = useState<string | null>(null)
  const [fieldErrors, setFieldErrors] = useState<{ code?: string; managerId?: string }>({})

  const managers = managerOptions(users)
  // A cluster manager supervises many salons, so all of them are offered.
  const clusters = clusterOptions(users)

  function clearError(field: 'code' | 'managerId') {
    setFieldErrors((current) => ({ ...current, [field]: undefined }))
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (pending) return

    const data = new FormData(event.currentTarget)
    const text = (name: string) => String(data.get(name) ?? '').trim()

    const hoursProblem = hoursError(text('openTime'), text('closeTime'))
    if (hoursProblem) {
      setFormError(hoursProblem)
      return
    }

    setPending(true)
    onBusyChange?.(true)
    setFormError(null)
    try {
      const salon = await createSalon({
        name: text('name'),
        code: text('code').toUpperCase(),
        location: text('location'),
        managerId: managerId === UNASSIGNED ? undefined : managerId,
        clusterId: clusterId === UNASSIGNED ? undefined : clusterId,
        openTime: text('openTime') || undefined,
        closeTime: text('closeTime') || undefined,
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
      onBusyChange?.(false)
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

        <HoursFields
          disabled={pending}
        />

        <AssignSelect
          label="Salon manager (optional)"
          hint="A manager runs one salon; choosing one who runs another moves them here."
          options={managers}
          value={managerId}
          onChange={(value) => {
            setManagerId(value)
            clearError('managerId')
          }}
          disabled={pending}
        />
        <ManagerMoveWarning users={users} managerId={managerId} />
        {fieldErrors.managerId && (
          <p className="user-form__error" role="alert">
            {fieldErrors.managerId}
          </p>
        )}

        <AssignSelect
          label="Cluster manager (optional)"
          hint="Supervises this salon; a cluster manager can have several salons."
          options={clusters}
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
