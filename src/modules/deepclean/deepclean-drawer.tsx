import { useRef, useState } from 'react'
import { Button } from '@ui-sdk/react/button'
import { Checkbox, CheckboxIndicator } from '@ui-sdk/react/checkbox'
import { Drawer, DrawerBackdrop, DrawerClose, DrawerContent, DrawerTitle } from '@ui-sdk/react/drawer'
import { Camera, Check, Minus, Plus, RotateCcw, X } from 'lucide-react'
import {
  approveDeepClean,
  deleteDeepClean,
  getDeepClean,
  redoDeepClean,
  removeDeepCleanPair,
  submitDeepClean,
  tickDeepClean,
  uploadDeepCleanPhoto,
  type DeepClean,
  type PhotoPair,
  type PhotoSide,
} from '@/api/deepclean'
import { pointsLabel } from '@/api/points'
import { ApiError, type Role } from '@/api/session'
import { Alert } from '@/defaultcomponents/alert'
import { Loader } from '@/defaultcomponents/loader'
import { formatDay, formatTime, todayInKolkata } from '@/lib/dates'
import { tooBig, UPLOAD_MAX_LABEL } from '@/lib/upload-limit'
import { toast } from '@/lib/toast'
import { useLoad } from '@/lib/use-load'
import { Step } from '@/modules/checklists/day-drawer'
import { DeepCleanPill } from './status'

/** "Wed, 3 Dec, 9:42 am" */
const when = (iso: string | null) => (iso ? `${formatDay(todayInKolkata(new Date(iso)))}, ${formatTime(iso)}` : '')
const MAX_PAIRS = 20
const message = (caught: unknown, fallback: string) => (caught instanceof ApiError ? caught.message : fallback)

type Props = {
  role: Role
  onClose: () => void
  onChanged: (saved: DeepClean) => void
  onDeleted: (id: string) => void
}

/** One deep clean: its checklist, photos and approval. The salon manager fills it in. */
export function DeepCleanDrawer({ id, ...props }: Props & { id: string | null }) {
  // Keep showing the last one while the drawer animates closed.
  const [shown, setShown] = useState(id)
  if (id && id !== shown) setShown(id)
  // Loaded again at each opening, as others change it.
  const [opening, setOpening] = useState(0)
  const [was, setWas] = useState(id)
  if (id !== was) {
    setWas(id)
    if (id) setOpening(opening + 1)
  }
  const loaded = useLoad(shown ? `${shown}:${opening}` : null, () => getDeepClean(shown!))

  return (
    <Drawer side="right" open={id !== null} onOpenChange={(open) => { if (!open) props.onClose() }}>
      <DrawerBackdrop className="shell-drawer__backdrop" />
      <DrawerContent className="user-drawer">
        <div className="user-drawer__head user-drawer__head--compact">
          <DrawerTitle className="user-drawer__title">Deep clean</DrawerTitle>
          <DrawerClose className="shell-icon-button" aria-label="Close deep clean" title="Close">
            <X aria-hidden="true" size={20} />
          </DrawerClose>
        </div>
        {loaded.data ? (
          <Details
            key={`${shown}:${opening}`}
            {...props}
            item={loaded.data}
            onChanged={(saved) => {
              loaded.set(saved)
              props.onChanged(saved)
            }}
          />
        ) : (
          <div className="user-drawer__body">
            {loaded.error ? <p className="user-form__error" role="alert">{loaded.error}</p> : <Loader fill label="Loading the deep clean…" />}
          </div>
        )}
      </DrawerContent>
    </Drawer>
  )
}

function Details({ item, role, onClose, onChanged, onDeleted }: Props & { item: DeepClean }) {
  const [notes, setNotes] = useState(item.notes)
  const [pending, setPending] = useState<Record<string, boolean>>({})
  // `pair:side` of the photos on their way.
  const [uploading, setUploading] = useState<string[]>([])
  // Pairs opened with Add, empty until their first photo is saved.
  const [added, setAdded] = useState<number[]>([])
  const [error, setError] = useState<string | null>(null)
  const [asking, setAsking] = useState<'submit' | 'delete' | null>(null)
  // Saves run one after another, so an older answer never replaces a newer one.
  const queue = useRef(Promise.resolve())
  const waiting = useRef(0)
  const latest = useRef<DeepClean | null>(null)
  const [saving, setSaving] = useState(false)

  const ticked = (id: string, saved: boolean) => pending[id] ?? saved
  const left = item.items.filter((each) => !ticked(each.id, each.checked)).length
  const fills = role === 'manager' && ['due', 'overdue', 'redo'].includes(item.status)
  const ready = left === 0 && !item.photosNeeded
  const saved = new Set(item.photos.map((each) => each.pair))
  const pairs: PhotoPair[] = [...item.photos, ...added.filter((pair) => !saved.has(pair)).map((pair) => ({ pair, before: null, after: null }))]
  if (pairs.length === 0) pairs.push({ pair: 1, before: null, after: null })

  function save(work: () => Promise<DeepClean>, fallback: string) {
    setError(null)
    waiting.current += 1
    setSaving(true)
    queue.current = queue.current.then(async () => {
      try {
        latest.current = await work()
      } catch (caught) {
        setError(message(caught, fallback))
      } finally {
        waiting.current -= 1
        // Shown once nothing else is on its way: what was saved, and no tick that was not.
        if (waiting.current === 0) {
          if (latest.current) onChanged(latest.current)
          latest.current = null
          setPending({})
          setSaving(false)
        }
      }
    })
  }

  function tick(ids: string[], checked: boolean) {
    setPending((current) => ({ ...current, ...Object.fromEntries(ids.map((id) => [id, checked])) }))
    save(() => tickDeepClean(item.id, ids.map((id) => ({ id, checked }))), 'That tick was not saved. Try again.')
  }

  function upload(pair: number, side: PhotoSide, file: File | undefined) {
    if (!file) return
    if (tooBig(file)) return setError(`A photo can be at most ${UPLOAD_MAX_LABEL}.`)
    const place = `${pair}:${side}`
    setUploading((current) => [...current, place])
    // Kept in its place until it is saved.
    setAdded((current) => (current.includes(pair) ? current : [...current, pair]))
    save(async () => {
      try {
        return await uploadDeepCleanPhoto(item.id, pair, side, file)
      } finally {
        setUploading((current) => current.filter((each) => each !== place))
      }
    }, 'Could not upload the photo. Try again.')
  }

  function removePair({ pair, before, after }: PhotoPair) {
    setAdded((current) => current.filter((each) => each !== pair))
    if (before || after) save(() => removeDeepCleanPair(item.id, pair), 'Could not remove the photos. Try again.')
  }

  return (
    <>
      <div className="user-drawer__body">
        {error && <p className="user-form__error" role="alert">{error}</p>}
        {item.status === 'redo' && (
          <div className="rejection deep-clean__redo" role="note">
            <strong>{item.redoBy} asked for a redo</strong>
            <p className="rejection__note">{item.redoNote}</p>
            <p className="rejection__final">{item.photosRequired ? 'Add a new after photo, then submit again.' : 'Fix it, then submit again.'}</p>
          </div>
        )}
        <section className="drawer-card" aria-labelledby="deep-clean-summary">
          <h3 id="deep-clean-summary" className="drawer-card__title">{item.salonName} · {formatDay(item.date)}</h3>
          <dl className="drawer-card__rows">
            <div className="drawer-row"><dt>Status</dt><dd><DeepCleanPill status={item.status} /></dd></div>
            <div className="drawer-row">
              <dt>Points</dt>
              <dd>{item.points ? `${pointsLabel(item.points)} for each person` : 'None'}</dd>
            </div>
            <div className="drawer-row"><dt>Created by</dt><dd>{item.createdBy}</dd></div>
            <div className="drawer-row">
              <dt>Submitted</dt>
              <dd>{item.completedAt ? `${when(item.completedAt)}${item.late ? ' (late)' : ''}` : '—'}</dd>
            </div>
          </dl>
        </section>

        <section className="drawer-card" aria-labelledby="deep-clean-items">
          <h3 id="deep-clean-items" className="drawer-card__title day-lists__title">
            <span>{fills ? (saving ? 'Saving…' : 'Tick what is done') : 'Checklist'}</span>
            <span className="data-table__num">{item.items.length - left}/{item.items.length}</span>
          </h3>
          {fills && (
            <label className="day-item day-item--all">
              <Tick checked={left === 0} onChange={(checked) => tick(item.items.filter((each) => ticked(each.id, each.checked) !== checked).map((each) => each.id), checked)} />
              <span>Tick all</span>
            </label>
          )}
          <ul className="day-items">
            {item.items.map((each) => {
              const on = ticked(each.id, each.checked)
              return (
                <li key={each.id}>
                  <label className="day-item" data-checked={on || undefined}>
                    <Tick checked={on} onChange={fills ? (checked) => tick([each.id], checked) : undefined} />
                    <span>{each.text}</span>
                  </label>
                </li>
              )
            })}
          </ul>
        </section>

        {(fills || item.photosRequired || item.photos.length > 0) && (
        <section className="drawer-card" aria-labelledby="deep-clean-photos">
          <h3 id="deep-clean-photos" className="drawer-card__title">Photos{item.photosRequired ? '' : ' (optional)'}</h3>
          {fills && <p className="deep-clean__photo-hint">JPEG, PNG or WebP, up to {UPLOAD_MAX_LABEL} each</p>}
          {pairs.map((pair, index) => (
            <div key={pair.pair} className="deep-clean__pair" role="group" aria-label={`Photos ${index + 1}`}>
              {(['before', 'after'] as const).map((side) => {
                const busy = uploading.includes(`${pair.pair}:${side}`)
                return (
                  <PhotoSlot
                    key={side}
                    side={side}
                    number={pairs.length > 1 ? index + 1 : null}
                    photo={pair[side]}
                    uploading={busy}
                    onFile={fills && !busy ? (file) => upload(pair.pair, side, file) : undefined}
                  />
                )
              })}
              {fills && pairs.length > 1 && (
                <button
                  type="button"
                  className="list-editor__add deep-clean__pair-remove"
                  aria-label={`Remove photos ${index + 1}`}
                  disabled={uploading.some((each) => each.startsWith(`${pair.pair}:`))}
                  onClick={() => removePair(pair)}
                >
                  <Minus aria-hidden="true" size={16} /> Remove
                </button>
              )}
            </div>
          ))}
          {fills && pairs.length < MAX_PAIRS && (
            <button
              type="button"
              className="list-editor__add deep-clean__pair-add"
              onClick={() => setAdded([...pairs.map((pair) => pair.pair), Math.max(...pairs.map((pair) => pair.pair)) + 1])}
            >
              <Plus aria-hidden="true" size={16} /> Add before and after
            </button>
          )}
        </section>
        )}

        {fills ? (
          <label className="event-form__textarea">
            <span>Note (optional)</span>
            <textarea rows={3} maxLength={1000} placeholder="Anything that needs repair or replacement" value={notes} onChange={(event) => setNotes(event.target.value)} />
          </label>
        ) : item.notes && (
          <section className="drawer-card" aria-labelledby="deep-clean-note">
            <h3 id="deep-clean-note" className="drawer-card__title">Note</h3>
            <p className="deep-clean__note">{item.notes}</p>
          </section>
        )}

        {item.completedAt && <Approval item={item} role={role} onChanged={onChanged} />}
        {role === 'manager' && item.status === 'upcoming' && <p className="event-form__hint">You can fill it in from {formatDay(item.date)}.</p>}
        {fills && !ready && (
          <p className="event-form__hint" role="status">
            {[left ? `${left} ${left === 1 ? 'item' : 'items'} left to tick.` : null, item.photosNeeded].filter(Boolean).join(' ')}
          </p>
        )}
      </div>

      {(fills || item.canDelete) && (
        <div className="user-drawer__foot">
          {item.canDelete && (
            <Button className="btn drawer-action" data-variant="danger" type="button" onClick={() => setAsking('delete')}>Delete</Button>
          )}
          {fills && (
            <Button className="btn drawer-action" data-variant="primary" type="button" disabled={!ready || saving} onClick={() => setAsking('submit')}>
              Submit
            </Button>
          )}
        </div>
      )}
      <Alert
        open={asking === 'submit'}
        onOpenChange={(open) => { if (!open) setAsking(null) }}
        title="Submit this deep clean?"
        description="It goes for approval, and you cannot change it after that."
        confirmLabel="Submit"
        pendingLabel="Submitting…"
        tone="primary"
        onConfirm={async () => {
          const saved = await submitDeepClean(item.id, notes.trim())
          setAsking(null)
          onChanged(saved)
          toast.success('Deep clean submitted', { description: saved.waitingFor === 'cluster' ? 'It waits for the cluster manager.' : 'It waits for admin.' })
        }}
      />
      <Alert
        open={asking === 'delete'}
        onOpenChange={(open) => { if (!open) setAsking(null) }}
        title={`Delete the deep clean for ${item.salonName}?`}
        description={`${formatDay(item.date)}. Anything already ticked or photographed is lost.`}
        confirmLabel="Delete"
        pendingLabel="Deleting…"
        tone="danger"
        onConfirm={async () => {
          await deleteDeepClean(item.id)
          setAsking(null)
          onClose()
          onDeleted(item.id)
          toast.success('Deep clean deleted')
        }}
      />
    </>
  )
}

function Tick({ checked, onChange }: { checked: boolean; onChange?: (checked: boolean) => void }) {
  return (
    <Checkbox className="day-item__box" checked={checked} readOnly={!onChange} disabled={!onChange} onCheckedChange={(next) => onChange?.(next === true)}>
      <CheckboxIndicator className="day-item__tick"><Check aria-hidden="true" size={16} strokeWidth={3} /></CheckboxIndicator>
    </Checkbox>
  )
}

/** The photo, opening full size; the salon manager takes or replaces it. */
function PhotoSlot({ side, number, photo, uploading, onFile }: {
  side: PhotoSide
  /** Which pair, when there are several. */
  number: number | null
  photo: { url: string; name: string } | null
  uploading: boolean
  onFile?: (file: File | undefined) => void
}) {
  const name = `${side === 'before' ? 'Before' : 'After'}${number ? ` ${number}` : ''}`
  return (
    <figure className="deep-clean__photo">
      <figcaption>{name}</figcaption>
      {photo && (
        <a href={photo.url} target="_blank" rel="noreferrer" title={photo.name}>
          <img src={photo.url} alt={name} />
        </a>
      )}
      {!photo && !onFile && <span className="deep-clean__photo-empty">{uploading ? 'Uploading…' : 'No photo yet'}</span>}
      {(onFile || (uploading && photo)) && (
        <label className="deep-clean__photo-add" data-replace={photo ? true : undefined}>
          <Camera aria-hidden="true" size={photo ? 16 : 22} />
          <span>{uploading ? 'Uploading…' : photo ? 'Replace' : 'Add photo'}</span>
          <input
            type="file"
            accept="image/jpeg,image/png,image/webp"
            aria-label={`${name} photo`}
            disabled={!onFile}
            onChange={(event) => {
              onFile?.(event.target.files?.[0])
              event.target.value = ''
            }}
          />
        </label>
      )}
    </figure>
  )
}

/** The cluster manager, then admin; whoever's turn it is approves or asks for a redo. */
function Approval({ item, role, onChanged }: { item: DeepClean; role: Role; onChanged: (saved: DeepClean) => void }) {
  const [confirming, setConfirming] = useState(false)
  const [note, setNote] = useState<string | null>(null)
  const [pending, setPending] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function redo() {
    if (!note?.trim()) return
    setPending(true)
    setError(null)
    try {
      onChanged(await redoDeepClean(item.id, note.trim()))
      toast.success('Sent back for a redo', { description: item.salonName })
    } catch (caught) {
      setError(message(caught, 'Could not send it back. Try again.'))
      setPending(false)
    }
  }

  const actions = item.waitingFor !== role ? null : note === null ? (
    <div className="approval-step__actions">
      <Button className="btn drawer-action" data-variant="primary" type="button" onClick={() => setConfirming(true)}>
        <Check aria-hidden="true" size={16} />
        Approve
      </Button>
      <Button className="btn drawer-action" data-variant="danger" type="button" onClick={() => setNote('')}>
        <RotateCcw aria-hidden="true" size={16} />
        Ask for a redo
      </Button>
    </div>
  ) : (
    <div className="reject-form">
      {error && <p className="user-form__error" role="alert">{error}</p>}
      <label className="event-form__textarea">
        <span>What needs to be redone?</span>
        <textarea rows={3} maxLength={1000} autoFocus placeholder="For example: AC vents are still dusty" value={note} disabled={pending} onChange={(event) => setNote(event.target.value)} />
      </label>
      <div className="approval-step__actions">
        <Button className="btn drawer-action" data-variant="neutral" type="button" disabled={pending} onClick={() => setNote(null)}>Cancel</Button>
        <Button className="btn drawer-action" data-variant="danger" type="button" disabled={pending || !note.trim()} onClick={() => void redo()}>
          {pending ? 'Sending…' : 'Send back'}
        </Button>
      </div>
    </div>
  )

  return (
    <section className="drawer-card deep-clean__approval" aria-labelledby="deep-clean-approval">
      <h3 id="deep-clean-approval" className="drawer-card__title">Approval</h3>
      <ol className="approval-steps">
        <Step state="done" title="Submitted by the salon manager">
          <p className="approval-step__text">{item.completedBy}, {when(item.completedAt)}</p>
        </Step>
        <Step state={!item.needsCluster ? 'skipped' : item.clusterApprovedAt ? 'done' : 'current'} title="Cluster manager">
          <p className="approval-step__text">
            {!item.needsCluster ? 'Not needed: admin approves alone.'
              : item.clusterApprovedAt ? `Approved by ${item.clusterApprovedBy}, ${when(item.clusterApprovedAt)}`
              : 'Waiting for the cluster manager.'}
          </p>
          {item.waitingFor === 'cluster' && actions}
        </Step>
        <Step state={!item.needsAdmin ? 'skipped' : item.adminApprovedAt ? 'done' : item.waitingFor === 'admin' ? 'current' : 'waiting'} title="Admin">
          <p className="approval-step__text">
            {!item.needsAdmin ? 'Admin approval not required.'
              : item.adminApprovedAt ? `Approved by ${item.adminApprovedBy}, ${when(item.adminApprovedAt)}`
              : item.waitingFor === 'admin' ? 'Waiting for admin.'
              : 'After the cluster manager approves.'}
          </p>
          {item.waitingFor === 'admin' && actions}
        </Step>
      </ol>
      <Alert
        open={confirming}
        onOpenChange={setConfirming}
        title={`Approve the deep clean for ${item.salonName}?`}
        description={`${formatDay(item.date)}. This cannot be undone.`}
        confirmLabel="Approve"
        pendingLabel="Approving…"
        tone="primary"
        onConfirm={async () => {
          const saved = await approveDeepClean(item.id)
          setConfirming(false)
          onChanged(saved)
          toast.success('Deep clean approved', {
            description: saved.status !== 'approved' ? 'It now waits for admin.' : `${saved.points ? `The salon's team earned ${pointsLabel(saved.points)} each. ` : ''}Find it under Completed.`,
          })
        }}
      />
    </section>
  )
}
