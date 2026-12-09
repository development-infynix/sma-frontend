import { useEffect, useId, useState, type KeyboardEvent } from 'react'
import { Dialog, DialogBackdrop, DialogClose, DialogContent, DialogTitle } from '@ui-sdk/react/dialog'
import { Input } from '@ui-sdk/react/input'
import { Search, X } from 'lucide-react'
import { formatPhone } from '@/api/clients'
import { listPayments, rupees, type Payment } from '@/api/sales'
import { ApiError } from '@/api/session'
import { EmptyState } from '@/defaultcomponents/empty-state'
import { SearchSkeleton } from '@/defaultcomponents/search-skeleton'
import { dayLabel, monthLabel } from './labels'

const SEARCH_DELAY = 300

/**
 * Find a payment by its client's name or phone, in the month the tab shows, searched on the server
 * once typing pauses (the Clients search, sales-module.md §2.3). Enter or a click opens the payment.
 */
export function PaymentSearchDialog({
  open,
  month,
  salonId,
  onOpenChange,
  onSelect,
}: {
  open: boolean
  month: string
  salonId?: string
  onOpenChange: (open: boolean) => void
  onSelect: (payment: Payment) => void
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogBackdrop className="alert__backdrop" />
      <DialogContent className="client-search">
        <div className="client-search__head">
          <DialogTitle className="client-search__title">Search payments</DialogTitle>
          <DialogClose className="shell-icon-button" aria-label="Close" title="Close">
            <X aria-hidden="true" size={20} />
          </DialogClose>
        </div>
        {/* Mounted only while open, so every search starts empty. */}
        {open && (
          <SearchPanel
            month={month}
            salonId={salonId}
            onSelect={(payment) => {
              onOpenChange(false)
              onSelect(payment)
            }}
          />
        )}
      </DialogContent>
    </Dialog>
  )
}

type Result = { query: string; items: Payment[]; total: number } | { query: string; error: string }

function SearchPanel({ month, salonId, onSelect }: { month: string; salonId?: string; onSelect: (payment: Payment) => void }) {
  const [text, setText] = useState('')
  const [query, setQuery] = useState('')
  const [result, setResult] = useState<Result | null>(null)
  const [active, setActive] = useState(0)
  const listId = useId()
  const monthName = monthLabel(month)

  useEffect(() => {
    const timer = setTimeout(() => setQuery(text.trim()), SEARCH_DELAY)
    return () => clearTimeout(timer)
  }, [text])

  useEffect(() => {
    if (!query) return
    let alive = true
    listPayments({ month, salonId, status: 'all', q: query }).then(
      (page) => {
        if (!alive) return
        setResult({ query, items: page.items.slice(0, 20), total: page.total })
        setActive(0)
      },
      (caught: unknown) => alive && setResult({ query, error: caught instanceof ApiError ? caught.message : 'Could not search. Try again.' }),
    )
    return () => {
      alive = false
    }
  }, [query, month, salonId])

  const current = result && result.query === query && query ? result : null
  const items = current && 'items' in current ? current.items : []
  const waiting = Boolean(text.trim()) && (text.trim() !== query || !current)

  function onKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (!items.length) return
    if (event.key === 'ArrowDown') {
      event.preventDefault()
      setActive((i) => (i + 1) % items.length)
    } else if (event.key === 'ArrowUp') {
      event.preventDefault()
      setActive((i) => (i - 1 + items.length) % items.length)
    } else if (event.key === 'Enter') {
      event.preventDefault()
      const picked = items[active]
      if (picked) onSelect(picked)
    }
  }

  return (
    <div className="client-search__body">
      <label className="clients-search">
        <Search aria-hidden="true" size={16} />
        <Input
          autoFocus
          aria-label="Search payments by client"
          placeholder="Client name or phone"
          role="combobox"
          aria-expanded={items.length > 0}
          aria-controls={listId}
          aria-activedescendant={items[active] ? `${listId}-${items[active].id}` : undefined}
          value={text}
          maxLength={100}
          onValueChange={setText}
          onKeyDown={onKeyDown}
        />
        {text && (
          <button type="button" className="clients-search__clear" aria-label="Clear search" onClick={() => setText('')}>
            <X aria-hidden="true" size={14} />
          </button>
        )}
      </label>

      <div className="client-search__results">
        {!text.trim() ? (
          <EmptyState art="search" message="Find a payment" detail={`Search ${monthName} by the client's name or phone number.`} />
        ) : waiting ? (
          <SearchSkeleton amount label="Searching payments…" />
        ) : current && 'error' in current ? (
          <p className="user-form__error" role="alert">{current.error}</p>
        ) : !items.length ? (
          <EmptyState art="search" message="No payment found" detail={`No ${monthName} payment matches “${query}”. Try another month from the bar.`} />
        ) : (
          <>
            <ul id={listId} role="listbox" aria-label="Matching payments" className="client-search__list">
              {items.map((payment, index) => (
                <li
                  key={payment.id}
                  id={`${listId}-${payment.id}`}
                  role="option"
                  aria-selected={index === active}
                  className="client-search__item payment-search__item"
                  data-cancelled={payment.status === 'cancelled' || undefined}
                  onMouseEnter={() => setActive(index)}
                  onClick={() => onSelect(payment)}
                >
                  <span className="client-search__name">{payment.client.name}</span>
                  <span className="payment-search__amount">{rupees(payment.total)}</span>
                  <span className="client-search__meta">
                    {[dayLabel(payment.paidOn), formatPhone(payment.client.phone), payment.status === 'cancelled' ? 'Cancelled' : null].filter(Boolean).join(' · ')}
                  </span>
                </li>
              ))}
            </ul>
            {current && 'total' in current && current.total > items.length && (
              <p className="client-search__note">
                Showing {items.length} of {current.total} matches. Type more to narrow it down.
              </p>
            )}
          </>
        )}
      </div>
    </div>
  )
}
