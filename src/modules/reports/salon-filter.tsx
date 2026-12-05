import { useState } from 'react'
import { Check } from 'lucide-react'
import { Button } from '@ui-sdk/react/button'
import { MdStorefront } from 'react-icons/md'
import type { SalonSummary } from '@/api/session'
import { ReportFilter } from './report-filter'

export function SalonFilter({
  salons,
  selected,
  onChange,
}: {
  salons: SalonSummary[]
  selected: string | null
  onChange: (id: string | null) => void
}) {
  const [open, setOpen] = useState(false)
  const selectedName = salons.find((salon) => salon.id === selected)?.name

  return (
    <ReportFilter
      icon={<MdStorefront aria-hidden="true" size={18} />}
      label="Salons"
      selectedName={selectedName}
      open={open}
      onOpenChange={setOpen}
    >
      <Button
        className="reports-filter__option"
        data-selected={selected === null || undefined}
        onClick={() => { onChange(null); setOpen(false) }}
      >
        <span className="reports-filter__check" data-checked={selected === null || undefined}>
          {selected === null && <Check aria-hidden="true" size={14} strokeWidth={3} />}
        </span>
        All salons
      </Button>
      {salons.map((salon) => (
        <Button
          className="reports-filter__option"
          data-selected={selected === salon.id || undefined}
          key={salon.id}
          onClick={() => { onChange(salon.id); setOpen(false) }}
        >
          <span className="reports-filter__check" data-checked={selected === salon.id || undefined}>
            {selected === salon.id && <Check aria-hidden="true" size={14} strokeWidth={3} />}
          </span>
          <span>{salon.name}</span>
        </Button>
      ))}
    </ReportFilter>
  )
}
