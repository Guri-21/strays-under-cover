import { describe, expect, it } from 'vitest';
import { validateProfile, validateReport } from '../src/lib/validate';

const jpeg = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 1, 2, 3]).toString('base64');
const good = { lat: 28.6, lng: 77.2, landmark: ' Behind the mess gate ', animals: 'puppies', count: 4, photo: jpeg };

describe('a report', () => {
  it('accepts a complete one and trims text', () => {
    const r = validateReport(good);
    expect(r.landmark).toBe('Behind the mess gate');
    expect(r.demoMode).toBe(false);
    expect(r.confirmNew).toBe(false);
    expect(r.photo[0]).toBe(0xff);
  });
  it('rejects what it should', () => {
    expect(() => validateReport({ ...good, photo: undefined })).toThrow('photo is required');
    expect(() => validateReport({ ...good, photo: Buffer.from('not a photo').toString('base64') })).toThrow('JPEG');
    expect(() => validateReport({ ...good, photo: 'a'.repeat(3_000_000) })).toThrow('too large');
    expect(() => validateReport({ ...good, lat: 200 })).toThrow('lat');
    expect(() => validateReport({ ...good, animals: 'cat' })).toThrow('dog or puppies');
    expect(() => validateReport({ ...good, count: 2.5 })).toThrow('whole number');
    expect(() => validateReport({ ...good, landmark: '  ' })).toThrow('landmark');
    expect(() => validateReport([])).toThrow('JSON object');
  });
});

describe('a volunteer profile', () => {
  it('needs a name, a position and a sensible radius', () => {
    expect(validateProfile({ name: 'Meera', lat: 28.6, lng: 77.2, radiusKm: 3 }).radiusKm).toBe(3);
    expect(() => validateProfile({ name: 'Meera', lat: 28.6, lng: 77.2, radiusKm: 50 })).toThrow('radiusKm');
    expect(() => validateProfile({ lat: 28.6, lng: 77.2, radiusKm: 3 })).toThrow('name');
  });
});
