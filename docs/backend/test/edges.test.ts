// Generated with an AI coding assistant.
// Boundary cases for the pure rules and validation.
import { describe, expect, it } from 'vitest';
import { approx } from '../src/lib/geo';
import { wantsLevel } from '../src/lib/rules';
import { REPORT_ID, validateProfile } from '../src/lib/validate';

describe('edges', () => {
  it('counts exactly 1 km as near, not further out', () => {
    expect(wantsLevel(1, 3, 'near')).toBe(true);
    expect(wantsLevel(1, 3, 'wide')).toBe(false);
  });

  it('blurs positions south and west of zero too', () => {
    expect(approx({ lat: -33.868812, lng: -70.648201 })).toEqual({ lat: -33.869, lng: -70.648 });
  });

  it('accepts only a report id in its own format', () => {
    expect(REPORT_ID.test('123e4567-e89b-12d3-a456-426614174000')).toBe(true);
    expect(REPORT_ID.test('123e4567-e89b-12d3-a456-426614174000/claim')).toBe(false);
    expect(REPORT_ID.test('VOL#someone')).toBe(false);
  });

  it('refuses a longitude off the globe', () => {
    expect(() => validateProfile({ name: 'Meera', lat: 28.6, lng: 181, radiusKm: 3 })).toThrow('lng');
  });
});
