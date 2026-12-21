import { describe, expect, it } from 'vitest'
import type { Actor, Role } from '@/api/session'
import { landingRoute, mayOpen, menuLabel, screensFor, type PermissionKey } from './menus'

const who = (role: Role, menus: PermissionKey[] = []): Actor => ({
  id: 'x', name: 'X', role, salonIds: ['s1'], clusterSalonIds: [], menus,
})

describe('BR-42 menus', () => {
  it('lands on the usual screen, or the first one still allowed', () => {
    expect(landingRoute(who('admin'))).toBe('/dashboard')
    expect(landingRoute(who('cluster', ['calendar', 'sales', 'sales:payments']))).toBe('/dashboard')
    expect(landingRoute(who('cluster'))).toBe('/dashboard')
    expect(landingRoute(who('manager', ['checklists', 'sales']))).toBe('/dashboard')
    expect(landingRoute(who('staff', ['calendar']))).toBe('/dashboard')
    expect(landingRoute(who('hr', ['leaves']))).toBe('/leaves')
    expect(landingRoute(who('manager'))).toBe('/dashboard')
  })

  it('keeps the usual order, with other menus after', () => {
    expect(screensFor(who('manager', ['leaves', 'calendar', 'checklists']))).toEqual(['dashboard', 'checklists', 'calendar', 'leaves', 'rewards', 'settings'])
  })

  it('gives Dashboard first to everyone but HR, and to staff only with some menu', () => {
    for (const role of ['admin', 'cluster', 'manager'] as const) {
      expect(screensFor(who(role, ['leaves']))[0]).toBe('dashboard')
      expect(mayOpen(who(role), '/dashboard')).toBe(true)
    }
    expect(screensFor(who('staff', ['leaves']))[0]).toBe('dashboard')
    for (const person of [who('staff'), who('hr', ['dashboard', 'leaves'] as PermissionKey[])]) expect(mayOpen(person, '/dashboard')).toBe(false)
  })

  it('gives Rewards to everyone but HR, after the menus they have', () => {
    expect(screensFor(who('admin'))).toContain('rewards')
    for (const role of ['cluster', 'manager', 'staff'] as const) expect(mayOpen(who(role, ['calendar']), '/rewards')).toBe(true)
    expect(screensFor(who('staff', ['calendar', 'contests']))).toEqual(['dashboard', 'calendar', 'contests', 'rewards'])
    expect(mayOpen(who('hr', ['leaves']), '/rewards')).toBe(false)
    expect(screensFor(who('staff'))).toEqual([])
  })

  it('is one Settings menu, named for each role that has it', () => {
    expect((['admin', 'cluster', 'manager'] as const).map((role) => menuLabel('settings', role))).toEqual(['Settings', 'Salons & Staffs', 'Staff'])
    for (const role of ['admin', 'cluster', 'manager'] as const) {
      expect(screensFor(who(role, ['sales'])).filter((key) => key === 'settings')).toHaveLength(1)
    }
    for (const role of ['staff', 'hr'] as const) expect(mayOpen(who(role, ['leaves']), '/settings')).toBe(false)
  })

  it('gives cluster managers the fixed Settings view without a salons permission', () => {
    const cluster = who('cluster', ['sales'])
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
