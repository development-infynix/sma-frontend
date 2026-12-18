import type { DeepCleanStatus } from '@/api/deepclean'

const labels: Record<DeepCleanStatus, [string, string]> = {
  upcoming: ['Upcoming', 'pill--none'],
  due: ['Due today', 'pill--warn'],
  overdue: ['Overdue', 'pill--bad'],
  redo: ['Redo', 'pill--bad'],
  submitted: ['Submitted', 'pill--warn'],
  approved: ['Approved', 'pill--ok'],
}

export function DeepCleanPill({ status }: { status: DeepCleanStatus }) {
  const [label, tone] = labels[status]
  return <span className={`pill ${tone}`}>{label}</span>
}
