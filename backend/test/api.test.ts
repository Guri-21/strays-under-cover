// Generated with an AI coding assistant.
// The HTTP layer: what each route accepts, refuses and reveals. The store is a fake.
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { handler } from '../src/handlers/api';
import { HttpError } from '../src/lib/http';
import * as store from '../src/lib/store';

vi.mock('../src/lib/store', () => ({
  activeReports: vi.fn(),
  addSighting: vi.fn(),
  claim: vi.fn(),
  claimerView: vi.fn(),
  cover: vi.fn(),
  createReport: vi.fn(),
  detailView: vi.fn(),
  getVolunteer: vi.fn(),
  publicView: vi.fn(),
  release: vi.fn(),
  requireReport: vi.fn(),
  saveVolunteer: vi.fn(),
}));

const ID = '123e4567-e89b-12d3-a456-426614174000';
const USER = { sub: 'v1', email: 'meera@example.com' };
const PHOTO = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 1, 2]).toString('base64');
const REPORT = { lat: 28.6, lng: 77.2, landmark: 'Near the gate', animals: 'dog', count: 1, photo: PHOTO };

interface Options {
  id?: string;
  body?: string;
  user?: object;
}

async function call(routeKey: string, { id, body, user }: Options = {}) {
  const event = {
    routeKey,
    body,
    isBase64Encoded: false,
    pathParameters: id ? { id } : undefined,
    requestContext: { authorizer: user ? { jwt: { claims: user } } : undefined },
  };
  const response = await handler(event as unknown as Parameters<typeof handler>[0]);
  return { status: response.statusCode, data: JSON.parse(response.body) };
}

beforeEach(() => {
  vi.clearAllMocks();
});

describe('public routes', () => {
  it('lists every active report through the public view', async () => {
    vi.mocked(store.activeReports).mockResolvedValue([{ reportId: 'a' }, { reportId: 'b' }] as never);
    vi.mocked(store.publicView).mockImplementation(async (r) => ({ reportId: r.reportId }) as never);
    const { status, data } = await call('GET /reports');
    expect(status).toBe(200);
    expect(data.reports).toEqual([{ reportId: 'a' }, { reportId: 'b' }]);
  });

  it('refuses a body that is not JSON', async () => {
    const { status } = await call('POST /reports', { body: '{nope' });
    expect(status).toBe(400);
    expect(store.createReport).not.toHaveBeenCalled();
  });

  it('refuses a report without a photo', async () => {
    const { status, data } = await call('POST /reports', { body: JSON.stringify({ ...REPORT, photo: undefined }) });
    expect(status).toBe(400);
    expect(data.error).toContain('photo');
    expect(store.createReport).not.toHaveBeenCalled();
  });

  it('answers 201 for a new report and 200 for a likely duplicate', async () => {
    vi.mocked(store.createReport).mockResolvedValueOnce({ report: {} } as never);
    vi.mocked(store.createReport).mockResolvedValueOnce({ duplicate: {}, distanceM: 20 } as never);
    expect((await call('POST /reports', { body: JSON.stringify(REPORT) })).status).toBe(201);
    const second = await call('POST /reports', { body: JSON.stringify(REPORT) });
    expect(second.status).toBe(200);
    expect(second.data.distanceM).toBe(20);
  });

  it('does not look up a malformed report id', async () => {
    const { status } = await call('GET /reports/{id}', { id: 'VOL#v1' });
    expect(status).toBe(404);
    expect(store.requireReport).not.toHaveBeenCalled();
  });

  it('answers 404 for a route that does not exist', async () => {
    expect((await call('DELETE /reports')).status).toBe(404);
  });
});

describe('volunteer routes', () => {
  it('will not claim without a signed-in user', async () => {
    const { status } = await call('POST /reports/{id}/claim', { id: ID });
    expect(status).toBe(401);
    expect(store.claim).not.toHaveBeenCalled();
  });

  it('claims as the user named in the token', async () => {
    vi.mocked(store.claim).mockResolvedValue({} as never);
    vi.mocked(store.claimerView).mockResolvedValue({} as never);
    await call('POST /reports/{id}/claim', { id: ID, user: USER });
    expect(store.claim).toHaveBeenCalledWith(ID, 'v1');
  });

  it('passes on the reason when a claim is lost', async () => {
    vi.mocked(store.claim).mockRejectedValue(new HttpError(409, 'Someone else has just claimed this one.'));
    const { status, data } = await call('POST /reports/{id}/claim', { id: ID, user: USER });
    expect(status).toBe(409);
    expect(data.error).toContain('Someone else');
  });

  it('takes the email from the token, not from the request', async () => {
    vi.mocked(store.saveVolunteer).mockResolvedValue({ name: 'Meera', lat: 28.6, lng: 77.2, radiusKm: 3 } as never);
    const body = JSON.stringify({ name: 'Meera', lat: 28.6, lng: 77.2, radiusKm: 3, email: 'other@example.com' });
    const { status, data } = await call('PUT /me', { body, user: USER });
    expect(status).toBe(200);
    expect(data).not.toHaveProperty('email');
    expect(vi.mocked(store.saveVolunteer).mock.calls[0][1]).toBe('meera@example.com');
  });
});

describe('unexpected failures', () => {
  it('does not show the caller what went wrong inside', async () => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => {});
    vi.mocked(store.requireReport).mockRejectedValue(new Error('table strays-private is missing'));
    const { status, data } = await call('GET /reports/{id}', { id: ID });
    expect(status).toBe(500);
    expect(JSON.stringify(data)).not.toContain('strays-private');
    expect(String(log.mock.calls[0][0])).not.toContain('strays-private');
    log.mockRestore();
  });
});
