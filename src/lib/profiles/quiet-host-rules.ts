/**
 * The one email to a host who has gone quiet (plans/170-quiet-host-email.md; asked for by the founder on
 * 23 December 2026, "so we don't lose a potential host"). Plain rules and words, so every line is tested: no
 * database and no network.
 *
 * A host in the United States who has given no sign of life for 45 days (the founder's number), with no money
 * waiting and no pause, gets one email. It is an advertising email under United States law, so it says so, carries
 * the sender's postal address and a link that stops such emails, and is not written at all while there is no
 * postal address.
 *
 * The count runs from the date of her last sign of life (last-active.ts), as the reminders of plans/79 do. The
 * email's key carries that date: when she comes back and goes quiet again, a new date means one new email.
 */
import { APP_NAME } from "@/lib/home/app-name";

const DAY_MS = 24 * 3_600_000;

/** The founder's number. */
export const QUIET_AFTER_DAYS = 45;
/** From here on the email is no longer written: the day it is switched on does not write to everyone who left long ago. */
export const QUIET_UNTIL_DAYS = 90;
/** Only hosts here: the other countries ask for a yes before an advertising email. */
export const QUIET_HOST_COUNTRY = "US";

/** Whether her silence calls for the email at this moment: from day 45 up to, not including, day 90. */
export function quietEmailDue(lastActiveAt: Date, now: Date): boolean {
  const silentMs = now.getTime() - lastActiveAt.getTime();
  return silentMs >= QUIET_AFTER_DAYS * DAY_MS && silentMs < QUIET_UNTIL_DAYS * DAY_MS;
}

/** When an email that was written and not sent is dropped: at the end of its window. */
export const quietEmailExpiresAt = (lastActiveAt: Date): Date => new Date(lastActiveAt.getTime() + QUIET_UNTIL_DAYS * DAY_MS);

/** One email for each host and each date of a last sign of life. */
export const quietHostKey = (hostId: string, lastActiveAt: Date): string => `quiet-host:${hostId}:${lastActiveAt.getTime()}`;

/** The host and the date an email's key was written for, or null for any other key. */
export function readQuietHostKey(key: string): { hostId: string; lastActiveMs: number } | null {
  const found = key.match(/^quiet-host:([^:]+):(\d+)$/);
  return found ? { hostId: found[1], lastActiveMs: Number(found[2]) } : null;
}

/**
 * The switch for the whole of plans/170: the postal address for the last lines of the email. While there is none,
 * nothing is written or sent. A setting of its own, so that it switches on nothing else. Read each time.
 */
export function quietHostEmailsAddress(): string | null {
  const address = (process.env.QUIET_HOST_EMAILS_ADDRESS ?? "").replace(/\s+/g, " ").trim();
  return address === "" ? null : address;
}

/** Why the email is not sent while there is no address. */
export const NO_ADDRESS_YET = "not sent by email: no postal address yet (plans/170)";

/** What is asked about a host, apart from her silence and her money. */
export type QuietHost = { closedAt: Date | null; deletedAt: Date | null; pausedAt: Date | null; marketingEmails: boolean; status: string; country: string; callsPausedAt: Date | null };

/** Why this host gets no such email, or null. Asked when the email is written and once more before it is sent. */
export function quietHostProblem(host: QuietHost): string | null {
  if (host.closedAt || host.deletedAt) return "the account is closed";
  if (host.pausedAt) return "the account is paused";
  if (!host.marketingEmails) return "the host has stopped these emails";
  if (host.status !== "approved") return "the host's page is not open";
  if (host.country !== QUIET_HOST_COUNTRY) return "the host is not in the United States";
  if (host.callsPausedAt) return "the host's hosting is paused";
  return null;
}

/** The line that names the sender and where they are. The last look before sending asks for this whole line. */
export const quietHostAddressLine = (address: string): string => `${APP_NAME} · ${address}`;

/**
 * The words, as the founder saw them. The last two lines are what United States law asks for in an advertising
 * email: who sends it and where they are, that it is an advertisement, and how to stop such emails.
 */
export function quietHostWords(facts: { name: string; link: string; address: string; stopUrl: string }): { subject: string; text: string } {
  return {
    subject: "Your page is still here",
    text: [`Hi ${facts.name},`, "", "Your followers would love to talk with you. Open a few hours and let them book a call:", facts.link, "", "—", quietHostAddressLine(facts.address), `Advertisement. To stop emails like this: ${facts.stopUrl}`].join("\n"),
  };
}
