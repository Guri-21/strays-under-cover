import type { APIGatewayProxyEventV2WithJWTAuthorizer } from 'aws-lambda';
import { HttpError, json } from '../lib/http';
import {
  activeReports,
  addSighting,
  claim,
  claimerView,
  cover,
  createReport,
  detailView,
  getVolunteer,
  publicView,
  release,
  requireReport,
  saveVolunteer,
} from '../lib/store';
import type { VolunteerItem } from '../lib/types';
import { REPORT_ID, validateProfile, validateReport } from '../lib/validate';

type ApiEvent = APIGatewayProxyEventV2WithJWTAuthorizer;

function parseBody(event: ApiEvent): unknown {
  if (!event.body) return {};
  const raw = event.isBase64Encoded ? Buffer.from(event.body, 'base64').toString('utf8') : event.body;
  try {
    return JSON.parse(raw);
  } catch {
    throw new HttpError(400, 'Request body is not valid JSON.');
  }
}

function userFrom(event: ApiEvent): { sub: string; email: string } {
  const claims = event.requestContext.authorizer?.jwt?.claims;
  const sub = claims?.sub;
  const email = claims?.email;
  if (typeof sub !== 'string' || typeof email !== 'string') throw new HttpError(401, 'Please sign in again.');
  return { sub, email };
}

function idFrom(event: ApiEvent): string {
  const id = event.pathParameters?.id ?? '';
  if (!REPORT_ID.test(id)) throw new HttpError(404, 'This report does not exist.');
  return id;
}

const profile = (v: VolunteerItem) => ({ name: v.name, lat: v.lat, lng: v.lng, radiusKm: v.radiusKm });

export async function handler(event: ApiEvent) {
  try {
    switch (event.routeKey) {
      case 'GET /reports':
        return json(200, { reports: await Promise.all((await activeReports()).map(publicView)) });

      case 'POST /reports': {
        const result = await createReport(validateReport(parseBody(event)));
        if ('duplicate' in result) {
          return json(200, { duplicate: await publicView(result.duplicate), distanceM: result.distanceM });
        }
        return json(201, { report: await detailView(result.report) });
      }
      case 'GET /reports/{id}':
        return json(200, await detailView(await requireReport(idFrom(event))));
      case 'POST /reports/{id}/sightings':
        return json(200, await detailView(await addSighting(idFrom(event))));

      case 'GET /me': {
        const { sub } = userFrom(event);
        const volunteer = await getVolunteer(sub);
        const mine = (await activeReports()).filter((r) => r.claimedBy === sub);
        return json(200, { volunteer: volunteer ? profile(volunteer) : null, claims: await Promise.all(mine.map(claimerView)) });
      }
      case 'PUT /me': {
        const { sub, email } = userFrom(event);
        return json(200, profile(await saveVolunteer(sub, email, validateProfile(parseBody(event)))));
      }
      case 'POST /reports/{id}/claim':
        return json(200, await claimerView(await claim(idFrom(event), userFrom(event).sub)));
      case 'POST /reports/{id}/release':
        return json(200, await detailView(await release(idFrom(event), userFrom(event).sub)));
      case 'POST /reports/{id}/covered':
        return json(200, await detailView(await cover(idFrom(event), userFrom(event).sub)));

      default:
        throw new HttpError(404, 'Not found.');
    }
  } catch (e) {
    if (e instanceof HttpError) return json(e.status, { error: e.message });
    // Log the error type only: messages can contain request data.
    console.error(JSON.stringify({ msg: 'unhandled-error', name: (e as Error)?.name }));
    return json(500, { error: 'Something went wrong. Please try again.' });
  }
}
