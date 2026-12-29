import { useEffect, useState, type ComponentType } from 'react'
import { Button } from '@ui-sdk/react/button'
import { Drawer, DrawerBackdrop, DrawerClose, DrawerContent, DrawerTitle } from '@ui-sdk/react/drawer'
import { Input } from '@ui-sdk/react/input'
import { Ban, CalendarCheck, Check, ChevronDown, Clock, Download, FileText, Paperclip, Pencil, UserCheck, UserX, X } from 'lucide-react'
import {
  attachLeaveReport,
  cancelLeave,
  decideLeave,
  getLeave,
  getLeavePolicies,
  leaveFileUrl,
  leaveHistory,
  leaveTypeLabel,
  markLeaveAttendance,
  setLeaveWorkedOn,
  uploadLeaveFile,
  type AttendanceMark,
  type Leave,
  type LeaveDetail,
  type LeaveHistoryEntry,
  type LeaveSettings,
} from '@/api/leaves'
import { ApiError } from '@/api/session'
import { addDays, todayInKolkata } from '@/lib/dates'
import { Loader } from '@/defaultcomponents/loader'
import { toast } from '@/lib/toast'
import { tooBig, UPLOAD_MAX_LABEL } from '@/lib/upload-limit'
import { useLoad } from '@/lib/use-load'
import { daysLabel, leaveDates, leaveWhere, moment, statusLabel, weekdayDay } from './labels'

/**
 * One application as a thread (leave-module.md): Requested, then each attachment, HR's step and
 * admin's step as they happen, then what it is waiting for. The actions sit at the foot.
 */
export function LeaveDetailsDrawer({
  leave,
  actorId,
  onClose,
  onChanged,
}: {
  /** The application to show; null closes the drawer. */
  leave: Leave | null
  /** Who is looking: the applicant may add a report while it waits. */
  actorId: string
  onClose: () => void
  onChanged: () => void
}) {
  // Keep showing the last one while the drawer animates closed.
  const [shown, setShown] = useState(leave)
  const [prev, setPrev] = useState(leave)
  const [busy, setBusy] = useState(false)
  if (leave !== prev) {
    setPrev(leave)
    if (leave) setShown(leave)
  }

  return (
    <Drawer side="right" open={leave !== null} onOpenChange={(open) => { if (!open && !busy) onClose() }}>
      <DrawerBackdrop className="shell-drawer__backdrop" />
      <DrawerContent className="user-drawer event-drawer">
        <div className="user-drawer__head user-drawer__head--compact">
          <DrawerTitle className="user-drawer__title">{shown?.person.name ?? 'Off day'}</DrawerTitle>
          <DrawerClose className="shell-icon-button" aria-label="Close details" title="Close" disabled={busy}>
            <X aria-hidden="true" size={20} />
          </DrawerClose>
        </div>
        {shown && <LeaveThread key={shown.id} leaveId={shown.id} actorId={actorId} bodyClassName="user-drawer__body" onBusyChange={setBusy} onChanged={onChanged} />}
      </DrawerContent>
    </Drawer>
  )
}

/**
 * One off day in full: its status line, the thread with every action (submit, decide, mark), and the
 * applicant's cancel footer. Used by the off day drawer, and inline in a person's records (Staffs tab).
 */
export function LeaveThread({
  leaveId,
  actorId,
  bodyClassName,
  onBusyChange,
  onChanged,
  onReady,
}: {
  leaveId: string
  actorId: string
  bodyClassName: string
  /** Called once the off day and its history have loaded (or failed), so a caller can reveal it then. */
  onReady?: () => void
  onBusyChange: (busy: boolean) => void
  onChanged: () => void
}) {
  const [version, setVersion] = useState(0)
  const setBusy = onBusyChange
  const detail = useLoad(`leave:${leaveId}:${version}`, () => getLeave(leaveId))
  const history = useLoad(`leave-history:${leaveId}:${version}`, () => leaveHistory(leaveId))
  const rules = useLoad('leave-policies:thread', getLeavePolicies)

  function changed(saved: LeaveDetail, message: string) {
    toast.success(message, { description: `${saved.person.name} · ${leaveDates(saved)}` })
    setVersion((value) => value + 1)
    onChanged()
  }

  const data = detail.data
  const waiting = data && (data.status === 'pending' || data.status === 'hr_approved')
  const error = detail.error ?? history.error
  const settled = Boolean(error || (data && history.data))
  useEffect(() => {
    if (settled) onReady?.()
  }, [settled, onReady])

  if (error) {
    return (
      <div className={bodyClassName}>
        <p className="user-form__error" role="alert">{error}</p>
      </div>
    )
  }
  if (!data || !history.data) {
    return (
      <div className={bodyClassName}>
        <Loader fill label="Loading…" />
      </div>
    )
  }
  return (
    <>
      <div className={bodyClassName}>
        <p className="leave-thread__status">
          {leaveTypeLabel(data.type)} · {daysLabel(data.days)} ·{' '}
          <span className="leaves-status" data-status={data.status}>
            {statusLabel(data)}
          </span>
        </p>
        <Thread
          leave={data}
          entries={history.data.items}
          rules={rules.data ?? null}
          submit={
            waiting && data.person.id === actorId
              ? <SubmitFile leave={data} onBusyChange={setBusy} onAdded={(saved) => changed(saved, `${documentName(saved.type, true)} submitted`)} />
              : null
          }
          decide={data.canDecide ? <Decide leave={data} rules={rules.data ?? null} onBusyChange={setBusy} onChanged={changed} /> : null}
          pickDay={
            waiting && data.type === 'comp_off' && data.person.id === actorId
              ? <PickWorkedDay leave={data} onBusyChange={setBusy} onChanged={changed} />
              : null
          }
          attendance={data.canMarkAttendance ? <MarkAttendance leave={data} onBusyChange={setBusy} onChanged={changed} /> : null}
        />
      </div>
      {waiting && data.person.id === actorId && <Actions leave={data} mine={data.person.id === actorId} onBusyChange={setBusy} onChanged={changed} />}
    </>
  )
}

type Tone = 'accent' | 'ok' | 'bad' | 'muted' | 'wait' | 'next'
type Step = {
  key: string
  icon: ComponentType<{ size?: number; 'aria-hidden'?: boolean | 'true' }>
  tone: Tone
  title: string
  meta?: string
  body?: React.ReactNode
  /** Buttons at the bottom right of the step's card. */
  aside?: React.ReactNode
}

function who(role: string | null): string {
  return role === 'admin' ? 'admin' : role === 'hr' ? 'HR' : ''
}

/** What a sick or emergency leave's attachment is called; null for the other types. */
function documentName(type: string, capital = false): string | null {
  const name = type === 'sick' ? 'medical certificate' : type === 'emergency' ? 'proof' : null
  return name && capital ? `${name[0]!.toUpperCase()}${name.slice(1)}` : name
}

function needsDocument(leave: LeaveDetail, rules: LeaveSettings | null): string | null {
  if (leave.attachment || !rules) return null
  if (leave.type === 'sick' && rules.sickReportRequired) return 'medical certificate'
  if (leave.type === 'emergency' && rules.emergencyProofRequired) return 'proof'
  return null
}

/**
 * The steps so far (oldest first), then what the application is waiting for. For sick and
 * emergency leave the certificate (or proof) is the next step after Requested: the applicant
 * submits it right there, once they have it.
 */
function Thread({
  leave,
  entries,
  rules,
  submit,
  decide,
  attendance,
  pickDay,
}: {
  leave: LeaveDetail
  entries: LeaveHistoryEntry[]
  rules: LeaveSettings | null
  /** The applicant's submit control, while the leave waits; null for everyone else. */
  submit: React.ReactNode
  /** Approve / Reject for whoever decides now (HR, or admin); null for everyone else. */
  decide: React.ReactNode
  /** After a rejection: Onsite / Unapproved leave for HR and admin; null for everyone else. */
  attendance: React.ReactNode
  /** Comp off: the applicant's picker for the day they worked, while it waits; null for everyone else. */
  pickDay: React.ReactNode
}) {
  const ordered = [...entries].reverse()
  const lastAttached = ordered.map((entry) => entry.action).lastIndexOf('attached')
  const named = documentName(leave.type, true)
  const document = named ? `${named} submitted` : 'Attachment submitted'

  const steps: Step[] = ordered.map((entry, index) => {
    const meta = [entry.actor, moment(entry.at)].filter(Boolean).join(' · ')
    const note = entry.note ? <p className="leave-step__note">{entry.note}</p> : undefined
    switch (entry.action) {
      case 'applied':
        return {
          key: `${index}`,
          icon: FileText,
          tone: 'accent',
          title: 'Requested',
          meta,
          // Collapsed: the type and dates; open: the days, salon and reason too.
          body: (
            <details className="leave-step__more">
              <summary>
                <span>
                  {leaveTypeLabel(leave.type)} · {leaveDates(leave)}
                </span>
                <ChevronDown className="leave-step__chevron" aria-hidden="true" size={16} />
              </summary>
              <dl className="leave-step__rows">
                <div><dt>Days</dt><dd>{daysLabel(leave.days)}</dd></div>
                <div><dt>Salon</dt><dd>{leaveWhere(leave)}</dd></div>
                {leave.reason && <div><dt>Reason</dt><dd>{leave.reason}</dd></div>}
              </dl>
            </details>
          ),
        }
      case 'worked_on': {
        const latest = index === ordered.map((item) => item.action).lastIndexOf('worked_on')
        return {
          key: `${index}`,
          icon: CalendarCheck,
          tone: latest ? 'accent' : 'muted',
          title: entry.note ? `Worked on ${weekdayDay(entry.note)}` : 'Worked day picked',
          meta,
          body: latest && leave.workedOn ? pickDay ?? undefined : <p className="leave-step__note leave-step__muted">Changed later</p>,
        }
      }
      case 'attached': {
        const current = index === lastAttached && leave.attachment
        return {
          key: `${index}`,
          icon: Paperclip,
          tone: 'accent',
          title: document,
          meta,
          // The current file: download (everyone who sees it) and edit (the applicant, while it waits).
          aside: current ? (
            <span className="leave-step__tools">
              {leave.attachment && <DownloadFile leaveId={leave.id} label={`Download the ${named?.toLowerCase() ?? 'attachment'}`} />}
              {submit}
            </span>
          ) : undefined,
          body: current ? undefined : <p className="leave-step__note leave-step__muted">Replaced by a later file</p>,
        }
      }
      case 'hr_approved':
        return { key: `${index}`, icon: Check, tone: 'ok', title: 'Approved by HR', meta, body: note }
      case 'approved':
        return { key: `${index}`, icon: Check, tone: 'ok', title: `Approved by ${who(entry.actorRole) || 'HR'}`, meta, body: note }
      case 'rejected':
        return { key: `${index}`, icon: X, tone: 'bad', title: `Not approved by ${who(entry.actorRole) || 'HR'}`, meta, body: note }
      case 'onsite':
        return { key: `${index}`, icon: UserCheck, tone: 'ok', title: 'Marked onsite', meta }
      case 'unapproved_leave':
        return { key: `${index}`, icon: UserX, tone: 'bad', title: 'Marked unapproved leave', meta }
      default:
        return { key: `${index}`, icon: Ban, tone: 'muted', title: 'Cancelled', meta, body: note }
    }
  })

  const waiting = leave.status === 'pending' || leave.status === 'hr_approved'
  // HR's own off days go straight to admin.
  const approver = leave.person.role === 'hr' ? 'Admin' : 'HR'
  const missing = needsDocument(leave, rules)
  // The certificate step: the applicant submits it here; others see it only while HR needs it.
  // Comp off: the applicant picks the day they worked; it is approved only after that.
  if (waiting && leave.type === 'comp_off' && !leave.workedOn) {
    steps.push(
      pickDay
        ? { key: 'worked', icon: CalendarCheck, tone: 'next', title: 'Day you worked', meta: `${approver} approves after you pick it`, body: pickDay }
        : { key: 'worked', icon: CalendarCheck, tone: 'wait', title: 'Waiting for the day worked', meta: `${approver} approves after the applicant picks it` },
    )
  }
  if (waiting && named && !leave.attachment && (submit || missing)) {
    steps.push({
      key: 'doc',
      icon: Paperclip,
      tone: submit ? 'next' : 'wait',
      title: submit ? named : `Waiting for the ${documentName(leave.type)}`,
      meta: missing ? `Mandatory: ${approver} approves after it is submitted` : 'Optional',
      body: submit ? (
        <div className="leave-step__submit">
          <p className="leave-step__note">Once you have it, submit it here.</p>
          {submit}
        </div>
      ) : undefined,
    })
  }
  // The step that waits on the person looking holds their Approve / Reject.
  const yours = (title: string) => (decide ? { tone: 'next' as const, title: 'Your decision', meta: title, body: decide } : { tone: 'wait' as const, title })
  if (leave.status === 'pending') {
    steps.push({ key: 'hr', icon: Clock, ...yours('Waiting for HR') })
    if (rules?.adminApproval) steps.push({ key: 'admin', icon: Clock, tone: 'wait', title: 'Then admin' })
  } else if (leave.status === 'hr_approved') {
    steps.push({ key: 'admin', icon: Clock, ...yours('Waiting for admin') })
  }
  // After a rejection, HR or admin records whether the person was at work, from the off day's first day.
  if (!attendance && leave.attendanceOpensOn && !leave.attendance) {
    steps.push({
      key: 'attendance',
      icon: Clock,
      tone: 'wait',
      title: `Was ${leave.person.name} at work?`,
      meta: `You can mark onsite or unapproved leave from ${weekdayDay(leave.attendanceOpensOn)}`,
    })
  }
  if (attendance) {
    steps.push({ key: 'attendance', icon: Clock, tone: 'next', title: `Was ${leave.person.name} at work on these days?`, body: attendance })
  }

  return (
    <ol className="leave-thread" aria-label="What has happened">
      {steps.map((step) => {
        const Icon = step.icon
        return (
          <li key={step.key} className="leave-step" data-tone={step.tone}>
            <span className="leave-step__dot">
              <Icon aria-hidden="true" size={14} />
            </span>
            <div className="leave-step__card">
              <div className="leave-step__head">
                <strong>{step.title}</strong>
                {step.meta && <span>{step.meta}</span>}
              </div>
              {step.body}
              {step.aside}
            </div>
          </li>
        )
      })}
    </ol>
  )
}

/** Minutes the applicant can cancel after sending (the server's CANCEL_WINDOW_MINUTES). */
const CANCEL_WINDOW_MS = 15 * 60 * 1000

/** Seconds left to cancel, ticking each second while there are any. */
function useCancelSeconds(leave: LeaveDetail, active: boolean): number {
  const [now, setNow] = useState(() => Date.now())
  const until = Date.parse(leave.createdAt) + CANCEL_WINDOW_MS
  const left = Math.max(0, Math.ceil((until - now) / 1000))
  const running = active && left > 0
  useEffect(() => {
    if (!running) return
    const interval = window.setInterval(() => setNow(Date.now()), 1000)
    return () => window.clearInterval(interval)
  }, [running])
  return active ? left : 0
}

function Actions({
  leave,
  mine,
  onBusyChange,
  onChanged,
}: {
  leave: LeaveDetail
  /** The applicant's own leave: the cancel window applies. */
  mine: boolean
  onBusyChange: (busy: boolean) => void
  onChanged: (saved: LeaveDetail, message: string) => void
}) {
  const [pending, setPending] = useState(false)
  const [error, setError] = useState<string | null>(null)
  // The applicant's own waiting request: cancel within 15 minutes of sending, with a timer.
  const ownWaiting = mine && (leave.status === 'pending' || leave.status === 'hr_approved')
  const secondsLeft = useCancelSeconds(leave, ownWaiting)

  async function cancel() {
    setPending(true)
    onBusyChange(true)
    setError(null)
    try {
      const saved = await cancelLeave(leave.id)
      onChanged(saved, 'Cancelled')
    } catch (caught) {
      setError(caught instanceof ApiError ? caught.message : 'Something went wrong. Try again.')
    } finally {
      setPending(false)
      onBusyChange(false)
    }
  }

  return (
    <div className="leaves-actions">
      {error && (
        <p className="user-form__error" role="alert">
          {error}
        </p>
      )}
      <div className="leaves-actions__buttons">
        {ownWaiting &&
          (secondsLeft === 0 ? (
            <span className="report-drawer__timer report-drawer__timer--expired">You can no longer cancel this request</span>
          ) : (
            <span className="report-drawer__timer" role="timer" aria-label="Time left to cancel the request">
              <span className="report-drawer__timer-value">
                {`${String(Math.floor(secondsLeft / 60)).padStart(2, '0')}:${String(secondsLeft % 60).padStart(2, '0')}`}
              </span>
              left to cancel
            </span>
          ))}
        {ownWaiting && (
          <Button className="btn drawer-action" data-variant="danger" type="button" disabled={pending || secondsLeft === 0} onClick={() => void cancel()}>
            Cancel request
          </Button>
        )}
      </div>
    </div>
  )
}

/** Comp off: the applicant picks the past day they worked (before today and before the day off). Shown open until picked, then behind an edit icon. */
function PickWorkedDay({
  leave,
  onBusyChange,
  onChanged,
}: {
  leave: LeaveDetail
  onBusyChange: (busy: boolean) => void
  onChanged: (saved: LeaveDetail, message: string) => void
}) {
  const [open, setOpen] = useState(!leave.workedOn)
  const [date, setDate] = useState(leave.workedOn ?? '')
  const [pending, setPending] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const yesterday = addDays(todayInKolkata(), -1)
  const latest = leave.from <= yesterday ? addDays(leave.from, -1) : yesterday

  async function save() {
    if (!date) return setError('Choose the day you worked.')
    setPending(true)
    onBusyChange(true)
    setError(null)
    try {
      onChanged(await setLeaveWorkedOn(leave.id, date), 'Worked day saved')
    } catch (caught) {
      setError(caught instanceof ApiError ? caught.message : 'Something went wrong. Try again.')
    } finally {
      setPending(false)
      onBusyChange(false)
    }
  }

  if (!open) {
    return (
      <span className="leave-step__tools">
        <button type="button" className="shell-icon-button leave-step__edit" aria-label="Change the day you worked" title="Change the day you worked" onClick={() => setOpen(true)}>
          <Pencil aria-hidden="true" size={16} />
        </button>
      </span>
    )
  }
  return (
    <div className="leave-decide">
      <label className="leave-worked">
        <span className="visually-hidden">The day you worked</span>
        <Input type="date" className="input" value={date} min={`${leave.from.slice(0, 7)}-01`} max={latest} disabled={pending} onValueChange={setDate} />
      </label>
      {error && (
        <p className="user-form__error" role="alert">
          {error}
        </p>
      )}
      <div className="leave-decide__buttons">
        {leave.workedOn && (
          <Button className="btn drawer-action" data-variant="secondary" type="button" disabled={pending} onClick={() => { setOpen(false); setDate(leave.workedOn ?? ''); setError(null) }}>
            Back
          </Button>
        )}
        <Button className="btn drawer-action" data-variant="primary" type="button" disabled={pending} onClick={() => void save()}>
          {pending ? 'Saving…' : 'Submit'}
        </Button>
      </div>
    </div>
  )
}

/** Download: asks for a fresh link when clicked, so it works however long the drawer has been open. */
function DownloadFile({ leaveId, label }: { leaveId: string; label: string }) {
  const [pending, setPending] = useState(false)
  async function download() {
    setPending(true)
    try {
      const { url } = await leaveFileUrl(leaveId)
      window.location.assign(url) // served as an attachment: it downloads and the page stays
    } catch (caught) {
      toast.error(caught instanceof ApiError ? caught.message : 'Could not download the file. Try again.')
    } finally {
      setPending(false)
    }
  }
  return (
    <button type="button" className="shell-icon-button" aria-label={label} title="Download" aria-busy={pending || undefined} disabled={pending} onClick={() => void download()}>
      <Download aria-hidden="true" size={18} />
    </button>
  )
}

/** After a rejection: was the person onsite, or on unapproved leave? Marked once. */
function MarkAttendance({
  leave,
  onBusyChange,
  onChanged,
}: {
  leave: LeaveDetail
  onBusyChange: (busy: boolean) => void
  onChanged: (saved: LeaveDetail, message: string) => void
}) {
  const [pending, setPending] = useState<AttendanceMark | null>(null)
  const [error, setError] = useState<string | null>(null)

  async function mark(value: AttendanceMark) {
    setPending(value)
    onBusyChange(true)
    setError(null)
    try {
      onChanged(await markLeaveAttendance(leave.id, value), value === 'onsite' ? 'Marked onsite' : 'Marked unapproved leave')
    } catch (caught) {
      setError(caught instanceof ApiError ? caught.message : 'Something went wrong. Try again.')
    } finally {
      setPending(null)
      onBusyChange(false)
    }
  }

  return (
    <div className="leave-decide">
      {error && (
        <p className="user-form__error" role="alert">
          {error}
        </p>
      )}
      <div className="leave-decide__buttons">
        <Button className="btn drawer-action" data-variant="danger" type="button" disabled={pending !== null} onClick={() => void mark('unapproved')}>
          {pending === 'unapproved' ? 'Marking…' : 'Unapproved leave'}
        </Button>
        <Button className="btn drawer-action" data-variant="primary" type="button" disabled={pending !== null} onClick={() => void mark('onsite')}>
          {pending === 'onsite' ? 'Marking…' : 'Onsite'}
        </Button>
      </div>
    </div>
  )
}

/** Approve, or Reject with a reason, inside the thread step that waits on this person (L5, L13). */
function Decide({
  leave,
  rules,
  onBusyChange,
  onChanged,
}: {
  leave: LeaveDetail
  rules: LeaveSettings | null
  onBusyChange: (busy: boolean) => void
  onChanged: (saved: LeaveDetail, message: string) => void
}) {
  const [rejecting, setRejecting] = useState(false)
  const [reason, setReason] = useState('')
  const [pending, setPending] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const missing = needsDocument(leave, rules)
  const noDay = leave.type === 'comp_off' && !leave.workedOn

  async function decide(approve: boolean) {
    const note = reason.trim()
    if (!approve && !note) return setError('Write why it is not approved.')
    setPending(true)
    onBusyChange(true)
    setError(null)
    try {
      const saved = await decideLeave(leave.id, approve, approve ? undefined : note)
      onChanged(saved, !approve ? 'Not approved' : saved.status === 'hr_approved' ? 'Approved; sent to admin' : 'Approved')
    } catch (caught) {
      setError(caught instanceof ApiError ? caught.message : 'Something went wrong. Try again.')
    } finally {
      setPending(false)
      onBusyChange(false)
    }
  }

  return (
    <div className="leave-decide">
      {missing && !rejecting && <p className="leave-step__note leave-step__muted">No {missing} yet: approve once the applicant submits it.</p>}
      {noDay && !rejecting && <p className="leave-step__note leave-step__muted">No worked day yet: approve once the applicant picks it.</p>}
      {rejecting && (
        <label className="event-form__textarea">
          Reason for rejecting
          <textarea
            value={reason}
            rows={3}
            maxLength={1000}
            disabled={pending}
            autoFocus
            onChange={(event) => setReason(event.target.value)}
          />
        </label>
      )}
      {error && (
        <p className="user-form__error" role="alert">
          {error}
        </p>
      )}
      <div className="leave-decide__buttons">
        {rejecting ? (
          <>
            <Button className="btn drawer-action" data-variant="secondary" type="button" disabled={pending} onClick={() => { setRejecting(false); setError(null) }}>
              Back
            </Button>
            <Button className="btn drawer-action" data-variant="danger" type="button" disabled={pending} onClick={() => void decide(false)}>
              {pending ? 'Rejecting…' : 'Confirm reject'}
            </Button>
          </>
        ) : (
          <>
            <Button className="btn drawer-action" data-variant="danger" type="button" disabled={pending} onClick={() => setRejecting(true)}>
              Reject
            </Button>
            <Button className="btn drawer-action" data-variant="primary" type="button" disabled={pending || Boolean(missing) || noDay} onClick={() => void decide(true)}>
              {pending ? 'Approving…' : 'Approve'}
            </Button>
          </>
        )}
      </div>
    </div>
  )
}

/** The applicant submits (or replaces) the certificate, proof or attachment while the leave waits. */
function SubmitFile({
  leave,
  onBusyChange,
  onAdded,
}: {
  leave: LeaveDetail
  onBusyChange: (busy: boolean) => void
  onAdded: (saved: LeaveDetail) => void
}) {
  const [pending, setPending] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const what = documentName(leave.type) ?? 'attachment'

  async function add(file: File | undefined) {
    if (!file) return
    if (tooBig(file)) return setError(`The file can be at most ${UPLOAD_MAX_LABEL}.`)
    setPending(true)
    onBusyChange(true)
    setError(null)
    try {
      const uploaded = await uploadLeaveFile(file)
      onAdded(await attachLeaveReport(leave.id, uploaded))
    } catch (caught) {
      setError(caught instanceof ApiError ? caught.message : 'Could not submit the file.')
    } finally {
      setPending(false)
      onBusyChange(false)
    }
  }

  return (
    <span className="leave-step__file">
      <label
        className={leave.attachment ? 'shell-icon-button leave-step__edit' : 'btn drawer-action leaves-attach__pick'}
        data-variant={leave.attachment ? undefined : 'primary'}
        aria-label={leave.attachment ? `Change the ${what}` : undefined}
        title={leave.attachment ? `Change the ${what}` : undefined}
        aria-busy={pending || undefined}
      >
        {leave.attachment ? <Pencil aria-hidden="true" size={16} /> : pending ? 'Submitting…' : `Submit ${what}`}
        <input type="file" accept="image/*,application/pdf" className="visually-hidden" disabled={pending} onChange={(event) => void add(event.target.files?.[0])} />
      </label>
      {!leave.attachment && <small>A photo or PDF, up to {UPLOAD_MAX_LABEL}</small>}
      {error && (
        <span className="user-form__error" role="alert">
          {error}
        </span>
      )}
    </span>
  )
}
