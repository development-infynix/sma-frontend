import { useEffect, useRef, useState, type FormEvent } from 'react'
import { Button } from '@ui-sdk/react/button'
import { Field, FieldLabel } from '@ui-sdk/react/field'
import { Input } from '@ui-sdk/react/input'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@ui-sdk/react/select'
import { Camera, X } from 'lucide-react'
import { submitWork, type Contest } from '@/api/contests'
import { ApiError } from '@/api/session'
import { formatDay, todayInKolkata } from '@/lib/dates'
import { toast } from '@/lib/toast'

const MAX_PHOTOS = 3
const MAX_BYTES = 10 * 1024 * 1024
type Shot = { file: File; url: string }

/** Work done for a contest, with its proof: one's own, or someone else's where admin allows it. */
export function SubmitForm({ contest, userId, onBusyChange, onCancel, onSaved }: {
  contest: Contest
  userId: string
  onBusyChange: (busy: boolean) => void
  onCancel: () => void
  onSaved: (saved: Contest) => void
}) {
  const { people, days, photoRequired, billRequired } = contest.submit
  const self = people.some((person) => person.userId === userId)
  const [person, setPerson] = useState(self ? userId : people.length === 1 ? people[0]!.userId : '')
  const [date, setDate] = useState(days[0] ?? '')
  const [qty, setQty] = useState('1')
  const [note, setNote] = useState('')
  const [shots, setShots] = useState<Shot[]>([])
  const [pending, setPending] = useState(false)
  const [error, setError] = useState<string | null>(null)
  // The previews are freed when the form closes.
  const urls = useRef<string[]>([])
  useEffect(() => () => urls.current.forEach((url) => URL.revokeObjectURL(url)), [])

  const today = todayInKolkata()
  const personOptions = people.map((each) => ({
    value: each.userId,
    label: each.userId === userId ? 'Myself' : contest.salonIds.length === 1 || self ? each.name : `${each.name}, ${each.salonName}`,
  }))
  const dayOptions = days.map((day) => ({ value: day, label: day === today ? `Today, ${formatDay(day)}` : formatDay(day) }))
  const count = /^\d{1,2}$/.test(qty.trim()) && Number(qty) >= 1 && Number(qty) <= 50 ? Number(qty) : null
  const ready = person !== '' && date !== '' && count !== null && (!photoRequired || shots.length > 0) && (!billRequired || note.trim() !== '')

  function add(files: FileList | null) {
    const chosen = [...(files ?? [])]
    const fits = chosen.filter((file) => file.size <= MAX_BYTES)
    setError(fits.length < chosen.length ? 'A photo can be at most 10 MB.' : null)
    const made = fits.slice(0, MAX_PHOTOS - shots.length).map((file) => ({ file, url: URL.createObjectURL(file) }))
    urls.current.push(...made.map((shot) => shot.url))
    setShots([...shots, ...made])
  }

  async function submit(event: FormEvent) {
    event.preventDefault()
    if (!ready || pending) return
    setPending(true)
    onBusyChange(true)
    setError(null)
    try {
      const saved = await submitWork(contest.id, { userId: person, date, qty: count, note: note.trim(), photos: shots.map((shot) => shot.file) })
      toast.success('Work submitted', { description: 'It counts for points once it is verified.' })
      onBusyChange(false)
      onSaved(saved)
    } catch (caught) {
      setError(caught instanceof ApiError ? caught.message : 'Could not submit it. Try again.')
      setPending(false)
      onBusyChange(false)
    }
  }

  return (
    <form className="user-form deep-clean-form" onSubmit={(event) => void submit(event)} noValidate>
      <div className="user-form__body">
        {error && <p className="user-form__error" role="alert">{error}</p>}
        <p className="event-form__hint">{contest.title} · {contest.item}</p>
        {(!self || people.length > 1) && (
          <Field name="person">
            <FieldLabel>Whose work</FieldLabel>
            <Choice label="Whose work" placeholder="Choose a person" options={personOptions} value={person} disabled={pending} onChange={setPerson} />
          </Field>
        )}
        <Field name="date">
          <FieldLabel>Day</FieldLabel>
          <Choice label="Day" placeholder="Choose a day" options={dayOptions} value={date} disabled={pending} onChange={setDate} />
        </Field>
        <Field name="qty">
          <FieldLabel>Quantity</FieldLabel>
          <Input inputMode="numeric" maxLength={2} aria-invalid={count === null || undefined} value={qty} disabled={pending} onValueChange={(value) => setQty(String(value))} />
        </Field>
        {count === null && <p className="user-form__error" role="alert">The quantity is a whole number from 1 to 50.</p>}
        <Field name="note">
          <FieldLabel>Bill number or note{billRequired ? '' : ' (optional)'}</FieldLabel>
          <Input maxLength={200} placeholder="For example: B-104" value={note} disabled={pending} onValueChange={(value) => setNote(String(value))} />
        </Field>
        <section className="deep-clean-form__part" aria-labelledby="contest-photos">
          <h3 id="contest-photos">Photos{photoRequired ? '' : ' (optional)'}</h3>
          <p className="event-form__hint">The bill or the finished work, up to {MAX_PHOTOS}.</p>
          <div className="contest-photos">
            {shots.map((shot, index) => (
              <span key={shot.url} className="contest-photos__one">
                <img src={shot.url} alt={`Photo ${index + 1}`} />
                <button type="button" aria-label={`Remove photo ${index + 1}`} title="Remove" disabled={pending} onClick={() => setShots(shots.filter((each) => each !== shot))}>
                  <X aria-hidden="true" size={14} />
                </button>
              </span>
            ))}
            {shots.length < MAX_PHOTOS && (
              <label className="deep-clean__photo-add contest-photos__add">
                <Camera aria-hidden="true" size={22} />
                <span>Add photo</span>
                <input
                  type="file"
                  multiple
                  accept="image/jpeg,image/png,image/webp"
                  aria-label="Add photo"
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
      </div>
      <div className="user-drawer__foot">
        <Button className="btn drawer-action" data-variant="neutral" type="button" disabled={pending} onClick={onCancel}>Back</Button>
        <Button className="btn drawer-action" data-variant="primary" type="submit" disabled={pending || !ready}>
          {pending ? 'Submitting…' : 'Submit'}
        </Button>
      </div>
    </form>
  )
}

function Choice({ label, placeholder, options, value, disabled, onChange }: {
  label: string
  placeholder: string
  options: Array<{ value: string; label: string }>
  value: string
  disabled: boolean
  onChange: (value: string) => void
}) {
  return (
    <Select items={options} value={value || null} onValueChange={(next) => { if (next) onChange(next) }}>
      <SelectTrigger className="input sales-select" aria-label={label} disabled={disabled}>
        <SelectValue placeholder={placeholder} />
      </SelectTrigger>
      <SelectContent className="clients-filter__menu">
        {options.map((option) => <SelectItem key={option.value} value={option.value}>{option.label}</SelectItem>)}
      </SelectContent>
    </Select>
  )
}
