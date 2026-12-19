import { DetectLabelsCommand, RekognitionClient } from '@aws-sdk/client-rekognition';
import { GetObjectCommand, PutObjectCommand, S3Client } from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import { HttpError } from './http';

const rekognition = new RekognitionClient({});
const s3 = new S3Client({});
const BUCKET = process.env.PHOTO_BUCKET ?? '';

const DOG_LABELS = new Set(['Dog', 'Puppy', 'Canine']);
// A plain colour square still draws guesses in the 50s and 60s, so the dog label must be a confident one.
export const DOG_MIN_CONFIDENCE = 75;

export const looksLikeDog = (labels: { Name?: string; Confidence?: number }[]) =>
  labels.some((l) => DOG_LABELS.has(l.Name ?? '') && (l.Confidence ?? 0) >= DOG_MIN_CONFIDENCE);

/**
 * The gatekeeper for reports that need no account: only a photo with a dog in it is accepted,
 * which also keeps junk and spam off the map. PHOTO_CHECK=off exists for end-to-end tests only.
 */
export async function checkPhoto(bytes: Uint8Array): Promise<string[]> {
  if (process.env.PHOTO_CHECK === 'off') return ['check-off'];
  let found: { Name?: string; Confidence?: number }[];
  try {
    const res = await rekognition.send(new DetectLabelsCommand({ Image: { Bytes: bytes }, MaxLabels: 15, MinConfidence: 55 }));
    found = res.Labels ?? [];
  } catch (e) {
    const name = (e as Error).name;
    if (name === 'InvalidImageFormatException' || name === 'ImageTooLargeException') {
      throw new HttpError(400, 'That photo could not be read. Try another one.');
    }
    console.error(JSON.stringify({ msg: 'photo-check-failed', name }));
    throw new HttpError(503, 'We could not check the photo just now. Please try again in a moment.');
  }
  if (!looksLikeDog(found)) {
    throw new HttpError(422, 'We could not see a dog in that photo. Try again from a little closer, in better light.');
  }
  return found.map((l) => l.Name ?? '').filter(Boolean);
}

export async function savePhoto(reportId: string, bytes: Uint8Array): Promise<string> {
  const key = `reports/${reportId}.jpg`;
  await s3.send(new PutObjectCommand({ Bucket: BUCKET, Key: key, Body: bytes, ContentType: 'image/jpeg' }));
  return key;
}

/** The bucket is private; the app gets a link that works for one hour. */
export function photoUrl(key: string): Promise<string> {
  return getSignedUrl(s3, new GetObjectCommand({ Bucket: BUCKET, Key: key }), { expiresIn: 3600 });
}
