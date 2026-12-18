import { describe, expect, it } from 'vitest'
import type { Actor, Role } from '@/api/session'
import { landingRoute, mayOpen, menuLabel, screensFor, sidebarFor, type MenuKey, type PermissionKey } from './menus'

const who = (role: Role, menus: PermissionKey[] = []): Actor => ({
  id: 'x', name: 'X', role, salonIds: ['s1'], clusterSalonIds: [], menus,
})

describe('BR-42 menus', () => {
  it('lands on the usual screen, or the first one still allowed', () => {
    expect(landingRoute(who('admin'))).toBe('/sales')
    expect(landingRoute(who('cluster', ['dashboard', 'calendar', 'sales', 'sales:payments']))).toBe('/sales')
    expect(landingRoute(who('cluster', ['dashboard', 'calendar']))).toBe('/calendar')
    expect(landingRoute(who('manager', ['checklists', 'sales']))).toBe('/checklists')
    expect(landingRoute(who('staff', ['calendar']))).toBe('/calendar')
    expect(landingRoute(who('manager', ['dashboard', 'calendar']))).toBe('/calendar')
    expect(landingRoute(who('staff', ['clients']))).toBe('/clients')
  })

  it('keeps the usual order, with other menus after', () => {
    expect(screensFor(who('manager', ['leaves', 'calendar', 'checklists']))).toEqual(['checklists', 'calendar', 'leaves', 'rewards', 'settings'])
  })

  it('keeps the menus not built yet in the sidebar, but opens them for no one', () => {
    for (const key of ['dashboard', 'deepclean', 'contests'] as const) {
      for (const person of [who('admin'), who('cluster', [key, 'sales', 'reports'])]) {
        expect(sidebarFor(person)).toContain(key)
        expect(screensFor(person)).not.toContain(key)
        expect(mayOpen(person, `/${key}`)).toBe(false)
      }
    }
  })

  it('puts the menus not built yet last, just before Settings', () => {
    const tail = ['dashboard', 'deepclean', 'contests', 'incentives', 'settings']
    expect(sidebarFor(who('admin')).slice(-5)).toEqual(tail)
    const menus: MenuKey[] = ['contests', 'incentives', 'deepclean', 'leaves', 'calendar', 'dashboard']
    for (const role of ['cluster', 'manager'] as const) expect(sidebarFor(who(role, menus)).slice(-5)).toEqual(tail)
    expect(sidebarFor(who('staff', menus)).slice(-4)).toEqual(tail.slice(0, 4))
  })

  it('gives Rewards to everyone but HR, after the menus they have', () => {
    expect(screensFor(who('admin'))).toContain('rewards')
    for (const role of ['cluster', 'manager', 'staff'] as const) expect(mayOpen(who(role, ['calendar']), '/rewards')).toBe(true)
    expect(screensFor(who('staff', ['calendar', 'incentives']))).toEqual(['calendar', 'rewards', 'incentives'])
    expect(mayOpen(who('hr', ['leaves']), '/rewards')).toBe(false)
    expect(sidebarFor(who('staff'))).toEqual([])
  })

  it('is one Settings menu, named for each role that has it', () => {
    expect((['admin', 'cluster', 'manager'] as const).map((role) => menuLabel('settings', role))).toEqual(['Settings', 'Salons & Staffs', 'Staff'])
    for (const role of ['admin', 'cluster', 'manager'] as const) {
      expect(screensFor(who(role, ['sales'])).filter((key) => key === 'settings')).toHaveLength(1)
    }
    for (const role of ['staff', 'hr'] as const) expect(mayOpen(who(role, ['leaves']), '/settings')).toBe(false)
  })

  it('gives cluster managers the fixed Settings view without a salons permission', () => {
    const cluster = who('cluster', ['dashboard'])
    expect(screensFor(cluster)).toContain('settings')
    expect(menuLabel('settings', 'cluster')).toBe('Salons & Staffs')
    expect(mayOpen(cluster, '/settings')).toBe(true)
  })

  it('opens only allowed screens', () => {
    const manager = who('manager', ['calendar'])
    expect(mayOpen(manager, '/calendar/')).toBe(true)
    expect(mayOpen(manager, '/sales')).toBe(false)
    expect(mayOpen(manager, '/settings')).toBe(true)
    expect(mayOpen(manager, '/unknown')).toBe(true)
    expect(mayOpen(who('admin'), '/settings')).toBe(true)
  })
})
