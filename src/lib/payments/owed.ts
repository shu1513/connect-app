/**
 * What the call's record says one payment is owed: the one place that works it out
 * (plans/51-end-call-now.md, decision 12). The helper's first look, the taking of the money, the
 * member's call and the call's own page all ask here, so they can never disagree.
 *
 * For almost every call it is the rule that always held: the seconds that count by the call's own
 * rule, inside the stretch this payment pays for, at the call's price. The one addition is a
 * booked call the customer ended with "End call now": then "the rest of the booking" is charged
 * too (the rules are in ended.ts). A report changes nothing about that
 * (plans/57-a-report-is-not-about-money.md); only a call that an earlier report did lower, and
 * that carries the mark of it, keeps its lower amount.
 */
import { db } from "@/db";
import type { Call, Payment } from "@/db/schema";
import { countedWindow } from "@/lib/attendance/calc";
import { loadAttendance } from "@/lib/attendance/load";
import { roomOpensAt } from "@/lib/calls";
import { chargedSeconds, customerLeftFree, hostThereAt, lowers, restIsCharged, type EndedNow } from "./ended";
import { asPriceCurrency, attendanceChargeCents, countedSeconds } from "./pricing";
import { cancellationOutcome } from "./rules";
import { callIsOver } from "@/lib/ratings/rules";

type Reader = Pick<typeof db, "select">;

export type Owed =
  /** The room is not confirmed closed yet, or late messages may still arrive: nothing is decided on a guess. */
  | { is: "not_final" }
  /** The record is incomplete or contradicts itself: for the founder, as for any call. */
  | { is: "review"; reason: string }
  | {
      is: "amount";
      /** Zero when under the smallest charge there is. */
      cents: number;
      /** "customer_ended" when the amount includes the rest of the booking; "attendance" for everything else. */
      reason: "attendance" | "customer_ended";
      /** The time totals inside this payment's stretch, as the record gives them now. */
      totals: { hostSeconds: number; customerSeconds: number; togetherSeconds: number };
      /** The last message of the video service the amount was worked out from. */
      pricedThroughEventId: number;
      /**
       * Nothing is owed because the customer ended the call before its start while cancelling was still free:
       * his own choice, not the host's doing. A member's time then comes back as it was booked.
       */
      customerLeftFree: boolean;
    };

/**
 * The facts of a press of "End call now", for the money. Null for a call that was not ended that
 * way (also one ended with the earlier button, which the founder decides).
 */
export async function endedNowOf(call: Call, now: Date, reader: Reader = db): Promise<EndedNow | null> {
  if (!call.endedNowBy || !call.safetyEndedAt) return null;
  const pressedAt = call.safetyEndedAt;
  const by = call.endedNowBy === "host" ? "host" : "customer";
  const facts: EndedNow = { by, wholeSaid: call.endedNowBy === "customer", loweredByReport: lowers(call.endReportEffect), beforeStart: pressedAt < call.startsAt, lateToCancel: false, hostThere: false };
  if (facts.by !== "customer" || call.billing !== "host") return facts;
  if (facts.beforeStart) {
    // As his cancelling at that moment would have been charged, by the cancelling rule saved on the call (the money was held: this is asked for a payment on hold).
    // (`endedNowFree`: free at the press for a reason the clock does not know, written down with the press.)
    facts.lateToCancel = !call.endedNowFree && cancellationOutcome({ by: "customer", now: pressedAt, startsAt: call.startsAt, freeCancelMinutes: call.freeCancelMinutes, held: true }) === "late_charge";
    return facts;
  }
  // Nothing more is needed when the rest of the booking cannot be charged anyway.
  if (!facts.wholeSaid || facts.loweredByReport) return facts;
  // Whether she was there at the press is read from her connections around it, from the moment the room opened:
  // not from the time that is billed, which starts at the booked start. (A host who is in the room when he
  // presses in the first second of the call was there, although no billed second had passed.)
  // The window runs one second past the press, so a connection that began in the very second of the press is seen too.
  const around = await loadAttendance({ ...call, startsAt: roomOpensAt(call), safetyEndedAt: new Date(pressedAt.getTime() + 1000) }, now, undefined, reader);
  facts.hostThere = hostThereAt(around.result.hostIntervals, Math.floor(pressedAt.getTime() / 1000));
  return facts;
}

/**
 * What this payment of this call is owed by the record as it stands now.
 *
 * `early` is for the tip box alone, never for the money (plans/126-tip-at-once.md): what the call will most likely
 * cost, asked right after it, before its record is final. It answers once the call is over and every connection
 * has ended, by the very sum below; until then, and for a record that contradicts itself, "not final". No money
 * step passes it: money is taken by the final record only.
 */
export async function owedFor(call: Call, payment: Pick<Payment, "coversFrom" | "coversUntil" | "pricePer15Cents" | "currency">, now: Date, reader: Reader = db, options: { early?: boolean } = {}): Promise<Owed> {
  const stretch = { from: payment.coversFrom, until: payment.coversUntil };
  const attendance = await loadAttendance(call, now, stretch, reader);
  const totals = attendance.result.totals;
  if (options.early) {
    if (!callIsOver(call, now) || attendance.result.status === "needs_review" || !totals) return { is: "not_final" };
  } else {
    if (!attendance.final || !call.closedAt) return { is: "not_final" };
    if (attendance.result.status !== "complete" || !totals) return { is: "review", reason: attendance.result.reasons.join(" ") || "The call's record is incomplete." };
  }

  const counted = countedSeconds(call, totals);
  const ended = await endedNowOf(call, now, reader);
  const restCharged = restIsCharged(call.billing, ended);
  // The stretch as it was booked, without the cut at the press.
  const full = countedWindow({ startsAt: call.startsAt, endsAt: call.endsAt, safetyEndedAt: null }, stretch);
  const { seconds, outOf } = chargedSeconds({ countedSeconds: counted, countedLength: attendance.bookedSeconds, fullLength: full.end - full.start, restCharged });
  return {
    is: "amount",
    // (The smallest charge is the one of the payment's own money: 30 pence, not 50 cents. plans/188.)
    cents: attendanceChargeCents({ pricePer15Cents: payment.pricePer15Cents, bookedSeconds: outOf, countedSeconds: seconds, currency: asPriceCurrency(payment.currency) }),
    reason: seconds > counted ? "customer_ended" : "attendance",
    totals,
    pricedThroughEventId: attendance.events.reduce((max, event) => Math.max(max, event.id), 0),
    customerLeftFree: customerLeftFree(ended),
  };
}
