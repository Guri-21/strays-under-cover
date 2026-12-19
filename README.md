# Strays Under Cover

**Tonight gets cold, and some dogs have nothing to sleep on.** Anyone can report a stray or a litter with a photo and a pin. A volunteer claims it and brings a gunny sack or blanket. If nobody claims it, more people hear. Built for **WeMakeDevs x AWS Winter Hacks 2026**.

**Live app: https://strays-under-cover.amplify.app**

> This is about warmth and bedding, not rescue or treatment. Do not handle an injured or aggressive animal; call a local animal helpline.

## The problem
People notice shivering strays every winter evening. Most walk on, because they do not know who would come, and two people who do care often end up at the same dog while another gets nobody.

## How it works
1. **Report**, no account needed: a photo, a map pin and a landmark. A photo without a dog in it is turned away.
2. **Volunteers hear, nearest first:** those within 1 km at once, then those further out, then a coordinator. Puppies, or a night at 10 °C or colder, move twice as fast.
3. **One person claims it.** Only they get the exact spot. If it is not marked covered in time, it opens again.
4. **Cover is down.** The report leaves the map.

## Architecture
```mermaid
flowchart LR
  W[Web app] --> G[API Gateway HTTP API]
  W -->|map tiles| M[Amazon Location]
  W -->|sign in| C[Cognito]
  G --> A[API Lambda]
  A -->|is it a dog?| R[Rekognition]
  A --> S3[(S3 photos)]
  A <--> D[(DynamoDB)]
  A -->|one run per cycle| F[Step Functions Standard]
  F -->|wait, then call| E[Escalate Lambda]
  E <--> D
  E -->|email| SES[SES]
```

| Piece | AWS service | Why |
|---|---|---|
| Photo gate | Rekognition `DetectLabels` | Reporting needs no account, so the photo itself is the check against junk |
| Photos | S3, private | Links expire after an hour; photos expire after 30 days |
| Timers | Step Functions **Standard** | Waits can be hours, and every run is visible |
| Data | DynamoDB single table, TTL | Reports, volunteers and alert records |
| API | API Gateway HTTP API, Cognito JWT on volunteer routes, throttled | Public reporting, signed-in claiming |
| Map | Amazon Location | A key restricted to map tiles and to the app's own addresses |
| Hosting | AWS Amplify | Serves the built web app over HTTPS, which phones need for location |
| Infrastructure | AWS SAM | One template describes everything |

## The engineering that matters
- **One winner per claim.** A claim is a single conditional write. A second tap is told someone else got there.
- **Old timers stand down.** Claim, release, expiry and cover each start a new cycle. A workflow run from an older cycle re-reads the report and does nothing.
- **No double emails.** Each alert is reserved with a conditional write before it is sent.
- **Duplicates merge.** A report within 75 m of an open one asks "is this the same dog?" before adding a second pin.
- **Privacy and safety by design.** The public map blurs positions to about 100 m, so it cannot lead someone to an animal. The exact pin and landmark go only to the claimer. Photos are re-encoded in the browser, which strips the reporter's GPS metadata.
- **Winter is in the logic.** Tonight's forecast low (Open-Meteo) decides how fast a report widens. A weather failure never blocks a report.

## Project layout
```
backend/            SAM template, Lambda handlers, Step Functions definition, tests
  template.yaml
  statemachine/rescue.asl.json
  src/lib/          rules (pure, unit tested), store, photo, weather, email
  src/handlers/     api.ts (HTTP routes) and escalate.ts (workflow step)
  test/             unit tests (Vitest)
  scripts/e2e.sh    end-to-end checks against the deployed stack
frontend/           Vite + React + TypeScript
  src/screens/      Home (map), ReportForm, ReportDetail, Volunteer, About
  src/dev/mock.ts   in-memory fake API for `npm run dev:mock`
docs/api-contract.md
DESIGN.md
```

## Run it
Needs Node.js 20 or newer, the AWS CLI (signed in) and the AWS SAM CLI.

```bash
cd backend
npm install
npm test
npm run typecheck
sam build && sam deploy
```
End-to-end checks create reports without real dog photos, so deploy with the photo check off, run them, and turn it back on:
```bash
sam deploy --parameter-overrides PhotoCheck=off && bash scripts/e2e.sh; sam deploy --parameter-overrides PhotoCheck=on
```
The web app reads the stack's outputs from `frontend/.env.local` (see `frontend/.env.example`):
```bash
cd frontend
npm install
npm run dev        # real API, http://localhost:5173
npm run dev:mock   # made-up data, no account or AWS needed
```
Until a verified SES sender is set (`SenderEmail=`), alerts are recorded as **dry run** and no email is sent.

## Demo mode
Real timers run for minutes or hours. The "Demo mode" switch on the report form runs them in seconds, and the app labels it wherever it applies.

## AI tools used
An AI coding assistant wrote and tested nearly all of the backend and the web app under the team's direction.

## Credits and licences
| Item | Licence |
|---|---|
| React, React DOM, Vite | MIT |
| `aws-amplify` (sign-in only), `@aws-sdk/s3-request-presigner` | Apache-2.0 |
| MapLibre GL JS | BSD-3-Clause |
| Bricolage Grotesque, Hind (bundled fonts) | SIL Open Font License 1.1 |
| Weather data: Open-Meteo | CC BY 4.0 |
| Maps: Amazon Location Service | AWS service terms; attribution shown on the map |

All people and reports in demos are made up. Drawings in mock mode are labelled as illustrations.
