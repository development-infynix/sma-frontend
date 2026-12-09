import { useState } from 'react'
import { createPortal } from 'react-dom'
import { Button } from '@ui-sdk/react/button'
import { ChevronLeft, ChevronRight, Plus, Search } from 'lucide-react'
import { formatPhone } from '@/api/clients'
import { listPayments, rupees, type Payment, type PaymentMethod } from '@/api/sales'
import type { Actor, SalonSummary } from '@/api/session'
import { EmptyState } from '@/defaultcomponents/empty-state'
import { Loader } from '@/defaultcomponents/loader'
import { useLoad } from '@/lib/use-load'
import { ALL, MonthFilter, PaymentFilter, type StatusFilter } from './filters'
import { dayLabel, indiaMonth, monthLabel } from './labels'
import { PaymentDetailsDrawer, RecordPaymentDrawer } from './payment-drawer'
import { PaymentSearchDialog } from './payment-search'

function plural(count: number, word: string) {
  return `${count.toLocaleString('en-IN')} ${word}${count === 1 ? '' : 's'}`
}

/**
 * Payments (sales-module.md §2.3): the month's payments for the salons in scope, newest first, with
 * the paid totals in the footer band. The bar carries search, the funnel (salon, status, method), month and + Payment.
 */
export function PaymentsPanel({ actor, salons, actions }: { actor: Actor; salons: SalonSummary[]; actions: HTMLElement | null }) {
  const [month, setMonth] = useState(indiaMonth)
  const [salonId, setSalonId] = useState(ALL)
  const [method, setMethod] = useState(ALL)
  const [status, setStatus] = useState<StatusFilter>('paid')
  const [page, setPage] = useState(1)
  const [version, setVersion] = useState(0)
  const [searching, setSearching] = useState(false)
  const [recording, setRecording] = useState(false)
  const [open, setOpen] = useState<Payment | null>(null)

  const canChooseSalon = (actor.role === 'admin' || actor.role === 'cluster') && salons.length > 1
  const filters = {
    month,
    salonId: salonId === ALL ? undefined : salonId,
    method: method === ALL ? undefined : (method as PaymentMethod),
    status,
    page,
  }
  const payments = useLoad(`payments:${JSON.stringify(filters)}:${version}`, () => listPayments(filters))
  const data = payments.data
  const narrowed = salonId !== ALL || method !== ALL || status !== 'paid'
  const reload = () => setVersion((value) => value + 1)
  const change = <T,>(set: (value: T) => void) => (value: T) => {
    set(value)
    setPage(1)
  }

  const bar = (
    <>
      <Button className="btn settings-tabs__action settings-tabs__action--icon" data-variant="primary" type="button" onClick={() => setSearching(true)} aria-label="Search payments" title="Search payments">
        <Search aria-hidden="true" size={16} />
      </Button>
      <PaymentFilter
        salons={canChooseSalon ? salons : undefined}
        salonId={salonId}
        status={status}
        method={method}
        onSalon={change(setSalonId)}
        onStatus={change(setStatus)}
        onMethod={change(setMethod)}
      />
      <MonthFilter value={month} onChange={change(setMonth)} />
      <Button className="btn settings-tabs__action" data-variant="primary" type="button" onClick={() => setRecording(true)} aria-label="Record payment" title="Record payment">
        <Plus aria-hidden="true" size={16} />
        <span className="settings-tabs__action-label">Payment</span>
      </Button>
    </>
  )

  return (
    <>
      {actions && createPortal(bar, actions)}

      {payments.error ? (
        <p className="user-form__error" role="alert">{payments.error}</p>
      ) : !data ? (
        <Loader fill label="Loading payments…" />
      ) : data.total === 0 ? (
        <div className="clients-empty">
          {narrowed ? (
            <EmptyState art="search" message="No payments match" detail={`Nothing in ${monthLabel(month)} for these filters. Change them from the bar.`} />
          ) : (
            <EmptyState art="payments" message={`No payments in ${monthLabel(month)}`} detail="Each payment you record shows here, with the month's totals." />
          )}
        </div>
      ) : (
        <div className="payments-view">
          <div className="payments-summary">
            <span className="payments-summary__count">
              <span className="data-table__total">
                {data.totalPages > 1
                ? `${(data.page - 1) * data.pageSize + 1}–${(data.page - 1) * data.pageSize + data.items.length} of ${plural(data.total, 'payment')}`
                : plural(data.total, 'payment')}
              </span>
              {data.totalPages > 1 && (
                <span className="clients-pager">
                  <button type="button" className="shell-icon-button" aria-label="Previous page" title="Previous page" disabled={data.page <= 1} onClick={() => setPage(data.page - 1)}>
                    <ChevronLeft aria-hidden="true" size={18} />
                  </button>
                  <span>
                    Page {data.page} of {data.totalPages}
                  </span>
                  <button type="button" className="shell-icon-button" aria-label="Next page" title="Next page" disabled={data.page >= data.totalPages} onClick={() => setPage(data.page + 1)}>
                    <ChevronRight aria-hidden="true" size={18} />
                  </button>
                </span>
              )}
            </span>
            {status !== 'cancelled' && (
              <dl className="data-table__stats payments-foot__sums" aria-label={status === 'all' ? 'Paid totals (cancelled payments not counted)' : 'Totals'}>
                <div className="payments-foot__grand">
                  <dt>{status === 'all' ? 'Paid' : 'Total'}</dt>
                  <dd>{rupees(data.totals.total)}</dd>
                </div>
              </dl>
            )}
          </div>

          <ul className="payments-cards" aria-label={`Payments in ${monthLabel(month)}`}>
            {data.items.map((payment) => (
              <li key={payment.id}>
                <PaymentCard payment={payment} showSalon={canChooseSalon} onOpen={() => setOpen(payment)} />
              </li>
            ))}
          </ul>
        </div>
      )}

      <PaymentSearchDialog open={searching} month={month} salonId={filters.salonId} onOpenChange={setSearching} onSelect={setOpen} />
      <RecordPaymentDrawer
        open={recording}
        actor={actor}
        salons={salons}
        onOpenChange={setRecording}
        onRecorded={() => {
          setRecording(false)
          setPage(1)
          reload()
        }}
      />
      <PaymentDetailsDrawer
        payment={open}
        actor={actor}
        onClose={() => setOpen(null)}
        onChanged={(saved) => {
          setOpen(saved)
          reload()
        }}
      />
    </>
  )
}

/**
 * One payment at a glance: who paid and how much, then the day (and salon, for those who see
 * several) and its status. The card opens the payment drawer with everything else.
 */
function PaymentCard({ payment, showSalon, onOpen }: { payment: Payment; showSalon: boolean; onOpen: () => void }) {
  const status = payment.status === 'paid' ? 'Paid' : 'Cancelled'
  const day = dayLabel(payment.paidOn)

  return (
    <button
      type="button"
      className="payment-card"
      data-cancelled={payment.status === 'cancelled' || undefined}
      aria-label={`${payment.client.name}: ${rupees(payment.total)} on ${day}, ${status.toLowerCase()}`}
      onClick={onOpen}
    >
      <span className="payment-card__head">
        <span className="payment-card__who">
          <span className="payment-card__name">{payment.client.name}</span>
          <span className="payment-card__phone">{formatPhone(payment.client.phone) || 'No phone'}</span>
        </span>
        <span className="payment-card__total">{rupees(payment.total)}</span>
      </span>
      <span className="payment-card__foot">
        <span className="payment-card__meta">
          {day}
          {showSalon && ` · ${payment.salon.name}`}
        </span>
        <span className="payments-status" data-status={payment.status}>
          {status}
        </span>
      </span>
    </button>
  )
}
