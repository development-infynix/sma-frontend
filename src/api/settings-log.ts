import { requestData, type Role } from './session'

export type LogAction =
  | 'signed_in'
  | 'signed_out'
  | 'user_created'
  | 'user_edited'
  | 'user_activated'
  | 'user_deactivated'
  | 'password_changed'
  | 'salon_created'
  | 'salon_edited'
  | 'salon_deleted'
  | 'salon_assigned'
  | 'permissions_changed'
  | 'contest_settings_changed'

/** A changed field; emails and phones come without their values. */
export type LogChange = { field: string; from?: string | null; to?: string | null }

export type LogEntry = {
  id: string
  /** ISO time. */
  at: string
  action: LogAction
  actorName: string
  actorRole: Role
  subjectName: string | null
  subjectRole: Role | null
  fromSalon: string | null
  toSalon: string | null
  changes: LogChange[]
  byMe: boolean
  aboutMe: boolean
}

export type LogPage = { items: LogEntry[]; nextBefore: string | null }

/** GET /settings/logs, newest first; the server limits it to what the caller may see (BR-41). */
export function listSettingsLog(before?: string): Promise<LogPage> {
  return requestData<LogPage>(before ? `/settings/logs?before=${before}` : '/settings/logs')
}
