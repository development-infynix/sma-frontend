/** Reading a client spreadsheet in the browser (clients-module.md §2.4); the file is never uploaded. */
import { CLIENT_BATCH, type ClientInput } from '@/api/clients'

/** The most data rows one file may hold (clients-module.md §2.4). */
export const MAX_ROWS = 500
/** A batch closes early at this many bytes of JSON, half the server's 1 MB body limit. */
export const MAX_BATCH_BYTES = 512 * 1024
export const NONE = '__none__'

export type Sheet = { fileName: string; headers: string[]; rows: string[][] }
export type Match = { name: string; phone: string; email: string }

/** Reads the first sheet of an .xlsx, .xls or .csv: first row as headings, blank rows dropped. */
export async function readSheet(file: File): Promise<Sheet> {
  const XLSX = await import('xlsx')
  const book = XLSX.read(await file.arrayBuffer(), { type: 'array' })
  const first = book.SheetNames[0]
  if (!first) throw new Error('This file has no sheets.')
  const grid = XLSX.utils.sheet_to_json<unknown[]>(book.Sheets[first]!, { header: 1, defval: '', raw: false, blankrows: false })
  const cell = (value: unknown) => (value === null || value === undefined ? '' : String(value).trim())
  const width = Math.max(0, ...grid.map((r) => r.length))
  const seen = new Map<string, number>()
  const headers = Array.from({ length: width }, (_, i) => {
    const base = cell(grid[0]?.[i]) || `Column ${i + 1}`
    const count = (seen.get(base.toLowerCase()) ?? 0) + 1
    seen.set(base.toLowerCase(), count)
    return count > 1 ? `${base} (${count})` : base
  })
  const rows = grid
    .slice(1)
    .map((r) => headers.map((_, i) => cell(r[i])))
    .filter((r) => r.some(Boolean))
  return { fileName: file.name, headers, rows }
}

/** Common headings, picked for the user on the Match step. */
export function guessMatch(headers: string[]): Match {
  const find = (pattern: RegExp, taken: string[] = []) => headers.find((h) => pattern.test(h) && !taken.includes(h)) ?? NONE
  const email = find(/e-?mail/i)
  const phone = find(/phone|mobile|whats ?app|contact|number|cell/i, [email])
  const name = find(/name|client|customer/i, [email, phone])
  return { name, phone, email }
}

/** One spreadsheet row as the server takes it: the matched columns, and the other ticked ones as custom fields. */
export function toClientRow(sheet: Sheet, row: string[], match: Match, kept: string[]): ClientInput {
  const at = (header: string) => (header === NONE ? '' : (row[sheet.headers.indexOf(header)] ?? ''))
  const matched = new Set([match.name, match.phone, match.email])
  const customFields = Object.fromEntries(
    kept.filter((h) => !matched.has(h)).map((h) => [h, at(h)]).filter(([, value]) => value),
  )
  return { name: at(match.name), phone: at(match.phone), email: at(match.email), customFields }
}

/** Splits rows into batches of at most 100 rows and 512 KB each. */
export function batches(rows: ClientInput[]): ClientInput[][] {
  const out: ClientInput[][] = []
  let current: ClientInput[] = []
  let bytes = 0
  for (const r of rows) {
    const size = JSON.stringify(r).length + 1
    if (current.length && (current.length >= CLIENT_BATCH || bytes + size > MAX_BATCH_BYTES)) {
      out.push(current)
      current = []
      bytes = 0
    }
    current.push(r)
    bytes += size
  }
  if (current.length) out.push(current)
  return out
}
