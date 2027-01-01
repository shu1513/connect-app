/**
 * Messages from Connect to a person, kept in the app (plans/47-bank-disputes.md, decision 2).
 *
 * A message is always written together with the email that carries the same words, in one
 * database step and under one key. So what a person reads on their "Messages" page is what
 * was emailed to them, and neither exists twice.
 *
 * Both are written once, in the language of the person they are for, and kept as written
 * (plans/171-the-app-in-your-language/05-emails-and-notices.md, rule 2): the caller hands over
 * the words in that language and names it (`language`), so that the two lines the email adds
 * under them are in it too. No language named: English, as every message before this was.
 */
import { APP_MESSAGE_KEYS } from "@/lib/app-door/connect-message-rules";
import { and, count, desc, eq, inArray, isNull, sql } from "drizzle-orm";
import { db, schema } from "@/db";
import type { Message } from "@/db/schema";
import { queueEmail } from "@/lib/email";
import { emailFrame } from "@/lib/email-frame";
import { ENGLISH, type Language } from "@/lib/home/languages";

type Writer = Pick<typeof db, "insert">;

export function appUrl(): string {
  return (process.env.BETTER_AUTH_URL || "http://localhost:3000").replace(/\/$/, "");
}

export type Telling = {
  to: { id: string; email: string };
  /** Names the event and the person, for example "dispute:du_1:chargeback:began:host". */
  key: string;
  subject: string;
  /** The words, without the link: the page shows the link as a button, the email as an address. */
  text: string;
  /** A page inside the app, starting with "/". */
  path?: string | null;
  /** After this the email is not worth sending any more. The message in the app stays. */
  emailExpiresAt?: Date;
  /** A calendar file for the email to carry (plans/145, part 1). Only the email has it: the message in the app is as it was. */
  calendarFile?: string | null;
  /** The words above the link in the email, in place of "Read it in the app" (plans/149: "See Maya's calendar"). */
  emailLinkWords?: string;
  /** Last lines for the email alone (plans/149): a link that stops it without signing in, which a message inside the app must not carry. */
  emailEnd?: string;
  /** Headers for the email alone, such as the ones a mail program's own "unsubscribe" reads. */
  emailHeaders?: Record<string, string>;
  /** No email at all, only the message (plans/149: while there is no postal address to put under it). */
  noEmail?: boolean;
  /**
   * The language `subject`, `text` and the email's own words are written in: the RECEIVER's (src/lib/receiver-language.ts),
   * never the language of whoever caused the message. The email's two lines of its own ("Read it in the app:", and
   * where every message can be read) are then written in it too. Left out: English.
   */
  language?: Language;
};

/**
 * Tells a person something: a message on their Messages page and an email with the same words,
 * written in the caller's database step. Gives back whether it was written now: false when this
 * key was written before, and then nothing at all is written.
 */
export async function tell(tx: Writer, telling: Telling): Promise<boolean> {
  const path = telling.path ?? null;
  if (path !== null && !path.startsWith("/")) throw new Error(`A message's link must be a page of the app, not "${path}".`);
  const written = await tx
    .insert(schema.messages)
    .values({ userId: telling.to.id, subject: telling.subject, body: telling.text, path, key: telling.key })
    .onConflictDoNothing()
    .returning({ id: schema.messages.id });
  if (telling.noEmail) return written.length > 0;
  // The email's own lines, from the frame every email shares (the area "email-frame"), in the receiver's language.
  const frame = emailFrame(telling.language ?? ENGLISH);
  const emailed = await queueEmail(tx, {
    to: telling.to.email,
    key: telling.key,
    subject: telling.subject,
    text: `${telling.text}\n${path ? `\n${frame.linkLine(telling.emailLinkWords)}\n${appUrl()}${path}\n` : ""}\n${frame.everyMessage()}\n${appUrl()}/messages?with=app\n${telling.emailEnd ? `\n${telling.emailEnd}\n` : ""}`,
    expiresAt: telling.emailExpiresAt,
    headers: telling.emailHeaders,
    calendarFile: telling.calendarFile,
  });
  // The two are a pair. One without the other means this key was used somewhere else for something else:
  // a fault of ours, and nothing half-told may be saved. Throwing undoes the caller's whole step.
  if ((written.length > 0) !== emailed) throw new Error(`The message and the email under the key "${telling.key}" are not a pair.`);
  return emailed;
}

/** How many messages one page shows. Older ones stay in the database. */
export const MESSAGES_SHOWN = 50;

/** A person's latest messages, newest first. */
export async function messagesOf(userId: string): Promise<Message[]> {
  return db.select().from(schema.messages).where(eq(schema.messages.userId, userId)).orderBy(desc(schema.messages.createdAt), desc(schema.messages.id)).limit(MESSAGES_SHOWN);
}

/** Only the kinds the phone apps may show (plans/142, rule D): the one pattern that says which is in src/lib/app-door/connect-message-rules.ts. */
const forApps = () => sql`${schema.messages.key} ~ ${APP_MESSAGE_KEYS}`;

/** A person's latest messages of the kinds the apps show, newest first. */
export async function appMessagesOf(userId: string): Promise<Message[]> {
  return db.select().from(schema.messages).where(and(eq(schema.messages.userId, userId), forApps())).orderBy(desc(schema.messages.createdAt), desc(schema.messages.id)).limit(MESSAGES_SHOWN);
}

/** How many of those the person has not been shown yet. Only among the latest ones, which are all the app lists: a number for an older one could never be cleared. */
export async function appUnreadCount(userId: string): Promise<number> {
  const latest = db.select({ readAt: schema.messages.readAt }).from(schema.messages).where(and(eq(schema.messages.userId, userId), forApps())).orderBy(desc(schema.messages.createdAt), desc(schema.messages.id)).limit(MESSAGES_SHOWN).as("latest");
  const [row] = await db.select({ unread: count() }).from(latest).where(isNull(latest.readAt));
  return row?.unread ?? 0;
}

/** The person's phone app has shown these messages: only their own, only of those kinds, and only ones not read before. Exactly these, and no older ones. */
export async function markShownInApp(userId: string, shownIds: string[], now: Date = new Date()): Promise<void> {
  if (shownIds.length === 0) return;
  await db.update(schema.messages).set({ readAt: now }).where(and(eq(schema.messages.userId, userId), isNull(schema.messages.readAt), forApps(), inArray(schema.messages.id, shownIds)));
}

/** How many messages this person has not been shown yet. */
export async function unreadCount(userId: string): Promise<number> {
  const [row] = await db
    .select({ unread: count() })
    .from(schema.messages)
    .where(and(eq(schema.messages.userId, userId), isNull(schema.messages.readAt)));
  return row?.unread ?? 0;
}

/**
 * The person's own browser has shown these messages: they count as read from now. Only ever their
 * own, and only ones not read before (the first time stays). Exactly the messages that were on the
 * page: one that was written in the same moment and was not on it stays new for the next visit.
 *
 * `alsoOlderThan` is given when the page was full: the oldest message on it. Every unread message
 * older than that one counts as read too. Nothing on the page could ever show those (nearly all
 * were emailed too; a "no" to a request is not, plans/142), and a number in the top bar that no page can clear would only mislead. The moment is
 * compared inside the database, never carried through this code: the database keeps it to the
 * microsecond and a date here only to the millisecond.
 */
export async function markShown(userId: string, shownIds: string[], alsoOlderThan: string | null = null, now: Date = new Date()): Promise<void> {
  const mine = and(eq(schema.messages.userId, userId), isNull(schema.messages.readAt));
  if (shownIds.length > 0) await db.update(schema.messages).set({ readAt: now }).where(and(mine, inArray(schema.messages.id, shownIds)));
  if (alsoOlderThan) {
    // A message that is not this person's gives no moment, and then nothing is marked. "Older" as the page orders
    // them: by moment, and among messages of one moment by id, so that none of those is left out (plans/202).
    const before = sql`(select anchor.created_at, anchor.id from messages anchor where anchor.id = ${alsoOlderThan} and anchor.user_id = ${userId})`;
    await db.update(schema.messages).set({ readAt: now }).where(and(mine, sql`(${schema.messages.createdAt}, ${schema.messages.id}) < ${before}`));
  }
}
