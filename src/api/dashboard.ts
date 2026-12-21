import type { CalendarEvent } from './calendar'
import type { Day } from './checklists'
import type { Leave } from './leaves'
import type { PointAward } from './points'
import type { PermissionKey } from '@/lib/menus'
import type { ContestKind, ContestStatus } from './contests'
import type { ContestSummary } from './contests'
import type { DeepCleanStatus, DeepCleanSummary } from './deepclean'
import type { PaymentMethod } from './sales'
import { requestData, type Role } from './session'

/** A salon's checklist day. unapproved: submitted, but nobody approved it in time; open: today, still to submit. */
export type DayState = 'approved' | 'waiting' | 'unapproved' | 'rejected' | 'missed' | 'open' | 'off'

export type DashboardSalon = {
  id: string
  name: string
  managerName: string | null
  /** The month's target, service and product together; 0: none set. */
  target: number
  service: number
  product: number
  payments: number
  staff: number
}

type DashboardLeave = {
  id: string
  name: string
  role: Role
  salonName: string | null
  type: string
  from: string
  to: string
  half: 'full' | 'first' | 'second'
  /** As the person wrote it when applying. */
  reason: string | null
}

/** The whole dashboard (backend docs/dashboard.md). Dates are India dates, YYYY-MM-DD. */
export type DashboardData = {
  /** Whose view it is: admin's whole chain, or a cluster manager's own salons. */
  role: 'admin' | 'cluster'
  /** What the reader may see; the figures of any other menu are empty. */
  menus: PermissionKey[]
  today: string
  /** YYYY-MM: the month the money, clients and deep clean counts are for. */
  month: string
  targetsOpen: boolean
  salons: DashboardSalon[]
  targets: { service: number; product: number }
  /** Only the days with a payment. */
  days: Array<{ date: string; service: number; product: number; payments: number }>
  lastMonth: Array<{ date: string; total: number }>
  methods: Array<{ method: PaymentMethod; total: number; payments: number }>
  /** Admin: the directory. A cluster manager: whoever has paid at their salons. */
  clients: { total: number; added: number }
  team: { cluster: number; manager: number; staff: number; hr: number }
  checklists: { days: Array<{ salonId: string; date: string; state: DayState }>; toApprove: number }
  /** Today's; expected is 0 on a day off. */
  reports: { filed: number; expected: number; /** Of any day, at the reader's own step. */ toApprove: number }
  contests: Array<{
    id: string
    title: string
    kind: ContestKind
    status: ContestStatus
    startDate: string
    endDate: string
    joinBy: string
    joined: number
    /** Sent in whole, to be checked. */
    waiting: number
    /** The reader checks them. */
    canCheck: boolean
    tasks: number
    /** Tasks done by everyone who joined. */
    done: number
  }>
  deepCleans: {
    open: Array<{ id: string; salonName: string; date: string; status: DeepCleanStatus; waitingFor: 'cluster' | 'admin' | null }>
    /** Approved, with a date in the month. */
    approved: number
  }
  leaves: {
    /** Approved, today or starting within a week. */
    away: DashboardLeave[]
    waiting: Array<DashboardLeave & { waitingFor: 'hr' | 'admin' }>
    forAdmin: number
    forHr: number
  }
  tasks: { toAnswer: number; failed: number; open: number }
}

/** Admin and cluster managers. `month`: YYYY-MM. */
export function getDashboard(month: string): Promise<DashboardData> {
  return requestData<DashboardData>(`/dashboard?month=${month}`)
}

/** A salon manager's dashboard: their salon's day. A part whose menu they do not have is null. */
export type SalonDashboard = {
  menus: PermissionKey[]
  today: string
  salon: { id: string; name: string }
  /** `days`: the last 14, oldest first, today last. */
  checklist: { day: Day; days: Array<{ date: string; state: DayState }> } | null
  /** Their own, today. `lateClosed`: nothing can be filed after `dueTime`. */
  report: {
    filed: { submittedAt: string; chain: Array<{ level: 'manager' | 'cluster' | 'admin'; skipped: boolean; approvedAt: string | null }> } | null
    dueTime: string | null
    lateClosed: boolean
    dayOff: boolean
  } | null
  /** Not approved yet, soonest first. */
  deepCleans: DeepCleanSummary[] | null
  /** `leave`: approved, on now or starting within 7 days. */
  team: Array<{ id: string; name: string; reported: boolean | null; leave: { from: string; to: string; half: 'full' | 'first' | 'second' } | null }>
  reportsToApprove: number
  events: { soon: CalendarEvent[]; toAnswer: number; failed: number } | null
  /** The three latest still in force. */
  notices: CalendarEvent[] | null
  /** This month; `target` 0: none set, or not theirs to see. */
  sales: { month: string; target: number; total: number; today: number } | null
}

export function getSalonDashboard(): Promise<SalonDashboard | { today: string; salon: null }> {
  return requestData('/dashboard/salon')
}

/** A staff member's dashboard: their own work. A part whose menu they do not have is null. */
export type MyDashboard = Pick<SalonDashboard, 'menus' | 'today' | 'salon' | 'report' | 'deepCleans' | 'events' | 'notices'> & {
  points: {
    month: string
    total: number
    /** What gave this month's, most first. */
    sources: Array<{ label: string; points: number }>
    latest: PointAward[]
    /** `needed` for one star (null: none are given); `progress` towards the next. */
    star: { needed: number | null; progress: number; stars: number }
  }
  /** Those they are in first; `place` on the leaderboard once they have done a task. */
  contests: { items: Array<ContestSummary & { place: number | null }>; more: number } | null
  /** `daysOff` this month; `coming`: approved or waiting, from today on, soonest first. */
  leaves: { daysOff: number; waiting: number; coming: Leave[] } | null
}

export function getMyDashboard(): Promise<MyDashboard | { today: string; salon: null }> {
  return requestData('/dashboard/mine')
}
