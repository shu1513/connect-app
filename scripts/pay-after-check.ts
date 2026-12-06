/**
 * Testing tool: plays the journeys of a call now that has no length and is paid for after the call
 * (plans/85-call-now-pay-after.md) against a private test database and the Stripe sandbox, and checks
 * every result. No real money moves.
 *
 * It turns the founder's switch for plan 85 on and off, which is one switch for the whole database: so it
 * only runs against a database of its own, whose name ends in "_check". It makes its own hosts and
 * customers, removes the requests it made, and puts the switch back as it found it.
 *
 * Stop the always-on helper first (it would do some of these steps itself).
 * Usage: DATABASE_URL=postgres://…/…_check npx tsx scripts/pay-after-check.ts
 */
import { config } from "dotenv";
config({ path: ".env.local", quiet: true });

import { randomUUID } from "node:crypto";
import { eq, inArray, like, or } from "drizzle-orm";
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
  if (!new URL(process.env.DATABASE_URL ?? "").pathname.endsWith("_check")) throw new Error("This script turns a switch for the whole database, so it only runs against a database of its own, whose name ends in \"_check\".");
  if (!process.env.STRIPE_SECRET_KEY?.startsWith("sk_test_")) throw new Error("This script only runs with a Stripe test key.");
  const { db, schema } = await import("../src/db");
  const { stripe } = await import("../src/lib/payments/stripe");
  const B = await import("../src/lib/booking/bookings");
  const { BookingError } = B;
  const N = await import("../src/lib/booking/now");
  const { PAY_AFTER } = await import("../src/lib/booking/now-rules");
  const { PAY_AFTER_CARD_VERSION } = await import("../src/lib/booking/rules");
  const { runBookingJobs, tryHoldForAcceptedBooking } = await import("../src/lib/booking/jobs");
  const { paymentBlocksJoin } = await import("../src/lib/payments/rules");
  const { switches, setSwitches } = await import("../src/lib/safety/switches");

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
    await db.insert(schema.hostCalendars).values({ userId: p.id, timeZone: "America/New_York", lengths: "15,30", noticeHours: 24, horizonWeeks: 2, breakMinutes });
    await db.insert(schema.weeklyHours).values([1, 2, 3, 4, 5, 6, 7].map((weekday) => ({ hostId: p.id, weekday, startMinute: 0, endMinute: 1440 })));
    return p;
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

  const before = (await switches()).callNowPayAfter;
  try {
    // ----------------------------------------------------------------------
    console.log("\n1. The founder's switch");
    {
      const anna = await host("anna1");
      const ben = await person("ben1");
      const t = nextHour();
      await setSwitches({ callNowPayAfter: false });
      await on(anna.id, t);
      const off = await B.instantOffer(anna.id, t);
      check("off: a call now has lengths to choose from, as before", off?.payAfter === false && off.lengths.join() === "15,30");
      check("off: a request without a length is refused", await refusedWith(ask(ben, anna.id, t), "not available right now"));
      await setSwitches({ callNowPayAfter: true });
      const open = await B.instantOffer(anna.id, t);
      check("on: a call now has no length", open?.payAfter === true && open.lengths.length === 0);
      check(
        "on: a request from a page that does not show the new words about the card (it names none) is refused, not written down as agreed to them",
        await refusedWith(B.askNow({ customer: ben, hostId: anna.id, requestKey: randomUUID(), agreedToCardTerms: true, seen: { pricePer15Cents: PRICE }, now: t }), "words about your card"),
      );
      const free = await host("free1", 0);
      await on(free.id, t);
      check("on: a host who does not charge keeps her lengths (there is nothing to pay for afterwards)", await B.instantOffer(free.id, t).then((offer) => offer?.payAfter === false && offer.lengths.join() === "15,30"));
    }

    // ----------------------------------------------------------------------
    console.log("\n2. Asking and accepting: no length, nothing held");
    {
      const anna = await host("anna2");
      const ben = await person("ben2");
      // This journey runs on the real clock: her answer from the page is dated by it, whatever time is handed in.
      const t = new Date();
      await on(anna.id, t);
      const { booking, clientSecret } = await B.askNow({ customer: ben, hostId: anna.id, lengthMinutes: 30, requestKey: randomUUID(), agreedToCardTerms: true, seen: { pricePer15Cents: PRICE, cardTermsVersion: PAY_AFTER_CARD_VERSION }, now: t });
      check("the request is made without a length (one that is sent anyway is ignored), and first needs a card", booking.stage === "card" && Boolean(clientSecret) && booking.payAfter && booking.lengthMinutes === PAY_AFTER.firstMinutes && booking.totalCents === PRICE, `${booking.stage} ${booking.lengthMinutes} ${booking.totalCents}`);
      check("it carries the words that stood beside its own card box, and the 2 minutes everyone is kept free in place of her break", booking.cardConsentVersion === PAY_AFTER_CARD_VERSION && booking.breakMinutes === 2);
      await cardFor(booking.id, "pm_card_visa");
      const sent = await B.finishCardStep({ bookingId: booking.id, customerId: ben.id, now: t });
      check("with a credit card it goes to the host; the card's kind and Stripe's mark of it are written down", sent.stage === "waiting" && sent.cardFunding === "credit" && Boolean(sent.cardFingerprint), `${sent.stage} ${sent.cardFunding} ${sent.endedReason ?? ""}`);
      const benWaiting = await busyOf(ben.id);
      check("while it waits he is taken for the first 15 minutes at their latest, and the 2 minutes after", benWaiting.length === 1 && benWaiting[0].endsAt.getTime() === t.getTime() + (3 + 15 + 2) * MINUTE);

      const acceptedAt = new Date();
      await keptOpen(anna.id, acceptedAt);
      const answer = await N.answerNow({ hostId: anna.id, bookingId: booking.id, answer: "accept", now: acceptedAt });
      check("when she accepts, no card is tried", answer.kind === "accepted" && answer.hold === "nothing_to_hold");
      const accepted = await reload(booking.id);
      const call = await callOf(accepted.callId!);
      check("the call is marked \"paid for afterwards\" and starts with 15 minutes", call.payAfter && call.billing === "together" && call.endsAt.getTime() - call.startsAt.getTime() === 15 * MINUTE);
      const startsAfter = call.startsAt.getTime() - acceptedAt.getTime();
      check("it starts a minute after she accepted", startsAfter >= 60_000 && startsAfter < 75_000, `${startsAfter} ms`);
      check("there is no time to pay by", accepted.stage === "accepted" && accepted.payBy === null && accepted.holdTriedAt === null);
      const [payment, ...more] = await paymentsOf(call.id);
      check("its payment waits, marked the same, with nothing held", more.length === 0 && payment.payAfter && payment.status === "awaiting_payment" && payment.stripePaymentIntentId === null && payment.bookedCents === PRICE);
      check("the missing hold does not keep anyone out of the call", paymentBlocksJoin({ payment, callEndsAt: call.endsAt, now: call.startsAt }) === null);
      const annaBusy = await busyOf(anna.id);
      check("she is taken for the call and the 2 minutes after it, not her 10-minute break", annaBusy.length === 1 && annaBusy[0].endsAt.getTime() === call.endsAt.getTime() + 2 * MINUTE);
      check("asked for by hand, the helper's try has nothing to hold", (await tryHoldForAcceptedBooking(booking.id, acceptedAt)) === "nothing_to_hold");
      await runBookingJobs(new Date(acceptedAt.getTime() + 5 * MINUTE));
      const later = await callOf(call.id);
      check("minutes later the helper has neither tried the card nor cancelled the call as unpaid", later.cancelledAt === null && (await reload(booking.id)).holdTriedAt === null && (await paymentsOf(call.id))[0].status === "awaiting_payment");
      // The same with a time to pay by written in by hand, as an ordinary call now has one: only the mark keeps the helper away.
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
      check("the refused card stays on the row, so that the helper removes it from Stripe", prepaid.stripePaymentMethodId !== null);
      check("the host never saw that request", !(await N.liveForHost(anna.id, t)).requests.some((r) => r.id === prepaid.id));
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
      // Accepted 37 seconds in: the call runs 503 seconds, a length whose price differs by a cent between rounding and cutting off.
      const acceptedAt = new Date(t.getTime() + 37_000);
      await keptOpen(anna.id, acceptedAt);
      const { callId } = await B.accept({ bookingId: sent.id, hostId: anna.id, now: acceptedAt });
      const call = await callOf(callId);
      check("the call ends 2 minutes before her booked call", call.endsAt.getTime() === booked.startsAt.getTime() - 2 * MINUTE && call.startsAt.getTime() === acceptedAt.getTime() + 60_000);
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
      const ben = await person("ben5");
      const cal = await person("cal5");
      const t = nextHour();
      await setSwitches({ callNowPayAfter: false });
      await on(anna.id, t);
      const { booking: withLength } = await ask(ben, anna.id, t, 15);
      await cardFor(withLength.id, "pm_card_visa");
      await setSwitches({ callNowPayAfter: true });
      const sentOn = await B.finishCardStep({ bookingId: withLength.id, customerId: ben.id, now: t });
      check("made with a length, sent on after the switch was turned on: it ends, and is not turned into a call without one", sentOn.stage === "ran_out" && !sentOn.payAfter, `${sentOn.stage} ${sentOn.endedReason ?? ""}`);
      const { booking: without } = await ask(cal, anna.id, t);
      await cardFor(without.id, "pm_card_visa");
      await setSwitches({ callNowPayAfter: false });
      const sentOff = await B.finishCardStep({ bookingId: without.id, customerId: cal.id, now: t });
      check("made without a length, sent on after the switch was turned off: it ends too", sentOff.stage === "ran_out" && sentOff.payAfter, `${sentOff.stage} ${sentOff.endedReason ?? ""}`);
      const other = await person("other5");
      await takenFor(anna, other, plus(t, 20));
      await keptOpen(anna.id, plus(t, 12));
      check("while the switch is off, nothing slides her off 10 minutes before a booked call", (await N.stillHere(anna.id, plus(t, 12))).on);
    }
  } finally {
    await setSwitches({ callNowPayAfter: before });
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
