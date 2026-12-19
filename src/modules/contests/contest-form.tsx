import { useEffect, useRef, useState, type FormEvent } from 'react'
import { Button } from '@ui-sdk/react/button'
import { Drawer, DrawerBackdrop, DrawerClose, DrawerContent, DrawerTitle } from '@ui-sdk/react/drawer'
import { Field, FieldLabel } from '@ui-sdk/react/field'
import { Input } from '@ui-sdk/react/input'
import { Radio, RadioGroup, RadioIndicator } from '@ui-sdk/react/radio'
import { Camera, X } from 'lucide-react'
import { removeContestImage, saveContest, saveContestImage, type Contest, type ContestKind } from '@/api/contests'
import { getPointsRules, pointsLabel, type PointsApplications } from '@/api/points'
import { ApiError, type SalonSummary } from '@/api/session'
import { Loader } from '@/defaultcomponents/loader'
import { addDays, todayInKolkata } from '@/lib/dates'
import { toast } from '@/lib/toast'
import { useLoad } from '@/lib/use-load'

type Props = { isAdmin: boolean; salons: SalonSummary[]; onClose: () => void; onSaved: (saved: Contest) => void }

/** Whoever hosts: a new contest (`editing` true), or an edited one. */
export function ContestFormDrawer({ editing, ...props }: Props & { editing: Contest | true | null }) {
  const [busy, setBusy] = useState(false)
  // Keep showing the last one while the drawer animates closed.
  const [shown, setShown] = useState(editing)
  if (editing && editing !== shown) setShown(editing)
  const contest = shown === true || shown === null ? undefined : shown
  // Read each time it opens: the points may have just been changed in Rewards.
  const rules = useLoad(editing ? (contest?.id ?? 'new') : null, getPointsRules)
  const title = contest ? 'Edit contest' : 'New contest'
  return (
    <Drawer side="right" open={editing !== null} onOpenChange={(next, details) => {
      if (next) return
      if (busy) details.cancel()
      else props.onClose()
    }}>
      <DrawerBackdrop className="shell-drawer__backdrop" />
      <DrawerContent className="user-drawer">
        <div className="user-drawer__head user-drawer__head--compact">
          <DrawerTitle className="user-drawer__title">{title}</DrawerTitle>
          <DrawerClose className="shell-icon-button" aria-label={`Close ${title.toLowerCase()}`} title="Close" disabled={busy}>
            <X aria-hidden="true" size={20} />
          </DrawerClose>
        </div>
        {rules.data ? (
          <ContestForm {...props} contest={contest} rule={rules.data.applications.contests} onBusyChange={setBusy} />
        ) : (
          <div className="user-drawer__body">
            {rules.error ? <p className="user-form__error" role="alert">{rules.error}</p> : <Loader label="Loading…" />}
          </div>
        )}
      </DrawerContent>
    </Drawer>
  )
}

const KINDS = [
  { value: 'service', label: 'Service', hint: 'Staff take part.' },
  { value: 'product', label: 'Product', hint: 'Salon managers and staff take part.' },
] as const
const MAX_BYTES = 10 * 1024 * 1024
const whole = (text: string, min: number, max: number) =>
  /^\d{1,5}$/.test(text.trim()) && Number(text) >= min && Number(text) <= max ? Number(text) : null

function ContestForm({ contest, isAdmin, salons, rule, onClose, onSaved, onBusyChange }: Props & {
  contest?: Contest
  rule: PointsApplications['contests']
  onBusyChange: (busy: boolean) => void
}) {
  const today = todayInKolkata()
  const [title, setTitle] = useState(contest?.title ?? '')
  const [kind, setKind] = useState<ContestKind>(contest?.kind ?? 'service')
  const [item, setItem] = useState(contest?.item ?? '')
  const [target, setTarget] = useState(contest ? String(contest.targetQty) : '')
  const [start, setStart] = useState(contest?.startDate ?? today)
  const [end, setEnd] = useState(contest?.endDate ?? addDays(today, 30))
  const [joinBy, setJoinBy] = useState(contest?.joinBy ?? '')
  const [description, setDescription] = useState(contest?.description ?? '')
  // Admin only: every salon, ones added later too.
  const [everywhere, setEverywhere] = useState(isAdmin && (!contest || contest.salonIds.length === 0))
  const [chosen, setChosen] = useState<string[]>(() =>
    contest ? salons.filter((salon) => contest.salonIds.includes(salon.id)).map((salon) => salon.id) : salons.length === 1 ? [salons[0]!.id] : [],
  )
  const own = contest?.ownPoints ?? null
  const usable = rule.on && rule.points
  const [use, setUse] = useState<'default' | 'custom'>(own !== null || (!contest && !usable) ? 'custom' : 'default')
  const [points, setPoints] = useState(own === null ? '' : String(own))
  const [pending, setPending] = useState(false)
  const [error, setError] = useState<string | null>(null)
  // The saved image, or a newly chosen one with its file.
  const [image, setImage] = useState<{ url: string; file?: File } | null>(contest?.image ?? null)
  const [imageError, setImageError] = useState<string | null>(null)
  // The previews are freed when the form closes.
  const urls = useRef<string[]>([])
  useEffect(() => () => urls.current.forEach((url) => URL.revokeObjectURL(url)), [])

  function choose(file: File | undefined) {
    if (!file) return
    const fits = file.size <= MAX_BYTES
    setImageError(fits ? null : 'The image can be at most 10 MB.')
    if (!fits) return
    const url = URL.createObjectURL(file)
    urls.current.push(url)
    setImage({ url, file })
  }

  const targetQty = whole(target, 1, 9999)
  const custom = whole(points, 0, 10_000)
  const datesWrong = end < start || (!contest && end < today)
  const joinWrong = joinBy !== '' && (joinBy > end || (!contest && joinBy < today))
  const ready =
    title.trim() !== '' && item.trim() !== '' && targetQty !== null && start !== '' && end !== '' && !datesWrong && joinBy !== '' && !joinWrong &&
    (everywhere || chosen.length > 0) && (use === 'default' || custom !== null)
  // Kept once someone joined; the server says so too.
  const fixed = contest !== undefined && (contest.joined > 0 || contest.entries.length > 0)

  async function submit(event: FormEvent) {
    event.preventDefault()
    if (!ready || pending) return
    setPending(true)
    onBusyChange(true)
    setError(null)
    try {
      let saved = await saveContest({
        title: title.trim(), kind, item: item.trim(), targetQty, startDate: start, endDate: end, joinBy,
        points: use === 'custom' ? custom : null, description: description.trim(), salonIds: everywhere ? [] : chosen,
      }, contest?.id)
      try {
        if (kind === 'product' && image?.file) saved = await saveContestImage(saved.id, image.file)
        else if (kind === 'product' && contest?.image && !image) saved = await removeContestImage(saved.id)
      } catch (caught) {
        // The contest itself is saved: trying again here would make another one.
        toast.error('The product image was not saved', { description: `${caught instanceof ApiError ? caught.message : 'Something went wrong.'} Edit the contest to try again.` })
      }
      toast.success(contest ? 'Contest saved' : 'Contest created', { description: saved.title })
      onBusyChange(false)
      onSaved(saved)
    } catch (caught) {
      setError(caught instanceof ApiError ? caught.message : 'Could not save it. Try again.')
      setPending(false)
      onBusyChange(false)
    }
  }

  return (
    <form className="user-form deep-clean-form" onSubmit={(event) => void submit(event)} noValidate>
      <div className="user-form__body">
        {error && <p className="user-form__error" role="alert">{error}</p>}
        <Field name="title">
          <FieldLabel>Name</FieldLabel>
          <Input maxLength={100} placeholder="For example: Keratin month" value={title} disabled={pending} onValueChange={(value) => setTitle(String(value))} />
        </Field>
        <Choices id="contest-kind" title="What is sold" options={KINDS} value={kind} disabled={pending || fixed} onChange={setKind} />
        {fixed && <p className="event-form__hint">People have joined, so this stays as it is.</p>}
        <Field name="item">
          <FieldLabel>{kind === 'product' ? 'Product' : 'Service'}</FieldLabel>
          <Input maxLength={100} placeholder={kind === 'product' ? 'For example: Argan shampoo' : 'For example: Keratin treatment'} value={item} disabled={pending} onValueChange={(value) => setItem(String(value))} />
        </Field>
        {kind === 'product' && (
          <section className="deep-clean-form__part" aria-labelledby="contest-image">
            <h3 id="contest-image">Product image (optional)</h3>
            <p className="event-form__hint">Shows everyone exactly which product it is.</p>
            {imageError && <p className="user-form__error" role="alert">{imageError}</p>}
            <div className="contest-photos">
              {image ? (
                <span className="contest-photos__one">
                  <img src={image.url} alt="The product" />
                  <button type="button" aria-label="Remove product image" title="Remove" disabled={pending} onClick={() => setImage(null)}>
                    <X aria-hidden="true" size={14} />
                  </button>
                </span>
              ) : (
                <label className="deep-clean__photo-add contest-photos__add">
                  <Camera aria-hidden="true" size={22} />
                  <span>Add image</span>
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    aria-label="Add product image"
                    disabled={pending}
                    onChange={(event) => {
                      choose(event.target.files?.[0])
                      event.target.value = ''
                    }}
                  />
                </label>
              )}
            </div>
          </section>
        )}
        <Field name="target">
          <FieldLabel>Target for each person</FieldLabel>
          <Input inputMode="numeric" maxLength={4} placeholder="For example: 10" aria-invalid={(target.trim() !== '' && targetQty === null) || undefined} value={target} disabled={pending} onValueChange={(value) => setTarget(String(value))} />
        </Field>
        {target.trim() !== '' && targetQty === null && <p className="user-form__error" role="alert">The target is a whole number from 1 to 9999.</p>}
        <div className="sales-form__pair">
          <Field name="start">
            <FieldLabel>Starts</FieldLabel>
            <Input type="date" value={start} disabled={pending} onValueChange={(value) => setStart(String(value))} />
          </Field>
          <Field name="end">
            <FieldLabel>Ends</FieldLabel>
            <Input type="date" min={start} value={end} disabled={pending} onValueChange={(value) => setEnd(String(value))} />
          </Field>
        </div>
        {start && end && datesWrong && (
          <p className="user-form__error" role="alert">{end < start ? 'It must end on or after the day it starts.' : 'A new contest cannot already be over.'}</p>
        )}
        <Field name="joinBy">
          <FieldLabel>Last day to participate</FieldLabel>
          <Input type="date" min={contest ? undefined : today} max={end || undefined} aria-invalid={joinWrong || undefined} value={joinBy} disabled={pending} onValueChange={(value) => setJoinBy(String(value))} />
        </Field>
        {joinWrong ? (
          <p className="user-form__error" role="alert">{joinBy > end ? 'It must be on or before the day the contest ends.' : 'It cannot be in the past.'}</p>
        ) : (
          <p className="event-form__hint">Nobody can join after this day.</p>
        )}
        <fieldset className="deep-clean-form__salons" disabled={pending}>
          <legend>Salons</legend>
          {isAdmin ? (
            <label className="event-form__check salon-list__all">
              <input type="checkbox" checked={everywhere} onChange={(event) => setEverywhere(event.target.checked)} />
              All salons, new ones too
            </label>
          ) : salons.length > 1 && (
            <label className="event-form__check salon-list__all">
              <input type="checkbox" checked={chosen.length === salons.length} onChange={(event) => setChosen(event.target.checked ? salons.map((salon) => salon.id) : [])} />
              All my salons
            </label>
          )}
          {!everywhere && salons.map((salon) => (
            <label className="event-form__check" key={salon.id}>
              <input
                type="checkbox"
                checked={chosen.includes(salon.id)}
                onChange={(event) => setChosen(event.target.checked ? [...chosen, salon.id] : chosen.filter((id) => id !== salon.id))}
              />
              {salon.name}
            </label>
          ))}
        </fieldset>
        <Choices
          id="contest-points"
          title="Points"
          options={[
            { value: 'default', label: 'Use default points', hint: usable ? `${pointsLabel(rule.points!)} for reaching the target` : 'None for now: contest points are off in Rewards, Applications.' },
            { value: 'custom', label: 'Custom points', hint: 'Its own number. 0 gives none.' },
          ]}
          value={use}
          disabled={pending}
          onChange={setUse}
        />
        {use === 'custom' && (
          <Field name="points">
            <FieldLabel>Points for reaching the target</FieldLabel>
            <Input inputMode="numeric" maxLength={5} placeholder="For example: 50" aria-invalid={(points.trim() !== '' && custom === null) || undefined} value={points} disabled={pending} onValueChange={(value) => setPoints(String(value))} />
          </Field>
        )}
        {use === 'custom' && points.trim() !== '' && custom === null && <p className="user-form__error" role="alert">Points are a whole number from 0 to 10000.</p>}
        <label className="event-form__textarea">
          <span>Details (optional)</span>
          <textarea rows={3} maxLength={1000} placeholder="Anything people taking part should know" value={description} disabled={pending} onChange={(event) => setDescription(event.target.value)} />
        </label>
      </div>
      <div className="user-drawer__foot">
        <Button className="btn drawer-action" data-variant="neutral" type="button" disabled={pending} onClick={onClose}>Cancel</Button>
        <Button className="btn drawer-action" data-variant="primary" type="submit" disabled={pending || !ready}>
          {pending ? 'Saving…' : contest ? 'Save' : 'Create'}
        </Button>
      </div>
    </form>
  )
}

function Choices<T extends string>({ id, title, options, value, disabled, onChange }: {
  id: string
  title: string
  options: ReadonlyArray<{ value: T; label: string; hint: string }>
  value: T
  disabled: boolean
  onChange: (value: T) => void
}) {
  return (
    <section className="deep-clean-form__part">
      <h3 id={id}>{title}</h3>
      <RadioGroup className="report-settings__chain-options" aria-labelledby={id} value={value} disabled={disabled} onValueChange={(next) => onChange(next as T)}>
        {options.map((option) => (
          <label key={option.value} className="report-settings__chain-option" data-selected={value === option.value || undefined}>
            <Radio value={option.value}><RadioIndicator /></Radio>
            <span>
              <strong>{option.label}</strong>
              <span className="menu-switch__why">{option.hint}</span>
            </span>
          </label>
        ))}
      </RadioGroup>
    </section>
  )
}
