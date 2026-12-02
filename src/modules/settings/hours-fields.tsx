import { Field, FieldLabel } from '@ui-sdk/react/field'
import { Input } from '@ui-sdk/react/input'

/** Opening and closing time, side by side, for the create and edit salon forms. */
export function HoursFields({
  openTime = '',
  closeTime = '',
  disabled,
}: {
  openTime?: string
  closeTime?: string
  disabled: boolean
}) {
  return (
    <div className="user-form__pair">
      <Field name="openTime">
        <FieldLabel>Opening time (optional)</FieldLabel>
        <Input type="time" defaultValue={openTime} disabled={disabled} />
      </Field>
      <Field name="closeTime">
        <FieldLabel>Closing time (optional)</FieldLabel>
        <Input type="time" defaultValue={closeTime} disabled={disabled} />
      </Field>
    </div>
  )
}
