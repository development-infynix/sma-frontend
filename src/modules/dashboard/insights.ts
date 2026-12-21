import type { DashboardData } from '@/api/dashboard'
import { rupees } from '@/api/sales'
import { addDays } from '@/lib/dates'
import type { ScreenPath } from '@/lib/menus'

/** What the dashboard says about its figures, all worked out from what was loaded. */

export type Tone = 'ok' | 'warn' | 'bad' | 'none'
export type Finding = { tone: Tone; text: string }

type Salon = DashboardData['salons'][number]

export const some = (count: number, one: string, many = `${one}s`) => `${count.toLocaleString('en-IN')} ${count === 1 ? one : many}`
export const percent = (part: number, whole: number) => (whole ? Math.round((part / whole) * 100) : 0)
/** "43%", and "under 1%" for a share too small to round to 1. */
export const share = (part: number, whole: number) => (part > 0 && part / whole < 0.005 ? 'under 1%' : `${percent(part, whole)}%`)
export const taken = (salon: Pick<Salon, 'service' | 'product'>) => salon.service + salon.product

export type Collection = {
  total: number
  target: number
  /** Every day of the month; `total` is the running total, null after today. */
  points: Array<{ date: string; service: number; product: number; payments: number; total: number | null; before: number | null }>
  daysGone: number
  daysLeft: number
  /** Last month up to the same day; null: nothing was recorded that month. */
  before: number | null
}

/** The month day by day, with last month's running total beside it. */
export function collectionOf(data: DashboardData): Collection {
  const first = `${data.month}-01`
  const previous = addDays(first, -1).slice(0, 7)
  const length = Number(addDays(`${addDays(first, 31).slice(0, 7)}-01`, -1).slice(8))
  const daysGone = data.today.startsWith(data.month) ? Number(data.today.slice(8)) : length
  const here = new Map(data.days.map((day) => [day.date, day]))
  const last = new Map(data.lastMonth.map((day) => [day.date, day.total]))
  let total = 0
  let before = 0
  const points = Array.from({ length }, (_, index) => {
    const date = addDays(first, index)
    const day = here.get(date)
    total += day ? day.service + day.product : 0
    before += last.get(`${previous}-${date.slice(8)}`) ?? 0
    return {
      date,
      service: day?.service ?? 0,
      product: day?.product ?? 0,
      payments: day?.payments ?? 0,
      total: index < daysGone ? total : null,
      before: data.lastMonth.length ? before : null,
    }
  })
  return {
    total,
    target: data.targets.service + data.targets.product,
    points,
    daysGone,
    daysLeft: length - daysGone,
    before: points[daysGone - 1]?.before ?? null,
  }
}

export function collectionFinding({ total, target, daysGone, daysLeft }: Pick<Collection, 'total' | 'target' | 'daysGone' | 'daysLeft'>): Finding {
  if (!target) return { tone: 'none', text: 'No target is set for this month, so there is no pace to compare with.' }
  const gap = target - total
  if (gap <= 0) return { tone: 'ok', text: gap ? `Target reached, with ${rupees(-gap)} over.` : 'Target reached.' }
  if (!daysLeft) return { tone: 'bad', text: `${rupees(gap)} short of the target.` }
  const pace = Math.round((target * daysGone) / (daysGone + daysLeft))
  const needed = `The ${some(daysLeft, 'day')} left must bring ${rupees(Math.ceil(gap / daysLeft))} a day to reach it.`
  return total >= pace
    ? { tone: 'ok', text: `${rupees(total - pace)} ahead of an even pace to the target. ${needed}` }
    : { tone: 'bad', text: `${rupees(pace - total)} behind an even pace to the target. ${needed}` }
}

export function salonsFinding({ salons }: DashboardData): Finding {
  if (!salons.length) return { tone: 'none', text: 'No salons yet.' }
  const silent = salons.filter((salon) => !salon.payments).length
  if (silent === salons.length) return { tone: 'bad', text: 'No salon has recorded a payment this month.' }
  if (silent) return { tone: 'bad', text: `${silent} of ${salons.length} salons ${silent === 1 ? 'has' : 'have'} recorded no payment this month.` }
  const ranked = rankSalons(salons).filter((salon) => salon.target)
  const last = ranked[ranked.length - 1]
  if (!last) return { tone: 'none', text: 'Every salon is recording payments, but none has a target.' }
  if (taken(last) >= last.target) return { tone: 'ok', text: 'Every salon with a target has reached it.' }
  return { tone: 'none', text: `${last.name} is furthest from its target, at ${share(taken(last), last.target)}.` }
}

/** By how much of the target is reached; salons without a target last, by what they took. */
export function rankSalons(salons: Salon[]): Salon[] {
  const rate = (salon: Salon) => (salon.target ? taken(salon) / salon.target : -1)
  return [...salons].sort((a, b) => rate(b) - rate(a) || taken(b) - taken(a) || a.name.localeCompare(b.name))
}

export function mixFinding(targets: DashboardData['targets'], service: number, product: number): Finding {
  const total = service + product
  if (!total) return { tone: 'none', text: 'Nothing collected yet this month.' }
  const wanted = targets.service + targets.product
  if (!wanted) return { tone: 'none', text: `Products bring ${share(product, total)} of the collection.` }
  const low = product / total < (targets.product / wanted) * 0.8
  return { tone: low ? 'warn' : 'none', text: `Products bring ${share(product, total)} of the collection; the targets count on ${share(targets.product, wanted)}.` }
}

export function checklistFinding(data: DashboardData): Finding {
  const days = data.checklists.days.filter((day) => day.state !== 'off' && day.state !== 'open')
  if (!days.length) return { tone: 'none', text: 'No checklist days to show yet.' }
  const missed = data.salons
    .map((salon) => ({ name: salon.name, count: days.filter((day) => day.salonId === salon.id && day.state === 'missed').length }))
    .filter(({ count }) => count)
    .sort((a, b) => b.count - a.count)
  const worst = missed[0]
  if (!worst) return { tone: 'ok', text: 'No salon missed a day.' }
  const total = missed.reduce((sum, { count }) => sum + count, 0)
  const tied = missed.filter(({ count }) => count === worst.count).length
  const who = tied === 1 ? `${worst.name} missed the most (${worst.count}).` : `${tied} salons missed the most (${worst.count} each).`
  return { tone: 'bad', text: `${total} of ${some(days.length, 'checklist day')} missed. ${who}` }
}

export type Need = { key: string; tone: 'warn' | 'bad'; count: number; text: string; to: ScreenPath }

/** First what waits for the reader, then what is slipping; nothing to do, no line. */
export function needsOf(data: DashboardData): Need[] {
  const { checklists, reports, deepCleans, contests, leaves, tasks, salons } = data
  const line = (key: string, tone: Need['tone'], count: number, one: string, many: string, to: ScreenPath): Need => ({
    key, tone, count, to, text: count === 1 ? one : many,
  })
  // Only admin sets targets: this month's, while they can still be set.
  const settable = data.role === 'admin' && data.targetsOpen && data.today.startsWith(data.month)
  return [
    line('leaves', 'warn', data.role === 'admin' ? leaves.forAdmin : 0, 'leave to decide', 'leaves to decide', '/leaves'),
    line('checklists', 'warn', checklists.toApprove, 'checklist to approve', 'checklists to approve', '/checklists'),
    line('reports', 'warn', reports.toApprove, 'report to approve', 'reports to approve', '/reports'),
    line('cleans', 'warn', deepCleans.open.filter((clean) => clean.waitingFor === data.role).length, 'deep clean to approve', 'deep cleans to approve', '/deepclean'),
    line('contests', 'warn', contests.reduce((sum, contest) => sum + (contest.canCheck ? contest.waiting : 0), 0), 'contest entry to check', 'contest entries to check', '/contests'),
    line('tasks', 'warn', tasks.toAnswer, 'task waiting for your answer', 'tasks waiting for your answer', '/calendar'),
    line('late-cleans', 'bad', deepCleans.open.filter((clean) => clean.status === 'overdue').length, 'deep clean overdue', 'deep cleans overdue', '/deepclean'),
    line('late-tasks', 'bad', tasks.failed, 'task past its deadline', 'tasks past their deadline', '/calendar'),
    line('targets', 'bad', settable ? salons.filter((salon) => !salon.target).length : 0, 'salon without a target', 'salons without a target', '/sales'),
  ].filter((need) => need.count > 0)
}
