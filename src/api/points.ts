import { requestData } from './session'

export type PointAward = {
  id: string
  /** What gave it: 'checklist', 'approval', 'rejection' or 'target'; contests next. */
  source: string
  label: string
  points: number
  earnedOn: string
  salonName: string | null
}

export type PointsMonth = { month: string; total: number; awards: PointAward[] }

/** The signed-in person's points in a month (YYYY-MM, default this one). Everyone but admin. */
export function getMyPoints(month?: string): Promise<PointsMonth> {
  return requestData<PointsMonth>(`/points/mine${month ? `?month=${month}` : ''}`)
}

/** A month at the reader's salons: the Analytics tab's figures and charts. */
export type PointsInsights = {
  month: string
  total: number
  /** The month before; up to the same day while `month` is still running. */
  previousTotal: number
  /** People who earned any, out of everyone there. */
  earning: number
  people: number
  /** Submitted salon days not finally approved yet: what they will give, and how many are with whom. */
  waiting: { points: number; cluster: number; admin: number }
  /** Salon days that give nothing, and what they would have given. */
  missed: { points: number; rejected: number; unfinished: number; expired: number }
  /** Days with points only, oldest first. */
  days: Array<{ date: string; points: number }>
  /** `people`: its staff and manager. */
  salons: Array<{ id: string; name: string; points: number; people: number }>
  sources: Array<{ source: string; label: string; points: number }>
  /** The five with the most points. */
  top: Array<{ id: string; name: string; role: string; points: number }>
}
/** One person's awards, 100 a page; `total` counts every page. */
export type PointsHistory = { total: number; awards: PointAward[]; hasMore: boolean }
/** Ways to earn beside the checklists; points are kept while one is off. */
export type PointsApplications = {
  /** `rejection`: for a day the cluster manager rejects, its own points or custom ones. */
  approval: { on: boolean; points: number | null; rejection: { on: boolean; use: 'checklist' | 'custom'; points: number | null } }
  target: { on: boolean; points: number | null }
  /** `custom`: each deep clean event has its own points, set when it is created; `points` is then not used. */
  deepClean: { on: boolean; points: number | null; custom: boolean }
}
export type PointsRules = {
  applications: PointsApplications
  checklists: Array<{ id: string; name: string; points: number | null; items: Array<{ id: string; text: string; points: number | null }> }>
}

/** Admin, cluster and salon managers. */
export function getPointsInsights(month: string): Promise<PointsInsights> {
  return requestData<PointsInsights>(`/points/insights?month=${month}`)
}

/** Every month's awards, or one month's (YYYY-MM). */
export function getPointsHistory(userId: string, page: number, month: string | null): Promise<PointsHistory> {
  return requestData<PointsHistory>(`/points/people/${userId}?page=${page}${month ? `&month=${month}` : ''}`)
}

/** What gives points, as set now. */
export function getPointsRules(): Promise<PointsRules> {
  return requestData<PointsRules>('/points/rules')
}

/** Admin. */
export function savePointsApplications(applications: PointsApplications): Promise<PointsApplications> {
  return requestData<PointsApplications>('/points/applications', { method: 'PUT', body: JSON.stringify(applications) })
}

/** "1 pt", "10 pts" */
export function pointsLabel(points: number): string {
  return `${points} pt${points === 1 ? '' : 's'}`
}
