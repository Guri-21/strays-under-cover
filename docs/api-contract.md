# Strays Under Cover API

Region `ap-southeast-2`. The base URL and Cognito ids are stack outputs (`ApiUrl`, `UserPoolId`, `UserPoolClientId`).

- JSON in and out. Times are **epoch milliseconds**. Errors look like `{ "error": "message" }`.
- Volunteer routes need the Cognito **ID token** in `Authorization` (a `Bearer ` prefix is also accepted).
- The app polls about every 10 seconds.

| Method and path | Auth | What it does |
|---|---|---|
| `GET /reports` | none | `{ reports: Report[] }`: open and claimed, newest first |
| `POST /reports` | none | New report. `201 { report }`, or `200 { duplicate, distanceM }` when one is already within 75 m |
| `GET /reports/{id}` | none | One report with its alerts |
| `POST /reports/{id}/sightings` | none | "I saw it too" |
| `GET /me` | volunteer | `{ volunteer, claims }`; claims include the exact pin and landmark |
| `PUT /me` | volunteer | `{ name, lat, lng, radiusKm }` (0.5 to 10) |
| `POST /reports/{id}/claim` | volunteer | One winner; `409` for everyone else, or when there is no profile yet |
| `POST /reports/{id}/release` | claimer | Back to open |
| `POST /reports/{id}/covered` | claimer | Done; leaves the map |

## New report
```json
{ "lat": 28.61, "lng": 77.21, "landmark": "Behind the mess gate", "animals": "puppies", "count": 4,
  "note": "optional, public", "demoMode": false, "confirmNew": false, "photo": "<JPEG as base64, under 1.5 MB>" }
```
`400` bad input, `413` photo too large, `422` no dog found in the photo, `503` the photo check is unavailable.

## Report (public)
`reportId, status (open|claimed|covered), lat, lng (blurred to 3 decimals), animals, count, note, photoUrl (expires in 1 h), sightings, createdAt, lastSeenAt, tonightLowC, urgent, demoMode, cycle, cycleStartedAt, nextDueAt, stepSeconds, claimSeconds, claimerName (first name), claimedAt, coveredAt, alerts: [{ level: near|wide|coordinator, status: sending|sent|dry-run, recipients, at }]`

The landmark and exact position are never in the public shape.

## Timings (seconds)
| | wait between steps | time to deliver |
|---|---|---|
| Real | 1800 (900 if urgent) | 7200 |
| Demo | 30 (15 if urgent) | 90 |

Urgent means puppies, or a forecast low of 10 °C or colder.
