import type { Actor, Role } from '@/api/session'

/** Every sidebar menu the admin can give a role (BR-42), in display order. */
export const MENU_KEYS = [
  'dashboard',
  'today',
  'sales',
  'notifications',
  'tasks',
  'deepclean',
  'contests',
  'history',
  'staff',
  'approvals',
  'notices',
  'records',
  'incentives',
  'checklists',
  'reports',
] as const
export type MenuKey = (typeof MENU_KEYS)[number]
/** Settings is a hard-coded admin screen and the cluster manager's salon/staff view. */
export type ScreenKey = MenuKey | 'settings'
export type ScreenPath = `/${ScreenKey}`

/** The roles whose menus can be changed. */
export const MENU_ROLES = ['cluster', 'manager', 'staff'] as const
export type MenuRole = (typeof MENU_ROLES)[number]

const labels: Record<ScreenKey, string> = {
  dashboard: 'Dashboard',
  today: 'Today',
  sales: 'Sales',
  notifications: 'Notifications',
  tasks: 'Tasks',
  deepclean: 'Deep clean',
  contests: 'Contests',
  history: 'History',
  staff: 'Staff',
  approvals: 'Approvals',
  notices: 'Notices',
  records: 'Records',
  incentives: 'Incentives',
  checklists: 'Checklists',
  reports: 'Reports',
  settings: 'Settings',
}

export function menuLabel(key: ScreenKey, role?: Role): string {
  return key === 'settings' && role === 'cluster' ? 'Salons & Staffs' : labels[key]
}

/** Menus a role may never have: staff cannot manage accounts (BR-39) or fill in the salon checklist. */
export function isLocked(role: MenuRole, key: MenuKey): boolean {
  return role === 'staff' && (key === 'staff' || key === 'checklists')
}

/** Why a menu is locked for staff. */
export function lockedReason(key: MenuKey): string {
  return key === 'checklists' ? 'The salon manager fills in the checklist.' : 'Staff cannot manage accounts.'
}

const adminScreens: ScreenKey[] = [
  'dashboard', 'sales', 'approvals', 'records', 'tasks', 'notices', 'deepclean', 'contests',
  'incentives', 'checklists', 'reports', 'settings',
]

/** The order each role's usual menus appear in; any others they are given follow. */
const usualOrder: Record<MenuRole, MenuKey[]> = {
  cluster: [
    'dashboard', 'sales', 'notifications', 'approvals', 'tasks', 'deepclean', 'notices', 'records',
    'contests', 'incentives', 'checklists', 'reports',
  ],
  manager: ['today', 'checklists', 'reports', 'sales', 'notifications', 'tasks', 'deepclean', 'contests', 'history', 'staff'],
  staff: ['reports', 'tasks', 'notifications'],
}

/** What the signed-in person's sidebar shows, in order. */
export function screensFor(actor: Actor): ScreenKey[] {
  if (actor.role === 'admin') return adminScreens
  const usual = usualOrder[actor.role]
  const fixed = actor.role === 'cluster' ? ['settings' as const] : []
  return [...new Set([...usual, ...MENU_KEYS, ...fixed])]
    .filter((key) => key === 'settings' ? actor.role === 'cluster' : actor.menus.includes(key))
}

/** Their usual starting screen, or the first one they still have. */
export function landingRoute(actor: Actor): ScreenPath {
  const screens = screensFor(actor)
  const usual = actor.role === 'staff' ? 'tasks' : actor.role === 'manager' ? 'today' : 'dashboard'
  return `/${screens.includes(usual) ? usual : (screens[0] ?? usual)}`
}

/** False only for a known screen the person does not have; the server enforces it too. */
export function mayOpen(actor: Actor, pathname: string): boolean {
  const key = pathname.replace(/^\/|\/+$/g, '')
  if (!(key in labels)) return true
  return screensFor(actor).includes(key as ScreenKey)
}
