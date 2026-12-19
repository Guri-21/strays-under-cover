import { listReports } from '../api'
import { MapView, type Pin } from '../components/MapView'
import { NightScene } from '../components/NightScene'
import { ReportCard } from '../components/ReportCard'
import { Shell } from '../components/Shell'
import { config } from '../config'
import { go } from '../router'
import { describe, useNow } from '../time'
import { usePolling } from '../usePolling'
import type { Report } from '../types'
import { useTonightLow } from '../weather'

function centreOf(reports: Report[]) {
  if (!reports.length) return config.defaultCentre
  return {
    lat: reports.reduce((s, r) => s + r.lat, 0) / reports.length,
    lng: reports.reduce((s, r) => s + r.lng, 0) / reports.length,
  }
}

export function Home() {
  const { data, error, reload } = usePolling(listReports)
  const now = useNow()
  const reports = data ?? []
  const waiting = reports.filter((r) => r.status === 'open')
  const onTheWay = reports.filter((r) => r.status === 'claimed').length
  const centre = centreOf(reports)
  const low = useTonightLow(centre)

  const pins: Pin[] = reports.map((r) => ({
    id: r.reportId,
    lat: r.lat,
    lng: r.lng,
    kind: r.status,
    photo: r.photoUrl,
    label: `${describe(r.animals, r.count)}, ${r.status === 'open' ? 'needs cover' : 'claimed'}`,
  }))

  const count = waiting.reduce((s, r) => s + r.count, 0)

  return (
    <Shell current="map" flush demo={reports.some((r) => r.demoMode)}>
      {/* The winter link comes first: how cold it gets tonight, and who has nothing to sleep on. */}
      <section className="band band-home" aria-labelledby="home-h">
        <div className="wrap hero-grid">
          <div>
            <h1 id="home-h" className="band-h1 enter">
              {low === null ? 'The nights are getting cold.' : `Tonight drops to ${Math.round(low)} °C.`}{' '}
              {count > 0 ? `${count} ${count === 1 ? 'stray has' : 'strays have'} no bedding.` : 'Seen a stray with no bedding?'}
            </h1>
            <p className="band-sub enter" style={{ animationDelay: '90ms' }}>
              Report one with a photo and a pin. A volunteer claims it and brings a gunny sack or blanket. If nobody does, more people hear.
            </p>
            <div className="band-actions enter" style={{ animationDelay: '180ms' }}>
              <a className="btn btn-primary btn-big" href="#/report">Report a stray</a>
              <a className="btn btn-quiet btn-big" href="#/volunteer">I can bring cover</a>
            </div>
          </div>
          <NightScene />
        </div>
      </section>

      <div className="wrap main">
        {error && (
          <p className="error" role="alert">
            {error.message} <button type="button" className="link-btn" onClick={reload}>Try again</button>
          </p>
        )}
        <div className="home-grid">
          <div>
            <MapView pins={pins} centre={centre} fit onSelect={(id) => go(`#/r/${id}`)} />
            <p className="muted small" style={{ marginTop: 10 }}>Pins are approximate, about 100 m. The exact spot goes only to the volunteer who claims it.</p>
          </div>
          <section aria-labelledby="open-h">
            <div className="list-head">
              <h2 id="open-h" className="h2">Open reports</h2>
              {reports.length > 0 && (
                <p className="tally">
                  <span style={{ '--state': 'var(--coral)' } as React.CSSProperties}>{waiting.length} waiting</span>
                  <span style={{ '--state': 'var(--lamp)' } as React.CSSProperties}>{onTheWay} on the way</span>
                </p>
              )}
            </div>
            {data === undefined && !error && <p className="muted" role="status">Loading reports…</p>}
            {data !== undefined && reports.length === 0 && (
              <div className="card empty">
                <NightScene mode="covered" />
                <p className="h2">No one is waiting</p>
                <p className="muted">If you see a stray with nothing to sleep on tonight, report it.</p>
                <a className="btn btn-primary" href="#/report">Report a stray</a>
              </div>
            )}
            <ul className="report-list">
              {reports.map((r, i) => (
                <ReportCard key={r.reportId} report={r} now={now} index={i} />
              ))}
            </ul>
          </section>
        </div>
      </div>
    </Shell>
  )
}
