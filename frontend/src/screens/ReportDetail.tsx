import { useCallback, useEffect, useState } from 'react'
import { addSighting, ApiError, claimReport, coverReport, getMe, getReport, releaseReport } from '../api'
import { useAuth } from '../auth'
import { Countdown } from '../components/Countdown'
import { MapView } from '../components/MapView'
import { NightScene } from '../components/NightScene'
import { StatusChip } from '../components/ReportCard'
import { Shell } from '../components/Shell'
import { Thermometer, type ThermoMark } from '../components/Thermometer'
import { go } from '../router'
import { ago, describe, ladderLevel, timeOfDay, useNow } from '../time'
import type { Level, Report } from '../types'
import { usePolling } from '../usePolling'

function ladderMarks(r: Report): [ThermoMark, ThermoMark, ThermoMark] {
  const mark = (level: Level, label: string, waiting: string, tone: ThermoMark['tone']): ThermoMark => {
    const a = r.alerts?.find((x) => x.level === level)
    let detail = waiting
    if (a) {
      if (level === 'coordinator') detail = a.recipients ? `Told ${timeOfDay(a.at)}` : `${timeOfDay(a.at)}, no coordinator set`
      else {
        const people = `${a.recipients} ${a.recipients === 1 ? 'volunteer' : 'volunteers'}`
        detail = a.status === 'dry-run' ? `${people}, email not sent (dry run)` : `Emailed ${people}`
      }
    }
    return { label, detail, lit: !!a, tone }
  }
  return [
    mark('near', 'Volunteers within 1 km', 'Told at once', 'chai'),
    mark('wide', 'Volunteers further out', 'If nobody claims', 'mercury'),
    mark('coordinator', 'Coordinator', 'Last step', 'mercury'),
  ]
}

export function ReportDetail({ id }: { id: string }) {
  const { state } = useAuth()
  const signedIn = state.status === 'signedIn'
  const load = useCallback(() => getReport(id), [id])
  const { data, error, reload, setData } = usePolling(load)
  const [mine, setMine] = useState<Report | null>(null)
  const [busy, setBusy] = useState(false)
  const [actionError, setActionError] = useState<string | null>(null)
  const [thanks, setThanks] = useState<string | null>(null)
  const now = useNow()

  // The exact spot and landmark come only from the volunteer's own list of claims.
  const loadMine = useCallback(async () => {
    if (!signedIn) return setMine(null)
    try {
      setMine((await getMe()).claims.find((c) => c.reportId === id) ?? null)
    } catch {
      setMine(null)
    }
  }, [signedIn, id])
  useEffect(() => {
    void loadMine()
  }, [loadMine, data?.cycle])

  async function act(run: () => Promise<Report>, message?: string) {
    setBusy(true)
    setActionError(null)
    try {
      setData(await run())
      await loadMine()
      if (message) setThanks(message)
    } catch (e) {
      // No profile yet: collect a name and area, then come back here.
      if (e instanceof ApiError && e.status === 409 && e.message.startsWith('Tell us')) return go(`#/volunteer?next=${id}`)
      setActionError(e instanceof ApiError ? e.message : 'That did not go through. Try again.')
      void reload()
    } finally {
      setBusy(false)
    }
  }

  if (!data) {
    return (
      <Shell>
        {error ? (
          <div className="card narrow">
            <h1 className="h2">This report cannot be opened</h1>
            <p className="error">{error.message}</p>
            <a className="btn btn-primary" href="#/">Back to the map</a>
          </div>
        ) : (
          <p className="muted" role="status">Loading the report…</p>
        )}
      </Shell>
    )
  }

  const r = data
  const holder = mine && r.status === 'claimed' ? mine : null
  const where = holder ?? r
  const cold = r.tonightLowC === null ? null : `${Math.round(r.tonightLowC)} °C tonight`

  let head = `${describe(r.animals, r.count)} ${r.count === 1 ? 'needs' : 'need'} cover`
  if (r.status === 'claimed') head = holder ? 'You are bringing cover' : `${r.claimerName ?? 'A volunteer'} is bringing cover`
  if (r.status === 'covered') head = `Covered at ${timeOfDay(r.coveredAt ?? now)}`

  const waitingOnMore = r.status === 'open' && r.nextDueAt > now && !r.alerts?.some((a) => a.level === 'coordinator')
  const claim = () => (signedIn ? act(() => claimReport(id), 'It is yours. The exact spot is here.') : go(`#/volunteer?next=${id}`))

  return (
    <Shell flush demo={r.demoMode}>
      <section className={r.status === 'covered' ? 'band band-warm' : 'band'} aria-labelledby="report-h">
        <div className="wrap detail-hero">
          {r.status === 'covered' ? (
            <NightScene mode="covered" />
          ) : (
            <figure className="photo-frame enter">
              <img src={r.photoUrl} alt={`${describe(r.animals, r.count)} as reported`} />
              {r.status === 'open' && <StatusChip report={r} now={now} />}
            </figure>
          )}
          <div>
            <p className="band-meta">
              Reported {ago(r.createdAt, now)}
              {r.sightings > 1 ? `, seen ${r.sightings} times` : ''}
              {cold ? `. ${cold}.` : '.'}
            </p>
            {/* Keyed so the new heading rises in when the state changes. */}
            <h1 key={head} id="report-h" className="band-h1 enter">{head}</h1>

            {r.status === 'open' && (
              <>
                {waitingOnMore && (
                  <Countdown
                    tone="cold"
                    remainingMs={r.nextDueAt - now}
                    totalMs={r.stepSeconds * 1000}
                    label={r.urgent ? 'until more people hear, faster as it is urgent' : 'until more people hear'}
                  />
                )}
                <div className="dock">
                  <button type="button" className="btn btn-primary btn-big" disabled={busy} onClick={claim}>
                    {busy && <span className="spinner" aria-hidden="true" />}
                    {busy ? 'One moment…' : 'I’ll bring cover'}
                  </button>
                </div>
                <p className="band-note">You get the exact spot after you claim. Only one person can claim at a time.</p>
              </>
            )}

            {r.status === 'claimed' && (
              <>
                {holder && (
                  <p className="landmark enter" style={{ animationDelay: '120ms' }}>
                    <span>Look for</span>
                    <strong>{holder.landmark}</strong>
                  </p>
                )}
                <Countdown
                  tone="warm"
                  remainingMs={r.nextDueAt - now}
                  totalMs={r.claimSeconds * 1000}
                  label={holder ? 'left, or it opens again for others' : 'left to deliver, or it opens again'}
                />
              </>
            )}

            {holder && (
              <>
                <div className="dock">
                  <button type="button" className="btn btn-primary btn-big" disabled={busy} onClick={() => act(() => coverReport(id), 'Thank you. It is warmer tonight.')}>Cover is down</button>
                  <button type="button" className="btn btn-quiet btn-big" disabled={busy} onClick={() => act(() => releaseReport(id))}>I can’t make it</button>
                </div>
                <p className="band-note">
                  <a href={`https://www.google.com/maps/dir/?api=1&destination=${holder.lat},${holder.lng}`} target="_blank" rel="noopener noreferrer">Walking directions</a>
                </p>
              </>
            )}

            {thanks && <p key={thanks} className="band-ok enter" role="status">{thanks}</p>}
            {actionError && <p className="band-error" role="alert">{actionError}</p>}
          </div>
        </div>
      </section>

      <div className="wrap main">
        <div className="detail-grid">
          <section className="card" aria-label="Who has been told">
            <h2 className="h2">Who has been told</h2>
            <Thermometer level={r.status === 'open' ? ladderLevel(now, r) : 0} marks={ladderMarks(r)} />
            {r.status !== 'open' && <p className="muted small">The ladder stopped when someone claimed it.</p>}
          </section>
          <div className="stack">
            <section className={holder ? 'card enter' : 'card'} key={holder ? 'exact' : 'near'}>
              <h2 className="h2">{holder ? 'The exact spot' : 'Roughly where'}</h2>
              <MapView
                className="map-small"
                centre={where}
                zoom={holder ? 17 : 15}
                pins={[{ id: r.reportId, lat: where.lat, lng: where.lng, kind: holder ? 'mine' : r.status, photo: r.photoUrl, label: holder ? 'Exact spot' : 'Approximate spot' }]}
              />
              <p className="muted small">{holder ? 'Only you can see this.' : 'Approximate spot, about 100 m.'}</p>
            </section>
            <section className="card">
              {r.status === 'covered' && <img className="preview" src={r.photoUrl} alt={`${describe(r.animals, r.count)} as reported`} />}
              {r.note && <p>{r.note}</p>}
              {r.status !== 'covered' ? (
                <button type="button" className="link-btn" disabled={busy} onClick={() => act(() => addSighting(id), 'Added your sighting.')}>I just saw it too</button>
              ) : (
                <a className="btn btn-primary" href="#/">Back to the map</a>
              )}
            </section>
          </div>
        </div>
      </div>
    </Shell>
  )
}
