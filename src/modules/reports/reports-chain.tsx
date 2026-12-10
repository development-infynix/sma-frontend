import type { Role } from '@/api/session'
import { Check } from 'lucide-react'
import type { ReportChainStep } from '@/api/reports'
import { formatTime } from '@/lib/dates'

export type ChainStepState = 'done' | 'current' | 'waiting' | 'skipped'

export function stepTitle(level: ReportChainStep['level']): string {
  if (level === 'manager') return 'Salon manager'
  if (level === 'cluster') return 'Cluster manager'
  return 'Admin'
}

export function ReportChain({
  chain,
  role,
  onApprove,
  approving,
}: {
  chain: ReportChainStep[]
  role: Role
  onApprove: (step: ReportChainStep) => void
  approving: boolean
}) {
  const next = chain.find((step) => !step.skipped && !step.approvedAt)
  return (
    <ol className="approval-steps report-chain">
      {chain.map((step) => {
        const state: ChainStepState = step.skipped
          ? 'skipped'
          : step.approvedAt
            ? 'done'
            : step === next
              ? 'current'
              : 'waiting'
        const canApprove =
          state === 'current'
          && ((role === 'manager' && step.level === 'manager')
            || (role === 'cluster' && step.level === 'cluster')
            || (role === 'admin' && step.level === 'admin'))
        return (
          <li className="approval-step" data-state={state} key={step.level}>
            <span className="approval-step__dot" aria-hidden="true">
              {state === 'done' && <Check size={16} strokeWidth={3} />}
            </span>
            <div className="approval-step__body">
              <h4 className="approval-step__title">{stepTitle(step.level)}</h4>
              <p className="approval-step__text">
                {state === 'skipped'
                  ? `Skipped: no ${step.level === 'manager' ? 'salon' : step.level === 'cluster' ? 'cluster' : 'admin'} manager`
                  : state === 'done'
                    ? `Approved by ${step.approvedBy ?? 'Someone'} at ${step.approvedAt ? formatTime(step.approvedAt) : ''}`
                    : state === 'current'
                      ? 'Waiting for approval.'
                      : 'After the previous tier.'}
              </p>
              {canApprove && (
                <button
                  type="button"
                  className="btn drawer-action"
                  data-variant="primary"
                  disabled={approving}
                  onClick={() => onApprove(step)}
                >
                  {approving ? 'Approving…' : 'Approve'}
                </button>
              )}
            </div>
          </li>
        )
      })}
    </ol>
  )
}
