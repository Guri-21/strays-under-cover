// Public identifiers of the deployed stack (region ap-southeast-2). None of these are secrets; the map
// key is restricted by AWS to map tiles and to the app's own addresses. Values are set after deploy.
export const config = {
  region: 'ap-southeast-2',
  apiUrl: import.meta.env.VITE_API_URL ?? '',
  userPoolId: import.meta.env.VITE_USER_POOL_ID ?? '',
  userPoolClientId: import.meta.env.VITE_USER_POOL_CLIENT_ID ?? '',
  /** Amazon Location Service API key. Without it the app draws a simple stand-in map. */
  mapKey: import.meta.env.VITE_MAP_KEY ?? '',
  /** Where the map opens before there are any reports (central Delhi). */
  defaultCentre: { lat: 28.6139, lng: 77.209 },
  pollMs: 10_000,
} as const
