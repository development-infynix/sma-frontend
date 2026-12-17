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

/** "1 pt", "10 pts" */
export function pointsLabel(points: number): string {
  return `${points} pt${points === 1 ? '' : 's'}`
}
