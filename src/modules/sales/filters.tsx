import { useMemo } from 'react'
import { Menu, MenuContent, MenuGroupLabel, MenuRadioGroup, MenuRadioItem, MenuSeparator, MenuTrigger } from '@ui-sdk/react/menu'
import { Select, SelectContent, SelectItem, SelectTrigger } from '@ui-sdk/react/select'
import { CalendarDays, Check, ChevronDown, Funnel } from 'lucide-react'
import type { SalonSummary } from '@/api/session'
import { indiaMonth, monthLabel, monthOptions } from './labels'

/*
 * The Sales bar's filters (design.md §5 Checklists): primary buttons with an icon, the value and a
 * chevron, shrinking to the icon below 960px with the name kept for screen readers and the tooltip.
 */

export const ALL = '__all__'

/** The month picker; `note` (e.g. "Open until 5 Dec") shows at the foot of its menu and in its tooltip. */
export function MonthFilter({
  value,
  note,
  menuClassName,
  allLabel,
  past = false,
  onChange,
}: {
  /** YYYY-MM, or '' for every month when allLabel is given. */
  value: string
  note?: string
  /** Offers every month first, under this label (value ''). */
  allLabel?: string
  /** Extra class on the open list (Leaves styles it as the Reports popups). */
  menuClassName?: string
  /** Leaves out the months to come. */
  past?: boolean
  onChange: (month: string) => void
}) {
  const options = useMemo(() => {
    const months = past ? monthOptions().filter((option) => option.value <= indiaMonth()) : monthOptions()
    return allLabel ? [{ value: '', label: allLabel }, ...months] : months
  }, [allLabel, past])
  const label = value ? monthLabel(value) : (allLabel ?? '')
  return (
    <Select items={options} value={value} onValueChange={(next) => onChange(String(next))}>
      <SelectTrigger className="btn settings-tabs__action checklists-filter" data-variant="primary" aria-label={`Month: ${label}`} title={note ? `${label}: ${note}` : `Month: ${label}`}>
        <CalendarDays aria-hidden="true" size={18} />
        <span className="settings-tabs__action-label">{label}</span>
        <ChevronDown className="filter-chevron" aria-hidden="true" size={16} />
      </SelectTrigger>
      <SelectContent className={`clients-filter__menu sales-month-menu${menuClassName ? ` ${menuClassName}` : ''}`} align={menuClassName ? 'end' : undefined} sideOffset={menuClassName ? 8 : undefined}>
        {options.map((option) => (
          <SelectItem key={option.value} value={option.value}>
            {option.label}
          </SelectItem>
        ))}
        {note && <p className="sales-month-menu__note">{note}</p>}
      </SelectContent>
    </Select>
  )
}

export type StatusFilter = 'paid' | 'cancelled' | 'all'

const STATUSES: Array<{ value: StatusFilter; label: string }> = [
  { value: 'paid', label: 'Paid' },
  { value: 'cancelled', label: 'Cancelled' },
  { value: 'all', label: 'Paid and cancelled' },
]

const METHODS = [
  { value: ALL, label: 'Any method' },
  { value: 'cash', label: 'Cash' },
  { value: 'upi', label: 'UPI' },
  { value: 'card', label: 'Card' },
]

/**
 * Salon (admin and cluster, when they have more than one), status and method in one funnel menu,
 * as the Clients filter; a dot shows while any of them is narrowed.
 */
export function PaymentFilter({
  salons,
  salonId,
  status,
  method,
  onSalon,
  onStatus,
  onMethod,
}: {
  salons?: SalonSummary[]
  salonId: string
  status: StatusFilter
  method: string
  onSalon: (salonId: string) => void
  onStatus: (status: StatusFilter) => void
  onMethod: (method: string) => void
}) {
  const salonOptions = salons?.length ? [{ value: ALL, label: 'All salons' }, ...salons.map((salon) => ({ value: salon.id, label: salon.name }))] : []
  const active = salonId !== ALL || status !== 'paid' || method !== ALL
  const summary = [
    salonOptions.find((item) => item.value === salonId)?.label,
    STATUSES.find((item) => item.value === status)?.label,
    METHODS.find((item) => item.value === method)?.label,
  ]
    .filter(Boolean)
    .join(', ')
  return (
    <Menu>
      <MenuTrigger
        className="btn settings-tabs__action settings-tabs__action--icon clients-filter"
        data-variant="primary"
        data-active={active || undefined}
        aria-label={`Filter payments: ${summary}`}
        title={`Filter: ${summary}`}
      >
        <Funnel aria-hidden="true" size={16} />
      </MenuTrigger>
      <MenuContent className="calendar-new-menu sales-filter-menu" align="end" sideOffset={6}>
        {salonOptions.length > 0 && (
          <>
            <MenuRadioGroup value={salonId} onValueChange={(value) => onSalon(String(value))}>
              <MenuGroupLabel className="sales-filter-menu__label">Salon</MenuGroupLabel>
              {salonOptions.map((item) => (
                <MenuRadioItem key={item.value} value={item.value} className="sales-filter-menu__item">
                  {item.label}
                  {salonId === item.value && <Check aria-hidden="true" size={16} />}
                </MenuRadioItem>
              ))}
            </MenuRadioGroup>
            <MenuSeparator className="sales-filter-menu__separator" />
          </>
        )}
        <MenuRadioGroup value={status} onValueChange={(value) => onStatus(value as StatusFilter)}>
          <MenuGroupLabel className="sales-filter-menu__label">Status</MenuGroupLabel>
          {STATUSES.map((item) => (
            <MenuRadioItem key={item.value} value={item.value} className="sales-filter-menu__item">
              {item.label}
              {status === item.value && <Check aria-hidden="true" size={16} />}
            </MenuRadioItem>
          ))}
        </MenuRadioGroup>
        <MenuSeparator className="sales-filter-menu__separator" />
        <MenuRadioGroup value={method} onValueChange={(value) => onMethod(String(value))}>
          <MenuGroupLabel className="sales-filter-menu__label">Method</MenuGroupLabel>
          {METHODS.map((item) => (
            <MenuRadioItem key={item.value} value={item.value} className="sales-filter-menu__item">
              {item.label}
              {method === item.value && <Check aria-hidden="true" size={16} />}
            </MenuRadioItem>
          ))}
        </MenuRadioGroup>
      </MenuContent>
    </Menu>
  )
}
