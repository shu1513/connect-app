/**
 * The hold: the customer confirms a paid call by having the full booked price
 * held on their card. Nothing is charged at this point.
 */
import { and, desc, eq, like } from "drizzle-orm";
import { db, schema } from "@/db";
import type { Call, Payment } from "@/db/schema";
import { cardKeptForTheCall } from "@/lib/booking/rules";
import { keepTypedCardForCall } from "@/lib/membership/cards";
import { mayStillAct } from "@/lib/safety/may-act";
import { applyCaptured, applyReleased, type CaptureParams } from "./actions";
import type Stripe from "stripe";
import { CallMovedError, lockPayment, MayNotActError, MoneyError, OutcomeUnknownError, runMoneyOperation, type Tx } from "./operations";
import { CALL_REFUSALS } from "./refusal-words";
import { hostWayHold } from "./host-side";
import { cardPayment } from "./own";
import { canBePaidIn, paymentTermsFor, type MadeFor, type PaymentTerms } from "./pay-way";
import { earlierAccountsOf, paymentTermsAt, placeOf } from "./place";
import { asPriceCurrency, bookedTotalCents, type PriceCurrency } from "./pricing";
import { APPROVE_NOTE, cardShown, holdExpiry, onlyApprovalMissing, payWindow } from "./rules";
import { stripe } from "./stripe";
import { signupNameById } from "@/lib/account/display-name";

/**
 * The way a new card payment of this call is made and its fee terms: those of the country on the
 * host's profile (plans/78, piece 2a) and, for a payment in the host's name, the account linked to
 * her at this moment (place.ts). A host without a profile (a call written by a check script)
 * has the terms every payment has always had.
 *
 * And the money of the payment: the one the call was agreed in (plans/182-a-hosts-own-currency.md, part 6), never
 * the one her price is in today. The fee terms are those of her country for that money (rule 6): Australian
 * dollars for a host in Australia have Stripe's price without the exchange.
 *
 * One exception (plans/182, part 11): the host has moved since the call's money was agreed, to a country that
 * cannot be paid in it. Tom's request was sent in Australian dollars while he lived in Sydney; he says yes to it
 * from London, where only US dollars can be paid. The payment is then written for the place the money was agreed
 * for (`oldPlaceFor`), exactly as it would have been written before he moved. Only here, for a call that was
 * promised before the move: `paymentTermsOfHost` itself never looks back, so nothing new is quietly written for
 * an account she has left.
 */
export async function paymentTermsOfCall(tx: Tx, callId: string): Promise<PaymentTerms & MadeFor & { currency: PriceCurrency }> {
  const [call] = await tx.select({ hostId: schema.calls.hostId, currency: schema.calls.currency }).from(schema.calls).where(eq(schema.calls.id, callId));
  // (A call that is not there says nothing about its money: no payment is written for it.)
  if (!call) throw new Error(`There is no call ${callId} to write a payment for.`);
  const currency = asPriceCurrency(call.currency);
  // (Her place is read once, and both the question and the terms come from that one look: a move that is saved
  // between two looks would give the terms of a country that cannot be paid in this money.)
  const place = await placeOf(tx, call.hostId);
  if (canBePaidIn(place.country, currency)) return { ...paymentTermsAt(place, currency), currency };
  const old = oldPlaceFor(await earlierAccountsOf(call.hostId, tx), currency);
  // No account of hers can take this money (she never had one where it was agreed): nothing is written, and whoever
  // asked is told so in a sentence. Never the terms of another place, and never another money.
  if (!old) throw new NoPlaceForMoneyError(CALL_REFUSALS.noLongerPaid);
  // The country, the account and the fee terms of ONE place, read from one line of her moves: the terms are that
  // country's for this money, and the account is the one she had there.
  return { ...paymentTermsFor(old.country, currency), sellerAccountId: old.accountId, currency };
}

/**
 * A call's money can be paid in no place of the host's (plans/182, part 11): her country of today cannot be paid in
 * it, and she kept no account where it was agreed. A refusal of its own, so that her yes to such a request ends the
 * request (booking/bookings.ts, `accept`) where every other caller only says "no".
 */
export class NoPlaceForMoneyError extends MoneyError {}

/**
 * The place a payment in this money is written for when the host's country of today cannot be paid in it
 * (plans/182, part 11): the newest of the accounts she kept when she moved (`earlierAccountsOf`, the newest first)
 * whose country can be paid in that money. Null when she has none.
 */
export function oldPlaceFor<Place extends { country: string; accountId: string }>(earlier: Place[], currency: PriceCurrency): Place | null {
  return earlier.find((one) => canBePaidIn(one.country, currency)) ?? null;
}

/** Creates the payment record for a paid call (the call's own payment, for the whole booked time), fixing its terms and its way at this moment. */
export async function createPaymentForCall(
  tx: Tx,
  call: Pick<Call, "id" | "startsAt" | "endsAt" | "pricePer15Cents"> & {
    payAfter?: boolean;
    /**
     * Only for a call paid partly with member time (plans/169-member-time-and-card-for-one-call.md): where the card's
     * minutes end. The card pays for the first minutes of such a call and the member's time for the rest, so the
     * call's own payment covers, and is booked for, the card's minutes alone.
     */
    cardUntil?: Date;
  },
): Promise<void> {
  const coversUntil = call.cardUntil ?? call.endsAt;
  const bookedSeconds = Math.floor((coversUntil.getTime() - call.startsAt.getTime()) / 1000);
  await tx.insert(schema.payments).values({
    callId: call.id,
    // For a call that is paid for afterwards (plans/85) this is the payment of its first stretch, and nothing is held for it before the call.
    payAfter: call.payAfter ?? false,
    coversFrom: call.startsAt,
    coversUntil,
    pricePer15Cents: call.pricePer15Cents,
    bookedCents: bookedTotalCents(call.pricePer15Cents, bookedSeconds),
    // Its terms, its way, and its money: the call's own (plans/182, part 6).
    ...(await paymentTermsOfCall(tx, call.id)),
  });
}

export async function stripeCustomerFor(user: { id: string; name: string; email: string }): Promise<string> {
  const [existing] = await db.select().from(schema.stripeCustomers).where(eq(schema.stripeCustomers.userId, user.id));
  if (existing) return existing.stripeCustomerId;
  // Stripe is told the name they signed up with, not their display name (plans/204-one-display-name.md): a record
  // outside the app.
  const customer = await stripe().customers.create(
    { name: await signupNameById(user.id, user.name), email: user.email, metadata: { userId: user.id } },
    { idempotencyKey: `customer:${user.id}` },
  );
  await db.insert(schema.stripeCustomers).values({ userId: user.id, stripeCustomerId: customer.id }).onConflictDoNothing();
  const [saved] = await db.select().from(schema.stripeCustomers).where(eq(schema.stripeCustomers.userId, user.id));
  return saved.stripeCustomerId;
}

type Payer = { id: string; name: string; email: string };

/**
 * Whether a hold placed at this moment comes too late to count.
 *
 * Each payment has its own limit. For a call's own payment it is the booking's
 * pay-by time (calls that came from a customer's booking only). For the payment
 * of a request for more time it is the request itself: it must still be open.
 */
async function tooLateToHold(reader: Pick<typeof db, "select">, payment: Pick<Payment, "callId" | "extensionId">, at: Date): Promise<boolean> {
  // A payment without a call is never a card payment, so no hold on it can ever count.
  if (!payment.callId) return true;
  if (payment.extensionId) {
    const [extension] = await reader.select({ status: schema.callExtensions.status }).from(schema.callExtensions).where(eq(schema.callExtensions.id, payment.extensionId));
    return extension?.status !== "open";
  }
  const [booking] = await reader
    .select({ payBy: schema.bookings.payBy })
    .from(schema.bookings)
    .where(and(eq(schema.bookings.callId, payment.callId), eq(schema.bookings.source, "customer")));
  return Boolean(booking?.payBy && at >= booking.payBy);
}

/**
 * A request for more time is paid for with about a minute of the call left, so
 * Stripe gets 10 seconds to answer instead of the usual 80, and is not asked twice.
 */
const IN_CALL_REQUEST = { timeout: 10_000, maxNetworkRetries: 0 } as const;
/** The same for a question asked while a call and its payment are locked: others wait on those locks meanwhile. */
const LOCKED_REQUEST = { timeout: 8_000, maxNetworkRetries: 0 } as const;

/**
 * The one hold a payment has at Stripe: finds it, or creates it. Both the
 * customer's browser and the automatic try with a saved card come through
 * here, with exactly the same request and the same label, so Stripe gives both
 * the same hold and there can never be two.
 *
 * Nothing is held by this step: the hold only takes effect when a card is
 * confirmed on it.
 */
async function holdIntentFor(input: {
  payment: Payment;
  call: Call;
  customer: Payer;
  now: Date;
  /** True for a request for more time: the customer is in the call, waiting. */
  inCall?: boolean;
}): Promise<{ held: true } | { held: false; intentId: string; clientSecret: string; status: Stripe.PaymentIntent.Status; keepsCard: boolean }> {
  const { payment, call, customer, now } = input;
  // Before anything is made at Stripe: only a card payment ever gets a hold.
  cardPayment(payment);
  if (customer.id !== call.customerId) throw new MoneyError(CALL_REFUSALS.onlyCustomer);
  if (call.cancelledAt) throw new MoneyError(CALL_REFUSALS.wasCancelled);
  if (payment.status === "held") return { held: true };
  if (payment.status !== "awaiting_payment") throw new MoneyError(CALL_REFUSALS.noLongerPaid);
  // A call that is paid for afterwards (plans/85-call-now-pay-after.md): the bank is asked for time that has been
  // used, during the call or after it. So none of the rules below, which are all about money held BEFORE a call, is
  // asked: not the call's end, not a call ended with its button, not a time to pay by. Nor whether the two may still
  // act: what was talked is owed whatever became of the accounts afterwards.
  if (!payment.payAfter) {
    if (call.safetyEndedAt) throw new MoneyError(CALL_REFUSALS.endedNoCard);
    // Both accounts open, neither paused, no block between them (plans/45-phone-apps/09a, decision 6): no money is
    // held for a call whose other person's account was closed a moment ago either. Refused before anything is asked
    // of Stripe, and as a refusal of its own kind: it is not a card that failed.
    if (!(await mayStillAct(call.hostId, call.customerId))) throw new MayNotActError(CALL_REFUSALS.noLongerPaid);
    if (await tooLateToHold(db, payment, now)) {
      // (The sentence about more time is moved with the screen that asks for it: plans/171, piece 2m.)
      throw new MoneyError(payment.extensionId ? "This request for more time is no longer open." : CALL_REFUSALS.payTimePassed);
    }
    const window = payWindow({ now, startsAt: call.startsAt, endsAt: call.endsAt });
    if (window === "too_early") throw new MoneyError(CALL_REFUSALS.tooEarly);
    if (window === "call_over") throw new MoneyError(CALL_REFUSALS.over);
  }

  let previousIntentId: string | null = null;
  if (payment.stripePaymentIntentId) {
    const intent = await stripe().paymentIntents.retrieve(payment.stripePaymentIntentId);
    if (intent.status === "requires_capture") {
      // Stripe has the money on hold. Whether it counts is decided where a hold is written down (a call that was
      // cancelled or stopped a moment ago takes no hold any more): only then is it said to be held.
      const synced = await syncHold(payment.id, now);
      if (synced.status !== "held") throw new MoneyError(CALL_REFUSALS.noLongerPaid);
      return { held: true };
    }
    if (intent.status !== "canceled" && intent.client_secret) return { held: false, intentId: intent.id, clientSecret: intent.client_secret, status: intent.status, keepsCard: intent.setup_future_usage === "off_session" };
    previousIntentId = intent.id; // cancelled at Stripe: start a fresh one
  }

  const stripeCustomerId = await stripeCustomerFor(customer);
  // A payment made in the host's name (plans/78, piece 2c) names the host's Stripe account as the seller and as
  // where the money goes. Nothing more for every other payment.
  const inHostsName = await hostWayHold(payment, call.hostId);
  const intent = await stripe().paymentIntents.create(
    {
      ...(inHostsName ?? {}),
      amount: payment.bookedCents,
      currency: payment.currency,
      customer: stripeCustomerId,
      capture_method: "manual",
      allowed_payment_method_types: ["card"],
      transfer_group: call.id,
      description: payment.extensionId && !payment.payAfter ? `More time on call ${call.id}` : `Call ${call.id}`,
      metadata: { paymentId: payment.id, callId: call.id, ...(payment.extensionId ? { extensionId: payment.extensionId } : {}) },
    },
    // One hold per payment. A new one is only made after the previous one was cancelled.
    // (For a payment in the host's name the label also carries the host's short name. Stripe refuses a repeat under
    // the same label that says anything else, so a host who changed the name on her page between a lost answer and
    // the repeat would leave the customer unable to pay. With the name in the label that repeat makes a hold of its
    // own; the first one was never confirmed with a card, so it holds no money.)
    // (For a payment of a call that is paid for afterwards the label carries the amount too: what is asked after
    // the call is what the record gives, and if an answer of Stripe's was lost and the record has changed since,
    // the repeat asks for another amount. The first one was never confirmed with a card, so it holds no money.)
    { idempotencyKey: `hold:${payment.id}:${previousIntentId ?? "first"}${inHostsName ? `:${inHostsName.statement_descriptor_suffix}` : ""}${payment.payAfter ? `:${payment.bookedCents}` : ""}`, ...(input.inCall ? IN_CALL_REQUEST : {}) },
  );
  // Save it under the payment's lock. If the call was cancelled or closed while Stripe was
  // answering, cancel what we just made, so no hold is ever left behind unnoticed.
  const saved = await db.transaction(async (tx) => {
    const locked = await lockPayment(tx, payment.id);
    const [current] = await tx.select({ cancelledAt: schema.calls.cancelledAt, startsAt: schema.calls.startsAt }).from(schema.calls).where(eq(schema.calls.id, call.id));
    // Nor if the call moved to another time meanwhile (plans/131, part 2): whether a card may be confirmed was
    // judged above by the time it stood at, and a hold placed now could run out before the new time.
    const open = locked.status === "awaiting_payment" && !current?.cancelledAt && current?.startsAt.getTime() === call.startsAt.getTime();
    if (locked.stripePaymentIntentId === intent.id) {
      // A second request for the same hold (a double click, two tabs, the automatic try) got here
      // first and Stripe gave both the same one. It belongs to this payment: never cancel it from here.
      if (locked.status === "held") return "held" as const;
      return open ? ("saved" as const) : ("closed" as const);
    }
    // Only replace what this request saw. Anything else means another request has moved on.
    // And never while a money action (such as closing the payment) is under way.
    const [inFlight] = await tx
      .select({ id: schema.moneyOperations.id })
      .from(schema.moneyOperations)
      .where(and(eq(schema.moneyOperations.paymentId, payment.id), eq(schema.moneyOperations.status, "started")))
      .limit(1);
    if (!open || inFlight || locked.stripePaymentIntentId !== payment.stripePaymentIntentId) return "unwanted" as const;
    await tx.update(schema.payments).set({ stripePaymentIntentId: intent.id, updatedAt: new Date() }).where(eq(schema.payments.id, payment.id));
    return "saved" as const;
  });
  if (saved === "held") return { held: true };
  if (saved === "unwanted") await stripe().paymentIntents.cancel(intent.id).catch(() => undefined);
  if (saved !== "saved") throw new MoneyError(CALL_REFUSALS.noLongerPaid);
  if (!intent.client_secret) throw new MoneyError(CALL_REFUSALS.noCardForm);
  return { held: false, intentId: intent.id, clientSecret: intent.client_secret, status: intent.status, keepsCard: intent.setup_future_usage === "off_session" };
}

/**
 * The one try with a booking's saved card is one try for each time its call stands at (plans/131, part 2): a call
 * that was moved, and whose hold was let go for it, is tried again 2 days before the new time. So the try's label
 * carries how many times the call has moved; a call that never moved keeps the label it always had.
 */
export const holdCardLabel = (paymentId: string, round: number): string => (round === 0 ? `holdcard:${paymentId}` : `holdcard-m${round}:${paymentId}`);

/** How many times the call of this payment has moved. Nothing for the payment of more time during a call: it has one try. */
export async function holdRoundOf(reader: Pick<typeof db, "select">, payment: Pick<Payment, "callId" | "extensionId">): Promise<number> {
  if (!payment.callId || payment.extensionId) return 0;
  const [booking] = await reader.select({ moves: schema.bookings.moves }).from(schema.bookings).where(eq(schema.bookings.callId, payment.callId));
  return booking?.moves ?? 0;
}

/** A hold that still waits for a card: only then can Stripe be told to keep the card that pays it. */
const WAITS_FOR_CARD: readonly Stripe.PaymentIntent.Status[] = ["requires_payment_method", "requires_confirmation", "requires_action"];

/**
 * The saved card is tried first: no card form is handed out while the one try with the booking's saved card is
 * still to come or under way. The page asks again by itself; the app's customer presses the button again.
 */
export class CardTriedFirstError extends MoneyError {}

/**
 * What the pay-by-hand step needs to know of the booking behind a call's own payment (plans/64):
 *
 * `keepsCard`: a card typed in is kept for the call. Only when the booking was made under words that say the
 * card is kept until the call is over.
 *
 * `triedFirst`: the booking has a saved card whose one try has not finished: it is still to come, or it is under
 * way, or it was claimed a moment ago and nothing is written down of it yet. That try runs in the background, and
 * Stripe refuses it on a hold that says "keep this card". So the order is fixed: first the try, then the form.
 * A try is over when its action is written down and no longer under way, or when the customer was told that the
 * saved card did not work (which the helper also does, after two minutes, for a try that never got as far as
 * Stripe). Once it is over, no second try ever comes (`tryHoldOnce` in src/lib/booking/jobs.ts).
 */
async function byHandStepOf(payment: Pick<Payment, "id" | "callId" | "extensionId" | "payAfter">): Promise<{ keepsCard: boolean; triedFirst: boolean; savedCard?: string | null }> {
  // (What is owed for a call that was paid for afterwards: the saved card had its one try, and a card typed in for it is not kept.)
  if (!payment.callId || payment.extensionId || payment.payAfter) return { keepsCard: false, triedFirst: false };
  const [booking] = await db
    .select({ cardConsentVersion: schema.bookings.cardConsentVersion, source: schema.bookings.source, card: schema.bookings.stripePaymentMethodId, holdTriedAt: schema.bookings.holdTriedAt, holdFailedAt: schema.bookings.holdFailedAt, moves: schema.bookings.moves })
    .from(schema.bookings)
    .where(eq(schema.bookings.callId, payment.callId));
  if (!booking) return { keepsCard: false, triedFirst: false };
  const keepsCard = cardKeptForTheCall(booking.cardConsentVersion);
  // Only a booking that a customer made has a saved card that is tried by itself.
  if (!booking.card || booking.source !== "customer" || booking.holdFailedAt) return { keepsCard, triedFirst: false, savedCard: booking.card };
  // (The tries of the time the call stands at now: a call that moved has a try of its own again, `holdCardLabel`.)
  const tries = await db.select({ status: schema.moneyOperations.status }).from(schema.moneyOperations).where(and(eq(schema.moneyOperations.paymentId, payment.id), eq(schema.moneyOperations.kind, "hold"), like(schema.moneyOperations.label, `${holdCardLabel(payment.id, booking.moves)}:%`)));
  return { keepsCard, triedFirst: !booking.holdTriedAt || tries.length === 0 || tries.some((one) => one.status === "started"), savedCard: booking.card };
}

/**
 * Starts (or resumes) the hold for a paid call. Returns the secret the
 * browser needs to show Stripe's card form. The hold itself is placed when
 * the customer confirms in that form.
 *
 * The card typed there is kept for the call (plans/64-a-card-typed-in-again-is-kept.md): before the form is handed
 * out, Stripe is told to keep the card that pays this hold, for this customer and for later use without them being
 * there, so that more time asked for during the call can be held on it. It is the mark a membership's payment
 * carries. The card is written down as the booking's when the hold is (`applyHeld`), and removed when the call is
 * over. If Stripe cannot be told, this throws and no form is handed out.
 *
 * `approve` (plans/65-approve-with-the-saved-card.md): the booking's saved card was tried and the bank only wants
 * the cardholder to approve. The customer can then approve on this same hold with that same card, in place of
 * typing a card again; the card form stays one press away. Only its brand and last 4 digits are handed out, as
 * Stripe gives them. Like the card form, it is only ever handed out once the saved card's own try is over. Nothing
 * else changes: the hold carries the same mark, and what the bank approves is written down by the same steps.
 */
export async function startHold(input: {
  payment: Payment;
  call: Call;
  customer: Payer;
  now: Date;
}): Promise<{ clientSecret: string; approve?: { paymentMethodId: string; brand: string; last4: string } } | { alreadyHeld: true }> {
  // A call that is paid for afterwards (plans/85-call-now-pay-after.md): nothing is held for it by hand. Refused before anything is made at Stripe.
  // Only what he owes after the bank's no is paid by hand (`unpaidAt`, plans/85, decision 8).
  if (input.payment.payAfter && !input.payment.unpaidAt) throw new MoneyError(CALL_REFUSALS.paidAfter);
  const found = await holdIntentFor(input);
  if (found.held) return { alreadyHeld: true };
  const step = await byHandStepOf(input.payment);
  if (step.triedFirst) throw new CardTriedFirstError(CALL_REFUSALS.cardTriedFirst);
  // Asked of Stripe now, after the saved card's own try is over, so that it is that try's answer which is read. And
  // before the hold is changed below: Stripe forgets its answer to the last try when a hold is changed. So the
  // answer is noted on the hold in that same change (`APPROVE_NOTE`), and is still known at the next request (the
  // page loaded again, the app's second press). If Stripe cannot be asked, this throws and nothing is handed out.
  const savedCard = step.savedCard ?? null;
  const waits = savedCard !== null && onlyApprovalMissing(await stripe().paymentIntents.retrieve(found.intentId), savedCard);
  if (step.keepsCard && !found.keepsCard && WAITS_FOR_CARD.includes(found.status)) {
    await stripe().paymentIntents.update(found.intentId, { setup_future_usage: "off_session", ...(waits ? { metadata: { [APPROVE_NOTE]: savedCard } } : {}) });
  }
  const approve = waits ? await cardToApprove(savedCard) : null;
  return { clientSecret: found.clientSecret, ...(approve ? { approve } : {}) };
}

/**
 * The saved card as it is named to its owner: by its brand and last 4 digits, as Stripe gives them. Null for a
 * card Stripe no longer keeps for the customer, and when Stripe cannot be asked: the card form is then offered, as before.
 * (A membership's month uses it too: plans/66-approve-the-membership-month.md.)
 */
export async function cardToApprove(savedCardId: string): Promise<{ paymentMethodId: string; brand: string; last4: string } | null> {
  try {
    const shown = cardShown(await stripe().paymentMethods.retrieve(savedCardId));
    return shown ? { paymentMethodId: savedCardId, ...shown } : null;
  } catch (error) {
    console.error(`[payments] could not read the brand and last 4 digits of saved card ${savedCardId}`, error);
    return null;
  }
}

type HoldDetails = {
  intentId: string;
  captureBefore: number | null;
  cardCountry: string | null;
  chargeId: string | null;
  authorisedAt: number | null;
  /** The card that paid, when Stripe was told to keep it (a card typed in by hand, `startHold`). Null for a card that was saved already, or was used once. */
  keptCardId?: string | null;
};

function holdDetails(intent: Stripe.PaymentIntent): HoldDetails {
  const charge = typeof intent.latest_charge === "object" ? intent.latest_charge : null;
  const card = charge?.payment_method_details?.card;
  const method = typeof intent.payment_method === "string" ? intent.payment_method : (intent.payment_method?.id ?? null);
  return {
    intentId: intent.id,
    keptCardId: intent.setup_future_usage === "off_session" ? method : null,
    captureBefore: card?.capture_before ?? null,
    cardCountry: card?.country ?? null,
    chargeId: charge?.id ?? null,
    authorisedAt: charge?.created ?? null,
  };
}

/** Records that the money is now held. Does nothing unless the payment was still waiting for exactly this hold. */
async function applyHeld(tx: Tx, payment: Payment, details: HoldDetails, now: Date): Promise<void> {
  if (payment.status !== "awaiting_payment" || payment.stripePaymentIntentId !== details.intentId) return;
  // Before anything else is judged: the bank has approved a card that Stripe keeps from this moment. It is written
  // down whether or not the hold counts below (a hold that came too late, say), so that it is always removed.
  if (details.keptCardId && payment.callId && !payment.extensionId) await keepTypedCardForCall(tx, payment.callId, details.keptCardId);
  // A card authorised after the booking's cut-off (through a form left open, say) does not count:
  // the payment stays unpaid, and the helper cancels the booking and lets that hold go.
  // The same for a request for more time that has ended: its hold never counts, and the helper lets it go.
  // When Stripe does not say when the bank approved, the moment this is being written down stands in for it:
  // the latest it can have been.
  const dated = details.authorisedAt !== null;
  const authorisedAt = details.authorisedAt !== null ? new Date(details.authorisedAt * 1000) : now;
  // The call itself (not for time added to a call, which has its own rule in `tooLateToHold`). Every payment of a
  // call that is paid for afterwards is looked at with its call, its later stretches too.
  const withCall = payment.callId !== null && (!payment.extensionId || payment.payAfter);
  const [call] = withCall
    ? await tx.select({ cancelledAt: schema.calls.cancelledAt, safetyEndedAt: schema.calls.safetyEndedAt, endedNowBy: schema.calls.endedNowBy, endsAt: schema.calls.endsAt }).from(schema.calls).where(eq(schema.calls.id, payment.callId!))
    : [];
  if (withCall) {
    // A card authorised for a call that was cancelled does not count: the payment stays unpaid, and the
    // cancellation (or the helper) lets that hold go.
    if (!call || call.cancelledAt) return;
  }
  if (payment.payAfter) {
    // Paid for afterwards (plans/85-call-now-pay-after.md): the bank's yes is for time that has been used, so it
    // counts whenever it comes, after the call's end and after a press of "End call now" too.
  } else if (call?.safetyEndedAt && call.endedNowBy !== null) {
    // A call ended with "End call now": its money settles by itself, with nobody looking at it first. So only a card
    // that is known to have been approved before the press counts: Stripe must give the moment of the bank's approval
    // (a clock of ours read before the press proves nothing about the bank), and that moment, which Stripe gives to
    // the second, must lie in an earlier second than the press. Anything else stays unpaid, and the helper closes it
    // and lets the approval go.
    const pressedSecond = Math.floor(call.safetyEndedAt.getTime() / 1000) * 1000;
    if (!dated || authorisedAt.getTime() >= pressedSecond || authorisedAt >= call.endsAt || (await tooLateToHold(tx, payment, authorisedAt))) return;
  } else if (call?.safetyEndedAt) {
    // A call that was ended with the earlier button, "End call and report": the stop put this payment up for the
    // founder's review. A card the bank approved before the stop is kept for that review; so is one whose time
    // Stripe does not give (it is not thrown away on a guess, because a person decides). Only one that Stripe
    // itself dates at or after the stop, or after the booking's cut-off or the call's end, does not count.
    if (dated && (authorisedAt >= call.safetyEndedAt || authorisedAt >= call.endsAt || (await tooLateToHold(tx, payment, authorisedAt)))) return;
  } else {
    if (await tooLateToHold(tx, payment, authorisedAt)) return;
    // Nor does a card authorised when the call's booked end had passed (through a card form left open): the
    // payment stays unpaid, and the helper closes it and lets that hold go.
    if (call && authorisedAt >= call.endsAt) return;
  }
  const captureBefore = details.captureBefore ? new Date(details.captureBefore * 1000) : null;
  await tx
    .update(schema.payments)
    .set({
      status: "held",
      heldAt: now,
      // Counted from when the card was authorised, not from when we happened to hear about it.
      holdExpiresAt: holdExpiry({ heldAt: details.authorisedAt ? new Date(details.authorisedAt * 1000) : now, captureBefore }),
      cardCountry: details.cardCountry,
      stripeChargeId: details.chargeId,
      updatedAt: new Date(),
    })
    .where(eq(schema.payments.id, payment.id));
}

/**
 * Asks Stripe where the hold of a payment stands and writes a hold down, inside a step that already has the
 * payment locked (cancelling a call does: what cancelling costs depends on whether the money is held at that very
 * moment, not on what our own record had heard of so far). Only for a card payment still waiting for its hold;
 * anything else is handed back as it is. Throws if Stripe cannot be asked: nothing is then decided.
 */
export async function syncHoldLocked(tx: Tx, payment: Payment): Promise<Payment> {
  if (payment.kind !== "card" || payment.status !== "awaiting_payment" || !payment.stripePaymentIntentId) return payment;
  // Locks are held while Stripe is asked, so Stripe gets a short time to answer and is not asked twice.
  const intent = await stripe().paymentIntents.retrieve(payment.stripePaymentIntentId, { expand: ["latest_charge"] }, LOCKED_REQUEST);
  // A card that is being confirmed at this very moment: whether the money is held is not known yet, so nothing may
  // be decided on it. (The helper treats this state the same way.)
  if (intent.status === "processing") throw new OutcomeUnknownError("The bank's answer about this card is not known yet.");
  if (intent.status !== "requires_capture") return payment;
  // (A hold whose time Stripe does not give is dated by the clock now, after Stripe has answered: the latest it can have been.)
  await applyHeld(tx, payment, holdDetails(intent), new Date());
  const [after] = await tx.select().from(schema.payments).where(eq(schema.payments.id, payment.id));
  return after;
}

/**
 * A card step that was begun for this payment and not finished (the customer has the form open), when the hold is
 * no longer due: the call moved to more than 2 days ahead (plans/131, part 2). It is cancelled at Stripe, so that a
 * page left open cannot finish it now, for a hold that would run out before the call. A fresh card step is made when
 * the hold is due (`holdIntentFor` sees the cancelled one). Asked with the payment locked, so Stripe gets a short
 * time. Throws OutcomeUnknownError when the bank is answering at this very moment.
 */
export async function cancelUnfinishedCardStep(payment: Payment): Promise<void> {
  if (payment.kind !== "card" || payment.status !== "awaiting_payment" || !payment.stripePaymentIntentId) return;
  const intent = await stripe().paymentIntents.retrieve(payment.stripePaymentIntentId, {}, LOCKED_REQUEST);
  if (intent.status === "canceled") return;
  if (intent.status === "processing" || intent.status === "requires_capture" || intent.status === "succeeded") throw new OutcomeUnknownError("The bank's answer about this card is not known yet.");
  await stripe().paymentIntents.cancel(intent.id, {}, LOCKED_REQUEST);
}

/**
 * Tries, once, to place the hold on a card the customer saved when they asked
 * for the call. The customer is not there, so if the bank says no or wants
 * them to approve it, nothing is held and they fix it later on the call page,
 * on this same hold.
 *
 * Returns "held", or "not_held" after a clear no. Throws OutcomeUnknownError
 * when Stripe's answer is not known yet; the helper then finds out.
 */
export async function placeHoldWithSavedCard(input: {
  payment: Payment;
  call: Call;
  customer: Payer;
  paymentMethodId: string;
  now: Date;
  /** True for a request for more time: the customer is in the call, waiting. */
  inCall?: boolean;
}): Promise<"held" | "not_held"> {
  // Which time of the call this try is for: read first, and looked at again under the payment's lock.
  const round = await holdRoundOf(db, input.payment);
  const found = await holdIntentFor(input);
  if (found.held) return "held";
  const labelBase = holdCardLabel(input.payment.id, round);
  try {
    await runMoneyOperation<{ intentId: string; paymentMethodId: string }, HoldDetails | null>({
      paymentId: input.payment.id,
      kind: "hold",
      labelBase,
      prepare: async (payment, tx) => {
        if (payment.status !== "awaiting_payment") throw new MoneyError("This payment is not waiting for a hold.");
        if (payment.stripePaymentIntentId !== found.intentId) throw new MoneyError("The hold changed. Nothing was tried.");
        // The call moved since this try was begun (the step that moves it holds this lock too): what was read of
        // the call is its old time. Nothing is tried, and the try is not used up.
        if ((await holdRoundOf(tx, payment)) !== round) throw new CallMovedError("The call moved to another time. Nothing was tried.");
        const [tried] = await tx
          .select({ id: schema.moneyOperations.id })
          .from(schema.moneyOperations)
          .where(and(eq(schema.moneyOperations.paymentId, payment.id), eq(schema.moneyOperations.kind, "hold"), like(schema.moneyOperations.label, `${labelBase}:%`)))
          .limit(1);
        if (tried) throw new MoneyError("The saved card was already tried once.");
        return { intentId: found.intentId, paymentMethodId: input.paymentMethodId };
      },
      execute: async (params, label) => {
        const intent = await confirmWithSavedCard(params, label, input.inCall);
        return { stripeId: intent.id, result: intent.status === "requires_capture" ? holdDetails(intent) : null };
      },
      apply: async (payment, _params, outcome, tx) => {
        if (outcome.result) await applyHeld(tx, payment, outcome.result, input.now);
      },
    });
  } catch (error) {
    if (error instanceof MoneyError) return (await paymentStatus(input.payment.id)) === "held" ? "held" : "not_held";
    throw error;
  }
  return (await paymentStatus(input.payment.id)) === "held" ? "held" : "not_held";
}

/**
 * The one request that tries a saved card. Sent again under the same label
 * (by the helper, when the first answer never arrived) Stripe returns the
 * original result, or does it now if it never arrived. Never twice.
 *
 * Stripe refuses a try in the background on a hold that says "keep this card for later". A call's hold only gets
 * that mark with the card form, and no card form is handed out before this try is over (`byHandStepOf`).
 */
export function confirmWithSavedCard(params: { intentId: string; paymentMethodId: string }, label: string, inCall = false): Promise<Stripe.PaymentIntent> {
  return stripe().paymentIntents.confirm(
    params.intentId,
    { payment_method: params.paymentMethodId, off_session: true, expand: ["latest_charge"] },
    { idempotencyKey: label, ...(inCall ? IN_CALL_REQUEST : {}) },
  );
}

async function paymentStatus(paymentId: string): Promise<string | undefined> {
  const [payment] = await db.select({ status: schema.payments.status }).from(schema.payments).where(eq(schema.payments.id, paymentId));
  return payment?.status;
}

/**
 * Asks Stripe for the real state of a payment's hold and records it.
 * This, not anything the browser says, is what marks a payment as held.
 */
export async function syncHold(paymentId: string, now: Date, options: { closing?: boolean } = {}): Promise<Payment> {
  const [before] = await db.select().from(schema.payments).where(eq(schema.payments.id, paymentId));
  if (!before) throw new MoneyError("Payment not found.");
  if (before.kind !== "card") return before; // a membership's payment has no hold at Stripe to ask about
  if (!before.stripePaymentIntentId || (before.status !== "awaiting_payment" && before.status !== "held")) return before;

  const intent = await stripe().paymentIntents.retrieve(before.stripePaymentIntentId, { expand: ["latest_charge"] });
  // `closing`: the caller is about to close this payment as unpaid if it is still waiting. A card that is being
  // confirmed at this very moment is not "unpaid": whether the money is held is not known yet, so the caller is
  // told so (it tries again later) instead of being handed "still waiting".
  if (options.closing && before.status === "awaiting_payment" && intent.status === "processing") throw new OutcomeUnknownError("The bank's answer about this card is not known yet.");
  const charge = typeof intent.latest_charge === "object" ? intent.latest_charge : null;

  await db.transaction(async (tx) => {
    const payment = await lockPayment(tx, paymentId);
    if (payment.stripePaymentIntentId !== intent.id) return;

    if (intent.status === "requires_capture" && payment.status === "awaiting_payment") {
      // Stripe was asked before this lock was held. If this very hold was let go meanwhile (its call moved, plans/131
      // part 2: the payment waits again and still names it), "held" is an old answer and must not be written down.
      const [letGo] = await tx.select({ id: schema.moneyOperations.id }).from(schema.moneyOperations).where(and(eq(schema.moneyOperations.paymentId, payment.id), eq(schema.moneyOperations.kind, "release"), eq(schema.moneyOperations.status, "succeeded"), eq(schema.moneyOperations.stripeId, intent.id))).limit(1);
      if (letGo) return;
      await applyHeld(tx, payment, holdDetails(intent), now);
    } else if (intent.status === "canceled" && payment.status === "held") {
      // Not while a money step is under way on this payment: that step writes its own outcome down. (A hold that
      // is being let go because its call moved is cancelled at Stripe a moment before the payment is put back to
      // "waiting"; closing the payment here would leave the moved call unpaid for good.)
      const [inFlight] = await tx.select({ id: schema.moneyOperations.id }).from(schema.moneyOperations).where(and(eq(schema.moneyOperations.paymentId, payment.id), eq(schema.moneyOperations.status, "started"))).limit(1);
      if (inFlight) return;
      // The hold ran out or was cancelled at Stripe. Nothing can be charged any more.
      await applyReleased(payment, "The hold ended at Stripe before a charge was made.", tx);
    } else if (intent.status === "succeeded" && payment.status === "held") {
      await recordLateCharge(tx, payment, intent.amount_received, charge?.id ?? null);
    }
    // A cancelled hold on an unpaid call is left recorded: startHold() sees it and makes a fresh one.
  });

  const [after] = await db.select().from(schema.payments).where(eq(schema.payments.id, paymentId));
  // `closing`: "still waiting" is only an answer about the card step that Stripe was asked about. If the customer
  // started a new card step while Stripe was being asked, nothing is known about that one: the caller is told so
  // (it tries again later) instead of being handed a card step nobody has looked at.
  if (options.closing && after.status === "awaiting_payment" && after.stripePaymentIntentId !== intent.id) throw new OutcomeUnknownError("The card step changed while Stripe was being asked.");
  return after;
}

/**
 * Stripe has charged this hold, but our record still says "held": an earlier
 * attempt was written off as refused and then went through after all. Record
 * the charge, so the customer's money is never left unaccounted for.
 */
async function recordLateCharge(tx: Tx, payment: Payment, amountReceived: number, chargeId: string | null): Promise<void> {
  const card = cardPayment(payment);
  const attempts = await tx
    .select()
    .from(schema.moneyOperations)
    .where(and(eq(schema.moneyOperations.paymentId, payment.id), eq(schema.moneyOperations.kind, "capture")))
    .orderBy(desc(schema.moneyOperations.createdAt));
  // An attempt whose outcome is still unknown is finished by the helper's own check.
  if (attempts.some((attempt) => attempt.status === "started")) return;

  // Use the details of the attempt that asked for exactly this amount.
  let params: CaptureParams | null = null;
  for (const attempt of attempts) {
    const tried = JSON.parse(attempt.params) as Partial<CaptureParams>;
    if (tried.amountCents === amountReceived && tried.reason && tried.callEndsAt) {
      params = tried as CaptureParams;
      break;
    }
  }
  const explained = params !== null;
  if (!params) {
    const [call] = await tx.select({ endsAt: schema.calls.endsAt }).from(schema.calls).where(eq(schema.calls.id, card.callId));
    params = { amountCents: amountReceived, reason: "attendance", frozen: null, callEndsAt: call.endsAt.toISOString(), pricedThroughEventId: null };
  }
  await applyCaptured(payment, params, amountReceived, chargeId, tx);
  if (!explained) {
    // We cannot tell which request made this charge. Record it, and ask the founder to look.
    await tx
      .update(schema.payments)
      .set({ flaggedAfterCharge: true, reviewReason: "Stripe charged this call, but our record cannot explain the amount. Please check it." })
      .where(eq(schema.payments.id, payment.id));
  }
}
