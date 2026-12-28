/**
 * One call as a list or a calendar draws it, and a person's calls a page at a time
 * (plans/45-phone-apps/08-the-calls-page.md, decision 6). The home page, "Past calls" and the
 * phone app's Calls place all describe a call through `listedCall` here, so who sees what about
 * the other person, and what a host earned, is decided once (plans/38, plans/43): always through
 * `customerDetailsFor` and `earnedFrom`, never by picking fields.
 */
import "server-only";
import { and, asc, desc, eq, gt, inArray, isNotNull, isNull, lte, or } from "drizzle-orm";
import type { ListedCall } from "@/components/call-row";
import { db, schema } from "@/db";
import type { Call, Payment } from "@/db/schema";
import { roomState } from "@/lib/calls";
import { customerDetailsFor } from "@/lib/home/customer-details";
import { earnedFrom, scheduledFrom, unsettled } from "@/lib/home/earned";
import type { Language } from "@/lib/home/languages";
import { paymentLine, paymentsByCall } from "@/lib/home/payment-line";
import { HOME, notOver } from "@/lib/home/rules";
import { say } from "@/lib/home/say";
import { formatMoney } from "@/lib/payments/access";
import { currentSplit } from "@/lib/payments/actions";
import { feeTermsOnCard } from "@/lib/payments/pay-way";
import { reviewChargeLimitCents, splitCharge } from "@/lib/payments/pricing";
import { openPhotosOf } from "@/lib/profiles/photo";
import { words } from "@/words/areas";

/** What describing a call needs to know besides the call itself. */
export type ListingContext = {
  userId: string;
  /** The moment the list is put together: by it a call counts as finished, and a room as open. */
  drawn: Date;
  paymentsOf: Map<string, Payment[]>;
  /** The photos of the hosts of calls this person booked. */
  photos: Map<string, string>;
  /** About the customers of the calls this person hosts that are not over (`customerDetailsFor`). */
  aboutOf: Awaited<ReturnType<typeof customerDetailsFor>>;
  /** The other person's name, as this person knows them. */
  otherOf: (call: Call) => string;
  /** The language the row's own words are said in: the money line, what stands in place of a length, and what a call earned its host. */
  language: Language;
};

/**
 * The host's share of the most a payment can still be charged, by the payment's own fee terms. The most is the
 * whole booked amount; for a call that was stopped with its red button, only the price of the time before the stop,
 * which is all the founder may charge after the review (`reviewChargeLimitCents`).
 */
function bookedShare(payment: Payment, call: Call): number {
  const onCard = feeTermsOnCard(payment);
  const mostCents = call.safetyEndedAt
    ? Math.min(payment.bookedCents, reviewChargeLimitCents({ pricePer15Cents: payment.pricePer15Cents, coversFrom: payment.coversFrom, coversUntil: payment.coversUntil, callEndsAt: call.endsAt, safetyEndedAt: call.safetyEndedAt }))
    : payment.bookedCents;
  return splitCharge(mostCents, onCard.terms, onCard.foreignCard).hostShareCents;
}

/**
 * "You earned $38.04", or "You earned $38.04 so far" while part of the call's money is still to be charged: the line
 * of a finished call's row, whole, in its host's language (plans/171, part 3, piece 3s). The first is the sentence
 * the page after a call says too (the area "host-receipt"); a sentence stands once, so it is read from there.
 */
function earnedLine(amount: string, soFar: boolean, language: Language): string {
  return say(soFar ? words(language, "host-calendar").earnedSoFar : words(language, "host-receipt").earned, { amount }, language);
}

/** Each call as a page draws it: the words and numbers only, never a whole record (plans/43, decision 18). */
export function listedCall(call: Call, context: ListingContext): ListedCall {
  const { userId, drawn, aboutOf, language } = context;
  const hosting = call.hostId === userId;
  // Over: stopped, cancelled (a late cancellation is charged at once, and that is the host's to see), or past its booked end.
  const finished = Boolean(call.safetyEndedAt) || Boolean(call.cancelledAt) || call.endsAt.getTime() <= drawn.getTime();
  const paid = context.paymentsOf.get(call.id) ?? [];
  // What a finished call earned its host (plans/43, decision 8): her share of each charge, by the one rule for that.
  // Worked out here, and only for a call this person hosted.
  const parts = hosting && finished ? paid.map((payment) => ({ status: payment.status, needsReview: payment.needsReview, shareCents: payment.status === "charged" ? currentSplit(payment).hostShareCents : 0 })) : null;
  const earned = parts ? earnedFrom(parts) : null;
  // What a call she hosts is still to bring her (plans/95): her share of what is held or booked and not charged yet,
  // by the fee terms written on each payment, the rule the charge itself goes by (`applyCaptured`).
  // (More time asked for during the call has its payment before the host answers: that time is part of the call only
  // once the call's end has moved past where the payment begins.)
  const scheduledCents = hosting
    ? scheduledFrom(
        paid.map((payment) => ({ status: payment.status, kind: payment.kind, payAfter: payment.payAfter, bookedShareCents: bookedShare(payment, call), inCall: payment.coversFrom.getTime() < call.endsAt.getTime() })),
        finished,
      )
    : 0;
  const minutes = Math.round((call.endsAt.getTime() - call.startsAt.getTime()) / 60_000);
  // A call now that is paid for afterwards has no length while it runs: its end is only where its present part
  // ends, 15 or 75 minutes in, then hour by hour (plans/152, part 3). Once it is over, its end is its real end.
  const noLength = call.payAfter && !finished ? words(language, "small").noLength : null;
  const name = context.otherOf(call);
  // The money her cents are in, for the line over the calendar, which adds each money by itself (plans/182, part
  // 12). Named only where it is not US dollars: an amount that names no money is US dollars (`sumByMoney`), so a
  // call in US dollars is handed over exactly as it always was.
  const inMoney = call.currency.toLowerCase() === "usd" ? {} : { currency: call.currency };
  return {
    id: call.id,
    startsAt: call.startsAt.toISOString(),
    endsAt: call.endsAt.toISOString(),
    minutes,
    ...(noLength ? { noLength } : {}),
    name,
    // The host's photo for a call this person booked; the customer's for a call they host that is not over, when they are handed one.
    photoId: call.customerId === userId ? (context.photos.get(call.hostId) ?? null) : finished ? null : (aboutOf.get(call.id)?.photoId ?? null),
    // The customer's connected accounts, by the same rule as their photo (plans/132): only where there are any.
    ...(call.customerId !== userId && !finished && (aboutOf.get(call.id)?.accounts.length ?? 0) > 0 ? { accounts: aboutOf.get(call.id)!.accounts } : {}),
    hosting,
    open: roomState(call, drawn) === "open",
    finished,
    payment: paymentLine(words(language, "payment-line"), paid, language),
    // (In the call's own money: plans/182, part 6.)
    ...(earned ? { earned: { text: formatMoney(earned.cents, call.currency), cents: earned.cents, soFar: earned.soFar, line: earnedLine(formatMoney(earned.cents, call.currency), earned.soFar, language), ...inMoney } } : {}),
    ...(parts && unsettled(parts) ? { moneyOpen: true } : {}),
    ...(scheduledCents > 0 ? { scheduled: { cents: scheduledCents, ...inMoney } } : {}),
    // Only ever set for a call this person hosts that is not over: `customerDetailsFor` answers for no other.
    // (Not even an empty place for it on any other call: nothing about a customer is named where there is nothing to say.)
    ...(!finished && aboutOf.has(call.id) ? { about: aboutOf.get(call.id)!.details } : {}),
  };
}

/** This person's calls, whichever they are, each described as above. Asks only for what these calls need. */
export async function listCalls(userId: string, calls: Call[], now: Date, language: Language): Promise<ListedCall[]> {
  if (calls.length === 0) return [];
  // Only the names of the people this person has calls with.
  const otherIds = [...new Set(calls.map((c) => (c.hostId === userId ? c.customerId : c.hostId)))];
  // A customer knows their host by the display name on the host's page, never by the host's account name.
  const myHostIds = [...new Set(calls.filter((c) => c.customerId === userId).map((c) => c.hostId))];
  const [people, hostProfiles, payments, aboutOf, photos] = await Promise.all([
    db.select({ id: schema.user.id, name: schema.user.name }).from(schema.user).where(inArray(schema.user.id, otherIds)),
    myHostIds.length > 0 ? db.select({ userId: schema.hostProfiles.userId, displayName: schema.hostProfiles.displayName }).from(schema.hostProfiles).where(inArray(schema.hostProfiles.userId, myHostIds)) : [],
    db.select().from(schema.payments).where(inArray(schema.payments.callId, calls.map((c) => c.id))),
    // About the customers of the calls this person hosts that are not over, and of no other call (plans/38).
    customerDetailsFor(userId, calls.filter((call) => notOver(call, now)), now),
    // Only of hosts whose page anyone may see now: this list names a host whatever has become of her page.
    openPhotosOf(myHostIds),
  ]);
  const nameOf = new Map(people.map((p) => [p.id, p.name]));
  const hostNameOf = new Map(hostProfiles.map((p) => [p.userId, p.displayName]));
  const drawn = new Date();
  const context: ListingContext = {
    userId,
    drawn,
    paymentsOf: paymentsByCall(payments),
    photos,
    aboutOf,
    // A host is only ever named by the name on her page, never by her account name.
    otherOf: (call) => (call.hostId === userId ? nameOf.get(call.customerId) : hostNameOf.get(call.hostId)) ?? words(language, "small").unknown,
    language,
  };
  return calls.map((call) => listedCall(call, context));
}

const mineOf = (userId: string) => or(eq(schema.calls.hostId, userId), eq(schema.calls.customerId, userId));

/**
 * "Past calls" (plans/36, decision 7): this person's calls that are over, the newest first, a page
 * at a time. Exactly the calls the home page does not hold: cancelled, ended with a report, or
 * with their booked end passed. Never a call the person is not part of.
 */
export async function pastCallRows(userId: string, page: number, now: Date): Promise<{ calls: Call[]; older: boolean }> {
  // One more than a page holds, to know whether there are older ones.
  const found = await db
    .select()
    .from(schema.calls)
    .where(
      and(
        mineOf(userId),
        // The opposite of the home page's "not over" (src/lib/home/rules.ts).
        or(isNotNull(schema.calls.cancelledAt), isNotNull(schema.calls.safetyEndedAt), lte(schema.calls.endsAt, now)),
      ),
    )
    .orderBy(desc(schema.calls.startsAt), desc(schema.calls.id))
    .limit(HOME.pastPerPage + 1)
    .offset((page - 1) * HOME.pastPerPage);
  return { calls: found.slice(0, HOME.pastPerPage), older: found.length > HOME.pastPerPage };
}

/**
 * Every call of this person's that is not over (the home page's own rule), the soonest first, a
 * page at a time: also the ones far ahead, which the home page does not load.
 */
export async function comingCallRows(userId: string, page: number, now: Date): Promise<{ calls: Call[]; later: boolean }> {
  const found = await db
    .select()
    .from(schema.calls)
    .where(and(mineOf(userId), isNull(schema.calls.cancelledAt), isNull(schema.calls.safetyEndedAt), gt(schema.calls.endsAt, now)))
    .orderBy(asc(schema.calls.startsAt), asc(schema.calls.endsAt), asc(schema.calls.id))
    .limit(HOME.pastPerPage + 1)
    .offset((page - 1) * HOME.pastPerPage);
  return { calls: found.slice(0, HOME.pastPerPage), later: found.length > HOME.pastPerPage };
}
