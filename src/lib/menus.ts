import type { Actor, Role } from '@/api/session'

/** Every sidebar menu the admin can give a role (BR-42), in display order. */
export const MENU_KEYS = [
  'dashboard',
  'sales',
  'clients',
  'calendar',
  'deepclean',
  'contests',
  'history',
  'staff',
  'approvals',
  'incentives',
  'checklists',
  'reports',
  'leaves',
] as const
export type MenuKey = (typeof MENU_KEYS)[number]

/** A menu's tabs, granted separately (sales-module.md §2.4). A tab is only held with its menu. */
export const SALES_TABS = ['sales:targets', 'sales:payments'] as const
export type SalesTab = (typeof SALES_TABS)[number]
export type PermissionKey = MenuKey | SalesTab
export const TAB_KEYS: Partial<Record<MenuKey, readonly SalesTab[]>> = { sales: SALES_TABS }
/** Everything the admin can switch: the menus, then their tabs. */
export const PERMISSION_KEYS: readonly PermissionKey[] = [...MENU_KEYS, ...SALES_TABS]

export function isTabKey(key: string): key is SalesTab {
  return (SALES_TABS as readonly string[]).includes(key)
}

export function tabsOf(key: MenuKey): readonly SalesTab[] {
  return TAB_KEYS[key] ?? []
}

/** Settings is a hard-coded admin screen and the cluster manager's salon/staff view. */
export type ScreenKey = MenuKey | 'settings'
export type ScreenPath = `/${ScreenKey}`

/** The roles whose menus can be changed. */
export const MENU_ROLES = ['cluster', 'manager', 'staff', 'hr'] as const
export type MenuRole = (typeof MENU_ROLES)[number]

const labels: Record<ScreenKey, string> = {
  dashboard: 'Dashboard',
  sales: 'Sales',
  clients: 'Clients',
  calendar: 'Calendar',
  deepclean: 'Deep clean',
  contests: 'Contests',
  history: 'History',
  staff: 'Staff',
  approvals: 'Approvals',
  incentives: 'Incentives',
  checklists: 'Checklists',
  reports: 'Reports',
  leaves: 'Off days',
  settings: 'Settings',
}

export function menuLabel(key: ScreenKey, role?: Role): string {
  return key === 'settings' && role === 'cluster' ? 'Salons & Staffs' : labels[key]
}

/** How a tab reads in the permissions drawer and the Sales tab row. */
export function tabLabel(key: SalesTab): string {
  return key === 'sales:targets' ? 'Targets' : 'Payments'
}

/**
 * Menus or tabs a role may never have: staff cannot manage accounts (BR-39), fill in the checklist,
 * or see targets (S16); HR has Leaves only (leave-module.md L17).
 */
export function isLocked(role: MenuRole, key: PermissionKey): boolean {
  if (role === 'hr') return key !== 'leaves'
  return role === 'staff' && (key === 'staff' || key === 'checklists' || key === 'sales:targets')
}

/** Why a menu is locked for that role. */
export function lockedReason(role: MenuRole, key: PermissionKey): string {
  if (role === 'hr') return 'HR handles off days only.'
  if (key === 'checklists') return 'The salon manager fills in the checklist.'
  if (key === 'sales:targets') return 'Staff never get targets.'
  return 'Staff cannot manage accounts.'
}

const adminScreens: ScreenKey[] = [
  'dashboard', 'sales', 'clients', 'approvals', 'calendar', 'deepclean', 'contests',
  'incentives', 'checklists', 'reports', 'leaves', 'settings',
]

/** The order each role's usual menus appear in; any others they are given follow. */
const usualOrder: Record<MenuRole, MenuKey[]> = {
  cluster: [
    'dashboard', 'sales', 'clients', 'approvals', 'calendar', 'deepclean',
    'contests', 'incentives', 'checklists', 'reports',
  ],
  manager: ['checklists', 'reports', 'sales', 'clients', 'calendar', 'deepclean', 'contests', 'history', 'staff'],
  staff: ['reports', 'calendar'],
  hr: ['leaves'],
}

/** A menu with tabs shows only when it is on and at least one of its tabs is. */
function hasMenu(actor: Actor, key: MenuKey): boolean {
  if (!actor.menus.includes(key)) return false
  const tabs = tabsOf(key)
  return tabs.length === 0 || tabs.some((tab) => actor.menus.includes(tab))
}

/** What the signed-in person's sidebar shows, in order. */
export function screensFor(actor: Actor): ScreenKey[] {
  if (actor.role === 'admin') return adminScreens
  const usual = usualOrder[actor.role]
  const fixed = actor.role === 'cluster' ? ['settings' as const] : []
  return [...new Set([...usual, ...MENU_KEYS, ...fixed])]
    .filter((key) => key === 'settings' ? actor.role === 'cluster' : hasMenu(actor, key))
}

/** Their usual starting screen, or the first one they still have. */
export function landingRoute(actor: Actor): ScreenPath {
  const screens = screensFor(actor)
  const usual =
    actor.role === 'staff' ? 'calendar'
    : actor.role === 'manager' ? 'checklists'
    : actor.role === 'hr' ? 'leaves'
    : 'dashboard'
  return `/${screens.includes(usual) ? usual : (screens[0] ?? usual)}`
}

/** False only for a known screen the person does not have; the server enforces it too. */
export function mayOpen(actor: Actor, pathname: string): boolean {
  const key = pathname.replace(/^\/|\/+$/g, '')
  if (!(key in labels)) return true
  return screensFor(actor).includes(key as ScreenKey)
}
