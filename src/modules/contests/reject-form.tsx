import { useState, type FormEvent } from 'react'
import { Button } from '@ui-sdk/react/button'
import { rejectContest, type Contest, type ContestPerson } from '@/api/contests'
import { ApiError } from '@/api/session'
import { toast } from '@/lib/toast'

/** Why someone's contest is rejected, and which tasks they have to do again. */
export function RejectForm({ contest, person, onBusyChange, onCancel, onSaved }: {
  contest: Contest
  person: ContestPerson
  onBusyChange: (busy: boolean) => void
  onCancel: () => void
  onSaved: (saved: Contest) => void
}) {
  const [chosen, setChosen] = useState<string[]>([])
  const [reason, setReason] = useState('')
  const [pending, setPending] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const ready = chosen.length > 0 && reason.trim() !== ''

  async function reject(event: FormEvent) {
    event.preventDefault()
    if (!ready || pending) return
    setPending(true)
    onBusyChange(true)
    setError(null)
    try {
      const saved = await rejectContest(contest.id, person.userId, { reason: reason.trim(), taskIds: chosen })
      toast.success('Rejected', { description: person.name })
      onBusyChange(false)
      onSaved(saved)
    } catch (caught) {
      setError(caught instanceof ApiError ? caught.message : 'Could not reject it. Try again.')
      setPending(false)
      onBusyChange(false)
    }
  }

  return (
    <form className="user-form deep-clean-form" onSubmit={(event) => void reject(event)} noValidate>
      <div className="user-form__body">
        {error && <p className="user-form__error" role="alert">{error}</p>}
        <div className="contest-what">
          <span>
            <strong>{person.name}</strong>
            <span className="role-card__meta">{contest.title} · {person.salonName}</span>
          </span>
        </div>
        <fieldset className="deep-clean-form__salons" disabled={pending}>
          <legend>Tasks not satisfactory</legend>
          {contest.tasks.map((task, index) => (
            <label key={task.id} className="event-form__check">
              <input
                type="checkbox"
                checked={chosen.includes(task.id)}
                onChange={(event) => setChosen(event.target.checked ? [...chosen, task.id] : chosen.filter((id) => id !== task.id))}
              />
              Task {index + 1}: {task.title}
            </label>
          ))}
        </fieldset>
        <label className="event-form__textarea">
          <span>Reason</span>
          <textarea rows={4} maxLength={500} placeholder="For example: the bill in task 1 is not clear" value={reason} disabled={pending} onChange={(event) => setReason(event.target.value)} />
        </label>
        <p className="event-form__hint">
          {contest.status === 'live'
            ? 'They see the reason, do only these tasks again, and submit the contest again.'
            : 'They see the reason, but can only do the tasks again while the contest is live.'}
        </p>
      </div>
      <div className="user-drawer__foot">
        <Button className="btn drawer-action" data-variant="neutral" type="button" disabled={pending} onClick={onCancel}>Back</Button>
        <Button className="btn drawer-action" data-variant="danger" type="submit" disabled={pending || !ready}>
          {pending ? 'Rejecting…' : 'Reject'}
        </Button>
      </div>
    </form>
  )
}
