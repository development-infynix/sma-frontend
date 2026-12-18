import type { KeyboardEvent } from 'react'
import { Input } from '@ui-sdk/react/input'
import { Plus, Trash2 } from 'lucide-react'

/** `key` stays with the row while it is edited. */
export type ItemRow = { key: string; text: string }

const MAX_ITEMS = 50
let made = 0
export const newRow = (): ItemRow => ({ key: `new-${++made}`, text: '' })

/** What is saved: the rows with text. */
export const filledRows = (rows: ItemRow[]) => rows.map((row) => row.text.trim()).filter(Boolean)

/** Items to tick, one text field each; Enter in the last one adds the next. */
export function ItemRows({ rows, disabled, onChange }: {
  rows: ItemRow[]
  disabled: boolean
  onChange: (rows: ItemRow[]) => void
}) {
  const last = rows.at(-1)
  const canAdd = !disabled && rows.length < MAX_ITEMS && (last?.text.trim() !== '')

  function onKeyDown(event: KeyboardEvent<HTMLInputElement>, index: number) {
    if (event.key !== 'Enter') return
    // Never submits the form from here.
    event.preventDefault()
    if (index === rows.length - 1 && canAdd) onChange([...rows, newRow()])
  }

  return (
    <div className="deep-clean-items">
      <ul>
        {rows.map((row, index) => (
          <li key={row.key}>
            <Input
              aria-label={`Item ${index + 1}`}
              autoFocus={index > 0}
              maxLength={200}
              placeholder={index === 0 ? 'For example: AC filters cleaned' : 'Next item'}
              value={row.text}
              disabled={disabled}
              onValueChange={(text) => onChange(rows.map((each) => (each.key === row.key ? { ...each, text } : each)))}
              onKeyDown={(event) => onKeyDown(event, index)}
            />
            <button
              type="button"
              className="list-editor__tool"
              aria-label={`Remove item ${index + 1}`}
              title="Remove"
              disabled={disabled || rows.length === 1}
              onClick={() => onChange(rows.filter((each) => each.key !== row.key))}
            >
              <Trash2 aria-hidden="true" size={15} />
            </button>
          </li>
        ))}
      </ul>
      <button type="button" className="list-editor__add" disabled={!canAdd} onClick={() => onChange([...rows, newRow()])}>
        <Plus aria-hidden="true" size={16} /> Add item
      </button>
    </div>
  )
}
