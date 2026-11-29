/**
 * Notifications on a person's phones (plans/45-phone-apps/12-notifications.md): which phones a
 * person has, the one writer of a notification, the loop that hands them to the outside service,
 * and the lookup of one that was touched.
 *
 * - A phone is registered for the sign-in it was made in, and ends with it.
 * - A notification is written in the same database step as its event, beside the event's email,
 *   at a fixed list of places and nowhere else. It holds no words: each kind's words are fixed
 *   and name nobody (phone-words.ts).
 * - Before a row is handed over, it is looked at once more: is this still that person's phone,
 *   does the sign-in still stand, is the thing it is about still so. What is over is not sent.
 * - A message the service took is not a phone that rang. Nothing here, and nothing anywhere in
 *   Connect, counts a notification as "the notice arrived".
 */
import { and, eq, gt, inArray, isNull, lte, or } from "drizzle-orm";
import { db, schema } from "@/db";
import type { AppPhone, PhoneNotice } from "@/db/schema";
import { isAvailableNow } from "@/lib/booking/now-rules";
import { mayStillAct } from "@/lib/safety/may-act";
import { switches } from "@/lib/safety/switches";
import { BATCH, expoTransport, phoneNoticesConfigured, RECEIPT_BATCH, ServiceBusy, type Outgoing, type Transport } from "./expo";
import { isNoticeKind, NOTICE_CHANNELS, noticeWords, NOW_SOUND, type NoticeKind } from "./phone-words";

type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];
type Writer = Pick<typeof db, "select" | "insert">;

const phones = schema.appPhones;
const notices = schema.phoneNotices;

const MINUTE = 60_000;
/** A helper that took rows and died leaves them to be taken again after this. */
const LEASE_MS = 2 * MINUTE;
/** The service's word on what became of a message is asked for this long after it took it, and again as often until a day is over. */
const RECEIPT_AFTER_MS = 15 * MINUTE;
const RECEIPTS_KEPT_MS = 24 * 60 * MINUTE;
/** A whole request that failed is tried again after 1, 2, 4… minutes, at most this many times. */
const TRIES = 6;

/** What an address of the outside service looks like. (A made-up one of this shape stands in until the founder's accounts exist.) */
const IS_ADDRESS = /^Expo(nent)?PushToken\[[A-Za-z0-9_:-]{1,200}\]$/;

export function isPhoneAddress(value: unknown): value is string {
  return typeof value === "string" && IS_ADDRESS.test(value);
}

/** Ends a phone's row, and everything that still waited to be sent to it. For that one row: another row of the same address is not touched. */
async function endInStep(tx: Tx, phoneId: string, how: string, now: Date): Promise<void> {
  await tx.update(phones).set({ endedAt: now, endedHow: how }).where(and(eq(phones.id, phoneId), isNull(phones.endedAt)));
  await tx
    .update(notices)
    .set({ status: "not_wanted", lastError: `the phone's registration ended (${how})`, leaseUntil: null })
    .where(and(eq(notices.phoneId, phoneId), inArray(notices.status, ["queued", "sending"])));
}

/**
 * Registers this installation's address for the signed-in person, in the sign-in the request came
 * with. The same phone in the same sign-in is only marked as seen. If the address is open for
 * another sign-in (another person signed in on this phone, or the same person signed in afresh),
 * that row and what waited for it end first. Returns the row's id, which the phone keeps.
 */
export async function registerPhone(input: { userId: string; sessionId: string; address: string; platform: "ios" | "android"; now: Date }): Promise<string> {
  const { userId, sessionId, address, platform, now } = input;
  return db.transaction(async (tx) => {
    const [open] = await tx.select().from(phones).where(and(eq(phones.address, address), isNull(phones.endedAt))).for("update");
    if (open && open.userId === userId && open.sessionId === sessionId) {
      await tx.update(phones).set({ seenAt: now }).where(eq(phones.id, open.id));
      return open.id;
    }
    if (open) await endInStep(tx, open.id, open.userId === userId ? "registered_again" : "another_person", now);
    const [made] = await tx.insert(phones).values({ userId, sessionId, address, platform, createdAt: now, seenAt: now }).returning({ id: phones.id });
    return made.id;
  });
}

/**
 * Ends one registration: the phone says "stop sending here" (signing out, also one that could
 * only be told to the server later). Both the row's id and its address must be the phone's own.
 * Says nothing about whether there was such a row.
 */
export async function endPhone(input: { phoneId: string; address: string; now: Date }): Promise<void> {
  await db.transaction(async (tx) => {
    const [open] = await tx.select({ id: phones.id }).from(phones).where(and(eq(phones.id, input.phoneId), eq(phones.address, input.address), isNull(phones.endedAt))).for("update");
    if (open) await endInStep(tx, open.id, "signed_out", input.now);
  });
}

/**
 * THE writer of a notification: one row for each open phone of that person, in the caller's
 * database step, and nothing when they have none. Called beside the email of its event, at the
 * places the plan lists. Written once for each event, phone and alert.
 */
export async function queueNotice(
  tx: Writer,
  notice: { to: string; kind: NoticeKind; key: string; aboutId: string; alert?: 1 | 2; variant?: string; notBefore?: Date; expiresAt?: Date | null },
): Promise<void> {
  const theirs = await tx.select({ id: phones.id }).from(phones).where(and(eq(phones.userId, notice.to), isNull(phones.endedAt)));
  if (theirs.length === 0) return;
  await tx
    .insert(notices)
    .values(
      theirs.map((phone) => ({
        phoneId: phone.id,
        userId: notice.to,
        kind: notice.kind,
        eventKey: notice.key,
        alert: notice.alert ?? 1,
        variant: notice.variant ?? null,
        aboutId: notice.aboutId,
        ...(notice.notBefore ? { notBefore: notice.notBefore, nextAttemptAt: notice.notBefore } : {}),
        expiresAt: notice.expiresAt ?? null,
      })),
    )
    .onConflictDoNothing();
}

/** Is the phone still that person's, and does the sign-in it was registered in still stand? */
async function phoneStands(row: PhoneNotice, now: Date): Promise<AppPhone | null> {
  const [phone] = await db.select().from(phones).where(eq(phones.id, row.phoneId));
  if (!phone || phone.endedAt || phone.userId !== row.userId) return null;
  const [signIn] = await db
    .select({ id: schema.session.id })
    .from(schema.session)
    .innerJoin(schema.user, eq(schema.user.id, schema.session.userId))
    .where(and(eq(schema.session.id, phone.sessionId), eq(schema.session.userId, row.userId), gt(schema.session.expiresAt, now), isNull(schema.user.closedAt)));
  return signIn ? phone : null;
}

/** Is what the notification is about still so, for that person? Asked before sending, and again when it is touched. */
async function stillSo(row: Pick<PhoneNotice, "kind" | "userId" | "aboutId">, now: Date): Promise<boolean> {
  if (!isNoticeKind(row.kind) || !row.aboutId) return false;
  switch (row.kind) {
    case "now_request": {
      // The request still waits for this host's answer, in the very period it was asked in, and that period is alive.
      const [booking] = await db.select().from(schema.bookings).where(eq(schema.bookings.id, row.aboutId));
      if (!booking || booking.hostId !== row.userId || booking.source !== "now" || booking.stage !== "waiting") return false;
      if (!booking.respondBy || booking.respondBy <= now) return false;
      const all = await switches();
      if (!all.appAvailableNow || all.requestsOff) return false;
      const [calendar] = await db.select().from(schema.hostCalendars).where(eq(schema.hostCalendars.userId, booking.hostId));
      if (!calendar || !isAvailableNow(calendar, now) || (calendar.availablePeriod ?? null) !== (booking.nowPeriod ?? null)) return false;
      return mayStillAct(booking.hostId, booking.customerId);
    }
  }
}

const backoff = (attempts: number) => MINUTE * 2 ** Math.min(attempts, 6);

/** Claims the rows that are due, so that no other helper touches them for a while. A row a dead helper left in "sending" is taken again: a notification may arrive twice, and must not be lost for that. */
async function claim(now: Date): Promise<PhoneNotice[]> {
  return db.transaction(async (tx) => {
    const due = await tx
      .select({ id: notices.id })
      .from(notices)
      .where(or(and(eq(notices.status, "queued"), lte(notices.nextAttemptAt, now), lte(notices.notBefore, now)), and(eq(notices.status, "sending"), lte(notices.leaseUntil, now))))
      .orderBy(notices.nextAttemptAt)
      .limit(BATCH)
      .for("update", { skipLocked: true });
    if (due.length === 0) return [];
    return tx
      .update(notices)
      .set({ status: "sending", leaseUntil: new Date(Math.max(now.getTime(), Date.now()) + LEASE_MS) })
      .where(inArray(notices.id, due.map((row) => row.id)))
      .returning();
  });
}

/** Only the helper that holds the lease writes what became of a row. */
const held = (row: PhoneNotice) => and(eq(notices.id, row.id), eq(notices.status, "sending"), eq(notices.leaseUntil, row.leaseUntil!));
const settle = (row: PhoneNotice, values: Partial<typeof notices.$inferInsert>) => db.update(notices).set({ ...values, leaseUntil: null }).where(held(row));

/**
 * One round of sending. Rows past their time are closed whether or not sending is set up. With no
 * setting for the outside service (and no stand-in handed in), nothing is sent and the rows wait.
 * Returns how many messages the service took.
 */
export async function deliverPhoneNotices(now: Date, transport?: Transport): Promise<number> {
  await db
    .update(notices)
    .set({ status: "expired", leaseUntil: null })
    .where(and(or(eq(notices.status, "queued"), and(eq(notices.status, "sending"), lte(notices.leaseUntil, now))), lte(notices.expiresAt, now)));
  if (!transport && !phoneNoticesConfigured()) return 0;
  const service = transport ?? expoTransport;

  const claimed = await claim(now);
  const wanted: { row: PhoneNotice; message: Outgoing }[] = [];
  for (const row of claimed) {
    // The look before sending, at the moment of the handing over.
    const phone = await phoneStands(row, now);
    if (!phone || !(await stillSo(row, now)) || !isNoticeKind(row.kind)) {
      await settle(row, { status: "not_wanted", lastError: phone ? "no longer so at the moment of sending" : "the phone or its sign-in no longer stands" });
      continue;
    }
    const words = noticeWords(row.kind);
    wanted.push({
      row,
      message: {
        to: phone.address,
        title: words.title,
        body: words.body,
        // Only the notice's own id travels: what it is about is asked of the server when it is touched.
        data: { notice: row.id },
        urgent: words.urgent,
        expiresAt: row.expiresAt,
        sound: words.urgent ? NOW_SOUND : "default",
        channelId: words.urgent ? NOTICE_CHANNELS.urgent : NOTICE_CHANNELS.ordinary,
      },
    });
  }
  if (wanted.length === 0) return 0;

  let answers;
  try {
    answers = await service.send(wanted.map(({ message }) => message));
  } catch (error) {
    // The whole request failed. A busy service is tried again more slowly; so is anything else, a few times, before the rows are given up.
    const busy = error instanceof ServiceBusy;
    console.error(`[phone notices] the service did not take a batch of ${wanted.length} (${error instanceof Error ? error.message : "unknown error"})`);
    for (const { row } of wanted) {
      const attempts = row.attempts + 1;
      if (!busy && attempts >= TRIES) await settle(row, { status: "refused", attempts, lastError: "the service refused the request" });
      else await settle(row, { status: "queued", attempts, nextAttemptAt: new Date(now.getTime() + backoff(attempts)), lastError: busy ? "the service was busy" : "the service refused the request" });
    }
    return 0;
  }
  let taken = 0;
  for (const [index, { row }] of wanted.entries()) {
    const answer = answers[index];
    if (answer.kind === "taken") {
      taken++;
      await settle(row, { status: "taken", ticketId: answer.ticketId, takenAt: now, receiptAfter: new Date(now.getTime() + RECEIPT_AFTER_MS), attempts: row.attempts + 1 });
    } else if (answer.kind === "dead") {
      // The address is dead: that registration ends, and nothing more is sent to it.
      await settle(row, { status: "refused", lastError: "the address is dead", attempts: row.attempts + 1 });
      await db.transaction((tx) => endInStep(tx, row.phoneId, "dead_address", now));
    } else {
      // Any other refusal says nothing against the phone: it stays.
      await settle(row, { status: "refused", lastError: answer.reason.slice(0, 200), attempts: row.attempts + 1 });
    }
  }
  return taken;
}

/**
 * Asks the outside service what became of what it took: Apple or Google accepted it, the address
 * is dead (that registration ends), or it was refused for another reason (the phone stays). A
 * ticket the service has no word about is asked again later, and after a day is left as "unknown".
 */
export async function checkPhoneReceipts(now: Date, transport?: Transport): Promise<number> {
  if (!transport && !phoneNoticesConfigured()) return 0;
  const service = transport ?? expoTransport;
  const waiting = await db.select().from(notices).where(and(eq(notices.status, "taken"), lte(notices.receiptAfter, now))).limit(RECEIPT_BATCH);
  const asked = waiting.filter((row) => row.ticketId);
  if (asked.length === 0) return 0;
  let receipts;
  try {
    receipts = await service.receipts(asked.map((row) => row.ticketId!));
  } catch (error) {
    console.error(`[phone notices] could not ask what became of ${asked.length} notification(s) (${error instanceof Error ? error.message : "unknown error"})`);
    return 0;
  }
  for (const row of asked) {
    const receipt = receipts.get(row.ticketId!);
    const still = and(eq(notices.id, row.id), eq(notices.status, "taken"));
    if (!receipt) {
      const old = row.takenAt && now.getTime() - row.takenAt.getTime() > RECEIPTS_KEPT_MS;
      await db.update(notices).set(old ? { status: "unknown", lastError: "the service never said what became of it" } : { receiptAfter: new Date(now.getTime() + RECEIPT_AFTER_MS) }).where(still);
    } else if (receipt.kind === "accepted") {
      await db.update(notices).set({ status: "accepted" }).where(still);
    } else if (receipt.kind === "dead") {
      await db.update(notices).set({ status: "refused", lastError: "the address is dead" }).where(still);
      await db.transaction((tx) => endInStep(tx, row.phoneId, "dead_address", now));
    } else {
      await db.update(notices).set({ status: "refused", lastError: receipt.reason.slice(0, 200) }).where(still);
    }
  }
  return asked.length;
}

/** Where a touched notification leads in the app. A screen that asks the server itself, by name; nothing about the event. */
export type NoticeTarget = { screen: "now" };

/**
 * A notification that was touched: where it leads, for the signed-in person on the phone it was
 * sent to, or null. Null for somebody else's, for one sent to another registration (another
 * person has since signed in on that phone, or this person signed in afresh), and for one whose
 * event is over. The caller says the same for all of these.
 */
export async function noticeFor(person: { id: string; sessionId: string }, noticeId: string, now: Date): Promise<NoticeTarget | null> {
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(noticeId)) return null;
  const [found] = await db
    .select({ notice: notices, phone: phones })
    .from(notices)
    .innerJoin(phones, eq(phones.id, notices.phoneId))
    .where(eq(notices.id, noticeId.toLowerCase()));
  if (!found || found.notice.userId !== person.id) return null;
  if (found.phone.endedAt || found.phone.userId !== person.id || found.phone.sessionId !== person.sessionId) return null;
  if (!(await stillSo(found.notice, now))) return null;
  switch (found.notice.kind as NoticeKind) {
    case "now_request":
      return { screen: "now" };
  }
}
