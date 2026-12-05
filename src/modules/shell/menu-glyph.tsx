import type { ComponentType } from 'react'
import { BiSolidStore, BiTask } from 'react-icons/bi'
import { FaClipboardList, FaFolderOpen, FaListUl } from 'react-icons/fa'
import { GiBroom } from 'react-icons/gi'
import {
  MdCampaign,
  MdEmojiEvents,
  MdGroups,
  MdHistory,
  MdNotifications,
  MdRedeem,
  MdSettings,
  MdSpaceDashboard,
  MdToday,
} from 'react-icons/md'
import { SiMoneygram, SiTicktick } from 'react-icons/si'
import type { ScreenKey } from '@/lib/menus'

type NavIcon = ComponentType<{
  size?: number
  className?: string
  'aria-hidden'?: boolean | 'true' | 'false'
}>

/**
 * Icons come from several libraries that pad their artwork differently, so one
 * `size` renders visibly different shapes (12px to 18px). `scale` evens them out:
 * each value is 14.5px divided by the icon's measured visible size at 18px
 * (the square root of its width times its height). Re-measure when swapping an icon.
 */
type NavIconSpec = { icon: NavIcon; scale: number }

const icons: Record<ScreenKey, NavIconSpec> = {
  dashboard: { icon: MdSpaceDashboard, scale: 1.07 },
  today: { icon: MdToday, scale: 1.02 },
  sales: { icon: SiMoneygram, scale: 0.81 },
  notifications: { icon: MdNotifications, scale: 1.1 },
  tasks: { icon: BiTask, scale: 1.02 },
  deepclean: { icon: GiBroom, scale: 1 },
  contests: { icon: MdEmojiEvents, scale: 1.07 },
  history: { icon: MdHistory, scale: 0.99 },
  approvals: { icon: SiTicktick, scale: 0.81 },
  notices: { icon: MdCampaign, scale: 1.08 },
  records: { icon: FaFolderOpen, scale: 0.99 },
  incentives: { icon: MdRedeem, scale: 0.99 },
  salons: { icon: BiSolidStore, scale: 0.99 },
  staff: { icon: MdGroups, scale: 1 },
  checklists: { icon: FaListUl, scale: 0.9 },
  reports: { icon: FaClipboardList, scale: 0.9 },
  settings: { icon: MdSettings, scale: 1.02 },
}

/** A menu's icon at its optically corrected size. */
export function MenuGlyph({ menu, size }: { menu: ScreenKey; size: number }) {
  const { icon: Icon, scale } = icons[menu]
  return <Icon aria-hidden="true" size={Math.round(size * scale * 10) / 10} />
}
