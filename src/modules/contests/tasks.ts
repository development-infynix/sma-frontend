import type { ContestTask } from '@/api/contests'

/** `image`: the saved one, or a newly chosen one with its file. */
export type TaskRow = { key: string; id?: string; title: string; count: string; image: { url: string; file?: File } | null }

let made = 0
export const newTask = (): TaskRow => ({ key: `new-${++made}`, title: '', count: '', image: null })
export const taskRow = ({ id, title, targetQty, image }: ContestTask): TaskRow => ({ key: id, id, title, count: String(targetQty), image })

/** null: not a usable count. */
export const countOf = ({ count }: TaskRow) => (/^\d{1,4}$/.test(count.trim()) && Number(count) >= 1 ? Number(count) : null)
export const taskReady = (row: TaskRow) => row.title.trim() !== '' && countOf(row) !== null
