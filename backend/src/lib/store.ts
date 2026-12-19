import { randomUUID } from 'node:crypto';
import { SFNClient, StartExecutionCommand } from '@aws-sdk/client-sfn';
import { GetCommand, PutCommand, QueryCommand, UpdateCommand } from '@aws-sdk/lib-dynamodb';
import { ddb, isConditionFailed, reportKey, TABLE, volunteerKey } from './db';
import { approx, distanceKm } from './geo';
import { HttpError } from './http';
import { checkPhoto, photoUrl, savePhoto } from './photo';
import { DUPLICATE_M, isUrgent, timings } from './rules';
import type { AlertItem, CycleInput, CycleKind, Level, ProfileInput, ReportInput, ReportItem, VolunteerItem } from './types';
import { tonightLow } from './weather';

const sfn = new SFNClient({});
const STATE_MACHINE_ARN = process.env.STATE_MACHINE_ARN ?? '';
const ttlFrom = (ms: number) => Math.floor(ms / 1000) + 30 * 24 * 3600;
const firstName = (n: string) => n.trim().split(/\s+/)[0] ?? n;

// ---- reads ---------------------------------------------------------------------------------

export async function getReport(reportId: string): Promise<ReportItem | undefined> {
  const res = await ddb.send(new GetCommand({ TableName: TABLE, Key: { pk: reportKey(reportId), sk: 'META' }, ConsistentRead: true }));
  return res.Item as ReportItem | undefined;
}

export async function requireReport(reportId: string): Promise<ReportItem> {
  const r = await getReport(reportId);
  if (!r) throw new HttpError(404, 'This report does not exist.');
  return r;
}

/** Open and claimed reports, newest first. One partition is plenty at this scale; geohash keys would be the next step. */
export async function activeReports(): Promise<ReportItem[]> {
  const res = await ddb.send(
    new QueryCommand({
      TableName: TABLE,
      IndexName: 'gsi1',
      KeyConditionExpression: 'gsi1pk = :p',
      ExpressionAttributeValues: { ':p': 'ACTIVE' },
      ScanIndexForward: false,
      Limit: 200,
    }),
  );
  return (res.Items ?? []) as ReportItem[];
}

export async function getVolunteer(sub: string): Promise<VolunteerItem | undefined> {
  const res = await ddb.send(new GetCommand({ TableName: TABLE, Key: { pk: volunteerKey(sub), sk: 'PROFILE' } }));
  return res.Item as VolunteerItem | undefined;
}

export async function allVolunteers(): Promise<VolunteerItem[]> {
  const res = await ddb.send(
    new QueryCommand({
      TableName: TABLE,
      IndexName: 'gsi1',
      KeyConditionExpression: 'gsi1pk = :p',
      ExpressionAttributeValues: { ':p': 'VOLUNTEER' },
      Limit: 500,
    }),
  );
  return (res.Items ?? []) as VolunteerItem[];
}

// ---- views ---------------------------------------------------------------------------------

async function alertsForCycle(reportId: string, cycle: number) {
  const res = await ddb.send(
    new QueryCommand({
      TableName: TABLE,
      KeyConditionExpression: 'pk = :pk AND begins_with(sk, :s)',
      ExpressionAttributeValues: { ':pk': reportKey(reportId), ':s': `ALERT#${cycle}#` },
    }),
  );
  return ((res.Items ?? []) as AlertItem[]).map((a) => ({ level: a.level, status: a.status, recipients: a.recipients, at: a.at }));
}

/** What anyone may see: an approximate position, never the landmark, never an email address. */
export async function publicView(r: ReportItem) {
  return {
    reportId: r.reportId,
    status: r.status,
    ...approx(r),
    animals: r.animals,
    count: r.count,
    note: r.note,
    photoUrl: await photoUrl(r.photoKey),
    sightings: r.sightings,
    createdAt: r.createdAt,
    lastSeenAt: r.lastSeenAt,
    tonightLowC: r.tonightLowC,
    urgent: r.urgent,
    demoMode: r.demoMode,
    cycle: r.cycle,
    cycleStartedAt: r.cycleStartedAt,
    nextDueAt: r.nextDueAt,
    stepSeconds: r.stepSeconds,
    claimSeconds: r.claimSeconds,
    claimerName: r.claimerName ? firstName(r.claimerName) : undefined,
    claimedAt: r.claimedAt,
    coveredAt: r.coveredAt,
  };
}

export async function detailView(r: ReportItem) {
  return { ...(await publicView(r)), alerts: await alertsForCycle(r.reportId, r.cycle) };
}

/** For the volunteer who holds the claim, and only for them. */
export async function claimerView(r: ReportItem) {
  return { ...(await detailView(r)), lat: r.lat, lng: r.lng, landmark: r.landmark };
}

// ---- writes --------------------------------------------------------------------------------

/** The run name makes a second timer for the same cycle impossible. */
async function startCycle(r: ReportItem, kind: CycleKind): Promise<void> {
  const input: CycleInput = {
    reportId: r.reportId,
    cycle: r.cycle,
    kind,
    stepSeconds: r.stepSeconds,
    claimSeconds: r.claimSeconds,
  };
  try {
    await sfn.send(
      new StartExecutionCommand({ stateMachineArn: STATE_MACHINE_ARN, name: `${r.reportId}-c${r.cycle}`, input: JSON.stringify(input) }),
    );
  } catch (e) {
    if ((e as Error).name !== 'ExecutionAlreadyExists') throw e;
  }
}

export type CreateResult = { report: ReportItem } | { duplicate: ReportItem; distanceM: number };

export async function createReport(input: ReportInput): Promise<CreateResult> {
  // Two people often report the same dog. Ask before adding a second pin (before paying for a photo check).
  if (!input.confirmNew) {
    const nearest = (await activeReports())
      .map((r) => ({ r, m: distanceKm(r, input) * 1000 }))
      .filter((x) => x.m <= DUPLICATE_M)
      .sort((a, b) => a.m - b.m)[0];
    if (nearest) return { duplicate: nearest.r, distanceM: Math.round(nearest.m) };
  }

  const labels = await checkPhoto(input.photo);
  const t = Date.now();
  const tonightLowC = await tonightLow(input.lat, input.lng, t);
  const urgent = isUrgent(input.animals, tonightLowC);
  const { stepSeconds, claimSeconds } = timings(input.demoMode, urgent);
  const reportId = randomUUID();
  const photoKey = await savePhoto(reportId, input.photo);

  const report: ReportItem = {
    pk: reportKey(reportId),
    sk: 'META',
    gsi1pk: 'ACTIVE',
    gsi1sk: String(t).padStart(13, '0'),
    reportId,
    status: 'open',
    lat: input.lat,
    lng: input.lng,
    landmark: input.landmark,
    note: input.note,
    animals: input.animals,
    count: input.count,
    photoKey,
    labels,
    sightings: 1,
    lastSeenAt: t,
    cycle: 1,
    cycleStartedAt: t,
    nextDueAt: t + stepSeconds * 1000,
    stepSeconds,
    claimSeconds,
    tonightLowC,
    urgent,
    demoMode: input.demoMode,
    createdAt: t,
    ttl: ttlFrom(t),
  };
  await ddb.send(new PutCommand({ TableName: TABLE, Item: report, ConditionExpression: 'attribute_not_exists(pk)' }));
  await startCycle(report, 'open');
  return { report };
}

export async function addSighting(reportId: string): Promise<ReportItem> {
  try {
    const res = await ddb.send(
      new UpdateCommand({
        TableName: TABLE,
        Key: { pk: reportKey(reportId), sk: 'META' },
        UpdateExpression: 'SET sightings = sightings + :one, lastSeenAt = :t',
        ConditionExpression: 'attribute_exists(pk) AND #s <> :covered',
        ExpressionAttributeNames: { '#s': 'status' },
        ExpressionAttributeValues: { ':one': 1, ':t': Date.now(), ':covered': 'covered' },
        ReturnValues: 'ALL_NEW',
      }),
    );
    return res.Attributes as ReportItem;
  } catch (e) {
    if (isConditionFailed(e)) throw new HttpError(409, 'This report is already closed.');
    throw e;
  }
}

interface Change {
  set: string;
  remove?: string;
  condition: string;
  values: Record<string, unknown>;
}

/** One conditional write per state change, so two people tapping at once produce exactly one winner. */
async function transition(reportId: string, change: Change): Promise<ReportItem | undefined> {
  try {
    const res = await ddb.send(
      new UpdateCommand({
        TableName: TABLE,
        Key: { pk: reportKey(reportId), sk: 'META' },
        UpdateExpression: `SET ${change.set}${change.remove ? ` REMOVE ${change.remove}` : ''}`,
        ConditionExpression: change.condition,
        ExpressionAttributeNames: { '#s': 'status', '#c': 'cycle' }, // both are reserved words
        ExpressionAttributeValues: change.values,
        ReturnValues: 'ALL_NEW',
      }),
    );
    return res.Attributes as ReportItem;
  } catch (e) {
    if (isConditionFailed(e)) return undefined;
    throw e;
  }
}

export async function claim(reportId: string, sub: string): Promise<ReportItem> {
  const volunteer = await getVolunteer(sub);
  if (!volunteer) throw new HttpError(409, 'Tell us your name and area first, then claim.');
  const current = await requireReport(reportId);
  if (current.status === 'claimed' && current.claimedBy === sub) return current;

  const t = Date.now();
  const next = await transition(reportId, {
    set: '#s = :claimed, #c = #c + :one, claimedBy = :sub, claimerName = :name, claimedAt = :t, cycleStartedAt = :t, nextDueAt = :due',
    condition: '#s = :open', // only one claimer can find it open
    values: { ':claimed': 'claimed', ':open': 'open', ':one': 1, ':sub': sub, ':name': volunteer.name, ':t': t, ':due': t + current.claimSeconds * 1000 },
  });
  if (!next) throw new HttpError(409, 'Someone else has just claimed this one.');
  await startCycle(next, 'claim');
  return next;
}

async function reopened(next: ReportItem): Promise<ReportItem> {
  await startCycle(next, 'open');
  return next;
}

export async function release(reportId: string, sub: string): Promise<ReportItem> {
  const current = await requireReport(reportId);
  const t = Date.now();
  const next = await transition(reportId, {
    set: '#s = :open, #c = #c + :one, cycleStartedAt = :t, nextDueAt = :due',
    remove: 'claimedBy, claimerName, claimedAt',
    condition: '#s = :claimed AND claimedBy = :sub',
    values: { ':open': 'open', ':claimed': 'claimed', ':one': 1, ':sub': sub, ':t': t, ':due': t + current.stepSeconds * 1000 },
  });
  if (!next) throw new HttpError(409, 'You do not hold this claim.');
  return reopened(next);
}

export async function cover(reportId: string, sub: string): Promise<ReportItem> {
  const t = Date.now();
  const next = await transition(reportId, {
    set: '#s = :covered, #c = #c + :one, coveredAt = :t',
    remove: 'gsi1pk, gsi1sk',
    condition: '#s = :claimed AND claimedBy = :sub',
    values: { ':covered': 'covered', ':claimed': 'claimed', ':one': 1, ':sub': sub, ':t': t },
  });
  if (!next) throw new HttpError(409, 'Claim this report before marking it covered.');
  return next;
}

/** Called by the workflow when a claim runs out. Returns the new cycle so the same run carries on. */
export async function expireClaim(reportId: string, cycle: number): Promise<ReportItem | undefined> {
  const current = await getReport(reportId);
  if (!current) return undefined;
  const t = Date.now();
  return transition(reportId, {
    set: '#s = :open, #c = #c + :one, cycleStartedAt = :t, nextDueAt = :due',
    remove: 'claimedBy, claimerName, claimedAt',
    condition: '#s = :claimed AND #c = :cur',
    values: { ':open': 'open', ':claimed': 'claimed', ':one': 1, ':cur': cycle, ':t': t, ':due': t + current.stepSeconds * 1000 },
  });
}

export async function saveVolunteer(sub: string, email: string, input: ProfileInput): Promise<VolunteerItem> {
  const item: VolunteerItem = {
    pk: volunteerKey(sub),
    sk: 'PROFILE',
    gsi1pk: 'VOLUNTEER',
    gsi1sk: sub,
    sub,
    email,
    name: input.name,
    lat: input.lat,
    lng: input.lng,
    radiusKm: input.radiusKm,
    updatedAt: Date.now(),
  };
  await ddb.send(new PutCommand({ TableName: TABLE, Item: item }));
  return item;
}

/** The ladder shows the next step's time, so it moves forward as each rung is reached. */
export async function setNextDue(reportId: string, cycle: number, dueAt: number): Promise<void> {
  await transition(reportId, {
    set: 'nextDueAt = :due',
    condition: '#c = :cur AND #s = :open',
    values: { ':due': dueAt, ':cur': cycle, ':open': 'open' },
  });
}

// ---- alerts: reserved before sending, so a retried step can never email anyone twice ----------

const alertKey = (reportId: string, cycle: number, level: Level) => ({ pk: reportKey(reportId), sk: `ALERT#${cycle}#${level}` });

export async function reserveAlert(reportId: string, cycle: number, level: Level): Promise<boolean> {
  const at = Date.now();
  const item: AlertItem = { ...alertKey(reportId, cycle, level), level, cycle, status: 'sending', recipients: 0, at, ttl: ttlFrom(at) };
  try {
    await ddb.send(new PutCommand({ TableName: TABLE, Item: item, ConditionExpression: 'attribute_not_exists(pk)' }));
    return true;
  } catch (e) {
    if (isConditionFailed(e)) return false;
    throw e;
  }
}

export async function finishAlert(reportId: string, cycle: number, level: Level, status: 'sent' | 'dry-run', recipients: number) {
  await ddb.send(
    new UpdateCommand({
      TableName: TABLE,
      Key: alertKey(reportId, cycle, level),
      UpdateExpression: 'SET #s = :s, recipients = :n',
      ExpressionAttributeNames: { '#s': 'status' },
      ExpressionAttributeValues: { ':s': status, ':n': recipients },
    }),
  );
}
