// Generated with an AI coding assistant.
// The workflow step, with the database and email swapped for fakes, so no AWS call is made.
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { handler } from '../src/handlers/escalate';
import { isDryRun, sendEmail } from '../src/lib/email';
import { expireClaim, finishAlert, getReport, reserveAlert, allVolunteers } from '../src/lib/store';
import type { ReportItem, VolunteerItem } from '../src/lib/types';

vi.mock('../src/lib/store', () => ({
  allVolunteers: vi.fn(),
  expireClaim: vi.fn(),
  finishAlert: vi.fn(),
  getReport: vi.fn(),
  reserveAlert: vi.fn(),
  setNextDue: vi.fn(),
}));
vi.mock('../src/lib/email', () => ({
  buildMessage: vi.fn(() => ({ subject: 'subject', text: 'text' })),
  isDryRun: vi.fn(),
  sendEmail: vi.fn(async () => true),
}));

const report = (over: Partial<ReportItem> = {}) =>
  ({ reportId: 'r1', status: 'open', cycle: 1, lat: 28.6139, lng: 77.209, animals: 'dog', count: 1, stepSeconds: 30, ...over }) as ReportItem;

const volunteer = (email: string, lat: number) => ({ email, lat, lng: 77.209, radiusKm: 3 }) as VolunteerItem;

beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(getReport).mockResolvedValue(report());
  vi.mocked(reserveAlert).mockResolvedValue(true);
  vi.mocked(isDryRun).mockReturnValue(false);
  // About 100 m and about 2 km from the report.
  vi.mocked(allVolunteers).mockResolvedValue([volunteer('near@example.com', 28.615), volunteer('far@example.com', 28.632)]);
});

describe('the escalation step', () => {
  it('tells only the nearby volunteer first', async () => {
    await handler({ action: 'notify', level: 'near', reportId: 'r1', cycle: 1 });
    expect(vi.mocked(sendEmail).mock.calls.map((c) => c[0])).toEqual(['near@example.com']);
    expect(finishAlert).toHaveBeenCalledWith('r1', 1, 'near', 'sent', 1);
  });

  it('then widens to the one further out', async () => {
    await handler({ action: 'notify', level: 'wide', reportId: 'r1', cycle: 1 });
    expect(vi.mocked(sendEmail).mock.calls.map((c) => c[0])).toEqual(['far@example.com']);
  });

  it('does nothing once someone has claimed the report', async () => {
    vi.mocked(getReport).mockResolvedValue(report({ status: 'claimed', cycle: 2 }));
    const result = await handler({ action: 'notify', level: 'wide', reportId: 'r1', cycle: 1 });
    expect(result).toEqual({ continue: false, cycle: 1 });
    expect(reserveAlert).not.toHaveBeenCalled();
    expect(sendEmail).not.toHaveBeenCalled();
  });

  it('cannot alert twice when a step is retried', async () => {
    vi.mocked(reserveAlert).mockResolvedValue(false);
    await handler({ action: 'notify', level: 'near', reportId: 'r1', cycle: 1 });
    expect(sendEmail).not.toHaveBeenCalled();
    expect(finishAlert).not.toHaveBeenCalled();
  });

  it('records a dry run without sending', async () => {
    vi.mocked(isDryRun).mockReturnValue(true);
    await handler({ action: 'notify', level: 'near', reportId: 'r1', cycle: 1 });
    expect(sendEmail).not.toHaveBeenCalled();
    expect(finishAlert).toHaveBeenCalledWith('r1', 1, 'near', 'dry-run', 1);
  });

  it('carries on with the new cycle when a claim runs out', async () => {
    vi.mocked(getReport).mockResolvedValue(report({ status: 'claimed', cycle: 2 }));
    vi.mocked(expireClaim).mockResolvedValue(report({ cycle: 3 }));
    const result = await handler({ action: 'expireClaim', reportId: 'r1', cycle: 2 });
    expect(result).toEqual({ continue: true, cycle: 3 });
  });
});
