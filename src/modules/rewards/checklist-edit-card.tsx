import { useState, type FormEvent } from 'react'
import { Button } from '@ui-sdk/react/button'
import { Input } from '@ui-sdk/react/input'
import { Plus, Trash2 } from 'lucide-react'
import { saveChecklist, type Checklist } from '@/api/checklists'
import { pointsLabel } from '@/api/points'
import { ApiError } from '@/api/session'

const MAX_ITEMS = 50

/** `id` undefined: new, not saved yet. `key` keeps a row's fields with it. */
type DraftItem = { key: string; id?: string; text: string; points: string }

let made = 0
const newItem = (): DraftItem => ({ key: `new-${++made}`, text: '', points: '' })

/** '' is no points; else a whole number 1–1000, or undefined when it is not one. */
function parsePoints(text: string): number | null | undefined {
  const value = text.trim()
  if (!value) return null
  return /^\d{1,4}$/.test(value) && Number(value) >= 1 && Number(value) <= 1000 ? Number(value) : undefined
}

/** What is wrong with the fields, or null when they can be saved. */
function problem(name: string, items: DraftItem[]): string | null {
  if (!name.trim()) return 'Give the checklist a name.'
  if (!items.length) return 'Add at least one item.'
  if (items.some((item) => !item.text.trim())) return 'Every item needs its text.'
  if (items.some((item) => parsePoints(item.points) === undefined)) return 'Points are a whole number from 1 to 1000. Leave it empty for no points.'
  return null
}

/**
 * Admin: one checklist's container as fields (its name, items and points), saved together or not at
 * all; without `list`, a new one. Days already started keep what they started with (BR-16).
 */
export function ChecklistEditCard({
  list,
  onSaved,
  onDirtyChange,
  onBusyChange,
  onCancel,
}: {
  list?: Checklist
  onSaved: (lists: Checklist[]) => void
  onDirtyChange: (dirty: boolean) => void
  onBusyChange: (busy: boolean) => void
  onCancel: () => void
}) {
  const [name, setName] = useState(list?.name ?? '')
  const [items, setItems] = useState<DraftItem[]>(() =>
    list ? list.items.map((item) => ({ key: item.id, id: item.id, text: item.text, points: item.points ? String(item.points) : '' })) : [newItem()],
  )
  const [dirty, setDirty] = useState(false)
  const [pending, setPending] = useState(false)
  const [error, setError] = useState<string | null>(null)
  // A new row nobody typed in is left out.
  const used = items.filter((item) => item.id || item.text.trim() || item.points.trim())
  const wrong = problem(name, used)
  const total = items.reduce((sum, item) => sum + (parsePoints(item.points) ?? 0), 0)

  function changed() {
    setError(null)
    setDirty(true)
    onDirtyChange(true)
  }
  function changeItems(next: (items: DraftItem[]) => DraftItem[]) {
    setItems(next)
    changed()
  }
  const changeItem = (key: string, values: Partial<Pick<DraftItem, 'text' | 'points'>>) =>
    changeItems((each) => each.map((item) => (item.key === key ? { ...item, ...values } : item)))

  async function save(event: FormEvent) {
    event.preventDefault()
    if (!dirty || wrong || pending) return
    setPending(true)
    onBusyChange(true)
    setError(null)
    try {
      const kept = new Set(items.map((item) => item.id))
      const next = await saveChecklist({
        id: list?.id,
        name: name.trim(),
        items: used.map((item) => ({ id: item.id, text: item.text.trim(), points: parsePoints(item.points) ?? null })),
        removed: (list?.items ?? []).map((item) => item.id).filter((id) => !kept.has(id)),
      })
      onBusyChange(false)
      onSaved(next)
    } catch (caught) {
      setError(caught instanceof ApiError ? caught.message : 'Could not save. Try again.')
      setPending(false)
      onBusyChange(false)
    }
  }

  const label = list ? `Edit ${list.name}` : 'New checklist'
  const message = error ?? (dirty ? wrong : null)
  return (
    <form className="reward-card reward-edit" aria-label={label} onSubmit={(event) => void save(event)}>
      <Input aria-label="Checklist name" className="reward-edit__name" placeholder="Checklist name" autoFocus={!list} maxLength={80} value={name} disabled={pending} onValueChange={(next) => { setName(next); changed() }} />
      <ul className="reward-edit__items">
        {items.map((item, index) => (
          <li key={item.key}>
            <Input aria-label={`Item ${index + 1}`} placeholder="Item" autoFocus={!item.id && index > 0} maxLength={200} value={item.text} disabled={pending} onValueChange={(text) => changeItem(item.key, { text })} />
            <div className="reward-edit__row">
              <Input
                aria-label={`Points for item ${index + 1}`}
                aria-invalid={parsePoints(item.points) === undefined || undefined}
                placeholder="Points (optional)"
                inputMode="numeric"
                maxLength={4}
                value={item.points}
                disabled={pending}
                onValueChange={(points) => changeItem(item.key, { points })}
              />
              <button type="button" className="reward-edit__remove" aria-label={`Delete item ${index + 1}`} title="Delete item" disabled={pending || items.length === 1} onClick={() => changeItems((each) => each.filter((other) => other.key !== item.key))}>
                <Trash2 aria-hidden="true" size={16} />
              </button>
            </div>
          </li>
        ))}
      </ul>
      <div className="reward-edit__foot">
        <button type="button" className="reward-edit__add" disabled={pending || items.length >= MAX_ITEMS} onClick={() => changeItems((each) => [...each, newItem()])}>
          <Plus aria-hidden="true" size={16} /> Add item
        </button>
        <span>{total ? `${pointsLabel(total)} a day` : 'No points'}</span>
      </div>
      {message && <p className="user-form__error" role="alert">{message}</p>}
      <div className="reward-edit__actions">
        <Button className="btn drawer-action" data-variant="neutral" type="button" disabled={pending} onClick={onCancel}>
          Cancel
        </Button>
        <Button className="btn drawer-action" data-variant="primary" type="submit" disabled={pending || !dirty || wrong !== null}>
          {pending ? 'Saving…' : 'Save'}
        </Button>
      </div>
    </form>
  )
}
