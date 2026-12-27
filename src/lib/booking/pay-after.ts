/**
 * A call now that is paid for after the call (plans/85-call-now-pay-after.md): what the always-on helper does
 * while such a call runs.
 *
 * The call's time comes in stretches: 15 minutes to begin with, then an hour at a time (decision 6). Each stretch
 * has a payment of its own. Shortly before a stretch is over the helper asks the customer's bank, on the saved
 * card, to hold that stretch's price. Only when the bank's yes has arrived does the call get its next stretch: its
 * end moves, both people's taken time with it, and the next stretch gets its payment, which waits. On anything
 * else (a no, an answer that is late or unclear) the call keeps the end it has. A no is written on the call, so
 * both screens can say why it ends (decision 7).
 *
 * What is held is the most the stretch can cost. What is taken, about a day later like for every call, is only the
 * time both were in the call (src/lib/payments/take.ts). The step after the call, for a stretch the bank was never
 * asked about, is in src/lib/payments/pay-after.ts.
 *
 * Such a call goes on "until one of them hangs up" (decision 5). Hanging up with the call's button ends it at once
 * (src/lib/safety/calls.ts). Closing the page or the app is hanging up too (plans/151, part 4): the helper takes
 * the call as over once one of them has been out of it for 30 seconds (`endLeftCalls`, below), so that the other
 * is not left taken, and uncallable, for the rest of the hour.
 */
import { and, desc, eq, gt, inArray, isNull, lte, sql } from "drizzle-orm";
import { db, schema } from "@/db";
import type { Call, Payment } from "@/db/schema";
import { inTheCallNow } from "@/lib/attendance/load";
import { placeHoldWithSavedCard } from "@/lib/payments/hold";
import { MoneyError, OutcomeUnknownError } from "@/lib/payments/operations";
import { ownPaymentOf } from "@/lib/payments/own";
import { bookedTotalCents } from "@/lib/payments/pricing";
import { isBlockedEitherWay } from "@/lib/safety/block-check";
import { switches } from "@/lib/safety/switches";
import { peopleInRoom } from "@/lib/video/livekit";
import { endRequestsInTheWay, isOverlap, lockCalendars, nextStartsFor } from "./bookings";
import { PAY_AFTER, payAfterEnd, type StoppedBy } from "./now-rules";
import { endPayAfterAt } from "./release";
import { PASSED_OVER, takenUntil } from "./rules";

type Reader = Pick<typeof db, "select">;

function log(message: string, error?: unknown) {
  if (error) console.error(`[pay after] ${message}`, error);
  else console.log(`[pay after] ${message}`);
}

/**
 * How long before a stretch is over the bank is asked: the 2 minutes of the countdown both would see after a "no"
 * (decision 7), and half a minute for the bank to answer, so that a "yes" moves the end before any countdown shows.
 */
export const ASK_BEFORE_END_SECONDS = 150;
/** A next stretch shorter than this is not given: the next booked thing, or the longest call, is as good as reached. */
const SHORTEST_STRETCH_MS = 60_000;

/** The payment of the call's latest stretch: the one whose time runs up to the call's end. */
export async function latestStretch(reader: Reader, callId: string): Promise<Payment | null> {
  const [payment] = await reader
    .select()
    .from(schema.payments)
    .where(and(eq(schema.payments.callId, callId), eq(schema.payments.payAfter, true)))
    .orderBy(desc(schema.payments.coversUntil))
    .limit(1);
  return payment ?? null;
}

/** Where the call's time would end if it were given its next stretch now. */
async function nextEnd(reader: Reader, call: { hostId: string; customerId: string; startsAt: Date; endsAt: Date }, bookingId: string, now: Date) {
  return payAfterEnd({ startsAt: call.startsAt, from: call.endsAt, minutes: PAY_AFTER.moreMinutes, ...(await nextStartsFor(reader, { hostId: call.hostId, customerId: call.customerId, exceptBookingId: bookingId, from: now })) });
}

/**
 * Whether this call may still be given more time, by the rules that hold for adding time to a booked call
 * (`whyNot` in src/lib/extend/extend.ts): neither account is paused or closed, neither has blocked the other, and
 * calls are not paused across Connect. If not, the call keeps the end it has and the bank is not asked during it;
 * what was used is asked for after the call.
 */
async function mayGoOn(reader: Reader, call: { hostId: string; customerId: string }): Promise<boolean> {
  const [people] = await reader
    .select({ out: sql<number>`count(*) filter (where ${schema.user.pausedAt} is not null or ${schema.user.closedAt} is not null)::int` })
    .from(schema.user)
    .where(inArray(schema.user.id, [call.hostId, call.customerId]));
  if (people.out > 0 || (await isBlockedEitherWay(call.hostId, call.customerId, reader))) return false;
  return !(await switches(reader)).joiningOff;
}

/** Writes down that this call gets no more time because the bank did not say yes. Once; the first reason stands. */
async function stopForBank(callId: string): Promise<void> {
  await db.update(schema.calls).set({ payAfterStop: "bank_no" }).where(and(eq(schema.calls.id, callId), isNull(schema.calls.payAfterStop)));
}

/**
 * Why a "paid for afterwards" call ends where its time ends now:
 *   - "bank_no": the bank did not say yes (decision 7);
 *   - "host_next", "customer_next", "longest": a booked thing of one of the two is near, or the longest call is
 *     reached (decisions 13 to 15), so there is no more time to give;
 *   - in the last minutes of a part, while no more time has been given yet: "alone" (the two are not both in the
 *     call, so the bank is not asked), "no_more" (the call may not be given more time: `mayGoOn`), or "waiting"
 *     (the bank is being asked, or its answer is not known).
 */
export type PayAfterWhy = "bank_no" | StoppedBy | "alone" | "no_more" | "waiting";

/** What both call screens are told about such a call, read at this moment (decisions 7 and 14). */
export type PayAfterLive = {
  /** Why the call ends at the end it has, as things stand; null while it simply goes on. `nextAt`: the start of the booked thing that is near. */
  ends: { why: PayAfterWhy; nextAt: string | null } | null;
  /**
   * The booked thing of one of the two that this call will run into, however far ahead: both read from the first
   * second when the call ends and why (decision 14). Null when nothing is booked within the longest call.
   */
  ahead: { at: string; why: "host_next" | "customer_next"; nextAt: string } | null;
};

/**
 * Read for the call screens (src/lib/call-page/live.ts), and only read: nothing here decides anything. What the
 * helper does with the call (`checkOne`, `giveNextStretch`) asks every rule again.
 */
export async function payAfterLive(call: Call, now: Date): Promise<PayAfterLive> {
  const [booking] = await db.select({ id: schema.bookings.id }).from(schema.bookings).where(eq(schema.bookings.callId, call.id));
  const nexts = await nextStartsFor(db, { hostId: call.hostId, customerId: call.customerId, exceptBookingId: booking?.id, from: now });
  const nextAtOf = (why: PayAfterWhy) => (why === "host_next" ? nexts.hostNextAt : why === "customer_next" ? nexts.customerNextAt : null)?.toISOString() ?? null;

  // Where the call would end if it were given every hour it can have.
  const whole = payAfterEnd({ startsAt: call.startsAt, from: call.startsAt, minutes: PAY_AFTER.longestMinutes, ...nexts });
  const aheadAt = whole.stoppedBy === "host_next" || whole.stoppedBy === "customer_next" ? nextAtOf(whole.stoppedBy) : null;
  const ahead: PayAfterLive["ahead"] =
    aheadAt && (whole.stoppedBy === "host_next" || whole.stoppedBy === "customer_next")
      ? // (Never before the end the call has: time that was given is not taken back.)
        { at: new Date(Math.max(whole.endsAt.getTime(), call.endsAt.getTime())).toISOString(), why: whole.stoppedBy, nextAt: aheadAt }
      : null;

  if (call.payAfterStop === "bank_no") return { ends: { why: "bank_no", nextAt: null }, ahead };
  const next = payAfterEnd({ startsAt: call.startsAt, from: call.endsAt, minutes: PAY_AFTER.moreMinutes, ...nexts });
  if (next.endsAt.getTime() - call.endsAt.getTime() < SHORTEST_STRETCH_MS) {
    const why = next.stoppedBy ?? "longest";
    return { ends: { why, nextAt: nextAtOf(why) }, ahead };
  }
  // The helper's moment: until it has given the next part, the end the call has is the end.
  if (now >= call.startsAt && call.endsAt.getTime() - now.getTime() <= ASK_BEFORE_END_SECONDS * 1000) {
    if (!(await mayGoOn(db, call))) return { ends: { why: "no_more", nextAt: null }, ahead };
    const there = await inTheCallNow(call, now);
    return { ends: { why: there.host && there.customer ? "waiting" : "alone", nextAt: null }, ahead };
  }
  return { ends: null, ahead };
}

/**
 * The helper's pass: every running "paid for afterwards" call whose stretch is nearly over is looked at.
 * Safe to run again and again, and on two helpers at once: a payment's card is tried once, and a stretch is given
 * under the call's lock, only for the end that was seen.
 *
 * `clock`: the moment a stretch is given is read from it, with everything locked (the real clock unless a check
 * script hands in its own).
 */
export async function payAfterChecks(now: Date, options: { onlyCallId?: string; clock?: () => Date } = {}): Promise<void> {
  const due = await db
    .select({ id: schema.calls.id })
    .from(schema.calls)
    .where(
      and(
        eq(schema.calls.payAfter, true),
        isNull(schema.calls.cancelledAt),
        isNull(schema.calls.safetyEndedAt),
        isNull(schema.calls.closedAt),
        isNull(schema.calls.payAfterStop),
        lte(schema.calls.startsAt, now),
        gt(schema.calls.endsAt, now),
        lte(schema.calls.endsAt, new Date(now.getTime() + ASK_BEFORE_END_SECONDS * 1000)),
        options.onlyCallId ? eq(schema.calls.id, options.onlyCallId) : undefined,
      ),
    );
  for (const { id } of due) {
    try {
      await checkOne(id, now, options.clock ?? (() => new Date()));
    } catch (error) {
      log(`could not look at call ${id}; will retry`, error);
    }
  }
}

async function checkOne(callId: string, now: Date, clock: () => Date): Promise<void> {
  const [call] = await db.select().from(schema.calls).where(eq(schema.calls.id, callId));
  const [booking] = await db.select().from(schema.bookings).where(eq(schema.bookings.callId, callId));
  if (!call || !booking) return;
  // Read again: another helper may have given this call its next part a moment ago. Then its end is far off, and
  // the bank is not asked for that part now.
  // Nor for a call that was ended, cancelled or stopped since it was picked, or whose time ran out while this pass
  // was busy with other calls (that part is then asked for after the call, for what was used).
  if (call.cancelledAt || call.safetyEndedAt || call.closedAt || call.payAfterStop) return;
  if (call.endsAt <= clock() || call.endsAt.getTime() > now.getTime() + ASK_BEFORE_END_SECONDS * 1000) return;
  const stretch = await latestStretch(db, callId);
  if (!stretch || stretch.kind !== "card" || stretch.coversUntil.getTime() !== call.endsAt.getTime()) return;
  // Nothing more to give: the next booked thing of one of them is near, or the longest call is reached. The bank
  // is then not asked during the call; the step after the call asks for exactly what was used.
  if ((await nextEnd(db, call, booking.id, now)).endsAt.getTime() - call.endsAt.getTime() < SHORTEST_STRETCH_MS) return;
  if (!(await mayGoOn(db, call))) return;

  // A part that waits for staff because the customer reported that someone else took this call (stand-in.ts): the
  // bank is not asked for it while the call runs either, and no stop for a bank's "no" is written.
  if (stretch.needsReview) return;
  if (stretch.status === "awaiting_payment") {
    const tries = await db.select({ status: schema.moneyOperations.status }).from(schema.moneyOperations).where(and(eq(schema.moneyOperations.paymentId, stretch.id), eq(schema.moneyOperations.kind, "hold")));
    // A try is under way (another helper's, or one whose answer is being found out): it is left alone. The one
    // that asked gives the call its time or writes the reason; if nothing comes of it, the call keeps its end.
    if (tries.some((one) => one.status === "started")) return;
    if (tries.length > 0) {
      // The card was tried for this stretch and no yes is written down.
      await stopForBank(call.id);
      return;
    }
    // Only while both are in the call. A call one of them has left gets no more time and nothing is asked for it
    // now; if they are back at the helper's next pass, it is asked then.
    const there = await inTheCallNow(call, now);
    if (!there.host || !there.customer) return;
    if (!booking.stripePaymentMethodId) {
      await stopForBank(call.id);
      return;
    }
    let held = false;
    try {
      const [customer] = await db.select().from(schema.user).where(eq(schema.user.id, call.customerId));
      held = (await placeHoldWithSavedCard({ payment: stretch, call, customer, paymentMethodId: booking.stripePaymentMethodId, now, inCall: true })) === "held";
    } catch (error) {
      if (error instanceof OutcomeUnknownError) {
        // The answer is not known: this helper's own request got none in time, or another helper is asking at this
        // very moment and this one was turned away. Nothing is written here: the call keeps its end (an answer that
        // is late or unclear gives no time, decision 6), and the next pass reads what has been written down by then.
        // A yes that still comes in time gives the call its time; a no writes the reason.
        log(`the bank's answer for call ${call.id} is not known yet: ${error.message}`);
        return;
      }
      if (!(error instanceof MoneyError)) throw error;
      log(`asking the bank for call ${call.id} was refused by our own rules: ${error.message}`);
    }
    if (!held) {
      await stopForBank(call.id);
      log(`call ${call.id} gets no more time: the bank did not say yes`);
      return;
    }
  } else if (stretch.status !== "held") return;

  if (await giveNextStretch(call.id, clock)) log(`call ${call.id} was given its next stretch`);
}

/**
 * Gives the call its next stretch, in one database step under both people's calendar locks and with the call
 * locked (the room's closing takes the same lock: a call that was just made longer is never closed, and one that is
 * being closed is not made longer). The stretch before it must be held, and must be the one that runs up to the
 * call's end as it stands. The database refuses if the longer call would overlap anything else of either person.
 */
async function giveNextStretch(callId: string, clock: () => Date): Promise<boolean> {
  const [seen] = await db.select({ hostId: schema.calls.hostId, customerId: schema.calls.customerId }).from(schema.calls).where(eq(schema.calls.id, callId));
  if (!seen) return false;
  try {
    return await db.transaction(async (tx) => {
      await lockCalendars(tx, [seen.hostId, seen.customerId]);
      const [call] = await tx.select().from(schema.calls).where(eq(schema.calls.id, callId)).for("update");
      const [booking] = await tx.select().from(schema.bookings).where(eq(schema.bookings.callId, callId)).for("update");
      const now = clock();
      if (!call || !booking || call.cancelledAt || call.safetyEndedAt || call.closedAt || call.payAfterStop || now >= call.endsAt) return false;
      const stretch = await latestStretch(tx, callId);
      // (Nor after a part that waits for staff's decision on a report: the call gets no further part, which nothing would mark.)
      if (!stretch || stretch.status !== "held" || stretch.needsReview || stretch.coversUntil.getTime() !== call.endsAt.getTime()) return false;
      const next = await nextEnd(tx, call, booking.id, now);
      const added = next.endsAt.getTime() - call.endsAt.getTime();
      if (added < SHORTEST_STRETCH_MS) return false;
      const own = await ownPaymentOf(callId, tx);
      if (!own || !(await mayGoOn(tx, call))) return false;

      const priceCents = bookedTotalCents(call.pricePer15Cents, Math.floor(added / 1000));
      const minutes = Math.round(added / 60_000);
      const [row] = await tx
        .insert(schema.callExtensions)
        .values({ callId, kind: "stretch", minutes, oldEndsAt: call.endsAt, newEndsAt: next.endsAt, priceCents, currency: call.currency, status: "accepted", decidedAt: now })
        .returning({ id: schema.callExtensions.id });
      // A payment of its own for the new stretch, on the terms fixed for this call. It waits: the bank is asked
      // shortly before this stretch is over, or after the call.
      await tx.insert(schema.payments).values({
        callId,
        extensionId: row.id,
        payAfter: true,
        coversFrom: call.endsAt,
        coversUntil: next.endsAt,
        currency: own.currency,
        pricePer15Cents: own.pricePer15Cents,
        bookedCents: priceCents,
        feePercentBps: own.feePercentBps,
        feeFixedCents: own.feeFixedCents,
        feeForeignCardBps: own.feeForeignCardBps,
        sellerCountry: own.sellerCountry,
        sellerAccountId: own.sellerAccountId,
        feeNearCardBps: own.feeNearCardBps,
      });
      // Both people are now taken for longer, as when time is added to a booked call (src/lib/extend/extend.ts).
      const hostUntil = new Date(next.endsAt.getTime() + booking.breakMinutes * 60_000);
      await tx.update(schema.busyEntries).set({ endsAt: hostUntil }).where(and(eq(schema.busyEntries.bookingId, booking.id), eq(schema.busyEntries.userId, call.hostId)));
      await tx.update(schema.busyEntries).set({ endsAt: takenUntil(next.endsAt) }).where(and(eq(schema.busyEntries.bookingId, booking.id), eq(schema.busyEntries.userId, call.customerId)));
      await tx.update(schema.calls).set({ endsAt: next.endsAt }).where(eq(schema.calls.id, callId));
      await tx.update(schema.bookings).set({ endsAt: next.endsAt, lengthMinutes: booking.lengthMinutes + minutes, totalCents: booking.totalCents + priceCents }).where(eq(schema.bookings.id, booking.id));
      await endRequestsInTheWay(tx, { hostId: call.hostId, exceptBookingId: booking.id, from: call.startsAt, until: hostUntil, now });
      await endRequestsInTheWay(tx, { hostId: call.customerId, exceptBookingId: booking.id, from: call.startsAt, until: takenUntil(next.endsAt), now, reason: PASSED_OVER.ownCall });
      return true;
    });
  } catch (error) {
    if (!isOverlap(error)) throw error;
    // Something else was fixed for that time a moment ago: the call keeps the end it has.
    log(`call ${callId} could not be given its next stretch: the time is no longer free`);
    return false;
  }
}

/**
 * The helper's pass for calls someone has left without the call's button (plans/151, part 4). A running "paid for
 * afterwards" call that both had come to is over when one of them has been out of it for 30 seconds by the video
 * service's messages (`PAY_AFTER.goneSeconds`), and the video service says that this person is not in the room
 * right now (so a late or lost message never ends a call that is going on, and someone who came back is back).
 * Its end is moved to this moment and both are free again, the host after her break. The room is then closed and
 * the money settled like for any call that ran to its end: only the time both were in it is paid for.
 *
 * A call one of them has not come to is over a minute after its start (`PAY_AFTER.noShowSeconds`; plans/151,
 * part 6), unless the video service says both are in the room right now (a message that they came may be late,
 * or lost). Until then the other may still come, and the one who waits can end it with the button. "Not come":
 * the video service has said nothing of them at all. Someone it has only said "left" of was there, and has the
 * 30 seconds.
 *
 * `inRoom`: asked of the video service unless a check script hands in its own answer.
 */
export async function endLeftCalls(now: Date, options: { onlyCallId?: string; clock?: () => Date; inRoom?: (roomName: string) => Promise<string[]> } = {}): Promise<void> {
  const running = await db
    .select()
    .from(schema.calls)
    .where(
      and(
        eq(schema.calls.payAfter, true),
        isNull(schema.calls.cancelledAt),
        isNull(schema.calls.safetyEndedAt),
        isNull(schema.calls.closedAt),
        lte(schema.calls.startsAt, now),
        gt(schema.calls.endsAt, now),
        options.onlyCallId ? eq(schema.calls.id, options.onlyCallId) : undefined,
      ),
    );
  const inRoom = options.inRoom ?? peopleInRoom;
  for (const call of running) {
    try {
      const seen = await inTheCallNow(call, now, db, PAY_AFTER.goneSeconds);
      if (seen.host && seen.customer) continue;
      // The video service's last word about each of them, of any kind. Someone it spoke of less than 30 seconds
      // ago has not been gone that long: a return whose message was lost, followed by a second leaving, gets its
      // 30 seconds like any other.
      const lastWord = new Map(
        (
          await db
            .select({ who: schema.attendanceEvents.participantIdentity, at: sql<Date>`max(${schema.attendanceEvents.providerTime})`.mapWith(schema.attendanceEvents.providerTime) })
            .from(schema.attendanceEvents)
            // (Every word, also one that arrived after this look began: a return and a second leaving in these
            // last moments have their own 30 seconds.)
            .where(eq(schema.attendanceEvents.callId, call.id))
            .groupBy(schema.attendanceEvents.participantIdentity)
        ).map((row) => [row.who, row.at.getTime()] as const),
      );
      // One of them never arrived, by the messages and by any other word of the video service (someone it only
      // said "left" of was there: the message that they came was lost, and they have their 30 seconds below).
      const never = [...(seen.hostCame ? [] : [call.hostId]), ...(seen.customerCame ? [] : [call.customerId])].filter((id) => !lastWord.has(id));
      if (never.length > 0) {
        // The call is over a minute after its start, so that neither stays "in a call".
        if (now.getTime() - call.startsAt.getTime() < PAY_AFTER.noShowSeconds * 1000) continue;
        const here = await inRoom(call.roomName);
        if (here.includes(call.hostId) && here.includes(call.customerId)) continue;
        if (await endEarly(call.id, options.clock ?? (() => new Date()))) log(`call ${call.id} is over: ${never.length === 2 ? "neither of them" : "one of them never"} came to it`);
        continue;
      }
      const there = await inRoom(call.roomName);
      // Each of them by themselves: out of it by the messages, not in the room right now, and nothing heard of
      // them for 30 seconds. (One who is back in the room without a message does not keep the other's leaving
      // from ending the call.)
      const gone = [...(seen.host ? [] : [call.hostId]), ...(seen.customer ? [] : [call.customerId])].filter(
        (id) => !there.includes(id) && (lastWord.get(id) ?? 0) <= now.getTime() - PAY_AFTER.goneSeconds * 1000,
      );
      if (gone.length === 0) continue;
      if (await endEarly(call.id, options.clock ?? (() => new Date()))) log(`call ${call.id} is over: ${gone.length === 2 ? "both have" : "one of them has"} left it`);
    } catch (error) {
      log(`could not look at whether call ${call.id} was left; will retry`, error);
    }
  }
}

/** Moves the call's end to now, under the same locks as giving it more time: of the two, only one happens. */
async function endEarly(callId: string, clock: () => Date): Promise<boolean> {
  const [seen] = await db.select({ hostId: schema.calls.hostId, customerId: schema.calls.customerId }).from(schema.calls).where(eq(schema.calls.id, callId));
  if (!seen) return false;
  return db.transaction(async (tx) => {
    await lockCalendars(tx, [seen.hostId, seen.customerId]);
    const [call] = await tx.select().from(schema.calls).where(eq(schema.calls.id, callId)).for("update");
    const at = clock();
    if (!call || call.cancelledAt || call.safetyEndedAt || call.closedAt || at <= call.startsAt || at >= call.endsAt) return false;
    await endPayAfterAt(tx, call, at);
    return true;
  });
}
