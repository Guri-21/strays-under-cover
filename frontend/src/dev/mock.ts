// Development-only stand-in for the API, used by `npm run dev:mock`. It keeps a few made-up reports
// in memory and replays the same ladder as the real workflow, so every screen state can be checked
// without an account, a photo or any real email. api.ts only imports it in "mock" mode.

import { ApiError } from '../api'
import { config } from '../config'
import type { Alert, Me, Profile, Report, ReportInput } from '../types'

const centre = config.defaultCentre

/** A drawing, clearly not a photograph, used where a real report would show the volunteer a photo. */
const drawing = (fill: string) =>
  `data:image/svg+xml;utf8,${encodeURIComponent(
    `<svg xmlns='http://www.w3.org/2000/svg' viewBox='-60 -20 320 240'><rect x='-60' y='-20' width='320' height='240' fill='#1b2650'/><g fill='${fill}'><ellipse cx='105' cy='128' rx='55' ry='32'/><circle cx='62' cy='96' r='27'/><path d='M42 82 L36 52 L60 72 Z'/><path d='M70 72 L90 50 L88 84 Z'/><rect x='70' y='145' width='13' height='30' rx='6'/><rect x='135' y='145' width='13' height='30' rx='6'/></g><circle cx='54' cy='92' r='3.5' fill='#1b2650'/><text x='100' y='192' font-family='sans-serif' font-size='11' fill='#a9b4cb' text-anchor='middle'>illustration</text></svg>`,
  )}`

type Stored = Report & { landmarkText: string; claimedBy?: string }

const now0 = Date.now()
function seed(over: Partial<Stored> & Pick<Stored, 'reportId' | 'animals' | 'count' | 'lat' | 'lng' | 'landmarkText' | 'photoUrl'>): Stored {
  return {
    status: 'open', sightings: 1, createdAt: now0, lastSeenAt: now0, tonightLowC: 9, urgent: true, demoMode: true,
    cycle: 1, cycleStartedAt: now0, nextDueAt: now0 + 20_000, stepSeconds: 20, claimSeconds: 90, alerts: [],
    ...over,
  }
}

const reports: Stored[] = [
  seed({ reportId: '11111111-1111-4111-8111-111111111111', animals: 'puppies', count: 4, lat: centre.lat + 0.004, lng: centre.lng - 0.005, landmarkText: 'Behind the mess gate, next to the water tank', photoUrl: drawing('#e0902f'), note: 'Huddled on bare concrete' }),
  seed({ reportId: '22222222-2222-4222-8222-222222222222', animals: 'dog', count: 1, lat: centre.lat - 0.003, lng: centre.lng + 0.006, landmarkText: 'Bus stop opposite the library', photoUrl: drawing('#c9a27a'), status: 'claimed', claimerName: 'Arjun', claimedBy: 'other', claimedAt: now0, nextDueAt: now0 + 80_000, createdAt: now0 - 25 * 60_000, demoMode: false, urgent: false, stepSeconds: 1800, claimSeconds: 7200, sightings: 2 }),
  seed({ reportId: '33333333-3333-4333-8333-333333333333', animals: 'dog', count: 2, lat: centre.lat - 0.006, lng: centre.lng - 0.002, landmarkText: 'Under the flyover stairs', photoUrl: drawing('#9aa7c2'), createdAt: now0 - 70 * 60_000, cycleStartedAt: now0 - 70 * 60_000, stepSeconds: 1800, demoMode: false, urgent: false, tonightLowC: 12 }),
]

let volunteer: Profile | null = { name: 'Meera', lat: centre.lat, lng: centre.lng, radiusKm: 3 }
const ME = 'me'

const bump = (r: Stored, seconds: number) => {
  r.cycle += 1
  r.cycleStartedAt = Date.now()
  r.nextDueAt = Date.now() + seconds * 1000
  r.alerts = []
}

/** Adds the alerts that would have fired by now, and reopens claims that ran out. */
function tick() {
  const now = Date.now()
  for (const r of reports) {
    if (r.status === 'claimed' && now > r.nextDueAt) {
      r.status = 'open'
      r.claimerName = r.claimedBy = undefined
      bump(r, r.stepSeconds)
    }
    if (r.status !== 'open') continue
    const rungs: [Alert['level'], number, number][] = [['near', 0, 2], ['wide', 1, 5], ['coordinator', 2, 1]]
    for (const [level, step, people] of rungs) {
      const at = r.cycleStartedAt + step * r.stepSeconds * 1000
      if (now >= at && !r.alerts!.some((a) => a.level === level)) {
        r.alerts!.push({ level, status: 'dry-run', recipients: people, at })
        if (level !== 'coordinator') r.nextDueAt = at + r.stepSeconds * 1000
      }
    }
  }
}

const view = ({ landmarkText: _private, claimedBy: _who, ...r }: Stored): Report => ({
  ...r,
  lat: Math.round(r.lat * 1000) / 1000,
  lng: Math.round(r.lng * 1000) / 1000,
  alerts: [...(r.alerts ?? [])],
})
const mineView = (r: Stored): Report => ({ ...view(r), lat: r.lat, lng: r.lng, landmark: r.landmarkText })

const find = (id: string) => {
  const r = reports.find((x) => x.reportId === id)
  if (!r) throw new ApiError(404, 'This report does not exist.')
  return r
}

export async function handle(method: string, path: string, body: unknown): Promise<unknown> {
  await new Promise((done) => setTimeout(done, 150)) // feel like a network call
  tick()

  if (path === '/reports' && method === 'GET') return { reports: reports.filter((r) => r.status !== 'covered').map(view) }
  if (path === '/reports' && method === 'POST') {
    const input = body as ReportInput
    if (!input.confirmNew) {
      const near = reports.find((r) => r.status !== 'covered' && Math.hypot(r.lat - input.lat, r.lng - input.lng) < 0.0007)
      if (near) return { duplicate: view(near), distanceM: 40 }
    }
    const t = Date.now()
    const step = input.demoMode ? 15 : 900
    const r = seed({
      reportId: crypto.randomUUID(), animals: input.animals, count: input.count, lat: input.lat, lng: input.lng,
      landmarkText: input.landmark, note: input.note, photoUrl: `data:image/jpeg;base64,${input.photo}`,
      createdAt: t, cycleStartedAt: t, lastSeenAt: t, stepSeconds: step, nextDueAt: t + step * 1000,
      demoMode: input.demoMode, claimSeconds: input.demoMode ? 90 : 7200, alerts: [],
    })
    reports.unshift(r)
    tick()
    return { report: view(r) }
  }

  if (path === '/me' && method === 'GET') {
    const me: Me = { volunteer, claims: reports.filter((r) => r.claimedBy === ME && r.status === 'claimed').map(mineView) }
    return me
  }
  if (path === '/me' && method === 'PUT') return (volunteer = body as Profile)

  const match = /^\/reports\/([^/]+)(?:\/(\w+))?$/.exec(path)
  if (!match) throw new ApiError(404, 'Not found.')
  const r = find(match[1])
  const action = match[2]
  if (!action) return view(r)
  if (action === 'sightings') {
    r.sightings += 1
    r.lastSeenAt = Date.now()
    return view(r)
  }
  if (action === 'claim') {
    if (!volunteer) throw new ApiError(409, 'Tell us your name and area first, then claim.')
    if (r.status !== 'open') throw new ApiError(409, 'Someone else has just claimed this one.')
    bump(r, r.claimSeconds)
    Object.assign(r, { status: 'claimed', claimerName: volunteer.name, claimedBy: ME, claimedAt: Date.now() })
    return mineView(r)
  }
  if (r.claimedBy !== ME || r.status !== 'claimed') throw new ApiError(409, 'You do not hold this claim.')
  if (action === 'release') {
    bump(r, r.stepSeconds)
    Object.assign(r, { status: 'open', claimerName: undefined, claimedBy: undefined })
    tick()
    return view(r)
  }
  Object.assign(r, { status: 'covered', coveredAt: Date.now(), cycle: r.cycle + 1 })
  return view(r)
}
