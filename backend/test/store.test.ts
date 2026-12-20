// Generated with an AI coding assistant.
// The database layer with DynamoDB, Step Functions, the photo check and the weather swapped for fakes.
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { checkPhoto } from '../src/lib/photo';
import { claim, claimerView, cover, createReport, publicView, reserveAlert } from '../src/lib/store';
import type { ReportInput, ReportItem } from '../src/lib/types';

const { dbSend, sfnSend } = vi.hoisted(() => ({ dbSend: vi.fn(), sfnSend: vi.fn() }));

vi.mock('../src/lib/db', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../src/lib/db')>()),
  ddb: { send: dbSend },
}));
vi.mock('@aws-sdk/client-sfn', () => ({
  SFNClient: class {
    send = sfnSend;
  },
  StartExecutionCommand: class {
    constructor(public input: unknown) {}
  },
}));
vi.mock('../src/lib/photo', () => ({
  checkPhoto: vi.fn(async () => ['Dog']),
  savePhoto: vi.fn(async () => 'reports/new.jpg'),
  photoUrl: vi.fn(async () => 'https://photos.example/one.jpg'),
}));
vi.mock('../src/lib/weather', () => ({ tonightLow: vi.fn(async () => 14) }));

const stored: ReportItem = {
  pk: 'REP#r1',
  sk: 'META',
  reportId: 'r1',
  status: 'open',
  lat: 28.613912,
  lng: 77.209055,
  landmark: 'Behind the mess gate',
  animals: 'dog',
  count: 1,
  photoKey: 'reports/r1.jpg',
  labels: ['Dog'],
  sightings: 1,
  lastSeenAt: 1000,
  cycle: 1,
  cycleStartedAt: 1000,
  nextDueAt: 2000,
  stepSeconds: 30,
  claimSeconds: 90,
  tonightLowC: 14,
  urgent: false,
  demoMode: true,
  createdAt: 1000,
  ttl: 3000,
};

const volunteer = { pk: 'VOL#v1', sk: 'PROFILE', sub: 'v1', name: 'Meera Shah', email: 'meera@example.com' };

const input: ReportInput = {
  lat: 28.6139,
  lng: 77.209,
  landmark: 'Near the park gate',
  animals: 'dog',
  count: 1,
  demoMode: true,
  confirmNew: false,
  photo: new Uint8Array([0xff, 0xd8, 0xff]),
};

interface Sent {
  constructor: { name: string };
  input: { Key?: { pk: string } };
}

const conditionFailed = () => Object.assign(new Error('lost the race'), { name: 'ConditionalCheckFailedException' });

/** Answers each database command the way the test needs. */
function database(options: { active?: ReportItem[]; profile?: object; update?: () => object; put?: () => object } = {}) {
  dbSend.mockImplementation(async (command: Sent) => {
    switch (command.constructor.name) {
      case 'GetCommand':
        return command.input.Key?.pk.startsWith('VOL#') ? { Item: options.profile } : { Item: stored };
      case 'QueryCommand':
        return { Items: options.active ?? [] };
      case 'UpdateCommand':
        return options.update?.() ?? {};
      default:
        return options.put?.() ?? {};
    }
  });
}

beforeEach(() => {
  vi.clearAllMocks();
  sfnSend.mockResolvedValue({});
});

describe('what the public can see', () => {
  it('never includes the landmark, an email, a user id or the exact position', async () => {
    const view = await publicView({ ...stored, status: 'claimed', claimedBy: 'v1', claimerName: 'Meera Shah' });
    expect(view).not.toHaveProperty('landmark');
    expect(view).not.toHaveProperty('claimedBy');
    expect(JSON.stringify(view)).not.toContain('example.com');
    expect({ lat: view.lat, lng: view.lng }).toEqual({ lat: 28.614, lng: 77.209 });
    expect(view.claimerName).toBe('Meera');
  });

  it('gives the exact spot and landmark in the claimer view', async () => {
    database();
    const view = await claimerView(stored);
    expect(view.lat).toBe(28.613912);
    expect(view.landmark).toBe('Behind the mess gate');
  });
});

describe('reporting', () => {
  it('asks about a dog already reported nearby, before paying for a photo check', async () => {
    database({ active: [stored] });
    const result = await createReport(input);
    expect(result).toMatchObject({ duplicate: { reportId: 'r1' } });
    expect(checkPhoto).not.toHaveBeenCalled();
    expect(sfnSend).not.toHaveBeenCalled();
  });

  it('saves a new report and starts one named timer', async () => {
    database();
    const result = await createReport(input);
    if (!('report' in result)) throw new Error('expected a new report');
    expect(result.report).toMatchObject({ status: 'open', cycle: 1, stepSeconds: 30, claimSeconds: 90, urgent: false });
    expect(sfnSend).toHaveBeenCalledTimes(1);
    expect(sfnSend.mock.calls[0][0].input.name).toBe(`${result.report.reportId}-c1`);
  });
});

describe('claiming', () => {
  it('needs a volunteer profile first', async () => {
    database();
    await expect(claim('r1', 'v1')).rejects.toThrow('name and area');
  });

  it('tells the second person that someone else got there', async () => {
    database({
      profile: volunteer,
      update: () => {
        throw conditionFailed();
      },
    });
    await expect(claim('r1', 'v1')).rejects.toThrow('Someone else');
    expect(sfnSend).not.toHaveBeenCalled();
  });

  it('starts the delivery timer for the winner', async () => {
    database({ profile: volunteer, update: () => ({ Attributes: { ...stored, status: 'claimed', cycle: 2 } }) });
    await claim('r1', 'v1');
    const run = sfnSend.mock.calls[0][0].input;
    expect(run.name).toBe('r1-c2');
    expect(JSON.parse(run.input)).toMatchObject({ kind: 'claim', claimSeconds: 90 });
  });

  it('lets only the holder mark it covered', async () => {
    database({
      update: () => {
        throw conditionFailed();
      },
    });
    await expect(cover('r1', 'someone-else')).rejects.toThrow('Claim this report');
  });
});

describe('alerts', () => {
  it('can be reserved only once', async () => {
    database();
    await expect(reserveAlert('r1', 1, 'near')).resolves.toBe(true);
    database({
      put: () => {
        throw conditionFailed();
      },
    });
    await expect(reserveAlert('r1', 1, 'near')).resolves.toBe(false);
  });
});
