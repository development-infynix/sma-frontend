import { requestData } from './session'

export type PointAward = {
  id: string
  /** What gave it: 'checklist' for now; contests next. */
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

export type PointsPerson = { id: string; name: string; role: string; salonNames: string[]; points: number; awards: number }
/** The people of the reader's salons, most points first, and the points given at each salon. */
export type PointsPeople = { month: string; total: number; people: PointsPerson[]; salons: Array<{ id: string; name: string; points: number }> }
export type PointsRules = {
  checklists: Array<{ id: string; name: string; points: number | null; items: Array<{ id: string; text: string; points: number | null }> }>
}

/** Admin, cluster and salon managers. */
export function getPointsPeople(month: string): Promise<PointsPeople> {
  return requestData<PointsPeople>(`/points/people?month=${month}`)
}

export function getPersonPoints(userId: string, month: string): Promise<PointsMonth & { person: PointsPerson }> {
  return requestData(`/points/people/${userId}?month=${month}`)
}

/** What gives points, as set now. */
export function getPointsRules(): Promise<PointsRules> {
  return requestData<PointsRules>('/points/rules')
}

/** "1 pt", "10 pts" */
export function pointsLabel(points: number): string {
  return `${points} pt${points === 1 ? '' : 's'}`
}
