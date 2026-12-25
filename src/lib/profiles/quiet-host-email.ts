/**
 * Writes the one email to a host who has gone quiet (plans/170-quiet-host-email.md), and looks at it once more
 * before it is sent. The rules and the words are in quiet-host-rules.ts.
 *
 * Who gets one: a host in the United States whose page is approved, whose last sign of life is 45 days old or
 * older and less than 90, for whom Connect holds no share that is not sent (she is reminded of that by plans/79
 * instead; money in an own Stripe account of hers, plans/78, is not Connect's to remind her of), whose
 * hosting and account are not paused, closed or deleted, and who has not stopped these emails. Nothing is written
 * while there is no postal address.
 *
 * Writing the email does not move her last active date.
 *
 * It is written in her own language, read with her row (plans/171, part 5, piece 5k).
 */
import { and, eq, gt, inArray, lte } from "drizzle-orm";
import { db, schema } from "@/db";
import { errorSummary, queueEmail } from "@/lib/email";
import { emailFrame } from "@/lib/email-frame";
import { unsubscribeHeaders, unsubscribeTokenFor, unsubscribeUrl } from "@/lib/notifications/unsubscribe";
import { hasShareAtConnect } from "@/lib/payments/collect";
import { receiverLanguages } from "@/lib/receiver-language";
import { words } from "@/words/areas";
import { NO_ADDRESS_YET, QUIET_AFTER_DAYS, QUIET_UNTIL_DAYS, quietEmailDue, quietEmailExpiresAt, quietHostAddressLine, quietHostEmailsAddress, quietHostKey, quietHostProblem, quietHostWords, readQuietHostKey } from "./quiet-host-rules";

/** Why a host with money waiting gets no such email. */
const MONEY_WAITS = "money is waiting for the host at Connect";

const DAY_MS = 24 * 3_600_000;

function appUrl(): string {
  return (process.env.BETTER_AUTH_URL || "http://localhost:3000").replace(/\/$/, "");
}

/** What the rules ask about a host, read in one go. */
const HOST = {
  id: schema.user.id,
  name: schema.user.name,
  email: schema.user.email,
  unsubscribeToken: schema.user.unsubscribeToken,
  /** The language the email is written in, if the founder has it open. */
  language: schema.user.language,
  lastActiveAt: schema.user.hostLastActiveAt,
  closedAt: schema.user.closedAt,
  deletedAt: schema.user.deletedByOwnerAt,
  pausedAt: schema.user.pausedAt,
  marketingEmails: schema.user.marketingEmails,
  status: schema.hostProfiles.status,
  country: schema.hostProfiles.country,
  callsPausedAt: schema.hostProfiles.callsPausedAt,
};

/** The daily round. Gives back how many emails were written. One host's failure never stops the others. */
export async function writeQuietHostEmails(now: Date, only?: { hostIds: string[] }): Promise<number> {
  const address = quietHostEmailsAddress();
  if (!address) return 0;
  const quiet = await db
    .select(HOST)
    .from(schema.user)
    .innerJoin(schema.hostProfiles, eq(schema.hostProfiles.userId, schema.user.id))
    .where(
      and(
        lte(schema.user.hostLastActiveAt, new Date(now.getTime() - QUIET_AFTER_DAYS * DAY_MS)),
        gt(schema.user.hostLastActiveAt, new Date(now.getTime() - QUIET_UNTIL_DAYS * DAY_MS)),
        eq(schema.user.marketingEmails, true),
        only ? inArray(schema.user.id, only.hostIds) : undefined,
      ),
    );
  const due = quiet.flatMap((host) => (host.lastActiveAt && quietEmailDue(host.lastActiveAt, now) && quietHostProblem(host) === null ? [{ host, lastActiveAt: host.lastActiveAt, key: quietHostKey(host.id, host.lastActiveAt) }] : []));
  if (due.length === 0) return 0;
  // Most rounds find every due email already written: one read says which.
  const keys = due.map(({ key }) => key);
  const alreadyWritten = new Set((await db.select({ key: schema.emailOutbox.dedupeKey }).from(schema.emailOutbox).where(inArray(schema.emailOutbox.dedupeKey, keys))).map((row) => row.key));
  // One look-up of the languages for the whole round: the founder's list of open languages is read at most once.
  const languages = receiverLanguages();
  let written = 0;
  for (const { host, lastActiveAt, key } of due) {
    if (alreadyWritten.has(key)) continue;
    try {
      // A host with a share waiting at Connect, however small, is not written to: plans/79 reminds her of her money.
      if (await hasShareAtConnect(db, host.id)) continue;
      const person = { id: host.id, unsubscribeToken: host.unsubscribeToken ?? (await unsubscribeTokenFor(host.id)) };
      const language = await languages.of(host);
      const said = { frame: emailFrame(language), words: words(language, "quiet-host-email"), terms: words(language, "quiet-host-email-terms"), language };
      const email = quietHostWords({ name: host.name, link: `${appUrl()}/host`, address, stopUrl: unsubscribeUrl(person, "marketing") }, said);
      const told = await queueEmail(db, {
        to: host.email,
        subject: email.subject,
        text: email.text,
        key,
        // An email that could not be sent in its window is dropped.
        expiresAt: quietEmailExpiresAt(lastActiveAt),
        headers: unsubscribeHeaders(person, "marketing"),
      });
      if (told) written++;
    } catch (error) {
      // (Only the error's summary: the whole error can carry the email's words and her stop link.)
      console.error(`[quiet hosts] could not write the email for host ${host.id}; the next round looks again: ${errorSummary(error)}`);
    }
  }
  return written;
}

/**
 * The last look before the email is sent (delivery.ts, `noLongerWanted`). `undefined` for an email that is not
 * one of these; otherwise why it must not be sent, or null. Never sent while there is no postal address, and an
 * email written with another address than today's does not go either: the whole line is asked for, so that
 * "11 Main Street" does not pass for "1 Main Street".
 */
export async function quietHostEmailProblem(email: { dedupeKey: string | null; to: string; body: string }): Promise<string | null | undefined> {
  const read = readQuietHostKey(email.dedupeKey ?? "");
  if (!read) return undefined;
  const address = quietHostEmailsAddress();
  if (!address || !email.body.includes(`\n${quietHostAddressLine(address)}\n`)) return NO_ADDRESS_YET;
  const [host] = await db.select(HOST).from(schema.user).innerJoin(schema.hostProfiles, eq(schema.hostProfiles.userId, schema.user.id)).where(eq(schema.user.id, read.hostId));
  if (!host) return "the account is closed";
  const problem = quietHostProblem(host);
  if (problem) return problem;
  if (host.lastActiveAt?.getTime() !== read.lastActiveMs) return "the host has given a sign of life since";
  // Money can have come in since the email was written (a member's month, a contribution).
  if (await hasShareAtConnect(db, host.id)) return MONEY_WAITS;
  // Only ever to her address as it is now.
  return host.email.trim().toLowerCase() === email.to.trim().toLowerCase() ? null : "their address has changed";
}
