/**
 * "Propose another time" for a call that is already booked (plans/131-propose-all-free-times.md, part 2). Either of
 * the call's two people offers times; the other one chooses a start, and the call moves at once. Until then, and when
 * nobody chooses, the call stays exactly as it was.
 *
 * A call that moved is the same call (rule 13): its page, its room, its price, its cancelling rule and its card are
 * the ones it had. What moves with it is everything that carries its time: the call, its booking, its own payment's
 * stretch, and both people's lines in the table that stops two calls at one time.
 *
 * The money follows the call. Nothing held yet: the hold comes 2 days before the new start, as for any call. Held,
 * and the hold lasts long enough for the new time: it is kept. Held, and it does not: it is let go by a step of its
 * own that puts the payment back to "waiting" (`letGoForMovePlan`, src/lib/payments/actions.ts), and the usual helper
 * holds again 2 days before the new start. A member's call keeps the time set aside in its month, and stays inside
 * that month.
 */
import { and, eq, gt, isNotNull, isNull, lte, ne } from "drizzle-orm";
import { db, schema } from "@/db";
import type { Booking, Call, Payment, TimeProposal } from "@/db/schema";
import { lockMonthsOfCall } from "@/lib/membership/locks";
import { monthIsFrozen } from "@/lib/membership/calls";
import { tell } from "@/lib/messages/messages";
import { receiverLanguages } from "@/lib/receiver-language";
import { queueConnectWrote } from "@/lib/notifications/phone-notices";
import { formatMoney } from "@/lib/payments/access";
import { letGoForMovePlan, type ReleaseParams } from "@/lib/payments/actions";
import { cancelUnfinishedCardStep, syncHoldLocked } from "@/lib/payments/hold";
import { completeMoneyOperation, lockPayment, OutcomeUnknownError, startMoneyOperation, type StartedOperation } from "@/lib/payments/operations";
import { ownPaymentOf } from "@/lib/payments/own";
import { holdServesMove, payOpensAt } from "@/lib/payments/rules";
import { mayStillAct } from "@/lib/safety/may-act";
import { otherPersonNamed } from "@/lib/calendar/ics";
import { calendarFileFor } from "@/lib/calendar/way";
import { busyOf, endRequestsInTheWay, isOverlap, lockCalendars, offerOf, slotInput, takenAsHost, type Offer } from "./bookings";
import { CalendarError, momentIn } from "./calendar";
import { zoneFor } from "./emails";
import { earliestProposedStart, mayProposeForCall, PROPOSAL, proposalAnswerBy, startsInside, type Stretch, tidyStretches } from "./proposal-rules";
import { PROPOSAL_REFUSALS as REFUSED } from "./proposal-refusals";
import { isUuid, PASSED_OVER, payByAtYes, takenUntil, touches } from "./rules";
import { memberStarts, openStarts } from "./slots";
import { namelessOther, timesEmailFor } from "./times-email";

type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];
type Reader = Pick<typeof db, "select">;

const MINUTE = 60_000;
const DAY = 24 * 60 * MINUTE;

/** A proposal that can still be answered: not ended, and its time to answer has not passed. */
const stillOpen = (now: Date) => and(isNull(schema.timeProposals.endedAt), gt(schema.timeProposals.expiresAt, now));

/** The call with its booking, or nothing. */
async function callWithBooking(reader: Reader, callId: string): Promise<{ call: Call; booking: Booking } | null> {
  const [found] = await reader.select({ call: schema.calls, booking: schema.bookings }).from(schema.calls).innerJoin(schema.bookings, eq(schema.bookings.callId, schema.calls.id)).where(eq(schema.calls.id, callId));
  return found ?? null;
}

/**
 * Why this call cannot be moved right now, as the refusal the person is told, or null (rules 2 and 3). `sending`: a
 * new proposal, which needs 2 hours before the start; choosing only needs the call not to have started (the
 * proposal's own end, 1 hour before the start, is asked where a time is chosen).
 *
 * A refusal, not a finished sentence: whoever shows it says it in the reader's language (plans/171, part 3, piece
 * 3p). A step throws it; the page of the form shows it in the form's place.
 */
async function whyNotMovable(reader: Reader, input: { call: Call; booking: Booking; payment: Payment | null; now: Date; sending: boolean }): Promise<CalendarError | null> {
  const { call, booking, payment, now } = input;
  const notMovable = () => new CalendarError(REFUSED.notMovable);
  if (booking.stage !== "accepted" || call.cancelledAt || call.safetyEndedAt || call.closedAt) return notMovable();
  // Not a call now, and not a test call an admin made: only a call that was booked for a time.
  if (call.payAfter || (booking.source !== "customer" && booking.source !== "member")) return notMovable();
  if (input.sending ? !mayProposeForCall({ now, callStartsAt: call.startsAt }) : now >= call.startsAt) return new CalendarError(REFUSED.tooLate, { hours: PROPOSAL.lastBeforeCallHours });
  if (!(await mayStillAct(call.hostId, call.customerId, reader))) return notMovable();
  // A call paid partly with member time is not moved (plans/169, rule 12): its two payments and its month's end
  // would have to move together. It is cancelled and asked for again.
  if (booking.partMonthId) return notMovable();
  // A member's call whose month is frozen by a bank dispute stays where it is.
  if (payment?.kind === "member_call" && (payment.monthId === null || (await monthIsFrozen(payment.monthId, reader)))) return notMovable();
  if (payment && payment.status !== "awaiting_payment" && payment.status !== "held") return notMovable();
  return null;
}

/** The end of the month a member's call belongs to: the call must end inside it (point 7 of the money rules). Null for every other call. */
async function monthEndOf(reader: Reader, payment: Payment | null): Promise<Date | null> {
  if (payment?.kind !== "member_call" || !payment.monthId) return null;
  const [month] = await reader.select({ endsAt: schema.membershipMonths.endsAt }).from(schema.membershipMonths).where(eq(schema.membershipMonths.id, payment.monthId));
  return month?.endsAt ?? null;
}

/** How far ahead a time can be offered: as far as the host can be booked, and for a member's call no later than its month. */
function latestFor(offer: Pick<Offer, "horizonWeeks">, monthEnd: Date | null, now: Date): Date {
  const ahead = now.getTime() + offer.horizonWeeks * 7 * DAY;
  return new Date(monthEnd ? Math.min(ahead, monthEnd.getTime()) : ahead);
}

/** What the page of a call says about moving it, for one of its two people. */
export type MoveFacts = {
  /** Whether this person can send a proposal now. */
  canPropose: boolean;
  /** The open proposal this person sent, and the one sent to them. */
  mine: { id: string; expiresAt: Date } | null;
  theirs: { id: string; expiresAt: Date } | null;
};

export async function moveFactsOf(call: Call, personId: string, payment: Payment | null, now: Date): Promise<MoveFacts> {
  const found = await callWithBooking(db, call.id);
  if (!found) return { canPropose: false, mine: null, theirs: null };
  const role = personId === call.hostId ? "host" : "customer";
  const open = await db.select({ id: schema.timeProposals.id, proposedBy: schema.timeProposals.proposedBy, expiresAt: schema.timeProposals.expiresAt }).from(schema.timeProposals).where(and(eq(schema.timeProposals.callId, call.id), stillOpen(now)));
  return {
    canPropose: (await whyNotMovable(db, { ...found, payment, now, sending: true })) === null,
    mine: open.find((one) => one.proposedBy === role) ?? null,
    theirs: open.find((one) => one.proposedBy !== role) ?? null,
  };
}

/** What the form of "Propose another time" for a booked call is drawn from, for one of its two people; null when the call cannot be moved by them now. */
export async function moveFormFor(callId: string, personId: string, now: Date) {
  if (!isUuid(callId)) return null;
  const found = await callWithBooking(db, callId);
  if (!found || (personId !== found.call.hostId && personId !== found.call.customerId)) return null;
  const payment = await ownPaymentOf(callId);
  const refused = await whyNotMovable(db, { ...found, payment, now, sending: true });
  const offer = await offerOf(found.call.hostId, db, { forMember: payment?.kind === "member_call" });
  const [host] = await db.select({ displayName: schema.hostProfiles.displayName }).from(schema.hostProfiles).where(eq(schema.hostProfiles.userId, found.call.hostId));
  const [customer] = await db.select({ name: schema.user.name, timeZone: schema.user.timeZone }).from(schema.user).where(eq(schema.user.id, found.call.customerId));
  if (!host || !customer) return null;
  const role: "host" | "customer" = personId === found.call.hostId ? "host" : "customer";
  return {
    call: found.call,
    role,
    /** Why the call cannot be moved by this person now: said in the reader's language by whoever shows it (`refusalSaid`). */
    refused: refused ?? (offer ? null : new CalendarError(REFUSED.notMovable)),
    offer,
    minutes: Math.round((found.call.endsAt.getTime() - found.call.startsAt.getTime()) / MINUTE),
    otherName: role === "host" ? customer.name : host.displayName,
    /** The clock the form's calendar runs on: her calendar's for the host, his account's for the customer. */
    zone: role === "host" ? (offer?.timeZone ?? "") : zoneFor(customer),
    latest: offer ? latestFor(offer, await monthEndOf(db, payment), now) : now,
    answerBy: proposalAnswerBy({ now, callStartsAt: found.call.startsAt }),
    /** What the customer is taken for, this call left out: the grey on his calendar. (The host's comes from her own week.) */
    customerTaken: role === "customer" ? await busyOf(db, found.call.customerId, now, { exceptBookingId: found.booking.id }) : [],
  };
}

/**
 * One of a booked call's two people offers other times (rules 1 to 6). The call stays as it is. `stretches` are the
 * times as they were marked, each a start and an end on the clock of `zone`: her calendar's time zone for the host
 * (her open hours are part of her proposal by themselves, so she may send none), his account's for the customer
 * (who must mark at least one). An earlier open proposal of the same person for this call is replaced (rule 10).
 */
export async function proposeForCall(input: { personId: string; callId: string; stretches: Array<{ start: string; end: string }>; zone: string; now: Date }): Promise<TimeProposal> {
  const { now } = input;
  const seen = isUuid(input.callId) ? await callWithBooking(db, input.callId) : null;
  if (!seen || (input.personId !== seen.call.hostId && input.personId !== seen.call.customerId)) throw new CalendarError(REFUSED.notMovable);
  const role: "host" | "customer" = input.personId === seen.call.hostId ? "host" : "customer";
  if (!Array.isArray(input.stretches) || input.stretches.length > PROPOSAL.stretchesAtMost) throw new CalendarError(REFUSED.tooManyStretches, { most: PROPOSAL.stretchesAtMost });

  return db.transaction(async (tx) => {
    await lockCalendars(tx, [seen.call.hostId, seen.call.customerId]);
    await lockMonthsOfCall(tx, seen.call.id);
    const [call] = await tx.select().from(schema.calls).where(eq(schema.calls.id, seen.call.id)).for("update");
    const [booking] = await tx.select().from(schema.bookings).where(eq(schema.bookings.callId, call.id));
    const payment = await ownPaymentOf(call.id, tx);
    const refused = await whyNotMovable(tx, { call, booking, payment, now, sending: true });
    if (refused) throw refused;
    const offer = await offerOf(call.hostId, tx, { forMember: payment?.kind === "member_call" });
    if (!offer) throw new CalendarError(REFUSED.notMovable);
    // The clock the times were marked on must still be the one in force: a time is never sent under another zone.
    const [me] = await tx.select({ timeZone: schema.user.timeZone }).from(schema.user).where(eq(schema.user.id, input.personId));
    const zone = role === "host" ? offer.timeZone : zoneFor({ timeZone: me?.timeZone ?? null });
    if (zone !== input.zone) throw new CalendarError(REFUSED.zoneChanged);
    const marked: Stretch[] = input.stretches.map((one) => ({ startsAt: momentIn(zone, String(one?.start ?? "")) ?? new Date(NaN), endsAt: momentIn(zone, String(one?.end ?? "")) ?? new Date(NaN) }));

    const lengthMinutes = Math.round((call.endsAt.getTime() - call.startsAt.getTime()) / MINUTE);
    const extra = tidyStretches(marked, { lengthMinutes, earliest: earliestProposedStart(now), latest: latestFor(offer, await monthEndOf(tx, payment), now) });
    if (role === "customer" && extra.length === 0) throw new CalendarError(REFUSED.needOne, { minutes: lengthMinutes });

    await tx.update(schema.timeProposals).set({ endedAt: now, endedHow: "replaced" }).where(and(eq(schema.timeProposals.callId, call.id), eq(schema.timeProposals.proposedBy, role), isNull(schema.timeProposals.endedAt)));
    const expiresAt = proposalAnswerBy({ now, callStartsAt: call.startsAt });
    const [proposal] = await tx.insert(schema.timeProposals).values({ hostId: call.hostId, customerId: call.customerId, proposedBy: role, callId: call.id, lengthMinutes, expiresAt }).returning();
    if (extra.length > 0) await tx.insert(schema.timeProposalStretches).values(extra.map((one) => ({ proposalId: proposal.id, startsAt: one.startsAt, endsAt: one.endsAt })));
    // Something must be there to choose, by the one rule the other person's page uses. With nothing, the whole step is undone.
    const [host] = await tx.select({ displayName: schema.hostProfiles.displayName }).from(schema.hostProfiles).where(eq(schema.hostProfiles.userId, call.hostId));
    // (Her name cannot be read: the sentence that names nobody. No stand-in is put into a refusal, which does not know who reads it.)
    if ((await moveStarts(tx, proposal, now)).length === 0) throw role === "host" ? new CalendarError(REFUSED.nothingToChoose) : host ? new CalendarError(REFUSED.hostTaken, { host: host.displayName }) : new CalendarError(REFUSED.hostTakenNameless);

    const toId = role === "host" ? call.customerId : call.hostId;
    const [to] = await tx.select({ id: schema.user.id, email: schema.user.email, timeZone: schema.user.timeZone, language: schema.user.language }).from(schema.user).where(eq(schema.user.id, toId));
    const [customer] = await tx.select({ name: schema.user.name }).from(schema.user).where(eq(schema.user.id, call.customerId));
    const key = `proposal:${proposal.id}:sent`;
    // The message and its email: in the language and the time zone of the one who chooses, never of the one who
    // proposes (plans/171, part 5, piece 5c). Who proposes is named as the reader knows them: the host by the name
    // on her page, the customer by his account's name; where it cannot be read, "Your host" or "Your customer".
    const language = await receiverLanguages(tx).of(to);
    const written = timesEmailFor(to, language).sentForCall({ from: role === "host" ? host?.displayName : customer?.name, role, minutes: lengthMinutes, until: expiresAt, callStartsAt: call.startsAt });
    const told = await tell(tx, { to, key, subject: written.subject, text: written.text, path: `/proposals/${proposal.id}`, emailExpiresAt: expiresAt, language });
    if (told) await queueConnectWrote(tx, { to: toId, key, cause: "proposed", aboutId: proposal.id, expiresAt });
    return proposal;
  });
}

/**
 * Every start the one who chooses can choose right now for a proposal about a booked call, soonest first. The one
 * rule for the page and for the choosing itself. A host's proposal holds her open times for that length and the
 * quarters of an hour inside the times she added; a customer's holds the quarters of an hour inside the times he
 * marked. Left out: a start at which either of the two is taken (the call itself does not count, and for the host
 * the break after the call and a time she keeps for someone do), the start the call has now, and for a member's
 * call a time that would end after the month.
 */
export async function moveStarts(reader: Reader, proposal: TimeProposal, now: Date): Promise<Array<{ startsAt: Date; extra: boolean }>> {
  if (!proposal.callId) return [];
  const found = await callWithBooking(reader, proposal.callId);
  if (!found) return [];
  const { call, booking } = found;
  const payment = await ownPaymentOf(call.id, reader);
  const offer = await offerOf(call.hostId, reader, { forMember: payment?.kind === "member_call" });
  if (!offer) return [];
  const length = proposal.lengthMinutes;
  const taken = await takenAsHost(reader, call.hostId, now, { exceptBookingId: booking.id });
  const own = await busyOf(reader, call.customerId, now, { exceptBookingId: booking.id });
  const monthEnd = await monthEndOf(reader, payment);
  const rows = await reader.select({ startsAt: schema.timeProposalStretches.startsAt, endsAt: schema.timeProposalStretches.endsAt }).from(schema.timeProposalStretches).where(eq(schema.timeProposalStretches.proposalId, proposal.id));

  // (The break the call was booked with: it is what the host's line in the table of taken times carries. She may
  // have made her break shorter since, so her usual times are asked by it too.)
  const hostFree = (start: Date) => !taken.some((entry) => touches(entry, start, new Date(start.getTime() + (length + booking.breakMinutes) * MINUTE)));
  // Her usual times, as the person would find them on her page: a member sees the general hours' own times and the
  // times for members only (`memberStarts`), not one layout counted over both.
  const usual =
    proposal.proposedBy !== "host"
      ? []
      : (payment?.kind === "member_call" ? memberStarts(slotInput(offer, taken, length, now, "member")).map((one) => one.start) : openStarts(slotInput(offer, taken, length, now))).filter(hostFree);
  const usualAt = new Set(usual.map((start) => start.getTime()));
  const extra = startsInside(rows, length, earliestProposedStart(now)).filter((start) => !usualAt.has(start.getTime()) && hostFree(start));
  const latest = latestFor(offer, monthEnd, now).getTime();
  const free = (start: Date) => {
    const end = new Date(start.getTime() + length * MINUTE);
    return start.getTime() !== call.startsAt.getTime() && end.getTime() <= (monthEnd?.getTime() ?? Infinity) && start.getTime() <= latest && !own.some((entry) => touches(entry, start, takenUntil(end)));
  };
  return [...usual.map((startsAt) => ({ startsAt, extra: false })), ...extra.map((startsAt) => ({ startsAt, extra: true }))].filter((one) => free(one.startsAt)).sort((a, b) => a.startsAt.getTime() - b.startsAt.getTime());
}

/** What choosing a time did. */
export type Moved = { callId: string; from: Date; to: Date; /** A card hold that could not serve the new time is being let go. */ holdLetGo: boolean };

/**
 * The one who was asked chooses a start, and the call moves at once (the founder: "if Maya accepts to change the
 * time, then that original call was automatically canceled": the old time is given up at no cost to anyone).
 *
 * One step, with the locks in the order the rest of the app takes them: both calendars, the member's month, the
 * call, its payment, then its booking. Everything is read again under them. Refused, with a sentence and nothing
 * changed: the proposal can no longer be answered, the call can no longer be moved, the start is no longer free, a
 * step about the call's money has no answer yet, or a card that failed has not been confirmed.
 */
export async function chooseMovedTime(input: { proposalId: string; personId: string; startsAt: Date; now: Date }): Promise<Moved> {
  const { now } = input;
  const [seen] = isUuid(input.proposalId) ? await db.select().from(schema.timeProposals).where(eq(schema.timeProposals.id, input.proposalId)) : [];
  const chooser = seen ? (seen.proposedBy === "host" ? seen.customerId : seen.hostId) : null;
  if (!seen || !seen.callId || input.personId !== chooser || Number.isNaN(input.startsAt.getTime())) throw new CalendarError(REFUSED.notOpen);
  const callId = seen.callId;
  const paymentId = (await ownPaymentOf(callId))?.id ?? null;

  // Written inside the step below, used after it: the step that lets the old hold go, if there is one.
  const after: { letGo: { started: StartedOperation<ReleaseParams>; plan: ReturnType<typeof letGoForMovePlan> } | null } = { letGo: null };
  const moved = await db
    .transaction(async (tx) => {
      await lockCalendars(tx, [seen.hostId, seen.customerId]);
      await lockMonthsOfCall(tx, callId);
      const [call] = await tx.select().from(schema.calls).where(eq(schema.calls.id, callId)).for("update");
      let payment = paymentId ? await lockPayment(tx, paymentId) : null;
      const [booking] = await tx.select().from(schema.bookings).where(eq(schema.bookings.callId, callId)).for("update");
      const [proposal] = await tx.select().from(schema.timeProposals).where(and(eq(schema.timeProposals.id, seen.id), stillOpen(now))).for("update");
      if (!call || !booking || !proposal) throw new CalendarError(REFUSED.notOpen);
      const refused = await whyNotMovable(tx, { call, booking, payment, now, sending: false });
      if (refused) throw refused;
      if (!(await moveStarts(tx, proposal, now)).some((one) => one.startsAt.getTime() === input.startsAt.getTime())) throw new CalendarError(REFUSED.startGone);

      const from = call.startsAt;
      const to = input.startsAt;
      const endsAt = new Date(to.getTime() + proposal.lengthMinutes * MINUTE);

      // The money of a call paid by card. (A member's call has its time set aside in the month: it goes with the call.)
      let holdLetGo = false;
      if (payment?.kind === "card") {
        // A step about this payment that has no answer yet: nothing is decided on it until it has one.
        const [inFlight] = await tx.select({ id: schema.moneyOperations.id }).from(schema.moneyOperations).where(and(eq(schema.moneyOperations.paymentId, payment.id), eq(schema.moneyOperations.status, "started"))).limit(1);
        if (inFlight) throw new CalendarError(REFUSED.moneyBusy);
        // The bank may have said yes a moment ago without our record knowing: Stripe is asked, with the payment locked.
        try {
          payment = await syncHoldLocked(tx, payment);
        } catch (error) {
          if (error instanceof OutcomeUnknownError) throw new CalendarError(REFUSED.moneyBusy);
          throw error;
        }
        if (payment.status === "awaiting_payment" && booking.holdTriedAt) {
          // The saved card was tried and nothing is held: it failed and must be confirmed first, or its answer is still on its way.
          throw new CalendarError(!booking.holdFailedAt ? REFUSED.moneyBusy : input.personId === call.customerId ? REFUSED.cardFirstMine : REFUSED.cardFirstTheirs);
        }
        if (payment.status === "awaiting_payment" && payment.stripePaymentIntentId && payOpensAt(to) > now) {
          // He has the card form open and has not finished, and at the new time no hold is due yet: that card step
          // is cancelled, so the open page cannot place a hold now that would run out before the call.
          try {
            await cancelUnfinishedCardStep(payment);
          } catch (error) {
            console.error(`[move] the unfinished card step of call ${call.id} could not be cancelled; nothing was moved`, error);
            throw new CalendarError(REFUSED.moneyBusy);
          }
        }
        if (payment.status === "held" && !holdServesMove({ holdExpiresAt: payment.holdExpiresAt, newStartsAt: to })) {
          // A new hold needs a card to try. A booking made under the earliest words lost its card once the money was held.
          if (!booking.stripePaymentMethodId) throw new CalendarError(REFUSED.tooFarForCard);
          const plan = letGoForMovePlan({ paymentId: payment.id, round: booking.moves });
          const started = await startMoneyOperation(tx, plan);
          if (started === "already_done") throw new CalendarError(REFUSED.moneyBusy);
          after.letGo = { started, plan };
          holdLetGo = true;
        }
      }

      await tx.update(schema.calls).set({ startsAt: to, endsAt }).where(eq(schema.calls.id, call.id));
      // The time the money must be held by counts from this moment, as it does from a host's yes (plans/101, rule 3).
      const payBy = payment?.kind === "card" ? payByAtYes({ startsAt: to, at: now }) : booking.payBy;
      const [moved] = await tx.update(schema.bookings).set({ startsAt: to, endsAt, payBy, moves: booking.moves + 1 }).where(eq(schema.bookings.id, booking.id)).returning();
      // The payment's own copy of the call's time: without it a moved call would count as "nobody came".
      if (payment) await tx.update(schema.payments).set({ coversFrom: to, coversUntil: endsAt, updatedAt: now }).where(eq(schema.payments.id, payment.id));
      // Both people's lines in the table that stops two calls at one time. If either is taken there after all, the database refuses.
      const busyUntil = new Date(endsAt.getTime() + booking.breakMinutes * MINUTE);
      await tx.update(schema.busyEntries).set({ startsAt: to, endsAt: busyUntil }).where(and(eq(schema.busyEntries.bookingId, booking.id), eq(schema.busyEntries.userId, call.hostId)));
      await tx.update(schema.busyEntries).set({ startsAt: to, endsAt: takenUntil(endsAt) }).where(and(eq(schema.busyEntries.bookingId, booking.id), eq(schema.busyEntries.userId, call.customerId)));
      // Requests that the call's new time makes impossible end, as when a call is booked.
      await endRequestsInTheWay(tx, { hostId: call.hostId, exceptBookingId: booking.id, from: to, until: busyUntil, now });
      await endRequestsInTheWay(tx, { hostId: call.customerId, exceptBookingId: booking.id, from: to, until: takenUntil(endsAt), now, reason: PASSED_OVER.ownCall });
      // This proposal is answered, with the record of the move; any other one for the same call was about a time the call no longer has.
      await tx.update(schema.timeProposals).set({ endedAt: now, endedHow: "chosen", movedFrom: from, movedTo: to }).where(eq(schema.timeProposals.id, proposal.id));
      await tx.update(schema.timeProposals).set({ endedAt: now, endedHow: "replaced" }).where(and(eq(schema.timeProposals.callId, call.id), ne(schema.timeProposals.id, proposal.id), isNull(schema.timeProposals.endedAt)));

      await tellMoved(tx, { proposal, booking: moved, call, from, to, holdLetGo, amount: holdLetGo && payment ? formatMoney(payment.bookedCents) : null, now });
      return { callId: call.id, from, to, holdLetGo };
    })
    .catch((error) => {
      // Somebody took that time in the same moment: the database's own rule refused the line.
      if (isOverlap(error)) throw new CalendarError(REFUSED.startGone);
      throw error;
    });

  // The step is saved: the call has moved, and letting the old hold go is written down. Stripe is asked now; if that
  // does not go through, the helper finishes it (src/lib/payments/jobs.ts).
  if (after.letGo) {
    await completeMoneyOperation(after.letGo.started, after.letGo.plan).catch((error) => {
      console.error(`[move] the hold of moved call ${callId} could not be let go yet; the helper will finish it`, error);
    });
  }
  return moved;
}

/** Both people are told once that the call moved, with the old and the new time (rule 12). */
async function tellMoved(tx: Tx, input: { proposal: TimeProposal; booking: Booking; call: Call; from: Date; to: Date; holdLetGo: boolean; amount: string | null; now: Date }): Promise<void> {
  const { proposal, call } = input;
  // (Each person's language is read beside their time zone: the message is written in it, and so is the calendar entry.)
  const people = await tx.select({ id: schema.user.id, name: schema.user.name, email: schema.user.email, timeZone: schema.user.timeZone, language: schema.user.language }).from(schema.user).where(eq(schema.user.id, call.hostId));
  people.push(...(await tx.select({ id: schema.user.id, name: schema.user.name, email: schema.user.email, timeZone: schema.user.timeZone, language: schema.user.language }).from(schema.user).where(eq(schema.user.id, call.customerId))));
  const [host] = await tx.select({ displayName: schema.hostProfiles.displayName }).from(schema.hostProfiles).where(eq(schema.hostProfiles.userId, call.hostId));
  const customer = people.find((one) => one.id === call.customerId);
  // One look-up for both: the two may read different languages, and each is told in their own (plans/171, part 5, piece 5c).
  const languages = receiverLanguages(tx);
  for (const to of people) {
    const role = to.id === call.hostId ? "host" : "customer";
    // The other person of the call, as this one knows them. Where the name cannot be read the message says "your
    // customer" or "your host", in the language of the sentence it stands in.
    const otherIs = role === "host" ? "customer" : "host";
    const otherName = role === "host" ? customer?.name : host?.displayName;
    const language = await languages.of(to);
    // Only the customer reads about the card, and only when the old hold is let go.
    const written = timesEmailFor(to, language).moved({ other: otherName ?? namelessOther(otherIs, language), movedTo: input.to, movedFrom: input.from, heldAmount: to.id === call.customerId && input.holdLetGo ? input.amount : null });
    const key = `proposal:${proposal.id}:moved:${role}`;
    const told = await tell(tx, {
      to,
      key,
      subject: written.subject,
      text: written.text,
      path: `/calls/${call.id}`,
      emailExpiresAt: input.to,
      // The email carries an invitation for the new time, under the call's own number and with a count one higher,
      // so the person's calendar moves the entry it has (plans/145, part 1). The entry names the other person as it
      // always did (the calendar's own words for a missing name).
      calendarFile: await calendarFileFor(tx, { booking: input.booking, to, role, otherName: otherName ?? otherPersonNamed(null, otherIs), kind: "invitation" }),
      language,
    });
    if (told) await queueConnectWrote(tx, { to: to.id, key, cause: "call_moved", aboutId: proposal.id, expiresAt: input.to });
  }
}

/**
 * Proposals for a booked call that nobody chose from in time: each is closed, and the one who sent it is told once
 * that the call stays as it was (rule 12). Run by the helper. (A proposal that answered a request needs none of
 * this: the request had ended already, and nothing is left hanging.)
 */
export async function closeUnansweredMoves(now: Date): Promise<void> {
  const late = await db.select({ id: schema.timeProposals.id }).from(schema.timeProposals).where(and(isNotNull(schema.timeProposals.callId), isNull(schema.timeProposals.endedAt), lte(schema.timeProposals.expiresAt, now))).limit(50);
  for (const { id } of late) {
    try {
      await db.transaction(async (tx) => {
        const [ended] = await tx.update(schema.timeProposals).set({ endedAt: now, endedHow: "ran_out" }).where(and(eq(schema.timeProposals.id, id), isNull(schema.timeProposals.endedAt))).returning();
        if (!ended?.callId) return;
        const [call] = await tx.select().from(schema.calls).where(eq(schema.calls.id, ended.callId));
        // Nothing is said about a call that no longer stands, or between two people who may no longer act with each other.
        if (!call || call.cancelledAt || call.safetyEndedAt || call.startsAt <= now || !(await mayStillAct(ended.hostId, ended.customerId, tx))) return;
        const senderId = ended.proposedBy === "host" ? ended.hostId : ended.customerId;
        const [to] = await tx.select({ id: schema.user.id, email: schema.user.email, timeZone: schema.user.timeZone, language: schema.user.language }).from(schema.user).where(eq(schema.user.id, senderId));
        const [customer] = await tx.select({ name: schema.user.name }).from(schema.user).where(eq(schema.user.id, ended.customerId));
        const [host] = await tx.select({ displayName: schema.hostProfiles.displayName }).from(schema.hostProfiles).where(eq(schema.hostProfiles.userId, ended.hostId));
        if (!to || !customer || !host) return;
        const other = senderId === ended.hostId ? customer.name : host.displayName;
        const key = `proposal:${ended.id}:ran_out`;
        // Written in the language of the one who proposed (plans/171, part 5, piece 5c). The helper has no reader of
        // its own, and the receiver's row is read inside this step, so the look-up is made with the step.
        const language = await receiverLanguages(tx).of(to);
        const written = timesEmailFor(to, language).ranOut({ other, callStartsAt: call.startsAt });
        const told = await tell(tx, { to, key, subject: written.subject, text: written.text, path: `/calls/${call.id}`, emailExpiresAt: call.startsAt, language });
        if (told) await queueConnectWrote(tx, { to: senderId, key, cause: "proposal_ran_out", aboutId: ended.id, expiresAt: call.startsAt });
      });
    } catch (error) {
      console.error(`[move] could not close unanswered proposal ${id}; will retry`, error);
    }
  }
}
