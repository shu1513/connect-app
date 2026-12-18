/**
 * The sending service: Amazon's email service (Amazon SES, version 2 of its interface), on the founder's Amazon
 * account (plans/110-email-through-amazon.md). Only the hand-over of one email to Amazon is here; which email goes,
 * and when it is tried again, is the outbox's business (delivery.ts).
 *
 * The settings (an Amazon user that may only send as Connect, apart from the face check's):
 *
 *   EMAIL_FROM                     the sender, on Connect's own domain, proven at Amazon
 *   EMAIL_AWS_REGION               the region of the Amazon account that is approved for sending ("us-east-2")
 *   EMAIL_AWS_ACCESS_KEY_ID        the key of an Amazon user whose one permission is ses:SendEmail,
 *   EMAIL_AWS_SECRET_ACCESS_KEY    on Connect's domain and Connect's configuration set
 *   EMAIL_AWS_CONFIGURATION_SET    Connect's configuration set: it sends Amazon's reports to Connect's topic
 *                                  (amazon-reports.ts) and uses Amazon's shared "do not write again" list for
 *                                  bounces only
 *
 * Amazon has no memory of what it was handed: an answer that is lost may belong to an email that went out, and
 * asking again sends a second one. So each email carries its own outbox number as a label, Amazon's reports are
 * matched by that label, and a report marks the email as sent (provider-events.ts).
 */
import { SendEmailCommand, SESv2Client } from "@aws-sdk/client-sesv2";
import { CALENDAR_FILE_NAME, methodOf } from "@/lib/calendar/ics";
import { APP_NAME } from "@/lib/home/app-name";
import { SUPPORT_EMAIL } from "@/lib/terms";
import type { Outcome, Transport } from "./delivery";

/** The name of the label every email carries; its value is the email's number in the outbox. */
export const EMAIL_LABEL = "outbox-email";

const setting = (name: string): string => process.env[name]?.trim() ?? "";

/** Everything is needed: without the sender every send is refused, and without the configuration set no report comes. */
export function amazonConfigured(): boolean {
  return Boolean(setting("EMAIL_FROM") && setting("EMAIL_AWS_REGION") && setting("EMAIL_AWS_ACCESS_KEY_ID") && setting("EMAIL_AWS_SECRET_ACCESS_KEY") && setting("EMAIL_AWS_CONFIGURATION_SET"));
}

export function fromAddress(): string {
  return setting("EMAIL_FROM") || `${APP_NAME} <notifications@connect.example>`;
}

/**
 * The mailbox the emails are sent from: the sender's address alone, with a name before it taken off
 * ("Creator Blvd <contact@creatorblvd.com>" gives "contact@creatorblvd.com"). A calendar file names it as the
 * sender of its invitation (plans/145, part 1), as in the real test of 17 December 2026: the one who invites is
 * the very mailbox the email comes from.
 */
export function sendingMailbox(): string {
  const from = fromAddress();
  return (from.match(/<([^<>]+)>\s*$/)?.[1] ?? from).trim();
}

const SECOND = 1000;
const MINUTE = 60 * SECOND;

/** Refusals that say the account or its set-up is not ready. Somebody has to fix it; the tries give them time. */
const SET_UP = new Set(["AccountSuspendedException", "SendingPausedException", "MailFromDomainNotVerifiedException", "NotFoundException", "LimitExceededException", "RequestExpired"]);

/**
 * What a failed call means. The text begins with the number of Amazon's answer when there was one: a notice of new
 * legal terms is sent again by hand only when that number says it was certainly refused (`wasRefused` in
 * src/legal/notices.ts). A server error or no answer at all leaves the outcome unknown: Amazon may have accepted it.
 */
export function outcomeOfError(error: unknown): Outcome {
  const failure = (typeof error === "object" && error !== null ? error : {}) as { name?: unknown; message?: unknown; $metadata?: { httpStatusCode?: unknown } };
  const name = typeof failure.name === "string" && failure.name ? failure.name : "Error";
  const words = (typeof failure.message === "string" ? failure.message : String(error)).replace(/\s+/g, " ").slice(0, 300);
  const status = typeof failure.$metadata?.httpStatusCode === "number" ? failure.$metadata.httpStatusCode : null;
  if (status === null) return { ok: false, permanent: false, error: `no answer: ${name} ${words}`.trim() };
  const text = `${status} ${name} ${words}`.trim();
  // The call was broken off before Amazon could answer. Its number is 400, but it is no refusal: written down as no
  // answer, so that nothing takes it for one.
  if (name === "RequestAbortedException") return { ok: false, permanent: false, error: `no answer: ${text}` };
  // A server error, or Amazon did not get the whole call in time (408).
  if (status >= 500 || status < 400 || status === 408) return { ok: false, permanent: false, error: text };
  // Too fast, or the day's allowance is used up. Amazon did not look at the email. The allowance is counted over the
  // last 24 hours, so room opens all the time: ten minutes, as Amazon's own page says, and not so long that a sign-in
  // link of one hour runs out while it waits.
  if (status === 429 || name === "TooManyRequestsException" || /throttl/i.test(name)) return { ok: false, permanent: false, error: text, slowDown: /daily/i.test(words) ? 10 * MINUTE : SECOND };
  if (status === 401 || status === 403 || SET_UP.has(name) || /not verified/i.test(words)) return { ok: false, permanent: false, error: text };
  // What is left is a refusal of this email itself.
  return { ok: false, permanent: true, error: text };
}

let client: SESv2Client | null = null;
function amazon(): SESv2Client {
  // One try for each call: Amazon's package would repeat a call that failed, and a repeated call can send a second
  // email. Every further try goes through the outbox, where it is counted.
  client ??= new SESv2Client({
    region: setting("EMAIL_AWS_REGION"),
    credentials: { accessKeyId: setting("EMAIL_AWS_ACCESS_KEY_ID"), secretAccessKey: setting("EMAIL_AWS_SECRET_ACCESS_KEY") },
    maxAttempts: 1,
    // How long the whole call may take is set where it is made (20 seconds).
    requestHandler: { connectionTimeout: 5 * SECOND },
  });
  return client;
}

/**
 * What Amazon is handed for one email. Apart from the call, so that it can be checked without Amazon.
 *
 * An email about a booked call carries a calendar file (plans/145-calls-in-your-own-calendar, part 1). It goes
 * as an attached file of the kind "text/calendar", which says in its type whether it invites or cancels: that is
 * what Gmail and Outlook read to put the call into the person's calendar by themselves (tried on 17 December
 * 2026). The email stays plain text; Amazon builds the rest. The sending key needs nothing new for it.
 */
export function amazonRequest(email: Parameters<Transport>[0]) {
  const headers = Object.entries(email.headers).map(([Name, Value]) => ({ Name, Value }));
  const attachments = email.calendarFile
    ? [{ FileName: CALENDAR_FILE_NAME, RawContent: new TextEncoder().encode(email.calendarFile), ContentType: `text/calendar; charset=UTF-8; method=${methodOf(email.calendarFile)}`, ContentDisposition: "ATTACHMENT" as const }]
    : [];
  return {
    FromEmailAddress: fromAddress(),
    Destination: { ToAddresses: [email.to] },
    ReplyToAddresses: [SUPPORT_EMAIL],
    ConfigurationSetName: setting("EMAIL_AWS_CONFIGURATION_SET"),
    EmailTags: [{ Name: EMAIL_LABEL, Value: email.id }],
    Content: {
      Simple: {
        // Named as UTF-8, or Amazon takes the text for plain ASCII and a name like "José" does not arrive whole.
        Subject: { Data: email.subject, Charset: "UTF-8" },
        Body: { Text: { Data: email.text, Charset: "UTF-8" } },
        ...(headers.length > 0 ? { Headers: headers } : {}),
        ...(attachments.length > 0 ? { Attachments: attachments } : {}),
      },
    },
  };
}

/** Amazon's SendEmail. The answer carries Amazon's own number for the email. */
export const amazonTransport: Transport = async (email) => {
  try {
    const answer = await amazon().send(new SendEmailCommand(amazonRequest(email)), { abortSignal: AbortSignal.timeout(20 * SECOND) });
    if (answer.MessageId) return { ok: true, providerId: answer.MessageId };
    // Accepted without a number: it may have gone out all the same.
    return { ok: false, permanent: false, error: "no answer: Amazon accepted the call and gave no number" };
  } catch (error) {
    return outcomeOfError(error);
  }
};
