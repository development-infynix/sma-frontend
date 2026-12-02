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
  required = false,
}: {
  label: string
  hint: string
  options: AssignOption[]
  value: string
  onChange: (value: string) => void
  disabled: boolean
  /** Leaves out "Unassigned"; shows "Choose one" until something is picked. */
  required?: boolean
}) {
  const empty = { value: UNASSIGNED, label: required ? 'Choose one' : 'Unassigned' }
  return (
    <Field>
      <FieldLabel>{label}</FieldLabel>
      <Select
        items={[empty, ...options]}
        value={value}
        onValueChange={(next) => onChange(String(next ?? UNASSIGNED))}
        disabled={disabled}
      >
        <SelectTrigger>
          <SelectValue />
          <ChevronDown aria-hidden="true" size={16} />
        </SelectTrigger>
        <SelectContent>
          {!required && <SelectItem value={UNASSIGNED}>{empty.label}</SelectItem>}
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
