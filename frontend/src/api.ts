import { fetchAuthSession } from 'aws-amplify/auth'
import { config } from './config'
import type { CreateResult, Me, Profile, Report, ReportInput } from './types'

/** status 0 means the request never reached the API (offline, blocked, DNS). */
export class ApiError extends Error {
  status: number
  constructor(status: number, message: string) {
    super(message)
    this.name = 'ApiError'
    this.status = status
  }
}

interface Options {
  method?: 'GET' | 'POST' | 'PUT'
  body?: unknown
  auth?: boolean
}

async function request<T>(path: string, { method = 'GET', body, auth = false }: Options = {}): Promise<T> {
  // `npm run dev:mock` serves a fake in-memory API so every screen state can be checked offline.
  if (import.meta.env.MODE === 'mock') {
    const { handle } = await import('./dev/mock')
    return (await handle(method, path, body)) as T
  }

  const headers: Record<string, string> = {}
  if (body !== undefined) headers['Content-Type'] = 'application/json'

  if (auth) {
    // fetchAuthSession refreshes an expired ID token by itself, so long sessions keep working.
    const session = await fetchAuthSession().catch(() => null)
    const token = session?.tokens?.idToken?.toString()
    if (!token) throw new ApiError(401, 'Your session ended. Sign in again.')
    headers.Authorization = token
  }

  let res: Response
  try {
    res = await fetch(config.apiUrl + path, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) })
  } catch {
    throw new ApiError(0, "Can't reach the server. Check your connection.")
  }

  const data: unknown = await res.json().catch(() => null)
  if (!res.ok) {
    const message =
      data && typeof data === 'object' && 'error' in data && typeof data.error === 'string'
        ? data.error
        : `Something went wrong (error ${res.status}).`
    throw new ApiError(res.status, message)
  }
  return data as T
}

// The API signs a new photo link on every request. Reusing the first one for a while stops every
// image reloading on each poll.
const links = new Map<string, { url: string; at: number }>()

function steady(r: Report): Report {
  const hit = links.get(r.reportId)
  if (hit && Date.now() - hit.at < 10 * 60_000) return { ...r, photoUrl: hit.url }
  links.set(r.reportId, { url: r.photoUrl, at: Date.now() })
  return r
}

export const listReports = () => request<{ reports: Report[] }>('/reports').then((r) => r.reports.map(steady))
export const getReport = (id: string) => request<Report>(`/reports/${id}`).then(steady)
export const createReport = (input: ReportInput) => request<CreateResult>('/reports', { method: 'POST', body: input })
export const addSighting = (id: string) => request<Report>(`/reports/${id}/sightings`, { method: 'POST', body: {} }).then(steady)

export const getMe = () => request<Me>('/me', { auth: true }).then((me) => ({ ...me, claims: me.claims.map(steady) }))
export const saveMe = (profile: Profile) => request<Profile>('/me', { method: 'PUT', body: profile, auth: true })
export const claimReport = (id: string) => request<Report>(`/reports/${id}/claim`, { method: 'POST', body: {}, auth: true }).then(steady)
export const releaseReport = (id: string) => request<Report>(`/reports/${id}/release`, { method: 'POST', body: {}, auth: true }).then(steady)
export const coverReport = (id: string) => request<Report>(`/reports/${id}/covered`, { method: 'POST', body: {}, auth: true }).then(steady)
