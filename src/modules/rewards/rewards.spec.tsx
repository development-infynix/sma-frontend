import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { PointAward, PointsPerson } from '@/api/points'
import type { Actor, Role } from '@/api/session'
import { indiaMonth } from '@/modules/sales/labels'
import { RewardsPage } from './rewards-page'

const api = vi.hoisted(() => ({ getMyPoints: vi.fn(), getPointsPeople: vi.fn(), getPersonPoints: vi.fn(), getPointsRules: vi.fn() }))
vi.mock('@/api/points', async (importOriginal) => ({ ...(await importOriginal<typeof import('@/api/points')>()), ...api }))

const month = indiaMonth()
const actor = (role: Role): Actor => ({ id: 'me', name: 'Me', role, salonIds: ['s1', 's2'], clusterSalonIds: [], menus: [] })
const award = (id: string, label: string, points: number, day: string): PointAward => ({ id, source: 'checklist', label, points, earnedOn: `${month}-${day}`, salonName: 'Kakkattil' })
const awards = [award('1', 'Grooming', 90, '17'), award('2', 'Hygiene', 10, '17'), award('3', 'Grooming', 90, '16')]
const person = (id: string, name: string, points: number, role = 'staff'): PointsPerson => ({ id, name, role, salonNames: ['Kakkattil'], points, awards: points ? 1 : 0 })
const people = [person('a', 'Akhil Raj', 90, 'manager'), person('s', 'Soumya Haridas', 90), person('t', 'Tinu Abraham', 40), person('v', 'Vandana Murali', 0)]

beforeEach(() => {
  vi.clearAllMocks()
  localStorage.clear()
  api.getMyPoints.mockResolvedValue({ month, total: 190, awards })
  api.getPointsPeople.mockResolvedValue({ month, total: 220, people, salons: [{ id: 's1', name: 'Kakkattil', points: 220 }, { id: 's2', name: 'Vatakara', points: 0 }] })
  api.getPersonPoints.mockResolvedValue({ month, total: 90, awards: [awards[0]], person: people[1] })
  api.getPointsRules.mockResolvedValue({
    checklists: [
      { id: 'l1', name: 'Grooming', points: 90, items: [{ id: 'i1', text: 'Clean uniform', points: 90 }, { id: 'i2', text: 'Name badge', points: null }] },
      { id: 'l2', name: 'Closing checklist', points: null, items: [{ id: 'i3', text: 'Lights off', points: null }] },
    ],
  })
})

describe('Rewards', () => {
  it.each([
    ['admin', ['People', 'How to earn']],
    ['cluster', ['My points', 'People', 'How to earn']],
    ['manager', ['My points', 'People', 'How to earn']],
    ['staff', ['My points', 'How to earn']],
  ] as const)('gives %s their tabs', (role, tabs) => {
    render(<RewardsPage actor={actor(role)} />)
    expect(screen.getAllByRole('tab').map((tab) => tab.textContent)).toEqual(tabs)
  })

  it('shows staff their total, what gave it, and the awards by day', async () => {
    render(<RewardsPage actor={actor('staff')} />)
    expect(await screen.findByText('190')).toBeTruthy()
    expect(api.getMyPoints).toHaveBeenCalledWith(month)
    expect(screen.getByText('Earned on 2 days')).toBeTruthy()
    const sources = within(screen.getByRole('region', { name: 'Where they came from' }))
    expect(sources.getAllByRole('listitem').map((row) => row.textContent)).toEqual(['Grooming180', 'Hygiene10'])
    expect(screen.getByText('100 pts')).toBeTruthy() // the 17th's two awards
    expect(api.getPointsPeople).not.toHaveBeenCalled()
  })

  it('ranks people (equal points share a place) and opens one person’s awards', async () => {
    const user = userEvent.setup()
    render(<RewardsPage actor={actor('admin')} />)
    const list = within(await screen.findByRole('list', { name: 'People by points' }))
    const rows = list.getAllByRole('button')
    expect(rows.map((row) => row.querySelector('.reward-person__place')?.textContent)).toEqual(['1', '1', '3', '–'])
    expect(screen.getByText('3 of 4 people have points')).toBeTruthy()
    await user.click(rows[1]!)
    const drawer = within(await screen.findByRole('dialog'))
    expect(api.getPersonPoints).toHaveBeenCalledWith('s', month)
    expect(await drawer.findByText('Grooming')).toBeTruthy()
  })

  it('lists what gives points; only admin sees which checklists have none', async () => {
    const user = userEvent.setup()
    const view = render(<RewardsPage actor={actor('admin')} />)
    await user.click(screen.getByRole('tab', { name: 'How to earn' }))
    expect(await screen.findByText('90 pts a day')).toBeTruthy()
    expect(screen.queryByText('Name badge')).toBeNull()
    expect(screen.getByText(/No points set: Closing checklist/)).toBeTruthy()
    view.unmount()
    render(<RewardsPage actor={actor('staff')} />)
    await user.click(screen.getByRole('tab', { name: 'How to earn' }))
    expect(await screen.findByText('Clean uniform')).toBeTruthy()
    expect(screen.queryByText(/No points set/)).toBeNull()
  })
})
