import { Button } from '@ui-sdk/react/button'
import { Menu, MenuContent, MenuItem, MenuTrigger } from '@ui-sdk/react/menu'
import { Plus } from 'lucide-react'
import type { EventType } from '@/api/calendar'
import type { Role } from '@/api/session'

const NEW_LABEL: Record<EventType, string> = { task: 'New task', meeting: 'New meeting', announcement: 'Post notice' }

/** One thing the dashboard can start: its label, and what pressing it opens. */
export type MakeOption = { label: string; type?: EventType; onPick: () => void }

/**
 * One "+ Create" button on the dashboard bar: it opens a menu of only the options it is given, so
 * the menus and the role decide what is listed. One thing to make skips the menu and is the button.
 */
export function MakeMenu({ options }: { options: MakeOption[] }) {
  if (options.length === 0) return null
  if (options.length === 1) {
    const only = options[0]!
    return (
      <div className="dash-make">
        <Make label={only.label} onClick={only.onPick} />
      </div>
    )
  }
  return (
    <div className="dash-make">
      <Menu>
        <MenuTrigger className="btn" data-variant="primary" type="button" aria-label="Create" title="Create">
          <Plus aria-hidden="true" size={16} />
          Create
        </MenuTrigger>
        <MenuContent className="calendar-new-menu dash-create-menu" align="end" sideOffset={6}>
          {options.map((option) => (
            <MenuItem key={option.label} value={option.label} onSelect={option.onPick}>
              {option.type && <span className="calendar-dot" data-type={option.type} aria-hidden="true" />}
              {option.label}
            </MenuItem>
          ))}
        </MenuContent>
      </Menu>
    </div>
  )
}

/** What they may start: tasks and meetings with Calendar, notices with Notices; staff start tasks only. */
export function makeOptions(
  events: boolean,
  notices: boolean,
  role: Role | undefined,
  onMake: (type: EventType) => void,
): MakeOption[] {
  const staff = role === 'staff'
  const types: EventType[] = []
  if (events) types.push('task')
  if (events && !staff) types.push('meeting')
  if (notices && !staff) types.push('announcement')
  return types.map((type) => ({ label: NEW_LABEL[type], type, onPick: () => onMake(type) }))
}

/** The bar's "+ Create" menu, of what these menus and this role allow. */
export function MakeButtons({
  events,
  notices,
  role,
  onMake,
}: {
  events: boolean
  notices: boolean
  role?: Role
  onMake: (type: EventType) => void
}) {
  return <MakeMenu options={makeOptions(events, notices, role, onMake)} />
}

export function Make({ label, onClick }: { label: string; onClick: () => void }) {
  return (
    <Button className="btn" data-variant="primary" type="button" onClick={onClick}>
      <Plus aria-hidden="true" size={16} />
      {label}
    </Button>
  )
}