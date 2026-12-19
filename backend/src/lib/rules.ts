// The decisions that matter, kept free of AWS calls so they can be unit tested.
import type { Animals, CycleKind, Level, ReportItem } from './types';

/** A night at or below this counts as cold (our own threshold, not a veterinary one). */
export const COLD_C = 10;
/** Reports closer than this are probably the same animal. */
export const DUPLICATE_M = 75;
/** Volunteers within this distance hear first. */
export const NEAR_KM = 1;

const TIMINGS = {
  real: { stepSeconds: 30 * 60, claimSeconds: 2 * 60 * 60 },
  demo: { stepSeconds: 30, claimSeconds: 90 },
} as const;

export function isUrgent(animals: Animals, tonightLowC: number | null): boolean {
  return animals === 'puppies' || (tonightLowC !== null && tonightLowC <= COLD_C);
}

/** Urgent reports (puppies, or a cold night) widen twice as fast. */
export function timings(demoMode: boolean, urgent: boolean) {
  const base = demoMode ? TIMINGS.demo : TIMINGS.real;
  return { stepSeconds: urgent ? base.stepSeconds / 2 : base.stepSeconds, claimSeconds: base.claimSeconds };
}

export type Decision = { proceed: true } | { proceed: false; reason: 'missing' | 'superseded' | 'covered' };

/** Re-checked before every send and before expiring a claim, so an old timer never acts. */
export function decide(report: ReportItem | undefined, inputCycle: number, kind: CycleKind): Decision {
  if (!report) return { proceed: false, reason: 'missing' };
  if (report.status === 'covered') return { proceed: false, reason: 'covered' };
  const expected = kind === 'claim' ? 'claimed' : 'open';
  if (report.cycle !== inputCycle || report.status !== expected) return { proceed: false, reason: 'superseded' };
  return { proceed: true };
}

/** Which rung of the ladder a volunteer belongs to, given how far they are and how far they will go. */
export function wantsLevel(distanceKm: number, radiusKm: number, level: Level): boolean {
  const near = Math.min(NEAR_KM, radiusKm);
  if (level === 'near') return distanceKm <= near;
  if (level === 'wide') return distanceKm > near && distanceKm <= radiusKm;
  return false; // the coordinator is an address, not a volunteer
}
