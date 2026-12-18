import type { KeyboardEvent } from 'react'
import { Input } from '@ui-sdk/react/input'
import { Minus, Plus } from 'lucide-react'

/** `key` stays with the row while it is edited. */
export type ItemRow = { key: string; text: string }

const MAX_ITEMS = 50
let made = 0
export const newRow = (): ItemRow => ({ key: `new-${++made}`, text: '' })

/** What is saved: the rows with text. */
export const filledRows = (rows: ItemRow[]) => rows.map((row) => row.text.trim()).filter(Boolean)

/** Items to tick, one row each, as in New checklist: + on the last row adds the next (so does Enter), − takes one above it out. */
export function ItemRows({ rows, disabled, onChange }: {
  rows: ItemRow[]
  disabled: boolean
  onChange: (rows: ItemRow[]) => void
}) {
  const canAdd = !disabled && rows.length < MAX_ITEMS && rows.at(-1)?.text.trim() !== ''
  const add = () => onChange([...rows, newRow()])

  function onKeyDown(event: KeyboardEvent<HTMLInputElement>, index: number) {
    if (event.key !== 'Enter') return
    // Never submits the form from here.
    event.preventDefault()
    if (index === rows.length - 1 && canAdd) add()
  }

  return (
    <ul className="checklist-drawer__rows">
      {rows.map((row, index) => (
        <li key={row.key} className="checklist-drawer__row-under">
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
          {index === rows.length - 1 ? (
            <button type="button" className="list-editor__tool" aria-label="Add item" title="Add item" disabled={!canAdd} onClick={add}>
              <Plus aria-hidden="true" size={16} />
            </button>
          ) : (
            <button
              type="button"
              className="list-editor__tool"
              aria-label={`Remove item ${index + 1}`}
              title={`Remove item ${index + 1}`}
              disabled={disabled}
              onClick={() => onChange(rows.filter((each) => each.key !== row.key))}
            >
              <Minus aria-hidden="true" size={16} />
            </button>
          )}
        </li>
      ))}
    </ul>
  )
}
