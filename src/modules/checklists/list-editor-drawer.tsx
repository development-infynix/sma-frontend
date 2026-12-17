import { useState, type FormEvent, type KeyboardEvent, type ReactNode } from 'react'
import { Button } from '@ui-sdk/react/button'
import { Drawer, DrawerBackdrop, DrawerClose, DrawerContent, DrawerTitle } from '@ui-sdk/react/drawer'
import { Field, FieldLabel } from '@ui-sdk/react/field'
import { Input } from '@ui-sdk/react/input'
import { Check, ChevronRight, CircleCheck, Pencil, Plus, Trash2, X } from 'lucide-react'
import { MdChecklist } from 'react-icons/md'
import { editChecklists, listChecklists, type Checklist } from '@/api/checklists'
import { pointsLabel } from '@/api/points'
import { ApiError } from '@/api/session'
import { Alert } from '@/defaultcomponents/alert'
import { Loader } from '@/defaultcomponents/loader'
import { useLoad } from '@/lib/use-load'
import { DeadlinesForm } from './deadlines-form'

/** Items a card shows; the rest are in its drawer. */
const PREVIEW_ITEMS = 5
const POINTS_HINT = 'Points are a whole number from 1 to 1000. Leave it empty for no points.'

type Item = Checklist['items'][number]
type Run = (change: () => Promise<Checklist[]>) => Promise<boolean>

/** '' is no points; else a whole number 1–1000, or undefined when it is not one. */
function parsePoints(text: string): number | null | undefined {
  const value = text.trim()
  if (!value) return null
  return /^\d+$/.test(value) && Number(value) >= 1 && Number(value) <= 1000 ? Number(value) : undefined
}

function Tool({ label, onClick, disabled, children }: { label: string; onClick: () => void; disabled?: boolean; children: ReactNode }) {
  return (
    <button type="button" className="list-editor__tool" aria-label={label} title={label} onClick={onClick} disabled={disabled}>
      {children}
    </button>
  )
}

/**
 * Admin, the Checklists tab: what every salon manager ticks daily. One card per checklist, all the
 * same size: its total points and up to five items, view only. View opens the drawer that edits it;
 * New checklist opens one that makes it. Days already started keep their items (BR-16).
 */
export function ChecklistEditor() {
  const loaded = useLoad('lists', listChecklists)
  const lists = loaded.data
  // The checklist open in the drawer, by id, so it shows each save; 'new' makes one.
  const [openId, setOpenId] = useState<string | null>(null)
  const openIndex = lists?.findIndex((list) => list.id === openId) ?? -1

  return (
    <div className="checklist-editor">
      <p className="checklist-editor__intro">
        What every salon manager ticks daily. Changes reach every salon from its next new day; days already started keep their items.
      </p>
      {loaded.error && (
        <p className="user-form__error" role="alert">
          {loaded.error}
        </p>
      )}
      {!lists ? (
        !loaded.error && <Loader fill label="Loading checklists…" />
      ) : (
        <div className="checklist-editor__grid">
          {lists.map((list) => (
            <ChecklistCard key={list.id} list={list} onView={() => setOpenId(list.id)} />
          ))}
          <section className="checklist-card checklist-card--new" aria-labelledby="new-list-title">
            <div className="checklist-editor__new-body">
              <span className="checklist-card__icon checklist-card__icon--big" aria-hidden="true">
                <Plus size={24} />
              </span>
              <h3 id="new-list-title" className="checklist-card__name">
                Add a checklist
              </h3>
              <p>For example: retail display, customer feedback calls, equipment maintenance.</p>
              <Button className="btn drawer-action" data-variant="primary" type="button" onClick={() => setOpenId('new')}>
                <Plus aria-hidden="true" size={16} /> New checklist
              </Button>
            </div>
          </section>
        </div>
      )}

      <Drawer
        side="right"
        open={openIndex >= 0 || openId === 'new'}
        onOpenChange={(next) => {
          if (!next) setOpenId(null)
        }}
      >
        <DrawerBackdrop className="shell-drawer__backdrop" />
        <DrawerContent className="user-drawer">
          {openId === 'new' ? (
            <NewChecklist
              onCancel={() => setOpenId(null)}
              onMade={(next) => {
                loaded.set(next)
                setOpenId(null)
              }}
            />
          ) : (
            lists &&
            openIndex >= 0 && (
              <ChecklistView
                key={lists[openIndex]!.id}
                lists={lists}
                index={openIndex}
                onLists={loaded.set}
                onDeleted={(next) => {
                  loaded.set(next)
                  setOpenId(null)
                }}
              />
            )
          )}
        </DrawerContent>
      </Drawer>
    </div>
  )
}

/** A checklist at a glance: its total points and up to five items, view only; View opens it. */
function ChecklistCard({ list, onView }: { list: Checklist; onView: () => void }) {
  const shown = list.items.slice(0, PREVIEW_ITEMS)
  const more = list.items.length - shown.length
  return (
    <section className="checklist-card" aria-label={list.name}>
      <header className="checklist-card__head">
        <span className="checklist-card__icon" aria-hidden="true">
          <MdChecklist size={20} />
        </span>
        <span className="checklist-card__title">
          <h3 className="checklist-card__name">{list.name}</h3>
          <span className="checklist-card__count">
            {list.items.length} item{list.items.length === 1 ? '' : 's'}
          </span>
        </span>
        <span className="checklist-card__points" data-none={list.points ? undefined : true} title="The sum of its items' points">
          {list.points ? pointsLabel(list.points) : 'No points'}
        </span>
      </header>
      <ul className="checklist-card__items" data-fade={more > 0 || undefined}>
        {shown.map((item) => (
          <li key={item.id} className="checklist-card__item">
            <CircleCheck aria-hidden="true" size={15} />
            <span className="checklist-card__text">{item.text}</span>
          </li>
        ))}
      </ul>
      <footer className="checklist-card__foot">
        <span className="checklist-card__more">{more > 0 ? `+${more} more` : ''}</span>
        <button className="checklist-card__view" type="button" aria-label={`View ${list.name}`} onClick={onView}>
          View
          <ChevronRight aria-hidden="true" size={16} />
        </button>
      </footer>
    </section>
  )
}

/** Saves one change and takes the lists it returns; says why when it fails. */
function useRun(onLists: (lists: Checklist[]) => void) {
  const [pending, setPending] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const run: Run = async (change) => {
    setPending(true)
    setError(null)
    try {
      onLists(await change())
      return true
    } catch (caught) {
      setError(caught instanceof ApiError ? caught.message : 'Could not save. Try again.')
      return false
    } finally {
      setPending(false)
    }
  }
  return { pending, error, setError, run }
}

/**
 * The open checklist, as a form: its name and place, then its items, each with its points typed in
 * place (empty: none). The checklist is worth their sum. Delete sits in the footer.
 */
function ChecklistView({
  lists,
  index,
  onLists,
  onDeleted,
}: {
  lists: Checklist[]
  index: number
  onLists: (lists: Checklist[]) => void
  onDeleted: (lists: Checklist[]) => void
}) {
  const list = lists[index]!
  const { pending, error, setError, run } = useRun(onLists)
  const [name, setName] = useState(list.name)
  const [renaming, setRenaming] = useState<{ id: string; text: string } | null>(null)
  const [adding, setAdding] = useState('')
  const [deleting, setDeleting] = useState(false)
  const nameChanged = name.trim() !== '' && name.trim() !== list.name

  async function saveName(event: FormEvent) {
    event.preventDefault()
    if (nameChanged) await run(() => editChecklists.renameList(list.id, name.trim()))
  }

  async function add(event: FormEvent) {
    event.preventDefault()
    if (adding.trim() && (await run(() => editChecklists.addItem(list.id, adding.trim())))) setAdding('')
  }

  async function saveItem(event: FormEvent) {
    event.preventDefault()
    if (renaming?.text.trim() && (await run(() => editChecklists.renameItem(renaming.id, renaming.text.trim())))) setRenaming(null)
  }

  return (
    <>
      <div className="user-drawer__head user-drawer__head--compact">
        <DrawerTitle className="user-drawer__title">{list.name}</DrawerTitle>
        <DrawerClose className="shell-icon-button" aria-label="Close" title="Close">
          <X aria-hidden="true" size={20} />
        </DrawerClose>
      </div>
      <div className="user-drawer__body checklist-drawer">
        {error && (
          <p className="user-form__error" role="alert">
            {error}
          </p>
        )}

        <form className="checklist-drawer__name" onSubmit={(event) => void saveName(event)}>
          <Field name="name">
            <FieldLabel>Name</FieldLabel>
            <div className="checklist-drawer__inline">
              <Input maxLength={80} value={name} disabled={pending} onValueChange={setName} />
              {nameChanged && (
                <Button className="btn drawer-action" data-variant="primary" type="submit" disabled={pending}>
                  Save
                </Button>
              )}
            </div>
          </Field>
        </form>

        <div className="checklist-drawer__section-head">
          <h3>Items</h3>
          <span>
            {list.items.length} item{list.items.length === 1 ? '' : 's'} · {list.points ? pointsLabel(list.points) : 'no points'}
          </span>
        </div>
        <p className="checklist-drawer__hint">Points are optional. The checklist is worth their sum; each staff member and the manager earn it for a day once it is approved.</p>

        <ul className="checklist-drawer__items">
          {list.items.map((item) => (
            <li key={item.id} className="checklist-drawer__item">
              {renaming?.id === item.id ? (
                <form className="checklist-drawer__inline checklist-drawer__rename" onSubmit={(event) => void saveItem(event)}>
                  <Input aria-label="Item" autoFocus maxLength={200} value={renaming.text} disabled={pending} onValueChange={(text) => setRenaming({ id: item.id, text })} />
                  <button type="submit" className="list-editor__tool" aria-label="Save item" title="Save item" disabled={pending || !renaming.text.trim()}>
                    <Check aria-hidden="true" size={16} />
                  </button>
                  <Tool label="Cancel" disabled={pending} onClick={() => setRenaming(null)}>
                    <X aria-hidden="true" size={16} />
                  </Tool>
                </form>
              ) : (
                <>
                  <span className="checklist-drawer__text">{item.text}</span>
                  <PointsInput item={item} disabled={pending} onError={setError} run={run} />
                  <span className="list-editor__tools">
                    <Tool label={`Edit "${item.text}"`} disabled={pending} onClick={() => setRenaming({ id: item.id, text: item.text })}>
                      <Pencil aria-hidden="true" size={15} />
                    </Tool>
                    <Tool label={`Delete "${item.text}"`} disabled={pending || list.items.length === 1} onClick={() => void run(() => editChecklists.deleteItem(item.id))}>
                      <Trash2 aria-hidden="true" size={15} />
                    </Tool>
                  </span>
                </>
              )}
            </li>
          ))}
        </ul>

        <form className="checklist-drawer__inline checklist-drawer__add" onSubmit={(event) => void add(event)}>
          <Input aria-label={`New item for ${list.name}`} placeholder="Add an item" maxLength={200} value={adding} disabled={pending} onValueChange={setAdding} />
          <Button className="btn drawer-action" data-variant="secondary" type="submit" disabled={pending || !adding.trim()}>
            <Plus aria-hidden="true" size={16} /> Add
          </Button>
        </form>
      </div>
      <div className="user-drawer__foot checklist-drawer__foot">
        <Button className="btn drawer-action" data-variant="danger" type="button" disabled={pending || lists.length === 1} onClick={() => setDeleting(true)}>
          <Trash2 aria-hidden="true" size={16} /> Delete checklist
        </Button>
      </div>
      <Alert
        open={deleting}
        onOpenChange={setDeleting}
        title={`Delete ${list.name}?`}
        description="Salons stop seeing it from their next new day. Days already started keep it."
        confirmLabel="Delete"
        pendingLabel="Deleting…"
        tone="danger"
        onConfirm={async () => {
          onDeleted(await editChecklists.deleteList(list.id))
        }}
      />
    </>
  )
}

/** An item's points, typed in place: saved on Enter or leaving the field; empty takes them off. */
function PointsInput({ item, disabled, onError, run }: { item: Item; disabled: boolean; onError: (error: string | null) => void; run: Run }) {
  const saved = item.points ? String(item.points) : ''
  const [value, setValue] = useState(saved)

  async function commit() {
    if (value.trim() === saved) return
    const points = parsePoints(value)
    if (points === undefined) {
      onError(POINTS_HINT)
      setValue(saved)
      return
    }
    if (!(await run(() => editChecklists.setItemPoints(item.id, points)))) setValue(saved)
  }

  return (
    <label className="checklist-drawer__points" data-set={saved ? true : undefined}>
      <Input
        aria-label={`Points for "${item.text}"`}
        placeholder="—"
        inputMode="numeric"
        maxLength={4}
        value={value}
        disabled={disabled}
        onValueChange={setValue}
        onBlur={() => void commit()}
        onKeyDown={(event: KeyboardEvent<HTMLInputElement>) => {
          if (event.key === 'Enter') {
            event.preventDefault()
            void commit()
          }
        }}
      />
      <span aria-hidden="true">pts</span>
    </label>
  )
}

/** New checklist: a name and its items, one per line (each item's points are set after, in its drawer). */
function NewChecklist({ onCancel, onMade }: { onCancel: () => void; onMade: (lists: Checklist[]) => void }) {
  const { pending, error, run } = useRun(onMade)
  const [name, setName] = useState('')
  const [items, setItems] = useState('')
  const lines = items.split('\n').map((line) => line.trim()).filter(Boolean)

  async function create(event: FormEvent) {
    event.preventDefault()
    if (name.trim() && lines.length) await run(() => editChecklists.createList(name.trim(), lines))
  }

  return (
    <form className="checklist-drawer__form" onSubmit={(event) => void create(event)}>
      <div className="user-drawer__head user-drawer__head--compact">
        <DrawerTitle className="user-drawer__title">New checklist</DrawerTitle>
        <DrawerClose className="shell-icon-button" aria-label="Close" title="Close">
          <X aria-hidden="true" size={20} />
        </DrawerClose>
      </div>
      <div className="user-drawer__body checklist-drawer">
        {error && (
          <p className="user-form__error" role="alert">
            {error}
          </p>
        )}
        <Field name="name">
          <FieldLabel>Name</FieldLabel>
          <Input autoFocus maxLength={80} placeholder="For example: Retail display" value={name} disabled={pending} onValueChange={setName} />
        </Field>
        <label className="event-form__textarea">
          <span>Items, one per line</span>
          <textarea
            rows={8}
            maxLength={5000}
            placeholder={'Shelves dusted\nPrices labelled\nTesters filled'}
            value={items}
            disabled={pending}
            onChange={(event) => setItems(event.target.value)}
          />
        </label>
        <p className="checklist-drawer__hint">
          {lines.length ? `${lines.length} item${lines.length === 1 ? '' : 's'}. ` : ''}Give items points after, from the checklist&apos;s View.
        </p>
      </div>
      <div className="user-drawer__foot">
        <Button className="btn drawer-action" data-variant="neutral" type="button" disabled={pending} onClick={onCancel}>
          Cancel
        </Button>
        <Button className="btn drawer-action" data-variant="primary" type="submit" disabled={pending || !name.trim() || lines.length === 0 || lines.length > 50}>
          {pending ? 'Adding…' : 'Add checklist'}
        </Button>
      </div>
    </form>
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
