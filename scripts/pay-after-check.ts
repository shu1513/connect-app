/**
 * Testing tool: plays the journeys of a call now that has no length and is paid for after the call
 * (plans/85-call-now-pay-after.md) against a private test database and the Stripe sandbox, and checks
 * every result. No real money moves.
 *
 * It runs the helper's own steps at made-up times, so it only runs against a database of its own, whose name
 * ends in "_check". It makes its own hosts and customers and removes the requests it made. (There is no switch
 * for these calls any more: since 6 December 2026 every call now with a host who charges is of this kind.)
 *
 * Stop the always-on helper first (it would do some of these steps itself).
 * (`--conditions=react-server`: it reads what the call's page gathers, and those files are the website's own.)
 * Usage: DATABASE_URL=postgres://…/…_check npx tsx --conditions=react-server scripts/pay-after-check.ts
 */
import { config } from "dotenv";
config({ path: ".env.local", quiet: true });

import { randomUUID } from "node:crypto";
import { and, eq, inArray, isNull, like, or } from "drizzle-orm";
import { TERMS_VERSION } from "../src/lib/terms";
import { requireLocalDatabase } from "./local-only";

const RUN = randomUUID().slice(0, 8);
const MINUTE = 60_000;

let failures = 0;
function check(label: string, ok: boolean, detail = "") {
  console.log(`${ok ? "  ok  " : " FAIL "} ${label}${detail ? `  (${detail})` : ""}`);
  if (!ok) failures++;
}

async function main() {
  requireLocalDatabase();
  if (!new URL(process.env.DATABASE_URL ?? "").pathname.endsWith("_check")) throw new Error("This script runs the helper's steps at made-up times, so it only runs against a database of its own, whose name ends in \"_check\".");
  if (!process.env.STRIPE_SECRET_KEY?.startsWith("sk_test_")) throw new Error("This script only runs with a Stripe test key.");
  const { db, schema } = await import("../src/db");
  const { stripe } = await import("../src/lib/payments/stripe");
  const B = await import("../src/lib/booking/bookings");
  const { BookingError } = B;
  const N = await import("../src/lib/booking/now");
  const { PAY_AFTER } = await import("../src/lib/booking/now-rules");
  const { PAY_AFTER_CARD_ONCE_VERSION, PAY_AFTER_CARD_VERSION } = await import("../src/lib/booking/rules");
  const { runBookingJobs } = await import("../src/lib/booking/jobs");
  const { paymentBlocksJoin } = await import("../src/lib/payments/rules");
  const { switches } = await import("../src/lib/safety/switches");
  const { payAfterChecks, endLeftCalls, payAfterLive, ASK_BEFORE_END_SECONDS } = await import("../src/lib/booking/pay-after");
  const { liveAndCallFor } = await import("../src/lib/call-page/live");
  const { gatherCallPage } = await import("../src/lib/call-page/gather");
  // What the phone apps are told (part 3): the same readings, as their answers.
  const { nowFor, nowSummaryFor } = await import("../src/lib/app-door/now");
  const { requestsFor } = await import("../src/lib/app-door/requests");
  const { roomFor } = await import("../src/lib/app-door/room");
  // The app's page of a call sits behind `src/lib/session`, which loads the website's own
  // helpers for moving between pages (`next/navigation`). Those only load inside the website.
  // Nothing checked here uses them, so ones that refuse stand in for them.
  const navigation = require.resolve("next/navigation");
  const notHere = () => {
    throw new Error("next/navigation is not there in a check script");
  };
  require.cache[navigation] = { id: navigation, filename: navigation, loaded: true, exports: { redirect: notHere, notFound: notHere } } as unknown as NodeJS.Module;
  const { callPageFor } = await import("../src/lib/app-door/calls");
  const { homeFor } = await import("../src/lib/app-door/home");
  const { switchesForApps } = await import("../src/lib/app-door/start");
  const { endCallNow } = await import("../src/lib/safety/calls");
  const { startPaymentFor, syncPaymentFor } = await import("../src/lib/payments/steps");
  const { whyOwes, CARD_OWES } = await import("../src/lib/payments/owing");
  const { removeSavedCards } = await import("../src/lib/booking/jobs");
  const { settleFinishedCalls } = await import("../src/lib/payments/jobs");
  const { addTimeChoices, extensionView } = await import("../src/lib/extend/extend");
  const { cardIsKnown } = await import("../src/lib/booking/known-card");
  const { callsFor } = await import("../src/lib/app-door/calls");

  const PRICE = 2000;
  const start = new Date();
  /** Every journey has an hour of its own, so that what one leaves behind is long over for the next. */
  let hour = 0;
  const nextHour = () => new Date(start.getTime() + ++hour * 60 * MINUTE);
  const plus = (from: Date, minutes: number) => new Date(from.getTime() + minutes * MINUTE);

  const refusedWith = async (work: Promise<unknown>, words: string) => {
    const error = await work.then(() => null).catch((e) => e);
    return error instanceof BookingError && error.message.includes(words) ? true : (console.log(`       got: ${error?.message ?? "no error"}`), false);
  };
  const reload = async (id: string) => (await db.select().from(schema.bookings).where(eq(schema.bookings.id, id)))[0];
  const busyOf = async (userId: string) => db.select().from(schema.busyEntries).where(eq(schema.busyEntries.userId, userId));
  const callOf = async (id: string) => (await db.select().from(schema.calls).where(eq(schema.calls.id, id)))[0];
  const paymentsOf = async (callId: string) => db.select().from(schema.payments).where(eq(schema.payments.callId, callId));
  const calendarOf = async (userId: string) => (await db.select().from(schema.hostCalendars).where(eq(schema.hostCalendars.userId, userId)))[0];

  const made: string[] = [];
  async function person(name: string) {
    const id = `pa-${RUN}-${name}`;
    const email = `payafter-${RUN}-${name}@example.test`;
    const stamp = new Date();
    await db.insert(schema.user).values({ id, name: `Check ${name}`, email, emailVerified: true, adultConfirmedAt: stamp, termsAcceptedAt: stamp, termsVersion: TERMS_VERSION, timeZone: "America/New_York" });
    await db.insert(schema.identityChecks).values({ userId: id, stripeSessionId: `vs_payafter_${randomUUID()}`, status: "verified", adult: true, verifiedName: `Check ${name}`, checkedAt: stamp });
    made.push(id);
    return { id, name: `Check ${name}`, email };
  }
  /** A host who charges. Her payout setup is written as ready: nothing here sends her money. */
  async function host(name: string, price = PRICE, breakMinutes = 10) {
    const p = await person(name);
    const handle = `pa${RUN}${name}`.toLowerCase();
    await db.insert(schema.hostProfiles).values({ userId: p.id, handle, handleKey: handle, displayName: `Host ${name}`, pricePer15Cents: price, status: "approved", usConfirmedAt: new Date() });
    await db.insert(schema.hostSettings).values({ userId: p.id, payoutsReady: true });
    await db.insert(schema.hostCalendars).values({ userId: p.id, timeZone: "America/New_York", lengths: "15,30", noticeHours: 24, noticeMinutes: 1440, horizonWeeks: 2, breakMinutes });
    await db.insert(schema.weeklyHours).values([1, 2, 3, 4, 5, 6, 7].map((weekday) => ({ hostId: p.id, weekday, startMinute: 0, endMinute: 1440 })));
    return { ...p, handle };
  }
  /** Something a person is taken for: a booked call written by hand, with its entry on their list of taken times. */
  async function takenFor(who: { id: string }, other: { id: string }, startsAt: Date, minutes = 30) {
    const endsAt = plus(startsAt, minutes);
    const [booking] = await db
      .insert(schema.bookings)
      .values({ hostId: who.id, customerId: other.id, startsAt, endsAt, lengthMinutes: minutes, breakMinutes: 5, pricePer15Cents: 0, totalCents: 0, freeCancelMinutes: 0, stage: "accepted", requestKey: randomUUID(), requestedAt: start, decidedAt: start })
      .returning();
    await db.insert(schema.busyEntries).values({ bookingId: booking.id, userId: who.id, startsAt, endsAt: plus(endsAt, 5) });
    return booking;
  }
  const on = (hostId: string, at: Date) => N.setAvailableNow({ hostId, on: true, now: at });
  /** Pretends the host's page kept sending its sign of life up to this moment. */
  const keptOpen = (hostId: string, at: Date) => db.update(schema.hostCalendars).set({ availableSeenAt: at }).where(eq(schema.hostCalendars.userId, hostId));
  const ask = (customer: { id: string; name: string; email: string }, hostId: string, at: Date, lengthMinutes?: number) =>
    // (A request without a length says which words about the card it showed: the ones for a call that is paid for afterwards.)
    B.askNow({ customer, hostId, lengthMinutes, requestKey: randomUUID(), agreedToCardTerms: true, seen: { pricePer15Cents: PRICE, ...(lengthMinutes === undefined ? { cardTermsVersion: PAY_AFTER_CARD_VERSION } : {}) }, now: at });
  const cardFor = async (bookingId: string, testCard: string) => {
    const b = await reload(bookingId);
    await stripe().setupIntents.confirm(b.stripeSetupIntentId!, { payment_method: testCard, return_url: "https://example.com/return" });
  };
  /** Asks, saves the card and sends the request on: where it stands afterwards. */
  const askWithCard = async (customer: { id: string; name: string; email: string }, hostId: string, at: Date, testCard = "pm_card_visa") => {
    const { booking } = await ask(customer, hostId, at);
    await cardFor(booking.id, testCard);
    return B.finishCardStep({ bookingId: booking.id, customerId: customer.id, now: at });
  };

  type Call = Awaited<ReturnType<typeof callOf>>;
  /** A "paid for afterwards" call, asked for at `t` and accepted 40 seconds later: it starts 100 seconds after `t`. */
  const startCall = async (anna: { id: string }, ben: { id: string; name: string; email: string }, t: Date, testCard = "pm_card_visa") => {
    await on(anna.id, t);
    const sent = await askWithCard(ben, anna.id, t, testCard);
    const acceptedAt = new Date(t.getTime() + 40_000);
    await keptOpen(anna.id, acceptedAt);
    const { callId } = await B.accept({ bookingId: sent.id, hostId: anna.id, now: acceptedAt });
    return { bookingId: sent.id, call: await callOf(callId) };
  };
  /** The video service's messages, written by hand (they do not reach this computer): one connection of each person. */
  const said = (call: Call, who: string, type: "participant_joined" | "participant_left", at: Date, connection = "") =>
    db.insert(schema.attendanceEvents).values({ provider: "livekit", providerEventId: `EV_${randomUUID()}`, callId: call.id, type, roomSessionId: "RM_payafter", participantIdentity: who, participantSessionId: `PA_${who.slice(-8)}_${call.id.slice(0, 6)}${connection}`, providerTime: at, payload: "{}" });
  const bothJoin = async (call: Call, at: Date) => {
    for (const who of [call.hostId, call.customerId]) await said(call, who, "participant_joined", at);
  };
  const bothLeave = async (call: Call, at: Date) => {
    for (const who of [call.hostId, call.customerId]) await said(call, who, "participant_left", at);
  };
  /** The helper's look at this one call during it, at this moment (its own clock too, so the made-up time holds throughout). */
  const lookAt = (call: Call, at: Date) => payAfterChecks(at, { onlyCallId: call.id, clock: () => at });
  /** The moment the helper asks the bank for the stretch that ends then: a little inside the last 150 seconds. */
  // (Fixed numbers, not worked out from the rule: the bank is asked from 150 seconds before the end.)
  const askMoment = (endsAt: Date) => new Date(endsAt.getTime() - 140_000);
  const close = (call: Call, at: Date) => db.update(schema.calls).set({ closedAt: at }).where(eq(schema.calls.id, call.id));
  const holdTries = (paymentId: string) => db.select().from(schema.moneyOperations).where(and(eq(schema.moneyOperations.paymentId, paymentId), eq(schema.moneyOperations.kind, "hold")));
  const stretchesOf = async (callId: string) => (await paymentsOf(callId)).sort((a, b) => a.coversFrom.getTime() - b.coversFrom.getTime());

  try {
    // ----------------------------------------------------------------------
    console.log("\n1. Always so for a host who charges: there is no switch (the founder's decision of 6 December 2026)");
    {
      const anna = await host("anna1");
      const ben = await person("ben1");
      const t = nextHour();
      await on(anna.id, t);
      const open = await B.instantOffer(anna.id, t);
      check("a call now with a host who charges has no length", open?.payAfter === true && open.lengths.length === 0);
      check(
        "a request from a page that does not show the new words about the card (it names none) is refused, not written down as agreed to them",
        await refusedWith(B.askNow({ customer: ben, hostId: anna.id, requestKey: randomUUID(), agreedToCardTerms: true, seen: { pricePer15Cents: PRICE }, now: t }), "words about your card"),
      );
      const free = await host("free1", 0);
      await on(free.id, t);
      check("a host who does not charge keeps her lengths (there is nothing to pay for afterwards)", await B.instantOffer(free.id, t).then((offer) => offer?.payAfter === false && offer.lengths.join() === "15,30"));
      check("and a request to her without a length is refused", await refusedWith(B.askNow({ customer: ben, hostId: free.id, requestKey: randomUUID(), agreedToCardTerms: true, seen: { pricePer15Cents: 0 }, now: t }), "not available right now"));
    }

    // ----------------------------------------------------------------------
    console.log("\n2. Asking and accepting: no length, nothing held");
    {
      const anna = await host("anna2");
      const ben = await person("ben2");
      // This journey runs on the real clock: her answer from the page is dated by it, whatever time is handed in.
      const t = new Date();
      await on(anna.id, t);
      // The phone apps (part 3): what Ben reads before asking, without a length, and what Anna's own screen tells her.
      const appSummary = await nowSummaryFor(ben, anna.handle, null, t);
      check(
        "the app's summary has no length to show, the price by the minute, and the card words of such a call",
        appSummary?.kind === "now" && appSummary.payAfter === true && appSummary.price.includes("a minute") && appSummary.cardTermsVersion === PAY_AFTER_CARD_VERSION && Boolean(appSummary.cardTerms?.includes("no fixed length")),
        JSON.stringify(appSummary).slice(0, 200),
      );
      const appNow = await nowFor(anna, null, t);
      check("the app's \"Available now\" screen tells her beforehand that she carries the loss, and about the fee on every payment", appNow.payAfter?.length === 2 && appNow.payAfter[0].includes("you are not paid for up to about an hour and a quarter of it") && appNow.payAfter[1].includes("fixed card fee"));
      const { booking, clientSecret } = await B.askNow({ customer: ben, hostId: anna.id, lengthMinutes: 30, requestKey: randomUUID(), agreedToCardTerms: true, seen: { pricePer15Cents: PRICE, cardTermsVersion: PAY_AFTER_CARD_VERSION }, now: t });
      check("the request is made without a length (one that is sent anyway is ignored), and first needs a card", booking.stage === "card" && Boolean(clientSecret) && booking.payAfter && booking.lengthMinutes === PAY_AFTER.firstMinutes && booking.totalCents === PRICE, `${booking.stage} ${booking.lengthMinutes} ${booking.totalCents}`);
      check("it carries the words that stood beside its own card box, and the 2 minutes everyone is kept free in place of her break", booking.cardConsentVersion === PAY_AFTER_CARD_VERSION && booking.breakMinutes === 2);
      await cardFor(booking.id, "pm_card_visa");
      const sent = await B.finishCardStep({ bookingId: booking.id, customerId: ben.id, now: t });
      check("with a credit card it goes to the host; the card's kind and Stripe's mark of it are written down", sent.stage === "waiting" && sent.cardFunding === "credit" && Boolean(sent.cardFingerprint), `${sent.stage} ${sent.cardFunding} ${sent.endedReason ?? ""}`);
      const appWaiting = (await nowFor(anna, null, t)).requests.list.find((one) => one.id === booking.id);
      check("in the app her waiting request has no length and no total: only the caller", appWaiting?.line === "", appWaiting?.line);
      const appListed = (await requestsFor(anna, t)).groups.flatMap((group) => group.requests).find((one) => one.id === booking.id);
      check("and on the app's list of requests it reads the same, with a question to accept that names no length", Boolean(appListed?.line?.startsWith("no fixed length")) && JSON.stringify(appListed?.answer.sure).includes("no fixed length"), JSON.stringify(appListed?.answer.sure));
      const appHome = (await homeFor({ ...anna, paused: false }, null, switchesForApps(await switches()))).toAnswer.shown.find((one) => one.id === booking.id);
      check("and on the app's home screen too: not \"15 minutes\" and their price, which are only the call's first part", Boolean(appHome?.line?.startsWith("no fixed length")), JSON.stringify(appHome));
      const benWaiting = await busyOf(ben.id);
      check("while it waits he is taken for the first 15 minutes at their latest, and the 2 minutes after", benWaiting.length === 1 && benWaiting[0].endsAt.getTime() === t.getTime() + (2 + 15 + 2) * MINUTE);

      const acceptedAt = new Date();
      await keptOpen(anna.id, acceptedAt);
      // (He has a phone with notifications allowed: an alert is only written for one.)
      await db.insert(schema.appPhones).values({ userId: ben.id, sessionId: `check-${RUN}`, address: `ExponentPushToken[check-${RUN}]`, platform: "ios" });
      const answer = await N.answerNow({ hostId: anna.id, bookingId: booking.id, answer: "accept", now: acceptedAt });
      check("she can accept", answer.kind === "accepted");
      const accepted = await reload(booking.id);
      const call = await callOf(accepted.callId!);
      check("the call is marked \"paid for afterwards\" and starts with 15 minutes", call.payAfter && call.billing === "together" && call.endsAt.getTime() - call.startsAt.getTime() === 15 * MINUTE);
      const startsAfter = call.startsAt.getTime() - acceptedAt.getTime();
      check("it starts the moment she accepted, with no minute after (plans/151)", startsAfter >= 0 && startsAfter < 15_000, `${startsAfter} ms`);
      check("there is no time to pay by, and no card was tried when she accepted", accepted.stage === "accepted" && accepted.payBy === null && accepted.holdTriedAt === null);
      const [payment, ...more] = await paymentsOf(call.id);
      check("its payment waits, marked the same, with nothing held", more.length === 0 && payment.payAfter && payment.status === "awaiting_payment" && payment.stripePaymentIntentId === null && payment.bookedCents === PRICE);
      check("the missing hold does not keep anyone out of the call", paymentBlocksJoin({ payment, callEndsAt: call.endsAt, now: call.startsAt }) === null);
      // No minute between her yes and the start (plans/151, part 1): the call has started, so it cannot be cancelled any more,
      // and the customer's "accepted" alert, which was good until the start, is good for 2 minutes.
      const { cancelCall } = await import("../src/lib/payments/cancel");
      const cancelTry = await cancelCall({ call, payment, by: "customer", now: new Date(call.startsAt.getTime() + 1000) }).then(() => "cancelled", (error) => (error instanceof Error ? error.message : String(error)));
      check("once she has accepted, the call has started and can no longer be cancelled", cancelTry.includes("has started"), cancelTry);
      check("and nothing came of that try: the call stands, its payment waits", (await callOf(call.id)).cancelledAt === null && (await paymentsOf(call.id))[0]?.status === "awaiting_payment");
      const [yes] = await db.select().from(schema.phoneNotices).where(and(eq(schema.phoneNotices.aboutId, booking.id), eq(schema.phoneNotices.kind, "request_answered")));
      const goodFor = (yes?.expiresAt?.getTime() ?? 0) - acceptedAt.getTime();
      check("the customer's alert about her yes is good for 2 minutes, not thrown away at the start", yes?.variant === "accepted" && goodFor > 110_000 && goodFor < 135_000, `${goodFor} ms`);
      const annaBusy = await busyOf(anna.id);
      check("she is taken for the call and the 2 minutes after it, not her 10-minute break", annaBusy.length === 1 && annaBusy[0].endsAt.getTime() === call.endsAt.getTime() + 2 * MINUTE);
      await runBookingJobs(new Date(acceptedAt.getTime() + 5 * MINUTE));
      const later = await callOf(call.id);
      check("minutes later the helper has neither tried the card nor cancelled the call as unpaid", later.cancelledAt === null && (await reload(booking.id)).holdTriedAt === null && (await paymentsOf(call.id))[0].status === "awaiting_payment");
      // The same with a time to pay by written in by hand: the helper's steps are for booked calls, and leave out every call with the mark.
      const helperAt = new Date(acceptedAt.getTime() + 6 * MINUTE);
      await db.update(schema.bookings).set({ payBy: plus(helperAt, 5) }).where(eq(schema.bookings.id, booking.id));
      await runBookingJobs(helperAt);
      check("with a time to pay by still ahead, the helper does not try the card", (await reload(booking.id)).holdTriedAt === null && (await paymentsOf(call.id))[0].stripePaymentIntentId === null);
      await db.update(schema.bookings).set({ payBy: plus(helperAt, -1) }).where(eq(schema.bookings.id, booking.id));
      await runBookingJobs(helperAt);
      check("with that time passed, the helper does not cancel the call as unpaid", (await callOf(call.id)).cancelledAt === null && (await reload(booking.id)).stage === "accepted");
      await db.update(schema.bookings).set({ payBy: null }).where(eq(schema.bookings.id, booking.id));
    }

    // ----------------------------------------------------------------------
    console.log("\n3. Which cards may pay afterwards");
    {
      const anna = await host("anna3");
      const t = nextHour();
      await on(anna.id, t);
      const debit = await askWithCard(await person("debit3"), anna.id, t, "pm_card_visa_debit");
      check("a debit card is taken", debit.stage === "waiting" && debit.cardFunding === "debit", `${debit.stage} ${debit.cardFunding}`);
      const prepaid = await askWithCard(await person("prepaid3"), anna.id, t, "pm_card_mastercard_prepaid");
      check("a prepaid card is refused at the card step, and the request is over", prepaid.stage === "ran_out" && prepaid.cardFunding === "prepaid" && prepaid.endedReason === B.PAY_AFTER_CARD_REFUSED, `${prepaid.stage} ${prepaid.cardFunding} ${prepaid.endedReason ?? ""}`);
      check("the refused card stays on the row", prepaid.stripePaymentMethodId !== null);
      check("the host never saw that request", !(await N.liveForHost(anna.id, t)).requests.some((r) => r.id === prepaid.id));
    }

    // ----------------------------------------------------------------------
    console.log("\n3b. A call now with a saved card, and no tick box (plans/151, part 5)");
    {
      const S = await import("../src/lib/booking/saved-cards");
      const { stripeCustomerFor } = await import("../src/lib/payments/hold");
      const anna = await host("anna3b");
      const bella = await host("bella3b");
      const t = nextHour();
      await on(anna.id, t);
      await on(bella.id, t);
      const listed = (userId: string) => db.select().from(schema.savedCards).where(and(eq(schema.savedCards.userId, userId), isNull(schema.savedCards.removedAt)));
      const atStripe = async (card: string) => (await stripe().paymentMethods.retrieve(card)).customer;
      const withSaved = (customer: { id: string; name: string; email: string }, hostId: string, savedCardId: string, requestKey: string = randomUUID()) =>
        B.askNow({ customer, hostId, requestKey, agreedToCardTerms: true, seen: { pricePer15Cents: PRICE, cardTermsVersion: PAY_AFTER_CARD_VERSION }, savedCardId, now: t });

      // His first call now: the card he types joins his cards.
      const ben = await person("ben3b");
      const first = await askWithCard(ben, anna.id, t);
      const [card] = await listed(ben.id);
      check("a card typed for a call now joins his cards, under the words that say so", first.stage === "waiting" && card?.stripePaymentMethodId === first.stripePaymentMethodId && card.consentVersion === PAY_AFTER_CARD_VERSION, `${first.stage} ${card?.consentVersion}`);
      await B.takeBack({ bookingId: first.id, customerId: ben.id, now: t });
      await removeSavedCards(t, first.id);
      check("the request he took back forgets the card; the card stays in his cards and at Stripe", (await reload(first.id)).stripePaymentMethodId === null && (await listed(ben.id)).length === 1 && (await atStripe(card.stripePaymentMethodId)) !== null);

      // His next call now, with that card: one step, nothing typed.
      const second = await withSaved(ben, bella.id, card.id);
      check("with the saved card his next call now goes to the host in one step", second.booking.stage === "waiting" && second.clientSecret === null && second.booking.stripePaymentMethodId === card.stripePaymentMethodId, `${second.booking.stage} ${second.booking.endedReason}`);
      check("the card's kind and Stripe's mark are written on the request, as for a card typed now", second.booking.cardFunding === "credit" && Boolean(second.booking.cardFingerprint));
      const asked = await stripe().setupIntents.retrieve(second.booking.stripeSetupIntentId!);
      check("the bank was asked about that card for this request", asked.status === "succeeded" && asked.payment_method === card.stripePaymentMethodId && asked.metadata?.bookingId === second.booking.id, asked.status);
      check("the host sees the request, and his list still has the one card", (await N.liveForHost(bella.id, t)).requests.some((r) => r.id === second.booking.id) && (await listed(ben.id)).length === 1);
      check("the press is the agreement: the words' version and the moment are on the request", second.booking.cardConsentVersion === PAY_AFTER_CARD_VERSION && second.booking.cardConsentAt !== null);
      const cara = await person("cara3b");
      check("someone else's saved card is refused, and nothing is made", (await refusedWith(withSaved(cara, anna.id, card.id), "no longer in your account")) && (await db.select().from(schema.bookings).where(eq(schema.bookings.customerId, cara.id))).length === 0);
      await B.takeBack({ bookingId: second.booking.id, customerId: ben.id, now: t });

      // A prepaid card: refused for a call now, and saved all the same.
      const dan = await person("dan3b");
      const typedPrepaid = await askWithCard(dan, anna.id, t, "pm_card_mastercard_prepaid");
      const [dansCard] = await listed(dan.id);
      check("a prepaid card typed for a call now is refused, and saved all the same, as he was told", typedPrepaid.stage === "ran_out" && dansCard?.funding === "prepaid", `${typedPrepaid.stage} ${dansCard?.funding}`);
      check("the box does not offer it for a call now", (await S.savedCardsForNow(dan.id, t)).notForNow.includes(dansCard.id) && !(await S.savedCardsForNow(ben.id, t)).notForNow.includes(card.id));
      const again = await withSaved(dan, anna.id, dansCard.id);
      check("asked for with it all the same, the request ends at once with the same reason", again.booking.stage === "ran_out" && again.booking.endedReason === B.PAY_AFTER_CARD_REFUSED && again.clientSecret === null, `${again.booking.stage} ${again.booking.endedReason}`);
      await removeSavedCards(t, again.booking.id);
      check("and the card stays in his cards and at Stripe", (await listed(dan.id)).length === 1 && (await atStripe(dansCard.stripePaymentMethodId)) !== null);

      // A bank that wants the card approved before it says yes.
      const eve = await person("eve3b");
      const strict = await stripe().paymentMethods.attach("pm_card_threeDSecure2Required", { customer: await stripeCustomerFor(eve) });
      await db.transaction((tx) => S.keepCard(tx, { userId: eve.id, paymentMethodId: strict.id, card: strict.card, version: PAY_AFTER_CARD_VERSION, now: t }));
      const [evesCard] = await listed(eve.id);
      const key = randomUUID();
      const approve = await withSaved(eve, bella.id, evesCard.id, key);
      check("a bank that wants the card approved: the request waits at its card, with what the bank's window needs", approve.booking.stage === "card" && Boolean(approve.clientSecret) && approve.booking.stripePaymentMethodId === strict.id, `${approve.booking.stage} ${approve.booking.endedReason}`);
      const pressedAgain = await withSaved(eve, bella.id, evesCard.id, key);
      check("the same press again finds the same request and the same check", pressedAgain.booking.id === approve.booking.id && pressedAgain.clientSecret === approve.clientSecret);
      check("the host has not been asked yet", !(await N.liveForHost(bella.id, t)).requests.some((r) => r.id === approve.booking.id));
      check("its own page offers no second card step, for a card typed now", (await B.cardStepOf({ bookingId: approve.booking.id, customer: eve, now: new Date() })) === null);
      const removed = await S.removeCard(eve.id, evesCard.id, t);
      check("removed from his cards meanwhile, the card is not deleted at Stripe while the request names it", removed.removed && removed.stillNeeded && (await S.deleteLeftCards(new Date(), eve.id)) === 0 && (await atStripe(strict.id)) !== null);
      const unapproved = await B.finishCardStep({ bookingId: approve.booking.id, customerId: eve.id, now: t });
      check("without the bank's yes nothing is sent", unapproved.stage === "card");

      // A request made before this change keeps what it was told.
      const fay = await person("fay3b");
      const { booking: old } = await ask(fay, anna.id, t);
      await db.update(schema.bookings).set({ cardConsentVersion: "2026-12-pay-after-b" }).where(eq(schema.bookings.id, old.id));
      await cardFor(old.id, "pm_card_visa");
      const oldSent = await B.finishCardStep({ bookingId: old.id, customerId: fay.id, now: t });
      check("a request made under the words before (a ticked box, the card for that call only) saves no card", oldSent.stage === "waiting" && (await listed(fay.id)).length === 0);
      await B.takeBack({ bookingId: old.id, customerId: fay.id, now: t });
      await removeSavedCards(t, old.id);
      check("and its card is deleted at Stripe when the request is over, as it was told", (await reload(old.id)).stripePaymentMethodId === null && (await atStripe(oldSent.stripePaymentMethodId!)) === null);

      // A phone app's tick box with the account's five places taken: "for this call only", a wording of its own.
      const gil = await person("gil3b");
      await db.insert(schema.savedCards).values([1, 2, 3, 4, 5].map((n) => ({ userId: gil.id, stripePaymentMethodId: `pm_check_${RUN}_gil${n}`, brand: "visa", last4: `000${n}`, expMonth: 12, expYear: 2099, funding: "credit", fingerprint: `check-${RUN}-gil${n}`, consentVersion: PAY_AFTER_CARD_VERSION, savedAt: t, usedFirstAt: t })));
      const fullSummary = await nowSummaryFor(gil, anna.handle, null, t);
      check("with five cards saved, the app's words say the card is for this call only, under their own version", fullSummary?.kind === "now" && fullSummary.cardTermsVersion === PAY_AFTER_CARD_ONCE_VERSION && (fullSummary.cardTerms ?? "").includes("for this call"), JSON.stringify(fullSummary?.kind === "now" ? fullSummary.cardTermsVersion : fullSummary?.kind));
      // A place becomes free before he sends: the card is still not saved, as he was told.
      await db.delete(schema.savedCards).where(eq(schema.savedCards.userId, gil.id));
      const once = await B.askNow({ customer: gil, hostId: anna.id, requestKey: randomUUID(), agreedToCardTerms: true, seen: { pricePer15Cents: PRICE, cardTermsVersion: PAY_AFTER_CARD_ONCE_VERSION }, now: t });
      await cardFor(once.booking.id, "pm_card_visa");
      const onceSent = await B.finishCardStep({ bookingId: once.booking.id, customerId: gil.id, now: t });
      check("a request sent under those words saves no card, also when a place has become free meanwhile", onceSent.stage === "waiting" && onceSent.cardConsentVersion === PAY_AFTER_CARD_ONCE_VERSION && (await listed(gil.id)).length === 0);
      await B.takeBack({ bookingId: once.booking.id, customerId: gil.id, now: t });
      await removeSavedCards(t, once.booking.id);
      check("and its card is deleted at Stripe when the request is over", (await atStripe(onceSent.stripePaymentMethodId!)) === null);
    }

    // ----------------------------------------------------------------------
    console.log("\n4. A booked call is near");
    {
      const anna = await host("anna4");
      const ben = await person("ben4");
      const other = await person("other4");
      const t = nextHour();
      // Anna has a booked call 12 minutes from now.
      const booked = await takenFor(anna, other, plus(t, 12));
      await on(anna.id, t);
      check("12 minutes before her booked call she can still be asked", (await B.instantOffer(anna.id, t))?.payAfter === true);
      const sent = await askWithCard(ben, anna.id, t);
      const waiting = await busyOf(ben.id);
      check("while his request waits he is taken only until her booked call starts", sent.stage === "waiting" && waiting[0].endsAt.getTime() === booked.startsAt.getTime());
      // Accepted 97 seconds in: the call runs 503 seconds, a length whose price differs by a cent between rounding and cutting off.
      const acceptedAt = new Date(t.getTime() + 97_000);
      await keptOpen(anna.id, acceptedAt);
      const { callId } = await B.accept({ bookingId: sent.id, hostId: anna.id, now: acceptedAt });
      const call = await callOf(callId);
      check("the call ends 2 minutes before her booked call", call.endsAt.getTime() === booked.startsAt.getTime() - 2 * MINUTE && call.startsAt.getTime() === acceptedAt.getTime());
      const taken = (await busyOf(anna.id)).find((entry) => entry.bookingId === sent.id);
      check("and she is taken right up to it", taken?.endsAt.getTime() === booked.startsAt.getTime());
      const after = await reload(sent.id);
      check("the request carries the first stretch as it was fixed", after.lengthMinutes === 8 && after.totalCents === 1118, `${after.lengthMinutes} ${after.totalCents}`);
    }
    {
      const anna = await host("anna4b");
      const ben = await person("ben4b");
      const other = await person("other4b");
      const t = nextHour();
      const booked = await takenFor(anna, other, plus(t, 20));
      await on(anna.id, t);
      const at11 = plus(t, 9);
      await keptOpen(anna.id, at11);
      check("11 minutes before her booked call she is still on", (await N.stillHere(anna.id, at11)).on);
      const at10 = plus(t, 10);
      await keptOpen(anna.id, at10);
      check("10 minutes before it nobody can ask her, although her slide is still on", (await calendarOf(anna.id)).availableUntil !== null && (await B.instantOffer(anna.id, at10)) === null && (await refusedWith(ask(ben, anna.id, at10), "not available right now")));
      const slid = await N.stillHere(anna.id, at10);
      check("10 minutes before it her slide goes off by itself, and the answer says which call is the reason", !slid.on && slid.bookedAt === booked.startsAt.toISOString() && (await calendarOf(anna.id)).availableUntil === null, JSON.stringify(slid));
      check("she cannot slide it on in those 10 minutes, and is told why", await refusedWith(on(anna.id, plus(t, 13)), "You have a booked call at"));
      check("nobody can ask her then", (await B.instantOffer(anna.id, plus(t, 13))) === null && (await refusedWith(ask(ben, anna.id, plus(t, 13)), "not available right now")));
      const afterIt = plus(booked.endsAt, 6);
      check("after the booked call and her break she can slide it on again; it did not come back by itself", !(await N.liveForHost(anna.id, afterIt)).on && (await on(anna.id, afterIt)).on);
    }
    {
      const anna = await host("anna4c");
      const ben = await person("ben4c");
      const cara = await host("cara4c");
      const t = nextHour();
      // Ben has a call of his own, with another host, 8 minutes from now.
      await db.insert(schema.busyEntries).values({ bookingId: (await takenFor(cara, ben, plus(t, 8))).id, userId: ben.id, startsAt: plus(t, 8), endsAt: plus(t, 40) });
      await on(anna.id, t);
      check("a customer with something of his own in the next 10 minutes cannot ask for a call now", await refusedWith(ask(ben, anna.id, t), "in the next 10 minutes"));
    }
    {
      const anna = await host("anna4d");
      const ben = await person("ben4d");
      const other = await person("other4d");
      const t = nextHour();
      await on(anna.id, t);
      const sent = await askWithCard(ben, anna.id, t);
      // While his request waits, a booked call of hers is fixed for 6 minutes from now.
      await takenFor(anna, other, plus(t, 6));
      const acceptedAt = new Date(t.getTime() + 60_000);
      await keptOpen(anna.id, acceptedAt);
      check("a call that could not run 5 minutes before her next booked call is not started", await refusedWith(B.accept({ bookingId: sent.id, hostId: anna.id, now: acceptedAt }), "not enough time left"));
      check("the request still waits: she can decline it, or it runs out", (await reload(sent.id)).stage === "waiting");
    }

    // ----------------------------------------------------------------------
    console.log("\n5. A request keeps the rules it was made under");
    {
      const anna = await host("anna5");
      const cal = await person("cal5");
      const t = nextHour();
      await on(anna.id, t);
      const { booking: without } = await ask(cal, anna.id, t);
      await cardFor(without.id, "pm_card_visa");
      // While his card is being entered she makes her calls free: a call now with her has a length from then on.
      await db.update(schema.hostProfiles).set({ pricePer15Cents: 0 }).where(eq(schema.hostProfiles.userId, anna.id));
      const sentOn = await B.finishCardStep({ bookingId: without.id, customerId: cal.id, now: t });
      check("made without a length, sent on after she stopped charging: it ends, and is not turned into a call with one", sentOn.stage === "ran_out" && sentOn.payAfter, `${sentOn.stage} ${sentOn.endedReason ?? ""}`);
    }

    // ----------------------------------------------------------------------
    console.log("\n6. During the call: the bank says yes, and the call goes on");
    {
      const anna = await host("anna6");
      const ben = await person("ben6");
      const t = nextHour();
      const { bookingId, call } = await startCall(anna, ben, t);
      const firstEnd = call.endsAt;
      await bothJoin(call, call.startsAt);
      check("(the rule under test: the bank is asked from 150 seconds before a part is over)", ASK_BEFORE_END_SECONDS === 150);
      // What both call screens are told (part 2): why the call ends where it ends, read at each moment.
      const mid = await payAfterLive(call, plus(call.startsAt, 5));
      check("5 minutes in, both screens are told that nothing ends the call", mid.ends === null && mid.ahead === null, JSON.stringify(mid));
      const appRoom = await roomFor(ben, call.id, plus(call.startsAt, 5));
      check(
        "the app's call screen is told the same: a clock that counts up, a 2-minute countdown, and \"no fixed length\" under the clock",
        appRoom?.payAfter?.running === "This call has run for" && appRoom.countdownSeconds === 120 && typeof appRoom.payAfter.first?.line[0] === "string" && appRoom.payAfter.first.line[0].startsWith("No fixed length") && appRoom.payAfter.first.countdown === null,
        JSON.stringify(appRoom?.payAfter),
      );
      check("near the end of the part, while the bank's yes is not in, the countdown's reason would be the wait for the bank", (await payAfterLive(call, askMoment(firstEnd))).ends?.why === "waiting");
      await lookAt(call, new Date(firstEnd.getTime() - 160_000));
      check("160 seconds before the first 15 minutes are over, nothing is asked yet", (await paymentsOf(call.id))[0].stripePaymentIntentId === null && (await callOf(call.id)).endsAt.getTime() === firstEnd.getTime());
      await lookAt(call, askMoment(firstEnd));
      const longer = await callOf(call.id);
      const [first, second, ...more] = await stretchesOf(call.id);
      check("at about minute 13 the bank is asked for the first 15 minutes, and says yes", first.status === "held" && first.bookedCents === PRICE && (await holdTries(first.id)).length === 1, `${first.status} ${first.bookedCents}`);
      check("the call gets its next hour", longer.endsAt.getTime() === firstEnd.getTime() + 60 * MINUTE && longer.payAfterStop === null);
      check("the hour has a payment of its own, which waits: the same price and the same fee terms, nothing asked of the bank yet", more.length === 0 && second?.payAfter === true && second.status === "awaiting_payment" && second.stripePaymentIntentId === null && second.bookedCents === PRICE * 4 && second.coversFrom.getTime() === firstEnd.getTime() && second.coversUntil.getTime() === longer.endsAt.getTime() && second.feeFixedCents === first.feeFixedCents && second.feePercentBps === first.feePercentBps, JSON.stringify(second && { s: second.status, c: second.bookedCents }));
      const taken = async (userId: string) => (await busyOf(userId)).find((entry) => entry.bookingId === bookingId)?.endsAt.getTime();
      check("both are taken until the new end and the 2 minutes after it", (await taken(anna.id)) === longer.endsAt.getTime() + 2 * MINUTE && (await taken(ben.id)) === longer.endsAt.getTime() + 2 * MINUTE);
      const request = await reload(bookingId);
      check("the request carries the longer call", request.endsAt.getTime() === longer.endsAt.getTime() && request.lengthMinutes === 75 && request.totalCents === PRICE * 5);
      const view = await extensionView(call.id);
      check("the stretch is not shown as a request for more time, and no more time can be asked for", view.open === null && view.last === null && (await addTimeChoices(longer, askMoment(firstEnd))).fits === 0);
      const told = (await liveAndCallFor(ben.id, call.id))?.live;
      check("the screens are told about such a call, and are never offered \"more time\" in it", Boolean(told?.payAfter) && told?.addTime === null && told?.extension === null && told?.endsAt === longer.endsAt.toISOString(), JSON.stringify(told?.payAfter));
      check("after the bank's yes nothing ends the call again", (await payAfterLive(longer, askMoment(firstEnd))).ends === null);
      await lookAt(longer, askMoment(firstEnd));
      check("a second look at the same moment changes nothing", (await stretchesOf(call.id)).length === 2 && (await callOf(call.id)).endsAt.getTime() === longer.endsAt.getTime());
      await removeSavedCards(askMoment(firstEnd), bookingId);
      check("his card stays saved while the call runs", (await reload(bookingId)).stripePaymentMethodId !== null);

      // Both hang up 40 minutes in. Here the call is left to run to its end (the helper's step that ends a call
      // both have left is journey 10's): nobody is there near the end of the hour.
      const left = plus(call.startsAt, 40);
      await bothLeave(call, left);
      await lookAt(longer, askMoment(longer.endsAt));
      check("with nobody in the call, the reason on a screen still open is that they are not both in it", (await payAfterLive(longer, askMoment(longer.endsAt))).ends?.why === "alone");
      const quiet = (await stretchesOf(call.id))[1];
      check("with nobody in the call, the bank is not asked for the hour and the call gets no more time", quiet.stripePaymentIntentId === null && (await callOf(call.id)).endsAt.getTime() === longer.endsAt.getTime() && (await callOf(call.id)).payAfterStop === null);
      await close(longer, new Date(longer.endsAt.getTime() + 1000));
      const afterCall = plus(longer.endsAt, 5);
      await removeSavedCards(afterCall, bookingId);
      check("after the call his card stays saved as long as a stretch still waits to be asked for", (await reload(bookingId)).stripePaymentMethodId !== null);
      await settleFinishedCalls(afterCall, call.id);
      const [, exact] = await stretchesOf(call.id);
      // 25 of the hour's minutes were used: 1500 seconds at $20.00 per 15 minutes.
      check("after the call the bank is asked for exactly the 25 minutes they talked of that hour, and says yes", exact.status === "held" && exact.bookedCents === Math.round((PRICE * 1500) / 900), `${exact.status} ${exact.bookedCents}`);
      await removeSavedCards(afterCall, bookingId);
      check("now that every stretch has been asked for, the call forgets his card", (await reload(bookingId)).stripePaymentMethodId === null);
      // (plans/151, part 5: the card he typed for the call is one of his saved cards, and is not deleted with the call.)
      const [stays] = await db.select().from(schema.savedCards).where(and(eq(schema.savedCards.userId, ben.id), isNull(schema.savedCards.removedAt)));
      check("the card itself stays in his cards and at Stripe", Boolean(stays) && (await stripe().paymentMethods.retrieve(stays.stripePaymentMethodId)).customer !== null);
      await settleFinishedCalls(plus(call.startsAt, 24 * 60 + 10), call.id);
      const [paidFirst, paidSecond] = await stretchesOf(call.id);
      check("about a day later both are taken: 15 minutes and 25 minutes, no more", paidFirst.status === "charged" && paidFirst.chargedCents === PRICE && paidSecond.status === "charged" && paidSecond.chargedCents === exact.bookedCents, `${paidFirst.status} ${paidFirst.chargedCents} ${paidSecond.status} ${paidSecond.chargedCents}`);
    }

    {
      const anna = await host("anna6b");
      const ben = await person("ben6b");
      const t = nextHour();
      const { call } = await startCall(anna, ben, t);
      // Ben comes 5 minutes late. Both are there at the bank's check, and both leave when the 15 minutes are over.
      await said(call, anna.id, "participant_joined", call.startsAt);
      await said(call, ben.id, "participant_joined", plus(call.startsAt, 5));
      await lookAt(call, askMoment(call.endsAt));
      const longer = await callOf(call.id);
      await bothLeave(call, call.endsAt);
      await close(longer, new Date(longer.endsAt.getTime() + 1000));
      await settleFinishedCalls(plus(longer.endsAt, 5), call.id);
      await settleFinishedCalls(plus(call.startsAt, 24 * 60 + 10), call.id);
      const [first, second] = await stretchesOf(call.id);
      check(
        "what is held is the whole 15 minutes; what is taken is the 10 minutes both were there, and nothing for the hour nobody used",
        first.bookedCents === PRICE && first.status === "charged" && first.chargedCents === Math.round((PRICE * 600) / 900) && second.status === "closed_uncharged",
        `${first.status} ${first.chargedCents} ${second.status}`,
      );
    }

    // ----------------------------------------------------------------------
    console.log("\n7. During the call: the bank says no");
    {
      const anna = await host("anna7");
      const ben = await person("ben7");
      const t = nextHour();
      // A card that can be saved, and is refused when money is asked of it.
      const { bookingId, call } = await startCall(anna, ben, t, "pm_card_chargeCustomerFail");
      // Ben comes 3 minutes late: 12 of the 15 minutes are talked.
      await said(call, anna.id, "participant_joined", call.startsAt);
      await said(call, ben.id, "participant_joined", plus(call.startsAt, 3));
      await lookAt(call, askMoment(call.endsAt));
      const stopped = await callOf(call.id);
      const [only, ...more] = await stretchesOf(call.id);
      check("the call gets no more time, and the reason is written on it for both screens", stopped.endsAt.getTime() === call.endsAt.getTime() && stopped.payAfterStop === "bank_no" && more.length === 0, `${stopped.payAfterStop}`);
      check("nothing is held, and the card was tried once", only.status === "awaiting_payment" && (await holdTries(only.id)).length === 1);
      check("both screens are told why the call ends: the bank's no", (await payAfterLive(stopped, new Date(askMoment(call.endsAt).getTime() + 5_000))).ends?.why === "bank_no");
      await lookAt(stopped, new Date(askMoment(call.endsAt).getTime() + 30_000));
      check("the card is not tried a second time", (await holdTries(only.id)).length === 1);
      await bothLeave(call, call.endsAt);
      await close(call, new Date(call.endsAt.getTime() + 1000));
      const soon = await gatherCallPage(ben.id, call.id, plus(call.endsAt, 1), { sync: false });
      check("in the minutes before what he owes is worked out, the call's page tells him so and offers nothing to pay yet", soon?.owedSoon === true && soon.owed === null && soon.state !== "owes", `${soon?.state}`);
      const appSoon = await callPageFor(ben, call.id, plus(call.endsAt, 1));
      check("the app's page of the call tells him the same, and asks again by itself", appSoon?.state === "ended" && appSoon.pay === null && Boolean(appSoon.owedNote?.includes("worked out within a few minutes")) && appSoon.refreshSeconds === 15, `${appSoon?.state} ${appSoon?.owedNote}`);
      check("from the bank's no he can ask for no new call, also in the minutes before the call's record is final", (await whyOwes(db, ben.id)) !== null && (await stretchesOf(call.id))[0].unpaidAt === null);
      const afterCall = plus(call.endsAt, 5);
      await settleFinishedCalls(afterCall, call.id);
      const owed = (await stretchesOf(call.id))[0];
      check("after the call he owes for it: the payment waits, marked as owed, and is not closed as \"unpaid\"", owed.status === "awaiting_payment" && owed.unpaidAt !== null && (await callOf(call.id)).cancelledAt === null, `${owed.status} ${owed.unpaidAt}`);
      await settleFinishedCalls(plus(afterCall, 60), call.id);
      check("the helper then leaves it alone", (await holdTries(only.id)).length === 1 && (await stretchesOf(call.id))[0].unpaidAt?.getTime() === owed.unpaidAt?.getTime());
      await removeSavedCards(afterCall, bookingId);
      check("the card that failed is removed", (await reload(bookingId)).stripePaymentMethodId === null);

      // What follows for the customer who owes (decisions 8 and 10).
      const OWED = Math.round((PRICE * 720) / 900);
      check("what he owes is the 12 minutes they talked ($16.00), not the 15 the bank was asked for", owed.bookedCents === OWED, `${owed.bookedCents}`);
      const mail = async (to: string) => db.select().from(schema.emailOutbox).where(and(eq(schema.emailOutbox.to, to), like(schema.emailOutbox.subject, "%did not go through%")));
      const [toBen, ...moreToBen] = await mail(ben.email);
      const [toAnna, ...moreToAnna] = await mail(anna.email);
      check("he gets one email: what he owes, and that he cannot ask for a new call until it is paid", moreToBen.length === 0 && toBen?.body.includes("You owe $16.00") && toBen.body.includes("cannot ask for or book a new call") && toBen.body.includes(`/calls/${call.id}`));
      check("she gets one email: the payment did not go through, and she is paid if he pays", moreToAnna.length === 0 && toAnna?.body.includes("($16.00)") && toAnna.body.includes("If they pay, you are paid"));
      const hisPage = await gatherCallPage(ben.id, call.id, afterCall, { sync: false });
      const herPage = await gatherCallPage(anna.id, call.id, afterCall, { sync: false });
      check("the call's page is his step to pay the $16.00", hisPage?.state === "owes" && hisPage.owed?.amount === "$16.00" && hisPage.owed.paid === false && hisPage.owedSoon === false, `${hisPage?.state} ${JSON.stringify(hisPage?.owed)}`);
      check("her page of the call says what was not paid, and offers her nothing to pay", herPage?.owed?.amount === "$16.00" && herPage.owed.paid === false && herPage.state !== "owes", `${herPage?.state}`);
      const hisApp = await callPageFor(ben, call.id, afterCall);
      const herApp = await callPageFor(anna, call.id, afterCall);
      check(
        "in the app the call's page is his step to pay the $16.00, in a shape every copy of the app can read",
        hisApp?.state === "pay" && hisApp.pay?.title === "You owe $16.00 for this call" && hisApp.pay.button === "Pay $16.00" && hisApp.details === null && hisApp.afterEnd === null && hisApp.cancel === null && hisApp.noLength?.label === "Call now",
        `${hisApp?.state} ${hisApp?.pay?.title}`,
      );
      check("in the app her page says what was not paid, and offers her nothing to pay", herApp?.state === "ended" && herApp.pay === null && Boolean(herApp.owedNote?.includes("payment of $16.00")), `${herApp?.state} ${herApp?.owedNote}`);
      const later = plus(afterCall, 10);
      const zoe = await host("zoe7");
      const free = await host("free7", 0);
      await on(zoe.id, later);
      await on(free.id, later);
      check("he cannot ask another host for a call now", await refusedWith(ask(ben, zoe.id, later), "You still owe for a call"));
      check("nor a host who does not charge", await refusedWith(B.askNow({ customer: ben, hostId: free.id, lengthMinutes: 15, requestKey: randomUUID(), agreedToCardTerms: true, seen: { pricePer15Cents: 0 }, now: later }), "You still owe for a call"));
      const cal = await person("cal7");
      const sameCard = await askWithCard(cal, zoe.id, later, "pm_card_chargeCustomerFail");
      check("the card that owes is refused on another account too, at the card step", sameCard.stage === "ran_out" && sameCard.endedReason === CARD_OWES, `${sameCard.stage} ${sameCard.endedReason ?? ""}`);
      const otherCard = await askWithCard(await person("dee7"), zoe.id, later, "pm_card_visa");
      check("another person with another card is not touched by it", otherCard.stage === "waiting", `${otherCard.stage} ${otherCard.endedReason ?? ""}`);
      await B.decline({ bookingId: otherCard.id, hostId: zoe.id, now: later }).catch(() => undefined);

      // He pays by hand, with another card.
      const started = await startPaymentFor(ben, call.id, later);
      check("the call's page lets him pay what he owes", "clientSecret" in started, JSON.stringify("refused" in started ? started.refused : {}));
      const toPay = (await stretchesOf(call.id))[0];
      const intent = await stripe().paymentIntents.retrieve(toPay.stripePaymentIntentId!);
      check("for exactly what he owes", intent.amount === OWED && intent.status !== "canceled", `${intent.amount} ${intent.status}`);
      await stripe().paymentIntents.confirm(intent.id, { payment_method: "pm_card_visa", return_url: "https://example.com/return" });
      const synced = await syncPaymentFor(ben.id, call.id, later);
      check("once his bank has said yes the money is held", "status" in synced && synced.status === "held", JSON.stringify(synced));
      const paidPage = await gatherCallPage(ben.id, call.id, later, { sync: false });
      check("his page of the call says that it is paid, and no longer asks for anything", paidPage?.owed?.paid === true && paidPage.state !== "owes", `${paidPage?.state} ${JSON.stringify(paidPage?.owed)}`);
      check("and her page no longer says that it is owed", (await gatherCallPage(anna.id, call.id, later, { sync: false }))?.owed?.paid === true);
      const paidApp = await callPageFor(ben, call.id, later);
      check("in the app his page says that it is paid, asks for nothing, and leads on to the call's results", paidApp?.state === "ended" && paidApp.pay === null && Boolean(paidApp.owedNote?.includes("You have paid the $16.00")) && paidApp.details !== null, `${paidApp?.state} ${paidApp?.owedNote}`);
      check("and in the app her page no longer says that it is owed", (await callPageFor(anna, call.id, later))?.owedNote === undefined);
      await keptOpen(zoe.id, plus(later, 1));
      check("and he owes nothing: he can ask for a call again, with no person at Connect involved", (await whyOwes(db, ben.id)) === null && (await ask(ben, zoe.id, plus(later, 1))).booking.stage === "card");
      await settleFinishedCalls(plus(call.startsAt, 24 * 60 + 10), call.id);
      const [paid] = await stretchesOf(call.id);
      check("the host's money for that call is taken like any other, with her share of it worked out", paid.status === "charged" && paid.chargedCents === OWED && (paid.originalHostShareCents ?? 0) > 0, `${paid.status} ${paid.chargedCents} ${paid.originalHostShareCents}`);
      const again = await syncPaymentFor(ben.id, call.id, plus(call.startsAt, 24 * 60 + 11));
      check("asked again later, his page is told of the payment he made, now taken", "status" in again && again.status === "charged", JSON.stringify(again));
    }

    // ----------------------------------------------------------------------
    console.log("\n8. A short call: one payment, after the call");
    {
      const anna = await host("anna8");
      const ben = await person("ben8");
      const t = nextHour();
      const { call } = await startCall(anna, ben, t);
      await bothJoin(call, call.startsAt);
      // They talk for 6 minutes and 40 seconds, then both hang up.
      await bothLeave(call, new Date(call.startsAt.getTime() + 400_000));
      await lookAt(call, askMoment(call.endsAt));
      check("nobody is in the call near its end, so nothing is asked during it", (await stretchesOf(call.id))[0].stripePaymentIntentId === null && (await callOf(call.id)).endsAt.getTime() === call.endsAt.getTime());
      await settleFinishedCalls(plus(call.endsAt, 5), call.id);
      check("until the room is known to be closed, nothing is asked on a guess", (await stretchesOf(call.id))[0].stripePaymentIntentId === null);
      const appWaits = await callPageFor(ben, call.id, plus(call.endsAt, 5));
      check("meanwhile his app's page of the ended call keeps looking: the bank's answer can still turn it into the step to pay", appWaits?.state === "ended" && appWaits.refreshSeconds === 15, `${appWaits?.state} ${appWaits?.refreshSeconds}`);
      await close(call, new Date(call.endsAt.getTime() + 1000));
      await settleFinishedCalls(plus(call.endsAt, 5), call.id);
      const [paid] = await stretchesOf(call.id);
      check("then the bank is asked for exactly the 400 seconds, in one payment", paid.status === "held" && paid.bookedCents === Math.round((PRICE * 400) / 900), `${paid.status} ${paid.bookedCents}`);
      check("and once the bank has said yes, the page stops looking", (await callPageFor(ben, call.id, plus(call.endsAt, 6)))?.refreshSeconds === null);
      await settleFinishedCalls(plus(call.startsAt, 24 * 60 + 10), call.id);
      const [taken] = await stretchesOf(call.id);
      check("and that is what is taken about a day later", taken.status === "charged" && taken.chargedCents === paid.bookedCents, `${taken.status} ${taken.chargedCents}`);
    }
    {
      const anna = await host("anna8b");
      const ben = await person("ben8b");
      const t = nextHour();
      const { call } = await startCall(anna, ben, t);
      // Nobody came.
      await close(call, new Date(call.endsAt.getTime() + 1000));
      await settleFinishedCalls(plus(call.endsAt, 5), call.id);
      const [nothing] = await stretchesOf(call.id);
      check("a call nobody came to costs nothing: its payment is closed and the bank was never asked", nothing.status === "closed_uncharged" && nothing.stripePaymentIntentId === null && nothing.unpaidAt === null, `${nothing.status}`);
    }
    {
      const anna = await host("anna8c");
      const ben = await person("ben8c");
      const t = nextHour();
      const { call } = await startCall(anna, ben, t, "pm_card_chargeCustomerFail");
      await bothJoin(call, call.startsAt);
      await bothLeave(call, new Date(call.startsAt.getTime() + 400_000));
      await close(call, new Date(call.endsAt.getTime() + 1000));
      // Before anything is known of his card, someone else asks another host with the same card: nothing stops that yet.
      const zoe = await host("zoe8c");
      const sentAt = plus(call.endsAt, 4);
      await on(zoe.id, sentAt);
      const waiting = await askWithCard(await person("eve8c"), zoe.id, sentAt, "pm_card_chargeCustomerFail");
      check("(a request with the same card, made before the card is known to owe, reaches the host)", waiting.stage === "waiting", `${waiting.stage} ${waiting.endedReason ?? ""}`);
      await settleFinishedCalls(plus(call.endsAt, 5), call.id);
      await keptOpen(zoe.id, new Date(sentAt.getTime() + 30_000));
      check("once the card owes, that request can no longer be accepted", await refusedWith(B.accept({ bookingId: waiting.id, hostId: zoe.id, now: new Date(sentAt.getTime() + 30_000) }), "can no longer be accepted"));
      const [refused] = await stretchesOf(call.id);
      check("when the bank says no after a short call, he owes exactly what he talked", refused.status === "awaiting_payment" && refused.unpaidAt !== null && refused.bookedCents === Math.round((PRICE * 400) / 900) && (await holdTries(refused.id)).length === 1, `${refused.status} ${refused.bookedCents}`);
    }

    // ----------------------------------------------------------------------
    console.log("\n9. A booked call later on: the call now ends 2 minutes before it");
    {
      const anna = await host("anna9");
      const ben = await person("ben9");
      const other = await person("other9");
      const t = nextHour();
      // Anna has a booked call 45 minutes from now.
      const booked = await takenFor(anna, other, plus(t, 45));
      const { call } = await startCall(anna, ben, t);
      check("the first 15 minutes fit whole", call.endsAt.getTime() - call.startsAt.getTime() === 15 * MINUTE);
      const ahead = (await payAfterLive(call, call.startsAt)).ahead;
      check(
        "from the first second both screens are told when the call ends and why: 2 minutes before her booked call",
        ahead?.why === "host_next" && ahead.at === new Date(booked.startsAt.getTime() - 2 * MINUTE).toISOString() && ahead.nextAt === booked.startsAt.toISOString(),
        JSON.stringify(ahead),
      );
      const appRoom = await roomFor(ben, call.id, call.startsAt);
      check(
        "the app's call screen is told the same from the first second, with both times as moments for the phone to write",
        JSON.stringify(appRoom?.payAfter?.first?.line) === JSON.stringify(["This call ends at ", { clock: new Date(booked.startsAt.getTime() - 2 * MINUTE).toISOString() }, " because Host anna9 has another call at ", { clock: booked.startsAt.toISOString() }, "."]),
        JSON.stringify(appRoom?.payAfter?.first?.line),
      );
      await bothJoin(call, call.startsAt);
      await lookAt(call, askMoment(call.endsAt));
      const longer = await callOf(call.id);
      const [, second] = await stretchesOf(call.id);
      check("after the bank's yes the call runs until 2 minutes before her booked call, not a whole hour", longer.endsAt.getTime() === booked.startsAt.getTime() - 2 * MINUTE && second.coversUntil.getTime() === longer.endsAt.getTime());
      const lastMinutes = (await payAfterLive(longer, askMoment(longer.endsAt))).ends;
      check("the countdown's reason is her booked call, with its time", lastMinutes?.why === "host_next" && lastMinutes.nextAt === booked.startsAt.toISOString(), JSON.stringify(lastMinutes));
      await lookAt(longer, askMoment(longer.endsAt));
      const [, last] = await stretchesOf(call.id);
      check("near that end the bank is not asked during the call: there is no more time to give", last.stripePaymentIntentId === null && (await callOf(call.id)).endsAt.getTime() === longer.endsAt.getTime() && (await callOf(call.id)).payAfterStop === null);
    }

    // ----------------------------------------------------------------------
    console.log("\n10. One of them leaves without the call's button: 30 seconds later the call is over, and both are free again");
    {
      const anna = await host("anna10");
      const ben = await person("ben10");
      const cal = await person("cal10");
      const t = nextHour();
      const { bookingId, call } = await startCall(anna, ben, t);
      await bothJoin(call, call.startsAt);
      await lookAt(call, askMoment(call.endsAt));
      const longer = await callOf(call.id);
      const seconds = (from: Date, count: number) => new Date(from.getTime() + count * 1000);
      // (`inRoom`: who the video service says is connected at that moment.)
      const look = (at: Date, inRoom: string[]) => endLeftCalls(at, { onlyCallId: call.id, clock: () => at, inRoom: async () => inRoom });
      const endOf = async () => (await callOf(call.id)).endsAt.getTime();
      check("(the call was given its hour: it would run until minute 75)", longer.endsAt.getTime() === call.startsAt.getTime() + 75 * MINUTE);
      // Ben's connection drops 8 minutes in and comes back by itself 10 seconds later.
      const dropped = plus(call.startsAt, 8);
      await said(call, ben.id, "participant_left", dropped);
      await said(call, ben.id, "participant_joined", seconds(dropped, 10), "_again");
      await look(seconds(dropped, 40), [anna.id, ben.id]);
      check("a connection that comes back by itself within 30 seconds is not a leaving", (await endOf()) === longer.endsAt.getTime());
      // Ben closes the page 20 minutes in. Anna is still in the call.
      const left = plus(call.startsAt, 20);
      await said(call, ben.id, "participant_left", left, "_again");
      await look(seconds(left, 25), [anna.id]);
      check("for 30 seconds the call goes on: he may come back", (await endOf()) === longer.endsAt.getTime());
      const overAt = seconds(left, 31);
      await look(overAt, [anna.id, ben.id]);
      check("as long as the video service still has him in the room, it goes on", (await endOf()) === longer.endsAt.getTime());
      await look(overAt, [anna.id]);
      const over = await callOf(call.id);
      check("with one of them out of it for 30 seconds, the call is over at that moment, for both", over.endsAt.getTime() === overAt.getTime() && (await reload(bookingId)).endsAt.getTime() === overAt.getTime() && over.safetyEndedAt === null);
      const taken = async (userId: string) => (await busyOf(userId)).find((entry) => entry.bookingId === bookingId)?.endsAt.getTime();
      check("both are free again 2 minutes later, and not only at the end of the hour", (await taken(anna.id)) === overAt.getTime() + 2 * MINUTE && (await taken(ben.id)) === overAt.getTime() + 2 * MINUTE);
      await look(plus(overAt, 1), []);
      check("a second look changes nothing", (await endOf()) === overAt.getTime());
      const later = plus(overAt, 3);
      await on(anna.id, later);
      const next = await askWithCard(cal, anna.id, later);
      check("she can slide \"Available now\" on again, and the next caller reaches her", next.stage === "waiting", `${next.stage} ${next.endedReason ?? ""}`);
      await lookAt(over, askMoment(longer.endsAt));
      check("the bank is not asked during a call that is over", (await stretchesOf(call.id))[1].stripePaymentIntentId === null);
      // (Closing the room puts Anna out: the video service says so.)
      await said(call, anna.id, "participant_left", seconds(overAt, 1));
      await close(over, new Date(overAt.getTime() + 1000));
      await settleFinishedCalls(plus(overAt, 5), call.id);
      const [first, second] = await stretchesOf(call.id);
      // Of the hour, they talked 5 minutes together (minute 15 to minute 20).
      check("the money is as for any call: the first 15 minutes are held, and the 5 minutes of the hour are asked for after it", first.status === "held" && first.bookedCents === PRICE && second.status === "held" && second.bookedCents === Math.round((PRICE * 300) / 900), `${first.status} ${second.status} ${second.bookedCents}`);
    }
    {
      const anna = await host("anna10b");
      const ben = await person("ben10b");
      const cal = await person("cal10b");
      const t = nextHour();
      const { bookingId, call } = await startCall(anna, ben, t);
      const seconds = (from: Date, count: number) => new Date(from.getTime() + count * 1000);
      const look = (at: Date, inRoom: string[]) => endLeftCalls(at, { onlyCallId: call.id, clock: () => at, inRoom: async () => inRoom });
      const endOf = async () => (await callOf(call.id)).endsAt.getTime();
      const tab = "web:check-tab";
      const written = async (hostId: string) => (await db.select().from(schema.hostCalendars).where(eq(schema.hostCalendars.userId, hostId)))[0].againAfterCall;
      check("accepting a call now writes the call on her calendar, wherever she accepted", (await written(anna.id)) === call.id);
      // Anna accepted and is in the call. Ben never arrives (plans/151, part 6).
      await said(call, anna.id, "participant_joined", call.startsAt);
      await look(seconds(call.startsAt, 50), [anna.id]);
      check("a call one of them has not come to goes on for its first minute: he may still come", (await endOf()) === call.endsAt.getTime());
      const early = await N.availableAgain({ hostId: anna.id, now: seconds(call.startsAt, 50), place: tab });
      check("while her call now runs she is not made available again: the place she is at is told to ask later", early.wait && !early.state.on && (await N.liveForHost(anna.id, seconds(call.startsAt, 50), tab)).again === undefined);
      const overAt = seconds(call.startsAt, 61);
      await look(overAt, [anna.id, ben.id]);
      check("with both in the room by the video service's word, it goes on even without the message that he came", (await endOf()) === call.endsAt.getTime());
      await look(overAt, [anna.id]);
      const over = await callOf(call.id);
      check("a minute after its start, a call one of them never came to is over, for both", over.endsAt.getTime() === overAt.getTime() && (await reload(bookingId)).endsAt.getTime() === overAt.getTime() && over.safetyEndedAt === null);
      const taken = async (userId: string) => (await busyOf(userId)).find((entry) => entry.bookingId === bookingId)?.endsAt.getTime();
      check("both are free again 2 minutes later, and not only after the first 15 minutes", (await taken(anna.id)) === overAt.getTime() + 2 * MINUTE && (await taken(ben.id)) === overAt.getTime() + 2 * MINUTE);
      // Someone else asks for her call's page: nothing of hers is switched.
      const notHers = await N.availableAgain({ hostId: ben.id, now: seconds(overAt, 2), place: tab });
      const told = await N.liveForHost(anna.id, seconds(overAt, 2), tab);
      check("only the host of that call is made available again by it, and her places are told that it is over", !notHers.wait && !notHers.state.on && !told.on && told.again === true);
      const backAt = seconds(overAt, 3);
      const back = await N.availableAgain({ hostId: anna.id, now: backAt, place: tab });
      check("when her call now is over she is available again by itself, kept on by the place that asked", !back.wait && back.state.on && back.state.mine && (await N.liveForHost(anna.id, backAt, tab)).on && (await written(anna.id)) === null);
      check("during her 2 minutes after the call nobody can call her yet", (await B.instantOffer(anna.id, backAt)) === null);
      const free = seconds(overAt, 121);
      await keptOpen(anna.id, free);
      const next = await askWithCard(cal, anna.id, free);
      check("after them the next caller reaches her, without her sliding anything", next.stage === "waiting", `${next.stage} ${next.endedReason ?? ""}`);
      const twice = await N.availableAgain({ hostId: anna.id, now: free, place: "web:another-tab" });
      check("asked again from another place, the period that runs is left as it is: each call has one try", twice.state.on && !twice.state.mine && (await N.liveForHost(anna.id, free, tab)).mine);
      await said(call, anna.id, "participant_left", seconds(overAt, 1));
      await close(over, seconds(overAt, 1));
      await settleFinishedCalls(plus(overAt, 5), call.id);
      const [first] = await stretchesOf(call.id);
      check("nothing is charged for a call one of them never came to", (first.chargedCents ?? 0) === 0, `${first.status} ${first.chargedCents}`);
    }
    {
      // Too late, or with something of hers coming up: she stays off.
      const anna = await host("anna10f");
      const ben = await person("ben10f");
      const dan = await person("dan10f");
      const { call } = await startCall(anna, ben, nextHour());
      const seconds = (from: Date, count: number) => new Date(from.getTime() + count * 1000);
      const overAt = seconds(call.startsAt, 61);
      await endLeftCalls(overAt, { onlyCallId: call.id, clock: () => overAt, inRoom: async () => [] });
      check("a call neither of them came to is over after a minute too", (await callOf(call.id)).endsAt.getTime() === overAt.getTime());
      const booked = await takenFor(anna, dan, plus(overAt, 8));
      const soon = await N.availableAgain({ hostId: anna.id, now: seconds(overAt, 5), place: "web:check-tab" });
      check("with a booked call of hers within 10 minutes she is not switched on, and is told nothing", !soon.wait && !soon.state.on);
      await db.delete(schema.busyEntries).where(eq(schema.busyEntries.bookingId, booked.id));
      await db.delete(schema.bookings).where(eq(schema.bookings.id, booked.id));
      const again = await N.availableAgain({ hostId: anna.id, now: seconds(overAt, 10), place: "web:check-tab" });
      check("that was the call's one try: a later asking switches nothing", !again.wait && !again.state.on);
      // (For the next cases the call is written back on her calendar by hand.)
      const writeBack = () => db.update(schema.hostCalendars).set({ againAfterCall: call.id }).where(eq(schema.hostCalendars.userId, anna.id));
      await writeBack();
      const late = await N.availableAgain({ hostId: anna.id, now: plus(overAt, 6), place: "web:check-tab" });
      check("more than 5 minutes after the call's end nothing switches her on any more", !late.wait && !late.state.on);
      await writeBack();
      check("(and her places are no longer told to ask)", (await N.liveForHost(anna.id, plus(overAt, 6), "web:check-tab")).again === undefined);
      const inTime = await N.availableAgain({ hostId: anna.id, now: plus(overAt, 4), place: "web:check-tab" });
      check("(within the 5 minutes it does)", inTime.state.on);
      // Her own hand on the slide is the last word.
      await writeBack();
      await N.setAvailableNow({ hostId: anna.id, on: false, now: plus(overAt, 4) });
      const afterOff = await N.availableAgain({ hostId: anna.id, now: plus(overAt, 4), place: "web:check-tab" });
      check("after she slid it off herself, nothing switches her on again", !afterOff.wait && !afterOff.state.on);
      // The same when her own switch lands between the asking's look and its switch: the switch is for that call only.
      const lateSwitch = await N.setAvailableNow({ hostId: anna.id, on: true, now: plus(overAt, 4), place: "web:check-tab", againFor: call.id });
      check("(the switch itself is only made while that call still stands on her calendar)", !lateSwitch.on && !(await N.liveForHost(anna.id, plus(overAt, 4), "web:check-tab")).on);
    }
    {
      // Ben was in the call, but the message that he came never arrived. Two minutes in, his connection drops.
      const anna = await host("anna10g");
      const ben = await person("ben10g");
      const { call } = await startCall(anna, ben, nextHour());
      const seconds = (from: Date, count: number) => new Date(from.getTime() + count * 1000);
      const look = (at: Date, inRoom: string[]) => endLeftCalls(at, { onlyCallId: call.id, clock: () => at, inRoom: async () => inRoom });
      const endOf = async () => (await callOf(call.id)).endsAt.getTime();
      await said(call, anna.id, "participant_joined", call.startsAt);
      await look(seconds(call.startsAt, 65), [anna.id, ben.id]);
      const leftAt = seconds(call.startsAt, 120);
      await said(call, ben.id, "participant_left", leftAt);
      await look(seconds(leftAt, 5), [anna.id]);
      check("someone the video service has only said \"left\" of was in the call: he has his 30 seconds, not the minute's ending", (await endOf()) === call.endsAt.getTime());
      await look(seconds(leftAt, 31), [anna.id]);
      check("and after them the call is over", (await endOf()) === seconds(leftAt, 31).getTime());
    }

    {
      // Ben's connection drops and comes back, but the message that he is back never arrives. Minutes later he leaves.
      const anna = await host("anna10c");
      const ben = await person("ben10c");
      const { call } = await startCall(anna, ben, nextHour());
      await bothJoin(call, call.startsAt);
      const seconds = (from: Date, count: number) => new Date(from.getTime() + count * 1000);
      const look = (at: Date, inRoom: string[]) => endLeftCalls(at, { onlyCallId: call.id, clock: () => at, inRoom: async () => inRoom });
      const endOf = async () => (await callOf(call.id)).endsAt.getTime();
      await said(call, ben.id, "participant_left", plus(call.startsAt, 4));
      await look(plus(call.startsAt, 6), [anna.id, ben.id]);
      check("he is back in the room though no message said so: the call goes on", (await endOf()) === call.endsAt.getTime());
      const leftAgain = plus(call.startsAt, 9);
      await said(call, ben.id, "participant_left", leftAgain, "_again");
      await look(seconds(leftAgain, 5), [anna.id]);
      check("when he then leaves, he has his 30 seconds like anyone", (await endOf()) === call.endsAt.getTime());
      await look(seconds(leftAgain, 31), [anna.id]);
      check("and after them the call is over", (await endOf()) === seconds(leftAgain, 31).getTime());
    }
    {
      // Ben is back in the room without a message. Then Anna leaves for good.
      const anna = await host("anna10d");
      const ben = await person("ben10d");
      const { call } = await startCall(anna, ben, nextHour());
      await bothJoin(call, call.startsAt);
      const seconds = (from: Date, count: number) => new Date(from.getTime() + count * 1000);
      await said(call, ben.id, "participant_left", plus(call.startsAt, 4));
      const annaLeft = plus(call.startsAt, 7);
      await said(call, anna.id, "participant_left", annaLeft);
      const at = seconds(annaLeft, 31);
      await endLeftCalls(at, { onlyCallId: call.id, clock: () => at, inRoom: async () => [ben.id] });
      check("his being back without a message does not keep her leaving from ending the call", (await callOf(call.id)).endsAt.getTime() === at.getTime());
    }

    {
      // Ben left long ago by what was known when the look began. While it runs, word arrives that he was back and left again.
      const anna = await host("anna10e");
      const ben = await person("ben10e");
      const { call } = await startCall(anna, ben, nextHour());
      await bothJoin(call, call.startsAt);
      const seconds = (from: Date, count: number) => new Date(from.getTime() + count * 1000);
      const left = plus(call.startsAt, 4);
      await said(call, ben.id, "participant_left", left);
      const at = seconds(left, 31);
      await said(call, ben.id, "participant_joined", seconds(at, 1), "_back");
      await said(call, ben.id, "participant_left", seconds(at, 2), "_back");
      await endLeftCalls(at, { onlyCallId: call.id, clock: () => at, inRoom: async () => [anna.id] });
      check("word of a return and a second leaving that came in during the look: the call goes on", (await callOf(call.id)).endsAt.getTime() === call.endsAt.getTime());
      const later = seconds(at, 33);
      await endLeftCalls(later, { onlyCallId: call.id, clock: () => later, inRoom: async () => [anna.id] });
      check("and 30 seconds after that second leaving it is over", (await callOf(call.id)).endsAt.getTime() === later.getTime());
    }

    // ----------------------------------------------------------------------
    console.log("\n11. \"End call now\" on such a call: both are free at once");
    {
      const anna = await host("anna11");
      const ben = await person("ben11");
      const t = nextHour();
      const { bookingId, call } = await startCall(anna, ben, t);
      await bothJoin(call, call.startsAt);
      await lookAt(call, askMoment(call.endsAt));
      const longer = await callOf(call.id);
      const pressedAt = plus(call.startsAt, 20);
      const outcome = await endCallNow({ call: longer, by: ben.id, now: pressedAt });
      const ended = await callOf(call.id);
      check("Ben ends the call 20 minutes in: it is over at his press, not at the end of the hour", outcome.state === "ended" && ended.safetyEndedAt?.getTime() === pressedAt.getTime() && ended.endsAt.getTime() === pressedAt.getTime(), outcome.state);
      const taken = async (userId: string) => (await busyOf(userId)).find((entry) => entry.bookingId === bookingId)?.endsAt.getTime();
      check("both are free again 2 minutes after the press, and not at the end of the hour", (await taken(anna.id)) === pressedAt.getTime() + 2 * MINUTE && (await taken(ben.id)) === pressedAt.getTime() + 2 * MINUTE);
      await bothLeave(call, pressedAt);
      if (!ended.closedAt) await close(ended, new Date(pressedAt.getTime() + 1000));
      await settleFinishedCalls(plus(pressedAt, 5), call.id);
      const [first, second] = await stretchesOf(call.id);
      check("he pays for the minutes they talked, not for the rest of the hour: 5 minutes of it are asked for", first.status === "held" && second.status === "held" && second.bookedCents === Math.round((PRICE * 300) / 900), `${first.status} ${second.status} ${second.bookedCents}`);
    }

    // ----------------------------------------------------------------------
    console.log("\n12. An account is paused during the call: no more time");
    {
      const anna = await host("anna12");
      const ben = await person("ben12");
      const t = nextHour();
      const { call } = await startCall(anna, ben, t);
      await bothJoin(call, call.startsAt);
      await db.update(schema.user).set({ pausedAt: plus(call.startsAt, 5) }).where(eq(schema.user.id, ben.id));
      check("the countdown's reason is that no more time can be added, and says nothing of an account", (await payAfterLive(call, askMoment(call.endsAt))).ends?.why === "no_more");
      await lookAt(call, askMoment(call.endsAt));
      const [during] = await stretchesOf(call.id);
      check("the call keeps its end, and the bank is not asked during it", during.stripePaymentIntentId === null && (await callOf(call.id)).endsAt.getTime() === call.endsAt.getTime() && (await callOf(call.id)).payAfterStop === null);
      await bothLeave(call, call.endsAt);
      await close(call, new Date(call.endsAt.getTime() + 1000));
      await settleFinishedCalls(plus(call.endsAt, 5), call.id);
      const [after] = await stretchesOf(call.id);
      check("what was used is still asked for after the call: the 15 minutes", after.status === "held" && after.bookedCents === PRICE, `${after.status} ${after.bookedCents}`);
    }

    // ----------------------------------------------------------------------
    console.log("\n13. A known card: the bank's first question near minute 12 is left out (plans/152, part 3)");
    {
      // A card nobody else in this script uses: Stripe's mark of a test card number is the same for everyone who types it.
      const CARD = "pm_card_mastercard";
      const anna = await host("anna13");
      const zoe = await host("zoe13");
      // (A third host: a customer may send a host three requests a day.)
      const mia = await host("mia13");
      const ben = await person("ben13");
      // These calls run for more than an hour of made-up time, so each begins well after the one before.
      const far = () => {
        hour += 4;
        return nextHour();
      };
      const minutesOf = (call: Call) => (call.endsAt.getTime() - call.startsAt.getTime()) / MINUTE;
      const priceOf = (seconds: number) => Math.round((PRICE * seconds) / 900);
      /** A call nobody came to: closed, and its payment with it, so that nothing of it waits. */
      const unused = async (call: Call) => {
        await close(call, new Date(call.endsAt.getTime() + 1000));
        await settleFinishedCalls(plus(call.endsAt, 5), call.id);
      };
      const takenUntil = async (userId: string, bookingId: string) => (await busyOf(userId)).find((entry) => entry.bookingId === bookingId)?.endsAt.getTime();

      // --- The first call: 75 minutes with a card that has paid for nothing yet. Both parts are held during it. ---
      const one = await startCall(anna, ben, far(), CARD);
      check("a card that has paid for nothing yet gets the first 15 minutes", minutesOf(one.call) === 15, `${minutesOf(one.call)}`);
      const mark = (await reload(one.bookingId)).cardFingerprint!;
      const known = (customerId: string, fingerprint = mark, price = PRICE) => cardIsKnown(db, { customerId, fingerprint, pricePer15Cents: price, currency: "usd" });
      await bothJoin(one.call, one.call.startsAt);
      await lookAt(one.call, askMoment(one.call.endsAt));
      const oneLonger = await callOf(one.call.id);
      await lookAt(oneLonger, askMoment(oneLonger.endsAt));
      const oneLongest = await callOf(one.call.id);
      // Both hang up when the 75 minutes are over; the third part is never used.
      await bothLeave(one.call, oneLonger.endsAt);
      await close(oneLongest, new Date(oneLongest.endsAt.getTime() + 1000));
      await settleFinishedCalls(plus(oneLongest.endsAt, 5), one.call.id);
      const heldParts = await stretchesOf(one.call.id);
      check("it was asked twice during the call, as always: $20.00 near minute 13 and $80.00 near minute 73", heldParts[0]?.status === "held" && heldParts[0].bookedCents === PRICE && heldParts[1]?.status === "held" && heldParts[1].bookedCents === PRICE * 4, heldParts.map((part) => `${part.status} ${part.bookedCents}`).join(", "));

      // --- The same day, before that money is taken: the card is not known yet. ---
      check("while that call still waits to be charged, the card is not known", (await known(ben.id)) === false);
      const early = await startCall(zoe, ben, far(), CARD);
      check("so a second call on the same day is tested near minute 12 again", minutesOf(early.call) === 15, `${minutesOf(early.call)}`);
      await unused(early.call);

      // --- A day later the money is taken: $100.00 in all, the price of 75 minutes with these hosts. ---
      await settleFinishedCalls(plus(one.call.startsAt, 24 * 60 + 10), one.call.id);
      const paidParts = await stretchesOf(one.call.id);
      check("a day later the card has paid $100.00, and nothing of its calls waits", paidParts.reduce((sum, part) => sum + (part.chargedCents ?? 0), 0) === PRICE * 5 && paidParts.every((part) => part.status === "charged" || part.status === "closed_uncharged") && (await stretchesOf(early.call.id)).every((part) => part.status === "closed_uncharged"), paidParts.map((part) => `${part.status} ${part.chargedCents}`).join(", "));
      check("now the card is known at this price", (await known(ben.id)) === true);
      check("and not at a price whose 75 minutes cost more than it has paid", (await known(ben.id, mark, PRICE + 100)) === false);
      const cal = await person("cal13");
      check("it is the card that is known: on another person's account too", (await known(cal.id)) === true);
      check("and another card of his is not", (await known(ben.id, `fp_check_${RUN}_other`)) === false);

      // --- The same second, on two accounts: of two calls with one card, only one gets the 75 minutes. ---
      const tBoth = far();
      await on(zoe.id, tBoth);
      await on(mia.id, tBoth);
      const benAsks = await askWithCard(ben, zoe.id, tBoth, CARD);
      const calAsks = await askWithCard(cal, mia.id, tBoth, CARD);
      const bothAt = new Date(tBoth.getTime() + 40_000);
      await keptOpen(zoe.id, bothAt);
      await keptOpen(mia.id, bothAt);
      const accepted = await Promise.all([B.accept({ bookingId: benAsks.id, hostId: zoe.id, now: bothAt }), B.accept({ bookingId: calAsks.id, hostId: mia.id, now: bothAt })]);
      const atOnce = await Promise.all(accepted.map(({ callId }) => callOf(callId)));
      check("two hosts accept in the same second, on two accounts with this one card: one call gets 75 minutes, the other is tested near minute 12", atOnce.map(minutesOf).sort((a, b) => a - b).join() === "15,75", atOnce.map(minutesOf).join());
      for (const call of atOnce) await unused(call);

      // --- The second call, with a host the card never paid: 75 minutes at once, and a short call is one payment. ---
      const two = await startCall(zoe, ben, far(), CARD);
      const twoRequest = await reload(two.bookingId);
      const [twoOwn, ...twoMore] = await stretchesOf(two.call.id);
      check("the known card's first part is 75 minutes, with a host it never paid", minutesOf(two.call) === 75, `${minutesOf(two.call)}`);
      check("one payment stands for those 75 minutes, and nothing is asked of the bank yet", twoMore.length === 0 && twoOwn.payAfter === true && twoOwn.status === "awaiting_payment" && twoOwn.stripePaymentIntentId === null && twoOwn.bookedCents === PRICE * 5 && twoOwn.coversUntil.getTime() === two.call.endsAt.getTime(), `${twoOwn.status} ${twoOwn.bookedCents}`);
      check("the request carries that first part", twoRequest.lengthMinutes === 75 && twoRequest.totalCents === PRICE * 5 && twoRequest.endsAt.getTime() === two.call.endsAt.getTime(), `${twoRequest.lengthMinutes} ${twoRequest.totalCents}`);
      check("both are taken until its end and the 2 minutes after", (await takenUntil(zoe.id, two.bookingId)) === two.call.endsAt.getTime() + 2 * MINUTE && (await takenUntil(ben.id, two.bookingId)) === two.call.endsAt.getTime() + 2 * MINUTE);
      await bothJoin(two.call, two.call.startsAt);
      const running = (await callsFor(ben, "coming", 1, plus(two.call.startsAt, 5))).calls.find((row) => row.id === two.call.id);
      check("in his list the running call reads \"No fixed length\", not 75 minutes", running?.noLength === "No fixed length", JSON.stringify(running?.noLength));
      const minute13 = askMoment(plus(two.call.startsAt, 15));
      await lookAt(two.call, minute13);
      check("near minute 12 the bank is not asked, and the call keeps its end", (await stretchesOf(two.call.id))[0].stripePaymentIntentId === null && (await holdTries(twoOwn.id)).length === 0 && (await callOf(two.call.id)).endsAt.getTime() === two.call.endsAt.getTime());
      check("and neither screen is told that anything ends the call", (await payAfterLive(two.call, minute13)).ends === null);
      // Both hang up 22 minutes in. Half a minute later the helper ends the call.
      const hungUp = plus(two.call.startsAt, 22);
      await bothLeave(two.call, hungUp);
      const overAt = new Date(hungUp.getTime() + 31_000);
      await endLeftCalls(overAt, { onlyCallId: two.call.id, clock: () => overAt, inRoom: async () => [] });
      const twoOver = await callOf(two.call.id);
      check("the call is over then, and both are free 2 minutes later, not after the 75 minutes", twoOver.endsAt.getTime() === overAt.getTime() && (await takenUntil(zoe.id, two.bookingId)) === overAt.getTime() + 2 * MINUTE && (await takenUntil(ben.id, two.bookingId)) === overAt.getTime() + 2 * MINUTE);
      await close(twoOver, new Date(overAt.getTime() + 1000));
      await settleFinishedCalls(plus(overAt, 5), two.call.id);
      const [twoHeld, ...twoNone] = await stretchesOf(two.call.id);
      check("after the call the bank is asked once, for exactly the 22 minutes: one payment", twoNone.length === 0 && twoHeld.status === "held" && twoHeld.bookedCents === priceOf(22 * 60) && (await holdTries(twoHeld.id)).length === 1, `${twoHeld.status} ${twoHeld.bookedCents}`);
      check("while this call waits to be charged, the card that was known is not: a next call that day is tested again", (await known(ben.id)) === false && (await known(cal.id)) === false);
      // (His list reads the real clock, and these times are made up, so what it says of the call once it is over is
      // not played here: a call that is over has its real end, checked above, and the list then gives its minutes.)
      await settleFinishedCalls(plus(two.call.startsAt, 24 * 60 + 10), two.call.id);
      const [twoPaid] = await stretchesOf(two.call.id);
      check("and that one payment is what is taken a day later", twoPaid.status === "charged" && twoPaid.chargedCents === priceOf(22 * 60), `${twoPaid.status} ${twoPaid.chargedCents}`);

      // --- A long call with the known card: the bank is asked for the first time near minute 72, for 75 minutes. ---
      const three = await startCall(anna, ben, far(), CARD);
      check("the card is still known: 75 minutes again", minutesOf(three.call) === 75, `${minutesOf(three.call)}`);
      await bothJoin(three.call, three.call.startsAt);
      check("near the end of the 75 minutes, while the bank's yes is not in, the countdown's reason would be the wait for the bank", (await payAfterLive(three.call, askMoment(three.call.endsAt))).ends?.why === "waiting");
      await lookAt(three.call, askMoment(three.call.endsAt));
      const threeLonger = await callOf(three.call.id);
      const [threeFirst, threeSecond, ...threeMore] = await stretchesOf(three.call.id);
      check("near minute 73 the bank is asked for the first time, for the whole 75 minutes ($100.00), and says yes", threeFirst.status === "held" && threeFirst.bookedCents === PRICE * 5 && (await holdTries(threeFirst.id)).length === 1, `${threeFirst.status} ${threeFirst.bookedCents}`);
      check("the call gets its next hour, with a payment of its own, as always", threeMore.length === 0 && threeLonger.endsAt.getTime() === three.call.endsAt.getTime() + 60 * MINUTE && threeSecond?.status === "awaiting_payment" && threeSecond.bookedCents === PRICE * 4 && threeSecond.coversFrom.getTime() === three.call.endsAt.getTime());
      // Both hang up 80 minutes in.
      const threeLeft = plus(three.call.startsAt, 80);
      await bothLeave(three.call, threeLeft);
      const threeOverAt = new Date(threeLeft.getTime() + 31_000);
      await endLeftCalls(threeOverAt, { onlyCallId: three.call.id, clock: () => threeOverAt, inRoom: async () => [] });
      await close(await callOf(three.call.id), new Date(threeOverAt.getTime() + 1000));
      await settleFinishedCalls(plus(threeOverAt, 5), three.call.id);
      await settleFinishedCalls(plus(three.call.startsAt, 24 * 60 + 10), three.call.id);
      const [threePaidFirst, threePaidSecond] = await stretchesOf(three.call.id);
      check("an 80-minute call is two payments where it was three: $100.00 for the 75 minutes and the 5 minutes after them", threePaidFirst.status === "charged" && threePaidFirst.chargedCents === PRICE * 5 && threePaidSecond.status === "charged" && threePaidSecond.chargedCents === priceOf(5 * 60), `${threePaidFirst.status} ${threePaidFirst.chargedCents} ${threePaidSecond.status} ${threePaidSecond.chargedCents}`);

      // --- The first part is cut short by a booked call, as every part is. ---
      const t4 = far();
      const booked = await takenFor(anna, await person("other13"), plus(t4, 40));
      const four = await startCall(anna, ben, t4, CARD);
      check("a booked call of hers cuts the known card's first part too: it ends 2 minutes before it", four.call.endsAt.getTime() === booked.startsAt.getTime() - 2 * MINUTE && (await stretchesOf(four.call.id))[0].bookedCents === priceOf((four.call.endsAt.getTime() - four.call.startsAt.getTime()) / 1000), `${minutesOf(four.call)}`);
      await unused(four.call);

      // --- A request sent under the older card words was told "the first 15 minutes", and keeps them. ---
      const t5 = far();
      await on(mia.id, t5);
      const olderWords = await askWithCard(ben, mia.id, t5, CARD);
      await db.update(schema.bookings).set({ cardConsentVersion: "2026-12-pay-after-c" }).where(eq(schema.bookings.id, olderWords.id));
      await keptOpen(mia.id, new Date(t5.getTime() + 40_000));
      const five = await callOf((await B.accept({ bookingId: olderWords.id, hostId: mia.id, now: new Date(t5.getTime() + 40_000) })).callId);
      check("a request sent under the older card words keeps the first 15 minutes, whatever its card", minutesOf(five) === 15, `${minutesOf(five)}`);
      await unused(five);

      // --- A dispute at a bank, however it ended, and the card is not known. ---
      const disputeId = `dp_check_${RUN}`;
      await db.insert(schema.disputes).values({ id: disputeId, paymentId: paidParts[0].id, hostId: anna.id, customerId: ben.id, amountCents: PRICE, reason: "fraudulent", stage: "chargeback", status: "won", outcome: "won", endedAt: plus(one.call.startsAt, 60), openedAt: one.call.startsAt });
      check("after a dispute at a bank, also one that was won, the card is not known: for him, and on another account", (await known(ben.id)) === false && (await known(cal.id)) === false);
      await db.delete(schema.disputes).where(eq(schema.disputes.id, disputeId));
      check("(without it, it is known again)", (await known(ben.id)) === true);
      // The same while only the payment carries the mark (the dispute's own record can come late), also on a payment
      // that is not for a call now. (One of his payments is made such a payment by hand, and the card stays known.)
      await db.update(schema.payments).set({ payAfter: false }).where(eq(schema.payments.id, paidParts[0].id));
      check("(a payment of his that is not for a call now: the card is still known)", (await known(ben.id)) === true);
      await db.update(schema.payments).set({ disputeOpen: true }).where(eq(schema.payments.id, paidParts[0].id));
      check("a dispute marked on such a payment, with no record of it yet, and the card is not known: for him, and on another account", (await known(ben.id)) === false && (await known(cal.id)) === false);
      await db.update(schema.payments).set({ payAfter: true, disputeOpen: false }).where(eq(schema.payments.id, paidParts[0].id));
      check("(without the mark, it is known again)", (await known(ben.id)) === true);

      // --- The known card has no money any more: the bank says no near minute 73, and 75 minutes are unpaid. ---
      const t6 = far();
      await on(zoe.id, t6);
      const sixSent = await askWithCard(ben, zoe.id, t6, CARD);
      // The same card as far as the app can tell, but the bank now refuses it: a card that can be saved and fails when
      // money is asked of it, put in the place of his own on the request by hand.
      const [atStripe] = await db.select().from(schema.stripeCustomers).where(eq(schema.stripeCustomers.userId, ben.id));
      const failing = await stripe().paymentMethods.attach("pm_card_chargeCustomerFail", { customer: atStripe.stripeCustomerId });
      await db.update(schema.bookings).set({ stripePaymentMethodId: failing.id }).where(eq(schema.bookings.id, sixSent.id));
      await keptOpen(zoe.id, new Date(t6.getTime() + 40_000));
      const six = await callOf((await B.accept({ bookingId: sixSent.id, hostId: zoe.id, now: new Date(t6.getTime() + 40_000) })).callId);
      check("the card is known when she accepts: 75 minutes", minutesOf(six) === 75, `${minutesOf(six)}`);
      await bothJoin(six, six.startsAt);
      await lookAt(six, askMoment(six.endsAt));
      const sixStopped = await callOf(six.id);
      const [sixOnly, ...sixMore] = await stretchesOf(six.id);
      check("near minute 73 the bank says no: the call gets no more time, nothing is held, and the card was tried once", sixStopped.payAfterStop === "bank_no" && sixStopped.endsAt.getTime() === six.endsAt.getTime() && sixMore.length === 0 && sixOnly.status === "awaiting_payment" && (await holdTries(sixOnly.id)).length === 1, `${sixStopped.payAfterStop} ${sixOnly.status}`);
      await bothLeave(six, six.endsAt);
      await close(six, new Date(six.endsAt.getTime() + 1000));
      await settleFinishedCalls(plus(six.endsAt, 5), six.id);
      const [sixOwed] = await stretchesOf(six.id);
      check("he owes for the whole 75 minutes ($100.00): that is the most one failed check can leave unpaid", sixOwed.status === "awaiting_payment" && sixOwed.unpaidAt !== null && sixOwed.bookedCents === PRICE * 5 && (await whyOwes(db, ben.id)) !== null, `${sixOwed.status} ${sixOwed.bookedCents}`);
      check("and the card is not known any more, on any account", (await known(ben.id)) === false && (await known(cal.id)) === false);

      // --- He pays what he owed (written by hand here). The card works again, and is never known again. ---
      await db.update(schema.payments).set({ status: "charged", chargedCents: sixOwed.bookedCents, chargedAt: plus(six.endsAt, 60) }).where(eq(schema.payments.id, sixOwed.id));
      check("once it is paid he owes nothing", (await whyOwes(db, ben.id)) === null);
      check("but a card that once owed stays unknown", (await known(ben.id)) === false && (await known(cal.id)) === false);
      // (The same with the bank's "no" taken off the call by hand: a refusal that came only after a call leaves the same mark.)
      await db.update(schema.calls).set({ payAfterStop: null }).where(eq(schema.calls.id, six.id));
      check("the mark of the debt alone is enough, without a bank's no during the call", (await known(ben.id)) === false && (await known(cal.id)) === false);
      const seven = await startCall(mia, ben, far(), CARD);
      check("so his next call is tested near minute 12 again", minutesOf(seven.call) === 15, `${minutesOf(seven.call)}`);
      await unused(seven.call);
    }
  } finally {
    const people = made.length ? made : ["-"];
    const mine = await db.select({ id: schema.bookings.id }).from(schema.bookings).where(or(inArray(schema.bookings.customerId, people), inArray(schema.bookings.hostId, people)));
    const ids = mine.map((b) => b.id);
    if (ids.length) {
      for (const id of ids) await db.delete(schema.emailOutbox).where(like(schema.emailOutbox.dedupeKey, `%:${id}:%`));
      await db.delete(schema.busyEntries).where(inArray(schema.busyEntries.bookingId, ids));
      await db.delete(schema.bookings).where(inArray(schema.bookings.id, ids));
    }
    // Calls and payments are left as test data, like the other scripts do; the people are kept with them.
    await db.delete(schema.emailOutbox).where(like(schema.emailOutbox.to, `payafter-${RUN}-%`));
    await db.delete(schema.identityChecks).where(inArray(schema.identityChecks.userId, people));
    for (const id of made) await db.update(schema.hostProfiles).set({ status: "suspended", hidden: true }).where(eq(schema.hostProfiles.userId, id));
    // Opening nothing of a host's own pages, this script wrote her settings itself: they go before she could be removed (see the note on test hosts).
    await db.delete(schema.hostSettings).where(inArray(schema.hostSettings.userId, people));
    await db.update(schema.hostCalendars).set({ availableUntil: null, availableSeenAt: null, availablePeriod: null, availablePlace: null }).where(inArray(schema.hostCalendars.userId, people));
  }

  console.log(failures === 0 ? "\nAll checks passed." : `\n${failures} check(s) FAILED.`);
  process.exit(failures === 0 ? 0 : 1);
}

main().catch((error) => {
  // The error's own words, never the whole error: it can carry what was sent, or a line of the database's.
  console.error(error instanceof Error ? error.message : String(error));
  process.exit(1);
});
