/**
 * Testing tool: runs the "adding time during a call" journeys against the
 * local database and the Stripe sandbox, and checks every result. No real
 * money moves.
 *
 * It makes its own customers and a free host, and uses host@test.local (whose
 * payout account is ready) as the paid host. It removes the bookings it made.
 *
 * Stop the always-on helper first (it would do some of these steps itself).
 * Like the other journey scripts, it runs the helper's jobs with a clock set
 * hours ahead, which can end other open requests in the local database.
 * Usage: npx tsx scripts/extend-check.ts
 */
import { config } from "dotenv";
config({ path: ".env.local", quiet: true });

import { randomUUID } from "node:crypto";
import { and, eq, gt, inArray, isNull, like, or, sql } from "drizzle-orm";
import { TERMS_VERSION } from "../src/lib/terms";
import { cameEarly } from "./came-early";
import { requireLocalDatabase } from "./local-only";
import { refusalWhileDisputed, whileDisputed } from "./stopped-customer";
import { APP_NAME } from "../src/lib/home/app-name";

const RUN = randomUUID().slice(0, 8);
const MINUTE = 60_000;
const HOUR = 60 * MINUTE;

let failures = 0;
function check(label: string, ok: boolean, detail = "") {
  console.log(`${ok ? "  ok  " : " FAIL "} ${label}${detail ? `  (${detail})` : ""}`);
  if (!ok) failures++;
}

async function main() {
  requireLocalDatabase();
  if (!process.env.STRIPE_SECRET_KEY?.startsWith("sk_test_")) throw new Error("This script only runs with a Stripe test key.");
  const { db, schema } = await import("../src/db");
  const { stripe } = await import("../src/lib/payments/stripe");
  const B = await import("../src/lib/booking/bookings");
  const N = await import("../src/lib/booking/now");
  const { runBookingJobs } = await import("../src/lib/booking/jobs");
  const { openStarts } = await import("../src/lib/booking/slots");
  const { reconcileOperations, runPaymentJobs, settleFinishedCalls } = await import("../src/lib/payments/jobs");
  const { collectEarnings } = await import("../src/lib/payments/collect");
  const { capturePayment, refundPayment, releasePayment } = await import("../src/lib/payments/actions");
  const { startHold, stripeCustomerFor, syncHold } = await import("../src/lib/payments/hold");
  const { startPaymentFor } = await import("../src/lib/payments/steps");
  const { MoneyError } = await import("../src/lib/payments/operations");
  const { paymentToRefund } = await import("../src/lib/payments/access");
  const { ownPaymentOf, paymentsOfCall } = await import("../src/lib/payments/own");
  const { paymentBlocksJoin } = await import("../src/lib/payments/rules");
  const { refreshPayoutsReady } = await import("../src/lib/payments/hosts");
  const { loadAttendance } = await import("../src/lib/attendance/load");
  const { endCallNow } = await import("../src/lib/safety/calls");
  const { setSwitches, switches } = await import("../src/lib/safety/switches");
  const { closeCallIfDue } = await import("../src/lib/video/closing");
  const X = await import("../src/lib/extend/extend");
  const { extensionPriceCents } = await import("../src/lib/extend/rules");
  const { ExtendError } = X;

  // Each journey gets its own two hours, starting a few hours from now, so calls never get in each other's way.
  // (Moved a little further on below, if a call of the shared test host's is in the way.)
  let T0 = Math.ceil(Date.now() / 1000) * 1000 + 3 * HOUR;
  const slot = (k: number) => new Date(T0 + k * 2 * HOUR);

  type Person = { id: string; name: string; email: string };
  const refusedWith = async (work: Promise<unknown>, words: string) => {
    const error = await work.then(() => null).catch((e) => e);
    return error instanceof ExtendError && error.message.includes(words) ? true : (console.log(`       got: ${error?.message ?? "no error"}`), false);
  };
  const callOf = async (id: string) => (await db.select().from(schema.calls).where(eq(schema.calls.id, id)))[0];
  const bookingOf = async (callId: string) => (await db.select().from(schema.bookings).where(eq(schema.bookings.callId, callId)))[0];
  /** The card is in someone's cards (plans/121-saved-cards.md): such a card is not a card of one booking, and stays at Stripe after the call. */
  const inCards = async (card: string) => (await db.select().from(schema.savedCards).where(and(eq(schema.savedCards.stripePaymentMethodId, card), isNull(schema.savedCards.removedAt)))).length === 1;
  const busyOf = async (callId: string, userId: string) => {
    const booking = await bookingOf(callId);
    return (await db.select().from(schema.busyEntries).where(and(eq(schema.busyEntries.bookingId, booking.id), eq(schema.busyEntries.userId, userId))))[0];
  };
  const extensionsOf = async (callId: string) => db.select().from(schema.callExtensions).where(eq(schema.callExtensions.callId, callId)).orderBy(schema.callExtensions.createdAt);
  const extensionOf = async (id: string) => (await db.select().from(schema.callExtensions).where(eq(schema.callExtensions.id, id)))[0];
  const paymentOfExtension = async (id: string) => (await db.select().from(schema.payments).where(eq(schema.payments.extensionId, id)))[0];
  const intentOf = async (payment: { stripePaymentIntentId: string | null }) => stripe().paymentIntents.retrieve(payment.stripePaymentIntentId!);
  /** A moment this many seconds before the call's end, as it stands now. */
  const beforeEnd = async (callId: string, seconds: number) => new Date((await callOf(callId)).endsAt.getTime() - seconds * 1000);
  const ask = async (callId: string, customer: Person, minutes: number, secondsLeft: number) => X.askForMoreTime({ callId, customerId: customer.id, minutes, now: await beforeEnd(callId, secondsLeft) });
  const answer = async (extensionId: string, callId: string, host: Person, accept: boolean, secondsLeft: number) => X.answerExtension({ extensionId, hostId: host.id, accept, now: await beforeEnd(callId, secondsLeft) });
  /** Everything the always-on helper does in one pass (except closing rooms), at the given moment. */
  const allJobs = async (at: Date) => {
    await runPaymentJobs(at);
    await X.closeFinishedExtensions(at);
    await runBookingJobs(at);
  };

  const made: string[] = [];
  async function person(name: string): Promise<Person> {
    const id = `ex-${RUN}-${name}`;
    const email = `extendcheck-${RUN}-${name}@example.test`;
    const stamp = new Date();
    await db.insert(schema.user).values({ id, name: `Check ${name}`, email, emailVerified: true, adultConfirmedAt: stamp, termsAcceptedAt: stamp, termsVersion: TERMS_VERSION, timeZone: "America/New_York" });
    await db.insert(schema.identityChecks).values({ userId: id, stripeSessionId: `vs_extendcheck_${randomUUID()}`, status: "verified", adult: true, verifiedName: `Check ${name}`, checkedAt: stamp });
    made.push(id);
    return { id, name: `Check ${name}`, email };
  }
  async function makeHost(p: { id: string }, price: number, breakMinutes = 5) {
    const tag = `${RUN}${p.id.slice(-5).replace(/[^a-z0-9]/gi, "")}`.toLowerCase();
    await db.insert(schema.hostProfiles).values({ userId: p.id, handle: `ex${tag}`, handleKey: `ex${tag}`, displayName: `Host ${p.id.slice(-5)}`, pricePer15Cents: price, status: "approved", usConfirmedAt: new Date() }).onConflictDoNothing();
    await db.insert(schema.hostSettings).values({ userId: p.id }).onConflictDoNothing();
    await db.insert(schema.hostCalendars).values({ userId: p.id, timeZone: "America/New_York", lengths: "15,30", noticeHours: 24, horizonWeeks: 2, breakMinutes }).onConflictDoUpdate({ target: schema.hostCalendars.userId, set: { timeZone: "America/New_York", lengths: "15,30", noticeHours: 24, horizonWeeks: 2, breakMinutes, availableUntil: null, availableSeenAt: null } });
    await db.delete(schema.weeklyHours).where(eq(schema.weeklyHours.hostId, p.id));
    await db.insert(schema.weeklyHours).values([1, 2, 3, 4, 5, 6, 7].map((weekday) => ({ hostId: p.id, weekday, startMinute: 0, endMinute: 1440 })));
  }
  /** A free 15-minute call made the way the admin test page makes one (the host's break is 1 minute). */
  const freeCall = async (host: Person, customer: Person, startsAt: Date, minutes = 15) =>
    (await B.createTestCall({ hostId: host.id, customerId: customer.id, startsAt, endsAt: new Date(startsAt.getTime() + minutes * MINUTE), pricePer15Cents: 0, freeCancelMinutes: 0 })).callId;
  /** An instant call asked for at this moment and accepted 20 seconds later: it starts at that moment (plans/151) and lasts 15 minutes. */
  /**
   * `swapTo`: the booking's saved card is replaced by this one before its hold is tried. For a card that Stripe will
   * not save without the bank's own step (which a script cannot click), and which the bank wants approved again
   * whenever it is used without its owner there.
   */
  async function instantCall(host: Person, customer: Person, at: Date, price: number, card = "pm_card_visa", swapTo?: string) {
    if (price > 0) return bookedPaidCall(host, customer, at, price, card, swapTo);
    await N.setAvailableNow({ hostId: host.id, on: true, now: at });
    const { booking } = await B.askNow({ customer, hostId: host.id, lengthMinutes: 15, requestKey: randomUUID(), agreedToCardTerms: true, seen: { pricePer15Cents: price }, now: at });
    const acceptedAt = new Date(at.getTime() + 20 * 1000);
    await db.update(schema.hostCalendars).set({ availableSeenAt: acceptedAt }).where(eq(schema.hostCalendars.userId, host.id));
    const { callId } = await B.accept({ bookingId: booking.id, hostId: host.id, now: acceptedAt });
    return { callId, bookingId: booking.id, acceptedAt, hold: "nothing_to_hold" };
  }
  /**
   * A paid call of 15 minutes whose price is held on a saved card. A call now with a host who charges holds nothing
   * (it is paid for afterwards, plans/85-call-now-pay-after.md), so this is a booked call: asked for 36 hours ahead,
   * its card saved, accepted 20 seconds later, and the helper's one try with the saved card made right then (the
   * call is less than 2 days away). `hold`: how that try went.
   *
   * Its start is her first open time at or after `at` that has 35 minutes free (the call, 10 more minutes, her
   * break), and not sooner than 25 hours from now by the real clock: Stripe dates its answer by the real clock, and
   * a hold only counts before the call's time to pay by, a day before its start. (Every journey's time is less than
   * 48 hours from now, so a card can also be confirmed by hand for it.)
   */
  async function bookedPaidCall(host: Person, customer: Person, at: Date, price: number, card: string, swapTo?: string) {
    const from = Math.max(at.getTime(), Date.now() + 25 * HOUR);
    const askedAt = new Date(from - 36 * HOUR);
    const offer = (await B.offerOf(host.id))!;
    const busy = await B.takenAsHost(db, host.id, askedAt);
    const startsAt = openStarts(B.slotInput(offer, busy, 15, askedAt)).find((open) => open.getTime() >= from && busy.every((taken) => taken.end.getTime() <= open.getTime() || taken.start.getTime() >= open.getTime() + 35 * MINUTE));
    // Later than that, the call would be accepted more than 2 days ahead and no hold would be tried at accept.
    if (!startsAt || startsAt.getTime() > from + 11 * HOUR) throw new Error("No open time for the check's paid call within 11 hours of the time asked for.");
    const { booking } = await B.askForCall({ customer, hostId: host.id, startsAt, lengthMinutes: 15, note: "", requestKey: randomUUID(), agreedToCardTerms: true, seen: { pricePer15Cents: price, freeCancelMinutes: offer.freeCancelMinutes }, now: askedAt });
    const [fresh] = await db.select().from(schema.bookings).where(eq(schema.bookings.id, booking.id));
    await stripe().setupIntents.confirm(fresh.stripeSetupIntentId!, { payment_method: card, return_url: "https://example.com/return" });
    await B.finishCardStep({ bookingId: booking.id, customerId: customer.id, now: askedAt });
    if (swapTo) {
      const kept = await stripe().paymentMethods.attach(swapTo, { customer: await stripeCustomerFor(customer) });
      await db.update(schema.bookings).set({ stripePaymentMethodId: kept.id }).where(eq(schema.bookings.id, booking.id));
    }
    const acceptedAt = new Date(askedAt.getTime() + 20 * 1000);
    const { callId } = await B.accept({ bookingId: booking.id, hostId: host.id, now: acceptedAt });
    await runBookingJobs(acceptedAt);
    const [after] = await db.select().from(schema.bookings).where(eq(schema.bookings.id, booking.id));
    const hold = (await ownPaymentOf(callId))?.status === "held" ? "held" : after.holdFailedAt ? "not_held" : "unknown";
    return { callId, bookingId: booking.id, acceptedAt, hold };
  }
  /** Adds attendance messages as if the video service had sent them, and marks the room closed at the call's end. Offsets are seconds from the call's start. */
  async function attend(callId: string, visits: Array<["host" | "customer", number, number]>) {
    const call = await callOf(callId);
    for (const [who, from, to] of visits) {
      const identity = who === "host" ? call.hostId : call.customerId;
      const session = `PA_${who}_${randomUUID().slice(0, 6)}`;
      const row = (type: string, offset: number) => ({ provider: "livekit", providerEventId: `EV_${randomUUID()}`, callId, type, roomSessionId: "RM_extendcheck", participantIdentity: identity, participantSessionId: session, providerTime: new Date(call.startsAt.getTime() + offset * 1000), payload: "{}" });
      await db.insert(schema.attendanceEvents).values([row("participant_joined", from), row("participant_left", to)]);
    }
    await db.update(schema.calls).set({ closedAt: call.safetyEndedAt ?? call.endsAt }).where(eq(schema.calls.id, callId));
  }

  const [hana] = await db.select().from(schema.user).where(eq(schema.user.email, "host@test.local"));
  // The paid host is shared with earlier runs of this script and with other check scripts, whose calls are left as
  // test data. She cannot be "available now" while a call of hers is under way (plans/61-walk-findings.md), and this
  // script leaves that rule and those calls alone. Its own times are moved instead, 5 minutes at a time, until none
  // of her calls that are still open lies over the first 35 minutes of any journey's two hours (the longest a journey
  // needs her: a call that ends 16 minutes 20 seconds in, 10 more minutes, and her 5-minute break).
  if (hana) {
    const open = await db
      .select({ startsAt: schema.calls.startsAt, endsAt: schema.calls.endsAt })
      .from(schema.calls)
      .where(and(or(eq(schema.calls.hostId, hana.id), eq(schema.calls.customerId, hana.id)), isNull(schema.calls.cancelledAt), isNull(schema.calls.safetyEndedAt), isNull(schema.calls.closedAt), gt(schema.calls.endsAt, new Date())));
    const inTheWay = () => open.some((call) => Array.from({ length: 22 }, (_, k) => slot(k).getTime()).some((from) => call.startsAt.getTime() < from + 35 * MINUTE && call.endsAt.getTime() > from));
    for (let moved = 0; inTheWay(); moved++) {
      if (moved >= 24) throw new Error("host@test.local has open test calls over every time this script could use. Mark her leftover test calls closed (closed_at), then run it again.");
      T0 += 5 * MINUTE;
    }
  }
  if (!hana) throw new Error("Run `npm run seed` first.");
  if (!(await refreshPayoutsReady(hana.id))) throw new Error("Set up payouts for host@test.local on the Hosting page first.");
  const [hanaProfileBefore] = await db.select().from(schema.hostProfiles).where(eq(schema.hostProfiles.userId, hana.id));
  const [hanaCalendarBefore] = await db.select().from(schema.hostCalendars).where(eq(schema.hostCalendars.userId, hana.id));
  const hanaHoursBefore = await db.select().from(schema.weeklyHours).where(eq(schema.weeklyHours.hostId, hana.id));
  if (!hanaProfileBefore) await db.insert(schema.hostProfiles).values({ userId: hana.id, handle: "hana_host", handleKey: "hanahost", displayName: "Hana Host", pricePer15Cents: 2000, status: "approved", usConfirmedAt: new Date() });
  await db.update(schema.hostProfiles).set({ pricePer15Cents: 2000, status: "approved", hidden: false }).where(eq(schema.hostProfiles.userId, hana.id));
  await makeHost(hana, 2000);
  const switchesBefore = await switches();

  try {
    const fred = await person("freehost");
    await makeHost(fred, 0, 5);

    // ----------------------------------------------------------------------
    console.log("\n1. A free call is made longer, twice");
    {
      const cust = await person("c1");
      const stranger = await person("stranger");
      const callId = await freeCall(fred, cust, slot(1));
      const booked = await callOf(callId);
      check("asking with more than 2 minutes left is refused", await refusedWith(ask(callId, cust, 10, 121), "last 2 minutes"));
      check("someone who is not on the call cannot ask", await refusedWith(ask(callId, stranger, 10, 80), "Call not found"));
      check("the host cannot ask (the customer asks, the host answers)", await refusedWith(ask(callId, fred, 10, 80), "Call not found"));
      check("fewer than 5 minutes is refused", await refusedWith(ask(callId, cust, 4, 80), "least you can add is 5"));
      check("a part of a minute is refused", await refusedWith(ask(callId, cust, 7.5, 80), "whole number"));
      check("more than 60 minutes in one request is refused", await refusedWith(ask(callId, cust, 61, 80), "up to 60"));
      check("none of those left a request behind", (await extensionsOf(callId)).length === 0);

      // Asked by someone whose bank has an open dispute: more time on a free call is no new agreement to pay.
      const asked = await whileDisputed(cust.id, fred.id, () => ask(callId, cust, 10, 80));
      const view = await X.extensionView(callId);
      check("with 1 minute 20 left the customer asks for 10 minutes; the host is asked at once", asked.state === "waiting" && view.open?.id === asked.extensionId && view.open.ready && view.open.minutes === 10 && view.open.priceCents === 0);
      check("a second request while one is waiting is refused", await refusedWith(ask(callId, cust, 5, 70), "already asked"));
      check("a stranger cannot answer", await refusedWith(answer(asked.extensionId, callId, stranger, true, 60), "Request not found"));
      check("the customer cannot answer their own request", await refusedWith(answer(asked.extensionId, callId, cust, true, 60), "Request not found"));
      check("nothing has moved yet", (await callOf(callId)).endsAt.getTime() === booked.endsAt.getTime());

      check("the host accepts with 30 seconds left", (await answer(asked.extensionId, callId, fred, true, 30)) === "accepted");
      const longer = await callOf(callId);
      const booking = await bookingOf(callId);
      check("the same call now ends 10 minutes later", longer.endsAt.getTime() === booked.endsAt.getTime() + 10 * MINUTE && longer.roomName === booked.roomName && longer.startsAt.getTime() === booked.startsAt.getTime());
      check("the booking's end and length moved with it", booking.endsAt.getTime() === longer.endsAt.getTime() && booking.lengthMinutes === 25 && booking.totalCents === 0);
      check("the host is taken until the new end plus their break; the customer until the new end plus the 2 minutes after every call", (await busyOf(callId, fred.id)).endsAt.getTime() === longer.endsAt.getTime() + booking.breakMinutes * MINUTE && (await busyOf(callId, cust.id)).endsAt.getTime() === longer.endsAt.getTime() + 2 * MINUTE);
      check("the request is on record as accepted, and a free call has no payment", (await extensionOf(asked.extensionId)).status === "accepted" && (await paymentsOfCall(callId)).length === 0);
      check("at the old end, the helper does not close the room: the call was made longer", (await closeCallIfDue(callId, new Date(booked.endsAt.getTime() + 1000))) === "not over");
      check("answering again changes nothing", await refusedWith(X.answerExtension({ extensionId: asked.extensionId, hostId: fred.id, accept: false, now: new Date(booked.endsAt.getTime() - 20_000) }), "no longer waiting"));
      check("the customer cannot ask again until the last 2 minutes of the longer call", await refusedWith(ask(callId, cust, 5, 121), "last 2 minutes"));

      // (With exactly 2 minutes left asking is open: the new opening, end to end.)
      const again = await ask(callId, cust, 5, 120);
      await answer(again.extensionId, callId, fred, true, 20);
      check("near the new end the call is made longer again, by 5 minutes", (await callOf(callId)).endsAt.getTime() === booked.endsAt.getTime() + 15 * MINUTE && (await bookingOf(callId)).lengthMinutes === 30);
    }

    // ----------------------------------------------------------------------
    console.log("\n2. Declined, not answered, too late, and how often one can ask");
    let finishedCallId: string;
    {
      const cust = await person("c2");
      const callId = await freeCall(fred, cust, slot(2));
      finishedCallId = callId;
      const booked = await callOf(callId);
      const first = await ask(callId, cust, 5, 80);
      check("the host declines", (await answer(first.extensionId, callId, fred, false, 70)) === "declined");
      const view = await X.extensionView(callId);
      check("the request is on record as declined and the call ends as booked", view.open === null && view.last?.status === "declined" && (await callOf(callId)).endsAt.getTime() === booked.endsAt.getTime());
      check("a declined request can never be accepted afterwards", await refusedWith(answer(first.extensionId, callId, fred, true, 65), "no longer waiting"));

      const second = await ask(callId, cust, 5, 60);
      check("after a no, the customer may ask again", second.state === "waiting");
      check("with 5 seconds left it is too late for the host to accept", await refusedWith(answer(second.extensionId, callId, fred, true, 5), "too late"));
      await X.closeFinishedExtensions(new Date(booked.endsAt.getTime() + 1000));
      check("a request nobody answered ends with the call", (await extensionOf(second.extensionId)).status === "ran_out" && (await callOf(callId)).endsAt.getTime() === booked.endsAt.getTime());
      check("one that ran out can never be accepted, even by a clock that says there is time", await refusedWith(answer(second.extensionId, callId, fred, true, 30), "no longer waiting"));

      const cust3 = await person("c3");
      const other = await freeCall(fred, cust3, slot(3));
      check("with 15 seconds left it is too late to ask", await refusedWith(ask(other, cust3, 5, 15), "too late"));
      check("after the end nothing can be asked", await refusedWith(ask(other, cust3, 5, -5), "ended"));
      const race = await Promise.allSettled([ask(other, cust3, 5, 80), ask(other, cust3, 10, 80)]);
      const open = (await extensionsOf(other)).filter((e) => e.status === "open");
      check("two requests at the same moment: one is taken, the other refused", race.filter((r) => r.status === "fulfilled").length === 1 && open.length === 1);
      await answer(open[0].id, other, fred, false, 78);
      for (let n = 2; n <= 5; n++) {
        const next = await ask(other, cust3, 5, 78 - n);
        await answer(next.extensionId, other, fred, false, 78 - n);
      }
      check("a call can have 5 requests, and the sixth is refused", (await extensionsOf(other)).length === 5 && (await refusedWith(ask(other, cust3, 5, 60), "as often as one call allows")));
    }

    // ----------------------------------------------------------------------
    console.log("\n3. Only as much as fits before the next thing either person has");
    {
      const cust = await person("c4");
      const otherCust = await person("c5");
      const { callId } = await instantCall(fred, cust, slot(4), 0);
      const call = await callOf(callId);
      check("the break fixed on the booking is the host's 5 minutes", (await bookingOf(callId)).breakMinutes === 5);
      check("with nothing coming up, 60 minutes fit", (await X.addTimeChoices(call)).fits === 60);
      // The host has another call 12 minutes after this one ends.
      await freeCall(fred, otherCust, new Date(call.endsAt.getTime() + 12 * MINUTE));
      check("the host's next call is 12 minutes later: 7 minutes fit, leaving the 5-minute break", (await X.addTimeChoices(call)).fits === 7);
      check("asking for 10 is refused", await refusedWith(ask(callId, cust, 10, 80), "up to 7"));
      // The customer has a call with someone else 8 minutes after this one ends.
      const otherHost = await person("h2");
      await freeCall(otherHost, cust, new Date(call.endsAt.getTime() + 8 * MINUTE));
      check("the customer's own next call is 8 minutes later: 6 minutes fit, leaving the 2 minutes after every call", (await X.addTimeChoices(call)).fits === 6);
      check("asking for 7 is refused", await refusedWith(ask(callId, cust, 7, 80), "up to 6"));
      const asked = await ask(callId, cust, 6, 80);
      await answer(asked.extensionId, callId, fred, true, 40);
      check("exactly what fits can be added, up to 2 minutes before the customer's next call", (await callOf(callId)).endsAt.getTime() === call.endsAt.getTime() + 6 * MINUTE);
      check("now nothing more fits, and asking says so", (await X.addTimeChoices(await callOf(callId))).fits === 0 && (await refusedWith(ask(callId, cust, 5, 60), "no room")));

      // The time is free when the customer asks, and taken by another call at the moment the host accepts.
      const cust6 = await person("c6");
      const cust7 = await person("c7");
      const second = await freeCall(fred, cust6, slot(5));
      const secondCall = await callOf(second);
      const waiting = await ask(second, cust6, 10, 80);
      const both = await Promise.allSettled([answer(waiting.extensionId, second, fred, true, 40), freeCall(fred, cust7, new Date(secondCall.endsAt.getTime() + 5 * MINUTE))]);
      const accepted = both[0].status === "fulfilled";
      const extension = await extensionOf(waiting.extensionId);
      const end = (await callOf(second)).endsAt.getTime();
      check(
        "more time and another call for the same minutes at the same moment: exactly one of the two goes through",
        (both[0].status === "fulfilled") !== (both[1].status === "fulfilled") &&
          (accepted ? extension.status === "accepted" && end === secondCall.endsAt.getTime() + 10 * MINUTE : extension.status === "failed" && end === secondCall.endsAt.getTime()),
        `${both[0].status} ${both[1].status} ${extension.status}`,
      );

      // Somebody else's waiting request for the host, in the minutes the longer call will take.
      const cust8 = await person("c8");
      const cust9 = await person("c9");
      const third = await freeCall(fred, cust8, slot(6));
      const thirdCall = await callOf(third);
      const [inTheWay] = await db
        .insert(schema.bookings)
        .values({ hostId: fred.id, customerId: cust9.id, startsAt: new Date(thirdCall.endsAt.getTime() + 3 * MINUTE), endsAt: new Date(thirdCall.endsAt.getTime() + 18 * MINUTE), lengthMinutes: 15, breakMinutes: 5, pricePer15Cents: 0, totalCents: 0, freeCancelMinutes: 0, stage: "waiting", requestKey: randomUUID(), requestedAt: new Date(), respondBy: thirdCall.endsAt })
        .returning();
      await db.insert(schema.busyEntries).values({ bookingId: inTheWay.id, userId: cust9.id, startsAt: inTheWay.startsAt, endsAt: inTheWay.endsAt });
      // The customer of this call is asked for a call herself, as a host, in those same minutes (plans/42).
      const cust10 = await person("c42");
      const [toTheCustomer] = await db
        .insert(schema.bookings)
        .values({ hostId: cust8.id, customerId: cust10.id, startsAt: new Date(thirdCall.endsAt.getTime() + 3 * MINUTE), endsAt: new Date(thirdCall.endsAt.getTime() + 18 * MINUTE), lengthMinutes: 15, breakMinutes: 5, pricePer15Cents: 0, totalCents: 0, freeCancelMinutes: 0, stage: "waiting", requestKey: randomUUID(), requestedAt: new Date(), respondBy: new Date(Date.now() + 24 * HOUR) })
        .returning();
      await db.insert(schema.busyEntries).values({ bookingId: toTheCustomer.id, userId: cust10.id, startsAt: toTheCustomer.startsAt, endsAt: toTheCustomer.endsAt });
      const more = await ask(third, cust8, 10, 80);
      await answer(more.extensionId, third, fred, true, 40);
      const [passed] = await db.select().from(schema.bookings).where(eq(schema.bookings.id, inTheWay.id));
      // Nothing ends by itself (plans/135-a-clashing-request-stays.md): both stay, without Accept.
      const { requestsWithTimeTaken } = await import("../src/lib/booking/bookings");
      const noAccept = await requestsWithTimeTaken([inTheWay.id, toTheCustomer.id]);
      check("a waiting request of someone else for those minutes stays, without Accept, as when the host accepts any call", passed.stage === "waiting" && noAccept.has(inTheWay.id));
      const [own] = await db.select().from(schema.bookings).where(eq(schema.bookings.id, toTheCustomer.id));
      check(
        "a request to the customer herself, as a host, for those minutes stays too, without Accept",
        own.stage === "waiting" && noAccept.has(toTheCustomer.id),
        `${own.stage} ${own.endedReason}`,
      );
    }

    // ----------------------------------------------------------------------
    console.log("\n4. When time cannot be added at all");
    {
      const cust = await person("c10");
      const callId = await freeCall(fred, cust, slot(7));
      await setSwitches({ ...switchesBefore, joiningOff: true });
      check("while the founder has switched joining off, nobody can ask", await refusedWith(ask(callId, cust, 5, 80), `paused across ${APP_NAME}`));
      await setSwitches(switchesBefore);
      await db.insert(schema.blocks).values({ blockerId: cust.id, blockedId: fred.id });
      check("after either person blocks the other, nobody can ask", await refusedWith(ask(callId, cust, 5, 80), "can no longer be added"));
      await db.delete(schema.blocks).where(and(eq(schema.blocks.blockerId, cust.id), eq(schema.blocks.blockedId, fred.id)));
      const asked = await ask(callId, cust, 5, 80);
      await db.update(schema.user).set({ pausedAt: new Date() }).where(eq(schema.user.id, cust.id));
      check("a request of a customer who was paused meanwhile cannot be accepted", await refusedWith(answer(asked.extensionId, callId, fred, true, 60), "can no longer be added"));
      await db.update(schema.user).set({ pausedAt: null }).where(eq(schema.user.id, cust.id));

      const stoppedAt = await beforeEnd(callId, 50);
      await cameEarly(await callOf(callId));
      await endCallNow({ call: await callOf(callId), by: cust.id, now: stoppedAt });
      check("the call is ended with \"End call now\" while the request waits", (await callOf(callId)).safetyEndedAt !== null && ((await callOf(callId)).endedNowBy ?? "").startsWith("customer"));
      check("the request can no longer be accepted", await refusedWith(answer(asked.extensionId, callId, fred, true, 40), "ended"));
      await X.closeFinishedExtensions(stoppedAt);
      check("and it is closed by the helper", (await extensionOf(asked.extensionId)).status === "ran_out");
      check("nothing more can be asked on a stopped call", await refusedWith(ask(callId, cust, 5, 45), "ended"));
    }

    // ----------------------------------------------------------------------
    console.log("\n5. The room closes at the booked end");
    {
      const call = await callOf(finishedCallId);
      check("a second before the end the helper leaves the room alone", (await closeCallIfDue(call.id, new Date(call.endsAt.getTime() - 1000))) === "not over");
      const closed = await closeCallIfDue(call.id, call.endsAt).catch((error) => `error: ${error?.message}`);
      check("at the booked end, not a minute later, the helper closes it", closed === "closed" && (await callOf(call.id)).closedAt !== null, String(closed));
    }

    // ----------------------------------------------------------------------
    console.log("\n6. A paid call is made longer: two holds, two charges, each for its own minutes");
    {
      const cust = await person("p1");
      const { callId, bookingId, acceptedAt, hold } = await instantCall(hana, cust, slot(8), 2000);
      const booked = await callOf(callId);
      const own = async () => (await ownPaymentOf(callId))!;
      check("the call's own payment is held on the saved card: $20.00 for 15 minutes", hold === "held" && (await own()).status === "held" && (await own()).bookedCents === 2000);
      check("it pays for the booked time and nothing else", (await own()).coversFrom.getTime() === booked.startsAt.getTime() && (await own()).coversUntil.getTime() === booked.endsAt.getTime() && (await own()).extensionId === null);
      await runBookingJobs(acceptedAt);
      const savedCard = (await bookingOf(callId)).stripePaymentMethodId;
      check("the saved card is kept while the call is still to come", savedCard !== null);

      check("a customer whose bank has an open dispute cannot add paid time, and is told why; no request is written", /Your bank has an open dispute/.test((await refusalWhileDisputed(cust.id, hana.id, () => ask(callId, cust, 10, 80))) ?? "") && (await extensionsOf(callId)).length === 0);
      const asked = await ask(callId, cust, 10, 80);
      const extra = async () => paymentOfExtension(asked.extensionId);
      check("the customer asks for 10 more minutes: $13.33 is held before the host is asked", asked.state === "waiting" && (await extra()).status === "held" && (await extra()).bookedCents === 1333 && (await X.extensionView(callId)).open?.ready === true);
      check("it is a payment of its own, for exactly the extra minutes, on the call's own terms", (await extra()).callId === callId && (await extra()).coversFrom.getTime() === booked.endsAt.getTime() && (await extra()).coversUntil.getTime() === booked.endsAt.getTime() + 10 * MINUTE && (await extra()).pricePer15Cents === 2000 && (await extra()).feeFixedCents === 30 && (await extra()).feePercentBps === 490);
      const [ownIntent, extraIntent] = [await intentOf(await own()), await intentOf(await extra())];
      check("Stripe holds $20.00 and, separately, $13.33, on the same card", ownIntent.status === "requires_capture" && ownIntent.amount_capturable === 2000 && extraIntent.status === "requires_capture" && extraIntent.amount_capturable === 1333 && extraIntent.payment_method === ownIntent.payment_method && extraIntent.payment_method === savedCard);
      check("the call still has exactly one payment of its own", (await paymentsOfCall(callId)).filter((p) => p.extensionId === null).length === 1 && (await paymentsOfCall(callId)).length === 2);
      const second = await db.transaction((tx) => tx.insert(schema.payments).values({ callId, coversFrom: booked.startsAt, coversUntil: booked.endsAt, pricePer15Cents: 2000, bookedCents: 2000, feePercentBps: 490, feeFixedCents: 30, feeForeignCardBps: 150 })).then(() => "allowed", () => "refused");
      check("the database refuses a second own payment for a call", second === "refused");

      // The dangerous moment: the extra hold is still on its way (our record says "not paid yet"), the
      // booking's own pay-by time is long past, and every helper job runs.
      const during = await beforeEnd(callId, 70);
      await db.update(schema.payments).set({ status: "awaiting_payment", heldAt: null, holdExpiresAt: null }).where(eq(schema.payments.id, (await extra()).id));
      check("until the extra hold is on record, the host is not asked and cannot accept", (await X.extensionView(callId)).open?.ready === false && (await refusedWith(answer(asked.extensionId, callId, hana, true, 60), "not in place")));
      await allJobs(during);
      await allJobs(during);
      check("with the extra money still being held, the helper's jobs leave the call alone", (await callOf(callId)).cancelledAt === null && (await bookingOf(callId)).stage === "accepted" && (await own()).status === "held" && (await extensionOf(asked.extensionId)).status === "open" && (await extra()).status === "awaiting_payment");
      await syncHold((await extra()).id, during);
      check("the hold is put on record by a check with Stripe, and the host can be asked", (await extra()).status === "held" && (await X.extensionView(callId)).open?.ready === true);
      await allJobs(during);
      check("with the request waiting for the host, the jobs leave everything alone", (await callOf(callId)).cancelledAt === null && (await own()).status === "held" && (await extra()).status === "held" && (await extensionOf(asked.extensionId)).status === "open");

      // The bank's answer to the hold was lost (its action is still written down as "started"), but the
      // hold is on record as held. The host must be able to accept. Anything else under way must stop them.
      const [letGo] = await db.insert(schema.moneyOperations).values({ paymentId: (await extra()).id, kind: "release", label: `release:${(await extra()).id}:check`, params: "{}" }).returning();
      check("while a release is under way on the extra hold, the host cannot accept", await refusedWith(answer(asked.extensionId, callId, hana, true, 45), "still being confirmed"));
      await db.delete(schema.moneyOperations).where(eq(schema.moneyOperations.id, letGo.id));
      await db.insert(schema.moneyOperations).values({ paymentId: (await extra()).id, kind: "hold", label: `holdcard:${(await extra()).id}:lost`, params: JSON.stringify({ intentId: (await extra()).stripePaymentIntentId, paymentMethodId: savedCard }) });
      check("the host accepts, even though the bank's answer to the hold was lost: the hold itself is on record", (await answer(asked.extensionId, callId, hana, true, 40)) === "accepted");
      const longer = await callOf(callId);
      const booking = await bookingOf(callId);
      check("the call ends 10 minutes later and the booking's total is the two prices added up", longer.endsAt.getTime() === booked.endsAt.getTime() + 10 * MINUTE && booking.lengthMinutes === 25 && booking.totalCents === 3333);
      await allJobs(new Date(longer.endsAt.getTime() - 5 * MINUTE));
      check("during the added time the jobs leave the call, both holds and the saved card alone", (await callOf(callId)).cancelledAt === null && (await own()).status === "held" && (await extra()).status === "held" && (await bookingOf(callId)).stripePaymentMethodId === savedCard);
      check("someone who drops out can get back in: the call's own hold is checked against its own minutes", paymentBlocksJoin({ payment: await own(), callEndsAt: (await own()).coversUntil, now: new Date(longer.endsAt.getTime() - 5 * MINUTE) }) === null);

      // Both were there for the booked 15 minutes; the host left 2 minutes before the new end.
      const total = (longer.endsAt.getTime() - longer.startsAt.getTime()) / 1000;
      await attend(callId, [["host", 0, total - 120], ["customer", 0, total]]);
      await settleFinishedCalls(new Date(longer.endsAt.getTime() + 5 * MINUTE));
      check("minutes after the call both charges are still on hold: the money is taken about a day later", (await own()).status === "held" && (await extra()).status === "held" && !(await own()).needsReview && !(await extra()).needsReview);
      // The two charges share one moment, counted from the call's start (added time does not move it): 24 hours and 3 minutes after it.
      await settleFinishedCalls(new Date(longer.startsAt.getTime() + 24 * HOUR + 2 * MINUTE));
      check("and a minute before that moment", (await own()).status === "held" && (await extra()).status === "held");
      await settleFinishedCalls(new Date(longer.startsAt.getTime() + 24 * HOUR + 3 * MINUTE));
      const [chargedOwn, chargedExtra] = [await own(), await extra()];
      check("the call's own payment is charged in full for its 15 minutes: $20.00", chargedOwn.status === "charged" && chargedOwn.chargedCents === 2000 && chargedOwn.frozenTogetherSeconds === 900, `${chargedOwn.status} ${chargedOwn.chargedCents}`);
      check("the extra payment is charged for the 8 of its 10 minutes both were there: $10.67", chargedExtra.status === "charged" && chargedExtra.chargedCents === 1067 && chargedExtra.frozenTogetherSeconds === 480, `${chargedExtra.status} ${chargedExtra.chargedCents}`);
      check("Stripe charged exactly those two amounts", (await intentOf(chargedOwn)).amount_received === 2000 && (await intentOf(chargedExtra)).amount_received === 1067);
      check("the usual fee applies to each: $1.28 and 82 cents", chargedOwn.originalFeeCents === 128 && chargedExtra.originalFeeCents === 82 && chargedExtra.originalHostShareCents === 985, `${chargedOwn.originalFeeCents} ${chargedExtra.originalFeeCents}`);
      await runBookingJobs(new Date(longer.endsAt.getTime() + 3 * MINUTE));
      const card = await stripe().paymentMethods.retrieve(savedCard!);
      // The card was typed under the wording that says it is kept (plans/121-saved-cards.md): it is one of his cards now, not a card of this call only.
      check("once the call is over, the booking forgets the card; the card stays in his cards and at Stripe", (await bookingOf(callId)).stripePaymentMethodId === null && card.customer !== null && (await inCards(savedCard!)), `${card.customer}`);
      void bookingId;

      // Refunds name their payment.
      const otherHostCall = await freeCall(fred, await person("p1x"), slot(9));
      const allowed = await paymentToRefund({ callId, paymentId: chargedExtra.id, userId: hana.id, adminLogin: false });
      check("the host may refund the extra payment of their own call", typeof allowed === "object" && allowed.decidedAs === "host" && allowed.payment.id === chargedExtra.id);
      check("another host cannot refund it by naming it with a call of their own", (await paymentToRefund({ callId: otherHostCall, paymentId: chargedExtra.id, userId: fred.id, adminLogin: false })) === "not_found");
      check("nor by naming the real call", (await paymentToRefund({ callId, paymentId: chargedExtra.id, userId: fred.id, adminLogin: false })) === "not_allowed");
      check("the customer cannot refund themselves", (await paymentToRefund({ callId, paymentId: chargedExtra.id, userId: cust.id, adminLogin: false })) === "not_allowed");
      const asAdmin = await paymentToRefund({ callId, paymentId: chargedOwn.id, userId: fred.id, adminLogin: true });
      check("the founder may refund any payment of a call", typeof asAdmin === "object" && asAdmin.decidedAs === "admin");
      await refundPayment({ paymentId: chargedExtra.id, amountCents: 500, decidedBy: hana.id, decidedAs: "host", reason: "check" });
      check("a refund of the extra payment leaves the call's own payment untouched", (await extra()).refundedCents === 500 && (await own()).refundedCents === 0);

      // Each charge has its own date, both counted from the same end of the call (the later one, after the added time).
      const readyFrom = (await own()).transferDueAt!;
      check("both shares are ready 24 hours after the end of the longer call (nobody asked for a refund)", readyFrom.getTime() === longer.endsAt.getTime() + 24 * HOUR && (await extra()).transferDueAt?.getTime() === readyFrom.getTime(), readyFrom.toISOString());
      check("nothing is sent until the host collects", (await own()).transferStatus === "not_due" && (await extra()).transferStatus === "not_due" && (await stripe().transfers.list({ transfer_group: callId, limit: 10 })).data.length === 0);
      const collectionId = randomUUID();
      await collectEarnings({ collectionId, hostId: hana.id, startedBy: hana.id, now: readyFrom });
      // The test host may have many older shares waiting too; the helper finishes whatever one press did not get to.
      await reconcileOperations(new Date(Date.now() + 5 * MINUTE));
      const [paidOwn, paidExtra] = [await own(), await extra()];
      const transfers = (await stripe().transfers.list({ transfer_group: callId, limit: 10 })).data;
      const taken = await db.select().from(schema.collectionItems).where(eq(schema.collectionItems.collectionId, collectionId));
      check("one collection takes both, with one transfer each", paidOwn.transferStatus === "sent" && paidExtra.transferStatus === "sent" && transfers.length === 2 && [paidOwn.id, paidExtra.id].every((id) => taken.some((item) => item.paymentId === id)), `${paidOwn.transferStatus} ${paidExtra.transferStatus} ${transfers.length}`);
      // The extra payment: $10.67 less the $5.00 refund = $5.67 paid; the host's share shrinks in proportion (985 × 567 / 1067 = 523).
      check("each share is what that payment earned, less any payout fee it carried", (paidOwn.transferCents ?? 0) + (paidOwn.payoutFeeCents ?? 0) === 1872 && (paidExtra.transferCents ?? 0) + (paidExtra.payoutFeeCents ?? 0) === 523, `${paidOwn.transferCents}+${paidOwn.payoutFeeCents} ${paidExtra.transferCents}+${paidExtra.payoutFeeCents}`);
      // What was really taken is what the payments themselves record (a share Stripe refused records no charge).
      const reallyTaken = (await db.select({ fee: schema.payments.payoutFeeCents }).from(schema.payments).where(inArray(schema.payments.id, taken.map((item) => item.paymentId)))).reduce((sum, row) => sum + (row.fee ?? 0), 0);
      check("the payout fee is written down once for the whole collection, and never taken twice", taken.reduce((sum, item) => sum + item.payoutFeeCents, 0) === 25 && reallyTaken <= 25, String(reallyTaken));
      // That press was at a pretend time, days ahead. Move it into the past, so the test host can collect in the app today.
      await db.update(schema.collections).set({ acceptedAt: new Date(Date.now() - 48 * HOUR) }).where(eq(schema.collections.id, collectionId));
    }

    // ----------------------------------------------------------------------
    console.log("\n7. A request that was declined and one that was accepted, for the same minutes");
    {
      const cust = await person("p2");
      const { callId } = await instantCall(hana, cust, slot(10), 2000);
      const first = await ask(callId, cust, 5, 85);
      const firstPayment = async () => paymentOfExtension(first.extensionId);
      check("$6.67 is held for 5 more minutes", (await firstPayment()).status === "held" && (await firstPayment()).bookedCents === 667);
      // The host says no, and the hold is slow to let go: marked declined, still held.
      await db.update(schema.callExtensions).set({ status: "declined", endedReason: "declined by the host", decidedAt: new Date() }).where(eq(schema.callExtensions.id, first.extensionId));
      const refused = await capturePayment({ paymentId: (await firstPayment()).id, amountCents: 667, reason: "attendance", frozen: null, callEndsAt: (await callOf(callId)).endsAt }).catch((e) => e);
      check("a declined request cannot be charged, even while its hold is still there", refused instanceof MoneyError && refused.message.includes("not accepted") && (await firstPayment()).status === "held", refused?.message);

      const second = await ask(callId, cust, 5, 70);
      await answer(second.extensionId, callId, hana, true, 50);
      const call = await callOf(callId);
      const total = (call.endsAt.getTime() - call.startsAt.getTime()) / 1000;
      await attend(callId, [["host", 0, total], ["customer", 0, total]]);
      // The charge after the call (a day later) runs before anything has let the declined hold go.
      await settleFinishedCalls(new Date(call.endsAt.getTime() + 24 * HOUR + 10 * MINUTE));
      const accepted = await paymentOfExtension(second.extensionId);
      check("after the call, only the accepted request is charged for those minutes", accepted.status === "charged" && accepted.chargedCents === 667 && (await firstPayment()).status === "held" && (await firstPayment()).chargedCents === null, `${accepted.status} ${(await firstPayment()).status}`);
      await X.closeFinishedExtensions(new Date(call.endsAt.getTime() + 5 * MINUTE));
      check("and the helper lets the declined one's hold go", (await firstPayment()).status === "closed_uncharged" && (await intentOf(await firstPayment())).status === "canceled");
      const all = await paymentsOfCall(callId);
      check("in all the customer paid the booked price plus one extension: $26.67", all.reduce((sum, p) => sum + (p.chargedCents ?? 0), 0) === 2667);
    }

    // ----------------------------------------------------------------------
    console.log("\n8. No, a refused card, a late hold, and a race with the end");
    {
      const cust = await person("p3");
      const { callId } = await instantCall(hana, cust, slot(12), 2000);
      const booked = await callOf(callId);
      const own = async () => (await ownPaymentOf(callId))!;

      const first = await ask(callId, cust, 5, 85);
      await answer(first.extensionId, callId, hana, false, 80);
      const declined = await paymentOfExtension(first.extensionId);
      check("the host declines: the extra hold is cancelled at Stripe and nothing is charged", declined.status === "closed_uncharged" && (await intentOf(declined)).status === "canceled");
      check("the call's own hold is untouched", (await own()).status === "held" && (await intentOf(await own())).amount_capturable === 2000 && (await callOf(callId)).endsAt.getTime() === booked.endsAt.getTime());

      // A card the bank refuses when it is used (saving it works).
      const [known] = await db.select().from(schema.stripeCustomers).where(eq(schema.stripeCustomers.userId, cust.id));
      const badCard = await stripe().paymentMethods.attach("pm_card_chargeCustomerFail", { customer: known.stripeCustomerId });
      const refusedCard = await X.askForMoreTime({ callId, customerId: cust.id, minutes: 5, now: await beforeEnd(callId, 75) }, async () => badCard.id).then(() => null, (e) => e);
      const failed = (await extensionsOf(callId))[1];
      const failedPayment = await paymentOfExtension(failed.id);
      check("the bank refuses the card: the customer is told, and the request ends at once", refusedCard instanceof ExtendError && refusedCard.message.includes("could not be used") && failed.status === "failed", refusedCard?.message);
      check("nothing is left held for it, and the call ends as booked", failedPayment.status === "closed_uncharged" && (await intentOf(failedPayment)).status === "canceled" && (await callOf(callId)).endsAt.getTime() === booked.endsAt.getTime());
      await stripe().paymentMethods.detach(badCard.id);

      // A hold that lands after its request has ended.
      const third = await ask(callId, cust, 5, 70);
      const late = async () => paymentOfExtension(third.extensionId);
      await db.update(schema.payments).set({ status: "awaiting_payment", heldAt: null, holdExpiresAt: null }).where(eq(schema.payments.id, (await late()).id));
      await db.update(schema.callExtensions).set({ status: "ran_out", decidedAt: new Date() }).where(eq(schema.callExtensions.id, third.extensionId));
      await syncHold((await late()).id, await beforeEnd(callId, 60));
      check("a hold that lands after its request ended does not count", (await late()).status === "awaiting_payment" && (await intentOf(await late())).status === "requires_capture");
      await X.closeFinishedExtensions(await beforeEnd(callId, 60));
      check("and the helper lets it go", (await late()).status === "closed_uncharged" && (await intentOf(await late())).status === "canceled");

      // The host accepts at the very moment the helper finds the call over.
      const fourth = await ask(callId, cust, 5, 50);
      const race = await Promise.allSettled([answer(fourth.extensionId, callId, hana, true, 10), X.closeFinishedExtensions(new Date(booked.endsAt.getTime() + 1000))]);
      await X.closeFinishedExtensions(await beforeEnd(callId, 10));
      const ended = await extensionOf(fourth.extensionId);
      const racePayment = await paymentOfExtension(fourth.extensionId);
      const end = (await callOf(callId)).endsAt.getTime();
      check(
        "accepting at the same moment the request runs out: either it is accepted and its hold kept, or it ran out and its hold was let go",
        (ended.status === "accepted" && race[0].status === "fulfilled" && end === booked.endsAt.getTime() + 5 * MINUTE && racePayment.status === "held") ||
          (ended.status === "ran_out" && race[0].status === "rejected" && end === booked.endsAt.getTime() && racePayment.status === "closed_uncharged"),
        `${ended.status} ${race[0].status} ${racePayment.status}`,
      );
      await releasePayment({ paymentId: (await own()).id, note: "Released by the check." });
      if (racePayment.status === "held") await db.update(schema.callExtensions).set({ status: "ran_out" }).where(eq(schema.callExtensions.id, fourth.extensionId));
      await X.closeFinishedExtensions(new Date(end + 1000));
    }

    // ----------------------------------------------------------------------
    console.log("\n9. The saved card cannot be held, the customer pays by hand: the card typed in is kept for the call (plans/64-a-card-typed-in-again-is-kept.md)");
    {
      // What the iPhone walk found: the card saved with the request cannot be held, so the customer types a card on the call's page.
      const cust = await person("p4");
      const { callId, hold } = await instantCall(hana, cust, slot(14), 2000, "pm_card_chargeCustomerFail");
      const booked = await callOf(callId);
      const own = async () => (await ownPaymentOf(callId))!;
      const tried = await bookingOf(callId);
      const first = tried.stripePaymentMethodId!;
      check("the saved card could not be held: the call waits for the customer to pay by hand", hold === "not_held" && (await own()).status === "awaiting_payment" && Boolean(first) && tried.holdFailedAt !== null);

      // The order: first the saved card's own try, then the card form. (The try is pretended not to have been made yet.)
      await db.update(schema.bookings).set({ holdTriedAt: null, holdFailedAt: null }).where(eq(schema.bookings.id, tried.id));
      const early = await startHold({ payment: await own(), call: booked, customer: cust, now: new Date() }).catch((e) => e);
      check("while the saved card's try is still to come, no card form is handed out, and the hold is not marked", early instanceof MoneyError && early.message.includes("tried first") && (await intentOf(await own())).setup_future_usage === null, early?.message);
      await db.update(schema.bookings).set({ holdTriedAt: tried.holdTriedAt, holdFailedAt: tried.holdFailedAt }).where(eq(schema.bookings.id, tried.id));

      // (Read before the pay step: it changes the hold, and Stripe then forgets its answer to the last try.)
      const refusal = (await intentOf(await own())).last_payment_error;
      const form = await startHold({ payment: await own(), call: booked, customer: cust, now: new Date() });
      check("after the try, the card form is handed out, on a hold that tells Stripe to keep the card that pays it", "clientSecret" in form && (await intentOf(await own())).setup_future_usage === "off_session");
      // A card the bank refused is not a card that only needs approving (plans/65-approve-with-the-saved-card.md).
      const again9 = await startHold({ payment: await own(), call: booked, customer: cust, now: new Date() });
      check("the saved card was refused outright, so it is not offered for approval, now or when asked again: only the card form", refusal?.code === "card_declined" && refusal.decline_code !== "authentication_required" && "clientSecret" in form && !("approve" in form) && "clientSecret" in again9 && !("approve" in again9), `${refusal?.code} ${refusal?.decline_code}`);
      await stripe().paymentIntents.confirm((await own()).stripePaymentIntentId!, { payment_method: "pm_card_visa", return_url: "https://example.com/return" });
      await syncHold((await own()).id, new Date());
      check("the money for the call is held on the card that was typed in", (await own()).status === "held");
      const typed = (await intentOf(await own())).payment_method as string;
      const [known] = await db.select().from(schema.stripeCustomers).where(eq(schema.stripeCustomers.userId, cust.id));
      const lineOf = async (card: string) => (await db.select().from(schema.bookingCards).where(eq(schema.bookingCards.stripePaymentMethodId, card)))[0];
      const keptAtStripe = async (card: string) => (await stripe().paymentMethods.retrieve(card)).customer === known.stripeCustomerId;
      check("it is another card than the saved one, and Stripe keeps both for this customer", typed !== first && (await keptAtStripe(typed)) && (await keptAtStripe(first)));
      check("the typed card is written down as the booking's card, and remembered as a booking's", (await bookingOf(callId)).stripePaymentMethodId === typed && (await lineOf(typed))?.bookingId === tried.id && (await lineOf(typed))?.removedAt === null);

      const asked = await ask(callId, cust, 5, 80);
      const extra = async () => paymentOfExtension(asked.extensionId);
      check("more time can be added: its price is held before the host is asked", asked.state === "waiting" && (await extra()).status === "held" && (await extra()).bookedCents === extensionPriceCents(2000, 5) && (await X.extensionView(callId)).open?.ready === true, `${asked.state} ${(await extra()).status} ${(await extra()).bookedCents}`);
      const [ownIntent, extraIntent] = [await intentOf(await own()), await intentOf(await extra())];
      check("Stripe holds both amounts on the typed card, not on the first one", ownIntent.status === "requires_capture" && extraIntent.status === "requires_capture" && ownIntent.payment_method === typed && extraIntent.payment_method === typed && extraIntent.amount_capturable === extensionPriceCents(2000, 5));
      check("the host says yes, and the call is 5 minutes longer", (await answer(asked.extensionId, callId, hana, true, 40)) === "accepted" && (await callOf(callId)).endsAt.getTime() === booked.endsAt.getTime() + 5 * MINUTE);
      await runBookingJobs(new Date((await callOf(callId)).endsAt.getTime() - MINUTE));
      check("during the call the helper leaves both cards alone", (await bookingOf(callId)).stripePaymentMethodId === typed && (await keptAtStripe(typed)) && (await keptAtStripe(first)));
      await runBookingJobs(new Date((await callOf(callId)).endsAt.getTime() + 3 * MINUTE));
      const after = await bookingOf(callId);
      const [typedCard, firstCard, typedLine, firstLine] = [await stripe().paymentMethods.retrieve(typed), await stripe().paymentMethods.retrieve(first), await lineOf(typed), await lineOf(first)];
      // The card typed in by hand to pay is a card of this call only, and goes. The one saved when the call was asked
      // for is one of his cards since plans/121-saved-cards.md, and stays.
      check("once the call is over, the card typed in by hand is removed from Stripe; the one saved with the request stays in his cards and at Stripe", typedCard.customer === null && firstCard.customer !== null && (await inCards(first)), `${typedCard.customer} ${firstCard.customer}`);
      check("the booking names no card any more; both stay remembered as a booking's, and only the typed one as removed", after.stripePaymentMethodId === null && after.stripeSetupIntentId === null && typedLine != null && typedLine.removedAt !== null && firstLine != null && firstLine.removedAt === null);
      check("the two holds are untouched by that", (await own()).status === "held" && (await extra()).status === "held");
      await db.update(schema.callExtensions).set({ status: "ran_out" }).where(eq(schema.callExtensions.id, asked.extensionId));
      await X.closeFinishedExtensions(new Date((await callOf(callId)).endsAt.getTime() + 3 * MINUTE));
      await releasePayment({ paymentId: (await own()).id, note: "Released by the check." });

      // A booking made under the earlier wording ("for this booking only"): its card goes as soon as the money is held.
      const old = await person("p5");
      const made5 = await instantCall(hana, old, slot(16), 2000);
      await db.update(schema.bookings).set({ cardConsentVersion: "2026-11-a" }).where(eq(schema.bookings.id, made5.bookingId));
      // Under that wording a card never joined anyone's cards (plans/121-saved-cards.md). This one did, only because
      // the script made the booking under today's wording first: so it is taken out of his cards again here.
      await db.delete(schema.savedCards).where(eq(schema.savedCards.userId, old.id));
      await runBookingJobs(made5.acceptedAt);
      check("a booking made under the earlier wording loses its saved card once the money is held, as its customer was told", (await bookingOf(made5.callId)).stripePaymentMethodId === null);
      check("so more time cannot be added to that call", await refusedWith(ask(made5.callId, old, 5, 80), "was not saved"));
      await releasePayment({ paymentId: (await ownPaymentOf(made5.callId))!.id, note: "Released by the check." });
    }

    // ----------------------------------------------------------------------
    console.log("\n9b. The saved card only needs the bank's approval: it is offered for approval, and no card is typed again (plans/65-approve-with-the-saved-card.md)");
    {
      // Stripe's test card 4000 0027 6000 3184: the bank wants its owner to approve every payment.
      const cust = await person("p4b");
      const { callId, hold } = await instantCall(hana, cust, slot(17), 2000, "pm_card_visa", "pm_card_authenticationRequired");
      const booked = await callOf(callId);
      const own = async () => (await ownPaymentOf(callId))!;
      const tried = await bookingOf(callId);
      const saved = tried.stripePaymentMethodId!;
      const after = await intentOf(await own());
      check("the bank wants the cardholder to approve: nothing is held, and the call waits for the customer", hold === "not_held" && (await own()).status === "awaiting_payment" && tried.holdFailedAt !== null);
      check(
        "Stripe left the hold waiting, with that answer and that card written on it",
        (after.status === "requires_payment_method" && (after.last_payment_error?.code === "authentication_required" || after.last_payment_error?.decline_code === "authentication_required") && after.last_payment_error.payment_method?.id === saved) || (after.status === "requires_action" && after.payment_method === saved),
        `${after.status} ${after.last_payment_error?.code} ${after.last_payment_error?.decline_code}`,
      );

      // The order of plans/64 holds for the approval too: nothing is handed out before the saved card's own try is over.
      await db.update(schema.bookings).set({ holdTriedAt: null, holdFailedAt: null }).where(eq(schema.bookings.id, tried.id));
      const early = await startPaymentFor(cust, callId, new Date());
      check("while the saved card's try is still to come, neither the approval nor the card form is handed out", "refused" in early && early.refused.wait === true && !JSON.stringify(early).includes(saved), JSON.stringify(early).slice(0, 120));
      await db.update(schema.bookings).set({ holdTriedAt: tried.holdTriedAt, holdFailedAt: tried.holdFailedAt }).where(eq(schema.bookings.id, tried.id));

      const step = await startHold({ payment: await own(), call: booked, customer: cust, now: new Date() });
      const offer = "approve" in step ? step.approve : undefined;
      check("after the try, the saved card is offered for approval: the booking's own card, by its brand and last 4 digits", offer?.paymentMethodId === saved && offer.brand === "visa" && offer.last4 === "3184" && Object.keys(offer).sort().join() === "brand,last4,paymentMethodId", JSON.stringify(offer));
      const marked = await intentOf(await own());
      check("on the same hold, with its secret, and marked so that Stripe keeps the card as before", "clientSecret" in step && step.clientSecret === marked.client_secret && marked.id === after.id && marked.setup_future_usage === "off_session");
      // Marking the hold made Stripe forget its answer to the try. What it said was noted on the hold in that same change.
      check("Stripe has forgotten its answer by now, and the hold carries the note that this card waits for approval", !marked.last_payment_error && marked.metadata.approveCard === saved && marked.metadata.paymentId === (await own()).id, `${marked.last_payment_error?.code} ${JSON.stringify(marked.metadata)}`);

      // What the website's address and the app's address both hand out (the one function behind them). It is the
      // second request for this hold, as when the page is loaded again or the app's second button is pressed.
      const door = await startPaymentFor(cust, callId, new Date());
      const said = "approve" in door ? door.approve : undefined;
      check(
        "asked again, the website and the app are still handed which card in words, one button to approve, and the way to the card form",
        "clientSecret" in door && door.clientSecret === marked.client_secret && said?.paymentMethodId === saved && said.words === "Your bank wants you to approve this hold yourself. Your saved card: Visa ending 3184." && said.button === "Approve with my bank" && said.otherCard === "Use a different card",
        JSON.stringify(said),
      );
      check("of the card, nothing but its brand and last 4 digits: no number, no month, no year", !/[0-9]{5,}/.test(JSON.stringify(said).replace(saved, "")) && !JSON.stringify(door).includes("exp_"));

      // The press on "Approve with my bank", as far as a script can go: the same hold is confirmed with the saved
      // card, the customer being there. Stripe then waits for the bank's own step, which only a person can take.
      const begun = await stripe().paymentIntents.confirm(marked.id, { payment_method: saved, return_url: "https://example.com/return" });
      await syncHold((await own()).id, new Date());
      check("approving is begun on that same hold with the saved card: Stripe waits for the bank's own step, and nothing is held yet", begun.status === "requires_action" && begun.payment_method === saved && (await own()).status === "awaiting_payment", begun.status);
      const again = await startHold({ payment: await own(), call: booked, customer: cust, now: new Date() });
      check("left unfinished (the page is loaded again, say), the approval is offered again", "approve" in again && again.approve?.paymentMethodId === saved && again.approve.last4 === "3184");

      // "Use a different card": today's card form, on the same hold, and the card typed in is kept as plans/64 says.
      await stripe().paymentIntents.confirm(marked.id, { payment_method: "pm_card_visa", return_url: "https://example.com/return" });
      await syncHold((await own()).id, new Date());
      const typed = (await intentOf(await own())).payment_method as string;
      check("with a different card typed in, the money is held on that card, on the same hold", (await own()).status === "held" && (await own()).stripePaymentIntentId === after.id && typed !== saved);
      check("and that card is written down as the booking's, as before; the saved one stays kept at Stripe", (await bookingOf(callId)).stripePaymentMethodId === typed && Boolean((await stripe().paymentMethods.retrieve(saved)).customer));
      const held = await startPaymentFor(cust, callId, new Date());
      check("once the money is held, nothing more is offered", "alreadyHeld" in held);

      // One card on two bookings of the same customer: Stripe lets a customer pay a call with any card it keeps for
      // them, so with the card of another of their bookings too. It is removed only when the last booking is done with it.
      const second = await instantCall(hana, cust, slot(19), 2000);
      const other = await bookingOf(second.callId);
      const othersOwn = other.stripePaymentMethodId!;
      await db.update(schema.bookings).set({ stripePaymentMethodId: typed }).where(eq(schema.bookings.id, other.id));
      await runBookingJobs(new Date((await callOf(callId)).endsAt.getTime() + 3 * MINUTE));
      check("the first call is over: its booking names no card any more, and the card its customer's other booking still names stays at Stripe", (await bookingOf(callId)).stripePaymentMethodId === null && Boolean((await stripe().paymentMethods.retrieve(typed)).customer) && (await bookingOf(second.callId)).stripePaymentMethodId === typed);
      await runBookingJobs(new Date((await callOf(second.callId)).endsAt.getTime() + 3 * MINUTE));
      // (That booking's own card was saved with its request: it is one of his cards, and stays, plans/121-saved-cards.md.)
      check("once the other call is over too, the typed card is removed from Stripe; that booking's own stays in his cards", (await stripe().paymentMethods.retrieve(typed)).customer === null && Boolean((await stripe().paymentMethods.retrieve(othersOwn)).customer) && (await inCards(othersOwn)) && (await bookingOf(second.callId)).stripePaymentMethodId === null);
      await releasePayment({ paymentId: (await ownPaymentOf(second.callId))!.id, note: "Released by the check." });
      // (The card this check swapped in by hand is on no record of the booking any more, so the clean-up cannot know
      // it. A real saved card is found through the booking's card set-up at Stripe: journey 9 checks that.)
      await stripe().paymentMethods.detach(saved).catch(() => undefined);
      await releasePayment({ paymentId: (await own()).id, note: "Released by the check." });
    }

    // ----------------------------------------------------------------------
    console.log("\n10. \"End call now\" on a paid call with more time (plans/51-end-call-now.md)");
    {
      const cust = await person("p6");
      const { callId } = await instantCall(hana, cust, slot(18), 2000);
      const asked = await ask(callId, cust, 10, 80);
      const stoppedAt = await beforeEnd(callId, 60);
      await cameEarly(await callOf(callId));
      await endCallNow({ call: await callOf(callId), by: cust.id, now: stoppedAt });
      const own = async () => (await ownPaymentOf(callId))!;
      check("ended while a request waits: no payment of the call goes to the founder's review", !(await own()).needsReview && !(await paymentOfExtension(asked.extensionId)).needsReview && (await callOf(callId)).endedNowBy === "customer");
      await allJobs(stoppedAt);
      const waiting = await paymentOfExtension(asked.extensionId);
      check("the request that was never accepted is closed and its hold let go", (await extensionOf(asked.extensionId)).status === "ran_out" && waiting.status === "closed_uncharged" && (await intentOf(waiting)).status === "canceled");
      check("the call's own payment stays on hold until its usual moment, with nothing for the founder to decide", (await own()).status === "held" && !(await own()).needsReview);
      await releasePayment({ paymentId: (await own()).id, note: "Released by the check." });

      const cust2 = await person("p7");
      const second = await instantCall(hana, cust2, slot(20), 2000);
      const more = await ask(second.callId, cust2, 10, 80);
      await answer(more.extensionId, second.callId, hana, true, 40);
      const longer = await callOf(second.callId);
      // Ended by the host 6 minutes into the 10 added minutes.
      const stop = new Date(longer.endsAt.getTime() - 4 * MINUTE);
      await cameEarly(longer);
      await endCallNow({ call: longer, by: hana.id, now: stop });
      const stopped = await callOf(second.callId);
      const ownTwo = async () => (await ownPaymentOf(second.callId))!;
      const extraTwo = async () => paymentOfExtension(more.extensionId);
      const upToStop = (stop.getTime() - stopped.startsAt.getTime()) / 1000;
      await attend(second.callId, [["host", 0, upToStop], ["customer", 0, upToStop]]);
      await settleFinishedCalls(new Date(longer.endsAt.getTime() + 5 * MINUTE));
      check("ended during the added time: minutes after the call both charges are on hold, and neither is under review", (await ownTwo()).status === "held" && !(await ownTwo()).needsReview && (await extraTwo()).status === "held" && !(await extraTwo()).needsReview && stopped.endedNowBy === "host");
      const counted = await loadAttendance(stopped, new Date(longer.endsAt.getTime() + 5 * MINUTE), { from: (await extraTwo()).coversFrom, until: (await extraTwo()).coversUntil });
      check("only the 6 minutes of added time before the end count for the extra payment", counted.bookedSeconds === 360 && counted.result.totals?.togetherSeconds === 360, `${counted.bookedSeconds}`);
      // Taken by itself at the call's usual moment, 24 hours and 3 minutes after its start: nobody decides anything.
      await settleFinishedCalls(new Date(longer.startsAt.getTime() + 24 * HOUR + 3 * MINUTE));
      const [chargedOwn, chargedExtra] = [await ownTwo(), await extraTwo()];
      check("the call's own payment is charged by itself, in full for its 15 minutes: $20.00", chargedOwn.status === "charged" && chargedOwn.chargedCents === 2000 && chargedOwn.chargeReason === "attendance", `${chargedOwn.status} ${chargedOwn.chargedCents}`);
      check("the extra payment is charged by itself for the 6 minutes before the end: $8.00", chargedExtra.status === "charged" && chargedExtra.chargedCents === 800 && chargedExtra.chargeReason === "attendance", `${chargedExtra.status} ${chargedExtra.chargedCents}`);
      check("Stripe charged exactly those two amounts", (await intentOf(chargedOwn)).amount_received === 2000 && (await intentOf(chargedExtra)).amount_received === 800);
    }

    // ----------------------------------------------------------------------
    console.log("\n11. A long call is never taken past 6 hours");
    {
      const host = await person("longhost");
      await makeHost(host, 0, 1);
      const cust = await person("c11");
      const callId = await freeCall(host, cust, slot(1), 350);
      check("a call of 5 hours 50 minutes: asking for 15 more minutes is refused, 10 fit", await refusedWith(ask(callId, cust, 15, 80), "up to 10"));
      const asked = await ask(callId, cust, 10, 80);
      check("10 minutes are accepted", asked.state === "waiting" && (await answer(asked.extensionId, callId, host, true, 30)) === "accepted");
      const six = await callOf(callId);
      check("the call is now exactly 6 hours long", six.endsAt.getTime() - six.startsAt.getTime() === 360 * MINUTE);
      check("and nothing more can be added", await refusedWith(ask(callId, cust, 5, 80), "no room"));
    }
  } finally {
    await setSwitches(switchesBefore).catch(() => undefined);
    const people = made.length ? made : ["-"];
    await db.delete(schema.blocks).where(or(inArray(schema.blocks.blockerId, people), inArray(schema.blocks.blockedId, people)));
    const mine = await db.select({ id: schema.bookings.id }).from(schema.bookings).where(or(inArray(schema.bookings.customerId, people), inArray(schema.bookings.hostId, people)));
    const ids = mine.map((b) => b.id);
    if (ids.length) {
      for (const id of ids) await db.delete(schema.emailOutbox).where(like(schema.emailOutbox.dedupeKey, `%:${id}:%`));
      await db.delete(schema.busyEntries).where(inArray(schema.busyEntries.bookingId, ids));
      await db.delete(schema.bookings).where(inArray(schema.bookings.id, ids));
    }
    // Calls, requests for more time and payments are left as test data, like the other scripts do; the people are kept with them.
    // This run's calls are marked closed, at their booked end: none of them then looks "under way" to a later run or
    // to another script (the shared test host cannot be "available now" during a call of hers).
    await db.update(schema.calls).set({ closedAt: sql`${schema.calls.endsAt}` }).where(and(or(inArray(schema.calls.customerId, people), inArray(schema.calls.hostId, people)), isNull(schema.calls.closedAt)));
    await db.delete(schema.emailOutbox).where(like(schema.emailOutbox.to, `extendcheck-${RUN}-%`));
    await db.delete(schema.identityChecks).where(inArray(schema.identityChecks.userId, people));
    for (const id of made) await db.update(schema.hostProfiles).set({ status: "suspended", hidden: true }).where(eq(schema.hostProfiles.userId, id));
    await db.update(schema.hostCalendars).set({ availableUntil: null, availableSeenAt: null }).where(inArray(schema.hostCalendars.userId, [...people, hana.id]));
    if (hanaProfileBefore) await db.update(schema.hostProfiles).set({ pricePer15Cents: hanaProfileBefore.pricePer15Cents, status: hanaProfileBefore.status, hidden: hanaProfileBefore.hidden }).where(eq(schema.hostProfiles.userId, hana.id));
    // The test host gets their own calendar back: its settings, its time zone and its weekly hours.
    if (hanaCalendarBefore) await db.update(schema.hostCalendars).set({ timeZone: hanaCalendarBefore.timeZone, lengths: hanaCalendarBefore.lengths, noticeHours: hanaCalendarBefore.noticeHours, horizonWeeks: hanaCalendarBefore.horizonWeeks, breakMinutes: hanaCalendarBefore.breakMinutes }).where(eq(schema.hostCalendars.userId, hana.id));
    await db.delete(schema.weeklyHours).where(eq(schema.weeklyHours.hostId, hana.id));
    if (hanaHoursBefore.length) await db.insert(schema.weeklyHours).values(hanaHoursBefore);
  }

  console.log(failures === 0 ? "\nAll checks passed." : `\n${failures} check(s) FAILED.`);
  process.exit(failures === 0 ? 0 : 1);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
