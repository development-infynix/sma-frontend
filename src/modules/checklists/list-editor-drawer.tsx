import { useState, type FormEvent, type ReactNode } from 'react'
import { Button } from '@ui-sdk/react/button'
import { Drawer, DrawerBackdrop, DrawerClose, DrawerContent, DrawerTitle } from '@ui-sdk/react/drawer'
import { Input } from '@ui-sdk/react/input'
import { Tabs, TabsList, TabsPanel, TabsTab } from '@ui-sdk/react/tabs'
import { ArrowDown, ArrowUp, Pencil, Plus, Trash2, X } from 'lucide-react'
import { editChecklists, listChecklists, type Checklist } from '@/api/checklists'
import { ApiError } from '@/api/session'
import { Alert } from '@/defaultcomponents/alert'
import { Loader } from '@/defaultcomponents/loader'
import { useLoad } from '@/lib/use-load'
import { DeadlinesForm } from './deadlines-form'

/** What is open for typing: a rename, a new item in a list, or a new checklist. */
type Editing =
  | { kind: 'list' | 'item'; id: string; text: string }
  | { kind: 'add'; id: string; text: string }
  | { kind: 'new'; id: 'new'; text: string; item: string }
  | null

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
 * Admin: the salon day's checklists, one card per list (design.md drawer cards). Each change
 * saves at once; days already started keep the items they had (BR-16).
 */
export function ListEditorDrawer({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
  const loaded = useLoad(open ? 'lists' : null, listChecklists)
  const lists = loaded.data
  const [pending, setPending] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [editing, setEditing] = useState<Editing>(null)
  const [deleting, setDeleting] = useState<Checklist | null>(null)
  const [tab, setTab] = useState('checklists')
  const [wasOpen, setWasOpen] = useState(open)
  if (open !== wasOpen) {
    setWasOpen(open)
    setEditing(null)
    setError(null)
  }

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
    if (!editing || !editing.text.trim()) return
    const { kind, id, text } = editing
    if (kind === 'list') void run(() => editChecklists.renameList(id, text))
    else if (kind === 'item') void run(() => editChecklists.renameItem(id, text))
    else if (kind === 'add') void run(() => editChecklists.addItem(id, text))
    else if (editing.kind === 'new' && editing.item.trim())
      void run(() => editChecklists.createList(text, [editing.item]))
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
    <>
      <Drawer
        side="right"
        open={open}
        onOpenChange={(next) => {
          if (!pending) onOpenChange(next)
        }}
      >
        <DrawerBackdrop className="shell-drawer__backdrop" />
        <DrawerContent className="user-drawer">
          <Tabs className="day-drawer" value={tab} onValueChange={(value) => setTab(String(value))}>
            <div className="user-drawer__head user-drawer__head--compact day-drawer__head">
              {/* The tabs are the visible header; the title stays for screen readers. */}
              <DrawerTitle className="visually-hidden">Checklist settings</DrawerTitle>
              <TabsList aria-label="Checklist settings" className="day-drawer__tabs">
                <TabsTab value="checklists">Checklists</TabsTab>
                <TabsTab value="config">Config</TabsTab>
              </TabsList>
              <DrawerClose className="shell-icon-button" aria-label="Close" title="Close" disabled={pending}>
                <X aria-hidden="true" size={20} />
              </DrawerClose>
            </div>
            <TabsPanel value="checklists" className="user-drawer__body">
              <p className="menu-switches__intro">
                Changes reach every salon from its next new day. Days already started keep their items.
              </p>
              {(error ?? loaded.error) && (
                <p className="user-form__error" role="alert">
                  {error ?? loaded.error}
                </p>
              )}
              {!lists
                ? !loaded.error && <Loader fill label="Loading checklists…" />
                : lists.map((list, listIndex) => (
                    <section key={list.id} className="drawer-card" aria-label={list.name}>
                      {editing?.kind === 'list' && editing.id === list.id ? (
                        <div className="list-editor__head">{form('Checklist name', 80, 'Save')}</div>
                      ) : (
                        <h3 className="drawer-card__title list-editor__head">
                          <span className="list-editor__name">{list.name}</span>
                          <span className="list-editor__tools">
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
              {editing?.kind === 'new' && (
                <section className="drawer-card" aria-labelledby="new-list-title">
                  <h3 id="new-list-title" className="drawer-card__title">
                    New checklist
                  </h3>
                  <div className="list-editor__item">{form('Checklist name', 80, 'Add checklist')}</div>
                </section>
              )}
            </TabsPanel>
            <TabsPanel value="config" className="day-drawer__panel">
              <DeadlinesForm active={open && tab === 'config'} onCancel={() => onOpenChange(false)} />
            </TabsPanel>
            {tab === 'checklists' && (
              <div className="user-drawer__foot">
                <Button
                  className="btn drawer-action"
                  data-variant="primary"
                  type="button"
                  disabled={!lists || busy}
                  onClick={() => setEditing({ kind: 'new', id: 'new', text: '', item: '' })}
                >
                  <Plus aria-hidden="true" size={16} /> New checklist
                </Button>
              </div>
            )}
          </Tabs>
        </DrawerContent>
      </Drawer>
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
    </>
  )
}
