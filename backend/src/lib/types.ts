export type Animals = 'dog' | 'puppies';
export type ReportStatus = 'open' | 'claimed' | 'covered';
export type Level = 'near' | 'wide' | 'coordinator';
export type CycleKind = 'open' | 'claim';

export interface LatLng {
  lat: number;
  lng: number;
}

/** One stray (or litter) that needs cover. Times are epoch milliseconds. */
export interface ReportItem extends LatLng {
  pk: string;
  sk: 'META';
  gsi1pk?: 'ACTIVE'; // present only while open or claimed
  gsi1sk?: string;
  reportId: string;
  status: ReportStatus;
  landmark: string; // private: only the volunteer who claimed it sees this
  note?: string;
  animals: Animals;
  count: number;
  photoKey: string;
  labels: string[];
  sightings: number;
  lastSeenAt: number;
  cycle: number; // bumped on every state change, so older timers stand down
  cycleStartedAt: number;
  nextDueAt: number; // next ladder step, or when a claim runs out
  stepSeconds: number;
  claimSeconds: number;
  tonightLowC: number | null;
  urgent: boolean;
  demoMode: boolean;
  createdAt: number;
  claimedBy?: string;
  claimerName?: string;
  claimedAt?: number;
  coveredAt?: number;
  ttl: number;
}

export interface VolunteerItem extends LatLng {
  pk: string;
  sk: 'PROFILE';
  gsi1pk: 'VOLUNTEER';
  gsi1sk: string;
  sub: string;
  name: string;
  email: string;
  radiusKm: number;
  updatedAt: number;
}

export interface AlertItem {
  pk: string;
  sk: string;
  level: Level;
  cycle: number;
  status: 'sending' | 'sent' | 'dry-run';
  recipients: number;
  at: number;
  ttl: number;
}

export interface ReportInput extends LatLng {
  landmark: string;
  note?: string;
  animals: Animals;
  count: number;
  demoMode: boolean;
  confirmNew: boolean; // true after the reporter said a nearby report is a different animal
  photo: Uint8Array;
}

export interface ProfileInput extends LatLng {
  name: string;
  radiusKm: number;
}

export interface CycleInput {
  reportId: string;
  cycle: number;
  kind: CycleKind;
  stepSeconds: number;
  claimSeconds: number;
}
