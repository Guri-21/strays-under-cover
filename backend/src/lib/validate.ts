import { HttpError } from './http';
import type { ProfileInput, ReportInput } from './types';

/** About 1.5 MB of photo. The app shrinks pictures to roughly 200 KB before sending. */
export const MAX_PHOTO_BYTES = 1_500_000;

function asObject(body: unknown): Record<string, unknown> {
  if (typeof body !== 'object' || body === null || Array.isArray(body)) {
    throw new HttpError(400, 'Request body must be a JSON object.');
  }
  return body as Record<string, unknown>;
}

function text(v: unknown, field: string, max: number): string {
  if (typeof v !== 'string' || v.trim().length === 0) throw new HttpError(400, `${field} is required.`);
  const s = v.trim();
  if (s.length > max) throw new HttpError(400, `${field} must be at most ${max} characters.`);
  return s;
}

function numberIn(v: unknown, field: string, min: number, max: number): number {
  if (typeof v !== 'number' || !Number.isFinite(v) || v < min || v > max) {
    throw new HttpError(400, `${field} must be a number from ${min} to ${max}.`);
  }
  return v;
}

function position(b: Record<string, unknown>) {
  return { lat: numberIn(b.lat, 'lat', -90, 90), lng: numberIn(b.lng, 'lng', -180, 180) };
}

function jpeg(v: unknown): Uint8Array {
  if (typeof v !== 'string' || v.length === 0) throw new HttpError(400, 'A photo is required.');
  if (v.length > Math.ceil((MAX_PHOTO_BYTES * 4) / 3)) throw new HttpError(413, 'That photo is too large.');
  const bytes = Buffer.from(v, 'base64');
  if (bytes.length < 4 || bytes[0] !== 0xff || bytes[1] !== 0xd8 || bytes[2] !== 0xff) {
    throw new HttpError(400, 'The photo must be a JPEG.');
  }
  return bytes;
}

export function validateReport(body: unknown): ReportInput {
  const b = asObject(body);
  if (b.animals !== 'dog' && b.animals !== 'puppies') throw new HttpError(400, 'animals must be dog or puppies.');
  const count = numberIn(b.count, 'count', 1, 20);
  if (!Number.isInteger(count)) throw new HttpError(400, 'count must be a whole number.');
  const note = typeof b.note === 'string' && b.note.trim() ? text(b.note, 'note', 200) : undefined;
  return {
    ...position(b),
    landmark: text(b.landmark, 'landmark', 120),
    note,
    animals: b.animals,
    count,
    demoMode: b.demoMode === true,
    confirmNew: b.confirmNew === true,
    photo: jpeg(b.photo),
  };
}

export function validateProfile(body: unknown): ProfileInput {
  const b = asObject(body);
  return { ...position(b), name: text(b.name, 'name', 60), radiusKm: numberIn(b.radiusKm, 'radiusKm', 0.5, 10) };
}

export const REPORT_ID = /^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/;
