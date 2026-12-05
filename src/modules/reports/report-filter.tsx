import { Input } from '@ui-sdk/react/input'
import {
  Popover,
  PopoverContent,
  PopoverTitle,
  PopoverTrigger,
} from '@ui-sdk/react/popover'
import type { ReactNode } from 'react'

export function ReportFilter({
  icon,
  label,
  selectedName,
  open,
  onOpenChange,
  query,
  onQueryChange,
  searchLabel,
  error,
  children,
}: {
  icon: ReactNode
  label: string
  selectedName?: string
  open: boolean
  onOpenChange: (open: boolean) => void
  query?: string
  onQueryChange?: (query: string) => void
  searchLabel?: string
  error?: string | null
  children: ReactNode
}) {
  return (
    <Popover open={open} onOpenChange={onOpenChange}>
      <PopoverTrigger
        className="btn settings-tabs__action settings-tabs__action--icon reports-filter__trigger"
        data-variant="primary"
        aria-label={selectedName ? `${label}: ${selectedName}` : label}
        title={selectedName ?? label}
      >
        {icon}
      </PopoverTrigger>
      <PopoverContent className="reports-filter__popup" align="end" sideOffset={8}>
        <PopoverTitle className="reports-filter__title">{label}</PopoverTitle>
        {searchLabel && (
          <div className="reports-filter__header">
            <Input
              value={query ?? ''}
              placeholder={searchLabel}
              onValueChange={(value) => onQueryChange?.(String(value))}
              aria-label={searchLabel}
            />
            {error && <p className="user-form__error" role="alert">{error}</p>}
          </div>
        )}
        {!searchLabel && error && <p className="user-form__error" role="alert">{error}</p>}
        <div className="reports-filter__options">{children}</div>
      </PopoverContent>
    </Popover>
  )
}
