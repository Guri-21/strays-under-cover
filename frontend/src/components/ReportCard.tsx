import type { CSSProperties } from 'react'
import { ago, clock, describe } from '../time'
import type { Report } from '../types'

export function StatusChip({ report, now }: { report: Report; now: number }) {
  if (report.status === 'covered') return <span className="chip chip-covered">Covered</span>
  if (report.status === 'claimed') {
    return (
      <span className="chip chip-claimed">
        {report.claimerName ?? 'A volunteer'} is bringing cover, {clock(report.nextDueAt - now)} left
      </span>
    )
  }
  return <span className="chip chip-open">{report.urgent ? 'Needs cover, urgent' : 'Needs cover'}</span>
}

export function ReportCard({ report, now, index = 0 }: { report: Report; now: number; index?: number }) {
  return (
    <li className="enter" style={{ '--i': Math.min(index, 5) } as CSSProperties}>
      <a className="report-card" href={`#/r/${report.reportId}`}>
        <span className="report-photo">
          <img src={report.photoUrl} alt="" width="108" height="108" />
        </span>
        <span className="report-text">
          <span className="report-title">{describe(report.animals, report.count)}</span>
          <span className="muted small">
            Reported {ago(report.createdAt, now)}
            {report.sightings > 1 ? `, seen ${report.sightings} times` : ''}
          </span>
          <StatusChip report={report} now={now} />
        </span>
      </a>
    </li>
  )
}
