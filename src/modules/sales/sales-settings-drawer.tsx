import { useState } from 'react'
import { Button } from '@ui-sdk/react/button'
import { Drawer, DrawerBackdrop, DrawerClose, DrawerContent, DrawerTitle } from '@ui-sdk/react/drawer'
import { Field, FieldError, FieldLabel } from '@ui-sdk/react/field'
import { Input } from '@ui-sdk/react/input'
import { X } from 'lucide-react'
import { getSalesSettings, saveSalesSettings } from '@/api/sales'
import { ApiError } from '@/api/session'
import { Loader } from '@/defaultcomponents/loader'
import { useLoad } from '@/lib/use-load'

/** The Target settings (S17): the day of the month after which targets are read-only. Admin only. */
export function SalesSettingsDrawer({ open, onOpenChange, onSaved }: { open: boolean; onOpenChange: (open: boolean) => void; onSaved: () => void }) {
  return (
    <Drawer side="right" open={open} onOpenChange={onOpenChange}>
      <DrawerBackdrop className="shell-drawer__backdrop" />
      <DrawerContent className="user-drawer">
        <div className="user-drawer__head user-drawer__head--compact">
          <DrawerTitle className="user-drawer__title">Target settings</DrawerTitle>
          <DrawerClose className="shell-icon-button" aria-label="Close sales settings" title="Close">
            <X aria-hidden="true" size={20} />
          </DrawerClose>
        </div>
        {open && <SettingsForm onSaved={onSaved} onCancel={() => onOpenChange(false)} />}
      </DrawerContent>
    </Drawer>
  )
}

function SettingsForm({ onSaved, onCancel }: { onSaved: () => void; onCancel: () => void }) {
  const loaded = useLoad('sales-settings', getSalesSettings)
  const [value, setValue] = useState<string | null>(null)
  const [pending, setPending] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const day = value ?? String(loaded.data?.targetCloseDay ?? '')

  async function save() {
    const number = Number(day)
    if (!Number.isInteger(number) || number < 1 || number > 28) {
      setError('Choose a day from 1 to 28.')
      return
    }
    setPending(true)
    setError(null)
    try {
      await saveSalesSettings(number)
      onSaved()
    } catch (caught) {
      setError(caught instanceof ApiError ? caught.message : 'Could not save the settings.')
    } finally {
      setPending(false)
    }
  }

  if (loaded.error) {
    return (
      <div className="user-drawer__body">
        <p className="user-form__error" role="alert">{loaded.error}</p>
      </div>
    )
  }
  if (!loaded.data) {
    return (
      <div className="user-drawer__body">
        <Loader label="Loading settings…" />
      </div>
    )
  }

  return (
    <div className="user-form user-form--compact">
      <div className="user-form__body">
        {error && <p className="user-form__error" role="alert">{error}</p>}
        <Field name="targetCloseDay" invalid={error ? true : undefined}>
          <FieldLabel>Targets close on day</FieldLabel>
          <Input
            inputMode="numeric"
            maxLength={2}
            value={day}
            disabled={pending}
            aria-describedby="close-day-hint"
            onValueChange={(next) => {
              setValue(next)
              setError(null)
            }}
          />
          <p id="close-day-hint" className="client-form__hint">
            A month&apos;s targets can be set until the end of this day (1–28), India time.
          </p>
          {error && <FieldError match>{error}</FieldError>}
        </Field>
      </div>
      <div className="user-form__actions">
        <Button className="btn drawer-action" data-variant="neutral" type="button" disabled={pending} onClick={onCancel}>
          Cancel
        </Button>
        <Button className="btn drawer-action" data-variant="primary" type="button" disabled={pending} onClick={() => void save()}>
          {pending ? 'Saving…' : 'Save'}
        </Button>
      </div>
    </div>
  )
}
