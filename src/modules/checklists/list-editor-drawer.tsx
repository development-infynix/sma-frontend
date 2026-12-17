import { useState, type FormEvent, type ReactNode } from 'react'
import { Button } from '@ui-sdk/react/button'
import { Drawer, DrawerBackdrop, DrawerClose, DrawerContent, DrawerTitle } from '@ui-sdk/react/drawer'
import { Input } from '@ui-sdk/react/input'
import { ArrowDown, ArrowUp, Award, Pencil, Plus, Trash2, X } from 'lucide-react'
import { editChecklists, listChecklists, type Checklist } from '@/api/checklists'
import { pointsLabel } from '@/api/points'
import { ApiError } from '@/api/session'
import { Alert } from '@/defaultcomponents/alert'
import { Loader } from '@/defaultcomponents/loader'
import { useLoad } from '@/lib/use-load'
import { DeadlinesForm } from './deadlines-form'

/** What is open for typing: a rename, a new item in a list, a list's points, or a new checklist. */
type Editing =
  | { kind: 'list' | 'item'; id: string; text: string }
  | { kind: 'add'; id: string; text: string }
  | { kind: 'points'; id: string; text: string }
  | { kind: 'new'; id: 'new'; text: string; item: string; points: string }
  | null

/** '' is no points; else a whole number 1–1000, or undefined when it is not one. */
function parsePoints(text: string): number | null | undefined {
  const value = text.trim()
  if (!value) return null
  return /^\d+$/.test(value) && Number(value) >= 1 && Number(value) <= 1000 ? Number(value) : undefined
}

function move<T>(values: T[], index: number, by: number): T[] {
  const next = [...values]
  const [value] = next.splice(index, 1)
  next.splice(index + by, 0, value!)
  return next
}

function Tool({
  label,
  onClick,
  disabled,
  children,
}: {
  label: string
  onClick: () => void
  disabled?: boolean
  children: ReactNode
}) {
  return (
    <button
      type="button"
      className="list-editor__tool"
      aria-label={label}
      title={label}
      onClick={onClick}
      disabled={disabled}
    >
      {children}
    </button>
  )
}

/**
 * Admin, the Checklists tab: what every salon manager ticks daily, one card per list (the
 * reference's Checklists screen). Each change saves at once; days already started keep their items (BR-16).
 */
export function ChecklistEditor() {
  const loaded = useLoad('lists', listChecklists)
  const lists = loaded.data
  const [pending, setPending] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [editing, setEditing] = useState<Editing>(null)
  const [deleting, setDeleting] = useState<Checklist | null>(null)

  async function run(change: () => Promise<Checklist[]>): Promise<void> {
    setPending(true)
    setError(null)
    try {
      loaded.set(await change())
      setEditing(null)
    } catch (caught) {
      setError(caught instanceof ApiError ? caught.message : 'Could not save. Try again.')
    } finally {
      setPending(false)
    }
  }

  function save(event: FormEvent) {
    event.preventDefault()
    if (editing?.kind === 'points') {
      const points = parsePoints(editing.text)
      if (points === undefined) {
        setError('Points are a whole number from 1 to 1000. Leave it empty for no points.')
        return
      }
      void run(() => editChecklists.setPoints(editing.id, points))
      return
    }
    if (!editing || !editing.text.trim()) return
    const { kind, id, text } = editing
    if (kind === 'list') void run(() => editChecklists.renameList(id, text))
    else if (kind === 'item') void run(() => editChecklists.renameItem(id, text))
    else if (kind === 'add') void run(() => editChecklists.addItem(id, text))
    else if (editing.kind === 'new' && editing.item.trim()) {
      const points = parsePoints(editing.points)
      if (points === undefined) {
        setError('Points are a whole number from 1 to 1000. Leave it empty for no points.')
        return
      }
      void run(() => editChecklists.createList(text, [editing.item], points))
    }
  }

  const form = (label: string, max: number, submit: string) =>
    editing && (
      <form className="list-editor__form" onSubmit={save}>
        <Input
          aria-label={label}
          autoFocus
          maxLength={max}
          value={editing.text}
          onChange={(event) => setEditing({ ...editing, text: event.target.value })}
          disabled={pending}
        />
        {editing.kind === 'new' && (
          <Input
            aria-label="First item"
            placeholder="First item"
            maxLength={200}
            value={editing.item}
            onChange={(event) => setEditing({ ...editing, item: event.target.value })}
            disabled={pending}
          />
        )}
        {editing.kind === 'new' && (
          <Input
            aria-label="Points (optional)"
            placeholder="Points (optional)"
            inputMode="numeric"
            maxLength={4}
            value={editing.points}
            onChange={(event) => setEditing({ ...editing, points: event.target.value })}
            disabled={pending}
          />
        )}
        <div className="list-editor__form-actions">
          <Button
            className="btn drawer-action"
            data-variant="neutral"
            type="button"
            onClick={() => setEditing(null)}
            disabled={pending}
          >
            Cancel
          </Button>
          <Button
            className="btn drawer-action"
            data-variant="primary"
            type="submit"
            disabled={pending || !editing.text.trim() || (editing.kind === 'new' && !editing.item.trim())}
          >
            {submit}
          </Button>
        </div>
      </form>
    )

  const busy = pending || editing !== null

  return (
    <div className="checklist-editor">
      <p className="checklist-editor__intro">
        What every salon manager ticks daily. Changes reach every salon from its next new day; days already started keep their items.
      </p>
      {(error ?? loaded.error) && (
        <p className="user-form__error" role="alert">
          {error ?? loaded.error}
        </p>
      )}
      {!lists ? (
        !loaded.error && <Loader fill label="Loading checklists…" />
      ) : (
        <div className="checklist-editor__grid">
          {lists.map((list, listIndex) => (
            <section key={list.id} className="drawer-card checklist-editor__card" aria-label={list.name}>
              {editing?.kind === 'list' && editing.id === list.id ? (
                <div className="list-editor__head">{form('Checklist name', 80, 'Save')}</div>
              ) : editing?.kind === 'points' && editing.id === list.id ? (
                <div className="list-editor__head">
                  <form className="list-editor__form" onSubmit={save}>
                    <Input
                      aria-label={`Points for ${list.name}`}
                      placeholder="No points"
                      inputMode="numeric"
                      autoFocus
                      maxLength={4}
                      value={editing.text}
                      onChange={(event) => setEditing({ ...editing, text: event.target.value })}
                      disabled={pending}
                    />
                    <p className="list-editor__hint">Each staff member and the manager earn these for a day once it is approved. Leave it empty for none.</p>
                    <div className="list-editor__form-actions">
                      <Button className="btn drawer-action" data-variant="neutral" type="button" onClick={() => setEditing(null)} disabled={pending}>
                        Cancel
                      </Button>
                      <Button className="btn drawer-action" data-variant="primary" type="submit" disabled={pending}>
                        Save
                      </Button>
                    </div>
                  </form>
                </div>
              ) : (
                <h3 className="drawer-card__title list-editor__head">
                  <span className="list-editor__name">
                    {list.name}
                    <span className="list-editor__points" data-none={list.points ? undefined : true}>
                      {list.points ? pointsLabel(list.points) : 'No points'}
                    </span>
                  </span>
                  <span className="list-editor__tools">
                    <Tool
                      label={`Points for ${list.name}`}
                      disabled={busy}
                      onClick={() => setEditing({ kind: 'points', id: list.id, text: list.points ? String(list.points) : '' })}
                    >
                      <Award aria-hidden="true" size={15} />
                    </Tool>
                    <Tool
                      label={`Move ${list.name} up`}
                      disabled={busy || listIndex === 0}
                      onClick={() =>
                        void run(() => editChecklists.orderLists(move(lists, listIndex, -1).map((l) => l.id)))
                      }
                    >
                      <ArrowUp aria-hidden="true" size={15} />
                    </Tool>
                    <Tool
                      label={`Move ${list.name} down`}
                      disabled={busy || listIndex === lists.length - 1}
                      onClick={() =>
                        void run(() => editChecklists.orderLists(move(lists, listIndex, 1).map((l) => l.id)))
                      }
                    >
                      <ArrowDown aria-hidden="true" size={15} />
                    </Tool>
                    <Tool
                      label={`Rename ${list.name}`}
                      disabled={busy}
                      onClick={() =>
                        setEditing({
                          kind: 'list',
                          id: list.id,
                          text: list.name,
                        })
                      }
                    >
                      <Pencil aria-hidden="true" size={15} />
                    </Tool>
                    <Tool
                      label={`Delete ${list.name}`}
                      disabled={busy || lists.length === 1}
                      onClick={() => setDeleting(list)}
                    >
                      <Trash2 aria-hidden="true" size={15} />
                    </Tool>
                  </span>
                </h3>
              )}
              <ul className="list-editor__items">
                {list.items.map((item, index) => (
                  <li key={item.id} className="list-editor__item">
                    {editing?.kind === 'item' && editing.id === item.id ? (
                      form('Item', 200, 'Save')
                    ) : (
                      <>
                        <span className="list-editor__text">{item.text}</span>
                        <span className="list-editor__tools">
                          <Tool
                            label={`Move "${item.text}" up`}
                            disabled={busy || index === 0}
                            onClick={() =>
                              void run(() =>
                                editChecklists.orderItems(
                                  list.id,
                                  move(list.items, index, -1).map((i) => i.id),
                                ),
                              )
                            }
                          >
                            <ArrowUp aria-hidden="true" size={15} />
                          </Tool>
                          <Tool
                            label={`Move "${item.text}" down`}
                            disabled={busy || index === list.items.length - 1}
                            onClick={() =>
                              void run(() =>
                                editChecklists.orderItems(
                                  list.id,
                                  move(list.items, index, 1).map((i) => i.id),
                                ),
                              )
                            }
                          >
                            <ArrowDown aria-hidden="true" size={15} />
                          </Tool>
                          <Tool
                            label={`Edit "${item.text}"`}
                            disabled={busy}
                            onClick={() =>
                              setEditing({
                                kind: 'item',
                                id: item.id,
                                text: item.text,
                              })
                            }
                          >
                            <Pencil aria-hidden="true" size={15} />
                          </Tool>
                          <Tool
                            label={`Delete "${item.text}"`}
                            disabled={busy || list.items.length === 1}
                            onClick={() => void run(() => editChecklists.deleteItem(item.id))}
                          >
                            <Trash2 aria-hidden="true" size={15} />
                          </Tool>
                        </span>
                      </>
                    )}
                  </li>
                ))}
                <li className="list-editor__item">
                  {editing?.kind === 'add' && editing.id === list.id ? (
                    form(`New item for ${list.name}`, 200, 'Add')
                  ) : (
                    <button
                      type="button"
                      className="list-editor__add"
                      disabled={busy}
                      onClick={() =>
                        setEditing({
                          kind: 'add',
                          id: list.id,
                          text: '',
                        })
                      }
                    >
                      <Plus aria-hidden="true" size={15} /> Add item
                    </button>
                  )}
                </li>
              </ul>
            </section>
          ))}
          <section className="drawer-card checklist-editor__card checklist-editor__new" aria-labelledby="new-list-title">
            <h3 id="new-list-title" className="drawer-card__title list-editor__head">Add a checklist</h3>
            {editing?.kind === 'new' ? (
              <div className="list-editor__item">{form('Checklist name', 80, 'Add checklist')}</div>
            ) : (
              <div className="checklist-editor__new-body">
                <p>For example: retail display, customer feedback calls, equipment maintenance.</p>
                <Button
                  className="btn drawer-action"
                  data-variant="primary"
                  type="button"
                  disabled={busy}
                  onClick={() => setEditing({ kind: 'new', id: 'new', text: '', item: '', points: '' })}
                >
                  <Plus aria-hidden="true" size={16} /> New checklist
                </Button>
              </div>
            )}
          </section>
        </div>
      )}
      <Alert
        open={deleting !== null}
        onOpenChange={(next) => {
          if (!next) setDeleting(null)
        }}
        title={`Delete ${deleting?.name ?? 'checklist'}?`}
        description="Salons stop seeing it from their next new day. Days already started keep it."
        confirmLabel="Delete"
        pendingLabel="Deleting…"
        tone="danger"
        onConfirm={async () => {
          if (deleting) loaded.set(await editChecklists.deleteList(deleting.id))
        }}
      />
    </div>
  )
}

/** Admin: the checklists' settings (days off and closing times), behind the gear. */
export function ListEditorDrawer({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
  return (
    <Drawer side="right" open={open} onOpenChange={onOpenChange}>
      <DrawerBackdrop className="shell-drawer__backdrop" />
      <DrawerContent className="user-drawer">
        <div className="day-drawer">
          <div className="user-drawer__head user-drawer__head--compact">
            <DrawerTitle className="user-drawer__title">Checklist settings</DrawerTitle>
            <DrawerClose className="shell-icon-button" aria-label="Close" title="Close">
              <X aria-hidden="true" size={20} />
            </DrawerClose>
          </div>
          <div className="day-drawer__panel">
            <DeadlinesForm active={open} onCancel={() => onOpenChange(false)} />
          </div>
        </div>
      </DrawerContent>
    </Drawer>
  )
}
