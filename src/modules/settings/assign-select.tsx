import {
  Field,
  FieldDescription,
  FieldLabel,
} from '@ui-sdk/react/field'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@ui-sdk/react/select'
import { ChevronDown } from 'lucide-react'

/** The Select needs a value for "nobody assigned"; the forms map it back to null. */
export const UNASSIGNED = 'none'

export type AssignOption = { value: string; label: string }

/**
 * An optional manager dropdown used by the create and edit salon forms.
 * "Unassigned" is always the first option, so an allocation can be cleared again.
 */
export function AssignSelect({
  label,
  hint,
  options,
  value,
  onChange,
  disabled,
}: {
  label: string
  hint: string
  options: AssignOption[]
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
