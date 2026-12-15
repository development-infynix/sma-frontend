import { useEffect, useState } from 'react'
import { Button } from '@ui-sdk/react/button'
import { Input } from '@ui-sdk/react/input'
import { Check, X } from 'lucide-react'
import { calendarPeople, type PickPerson } from '@/api/calendar'
import { ApiError } from '@/api/session'
import { roleName } from './labels'

type Picked = { id: string; name: string }

/**
 * Picks people the server says the caller may pick (§2.8 people): one assignee for a task, or
 * several members for a meeting. Search runs on the server; chosen people show as chips.
 */
export function PeoplePicker({
  purpose,
  label,
  value,
  onChange,
  disabled = false,
  multiple = purpose === 'meeting',
}: {
  purpose: 'task' | 'meeting'
  label: string
  value: Picked[]
  onChange: (people: Picked[]) => void
  disabled?: boolean
  /** Several people (a meeting's members, or a new task for several people, one task each). */
  multiple?: boolean
}) {
  const [query, setQuery] = useState('')
  const [people, setPeople] = useState<PickPerson[]>([])
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let alive = true
    const timer = window.setTimeout(() => {
      calendarPeople({ purpose, q: query, limit: 8 }).then(
        (rows) => {
          if (!alive) return
          setPeople(rows)
          setError(null)
        },
        (caught) => alive && setError(caught instanceof ApiError ? caught.message : 'Could not load people'),
      )
    }, query ? 200 : 0)
    return () => {
      alive = false
      window.clearTimeout(timer)
    }
  }, [purpose, query])

  const chosen = new Set(value.map((person) => person.id))
  function toggle(person: PickPerson) {
    if (!multiple) {
      onChange([{ id: person.id, name: person.name }])
      return
    }
    onChange(chosen.has(person.id)
      ? value.filter((picked) => picked.id !== person.id)
      : [...value, { id: person.id, name: person.name }])
  }

  return (
    <fieldset className="people-picker" disabled={disabled}>
      <legend>{label}</legend>
      {value.length > 0 && (
        <ul className="people-picker__chips" aria-label={multiple ? 'Chosen people' : 'Chosen person'}>
          {value.map((person) => (
            <li key={person.id}>
              <span>{person.name}</span>
              <button
                type="button"
                className="people-picker__remove"
                aria-label={`Remove ${person.name}`}
                onClick={() => onChange(value.filter((picked) => picked.id !== person.id))}
              >
                <X aria-hidden="true" size={14} />
              </button>
            </li>
          ))}
        </ul>
      )}
      <Input
        aria-label={`Search ${label.toLowerCase()}`}
        placeholder="Search by name, salon or email"
        value={query}
        maxLength={80}
        onValueChange={(next) => setQuery(String(next))}
      />
      {error && <p className="user-form__error" role="alert">{error}</p>}
      <ul className="people-picker__list">
        {people.map((person) => (
          <li key={person.id}>
            <Button
              type="button"
              className="people-picker__option"
              aria-pressed={chosen.has(person.id)}
              onClick={() => toggle(person)}
            >
              <span className="people-picker__check" data-checked={chosen.has(person.id) || undefined}>
                {chosen.has(person.id) && <Check aria-hidden="true" size={14} strokeWidth={3} />}
              </span>
              <span className="people-picker__copy">
                <span>{person.name}</span>
                <small>{roleName(person.role)}{person.salonName ? ` · ${person.salonName}` : ''}</small>
                {person.email && <small className="people-picker__email">{person.email}</small>}
              </span>
            </Button>
          </li>
        ))}
        {!people.length && !error && <li className="people-picker__empty">Nobody matches.</li>}
      </ul>
    </fieldset>
  )
}
