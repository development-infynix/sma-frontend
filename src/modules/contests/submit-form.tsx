import { useEffect, useRef, useState, type FormEvent } from 'react'
import { Button } from '@ui-sdk/react/button'
import { Field, FieldLabel } from '@ui-sdk/react/field'
import { Input } from '@ui-sdk/react/input'
import { FileText, Upload, X } from 'lucide-react'
import { submitTask, type Contest, type ContestTask } from '@/api/contests'
import { ApiError } from '@/api/session'
import { toast } from '@/lib/toast'
import { UPLOAD_MAX_BYTES, UPLOAD_MAX_LABEL } from '@/lib/upload-limit'

const MAX_FILES = 3
const ACCEPT = '.jpg,.jpeg,.png,.webp,.pdf,.xls,.xlsx,.csv,.doc,.docx'
/** `url`: a preview, for an image. */
type Proof = { key: number; file: File; url: string | null }

/** One task done, with its proof. */
export function SubmitForm({ contest, task, onBusyChange, onCancel, onSaved }: {
  contest: Contest
  task: ContestTask
  onBusyChange: (busy: boolean) => void
  onCancel: () => void
  onSaved: (saved: Contest) => void
}) {
  const { proofRequired } = contest.submit
  const [note, setNote] = useState('')
  const [proofs, setProofs] = useState<Proof[]>([])
  const [pending, setPending] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const added = useRef(0)
  // The previews are freed when the form closes.
  const urls = useRef<string[]>([])
  useEffect(() => () => urls.current.forEach((url) => URL.revokeObjectURL(url)), [])
  const ready = !proofRequired || proofs.length > 0

  function add(files: FileList | null) {
    const chosen = [...(files ?? [])]
    // They are sent together, so the limit is for all of them at once.
    let total = proofs.reduce((sum, proof) => sum + proof.file.size, 0)
    const fits = chosen.filter((file) => {
      if (total + file.size > UPLOAD_MAX_BYTES) return false
      total += file.size
      return true
    })
    const room = MAX_FILES - proofs.length
    setError(fits.length < chosen.length ? `The files can be at most ${UPLOAD_MAX_LABEL} in all.` : fits.length > room ? `Add at most ${MAX_FILES} files.` : null)
    const more = fits.slice(0, room).map((file) => {
      const url = file.type.startsWith('image/') ? URL.createObjectURL(file) : null
      if (url) urls.current.push(url)
      return { key: ++added.current, file, url }
    })
    setProofs([...proofs, ...more])
  }

  async function submit(event: FormEvent) {
    event.preventDefault()
    if (!ready || pending) return
    setPending(true)
    onBusyChange(true)
    setError(null)
    try {
      const saved = await submitTask(contest.id, task.id, { note: note.trim(), files: proofs.map((proof) => proof.file) })
      toast.success('Task updated', { description: 'Submit the contest once every task is done.' })
      onBusyChange(false)
      onSaved(saved)
    } catch (caught) {
      setError(caught instanceof ApiError ? caught.message : 'Could not update it. Try again.')
      setPending(false)
      onBusyChange(false)
    }
  }

  return (
    <form className="user-form deep-clean-form" onSubmit={(event) => void submit(event)} noValidate>
      <div className="user-form__body">
        {error && <p className="user-form__error" role="alert">{error}</p>}
        <div className="contest-what">
          {task.image && <img src={task.image.url} alt="" />}
          <span>
            <strong>{task.title}</strong>
            <span className="role-card__meta">Count {task.targetQty} · {contest.title}</span>
          </span>
        </div>
        <section className="deep-clean-form__part" aria-labelledby="contest-proof">
          <h3 id="contest-proof">Proof{proofRequired ? '' : ' (optional)'}</h3>
          <p className="event-form__hint">Show that you completed all {task.targetQty}: images, PDF, Excel or Word, up to {MAX_FILES} files, {UPLOAD_MAX_LABEL} in all.</p>
          <div className="contest-photos">
            {proofs.map(({ key, file, url }) => (
              <span key={key} className="contest-photos__one">
                {url ? <img src={url} alt={file.name} /> : <FileTile name={file.name} />}
                <button type="button" aria-label={`Remove ${file.name}`} title="Remove" disabled={pending} onClick={() => setProofs(proofs.filter((proof) => proof.key !== key))}>
                  <X aria-hidden="true" size={14} />
                </button>
              </span>
            ))}
            {proofs.length < MAX_FILES && (
              <label className="deep-clean__photo-add contest-photos__add">
                <Upload aria-hidden="true" size={22} />
                <span>Add file</span>
                <input
                  type="file"
                  multiple
                  accept={ACCEPT}
                  aria-label="Add file"
                  disabled={pending}
                  onChange={(event) => {
                    add(event.target.files)
                    event.target.value = ''
                  }}
                />
              </label>
            )}
          </div>
        </section>
        <Field name="note">
          <FieldLabel>Note (optional)</FieldLabel>
          <Input maxLength={200} placeholder="For example: bills B-104 to B-170" value={note} disabled={pending} onValueChange={(value) => setNote(String(value))} />
        </Field>
      </div>
      <div className="user-drawer__foot">
        <Button className="btn drawer-action" data-variant="neutral" type="button" disabled={pending} onClick={onCancel}>Back</Button>
        <Button className="btn drawer-action" data-variant="primary" type="submit" disabled={pending || !ready}>
          {pending ? 'Updating…' : 'Update'}
        </Button>
      </div>
    </form>
  )
}

/** Proof that is not a picture: its name, the size of a photo. */
export function FileTile({ name }: { name: string }) {
  return (
    <span className="contest-file">
      <FileText aria-hidden="true" size={22} />
      <span title={name}>{name}</span>
    </span>
  )
}
