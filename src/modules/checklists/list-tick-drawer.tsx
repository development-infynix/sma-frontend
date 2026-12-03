import { useState } from 'react'
import { Button } from '@ui-sdk/react/button'
import { Checkbox, CheckboxIndicator } from '@ui-sdk/react/checkbox'
import { Drawer, DrawerBackdrop, DrawerClose, DrawerContent, DrawerTitle } from '@ui-sdk/react/drawer'
import { Check, X } from 'lucide-react'
import { tickItems, type Day } from '@/api/checklists'
import { ApiError } from '@/api/session'

type DayList = Day['lists'][number]

/**
 * One list of today's checklist: tick its items, then Save sends them together. Closing
 * without saving keeps nothing; the drawer stays open while it saves.
 */
export function ListTickDrawer({
  day,
  list,
  readOnly,
  onClose,
  onSaved,
}: {
  day: Day
  list: DayList | null
  readOnly: boolean
  onClose: () => void
  onSaved: (day: Day) => void
}) {
  // Keep showing the last list while the drawer animates closed.
  const [shown, setShown] = useState(list)
  const [prev, setPrev] = useState(list)
  const [ticks, setTicks] = useState<Record<string, boolean>>({})
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  if (list !== prev) {
    setPrev(list)
    if (list) {
      // Opening a list starts from what is saved.
      if (list.id !== shown?.id || !prev) {
        setTicks(Object.fromEntries(list.items.map((item) => [item.id, item.checked])))
        setError(null)
      }
      setShown(list)
    }
  }

  const items = shown?.items ?? []
  const changed = items.filter((item) => (ticks[item.id] ?? item.checked) !== item.checked)
  const done = items.filter((item) => ticks[item.id] ?? item.checked).length
  const allOn = items.length > 0 && done === items.length

  async function save() {
    setSaving(true)
    setError(null)
    try {
      onSaved(await tickItems(day.salonId, day.date, changed.map((item) => ({ id: item.id, checked: ticks[item.id] ?? item.checked }))))
      onClose()
    } catch (caught) {
      setError(caught instanceof ApiError ? caught.message : 'Could not save. Try again.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <Drawer side="right" open={list !== null} onOpenChange={(open) => { if (!open && !saving) onClose() }}>
      <DrawerBackdrop className="shell-drawer__backdrop" />
      <DrawerContent className="user-drawer">
        <div className="user-drawer__head user-drawer__head--compact">
          <DrawerTitle className="user-drawer__title">{shown?.name}</DrawerTitle>
          <DrawerClose className="shell-icon-button" aria-label="Close list" title="Close" disabled={saving}>
            <X aria-hidden="true" size={20} />
          </DrawerClose>
        </div>
        <div className="user-drawer__body">
          {error && <p className="user-form__error" role="alert">{error}</p>}
          <section className="drawer-card" aria-label={shown?.name ?? 'Items'}>
            <h3 className="drawer-card__title day-lists__title">
              <span>{readOnly ? 'Submitted' : 'Tick what is done'}</span>
              <span className="data-table__num">{done}/{items.length}</span>
            </h3>
            {!readOnly && (
              <label className="day-item day-item--all">
                <Checkbox
                  className="day-item__box"
                  checked={allOn}
                  disabled={saving}
                  onCheckedChange={(checked) => setTicks(Object.fromEntries(items.map((item) => [item.id, checked === true])))}
                >
                  <CheckboxIndicator className="day-item__tick">
                    <Check aria-hidden="true" size={16} strokeWidth={3} />
                  </CheckboxIndicator>
                </Checkbox>
                <span>Tick all</span>
              </label>
            )}
            <ul className="day-items">
              {items.map((item) => {
                const on = ticks[item.id] ?? item.checked
                return (
                  <li key={item.id}>
                    <label className="day-item" data-checked={on || undefined}>
                      <Checkbox
                        className="day-item__box"
                        checked={on}
                        readOnly={readOnly}
                        disabled={readOnly || saving}
                        onCheckedChange={(checked) => setTicks((current) => ({ ...current, [item.id]: checked === true }))}
                      >
                        <CheckboxIndicator className="day-item__tick">
                          <Check aria-hidden="true" size={16} strokeWidth={3} />
                        </CheckboxIndicator>
                      </Checkbox>
                      <span>{item.text}</span>
                    </label>
                  </li>
                )
              })}
            </ul>
          </section>
        </div>
        {!readOnly && (
          <div className="user-drawer__foot">
            <Button className="btn drawer-action" data-variant="neutral" type="button" disabled={saving} onClick={onClose}>
              Cancel
            </Button>
            <Button
              className="btn drawer-action"
              data-variant="primary"
              type="button"
              disabled={saving || changed.length === 0}
              onClick={() => void save()}
            >
              {saving ? 'Saving…' : 'Save'}
            </Button>
          </div>
        )}
      </DrawerContent>
    </Drawer>
  )
}
