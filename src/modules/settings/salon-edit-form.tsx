import { useState, type FormEvent } from 'react'
import { Button } from '@ui-sdk/react/button'
import { Field, FieldError, FieldLabel } from '@ui-sdk/react/field'
import { Input } from '@ui-sdk/react/input'
import type { SalonSummary } from '@/api/session'
import { ApiError } from '@/api/session'
import { updateSalon } from '@/api/salons'
import type { UserRow } from '@/api/users'
import { AssignSelect, UNASSIGNED } from './assign-select'

type SalonEditFormProps = {
  salon: SalonSummary
  /** Everyone in the admin's scope, used for the manager dropdowns. */
  users: UserRow[]
  onCancel: () => void
  onSaved: (salon: SalonSummary) => void
}

/**
 * The edit half of the salon details drawer. A plain form, not a drawer of its own:
 * the details drawer swaps to it in place and back again.
 */
export function SalonEditForm({ salon, users, onCancel, onSaved }: SalonEditFormProps) {
  const [managerId, setManagerId] = useState(salon.managerId ?? UNASSIGNED)
  const [clusterId, setClusterId] = useState(salon.clusterId ?? UNASSIGNED)
  const [pending, setPending] = useState(false)
  const [formError, setFormError] = useState<string | null>(null)
  const [fieldErrors, setFieldErrors] = useState<{ code?: string; managerId?: string }>({})

  // A salon manager runs one salon, so only free managers and this salon's own are offered.
  const managers = users.filter(
    (user) =>
      user.role === 'manager' &&
      user.active &&
      (user.salons.length === 0 || user.salons.some((s) => s.id === salon.id)),
  )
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
      const updated = await updateSalon(salon.id, {
        name: text('name'),
        code: text('code').toUpperCase(),
        location: text('location'),
        managerId: managerId === UNASSIGNED ? null : managerId,
        clusterId: clusterId === UNASSIGNED ? null : clusterId,
      })
      onSaved(updated)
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
        setFormError(error instanceof Error ? error.message : 'Could not save the salon. Try again.')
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
          <FieldLabel>Salon name</FieldLabel>
          <Input
            autoComplete="off"
            defaultValue={salon.name}
            disabled={pending}
            maxLength={80}
            required
          />
          <FieldError match="valueMissing">Enter a salon name.</FieldError>
        </Field>

        <Field name="code" invalid={fieldErrors.code ? true : undefined}>
          <FieldLabel>Code</FieldLabel>
          <Input
            autoCapitalize="characters"
            autoComplete="off"
            defaultValue={salon.code}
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
          <Input
            autoComplete="off"
            defaultValue={salon.location}
            disabled={pending}
            maxLength={120}
            required
          />
          <FieldError match="valueMissing">Enter a location.</FieldError>
        </Field>

        <AssignSelect
          label="Salon manager (optional)"
          hint="Only managers who run no other salon are listed; Unassigned frees this one."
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
          pendingAnnouncement="Saving changes"
        >
          {pending ? 'Saving…' : 'Save changes'}
        </Button>
      </div>
    </form>
  )
}
