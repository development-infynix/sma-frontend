import { useState, type FormEvent, type KeyboardEvent } from 'react'
import { Button } from '@ui-sdk/react/button'
import { Field, FieldError, FieldLabel } from '@ui-sdk/react/field'
import { Input } from '@ui-sdk/react/input'
import { Minus, Plus } from 'lucide-react'
import { createClient, formatPhone, updateClient, type Client } from '@/api/clients'
import { ApiError } from '@/api/session'

const MAX_FIELDS = 50

type Row = { key: number; name: string; value: string }
type FieldName = 'email' | 'phone'

let nextKey = 0
const row = (name = '', value = ''): Row => ({ key: nextKey++, name, value })

/**
 * Add or edit a client (clients-module.md §2.2): name, phone, email and any custom fields. At least
 * one of phone or email; the server cleans and checks the same rules, and names a duplicate (409).
 */
export function ClientForm({
  client,
  compact = false,
  onCancel,
  onSaved,
  onBusyChange,
}: {
  /** Editing this client; absent to add one. */
  client?: Client
  /** Inside the details drawer (design.md §5 Field, compact variant). */
  compact?: boolean
  onCancel: () => void
  onSaved: (client: Client) => void
  onBusyChange?: (busy: boolean) => void
}) {
  const [name, setName] = useState(client?.name ?? '')
  const [phone, setPhone] = useState(formatPhone(client?.phone ?? null))
  const [email, setEmail] = useState(client?.email ?? '')
  // Always one row ready to type into, as the report form's points.
  const [rows, setRows] = useState<Row[]>(() => [...Object.entries(client?.customFields ?? {}).map(([k, v]) => row(k, v)), row()])
  const [pending, setPending] = useState(false)
  const [formError, setFormError] = useState<string | null>(null)
  const [fieldErrors, setFieldErrors] = useState<Partial<Record<FieldName, string>>>({})

  function changeRow(key: number, patch: Partial<Row>) {
    setRows((current) => current.map((r) => (r.key === key ? { ...r, ...patch } : r)))
    setFormError(null)
  }

  /** A blank row after `afterIndex` (the end by default), with the cursor in its name. */
  function addRow(afterIndex = rows.length - 1) {
    if (rows.length >= MAX_FIELDS) return
    const added = row()
    setRows((current) => {
      const next = [...current]
      next.splice(afterIndex + 1, 0, added)
      return next
    })
    requestAnimationFrame(() => document.querySelector<HTMLInputElement>(`[data-client-field="${added.key}"]`)?.focus())
  }

  function removeRow(key: number) {
    setRows((current) => (current.length > 1 ? current.filter((r) => r.key !== key) : current))
    setFormError(null)
  }

  /** Enter adds a row below; Backspace in an empty row removes it, as in the report form. */
  function rowKey(event: KeyboardEvent<HTMLInputElement>, index: number, r: Row) {
    if (event.key === 'Enter') {
      event.preventDefault()
      addRow(index)
    }
    if (event.key === 'Backspace' && !r.name && !r.value && rows.length > 1) {
      event.preventDefault()
      removeRow(r.key)
    }
  }

  function problem(): string | null {
    if (!name.trim()) return 'Enter the client’s name.'
    if (!phone.trim() && !email.trim()) return 'Add a phone number or an email.'
    const seen = new Set<string>()
    for (const r of rows) {
      const key = r.name.trim()
      const value = r.value.trim()
      if (!key && !value) continue
      if (!key) return 'Give every custom field a name.'
      if (!value) return `Give “${key}” a value, or remove it.`
      if (seen.has(key.toLowerCase())) return `“${key}” is there twice.`
      seen.add(key.toLowerCase())
    }
    return null
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (pending) return
    const wrong = problem()
    if (wrong) {
      setFormError(wrong)
      return
    }
    const customFields = Object.fromEntries(
      rows.filter((r) => r.name.trim() || r.value.trim()).map((r) => [r.name.trim(), r.value.trim()]),
    )
    setPending(true)
    onBusyChange?.(true)
    setFormError(null)
    try {
      const input = { name: name.trim(), phone: phone.trim(), email: email.trim(), customFields }
      onSaved(client ? await updateClient(client.id, input) : await createClient(input))
    } catch (error) {
      if (error instanceof ApiError && error.status === 409) {
        const field = (error.details as { field?: FieldName } | undefined)?.field
        if (field) setFieldErrors({ [field]: error.message })
        else setFormError(error.message)
      } else {
        setFormError(error instanceof Error ? error.message : 'Could not save the client. Try again.')
      }
    } finally {
      setPending(false)
      onBusyChange?.(false)
    }
  }

  return (
    <form className={`user-form${compact ? ' user-form--compact' : ''}`} onSubmit={(event) => void submit(event)} noValidate>
      <div className="user-form__body">
        {formError && (
          <p className="user-form__error" role="alert">
            {formError}
          </p>
        )}
        <Field name="name">
          <FieldLabel>Name</FieldLabel>
          <Input autoComplete="off" disabled={pending} maxLength={200} value={name} onValueChange={(value) => { setName(value); setFormError(null) }} />
        </Field>
        <Field name="phone" invalid={fieldErrors.phone ? true : undefined}>
          <FieldLabel>Phone</FieldLabel>
          <Input
            autoComplete="off"
            disabled={pending}
            inputMode="tel"
            maxLength={40}
            value={phone}
            onValueChange={(value) => {
              setPhone(value)
              setFieldErrors((current) => ({ ...current, phone: undefined }))
              setFormError(null)
            }}
          />
          {fieldErrors.phone && <FieldError match>{fieldErrors.phone}</FieldError>}
        </Field>
        <Field name="email" invalid={fieldErrors.email ? true : undefined}>
          <FieldLabel>Email</FieldLabel>
          <Input
            autoComplete="off"
            disabled={pending}
            type="email"
            maxLength={320}
            value={email}
            onValueChange={(value) => {
              setEmail(value)
              setFieldErrors((current) => ({ ...current, email: undefined }))
              setFormError(null)
            }}
          />
          {fieldErrors.email && <FieldError match>{fieldErrors.email}</FieldError>}
        </Field>
        <p className="client-form__hint">A phone number or an email is needed; both is better.</p>

        <fieldset className="client-fields" disabled={pending}>
          <legend className="client-fields__legend">Custom fields (optional)</legend>
          {rows.map((r, index) => (
            <div key={r.key} className="report-form__point client-fields__row">
              <div className="client-fields__pair">
                <Input
                  data-client-field={r.key}
                  aria-label={`Field ${index + 1} name`}
                  placeholder={index === 0 ? 'e.g. Birthday' : 'Name'}
                  maxLength={100}
                  value={r.name}
                  onValueChange={(value) => changeRow(r.key, { name: value })}
                  onKeyDown={(event) => rowKey(event, index, r)}
                />
                <Input
                  aria-label={`Field ${index + 1} value`}
                  placeholder={index === 0 ? 'e.g. 12 March' : 'Value'}
                  maxLength={1000}
                  value={r.value}
                  onValueChange={(value) => changeRow(r.key, { value })}
                  onKeyDown={(event) => rowKey(event, index, r)}
                />
              </div>
              <div className="report-form__point-actions">
                {index < rows.length - 1 && (
                  <Button
                    className="shell-icon-button report-form__point-control report-form__point-remove"
                    type="button"
                    aria-label={`Remove field ${index + 1}`}
                    title={`Remove field ${index + 1}`}
                    onClick={() => removeRow(r.key)}
                  >
                    <Minus aria-hidden="true" size={18} />
                  </Button>
                )}
                {index === rows.length - 1 && (
                  <Button
                    className="shell-icon-button report-form__point-control report-form__point-add"
                    type="button"
                    aria-label="Add field"
                    title="Add field"
                    disabled={rows.length >= MAX_FIELDS}
                    onClick={() => addRow()}
                  >
                    <Plus aria-hidden="true" size={18} />
                  </Button>
                )}
              </div>
            </div>
          ))}
        </fieldset>
      </div>

      <div className="user-form__actions">
        <Button className={`btn${compact ? ' drawer-action' : ''}`} data-variant="neutral" type="button" onClick={onCancel} disabled={pending}>
          Cancel
        </Button>
        <Button className={`btn${compact ? ' drawer-action' : ''}`} data-variant="primary" type="submit" disabled={pending}>
          {pending ? 'Saving…' : client ? 'Save' : 'Add client'}
        </Button>
      </div>
    </form>
  )
}
