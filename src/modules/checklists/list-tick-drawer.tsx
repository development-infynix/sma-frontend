import { useRef, useState } from 'react'
import { Button } from '@ui-sdk/react/button'
import { Checkbox, CheckboxIndicator } from '@ui-sdk/react/checkbox'
import { Drawer, DrawerBackdrop, DrawerClose, DrawerContent, DrawerTitle } from '@ui-sdk/react/drawer'
import { Check, X } from 'lucide-react'
import { submitList, tickItems, type Day } from '@/api/checklists'
import { ApiError } from '@/api/session'
import { Alert } from '@/defaultcomponents/alert'
import { pointsLabel } from '@/api/points'
import { formatTime } from '@/lib/dates'
import { toast } from '@/lib/toast'

type DayList = Day['lists'][number]
type Tick = { id: string; checked: boolean }

/**
 * One list of today's checklist. Every tick saves as it is made (one at a time, in order);
 * Submit locks the list once all its items are ticked, and the last list submits the day.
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
  if (list !== prev) {
    setPrev(list)
    if (list) setShown(list)
  }
  // Ticks made but not saved yet; they show at once and give way to the saved value.
  const [pending, setPending] = useState<Record<string, boolean>>({})
  const [error, setError] = useState<string | null>(null)
  const [confirming, setConfirming] = useState(false)
  // Saves run one after another, so an older answer never overwrites a newer tick.
  const queue = useRef(Promise.resolve())
  const inFlight = useRef(0)
  const [saving, setSaving] = useState(false)

  const items = shown?.items ?? []
  const value = (id: string, saved: boolean) => pending[id] ?? saved
  const done = items.filter((item) => value(item.id, item.checked)).length
  const allOn = items.length > 0 && done === items.length
  const locked = readOnly || Boolean(shown?.submittedAt)

  function save(ticks: Tick[]) {
    setError(null)
    setPending((current) => ({ ...current, ...Object.fromEntries(ticks.map((tick) => [tick.id, tick.checked])) }))
    inFlight.current += 1
    setSaving(true)
    queue.current = queue.current.then(async () => {
      try {
        const saved = await tickItems(day.salonId, day.date, ticks)
        // Only the last answer is shown, once nothing else is on its way.
        if (inFlight.current === 1) {
          onSaved(saved)
          setPending({})
        }
      } catch (caught) {
        setPending((current) => {
          const next = { ...current }
          for (const tick of ticks) delete next[tick.id]
          return next
        })
        setError(caught instanceof ApiError ? caught.message : 'That tick was not saved. Try again.')
      } finally {
        inFlight.current -= 1
        if (inFlight.current === 0) setSaving(false)
      }
    })
  }

  async function submit() {
    if (!shown) return
    await queue.current
    const saved = await submitList(day.salonId, day.date, shown.id)
    onSaved(saved)
    onClose()
    if (saved.status === 'submitted') {
      toast.success('Checklist submitted', {
        description: `Every list is in${saved.submittedAt ? ` (${formatTime(saved.submittedAt)})` : ''}. Today's checklist can no longer be changed.`,
      })
    } else {
      const left = saved.lists.filter((item) => !item.submittedAt).length
      toast.success(`${shown.name} submitted`, { description: `${left} ${left === 1 ? 'list' : 'lists'} left to submit today.` })
    }
  }

  return (
    <>
      <Drawer side="right" open={list !== null} onOpenChange={(open) => { if (!open) onClose() }}>
        <DrawerBackdrop className="shell-drawer__backdrop" />
        <DrawerContent className="user-drawer">
          <div className="user-drawer__head user-drawer__head--compact">
            <DrawerTitle className="user-drawer__title">{shown?.name}</DrawerTitle>
            <DrawerClose className="shell-icon-button" aria-label="Close list" title="Close">
              <X aria-hidden="true" size={20} />
            </DrawerClose>
          </div>
          <div className="user-drawer__body">
            {error && <p className="user-form__error" role="alert">{error}</p>}
            <section className="drawer-card" aria-label={shown?.name ?? 'Items'}>
              <h3 className="drawer-card__title day-lists__title">
                <span>
                  {shown?.submittedAt
                    ? `Submitted ${formatTime(shown.submittedAt)}${shown.submittedByName ? ` by ${shown.submittedByName}` : ''}`
                    : locked
                      ? 'Submitted'
                      : saving
                        ? 'Saving…'
                        : 'Tick what is done'}
                </span>
                <span className="data-table__num">
                  {done}/{items.length}
                </span>
              </h3>
              {!locked && (
                <label className="day-item day-item--all">
                  <Checkbox
                    className="day-item__box"
                    checked={allOn}
                    onCheckedChange={(checked) =>
                      save(
                        items
                          .filter((item) => value(item.id, item.checked) !== (checked === true))
                          .map((item) => ({ id: item.id, checked: checked === true })),
                      )
                    }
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
                  const on = value(item.id, item.checked)
                  return (
                    <li key={item.id}>
                      <label className="day-item" data-checked={on || undefined}>
                        <Checkbox
                          className="day-item__box"
                          checked={on}
                          readOnly={locked}
                          disabled={locked}
                          onCheckedChange={(checked) => save([{ id: item.id, checked: checked === true }])}
                        >
                          <CheckboxIndicator className="day-item__tick">
                            <Check aria-hidden="true" size={16} strokeWidth={3} />
                          </CheckboxIndicator>
                        </Checkbox>
                        <span>{item.text}</span>
{item.points && <span className="day-item__points">+{pointsLabel(item.points)}</span>}
                      </label>
                    </li>
                  )
                })}
              </ul>
            </section>
          </div>
          {!locked && (
            <div className="user-drawer__foot">
              <Button
                className="btn drawer-action"
                data-variant="primary"
                type="button"
                title={allOn ? 'Submit this list' : 'Tick every item first'}
                disabled={!allOn || saving}
                onClick={() => setConfirming(true)}
              >
                Submit
              </Button>
            </div>
          )}
        </DrawerContent>
      </Drawer>
      <Alert
        open={confirming}
        onOpenChange={setConfirming}
        title={`Submit ${shown?.name ?? 'this list'}?`}
        description="Every item is ticked. After submitting, this list cannot be changed."
        confirmLabel="Submit"
        pendingLabel="Submitting…"
        tone="primary"
        onConfirm={submit}
      />
    </>
  )
}
