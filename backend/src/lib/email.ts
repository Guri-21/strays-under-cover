import { SESv2Client, SendEmailCommand } from '@aws-sdk/client-sesv2';
import type { Animals, Level } from './types';

const ses = new SESv2Client({});

export interface Message {
  subject: string;
  text: string;
}

export interface MailContext {
  animals: Animals;
  count: number;
  tonightLowC: number | null;
  link: string;
}

export const FOOTER =
  'Strays Under Cover is about warmth and bedding. Do not handle an injured or aggressive animal; call a local animal helpline.';

export const describe = (animals: Animals, count: number) =>
  animals === 'puppies' ? (count === 1 ? 'A puppy' : `${count} puppies`) : count === 1 ? 'A stray dog' : `${count} stray dogs`;

export function buildMessage(level: Level, ctx: MailContext): Message {
  const who = describe(ctx.animals, ctx.count);
  const cold = ctx.tonightLowC === null ? '' : ` Tonight drops to ${Math.round(ctx.tonightLowC)} °C.`;
  const subject = {
    near: `${who} near you: cover needed tonight`,
    wide: `Still unclaimed: ${who.toLowerCase()} needs cover tonight`,
    coordinator: `Nobody has claimed this yet: ${who.toLowerCase()}`,
  }[level];
  const lines = [
    `${who} ${ctx.count === 1 ? 'needs' : 'need'} bedding before the night gets colder.${cold}`,
    `See the photo and area, then claim it: ${ctx.link}`,
    'You get the exact spot after you claim.',
  ];
  return { subject, text: [...lines, '', FOOTER].join('\n') };
}

/** No real sender configured (the template default ends in @example.com) means dry-run. */
export function isDryRun(sender = process.env.SENDER_EMAIL): boolean {
  return !sender || sender.endsWith('@example.com');
}

/**
 * Returns false when this one address could not be emailed (in the SES sandbox, any unverified
 * address), so one bad address never stops the others. Never logs addresses.
 */
export async function sendEmail(to: string, msg: Message): Promise<boolean> {
  try {
    await ses.send(
      new SendEmailCommand({
        FromEmailAddress: `Strays Under Cover <${process.env.SENDER_EMAIL}>`,
        Destination: { ToAddresses: [to] },
        Content: { Simple: { Subject: { Data: msg.subject }, Body: { Text: { Data: msg.text } } } },
      }),
    );
    return true;
  } catch (e) {
    console.warn(JSON.stringify({ msg: 'email-failed', name: (e as Error).name }));
    return false;
  }
}
