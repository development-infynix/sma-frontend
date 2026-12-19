import { requestData } from './session'

export type PointAward = {
  id: string
  /** What gave it: 'checklist', 'approval', 'rejection', 'target', 'deepclean' or 'contest'. */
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

/** One person's awards, 100 a page; `total` counts every page. */
export type PointsHistory = { total: number; awards: PointAward[]; hasMore: boolean }
/** Ways to earn beside the checklists; points are kept while one is off. */
export type PointsApplications = {
  /** `rejection`: for a day the cluster manager rejects, its own points or custom ones. */
  approval: { on: boolean; points: number | null; rejection: { on: boolean; use: 'checklist' | 'custom'; points: number | null } }
  target: { on: boolean; points: number | null }
  /** `points` is the default; `custom`: a deep clean may be given its own instead when it is created. */
  deepClean: { on: boolean; points: number | null; custom: boolean }
  /** For each target reached, unless the contest has its own points. */
  contests: { on: boolean; points: number | null }
}
/** `points` make a star (null: no stars are given); `hike.stars` stars, a hike. */
export type StarRule = { points: number | null; hike: { on: boolean; stars: number | null } }
export type StarPerson = {
  id: string
  name: string
  role: string
  salonName: string | null
  /** Points towards the next star. */
  progress: number
  stars: number
  /** The latest ten, newest first; `points` is what that star took. */
  recent: Array<{ number: number; points: number; earnedOn: string }>
}
export type StarsView = { rule: StarRule; people: StarPerson[] }
export type PointsRules = {
  stars: StarRule
  applications: PointsApplications
  checklists: Array<{ id: string; name: string; points: number | null; items: Array<{ id: string; text: string; points: number | null }> }>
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

/** Admin: everyone; cluster and salon managers: their salons' people; staff: themselves. */
export function getStars(q = ''): Promise<StarsView> {
  return requestData<StarsView>(`/points/stars${q ? `?q=${encodeURIComponent(q)}` : ''}`)
}

/** Admin. Stars already earned stay; those now due are given at once. */
export function saveStarRule(rule: StarRule): Promise<StarsView> {
  return requestData<StarsView>('/points/stars', { method: 'PUT', body: JSON.stringify(rule) })
}

/** "1 pt", "10 pts" */
export function pointsLabel(points: number): string {
  return `${points} pt${points === 1 ? '' : 's'}`
}
