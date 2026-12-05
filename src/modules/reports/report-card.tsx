import type { Report } from '@/api/reports'
import { formatDay, formatTime } from '@/lib/dates'

export function reportChainLabel(report: Report): string {
  const approved = report.chain.filter((step) => step.approvedAt)
  if (approved.length) {
    const last = approved.at(-1)!
    const role = last.level === 'manager' ? 'Salon manager' : last.level === 'cluster' ? 'Cluster manager' : 'Admin'
    return `Approved by ${role}`
  }
  return 'Submitted'
}

export function ReportCard({ report, onOpen }: { report: Report; onOpen: () => void }) {
  const name = report.createdByName ?? 'Someone'
  return (
    <li>
      <button type="button" className="role-card report-card" onClick={onOpen}>
        <span className="report-card__top">
          <span>
            <span className="role-card__name report-card__name">{name}</span>
            {report.salonName && <span className="role-card__meta report-card__salon">{report.salonName}</span>}
          </span>
          {report.late && <span className="report-card__late">Late</span>}
        </span>
        <span className="report-card__works">{report.reports.length} {report.reports.length === 1 ? 'work' : 'works'}</span>
        <span className="report-card__meta">
          {formatDay(report.date)} · {formatTime(report.submittedAt)}
          {report.editedAt ? ' · Edited' : ''}
        </span>
        <span className="report-card__state">{reportChainLabel(report)}</span>
      </button>
    </li>
  )
}
