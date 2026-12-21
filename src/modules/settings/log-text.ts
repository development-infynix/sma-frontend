import type { LogChange, LogEntry } from '@/api/settings-log'
import type { Role } from '@/api/session'
import { menuLabel, type MenuKey } from '@/lib/menus'
import { formatTime } from './hours'

const roleNames: Record<Role, string> = {
  admin: 'admin',
  cluster: 'cluster manager',
  manager: 'salon manager',
  staff: 'staff',
  hr: 'HR',
}

const fieldNames: Record<string, string> = {
  name: 'Name',
  role: 'Role',
  username: 'Username',
  email: 'Email',
  phone: 'Phone',
  code: 'Code',
  location: 'Location',
  openTime: 'Opening time',
  closeTime: 'Closing time',
  menusOn: 'Turned on',
  menusOff: 'Turned off',
  clusterHost: 'Cluster managers can host contests',
  clusterCheck: 'Cluster managers can check contest work',
  staffJoin: 'Staff can participate in contests',
  managersJoin: 'Salon managers can participate in contests',
  managersHost: 'Salon managers can host contests',
  proofRequired: 'Proof required',
  // Contest settings from before 2026-12-19.
  photoRequired: 'Photo required',
  billRequired: 'Bill number or note required',
}

/** What happened, as one sentence. */
export function logText(entry: LogEntry): string {
  const actor = entry.byMe ? 'You' : entry.actorName
  const about = entry.subjectName ?? ''
  const them = entry.aboutMe ? (entry.byMe ? 'your own account' : 'your account') : about
  switch (entry.action) {
    case 'signed_in':
      return `${actor} signed in`
    case 'signed_out':
      return `${actor} signed out`
    case 'user_created': {
      if (entry.aboutMe) return `${actor} created your account${entry.toSalon ? ` at ${entry.toSalon}` : ''}`
      const role = entry.subjectRole ? roleNames[entry.subjectRole] : 'user'
      return `${actor} created ${role} ${about}${entry.toSalon ? ` at ${entry.toSalon}` : ''}`
    }
    case 'user_edited':
      return `${actor} edited ${them}`
    case 'user_activated':
      return `${actor} activated ${them}`
    case 'user_deactivated':
      return `${actor} deactivated ${them}`
    case 'password_changed':
      if (entry.aboutMe) return entry.byMe ? 'You changed your password' : `${actor} changed your password`
      return `${actor} changed the password of ${about}`
    case 'salon_created':
      return `${actor} created salon ${about}`
    case 'salon_edited':
      return `${actor} edited salon ${about}`
    case 'salon_deleted':
      return `${actor} deleted salon ${about}`
    case 'salon_assigned':
      return assignment(entry, actor, about)
    case 'permissions_changed':
      return `${actor} changed ${roleNames[about as Role] ?? about} menus`
    case 'contest_settings_changed':
      return `${actor} changed the contest settings`
    default:
      return `${actor} made a change`
  }
}

function assignment(entry: LogEntry, actor: string, about: string): string {
  const who = entry.aboutMe
    ? 'you'
    : `${entry.subjectRole ? roleNames[entry.subjectRole] : 'user'} ${about}`
  if (entry.fromSalon && entry.toSalon) {
    return `${actor} transferred ${who} from ${entry.fromSalon} to ${entry.toSalon}`
  }
  if (entry.toSalon) return `${actor} assigned ${who} to ${entry.toSalon}`
  return `${actor} removed ${who} from ${entry.fromSalon}`
}

/** One changed field: "Name: Asha → Asha K". */
export function changeText({ field, from, to }: LogChange): string {
  const label = fieldNames[field] ?? field
  if (field === 'menusOn' || field === 'menusOff') {
    return `${label}: ${(to ?? '').split(',').map((key) => menuLabel(key as MenuKey) ?? key).join(', ')}`
  }
  if (from === undefined && to === undefined) return `${label} changed`
  const show = (value: string | null | undefined) => {
    if (!value) return 'not set'
    if (field === 'openTime' || field === 'closeTime') return formatTime(value)
    return field === 'role' ? (roleNames[value as Role] ?? value) : value
  }
  return `${label}: ${show(from)} → ${show(to)}`
}

const zone = { timeZone: 'Asia/Kolkata' } as const

export function logDay(at: string): string {
  return new Intl.DateTimeFormat('en-GB', { ...zone, weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' }).format(new Date(at))
}

export function logTime(at: string): string {
  return formatTime(new Intl.DateTimeFormat('en-GB', { ...zone, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(new Date(at)))
}

/** Entries in the order given, under their day. */
export function groupByDay(entries: LogEntry[]): Array<{ day: string; entries: LogEntry[] }> {
  const groups: Array<{ day: string; entries: LogEntry[] }> = []
  for (const entry of entries) {
    const day = logDay(entry.at)
    const last = groups[groups.length - 1]
    if (last?.day === day) last.entries.push(entry)
    else groups.push({ day, entries: [entry] })
  }
  return groups
}
