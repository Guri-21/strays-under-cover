import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { ApiError, getMe, saveMe } from '../api'
import { useAuth } from '../auth'
import { MapView } from '../components/MapView'
import { ReportCard } from '../components/ReportCard'
import { Shell } from '../components/Shell'
import { config } from '../config'
import { go } from '../router'
import { useNow } from '../time'
import type { LatLng, Me } from '../types'
import { SignIn } from './SignIn'

const RADII = [1, 3, 5]

export function Volunteer({ next }: { next: string | null }) {
  const { state, signOut } = useAuth()
  const [me, setMe] = useState<Me | null>(null)
  const [error, setError] = useState<string | null>(null)
  const now = useNow()

  const load = useCallback(async () => {
    try {
      setMe(await getMe())
      setError(null)
    } catch (e) {
      setError(e instanceof ApiError ? e.message : 'Could not load your details.')
    }
  }, [])
  useEffect(() => {
    if (state.status === 'signedIn') void load()
  }, [state.status, load])

  if (state.status === 'loading') {
    return (
      <Shell current="volunteer">
        <p className="muted" role="status">Loading…</p>
      </Shell>
    )
  }
  if (state.status === 'signedOut') {
    return (
      <Shell current="volunteer">
        <SignIn />
      </Shell>
    )
  }

  return (
    <Shell current="volunteer">
      <div className="volunteer">
        <div>
          <h1 className="h1">{me?.volunteer ? `Hello, ${me.volunteer.name.split(' ')[0]}` : 'Where can you help?'}</h1>
          <p className="muted">
            Signed in as {state.email}. <button type="button" className="link-btn" onClick={() => void signOut()}>Sign out</button>
          </p>
        </div>
        {error && <p className="error" role="alert">{error}</p>}
        {me && (
          <>
            {me.claims.length > 0 && (
              <section aria-labelledby="claims-h">
                <h2 id="claims-h" className="h2">You said you would bring cover</h2>
                <ul className="report-list">
                  {me.claims.map((r) => (
                    <ReportCard key={r.reportId} report={r} now={now} />
                  ))}
                </ul>
              </section>
            )}
            <ProfileForm
              key={me.volunteer ? 'saved' : 'new'}
              me={me}
              onSaved={async () => {
                await load()
                if (next) go(`#/r/${next}`)
              }}
              returning={!!next}
            />
          </>
        )}
      </div>
    </Shell>
  )
}

function ProfileForm({ me, onSaved, returning }: { me: Me; onSaved: () => Promise<void>; returning: boolean }) {
  const saved = me.volunteer
  const [name, setName] = useState(saved?.name ?? '')
  const [pin, setPin] = useState<LatLng | null>(saved ? { lat: saved.lat, lng: saved.lng } : null)
  const [centre, setCentre] = useState<LatLng>(saved ?? config.defaultCentre)
  const [radiusKm, setRadius] = useState(saved?.radiusKm ?? 3)
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)

  function locate() {
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const here = { lat: pos.coords.latitude, lng: pos.coords.longitude }
        setPin(here)
        setCentre(here)
      },
      () => setError('Your phone did not share a location. Tap the map instead.'),
      { timeout: 10_000 },
    )
  }

  async function submit(e: FormEvent) {
    e.preventDefault()
    setError(null)
    setMessage(null)
    if (!name.trim()) return setError('Add your name.')
    if (!pin) return setError('Place your area on the map.')
    setBusy(true)
    try {
      await saveMe({ name: name.trim(), ...pin, radiusKm })
      setMessage('Saved.')
      await onSaved()
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not save. Try again.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <form className="card" onSubmit={submit} noValidate>
      <h2 className="h2">Your area</h2>
      <p className="muted">We email you about strays near this point. The pin is never shown to anyone.</p>
      <label className="field">
        <span>Your name</span>
        <input value={name} maxLength={60} autoComplete="name" onChange={(e) => setName(e.target.value)} />
      </label>
      <button type="button" className="btn btn-quiet" onClick={locate}>Use my location</button>
      <MapView
        className="map-small"
        centre={centre}
        zoom={14}
        pins={pin ? [{ ...pin, id: 'home', kind: 'draft', label: 'Your area' }] : []}
        onPick={setPin}
      />
      <fieldset className="segmented">
        <legend>How far will you go?</legend>
        <div className="segmented-row">
          {RADII.map((r) => (
            <label key={r}>
              <input type="radio" name="radius" checked={radiusKm === r} onChange={() => setRadius(r)} />
              <span>{r} km</span>
            </label>
          ))}
        </div>
      </fieldset>
      {error && <p className="error" role="alert">{error}</p>}
      {message && <p className="flash" role="status">{message}</p>}
      <button type="submit" className="btn btn-primary" disabled={busy}>
        {busy ? 'Saving…' : returning ? 'Save and go back to the report' : 'Save my area'}
      </button>
    </form>
  )
}
