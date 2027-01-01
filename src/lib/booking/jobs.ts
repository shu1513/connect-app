/**
 * The work the always-on helper does for bookings, every few seconds:
 *   - drop paid requests whose card was never entered,
 *   - end requests the host did not answer in time,
 *   - tell hosts about new requests (at most one email an hour each, but at once about a request that must be answered
 *     within the hour; and not while a call of theirs is near or under way),
 *   - place the hold on the saved card when its time comes (one try),
 *   - tell the customer when that try did not work, and remind them once before the cut-off,
 *   - cancel, for free, bookings whose money is not held by the cut-off,
 *   - remove saved cards from Stripe once they are no longer needed.
 *
 * Each job is safe to run again and again, and on two helpers at once.
 */
import { deleteLeftCards, detachCard } from "./saved-cards";
import { queueNotice } from "@/lib/notifications/phone-notices";
import { and, eq, gt, inArray, isNotNull, isNull, like, lte, ne, notExists, notInArray, or, sql } from "drizzle-orm";
import { db, schema } from "@/db";
import type { Booking, Call, Payment } from "@/db/schema";
import { queueEmail } from "@/lib/email";
import { HOME } from "@/lib/home/rules";
import { bookingMayRemoveCard } from "@/lib/membership/cards";
import { cancelCall } from "@/lib/payments/cancel";
import { ownPaymentOn } from "@/lib/payments/own";
import { placeHoldWithSavedCard, syncHold } from "@/lib/payments/hold";
import { CallMovedError, MayNotActError, OutcomeUnknownError } from "@/lib/payments/operations";
import { closeUnansweredMoves } from "./move-call";
import { payOpensAt } from "@/lib/payments/rules";
import { stripe, stripeConfigured } from "@/lib/payments/stripe";
import { receiverLanguages } from "@/lib/receiver-language";
import { acceptNeedsOf } from "@/lib/profiles/accept-needs";
import { IDENTITY_TRIES } from "@/lib/safety/identity-rules";
import { canBePaidNow } from "@/lib/payments/hosts";
import { mayStillAct } from "@/lib/safety/may-act";
import { endUnanswered, endUnfinishedCardSteps, lockCalendars, endInstantRequestsOfAbsentHosts } from "./bookings";
import { bookingEmailFor } from "./email-said";
import { queueBookingEmails } from "./emails";
import { endLeftCalls, payAfterChecks } from "./pay-after";
import { CARD_KEPT_FOR_THE_CALL, CARD_REMINDER, CARD_REMOVED_AFTER_END_MS, cardReminderDue, movedKeyPart } from "./rules";

const HOUR = 3_600_000;

function log(message: string, error?: unknown) {
  if (error) console.error(`[bookings] ${message}`, error);
  else console.log(`[bookings] ${message}`);
}

/**
 * One email per host, at most once an hour, covering every request they have not been told about.
 *
 * A request whose answer is due within the hour does not wait for that hour to pass
 * (plans/101-booking-on-short-notice.md, rule 5): a request for a call in 30 minutes would often have run out before
 * she heard of it. The email then covers everything she has not been told about, as always.
 *
 * Not while a call of hers, as host or as customer, starts within 15 minutes or is under way
 * (plans/69-home-page-in-order.md, decision 2; `urgent` in src/lib/home/rules.ts, said here to the database): she is
 * passed over this time. Nothing is stored for that: her requests stay "not yet told", and the next run after the
 * call tells her if any still waits. The alert for her phones is written in the same step, so it waits too.
 * `onlyHostId` is for the check scripts.
 */
export async function tellHostsAboutNewRequests(now: Date, onlyHostId?: string): Promise<void> {
  const hosts = await db
    .selectDistinct({ hostId: schema.bookings.hostId })
    .from(schema.bookings)
    .where(and(eq(schema.bookings.stage, "waiting"), isNull(schema.bookings.hostNotifiedAt), onlyHostId ? eq(schema.bookings.hostId, onlyHostId) : undefined));
  for (const { hostId } of hosts) {
    await db.transaction(async (tx) => {
      // Under the host's calendar lock, so two helpers cannot both decide to send, and so this
      // never crosses paths with the host accepting.
      await lockCalendars(tx, [hostId]);
      const [urgentCall] = await tx
        .select({ id: schema.calls.id })
        .from(schema.calls)
        .where(
          and(
            or(eq(schema.calls.hostId, hostId), eq(schema.calls.customerId, hostId)),
            isNull(schema.calls.cancelledAt),
            isNull(schema.calls.safetyEndedAt),
            gt(schema.calls.endsAt, now),
            lte(schema.calls.startsAt, new Date(now.getTime() + HOME.urgentMinutes * 60_000)),
          ),
        )
        .limit(1);
      if (urgentCall) return;
      const [dueSoon] = await tx
        .select({ id: schema.bookings.id })
        .from(schema.bookings)
        .where(and(eq(schema.bookings.hostId, hostId), eq(schema.bookings.stage, "waiting"), isNull(schema.bookings.hostNotifiedAt), lte(schema.bookings.respondBy, new Date(now.getTime() + HOUR))))
        .limit(1);
      const [recent] = dueSoon
        ? []
        : await tx
            .select({ id: schema.emailOutbox.id })
            .from(schema.emailOutbox)
            .where(and(like(schema.emailOutbox.dedupeKey, `requests:${hostId}:%`), gt(schema.emailOutbox.createdAt, new Date(now.getTime() - HOUR))))
            .limit(1);
      if (recent) return;
      const fresh = await tx
        .update(schema.bookings)
        .set({ hostNotifiedAt: now })
        .where(and(eq(schema.bookings.hostId, hostId), eq(schema.bookings.stage, "waiting"), isNull(schema.bookings.hostNotifiedAt)))
        .returning({ respondBy: schema.bookings.respondBy });
      if (fresh.length === 0) return;
      const [host] = await tx.select().from(schema.user).where(eq(schema.user.id, hostId));
      const deadlines = fresh.map((b) => b.respondBy).filter((d): d is Date => d !== null).sort((a, b) => a.getTime() - b.getTime());
      const soonest = deadlines[0];
      const base = (process.env.BETTER_AUTH_URL || "http://localhost:3000").replace(/\/$/, "");
      // A host who cannot accept yet is told here, when it matters, what is missing of the two: her ID check and her
      // payouts (plans/82-id-check-before-the-first-call.md; plans/176-two-steps-to-start.md, part 2). The one
      // button for it is on her requests, whose address stands right above. A check that is under way has its own
      // page, which says where it stands.
      const needs = await acceptNeedsOf(hostId, tx);
      const idLink = `${base}/identity?next=${encodeURIComponent("/host/requests")}`;
      // Written in HER language: the helper has no viewer (plans/171, part 5, piece 5b). Asked through this step,
      // which read her row with its language; the sentences are the areas "booking-email" and "booking-email-terms".
      const H = bookingEmailFor(host, await receiverLanguages(tx).of(host));
      const idLines =
        needs.idStand === "age_refused"
          ? ["", H.term("idAgeRefused")]
          : needs.idStand === "no_tries"
          ? ["", H.term("idNoTries", () => ({ tries: IDENTITY_TRIES }))]
          : needs.button !== null
            ? ["", H.term(needs.button === "both" ? "setupBoth" : needs.button === "identity" ? "idNeeded" : "setupPayouts")]
            : needs.idStand === "pending"
              ? ["", H.term("idPending"), idLink]
              : [];
      const told = await queueEmail(tx, {
        to: host.email,
        // (One request or several: the number chooses the form, in each language its own way.)
        subject: H.say("requestsSubject", () => ({ count: fresh.length })),
        text: [
          H.frame.hi(host.name),
          "",
          H.say("requestsAsked", () => ({ count: fresh.length })),
          soonest ? H.term("requestsFirstBy", (inside) => ({ when: inside.when(soonest) })) : "",
          H.say("requestsChoose"),
          "",
          `${base}/host/requests`,
          ...idLines,
        ].join("\n"),
        key: `requests:${hostId}:${now.getTime()}`,
        // Out of date once the LAST request it covers has run out, like the alert below: a late email never says
        // "please answer" when nothing waits any more. (Not at the first deadline: the later ones of the batch are
        // marked as told with it, and would then never be told.)
        expiresAt: deadlines.at(-1),
      });
      // The same moment on her phones: one alert for the batch, as often as the email and no more often
      // (plans/45-phone-apps/12-notifications.md). `variant` is the batch's own stamp, for the look before sending.
      // Worth sending until the LAST of them runs out: the email names the first deadline, the alert is for all of them.
      if (told) await queueNotice(tx, { to: hostId, kind: "requests_waiting", key: `requests:${hostId}:${now.getTime()}`, aboutId: hostId, variant: now.toISOString(), expiresAt: deadlines.at(-1) ?? null });
    });
  }
}

/**
 * Accepted, paid bookings whose money is not held yet, joined with their call and its own payment.
 *
 * "Its own payment" is said in the join, not in the where(): the jobs below replace the where()
 * with their own, and a filter there would silently vanish. Without it, the unpaid payment of a
 * request for more time would look like an unpaid call, and a call under way could be cancelled.
 */
function unpaidBookings() {
  return db
    .select({ booking: schema.bookings, call: schema.calls, payment: schema.payments })
    .from(schema.bookings)
    // Never a call that is paid for after the call (plans/85-call-now-pay-after.md): its money is not held beforehand,
    // so it is neither "unpaid" before its start nor cancelled for it. Said in the join, like "its own payment".
    // (Every call now that costs something is such a call, so each job below asks for a booked call only.)
    .innerJoin(schema.calls, and(eq(schema.calls.id, schema.bookings.callId), eq(schema.calls.payAfter, false)))
    .innerJoin(schema.payments, ownPaymentOn(schema.calls.id))
    .where(
      and(
        eq(schema.bookings.stage, "accepted"),
        eq(schema.bookings.source, "customer"),
        eq(schema.payments.status, "awaiting_payment"),
        isNull(schema.calls.cancelledAt),
      ),
    )
    .$dynamic();
}

async function actionInFlight(paymentId: string): Promise<boolean> {
  const [op] = await db
    .select({ id: schema.moneyOperations.id })
    .from(schema.moneyOperations)
    .where(and(eq(schema.moneyOperations.paymentId, paymentId), eq(schema.moneyOperations.status, "started")))
    .limit(1);
  return Boolean(op);
}

/**
 * Records that the saved card did not work, and tells the customer how to fix it. Once per booking.
 *
 * The time to fix it can be minutes long (plans/101-booking-on-short-notice.md, rule 3), so the answer about the
 * card can come when that time is over, or the call no longer stands: then nothing is sent. "Please confirm your
 * card" would be wrong beside "your call was cancelled".
 */
async function noteHoldFailed(bookingId: string, moves: number, now: Date): Promise<void> {
  await db.transaction(async (tx) => {
    const [booking] = await tx
      .update(schema.bookings)
      .set({ holdFailedAt: now })
      // (`moves`: only for the time the try was made for. A call that moved since has its own try ahead: plans/131, part 2.)
      .where(and(eq(schema.bookings.id, bookingId), isNull(schema.bookings.holdFailedAt), eq(schema.bookings.moves, moves)))
      .returning();
    if (booking && booking.stage === "accepted" && booking.payBy && booking.payBy > now) await queueBookingEmails(tx, booking, "card_problem");
  });
}

/** Two days before the call (or at once, if it is sooner), try the saved card. One try per booking, ever. */
async function placeHolds(now: Date): Promise<void> {
  const due = await unpaidBookings().where(
    and(
      eq(schema.bookings.stage, "accepted"),
      eq(schema.bookings.source, "customer"),
      eq(schema.payments.status, "awaiting_payment"),
      isNull(schema.calls.cancelledAt),
      isNull(schema.bookings.holdTriedAt),
      isNotNull(schema.bookings.stripePaymentMethodId),
      gt(schema.calls.startsAt, now),
      gt(schema.bookings.payBy, now),
    ),
  );
  const payoutsReady = new Map<string, boolean>();
  for (const { booking, call, payment } of due) {
    if (payOpensAt(call.startsAt) > now) continue;
    // Do not hold a customer's money for a host who can no longer be paid. The try is not used up:
    // if the host sorts it out before the cut-off the hold is placed then; if not, the booking is
    // cancelled for free at the cut-off.
    // (Asked about the account this payment was made for, once for each in a round: after a move to another country
    // a host has payments for more than one, plan 83, part 3.)
    const place = `${call.hostId}:${payment.sellerCountry ?? ""}:${payment.sellerAccountId ?? ""}`;
    if (!payoutsReady.has(place)) payoutsReady.set(place, await canBePaidNow(call.hostId, payment).catch(() => false));
    if (!payoutsReady.get(place)) {
      log(`no hold for booking ${booking.id}: the host's payout account is not ready`);
      continue;
    }
    await tryHoldOnce({ booking, call, payment }, now);
  }
}

/**
 * The one try with the saved card, for one booking. Claimed before it is made,
 * so two helpers cannot both make it. Returns what happened.
 */
export async function tryHoldOnce(found: { booking: Booking; call: Call; payment: Payment }, now: Date): Promise<"held" | "not_held" | "unknown" | "already_tried"> {
  const { booking, call, payment } = found;
  // While the call's two people may no longer act (an account paused or closed, or a block between them), the hold
  // would be refused before any card is tried (src/lib/payments/hold.ts). That is not a card that failed: the one
  // try is not used up, and nothing is written down about it. Such a call is being cancelled; if it stands after
  // all (the pause was lifted first), the try is made at the helper's next pass. (Looked at here first, so that
  // nothing is written at every pass while it lasts. A pause that lands after this look is caught below.)
  if (!(await mayStillAct(call.hostId, call.customerId))) {
    log(`no hold for booking ${booking.id}: its two people may not act just now`);
    return "unknown";
  }
  // The claim looks once more at the booking as it stands: still a booked call, and its time to pay by not over
  // (it can be minutes away: plans/101-booking-on-short-notice.md, rule 3). No card is tried for a call that is
  // being cancelled as unpaid at this moment.
  const claimed = await db
    .update(schema.bookings)
    .set({ holdTriedAt: now })
    // (And still at the time it was read at: a call that moved meanwhile is looked at afresh at the next pass, never
    // held now by its old time. Once claimed it cannot move until this try has its answer: plans/131, part 2.)
    .where(and(eq(schema.bookings.id, booking.id), isNull(schema.bookings.holdTriedAt), eq(schema.bookings.stage, "accepted"), gt(schema.bookings.payBy, now), eq(schema.bookings.moves, booking.moves)))
    .returning({ id: schema.bookings.id });
  if (claimed.length === 0) return "already_tried";
  try {
    const [customer] = await db.select().from(schema.user).where(eq(schema.user.id, booking.customerId));
    const result = await placeHoldWithSavedCard({ payment, call, customer, paymentMethodId: booking.stripePaymentMethodId!, now });
    if (result === "held") {
      log(`hold placed for booking ${booking.id}`);
      return "held";
    }
    await noteHoldFailed(booking.id, booking.moves, now);
    log(`the saved card did not work for booking ${booking.id}; the customer was told`);
    return "not_held";
  } catch (error) {
    // Refused because the two may not act: a pause or a block landed between the look above and the hold's own look.
    // No card was tried and Stripe was not asked, so this try's claim is taken back, and the next pass tries again
    // (or finds the call cancelled). Only for this refusal: a real "no", and an answer that is not known, keep it.
    if (error instanceof MayNotActError) {
      await db.update(schema.bookings).set({ holdTriedAt: null }).where(and(eq(schema.bookings.id, booking.id), isNull(schema.bookings.holdFailedAt)));
      log(`no hold for booking ${booking.id}: its two people may not act just now; the try is not used up`);
      return "unknown";
    }
    // The call was moved to another time while this try was on its way (plans/131, part 2): what this pass had read
    // of it was its old time. No card was tried; the claim is taken back, and the try comes when the new time is near.
    if (error instanceof CallMovedError) {
      await db.update(schema.bookings).set({ holdTriedAt: null }).where(and(eq(schema.bookings.id, booking.id), isNull(schema.bookings.holdFailedAt)));
      log(`no hold for booking ${booking.id}: its call moved to another time; the try is not used up`);
      return "unknown";
    }
    // Not known yet whether it worked. The payments helper finds out; noteUnsettledTries() follows up.
    if (error instanceof OutcomeUnknownError) log(`hold for booking ${booking.id} is being checked with Stripe`);
    else log(`could not try the saved card for booking ${booking.id}`, error);
    return "unknown";
  }
}

/** A try whose outcome was unknown at first, and has since turned out not to have worked. */
async function noteUnsettledTries(now: Date): Promise<void> {
  const tried = await unpaidBookings().where(
    and(
      eq(schema.bookings.stage, "accepted"),
      eq(schema.bookings.source, "customer"),
      eq(schema.payments.status, "awaiting_payment"),
      isNull(schema.calls.cancelledAt),
      isNull(schema.bookings.holdFailedAt),
      lte(schema.bookings.holdTriedAt, new Date(now.getTime() - 2 * 60_000)),
    ),
  );
  for (const { booking, call, payment } of tried) {
    if (await actionInFlight(payment.id)) continue;
    // Nobody is told "your card needs your attention" while the call's two people may not act: such a call is being
    // cancelled. (A try that was itself refused for that reason is not among these: its claim was taken back.)
    if (!(await mayStillAct(call.hostId, call.customerId))) continue;
    const synced = await syncHold(payment.id, now).catch(() => null);
    if (synced && synced.status === "awaiting_payment") await noteHoldFailed(booking.id, booking.moves, now);
  }
}

/**
 * One reminder for a booked call whose card is still not fixed: 12 hours before the cut-off, or 6
 * hours after the first email if that is later (see cardReminderDue).
 */
async function remindAboutCards(now: Date): Promise<void> {
  // (The key as `queueBookingEmails` writes it: with the part a moved call's keys carry, `movedKeyPart`.)
  const reminderKey = sql<string>`'card_reminder:' || ${schema.bookings.id} || ':customer' || case when ${schema.bookings.moves} > 0 then ':m' || ${schema.bookings.moves} else '' end`;
  const waiting = await unpaidBookings().where(
    and(
      eq(schema.bookings.stage, "accepted"),
      eq(schema.bookings.source, "customer"),
      eq(schema.payments.status, "awaiting_payment"),
      isNull(schema.calls.cancelledAt),
      isNull(schema.calls.safetyEndedAt),
      gt(schema.bookings.payBy, now),
      lte(schema.bookings.payBy, new Date(now.getTime() + CARD_REMINDER.beforeCutoffMs)),
      lte(schema.bookings.holdFailedAt, new Date(now.getTime() - CARD_REMINDER.afterFirstEmailMs)),
      // Not written yet. (The email's own key also keeps it to one, if two helpers get here together.)
      notExists(db.select({ id: schema.emailOutbox.id }).from(schema.emailOutbox).where(eq(schema.emailOutbox.dedupeKey, reminderKey))),
    ),
  );
  for (const { booking, payment } of waiting) {
    if (!booking.payBy || !booking.holdFailedAt || !cardReminderDue({ now, payBy: booking.payBy, holdFailedAt: booking.holdFailedAt })) continue;
    try {
      if (await actionInFlight(payment.id)) continue;
      // Ask Stripe first, so nobody is reminded about a hold that is in place by now.
      const synced = payment.stripePaymentIntentId ? await syncHold(payment.id, now) : payment;
      if (synced.status !== "awaiting_payment") continue;
      const written = await db.transaction(async (tx) => {
        // Under the booking's lock, and only if it still stands: never a reminder beside a cancellation.
        const [current] = await tx.select().from(schema.bookings).where(eq(schema.bookings.id, booking.id)).for("update");
        // Nor for a call that moved since it was read: its card is tried again for the new time first.
        if (!current || current.stage !== "accepted" || current.moves !== booking.moves) return false;
        // The customer may have paid in the moment since Stripe was asked.
        const [paying] = await tx.select({ status: schema.payments.status }).from(schema.payments).where(eq(schema.payments.id, payment.id));
        if (paying?.status !== "awaiting_payment") return false;
        // Another helper may have written it while this one was asking Stripe.
        const [there] = await tx.select({ id: schema.emailOutbox.id }).from(schema.emailOutbox).where(eq(schema.emailOutbox.dedupeKey, `card_reminder:${booking.id}:customer${movedKeyPart(current.moves)}`)).limit(1);
        if (there) return false;
        await queueBookingEmails(tx, current, "card_reminder");
        return true;
      });
      if (written) log(`the customer of booking ${booking.id} was reminded that the card still needs fixing`);
    } catch (error) {
      log(`could not remind the customer of booking ${booking.id}; will retry`, error);
    }
  }
}

/**
 * Money not held by the cut-off: the booking is cancelled for free and both people are told.
 *
 * The always-on helper also does this before its payment work (worker/closer.ts): the cut-off can be the call's own
 * start (plans/101-booking-on-short-notice.md, rule 3), so a helper that stood still past a short call's end would
 * otherwise have the payment work close the unpaid payment first, and this job would no longer find the call. It
 * would stay "accepted", and nobody would be told.
 */
export async function cancelUnpaidAtCutoff(now: Date): Promise<void> {
  const late = await unpaidBookings().where(
    and(
      eq(schema.bookings.stage, "accepted"),
      eq(schema.bookings.source, "customer"),
      eq(schema.payments.status, "awaiting_payment"),
      isNull(schema.calls.cancelledAt),
      // (A call that was ended with "End call now" cannot be cancelled; its unpaid payment is closed when the call is over.)
      isNull(schema.calls.safetyEndedAt),
      lte(schema.bookings.payBy, now),
    ),
  );
  for (const { booking, call, payment } of late) {
    try {
      if (await actionInFlight(payment.id)) continue; // a try is still being checked: wait for the answer
      // Ask Stripe one last time, so a hold that did go through is never thrown away.
      // (A card still being confirmed at the bank is not "unpaid": that throws here, and this booking is looked at again on the next round.)
      const synced = payment.stripePaymentIntentId ? await syncHold(payment.id, now, { closing: true }) : payment;
      if (synced.status !== "awaiting_payment") continue;
      await cancelCall({ call, payment: synced, by: "admin", now, reason: "unpaid" });
      log(`booking ${booking.id} was cancelled: the money was not held in time`);
    } catch (error) {
      log(`could not cancel unpaid booking ${booking.id}; will retry`, error);
    }
  }
}

/**
 * A saved card is for one booking only. Once the booking no longer needs it, it is removed from Stripe.
 *
 * A booking that became a call needs it until the money is held and, under the current wording,
 * until the call is over: the same card pays for more time the customer asks for during the call.
 * A booking made under the earlier wording loses its card as soon as the money is held, as its
 * customer was told (so more time cannot be added to that call).
 *
 * A booking can have two cards: the one saved when the call was asked for (found through its card
 * set-up at Stripe), and one the customer typed in by hand to pay for the call, which is written
 * on the booking in its place (plans/64-a-card-typed-in-again-is-kept.md). Both are removed here.
 */
export async function removeSavedCards(now: Date, /** For the check scripts: only this booking's card. */ onlyBookingId?: string): Promise<void> {
  const done = await db
    .select({ booking: schema.bookings, paymentStatus: schema.payments.status })
    .from(schema.bookings)
    .leftJoin(schema.calls, eq(schema.calls.id, schema.bookings.callId))
    .leftJoin(schema.payments, ownPaymentOn(schema.bookings.callId))
    .where(
      and(
        onlyBookingId ? eq(schema.bookings.id, onlyBookingId) : undefined,
        or(isNotNull(schema.bookings.stripeSetupIntentId), isNotNull(schema.bookings.stripePaymentMethodId)),
        or(
          inArray(schema.bookings.stage, ["declined", "passed_over", "ran_out", "taken_back", "cancelled"]),
          // A call that is paid for afterwards (plans/85-call-now-pay-after.md, decision 5): its card is kept until
          // the call is over and the bank has been asked for every stretch of it (none still waits to be asked).
          and(
            eq(schema.bookings.stage, "accepted"),
            eq(schema.bookings.payAfter, true),
            or(isNotNull(schema.calls.safetyEndedAt), isNotNull(schema.calls.closedAt), lte(schema.calls.endsAt, new Date(now.getTime() - CARD_REMOVED_AFTER_END_MS))),
            sql`not exists (select 1 from ${schema.payments} waiting where waiting.call_id = ${schema.bookings.callId} and waiting.status = 'awaiting_payment' and waiting.unpaid_at is null)`,
          ),
          and(
            eq(schema.bookings.stage, "accepted"),
            eq(schema.bookings.payAfter, false),
            ne(schema.payments.status, "awaiting_payment"),
            or(
              isNull(schema.bookings.cardConsentVersion),
              notInArray(schema.bookings.cardConsentVersion, [...CARD_KEPT_FOR_THE_CALL]),
              // The call is over: stopped, confirmed closed, or well past its end (which moves when time is added).
              isNotNull(schema.calls.safetyEndedAt),
              isNotNull(schema.calls.closedAt),
              lte(schema.calls.endsAt, new Date(now.getTime() - CARD_REMOVED_AFTER_END_MS)),
            ),
          ),
        ),
      ),
    )
    .limit(25);
  for (const { booking } of done) {
    try {
      const cards = new Set<string>();
      if (booking.stripeSetupIntentId) {
        const setup = await stripe().setupIntents.retrieve(booking.stripeSetupIntentId);
        const saved = typeof setup.payment_method === "string" ? setup.payment_method : setup.payment_method?.id;
        if (setup.status !== "succeeded" && setup.status !== "canceled") await stripe().setupIntents.cancel(setup.id);
        if (saved) cards.add(saved);
      }
      // The card written on the booking: the same one, or a card typed in by hand to pay for the call.
      if (booking.stripePaymentMethodId) cards.add(booking.stripePaymentMethodId);
      for (const card of cards) {
        // Under the card's lock: a card a membership has is never removed here, nor one that another booking still names
        // (that booking's own clean-up removes it), and a card removed here is remembered as a booking's for good.
        if (!(await db.transaction((tx) => bookingMayRemoveCard(tx, booking.id, card, now)))) continue;
        // Already removed is fine (the pass over the saved cards may have come by first).
        await detachCard(card);
      }
      // Only if the booking still names the card that was read: a card typed in by hand that was written down
      // meanwhile (a hold that landed in this very moment) stays on the booking, and is removed at the next pass.
      await db
        .update(schema.bookings)
        .set({ stripeSetupIntentId: null, stripePaymentMethodId: null })
        .where(and(eq(schema.bookings.id, booking.id), booking.stripePaymentMethodId ? eq(schema.bookings.stripePaymentMethodId, booking.stripePaymentMethodId) : isNull(schema.bookings.stripePaymentMethodId)));
    } catch (error) {
      log(`could not remove the saved card of booking ${booking.id}; will retry`, error);
    }
  }
}

/** Everything the helper does for bookings in one pass. One job failing does not stop the others. */
export async function runBookingJobs(now: Date): Promise<void> {
  const jobs: Array<[string, () => Promise<unknown>]> = [
    ["unfinished card steps", () => endUnfinishedCardSteps(now)],
    ["unanswered requests", () => endUnanswered(now)],
    ["instant requests for hosts who have gone", () => endInstantRequestsOfAbsentHosts(now)],
    ["telling hosts", () => tellHostsAboutNewRequests(now)],
    ["calls that are paid for afterwards and that someone has left", () => endLeftCalls(now)],
    ["proposals to move a call that nobody answered", () => closeUnansweredMoves(now)],
  ];
  if (stripeConfigured()) {
    // First of all: it has about two minutes, shortly before a stretch of such a call is over (plans/85-call-now-pay-after.md, decision 6).
    jobs.unshift(["asking the bank during calls that are paid for afterwards", () => payAfterChecks(now)]);
    jobs.push(
      ["placing holds", () => placeHolds(now)],
      ["checking tries", () => noteUnsettledTries(now)],
      ["reminding about cards", () => remindAboutCards(now)],
      ["unpaid at the cut-off", () => cancelUnpaidAtCutoff(now)],
      ["removing saved cards", () => removeSavedCards(now)],
      ["deleting cards that left an account", () => deleteLeftCards(now)],
    );
  }
  for (const [name, job] of jobs) {
    try {
      await job();
    } catch (error) {
      log(`job "${name}" failed; will retry`, error);
    }
  }
}
