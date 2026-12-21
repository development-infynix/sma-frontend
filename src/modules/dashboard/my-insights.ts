import type { MyDashboard } from '@/api/dashboard'
import { formatDay } from '@/lib/dates'
import { some, type Finding } from './insights'

/** What a staff member's dashboard says about their points, contests and days off. */

type Of<K extends keyof MyDashboard> = NonNullable<MyDashboard[K]>
export type MyContest = Of<'contests'>['items'][number]

/** Undefined while admin gives no stars. */
export function pointsSay({ star: { needed, progress } }: Of<'points'>): Finding | undefined {
  if (!needed) return undefined
  return { tone: 'none', text: `${some(Math.max(needed - progress, 0), 'more point')} for your next star.` }
}

/** All its tasks are done, but it is not sent in to be checked. */
export const toSubmit = ({ status, mine }: MyContest) => status === 'live' && Boolean(mine && !mine.state && mine.count === mine.total)

/** What they have to do comes before how many there are. */
export function contestsSay({ items }: Of<'contests'>): Finding {
  if (!items.length) return { tone: 'none', text: 'No contests running.' }
  const rejected = items.find(({ mine }) => mine?.state === 'rejected')
  if (rejected) return { tone: 'bad', text: `${rejected.title} was rejected: fix it and submit again.` }
  const ready = items.find(toSubmit)
  if (ready) return { tone: 'warn', text: `Every task in ${ready.title} is done. Submit it to be checked.` }
  const open = items.filter(({ canJoin }) => canJoin).length
  const joined = items.filter(({ me }) => me === 'joined').length
  return { tone: 'none', text: [joined && `You are in ${joined}.`, open && `${open} open to join.`].filter(Boolean).join(' ') || 'None you can join now.' }
}

export function contestLine({ status, startDate, endDate, mine, tasks, canJoin, joinBy }: MyContest, today: string): string {
  const when = status === 'upcoming' ? `starts ${formatDay(startDate)}` : endDate === today ? 'ends today' : `ends ${formatDay(endDate)}`
  if (mine) return `${mine.count} of ${some(mine.total, 'task')} done, ${when}`
  return `${some(tasks.length, 'task')}, ${canJoin ? `join by ${formatDay(joinBy)}` : when}`
}

export function leavesSay({ daysOff, waiting }: Of<'leaves'>): Finding {
  const days = daysOff ? `${daysOff === 0.5 ? 'Half a day' : some(daysOff, 'day')} off this month.` : 'No days off this month.'
  return { tone: 'none', text: `${days}${waiting ? ` ${some(waiting, 'request')} waiting for an answer.` : ''}` }
}
