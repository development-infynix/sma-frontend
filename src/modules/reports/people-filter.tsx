import { useEffect, useState } from 'react'
import { Check } from 'lucide-react'
import { Button } from '@ui-sdk/react/button'
import { MdGroups } from 'react-icons/md'
import { listReportPeople, type ReportPerson } from '@/api/reports'
import { ApiError } from '@/api/session'
import { ReportFilter } from './report-filter'

export function PeopleFilter({
  selected,
  onChange,
  selectedName,
}: {
  selected: string | null
  onChange: (id: string | null) => void
  selectedName?: string
}) {
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState('')
  const [people, setPeople] = useState<ReportPerson[]>([])
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!open) return
    let alive = true
    listReportPeople({ q: query, limit: 20, selected: selected ?? undefined }).then(
      (rows) => alive && setPeople(rows),
      (caught) => alive && setError(caught instanceof ApiError ? caught.message : 'Could not load people'),
    )
    return () => { alive = false }
  }, [open, query, selected])

  return (
    <ReportFilter
      icon={<MdGroups aria-hidden="true" size={18} />}
      label="People"
      selectedName={selectedName}
      open={open}
      onOpenChange={setOpen}
      query={query}
      onQueryChange={setQuery}
      searchLabel="Search people"
      error={error}
    >
      <Button
        className="reports-filter__option"
        data-selected={selected === null || undefined}
        onClick={() => { onChange(null); setOpen(false) }}
      >
        <span className="reports-filter__check" data-checked={selected === null || undefined}>
          {selected === null && <Check aria-hidden="true" size={14} strokeWidth={3} />}
        </span>
        Everyone
      </Button>
      {people.map((person) => (
        <Button
          className="reports-filter__option"
          data-selected={selected === person.id || undefined}
          key={person.id}
          onClick={() => { onChange(person.id); setOpen(false) }}
        >
          <span className="reports-filter__option-copy">
            <span>{person.name}</span>
            <small>{person.role === 'manager' ? 'Salon manager' : person.role === 'cluster' ? 'Cluster manager' : person.role}</small>
          </span>
        </Button>
      ))}
    </ReportFilter>
  )
}
