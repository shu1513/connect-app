/**
 * A call paid partly with member time (plans/169-member-time-and-card-for-one-call.md; the rulebook,
 * plans/19-memberships.md, "The arithmetic").
 *
 * A member whose time left is shorter than the host's shortest call can ask for that call with it: the time left
 * is used and the missing minutes are paid by card at the regular price. It is an ordinary request that the host
 * answers. Nothing is set aside in the month before her yes.
 *
 * In the database such a call is an ordinary card call: its own payment is the card's, for the FIRST minutes of
 * the call. The member's minutes are the LAST minutes, a `member_call` payment that hangs on a row of added time
 * of the kind "member_part", written as accepted in the step of her yes. So everything that looks at "the call's
 * own payment" (the time to pay by, the hold, the room, a late cancellation's charge) sees a card payment.
 *
 * Kept apart from book.ts (a member's own booking), which uses the booking code: the booking code uses this.
 */
import { and, eq, inArray, ne } from "drizzle-orm";
import { db, schema } from "@/db";
import type { Booking, Membership, MembershipMonth, Payment } from "@/db/schema";
import { HOST_REQUEST_REFUSALS } from "@/lib/booking/host-request-refusals";
import { PASSED_OVER } from "@/lib/booking/rules";
import type { Tx } from "@/lib/payments/operations";
import { MEMBER_BOOK_REFUSALS } from "./book-sentences";
import { lockMembership, lockMonth } from "./locks";
import { canBookFrom, setAside } from "./months";
import { partCallOf, type PartCall } from "./rules";

type Reader = Pick<typeof db, "select">;

/** The kind of the row of added time that carries the member's minutes. */
export const MEMBER_PART = "member_part";

/** Written on a request that ended because the month could no longer give the member's part when the host said yes (rule 7). */
export const MEMBER_TIME_GONE = PASSED_OVER.memberTime;

/** What its host reads then. The request has ended. (The sentence every request that can no longer be accepted is refused with: the area "host-request-refusals".) */
export const PART_NO_LONGER = HOST_REQUEST_REFUSALS.notAcceptedNow;

/**
 * What a request with member time is refused with where it is made: three sentences of the area
 * "member-book-refusals" (./book-sentences.ts; plans/171, part 4, piece 4c), under the names the booking code
 * throws them by.
 */
export const PART_WORDS = {
  /** The page showed parts that are no longer the parts. Nothing was made. */
  changed: MEMBER_BOOK_REFUSALS.partChanged,
  oneAtATime: MEMBER_BOOK_REFUSALS.partOneAtATime,
  /** A call with member time must end before the paid month ends. */
  pastMonth: MEMBER_BOOK_REFUSALS.partPastMonth,
} as const;

/**
 * The member's month a part can come from right now, with its membership: active, the current month, running (a
 * month whose first payment is still only held gives none, rule 14), not frozen, not over.
 */
async function monthFor(reader: Reader, customerId: string, hostId: string, now: Date): Promise<{ membership: Membership; month: MembershipMonth } | null> {
  const [row] = await reader
    .select({ membership: schema.memberships, month: schema.membershipMonths })
    .from(schema.memberships)
    .innerJoin(schema.membershipMonths, eq(schema.membershipMonths.id, schema.memberships.currentMonthId))
    .where(and(eq(schema.memberships.hostId, hostId), eq(schema.memberships.customerId, customerId), eq(schema.memberships.status, "active")));
  if (!row || !canBookFrom(row, now) || row.month.endedHow || row.month.problem) return null;
  return row;
}

export type PartOffer = { parts: PartCall; monthId: string; monthEndsAt: Date };

/**
 * What this person can ask this host for with their member time, as things stand: the two parts, or null. The one
 * question, asked by the host's page (what it offers) and by the step that makes the request (whether what the
 * page showed is still so).
 */
export async function partOfferFor(reader: Reader, input: { customerId: string; hostId: string; offer: { pricePer15Cents: number; /** The money of her price. */ currency: string; lengths: readonly number[] }; now: Date }): Promise<PartOffer | null> {
  const found = await monthFor(reader, input.customerId, input.hostId, input.now);
  if (!found || !found.month.endsAt) return null;
  // One call is in one money (plans/182, part 7): member time of a month in another money than her price today is
  // never put together with a card payment.
  if (found.month.currency !== input.offer.currency) return null;
  const shortest = input.offer.lengths.length > 0 ? Math.min(...input.offer.lengths) : null;
  const parts = partCallOf({ freeCents: found.month.freeCents, memberPricePer15Cents: found.month.pricePer15Cents, regularPricePer15Cents: input.offer.pricePer15Cents, shortestMinutes: shortest, currency: input.offer.currency });
  return parts ? { parts, monthId: found.month.id, monthEndsAt: found.month.endsAt } : null;
}

/** Whether another request of this month's member time is waiting for its host's answer (rule 6). */
export async function otherPartWaiting(reader: Reader, partMonthId: string | null, exceptBookingId?: string): Promise<boolean> {
  if (!partMonthId) return false;
  const [other] = await reader
    .select({ id: schema.bookings.id })
    .from(schema.bookings)
    .where(and(eq(schema.bookings.partMonthId, partMonthId), eq(schema.bookings.stage, "waiting"), exceptBookingId ? ne(schema.bookings.id, exceptBookingId) : undefined))
    .limit(1);
  return Boolean(other);
}

/**
 * Which of these payments are the member's part of a call with member time: for the lists that say "added time" of
 * a payment that hangs on a row of added time. The member's part was booked, not added.
 */
export async function memberPartPaymentIds(reader: Reader, payments: ReadonlyArray<Pick<Payment, "id" | "kind" | "extensionId">>): Promise<Set<string>> {
  const maybe = payments.filter((payment) => payment.kind === "member_call" && payment.extensionId !== null);
  if (maybe.length === 0) return new Set();
  const rows = await reader
    .select({ id: schema.callExtensions.id })
    .from(schema.callExtensions)
    .where(and(inArray(schema.callExtensions.id, maybe.map((payment) => payment.extensionId!)), eq(schema.callExtensions.kind, MEMBER_PART)));
  const parts = new Set(rows.map((row) => row.id));
  return new Set(maybe.filter((payment) => parts.has(payment.extensionId!)).map((payment) => payment.id));
}

/** The month can no longer give the member's part of this request (rule 7). The request is then ended. */
export class PartGoneError extends Error {}

/**
 * The locks of a request with a member's part, and nothing else: the two people's rows (held as a call's own rows
 * hold them, so that a step which takes a person first and a membership after it, the closing of an account, never
 * waits on this one while this one waits on it), then the membership, then the month. Asked for on its own by the
 * host's yes before it reads the clock, so that a wait here counts against the time to answer. Safe to ask twice
 * in one step. Null for every other request, and when the month is not there.
 */
export async function lockPartRows(tx: Tx, booking: Pick<Booking, "partMonthId" | "customerId" | "hostId">): Promise<{ membership: Membership; month: MembershipMonth } | null> {
  if (!booking.partMonthId) return null;
  const [seen] = await tx.select({ membershipId: schema.membershipMonths.membershipId }).from(schema.membershipMonths).where(eq(schema.membershipMonths.id, booking.partMonthId));
  if (!seen) return null;
  await tx.select({ id: schema.user.id }).from(schema.user).where(inArray(schema.user.id, [booking.hostId, booking.customerId])).orderBy(schema.user.id).for("key share");
  const membership = await lockMembership(tx, seen.membershipId);
  return { membership, month: await lockMonth(tx, booking.partMonthId) };
}

/**
 * For the step of the host's yes, before the call is made: locks the membership and the month of a request with a
 * member's part (after the calendars, the order a member's own booking uses) and gives the month if it can still
 * give that part for a call that ends at `endsAt`. Throws PartGoneError if it cannot. Null for every other request.
 */
export async function lockPartMonth(tx: Tx, booking: Pick<Booking, "partMonthId" | "memberCents" | "customerId" | "hostId" | "currency">, endsAt: Date, now: Date): Promise<MembershipMonth | null> {
  if (!booking.partMonthId || !booking.memberCents) return null;
  const locked = await lockPartRows(tx, booking);
  if (!locked) throw new PartGoneError();
  const { membership, month } = locked;
  const stands =
    membership.customerId === booking.customerId &&
    membership.hostId === booking.hostId &&
    month.currency === booking.currency &&
    canBookFrom({ membership, month }, now) &&
    !month.endedHow &&
    !month.problem &&
    month.freeCents >= booking.memberCents &&
    Boolean(month.endsAt && endsAt <= month.endsAt);
  if (!stands) throw new PartGoneError();
  return month;
}

/**
 * In the step of the host's yes, after the call and its own card payment are written: the member's minutes, the
 * last of the call. A row of added time written as accepted, the month's money set aside, and the payment that
 * remembers it. The caller holds the month's lock (`lockPartMonth`).
 */
export async function writeMemberPart(tx: Tx, input: { callId: string; month: MembershipMonth; from: Date; until: Date; minutes: number; cents: number; now: Date }): Promise<Payment> {
  const { month, now } = input;
  const [extension] = await tx
    .insert(schema.callExtensions)
    .values({ callId: input.callId, minutes: input.minutes, kind: MEMBER_PART, oldEndsAt: input.from, newEndsAt: input.until, priceCents: input.cents, currency: month.currency, status: "accepted", paidFrom: "membership", decidedAt: now })
    .returning();
  const { hostCausedCents } = await setAside(tx, month, input.cents);
  const [payment] = await tx
    .insert(schema.payments)
    .values({
      kind: "member_call",
      callId: input.callId,
      monthId: month.id,
      currency: month.currency,
      extensionId: extension.id,
      coversFrom: input.from,
      coversUntil: input.until,
      pricePer15Cents: month.pricePer15Cents,
      bookedCents: input.cents,
      hostCausedCents,
      // The month's percentages. No extra 30 cents: the month's fixed part is placed once.
      feePercentBps: month.feePercentBps,
      feeFixedCents: 0,
      feeForeignCardBps: month.feeForeignCardBps,
      // Set aside in the month counts as paid. There is no hold at Stripe, and so no end of one.
      status: "held",
      heldAt: now,
      cardCountry: month.cardCountry,
    })
    .returning();
  return payment;
}

/** The member's part of a call, if it has one: the payment and where the call's booked time ends. */
export async function memberPartOf(reader: Reader, callId: string): Promise<{ payment: Payment; from: Date; until: Date } | null> {
  const [row] = await reader
    .select({ payment: schema.payments, from: schema.callExtensions.oldEndsAt, until: schema.callExtensions.newEndsAt })
    .from(schema.payments)
    .innerJoin(schema.callExtensions, eq(schema.callExtensions.id, schema.payments.extensionId))
    .where(and(eq(schema.payments.callId, callId), eq(schema.payments.kind, "member_call"), eq(schema.callExtensions.kind, MEMBER_PART)));
  return row ?? null;
}

/**
 * The end that the hold of a call's own payment is measured against, for entering the room: the stretch that
 * payment pays for (the call's end moves when time is added, and added time has a hold of its own), and for a
 * call with a member's part the whole booked call. The card's money is taken after the call, not after the card's
 * minutes, so its hold must outlast the call.
 */
export async function ownHoldMustReach(reader: Reader, call: { id: string; endsAt: Date }, payment: Pick<Payment, "kind" | "coversUntil"> | null): Promise<Date> {
  if (!payment) return call.endsAt;
  if (payment.kind === "member_call") return payment.coversUntil ?? call.endsAt;
  const part = await memberPartOf(reader, call.id);
  return part?.until ?? payment.coversUntil ?? call.endsAt;
}
