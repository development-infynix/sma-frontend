import type { PermissionKey } from '@/lib/menus'
import type { ContestKind, ContestStatus } from './contests'
import type { DeepCleanStatus } from './deepclean'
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
  reports: { filed: number; expected: number }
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
