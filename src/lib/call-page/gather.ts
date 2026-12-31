/**
 * What one call's page shows before the call, gathered once for the website's page and for the
 * phone app (plans/45-phone-apps/08-the-calls-page.md): the call, which of its two people is
 * looking, where its payment stands, and what cancelling right now would mean.
 */
import { hourOf } from "@/lib/home/hourly-price";
import "server-only";
import { bookableUntil, monthIsFrozen } from "@/lib/membership/calls";
import { eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { zoneFor } from "@/lib/booking/emails";
import type { CalendarEntry } from "@/lib/calendar/button";
import { calendarEntryOf, calendarOnPage } from "@/lib/calendar/way";
import { perMinuteCents } from "@/lib/booking/now-rules";
import { latestStretch } from "@/lib/booking/pay-after";
import { cardKeptForTheCall, wholeBookingSaid } from "@/lib/booking/rules";
import type { Call, Payment } from "@/db/schema";
import type { LatestNote, Talked } from "@/lib/home/we-talked";
import { latestOf, newestCallNotes } from "@/lib/people/call-notes";
import { hostNoteAbout, talkedBefore } from "@/lib/people/contacts";
import { photosForHost, photosOf } from "@/lib/profiles/photo";
import { callForParticipant, formatMoney } from "@/lib/payments/access";
import { cancelOutcomeFor } from "@/lib/payments/cancel";
import { mayActWith } from "@/lib/safety/may-act";
import { syncHold } from "@/lib/payments/hold";
import { owedPaymentOf } from "@/lib/payments/owing";
import { ownHoldMustReach } from "@/lib/membership/part-call";
import { paymentBlocksJoin, payWindow, type CancellationOutcome } from "@/lib/payments/rules";
import { otherNameOf } from "./other-name";

/** The hold may land any second when the call is this close: the page then follows it by itself. */
const FOLLOW_WITHIN_MS = 10 * 60_000;

export type CallPageState =
  /** Cancelled, or ended with a report: nothing more happens here. */
  | "cancelled"
  | "ended"
  /** The customer, with the money not yet held: more than 2 days ahead, or able to confirm and pay now. */
  | "too_early"
  | "pay"
  /** The host, while the customer has not paid. */
  | "host_waits"
  /** The payment is no longer in place (the hold ran out, or the call is over unpaid). */
  | "blocked"
  /** The customer of a call now that was paid for afterwards, whose card payment did not go through: the step to pay what he owes (plans/85, decision 8). */
  | "owes"
  /** Nothing stands in the way: the countdown, and then the room. */
  | "room";

export type CallPage = {
  call: Call;
  role: "host" | "customer";
  /** The call's own payment; null for a free call. */
  payment: Payment | null;
  /** The other person, as the one looking knows them: a host by the name on their page. */
  otherName: string | null;
  /** For the host: her own note about this customer, to read while waiting (plans/32). Null for the customer. */
  about: Awaited<ReturnType<typeof hostNoteAbout>> | null;
  /** For the host, to read while waiting (plans/164, rule 6a): her note of their newest call that has one, else the note above. */
  latestNote: LatestNote | null;
  /**
   * For the host, until the call is over: how often she and this customer have talked, and the two photos to stand
   * side by side (plans/164-we-talked.md, rule 6a). Null for the customer, before a first call, and whenever the
   * note above is withheld.
   */
  together: { talked: Talked; ownPhotoId: string | null; photoId: string | null; /** The customer's id, when there is a page about them for her (rule 19). */ personId: string | null } | null;
  /** "$40.00": what the call's own payment is for; null for a free call. */
  bookedPrice: string | null;
  /** A call with member time and the rest by card (plans/169): the member's minutes, else null. */
  memberMinutes: number | null;
  pricePer15: string | null;
  /** The most the whole call can cost: grows when time is added during the call. */
  upTo: string | null;
  /** What cancelling right now would mean for the person looking. */
  cancel: CancellationOutcome;
  /** A member's call whose month is frozen (its payment disputed at the bank): cancelling moves none of its time. */
  memberFrozen: boolean;
  /**
   * For the HOST of a member's call whose time is still set aside, in a month that is not frozen: what her cancelling
   * would give back (plans/130-host-warned-before-cancelling-a-members-call.md). `monthEnds` is the moment the
   * member's month ends, with her own time zone (her screen says the day in it: "Wednesday, January 14"), while he
   * can still book from it; null when he no longer can, and the money would go to his card at once. Null for
   * everyone else and for every other call.
   */
  hostMemberCancel: { amount: string; monthEnds: { at: Date; timeZone: string } | null } | null;
  state: CallPageState;
  /**
   * This call's booking was made under words that say what "End call now" costs a customer: his whole booked
   * time (plans/51-end-call-now.md). Only then is it charged that way, and only then does the button's question say so.
   */
  wholeBookingSaid: boolean;
  /**
   * This call's booking was made under words that say the card is kept until the call is over. Only then is a
   * card typed in at the confirm-and-pay step kept too, and only then does that step say so
   * (plans/64-a-card-typed-in-again-is-kept.md).
   */
  cardKept: boolean;
  /** The hold may land any second (a booked call about to start). */
  follows: boolean;
  /**
   * For the customer at the step to confirm the card ("pay"): until when that can be done, as it was written down at
   * the host's yes (plans/101-booking-on-short-notice.md, rule 3). `payOver`: that moment has passed, so no card is
   * asked for any more; the helper cancels the call at no cost. Null and false in every other state.
   */
  payBy: Date | null;
  payOver: boolean;
  /**
   * "$40.00 is held on your card. You are charged after the call." is said: to the customer of a call paid by card,
   * from the moment the hold is in place until the booked start (plans/63-three-small-decisions.md). False for the
   * host, for a free call and for a member's call. Not after the start: time added during a call is held on its own.
   * Whoever shows the page says the sentence in the reader's language (`heldSaid` in ./words.ts).
   */
  heldNow: boolean;
  /** The booking has a card on file, which the app holds by itself 2 days before the start (plans/194, part 6). */
  cardOnFile: boolean;
  /** The call's length, in minutes. */
  callMinutes: number;
  /**
   * A call now that is paid for after the call (plans/85-call-now-pay-after.md): it has no length, and its price is
   * shown by the minute ("$1.33"). Null for every other call.
   */
  payAfter: { perMinute: string; /** The host's price per hour, written out (plans/194, part 5). */ perHour: string } | null;
  /**
   * What the customer owes for such a call because a card payment did not go through, written out ("$16.00"), and
   * whether he has paid it since. Null when nothing is or was owed. Both people are told (decision 8).
   */
  owed: { amount: string; paid: boolean } | null;
  /** For the customer, in the minutes after the bank's no: what he owes is not worked out yet, so there is nothing to pay yet. */
  owedSoon: boolean;
  /**
   * For the customer of such a call: its last part has not been put to his bank yet (that happens within minutes of
   * the call's end). Until it has, the page of the ended call can still turn into the step to pay, so it keeps looking.
   */
  settling: boolean;
  /**
   * What "Add to calendar" adds for the person looking: their own entry of this call
   * (plans/145-calls-in-your-own-calendar/02-add-to-calendar.md, part 2a). Null when the page has no such button:
   * only a booked call that has not started and is not cancelled has one, never a "call now". Null too for a person
   * with a connected calendar that works, and for a call that is in a connected calendar already (part 3 of the plan).
   */
  calendar: CalendarEntry | null;
  /**
   * Which connected calendar holds this call, said in the button's place ("In your Google Calendar."): for a person
   * with a connected calendar that works, once the helper's round has written this call there
   * (plans/145-calls-in-your-own-calendar/03-connect-google-calendar.md). Null otherwise. Whoever shows the page
   * says the sentence in the reader's language (`inCalendarSaid` in ./words.ts).
   */
  inCalendar: "google" | "microsoft" | "apple" | null;
};

// (It lives in a file of its own, which a check script can read too; the importers that knew it here still find it.)
export { otherNameOf };

/**
 * The page of one call, for one of its two people; null for anyone else, whether or not the call
 * exists. With `sync`, a hold that is waiting is first asked about at Stripe (coming back from a
 * bank's approval, or reloading): the website's page does that as it loads, the phone app asks
 * for it as a step of its own, so that reading its page only ever reads.
 */
export async function gatherCallPage(userId: string, callId: string, now: Date, options: { sync: boolean }): Promise<CallPage | null> {
  const access = await callForParticipant(callId, userId);
  if (!access) return null;
  const { call, role } = access;
  let { payment } = access;
  if (options.sync && payment?.status === "awaiting_payment" && payment.stripePaymentIntentId) {
    payment = await syncHold(payment.id, now).catch(() => payment);
  }

  const otherName = await otherNameOf(call, role);
  // The host's own note about this customer. Fetched only for the host, with the person looking as the host:
  // nothing of it is in what the customer gets.
  // Withheld while the customer's details are (src/lib/home/customer-details.ts): his account paused or closed, or a
  // block between the two, with the host's own pause set aside. So the call's page and the room hand out nothing
  // that her lists hold back.
  const told = role === "host" && (await mayActWith(userId, [call.customerId], db, { ownPauseAside: true })).has(call.customerId);
  const about = told ? await hostNoteAbout(userId, call.customerId) : null;
  const latestNote = about?.allowed ? latestOf((await newestCallNotes(userId, [call.customerId])).get(call.customerId), about.text) : null;
  // "We talked 7 times", by the rule of "People I have talked to": only until this call is over, so it is never
  // counted itself. The customer's photo by the rule his photo is handed to her everywhere else. Never on a test
  // call the founder set up: her lists show nothing about its customer either (src/lib/home/customer-details.ts).
  let together: CallPage["together"] = null;
  const [asked] = told && now < call.endsAt ? await db.select({ source: schema.bookings.source }).from(schema.bookings).where(eq(schema.bookings.callId, call.id)) : [];
  if (asked && asked.source !== "admin") {
    const before = (await talkedBefore(userId, [call.customerId], now)).get(call.customerId);
    if (before) {
      const [photos, own] = await Promise.all([photosForHost(userId, [call.customerId]), photosOf([userId])]);
      together = {
        talked: { times: before.calls, firstAt: before.firstCallAt.toISOString(), lastAt: before.lastCallAt.toISOString() },
        ownPhotoId: own.get(userId) ?? null,
        photoId: photos.get(call.customerId) ?? null,
        personId: before.hosted > 0 ? call.customerId : null,
      };
    }
  }
  // Every amount of a call is in the call's own money (plans/182, part 6).
  const money = (cents: number) => formatMoney(cents, call.currency);
  const bookedPrice = payment ? money(payment.bookedCents) : null;
  // The booking's total grows when time is added during the call; the call's own payment (the figure above, used
  // for paying and cancelling before the call) does not.
  const [booking] = payment ? await db.select({ totalCents: schema.bookings.totalCents, memberMinutes: schema.bookings.memberMinutes, cardConsentVersion: schema.bookings.cardConsentVersion, payBy: schema.bookings.payBy, source: schema.bookings.source, stripePaymentMethodId: schema.bookings.stripePaymentMethodId }).from(schema.bookings).where(eq(schema.bookings.callId, call.id)) : [];

  // The very question the step that cancels asks, so the page never says one thing and the cancelling does another:
  // free also past the free period when the call's two people may no longer act.
  const cancel = await cancelOutcomeFor(db, { call, by: role, now, held: payment?.status === "held" });
  // The call's own hold against its own stretch (see the join check): the call's end moves when time is added.
  const blocked = paymentBlocksJoin({ payment, callEndsAt: await ownHoldMustReach(db, call, payment), now });
  // A call that is paid for afterwards: the part of it whose card payment did not go through, if there is one.
  const owedPayment = call.payAfter ? await owedPaymentOf(call.id) : null;
  const owed = !owedPayment
    ? null
    : owedPayment.status === "awaiting_payment"
      ? { amount: money(owedPayment.bookedCents), paid: false }
      : owedPayment.status === "held" || owedPayment.status === "charged"
        ? // Once charged, what was taken: it can be less than what was asked for (lowered before the charge).
          { amount: money(owedPayment.status === "charged" ? (owedPayment.chargedCents ?? owedPayment.bookedCents) : owedPayment.bookedCents), paid: true }
        : null;
  // The bank said no during the call, and the helper has not yet written down what is owed (it waits for the call's final record).
  const settling = role === "customer" && call.payAfter && !owedPayment && (await latestStretch(db, call.id))?.status === "awaiting_payment";
  const owedSoon = settling && call.payAfterStop === "bank_no";
  const unpaid = Boolean(payment) && blocked === "not_paid" && payment?.status === "awaiting_payment";
  const state: CallPageState = call.cancelledAt
    ? "cancelled"
    : // Before "ended": such a call is often ended with its button, and what is owed for it is paid on this page all the same.
      role === "customer" && owed && !owed.paid
      ? "owes"
      : call.safetyEndedAt
      ? "ended"
      : unpaid
        ? role === "host"
          ? "host_waits"
          : payWindow({ now, startsAt: call.startsAt, endsAt: call.endsAt }) === "too_early"
            ? "too_early"
            : "pay"
        : blocked
          ? "blocked"
          : "room";
  const payBy = state === "pay" && booking?.source === "customer" ? (booking.payBy ?? null) : null;
  const memberFrozen = payment?.kind === "member_call" && payment.monthId !== null && (await monthIsFrozen(payment.monthId));
  let hostMemberCancel: CallPage["hostMemberCancel"] = null;
  if (role === "host" && payment?.kind === "member_call" && payment.monthId !== null && payment.status === "held" && !memberFrozen) {
    const until = await bookableUntil(payment.monthId, now);
    const [me] = until ? await db.select({ timeZone: schema.user.timeZone }).from(schema.user).where(eq(schema.user.id, userId)) : [];
    // (The day is written where the sentence is said, in the reader's language: `hostCancelMemberWords`.)
    hostMemberCancel = { amount: money(payment.bookedCents), monthEnds: until ? { at: until, timeZone: zoneFor({ timeZone: me?.timeZone ?? null }) } : null };
  }
  const calendar = await calendarOnPage(await calendarEntryOf(call, role, otherName, now), call.id, userId);
  return {
    call,
    role,
    payment,
    payBy,
    payOver: payBy !== null && payBy <= now,
    // A customer knows the host by the name on her page, and by nothing else: never by her account name.
    otherName,
    about,
    latestNote,
    together,
    bookedPrice,
    pricePer15: payment ? money(payment.pricePer15Cents) : null,
    upTo: payment ? money(booking?.totalCents ?? payment.bookedCents) : null,
    memberMinutes: booking?.memberMinutes ?? null,
    cancel,
    wholeBookingSaid: wholeBookingSaid(booking?.cardConsentVersion),
    cardKept: cardKeptForTheCall(booking?.cardConsentVersion),
    cardOnFile: Boolean(booking?.stripePaymentMethodId),
    callMinutes: Math.round((call.endsAt.getTime() - call.startsAt.getTime()) / 60_000),
    memberFrozen,
    hostMemberCancel,
    state,
    follows: unpaid && call.startsAt.getTime() - now.getTime() < FOLLOW_WITHIN_MS,
    payAfter: call.payAfter && payment ? { perMinute: money(perMinuteCents(payment.pricePer15Cents)), perHour: money(hourOf(payment.pricePer15Cents)) } : null,
    owed,
    owedSoon,
    settling,
    calendar: calendar.button,
    inCalendar: calendar.inCalendar ?? null,
    heldNow: role === "customer" && state === "room" && payment?.kind === "card" && payment.status === "held" && bookedPrice !== null && now < call.startsAt,
  };
}
