/**
 * The one place the app sends email from.
 *
 * Every message is saved to the email_outbox table first. The always-on helper sends what is
 * there through the sending service (see notifications/delivery.ts); while no service is set
 * up, nothing leaves, and the messages can be read on the founder's "Emails" page.
 */
import { AsyncLocalStorage } from "node:async_hooks";
import { and, eq, gt, sql } from "drizzle-orm";
import { db, schema } from "@/db";
import { withoutSigns } from "@/lib/home/translated";

export type EmailKind = "confirm" | "reset" | "notice" | "booking";

/**
 * How many emails of each kind one address can be sent, whoever asks. The
 * kinds are counted apart, so someone who keeps triggering one kind for an
 * address (for example by "signing up" with it again and again) cannot use up
 * the owner's allowance for a password-reset or confirmation link.
 */
export const EMAIL_LIMITS: Record<EmailKind, { max: number; hours: number }> = {
  confirm: { max: 5, hours: 1 },
  reset: { max: 5, hours: 1 },
  // "Someone tried to sign up with your address": once a day is enough.
  notice: { max: 1, hours: 24 },
  // Emails about bookings are each written once per event (see queueEmail), so this is only a safety net.
  booking: { max: 60, hours: 1 },
};

type Email = { to: string; kind: EmailKind; subject: string; text: string };

/**
 * For a caller that has to know what became of the emails written inside its own call, when something in between
 * (the login tool) keeps the answer from it: staff's "Send a password reset email" (admin/login-help.ts). Run the
 * call inside `writtenEmails.run(list, …)`; each email that `sendEmail` deals with in that call is added to the
 * list: `saved` false when the address's allowance was used up. One that failed is not in the list.
 */
export const writtenEmails = new AsyncLocalStorage<{ to: string; kind: EmailKind; saved: boolean }[]>();

/**
 * Writes an email to the outbox. The helper's delivery job sends what is in
 * the outbox when a sending service is set up; until then it just sits there
 * (and shows on the founder's "Emails" page). Login links are purged from the row once the
 * email is sent, or after they have expired.
 */
export async function sendEmail(message: Email): Promise<void> {
  const to = message.to.trim().toLowerCase();
  const limit = EMAIL_LIMITS[message.kind];
  const saved = await db.transaction(async (tx) => {
    // One address at a time, so many requests at the same moment cannot slip past the limit together.
    await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${`email:${to}`}))`);
    const [recent] = await tx
      .select({ count: sql<number>`count(*)::int` })
      .from(schema.emailOutbox)
      .where(
        and(
          eq(schema.emailOutbox.to, to),
          eq(schema.emailOutbox.kind, message.kind),
          gt(schema.emailOutbox.createdAt, new Date(Date.now() - limit.hours * 3_600_000)),
        ),
      );
    if (recent.count >= limit.max) return false;
    await tx.insert(schema.emailOutbox).values({
      to,
      kind: message.kind,
      // Without the unseen signs of a screen written from the right (plans/171, part 6): an email is letters only.
      subject: withoutSigns(message.subject),
      body: withoutSigns(message.text),
      // A link that has expired is not worth sending any more.
      expiresAt: message.kind === "confirm" || message.kind === "reset" ? new Date(Date.now() + 3_600_000) : null,
    });
    return true;
  });
  writtenEmails.getStore()?.push({ to, kind: message.kind, saved });
  if (!saved) console.warn(`[email] not sent: this address has had too many "${message.kind}" emails recently`);
}

/** The same, for callers that must not fail because of it. The write is awaited: a lost write would be a lost link. */
export async function sendEmailInBackground(message: Email): Promise<void> {
  // The error itself is not written out: a database error quotes the query, with the address and the link in it.
  await sendEmail(message).catch((error) => console.error(`[email] could not write a "${message.kind}" email (${errorSummary(error)})`));
}

/**
 * A short, safe description of an error for the log: its name and the database's
 * error code, never its message. A failed query's message quotes the query and
 * its values, which for an email means the address and any login link.
 */
export function errorSummary(error: unknown): string {
  if (!(error instanceof Error)) return "unknown error";
  const own = (error as { code?: unknown }).code;
  const cause = error.cause as { name?: unknown; code?: unknown } | undefined;
  const code = [own, cause?.code].find((value) => typeof value === "string");
  const parts = [error.name, typeof cause?.name === "string" ? cause.name : null, code].filter(Boolean);
  return parts.join(" ");
}

type Writer = Pick<typeof db, "insert">;

/**
 * Writes an email about an event (a request was accepted, a call was
 * cancelled) as part of the same database step as the event itself, so the
 * email exists exactly when the event happened: never lost, never twice.
 * `key` names the event, for example "accepted:<booking id>:customer".
 * Returns whether the email was written now: false when one with this key was there already.
 */
export async function queueEmail(
  tx: Writer,
  message: {
    to: string;
    subject: string;
    text: string;
    key: string;
    expiresAt?: Date;
    headers?: Record<string, string>;
    /** "follow" for an email to a follower (plans/31), so that those can be counted on their own. */
    kind?: "booking" | "follow";
    /** The calendar file that goes with an email about a booked call (plans/145, part 1; src/lib/calendar). Saved with the email, in the same step. */
    calendarFile?: string | null;
    /**
     * What the email says, as facts, kept beside it and never sent (plans/171, part 5, piece 5a): for an email that is
     * asked "are you still true?" when its turn to be sent comes, so that the answer does not hang on the language it
     * was written in. Only the reminder before a membership month ends hands any over.
     */
    facts?: Record<string, string | number | boolean | null>;
  },
): Promise<boolean> {
  // These emails carry deadlines and instructions but no login links, so their text is kept:
  // it is what the sending service delivers.
  const written = await tx
    .insert(schema.emailOutbox)
    .values({
      to: message.to.trim().toLowerCase(),
      kind: message.kind ?? "booking",
      // Without the unseen signs of a screen written from the right (plans/171, part 6): an email is letters only.
      subject: withoutSigns(message.subject),
      body: withoutSigns(message.text),
      dedupeKey: message.key,
      expiresAt: message.expiresAt ?? null,
      headers: message.headers ? JSON.stringify(message.headers) : null,
      calendarFile: message.calendarFile ?? null,
      facts: message.facts ? JSON.stringify(message.facts) : null,
    })
    .onConflictDoNothing()
    .returning({ id: schema.emailOutbox.id });
  return written.length > 0;
}
