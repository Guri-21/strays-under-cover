import { buildMessage, isDryRun, sendEmail } from '../lib/email';
import { distanceKm } from '../lib/geo';
import { decide, wantsLevel } from '../lib/rules';
import { allVolunteers, expireClaim, finishAlert, getReport, reserveAlert, setNextDue } from '../lib/store';
import type { Level, ReportItem } from '../lib/types';

interface StepEvent {
  action: 'notify' | 'expireClaim';
  reportId: string;
  cycle: number;
  level?: Level;
}

async function addresses(report: ReportItem, level: Level): Promise<string[]> {
  if (level === 'coordinator') return process.env.COORDINATOR_EMAIL ? [process.env.COORDINATOR_EMAIL] : [];
  return (await allVolunteers())
    .filter((v) => wantsLevel(distanceKm(v, report), v.radiusKm, level))
    .map((v) => v.email);
}

async function notify(report: ReportItem, level: Level) {
  // Reserve first: if this step is retried, the reservation stops a second round of emails.
  if (!(await reserveAlert(report.reportId, report.cycle, level))) return;

  const to = await addresses(report, level);
  const link = `${(process.env.APP_URL ?? '').replace(/\/$/, '')}/#/r/${report.reportId}`;
  const message = buildMessage(level, { animals: report.animals, count: report.count, tonightLowC: report.tonightLowC, link });

  if (isDryRun()) {
    await finishAlert(report.reportId, report.cycle, level, 'dry-run', to.length);
  } else {
    const results = await Promise.all(to.map((address) => sendEmail(address, message)));
    await finishAlert(report.reportId, report.cycle, level, 'sent', results.filter(Boolean).length);
  }
  if (level !== 'coordinator') await setNextDue(report.reportId, report.cycle, Date.now() + report.stepSeconds * 1000);
}

/** One workflow step. The state is read again here, so a timer from an older cycle does nothing. */
export async function handler(event: StepEvent) {
  const report = await getReport(event.reportId);
  const decision = decide(report, event.cycle, event.action === 'expireClaim' ? 'claim' : 'open');
  if (!decision.proceed || !report) return { continue: false, cycle: event.cycle };

  if (event.action === 'expireClaim') {
    const next = await expireClaim(event.reportId, event.cycle);
    return next ? { continue: true, cycle: next.cycle } : { continue: false, cycle: event.cycle };
  }
  await notify(report, event.level ?? 'near');
  return { continue: true, cycle: event.cycle };
}
