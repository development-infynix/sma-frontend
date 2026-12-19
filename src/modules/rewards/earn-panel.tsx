import { useState, type ComponentType } from 'react'
import { Button } from '@ui-sdk/react/button'
import { Drawer, DrawerBackdrop, DrawerClose, DrawerContent, DrawerTitle } from '@ui-sdk/react/drawer'
import { ChevronRight, Pencil, Plus, Trash2, X } from 'lucide-react'
import { MdAutoAwesome, MdChecklist, MdEmojiEvents, MdFactCheck, MdWorkspacePremium } from 'react-icons/md'
import { editChecklists } from '@/api/checklists'
import { getPointsRules, pointsLabel, type PointsRules } from '@/api/points'
import { Alert } from '@/defaultcomponents/alert'
import { Loader } from '@/defaultcomponents/loader'
import { toast } from '@/lib/toast'
import { useLoad } from '@/lib/use-load'
import { ApplicationsDrawer } from './applications-drawer'
import { ChecklistEditCard } from './checklist-edit-card'
import { StarsDrawer } from './stars-drawer'

type Glyph = ComponentType<{ size?: number; 'aria-hidden'?: boolean | 'true' | 'false' }>

/** Placeholders until each is specified. */
const LATER: Array<{ name: string; icon: Glyph; about: string }> = [
  { name: 'Star of the month', icon: MdWorkspacePremium, about: 'The month’s star' },
]

/** Every way to earn and use points, a card each. Those that are ready open a drawer; the others come later. */
export function EarnPanel({ isAdmin }: { isAdmin: boolean }) {
  const [open, setOpen] = useState<'checklists' | 'applications' | 'stars' | null>(null)
  const view = useLoad('rewards-rules', getPointsRules)
  const on = Object.values(view.data?.applications ?? {}).filter((rule) => rule.on).length
  const contests = view.data?.applications.contests
  const total = (view.data?.checklists ?? []).reduce((sum, list) => sum + (list.points ?? 0), 0)
  return (
    <>
      <ul className="reward-alloc" aria-label="Allocation">
        <li>
          <button type="button" className="reward-card reward-alloc__card" onClick={() => setOpen('checklists')}>
            <CardText name="Checklists" icon={MdChecklist} about="Points for an approved checklist day" />
            <span className="reward-alloc__foot">
              {view.error ? 'Could not load'
                : !view.data ? 'Loading…'
                : total ? <strong>{pointsLabel(total)} a day</strong>
                : 'No points set'}
              <ChevronRight aria-hidden="true" size={16} />
            </span>
          </button>
        </li>
        <li>
          <button type="button" className="reward-card reward-alloc__card" onClick={() => setOpen('applications')}>
            <CardText name="Applications" icon={MdFactCheck} about="Points for approvals, sales targets, deep cleans and contests" />
            <span className="reward-alloc__foot">
              {view.error ? 'Could not load'
                : !view.data ? 'Loading…'
                : on ? <strong>{on} of {Object.keys(view.data.applications).length} on</strong>
                : 'All off'}
              <ChevronRight aria-hidden="true" size={16} />
            </span>
          </button>
        </li>
        <li>
          <button type="button" className="reward-card reward-alloc__card" onClick={() => setOpen('stars')}>
            <CardText name="Points to stars" icon={MdAutoAwesome} about="How points turn into stars" />
            <span className="reward-alloc__foot">
              {view.error ? 'Could not load'
                : !view.data ? 'Loading…'
                : view.data.stars.points ? <strong>{pointsLabel(view.data.stars.points)} a star</strong>
                : 'No points set for a star'}
              <ChevronRight aria-hidden="true" size={16} />
            </span>
          </button>
        </li>
        <li>
          <button type="button" className="reward-card reward-alloc__card" onClick={() => setOpen('applications')}>
            <CardText name="Contests" icon={MdEmojiEvents} about="Points for completing a contest’s tasks" />
            <span className="reward-alloc__foot">
              {view.error ? 'Could not load'
                : !view.data ? 'Loading…'
                : contests?.on && contests.points ? <strong>{pointsLabel(contests.points)} a contest</strong>
                : 'No default points'}
              <ChevronRight aria-hidden="true" size={16} />
            </span>
          </button>
        </li>
        {LATER.map((card) => (
          <li key={card.name}>
            <div className="reward-card reward-alloc__card">
              <CardText {...card} />
              <span className="reward-alloc__foot">Not set up yet</span>
            </div>
          </li>
        ))}
      </ul>
      <ChecklistsDrawer open={open === 'checklists'} onOpenChange={(next) => setOpen(next ? 'checklists' : null)} view={view} isAdmin={isAdmin} />
      <ApplicationsDrawer
        open={open === 'applications'}
        onOpenChange={(next) => setOpen(next ? 'applications' : null)}
        applications={view.data?.applications}
        error={view.error}
        isAdmin={isAdmin}
        onSaved={(applications) => { if (view.data) view.set({ ...view.data, applications }) }}
      />
      <StarsDrawer
        open={open === 'stars'}
        onOpenChange={(next) => setOpen(next ? 'stars' : null)}
        isAdmin={isAdmin}
        onSaved={(stars) => { if (view.data) view.set({ ...view.data, stars }) }}
      />
    </>
  )
}

function CardText({ name, icon: Icon, about }: { name: string; icon: Glyph; about: string }) {
  return (
    <>
      <span className="reward-alloc__icon"><Icon aria-hidden="true" size={22} /></span>
      <span className="reward-row__text">
        <span className="reward-alloc__name">{name}</span>
        <span className="reward-alloc__about">{about}</span>
      </span>
    </>
  )
}

/** What each checklist gives. Admin sees them all: Edit turns one into fields in its place, Delete asks first, and the footer adds one. */
function ChecklistsDrawer({ open, onOpenChange, view, isAdmin }: {
  open: boolean
  onOpenChange: (open: boolean) => void
  view: { data?: PointsRules; error?: string; set: (rules: PointsRules) => void }
  isAdmin: boolean
}) {
  // The checklist being edited, by id; 'new' adds one. One at a time.
  const [editing, setEditing] = useState<string | null>(null)
  const [dirty, setDirty] = useState(false)
  const [busy, setBusy] = useState(false)
  const [asking, setAsking] = useState(false)
  // Kept while its question closes, so the wording does not change.
  const [deleting, setDeleting] = useState<PointsRules['checklists'][number] | null>(null)
  const [confirming, setConfirming] = useState(false)
  const checklists = view.data?.checklists ?? []
  const shown = isAdmin ? checklists : checklists.filter((list) => list.points)

  function stop() {
    setEditing(null)
    setDirty(false)
  }
  function close() {
    stop()
    onOpenChange(false)
  }
  const edit = {
    onDirtyChange: setDirty,
    onBusyChange: setBusy,
    onCancel: stop,
    onSaved: (saved: PointsRules['checklists']) => {
      if (view.data) view.set({ ...view.data, checklists: saved })
      stop()
      toast.success('Checklists saved', { description: 'Salons get the change from their next new day.' })
    },
  }

  return (
    <>
      <Drawer side="right" open={open} onOpenChange={(next, details) => {
        if (next) return
        // Stays open while saving, and until the question is answered.
        if (busy || dirty) details.cancel()
        if (!busy) { if (dirty) setAsking(true); else close() }
      }}>
        <DrawerBackdrop className="shell-drawer__backdrop" />
        <DrawerContent className="user-drawer">
          <div className="user-drawer__head user-drawer__head--compact">
            <DrawerTitle className="user-drawer__title">Checklists</DrawerTitle>
            <DrawerClose className="shell-icon-button" aria-label="Close checklists" title="Close" disabled={busy}>
              <X aria-hidden="true" size={20} />
            </DrawerClose>
          </div>
          <div className="user-drawer__body">
            {view.error ? <p className="user-form__error" role="alert">{view.error}</p>
              : !view.data ? <Loader label="Loading points…" />
              : (
                <div className="reward-earn">
                  <p className="reward-earn__intro">
                    When a salon’s day gets its final approval, each checklist gives its points to every staff member and the manager of that salon.
                  </p>
                  {shown.map((list) => (editing === list.id ? (
                    <ChecklistEditCard key={list.id} list={list} {...edit} />
                  ) : (
                    <section key={list.id} className="reward-card" aria-label={list.name}>
                      <div className="reward-list__head">
                        <div className="reward-row__text">
                          <h3>{list.name}</h3>
                          <span className="reward-row__meta">
                            {isAdmin && `${list.items.length} item${list.items.length === 1 ? '' : 's'} · `}{list.points ? <strong>{pointsLabel(list.points)} a day</strong> : 'no points'}
                          </span>
                        </div>
                        {isAdmin && (
                          <div className="reward-list__tools">
                            <button type="button" aria-label={`Edit ${list.name}`} title="Edit" disabled={editing !== null} onClick={() => setEditing(list.id)}>
                              <Pencil aria-hidden="true" size={16} />
                            </button>
                            <button type="button" data-danger="" aria-label={`Delete ${list.name}`} title={checklists.length > 1 ? 'Delete' : 'Keep at least one checklist'} disabled={editing !== null || checklists.length === 1} onClick={() => { setDeleting(list); setConfirming(true) }}>
                              <Trash2 aria-hidden="true" size={16} />
                            </button>
                          </div>
                        )}
                      </div>
                      <ul className="reward-days__list">
                        {(isAdmin ? list.items : list.items.filter((item) => item.points)).map((item) => (
                          <li key={item.id}>
                            <span className="reward-row__text">{item.text}</span>
                            {item.points && <span className="reward-row__points">+{item.points}</span>}
                          </li>
                        ))}
                      </ul>
                    </section>
                  )))}
                  {!isAdmin && !shown.length && <p className="reward-earn__intro">No checklist gives points yet.</p>}
                  {isAdmin && editing === 'new' && <ChecklistEditCard {...edit} />}
                </div>
              )}
          </div>
          {isAdmin && view.data && (
            <div className="user-drawer__foot">
              <Button className="btn drawer-action" data-variant="primary" type="button" disabled={editing !== null} onClick={() => setEditing('new')}>
                <Plus aria-hidden="true" size={16} /> Add checklist
              </Button>
            </div>
          )}
        </DrawerContent>
      </Drawer>
      <Alert
        open={asking}
        onOpenChange={setAsking}
        title="Discard your changes?"
        description="The checklist stays as it was."
        confirmLabel="Discard"
        pendingLabel="Discarding…"
        tone="danger"
        onConfirm={async () => {
          setAsking(false)
          close()
        }}
      />
      <Alert
        open={confirming}
        onOpenChange={setConfirming}
        title={`Delete ${deleting?.name}?`}
        description="Salons stop seeing it from their next new day. Days already started keep it."
        confirmLabel="Delete"
        pendingLabel="Deleting…"
        tone="danger"
        onConfirm={async () => {
          if (!deleting) return
          const checklists = await editChecklists.deleteList(deleting.id)
          if (view.data) view.set({ ...view.data, checklists })
          setConfirming(false)
          toast.success('Checklist deleted', { description: deleting.name })
        }}
      />
    </>
  )
}
