import type { ComponentType } from 'react'
import {
  MdDelete,
  MdEdit,
  MdLockOpen,
  MdLogin,
  MdLogout,
  MdPersonAdd,
  MdPersonOff,
  MdPersonOutline,
  MdStorefront,
  MdSwapHoriz,
  MdVpnKey,
} from 'react-icons/md'
import type { LogAction } from '@/api/settings-log'

type Tone = 'plain' | 'good' | 'warn' | 'bad'
type Icon = ComponentType<{ size?: number; 'aria-hidden'?: 'true' }>

const icons: Record<LogAction, [Icon, Tone]> = {
  signed_in: [MdLogin, 'plain'],
  signed_out: [MdLogout, 'plain'],
  user_created: [MdPersonAdd, 'good'],
  user_edited: [MdEdit, 'plain'],
  user_activated: [MdPersonOutline, 'good'],
  user_deactivated: [MdPersonOff, 'bad'],
  password_changed: [MdVpnKey, 'warn'],
  salon_created: [MdStorefront, 'good'],
  salon_edited: [MdEdit, 'plain'],
  salon_deleted: [MdDelete, 'bad'],
  salon_assigned: [MdSwapHoriz, 'warn'],
  permissions_changed: [MdLockOpen, 'warn'],
  contest_settings_changed: [MdEdit, 'plain'],
}

/** The icon at the start of a log card; its sentence says the same in words. */
export function LogIcon({ action }: { action: LogAction }) {
  const [Icon, tone] = icons[action] ?? icons.user_edited
  return (
    <span className="log-card__icon" data-tone={tone} aria-hidden="true">
      <Icon aria-hidden="true" size={18} />
    </span>
  )
}
