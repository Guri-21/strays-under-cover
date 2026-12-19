import { describe, expect, it } from 'vitest';
import { approx, distanceKm } from '../src/lib/geo';
import { buildMessage, isDryRun } from '../src/lib/email';
import { looksLikeDog } from '../src/lib/photo';
import { decide, isUrgent, timings, wantsLevel } from '../src/lib/rules';
import type { ReportItem } from '../src/lib/types';
import { lowOverNext } from '../src/lib/weather';

const report = (over: Partial<ReportItem> = {}) => ({ status: 'open', cycle: 3, ...over }) as ReportItem;

describe('timers stand down when they should', () => {
  it('proceeds only for the current cycle in the expected state', () => {
    expect(decide(report(), 3, 'open')).toEqual({ proceed: true });
    expect(decide(report({ status: 'claimed' }), 3, 'claim')).toEqual({ proceed: true });
  });
  it('stands down after a claim, a newer cycle, cover or deletion', () => {
    expect(decide(report({ status: 'claimed', cycle: 4 }), 3, 'open')).toEqual({ proceed: false, reason: 'superseded' });
    expect(decide(report({ status: 'claimed' }), 3, 'open')).toEqual({ proceed: false, reason: 'superseded' });
    expect(decide(report(), 3, 'claim')).toEqual({ proceed: false, reason: 'superseded' });
    expect(decide(report({ status: 'covered' }), 3, 'open')).toEqual({ proceed: false, reason: 'covered' });
    expect(decide(undefined, 3, 'open')).toEqual({ proceed: false, reason: 'missing' });
  });
});

describe('the colder the night, the faster it widens', () => {
  it('treats puppies or a cold night as urgent', () => {
    expect(isUrgent('puppies', 25)).toBe(true);
    expect(isUrgent('dog', 10)).toBe(true);
    expect(isUrgent('dog', 14)).toBe(false);
    expect(isUrgent('dog', null)).toBe(false);
  });
  it('halves the wait between steps when urgent, but not the time to deliver', () => {
    expect(timings(false, false)).toEqual({ stepSeconds: 1800, claimSeconds: 7200 });
    expect(timings(false, true)).toEqual({ stepSeconds: 900, claimSeconds: 7200 });
    expect(timings(true, true)).toEqual({ stepSeconds: 15, claimSeconds: 90 });
  });
});

describe('who hears, and when', () => {
  it('tells volunteers within 1 km first and the rest of their radius next', () => {
    expect(wantsLevel(0.4, 3, 'near')).toBe(true);
    expect(wantsLevel(2, 3, 'near')).toBe(false);
    expect(wantsLevel(2, 3, 'wide')).toBe(true);
    expect(wantsLevel(4, 3, 'wide')).toBe(false);
    expect(wantsLevel(0.8, 0.5, 'near')).toBe(false); // outside what they offered
  });
  it('measures distance and blurs public positions', () => {
    const a = { lat: 28.6139, lng: 77.209 };
    expect(distanceKm(a, { lat: 28.6229, lng: 77.209 })).toBeCloseTo(1.0, 1);
    expect(approx({ lat: 28.613912, lng: 77.209055 })).toEqual({ lat: 28.614, lng: 77.209 });
  });
});

describe('the photo gate', () => {
  it('needs a confident dog label, so noise never passes', () => {
    expect(looksLikeDog([{ Name: 'Dog', Confidence: 96 }])).toBe(true);
    expect(looksLikeDog([{ Name: 'Puppy', Confidence: 80 }])).toBe(true);
    expect(looksLikeDog([{ Name: 'Canine', Confidence: 56 }])).toBe(false);
    expect(looksLikeDog([{ Name: 'Cat', Confidence: 99 }])).toBe(false);
  });
});

describe('tonight’s low', () => {
  it('takes the minimum of the next hours in the place’s own time zone', () => {
    const forecast = {
      utc_offset_seconds: 19800,
      hourly: {
        time: ['2026-12-19T12:00', '2026-12-19T18:00', '2026-12-20T05:00', '2026-12-20T15:00'],
        temperature_2m: [2, 15, 8, 1],
      },
    };
    const now = Date.parse('2026-12-19T12:00:00Z'); // 17:30 local
    expect(lowOverNext(forecast, now)).toBe(8);
    expect(lowOverNext({ ...forecast, hourly: { time: [], temperature_2m: [] } }, now)).toBeNull();
  });
});

describe('emails', () => {
  it('never promises a location and always carries the safety line', () => {
    const m = buildMessage('near', { animals: 'puppies', count: 4, tonightLowC: 7.6, link: 'https://x/#/r/1' });
    expect(m.subject).toContain('4 puppies');
    expect(m.text).toContain('8 °C');
    expect(m.text).toContain('Do not handle an injured or aggressive animal');
    expect(m.text).toContain('after you claim');
  });
  it('is dry-run until a real sender is set', () => {
    expect(isDryRun('')).toBe(true);
    expect(isDryRun('not-configured@example.com')).toBe(true);
    expect(isDryRun('me@college.ac.in')).toBe(false);
  });
});
