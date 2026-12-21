import { Button } from '@ui-sdk/react/button'
import { Plus } from 'lucide-react'
import type { EventType } from '@/api/calendar'

/** Starts a task, a meeting or a notice from the dashboard's bar; those of a menu they do not have are left out. */
export function MakeButtons({ events, notices, onMake }: { events: boolean; notices: boolean; onMake: (type: EventType) => void }) {
  if (!events && !notices) return null
  return (
    <div className="dash-make">
      {events && <Make label="New task" onClick={() => onMake('task')} />}
      {events && <Make label="New meeting" onClick={() => onMake('meeting')} />}
      {notices && <Make label="Post notice" onClick={() => onMake('announcement')} />}
    </div>
  )
}

export function Make({ label, onClick }: { label: string; onClick: () => void }) {
  return (
    <Button className="btn" data-variant="primary" type="button" onClick={onClick}>
      <Plus aria-hidden="true" size={16} />
      {label}
    </Button>
  )
}
