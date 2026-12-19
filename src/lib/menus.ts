import type { Actor, Role } from '@/api/session'

/** Every sidebar menu the admin can give a role (BR-42), in display order; the ones not built yet last. */
export const MENU_KEYS = [
  'sales',
  'clients',
  'calendar',
  'notices',
  'checklists',
  'reports',
  'leaves',
  'deepclean',
  'contests',
  'dashboard',
  'incentives',
] as const
export type MenuKey = (typeof MENU_KEYS)[number]

/**
 * Menus not built yet: greyed out in the sidebar and in Permissions (shown off), and their pages do
 * not open. Each role's saved setting is kept. Remove a key here once its screen is built.
 */
const DISABLED_MENUS: readonly MenuKey[] = ['dashboard']
export const isDisabledMenu = (key: string): boolean => (DISABLED_MENUS as readonly string[]).includes(key)
/** The menus in use: what Permissions counts. */
export const ACTIVE_MENU_KEYS: readonly MenuKey[] = MENU_KEYS.filter((key) => !isDisabledMenu(key))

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

/**
 * Settings is one screen, not a permission: Settings for admin, Salons & Staffs for cluster managers,
 * Staff for salon managers, each with what that role may manage (BR-39). Rewards is not a permission
 * either: admin, cluster and salon managers and staff have it (HR earns no points yet).
 */
export type ScreenKey = MenuKey | 'rewards' | 'settings'
export type ScreenPath = `/${ScreenKey}`

/** The roles whose menus can be changed. */
export const MENU_ROLES = ['cluster', 'manager', 'staff', 'hr'] as const
export type MenuRole = (typeof MENU_ROLES)[number]

const labels: Record<ScreenKey, string> = {
  dashboard: 'Dashboard',
  sales: 'Sales & targets',
  clients: 'Clients',
  calendar: 'Tasks & meetings',
  notices: 'Notices',
  deepclean: 'Deep clean',
  contests: 'Contests',
  incentives: 'Incentives',
  checklists: 'Checklists',
  reports: 'Reports',
  leaves: 'Leaves',
  rewards: 'Rewards',
  settings: 'Settings',
}

export function menuLabel(key: ScreenKey, role?: Role): string {
  if (key === 'settings' && role === 'cluster') return 'Salons & Staffs'
  if (key === 'settings' && role === 'manager') return 'Staff'
  return labels[key]
}

/** How a tab reads in the permissions drawer and the Sales tab row. */
export function tabLabel(key: SalesTab): string {
  return key === 'sales:targets' ? 'Targets' : 'Payments'
}

/**
 * Menus or tabs a role may never have: staff cannot fill in the checklist or see targets (S16); HR has Leaves only (leave-module.md L17).
 */
export function isLocked(role: MenuRole, key: PermissionKey): boolean {
  if (role === 'hr') return key !== 'leaves'
  return role === 'staff' && (key === 'checklists' || key === 'sales:targets')
}

/** Why a menu is locked for that role. */
export function lockedReason(role: MenuRole, key: PermissionKey): string {
  if (role === 'hr') return 'HR handles off days only.'
  if (key === 'checklists') return 'The salon manager fills in the checklist.'
  return 'Staff never get targets.'
}

const adminScreens: ScreenKey[] = [
  'sales', 'clients', 'calendar', 'notices', 'checklists', 'deepclean', 'contests', 'reports', 'leaves', 'rewards',
  'dashboard', 'incentives', 'settings',
]

/** The order each role's usual menus appear in; any others they are given follow. */
const usualOrder: Record<MenuRole, MenuKey[]> = {
  cluster: ['sales', 'clients', 'calendar', 'notices', 'checklists', 'deepclean', 'contests', 'reports'],
  manager: ['checklists', 'reports', 'sales', 'clients', 'calendar', 'notices', 'deepclean', 'contests'],
  staff: ['reports', 'calendar', 'notices', 'contests'],
  hr: ['leaves'],
}

/** The screens still to come sit after Rewards, just before Settings. */
const LATER: readonly MenuKey[] = ['dashboard', 'incentives']

/** A menu with tabs shows only when it is on and at least one of its tabs is. */
function hasMenu(actor: Actor, key: MenuKey): boolean {
  if (!actor.menus.includes(key)) return false
  const tabs = tabsOf(key)
  return tabs.length === 0 || tabs.some((tab) => actor.menus.includes(tab))
}

/** What the signed-in person's sidebar shows, in order, the greyed-out menus included. */
export function sidebarFor(actor: Actor): ScreenKey[] {
  if (actor.role === 'admin') return adminScreens
  const usual = usualOrder[actor.role]
  const menus = [...new Set([...usual, ...MENU_KEYS])].filter((key) => hasMenu(actor, key))
  // Someone with every menu off has no Rewards either, so "No menus" still shows.
  const screens: ScreenKey[] =
    menus.length && actor.role !== 'hr'
      ? [...menus.filter((key) => !LATER.includes(key)), 'rewards', ...menus.filter((key) => LATER.includes(key))]
      : menus
  return actor.role === 'cluster' || actor.role === 'manager' ? [...screens, 'settings'] : screens
}

/** The screens they can open. */
export function screensFor(actor: Actor): ScreenKey[] {
  return sidebarFor(actor).filter((key) => !isDisabledMenu(key))
}

/** Their usual starting screen, or the first one they still have. */
export function landingRoute(actor: Actor): ScreenPath {
  const screens = screensFor(actor)
  const usual =
    actor.role === 'staff' ? 'calendar'
    : actor.role === 'manager' ? 'checklists'
    : actor.role === 'hr' ? 'leaves'
    : 'sales'
  return `/${screens.includes(usual) ? usual : (screens[0] ?? usual)}`
}

/** False only for a known screen the person does not have; the server enforces it too. */
export function mayOpen(actor: Actor, pathname: string): boolean {
  const key = pathname.replace(/^\/|\/+$/g, '')
  if (!(key in labels)) return true
  return screensFor(actor).includes(key as ScreenKey)
}
