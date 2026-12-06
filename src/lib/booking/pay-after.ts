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
 * (src/lib/safety/calls.ts). When both simply close the page or the app, the helper takes the call as over once
 * neither has been in it for two minutes (`endLeftCalls`, below), so that neither stays taken for the rest of the
 * hour.
 */
import { and, desc, eq, gt, inArray, isNull, lte, sql } from "drizzle-orm";
import { db, schema } from "@/db";
import type { Payment } from "@/db/schema";
import { inTheCallNow } from "@/lib/attendance/load";
import { placeHoldWithSavedCard } from "@/lib/payments/hold";
import { MoneyError, OutcomeUnknownError } from "@/lib/payments/operations";
import { ownPaymentOf } from "@/lib/payments/own";
import { bookedTotalCents } from "@/lib/payments/pricing";
import { isBlockedEitherWay } from "@/lib/safety/block-check";
import { switches } from "@/lib/safety/switches";
import { roomExists } from "@/lib/video/livekit";
import { endRequestsInTheWay, isOverlap, lockCalendars, nextStartsFor } from "./bookings";
import { PAY_AFTER, payAfterEnd } from "./now-rules";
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
      if (!stretch || stretch.status !== "held" || stretch.coversUntil.getTime() !== call.endsAt.getTime()) return false;
      const next = await nextEnd(tx, call, booking.id, now);
      const added = next.endsAt.getTime() - call.endsAt.getTime();
      if (added < SHORTEST_STRETCH_MS) return false;
      const own = await ownPaymentOf(callId, tx);
      if (!own || !(await mayGoOn(tx, call))) return false;

      const priceCents = bookedTotalCents(call.pricePer15Cents, Math.floor(added / 1000));
      const minutes = Math.round(added / 60_000);
      const [row] = await tx
        .insert(schema.callExtensions)
        .values({ callId, kind: "stretch", minutes, oldEndsAt: call.endsAt, newEndsAt: next.endsAt, priceCents, status: "accepted", decidedAt: now })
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

/** A call both had come to is taken as over when neither of them has been in it for this long. */
export const BOTH_GONE_SECONDS = 120;

/**
 * The helper's pass for calls both people have left without the call's button. A running "paid for afterwards"
 * call that both had come to, with neither of them in it for two minutes by the video service's messages, and
 * whose room the video service says is empty right now (so a late message never ends a call that is going on),
 * is over: its end is moved to this moment and both are free again, the host after her break. The room is then
 * closed and the money settled like for any call that ran to its end. A call only one of them has left goes on:
 * the other may be waiting, and can end it with the button.
 *
 * `roomEmpty`: asked of the video service unless a check script hands in its own answer.
 */
export async function endLeftCalls(now: Date, options: { onlyCallId?: string; clock?: () => Date; roomEmpty?: (roomName: string) => Promise<boolean> } = {}): Promise<void> {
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
  const roomEmpty = options.roomEmpty ?? (async (roomName: string) => !(await roomExists(roomName)));
  for (const call of running) {
    try {
      const seen = await inTheCallNow(call, now, db, BOTH_GONE_SECONDS);
      if (!seen.hostCame || !seen.customerCame || seen.host || seen.customer) continue;
      if (!(await roomEmpty(call.roomName))) continue;
      if (await endEarly(call.id, options.clock ?? (() => new Date()))) log(`call ${call.id} is over: both have left it`);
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
