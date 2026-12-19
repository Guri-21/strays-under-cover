// Shapes of the Strays Under Cover API (see docs/api-contract.md). Times are epoch milliseconds.

export type Animals = 'dog' | 'puppies'
export type Status = 'open' | 'claimed' | 'covered'
export type Level = 'near' | 'wide' | 'coordinator'

export interface LatLng {
  lat: number
  lng: number
}

export interface Alert {
  level: Level
  status: 'sending' | 'sent' | 'dry-run'
  recipients: number
  at: number
}

export interface Report extends LatLng {
  reportId: string
  status: Status
  animals: Animals
  count: number
  note?: string
  photoUrl: string
  sightings: number
  createdAt: number
  lastSeenAt: number
  tonightLowC: number | null
  urgent: boolean
  demoMode: boolean
  cycle: number
  cycleStartedAt: number
  nextDueAt: number
  stepSeconds: number
  claimSeconds: number
  claimerName?: string
  claimedAt?: number
  coveredAt?: number
  alerts?: Alert[]
  /** Only present for the volunteer who holds the claim. */
  landmark?: string
}

export interface Profile extends LatLng {
  name: string
  radiusKm: number
}

export interface Me {
  volunteer: Profile | null
  claims: Report[]
}

export interface ReportInput extends LatLng {
  landmark: string
  note?: string
  animals: Animals
  count: number
  demoMode: boolean
  confirmNew: boolean
  /** JPEG, base64 without the data: prefix. */
  photo: string
}

export type CreateResult = { report: Report } | { duplicate: Report; distanceM: number }
