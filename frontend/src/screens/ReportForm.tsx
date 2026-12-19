import { useState, type ChangeEvent, type FormEvent } from 'react'
import { addSighting, ApiError, createReport } from '../api'
import { MapView } from '../components/MapView'
import { Shell } from '../components/Shell'
import { config } from '../config'
import { shrinkPhoto } from '../photo'
import { go } from '../router'
import { ago, describe } from '../time'
import type { Animals, LatLng, Report } from '../types'

export function ReportForm() {
  const [photo, setPhoto] = useState<string | null>(null)
  const [pin, setPin] = useState<LatLng | null>(null)
  const [centre, setCentre] = useState<LatLng>(config.defaultCentre)
  const [landmark, setLandmark] = useState('')
  const [animals, setAnimals] = useState<Animals>('dog')
  const [count, setCount] = useState(1)
  const [note, setNote] = useState('')
  const [demo, setDemo] = useState(false)
  const [busy, setBusy] = useState(false)
  const [locating, setLocating] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [duplicate, setDuplicate] = useState<{ report: Report; distanceM: number } | null>(null)

  async function choosePhoto(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    if (!file) return
    setError(null)
    try {
      setPhoto(await shrinkPhoto(file))
    } catch {
      setError('That file could not be read as a photo. Try another one.')
    }
  }

  function locate() {
    setError(null)
    setLocating(true)
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const here = { lat: pos.coords.latitude, lng: pos.coords.longitude }
        setPin(here)
        setCentre(here)
        setLocating(false)
      },
      () => {
        setError('Your phone did not share a location. Tap the map to place the pin instead.')
        setLocating(false)
      },
      { enableHighAccuracy: true, timeout: 10_000 },
    )
  }

  async function send(confirmNew: boolean) {
    setError(null)
    if (!photo) return setError('Add a photo first. It helps the volunteer find the right dog.')
    if (!pin) return setError('Place the pin: use your location, or tap the map.')
    if (!landmark.trim()) return setError('Add a landmark, so the volunteer can find the spot.')
    setBusy(true)
    try {
      const result = await createReport({
        ...pin,
        landmark: landmark.trim(),
        note: note.trim() || undefined,
        animals,
        count,
        demoMode: demo,
        confirmNew,
        photo: photo.split(',')[1],
      })
      if ('duplicate' in result) setDuplicate({ report: result.duplicate, distanceM: result.distanceM })
      else go(`#/r/${result.report.reportId}`)
    } catch (e) {
      setError(e instanceof ApiError ? e.message : 'The report did not go through. Try again.')
    } finally {
      setBusy(false)
    }
  }

  async function sameAnimal(id: string) {
    setBusy(true)
    try {
      await addSighting(id)
      go(`#/r/${id}`)
    } catch (e) {
      setError(e instanceof ApiError ? e.message : 'Could not add your sighting. Try again.')
      setBusy(false)
    }
  }

  const submit = (e: FormEvent) => {
    e.preventDefault()
    void send(false)
  }

  if (duplicate) {
    const d = duplicate.report
    return (
      <Shell>
        <div className="card narrow">
          <h1 className="h1">Is this the same {d.animals === 'puppies' ? 'litter' : d.count > 1 ? 'dogs' : 'dog'}?</h1>
          <p className="muted">
            Someone reported {describe(d.animals, d.count).toLowerCase()} about {duplicate.distanceM} m away, {ago(d.createdAt, Date.now())}.
          </p>
          <div className="compare">
            <figure>
              <img src={d.photoUrl} alt="The earlier report" />
              <figcaption>Already reported</figcaption>
            </figure>
            <figure>
              <img src={photo ?? ''} alt="Your photo" />
              <figcaption>Your photo</figcaption>
            </figure>
          </div>
          {error && <p className="error" role="alert">{error}</p>}
          <div className="actions">
            <button type="button" className="btn btn-primary" disabled={busy} onClick={() => sameAnimal(d.reportId)}>Yes, same one</button>
            <button type="button" className="btn btn-quiet" disabled={busy} onClick={() => { setDuplicate(null); void send(true) }}>No, a different one</button>
          </div>
        </div>
      </Shell>
    )
  }

  return (
    <Shell>
      <form className="narrow stack" onSubmit={submit} noValidate>
        <div>
          <h1 className="h1">Report a stray</h1>
          <p className="muted">No account needed. It takes about 30 seconds.</p>
        </div>

        <section className="card enter">
          <h2 className="h2">Photo</h2>
          <label className={photo ? 'capture has-photo' : 'capture'}>
            {photo ? (
              <>
                <img src={photo} alt="Your photo of the animal" />
                {!busy && <span className="capture-again">Change photo</span>}
                {busy && (
                  <span className="scan">
                    <span role="status">Amazon Rekognition is looking for a dog…</span>
                  </span>
                )}
              </>
            ) : (
              <>
                <span className="capture-icon" aria-hidden="true">
                  <svg width="30" height="30" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M4 8h3l1.6-2.4h6.8L17 8h3a1 1 0 0 1 1 1v9a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V9a1 1 0 0 1 1-1z" />
                    <circle cx="12" cy="13" r="3.6" />
                  </svg>
                </span>
                <strong>Take a photo</strong>
                <small>or choose one from your phone</small>
              </>
            )}
            <input type="file" accept="image/*" capture="environment" onChange={choosePhoto} disabled={busy} />
          </label>
          <p className="muted small" style={{ margin: '12px 0 0' }}>Take it from where you are. Do not crowd or wake the animal. Photos without a dog are not accepted.</p>
        </section>

        <section className="card">
          <h2 className="h2">Where is it?</h2>
          <button type="button" className="btn btn-quiet" onClick={locate} disabled={locating}>{locating ? 'Finding you…' : 'Use my location'}</button>
          <MapView
            className="map-small"
            centre={centre}
            zoom={16}
            pins={pin ? [{ ...pin, id: 'draft', kind: 'draft', label: 'Your pin' }] : []}
            onPick={setPin}
          />
          <p className="muted small">{pin ? 'Pin placed. Tap the map to move it.' : 'Or tap the map to place a pin.'}</p>
          <label className="field">
            <span>Landmark</span>
            <input value={landmark} maxLength={120} placeholder="Behind the mess gate, next to the water tank" onChange={(e) => setLandmark(e.target.value)} />
            <small>Only the volunteer who claims this sees it.</small>
          </label>
        </section>

        <section className="card">
          <h2 className="h2">What did you see?</h2>
          <fieldset className="segmented">
            <legend>Who needs cover</legend>
            <div className="segmented-row">
              {(['dog', 'puppies'] as const).map((a) => (
                <label key={a}>
                  <input type="radio" name="animals" checked={animals === a} onChange={() => setAnimals(a)} />
                  <span>{a === 'dog' ? 'Grown dog' : 'Puppies'}</span>
                </label>
              ))}
            </div>
          </fieldset>
          <label className="field">
            <span>How many?</span>
            <input type="number" inputMode="numeric" min={1} max={20} value={count} onChange={(e) => setCount(Math.max(1, Math.min(20, Math.round(Number(e.target.value) || 1))))} />
          </label>
          <label className="field">
            <span>Anything else (optional, everyone can read this)</span>
            <textarea rows={2} maxLength={200} value={note} onChange={(e) => setNote(e.target.value)} placeholder="Shivering on bare concrete" />
          </label>
          <label className={demo ? 'demo-toggle is-on' : 'demo-toggle'}>
            <input type="checkbox" checked={demo} onChange={(e) => setDemo(e.target.checked)} />
            <span>
              <strong>Demo mode</strong>
              <small>For presentations only. Timers run in seconds instead of minutes.</small>
            </span>
          </label>
        </section>

        {error && <p className="error" role="alert">{error}</p>}
        <button type="submit" className="btn btn-primary btn-big btn-wide" disabled={busy}>
          {busy && <span className="spinner" aria-hidden="true" />}
          {busy ? 'Checking the photo…' : 'Send report'}
        </button>
      </form>
    </Shell>
  )
}
