/**
 * Testing tool: runs the "available now" journeys against the local database
 * and the Stripe sandbox, and checks every result. No real money moves.
 *
 * It makes its own customers and free hosts, and uses host@test.local (whose
 * payout account is ready) as the paid host. It removes the bookings it made.
 *
 * Stop the always-on helper first (it would do some of these steps itself).
 * Like booking-check.ts, it runs the booking jobs with a clock set minutes
 * ahead, which can end other open requests in the local database.
 * Usage: npx tsx scripts/now-check.ts
 */
import { config } from "dotenv";
config({ path: ".env.local", quiet: true });

import { randomUUID } from "node:crypto";
import { and, eq, inArray, like, or } from "drizzle-orm";
import { TERMS_VERSION } from "../src/lib/terms";
import { requireLocalDatabase } from "./local-only";
import { refusalWhileDisputed } from "./stopped-customer";

const RUN = randomUUID().slice(0, 8);
const MINUTE = 60_000;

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
  const { BookingError } = B;
  const N = await import("../src/lib/booking/now");
  const { NOW, NO_END } = await import("../src/lib/booking/now-rules");
  const { runBookingJobs, tryHoldForAcceptedBooking } = await import("../src/lib/booking/jobs");
  const { cancelCall } = await import("../src/lib/payments/cancel");
  const { refreshPayoutsReady } = await import("../src/lib/payments/hosts");
  const { block } = await import("../src/lib/safety/blocks");

  const now = new Date();
  const refusedWith = async (work: Promise<unknown>, words: string) => {
    const error = await work.then(() => null).catch((e) => e);
    return error instanceof BookingError && error.message.includes(words) ? true : (console.log(`       got: ${error?.message ?? "no error"}`), false);
  };
  const reload = async (id: string) => (await db.select().from(schema.bookings).where(eq(schema.bookings.id, id)))[0];
  const busyOf = async (userId: string) => db.select().from(schema.busyEntries).where(eq(schema.busyEntries.userId, userId));
  const callOf = async (id: string) => (await db.select().from(schema.calls).where(eq(schema.calls.id, id)))[0];
  const paymentOf = async (callId: string) => (await db.select().from(schema.payments).where(eq(schema.payments.callId, callId)))[0];
  const emailsTo = async (email: string, subject: string) =>
    db.select().from(schema.emailOutbox).where(and(eq(schema.emailOutbox.to, email), like(schema.emailOutbox.subject, `%${subject}%`)));

  async function person(name: string) {
    const id = `nw-${RUN}-${name}`;
    const email = `nowcheck-${RUN}-${name}@example.test`;
    const stamp = new Date();
    await db.insert(schema.user).values({ id, name: `Check ${name}`, email, emailVerified: true, adultConfirmedAt: stamp, termsAcceptedAt: stamp, termsVersion: TERMS_VERSION, timeZone: "America/New_York" });
    await db.insert(schema.identityChecks).values({ userId: id, stripeSessionId: `vs_nowcheck_${randomUUID()}`, status: "verified", adult: true, verifiedName: `Check ${name}`, checkedAt: stamp });
    made.push(id);
    return { id, name: `Check ${name}`, email };
  }
  async function makeHost(p: { id: string }, price: number, breakMinutes = 5) {
    await db.insert(schema.hostProfiles).values({ userId: p.id, handle: `nw${RUN}${p.id.slice(-4).replace(/[^a-z0-9]/g, "")}`.toLowerCase(), handleKey: `nw${RUN}${p.id.slice(-4)}`.toLowerCase(), displayName: `Host ${p.id.slice(-4)}`, pricePer15Cents: price, status: "approved", usConfirmedAt: new Date() }).onConflictDoNothing();
    await db.insert(schema.hostSettings).values({ userId: p.id }).onConflictDoNothing();
    await db.insert(schema.hostCalendars).values({ userId: p.id, timeZone: "America/New_York", lengths: "15,30", noticeHours: 24, horizonWeeks: 2, breakMinutes }).onConflictDoUpdate({ target: schema.hostCalendars.userId, set: { timeZone: "America/New_York", lengths: "15,30", noticeHours: 24, horizonWeeks: 2, breakMinutes, availableUntil: null, availableSeenAt: null, availablePeriod: null, availablePlace: null } });
    await db.delete(schema.weeklyHours).where(eq(schema.weeklyHours.hostId, p.id));
    await db.insert(schema.weeklyHours).values([1, 2, 3, 4, 5, 6, 7].map((weekday) => ({ hostId: p.id, weekday, startMinute: 0, endMinute: 1440 })));
  }
  const askNow = (customer: { id: string; name: string; email: string }, hostId: string, lengthMinutes: number, at = now, price?: number) =>
    B.askNow({ customer, hostId, lengthMinutes, requestKey: randomUUID(), agreedToCardTerms: true, seen: { pricePer15Cents: price ?? 0 }, now: at });
  /** Pretends the host's page kept sending its sign of life up to this moment. */
  const keptOpen = (hostId: string, at: Date) => db.update(schema.hostCalendars).set({ availableSeenAt: at }).where(eq(schema.hostCalendars.userId, hostId));
  const cardFor = async (bookingId: string, testCard: string) => {
    const b = await reload(bookingId);
    await stripe().setupIntents.confirm(b.stripeSetupIntentId!, { payment_method: testCard, return_url: "https://example.com/return" });
  };

  const made: string[] = [];
  const [hana] = await db.select().from(schema.user).where(eq(schema.user.email, "host@test.local"));
  if (!hana) throw new Error("Run `npm run seed` first.");
  if (!(await refreshPayoutsReady(hana.id))) throw new Error("Set up payouts for host@test.local on the Hosting page first.");
  const [hanaProfileBefore] = await db.select().from(schema.hostProfiles).where(eq(schema.hostProfiles.userId, hana.id));
  const [hanaCalendarBefore] = await db.select().from(schema.hostCalendars).where(eq(schema.hostCalendars.userId, hana.id));
  if (!hanaProfileBefore) await db.insert(schema.hostProfiles).values({ userId: hana.id, handle: "hana_host", handleKey: "hanahost", displayName: "Hana Host", pricePer15Cents: 2000, status: "approved", usConfirmedAt: new Date() });
  await db.update(schema.hostProfiles).set({ pricePer15Cents: 2000, status: "approved", hidden: false }).where(eq(schema.hostProfiles.userId, hana.id));
  await makeHost(hana, 2000);

  try {
    // ----------------------------------------------------------------------
    console.log("\n1. Switching \"available now\" on and off");
    {
      const host = await person("host1");
      await makeHost(host, 0);
      check("a host not available shows nothing", (await B.instantOffer(host.id, now)) === null);
      const on = await N.setAvailableNow({ hostId: host.id, on: true, now });
      const open = await B.instantOffer(host.id, now);
      const rowOn = (await db.select().from(schema.hostCalendars).where(eq(schema.hostCalendars.userId, host.id)))[0];
      check("slid on: both lengths are offered, and there is no end time (the row holds the date that stands for \"no end\")", on.on && open?.lengths.join() === "15,30" && rowOn.availableUntil?.getTime() === NO_END.getTime());
      check("what the page is told carries no end time", !("availableUntil" in on));
      {
        // A host who offers every length from 5 minutes to 6 hours, with nothing booked: no end time stands in the way of the longest.
        const { LENGTH_CHOICES_MINUTES } = await import("../src/lib/booking/rules");
        const wide = await person("wide");
        await makeHost(wide, 0, 1);
        await db.update(schema.hostCalendars).set({ lengths: LENGTH_CHOICES_MINUTES.join(",") }).where(eq(schema.hostCalendars.userId, wide.id));
        await N.setAvailableNow({ hostId: wide.id, on: true, now });
        const fits = (await B.instantOffer(wide.id, now))?.lengths ?? [];
        check("a host with every length and nothing booked: every length is offered, the 6 hours included", fits.length === LENGTH_CHOICES_MINUTES.length && fits[0] === 5 && fits[fits.length - 1] === 360, fits.join(","));
        await db.update(schema.hostCalendars).set({ availableUntil: null, availableSeenAt: null }).where(eq(schema.hostCalendars.userId, wide.id));
      }
      // The page stops saying "still here" (the tab was closed).
      await db.update(schema.hostCalendars).set({ availableSeenAt: new Date(now.getTime() - (NOW.presenceSeconds + 5) * 1000) }).where(eq(schema.hostCalendars.userId, host.id));
      check("without a recent sign of life the host is not available", (await B.instantOffer(host.id, now)) === null);
      await N.stillHere(host.id, now);
      check("a sign of life after a lapse does not bring it back: availability is over until the host switches it on again", !(await N.stillHere(host.id, now)).on && (await B.instantOffer(host.id, now)) === null && (await db.select().from(schema.hostCalendars).where(eq(schema.hostCalendars.userId, host.id)))[0].availableUntil === null);
      await N.setAvailableNow({ hostId: host.id, on: true, now });
      await db.update(schema.hostCalendars).set({ availableSeenAt: new Date(now.getTime() - 10 * 1000) }).where(eq(schema.hostCalendars.userId, host.id));
      check("a sign of life in time keeps it on", (await N.stillHere(host.id, now)).on && (await B.instantOffer(host.id, now)) !== null);
      // No time runs out (plans/84): hours later, with the page still saying "still here", she is on and both lengths are offered.
      const hoursLater = new Date(now.getTime() + 5 * 60 * MINUTE);
      await keptOpen(host.id, new Date(hoursLater.getTime() - 5000));
      check("there is no time to run out: five hours later, with the page still open, she is on and both lengths are offered", (await N.stillHere(host.id, hoursLater)).on && (await B.instantOffer(host.id, hoursLater))?.lengths.join() === "15,30");
      await keptOpen(host.id, now);
      // The page says "gone" as it closes, naming the period it was showing and its own tab. After a reload (a
      // new page, so a new name for the tab) and a fresh switch-on, a "gone" that arrives late must not end the new period.
      const first = await N.setAvailableNow({ hostId: host.id, on: true, now, place: "web:tab-before-reload" });
      const second = await N.setAvailableNow({ hostId: host.id, on: true, now: new Date(now.getTime() + 1000), place: "web:tab-after-reload" });
      check("each switch-on from another place starts a period with a name of its own", Boolean(first.period) && Boolean(second.period) && first.period !== second.period && first.mine && second.mine);
      const late = await N.setAvailableNow({ hostId: host.id, on: false, now: new Date(now.getTime() + 2000), place: "web:tab-before-reload", closing: { period: first.period } });
      check("a late \"gone\" from an earlier period does not end the new one", late.on && late.period === second.period && !late.mine && (await B.instantOffer(host.id, new Date(now.getTime() + 2000))) !== null);
      const gone = await N.setAvailableNow({ hostId: host.id, on: false, now: new Date(now.getTime() + 3000), place: "web:tab-after-reload", closing: { period: second.period } });
      check("the \"gone\" of the current period, from the place that started it, ends it", !gone.on && gone.period === null && (await B.instantOffer(host.id, new Date(now.getTime() + 3000))) === null);
      await N.setAvailableNow({ hostId: host.id, on: true, now });
      // A sign of life that waited behind a newer one never moves the clock back.
      await keptOpen(host.id, new Date(now.getTime() + 8000));
      await N.stillHere(host.id, new Date(now.getTime() + 2000));
      check("an older sign of life arriving late does not move the last one back", (await db.select().from(schema.hostCalendars).where(eq(schema.hostCalendars.userId, host.id)))[0].availableSeenAt?.getTime() === now.getTime() + 8000);
      await N.setAvailableNow({ hostId: host.id, on: true, now });
      const off = await N.setAvailableNow({ hostId: host.id, on: false, now });
      check("switched off by hand", !off.on && (await B.instantOffer(host.id, now)) === null);

      console.log("   …only lengths that fit before the next commitment are offered");
      await N.setAvailableNow({ hostId: host.id, on: true, now });
      const other = await person("other1");
      // A call as a host in 30 minutes: a 15-minute call fits (ends by +24 with the break); a 30-minute one does not.
      const { callId } = await B.createTestCall({ hostId: host.id, customerId: other.id, startsAt: new Date(now.getTime() + 30 * MINUTE), endsAt: new Date(now.getTime() + 60 * MINUTE), pricePer15Cents: 0, freeCancelMinutes: 0 });
      check("with a call in 30 minutes only the 15-minute length is offered", (await B.instantOffer(host.id, now))?.lengths.join() === "15");
      // The host is in a call right now, as the customer of someone else.
      const [testBooking] = await db.select().from(schema.bookings).where(eq(schema.bookings.callId, callId));
      await db.update(schema.busyEntries).set({ startsAt: new Date(now.getTime() - 5 * MINUTE), endsAt: new Date(now.getTime() + 10 * MINUTE) }).where(eq(schema.busyEntries.bookingId, testBooking.id));
      check("a host who is in something right now (in either role) is not available", (await B.instantOffer(host.id, now)) === null);
      // The call itself is under way: switching on is refused (plans/61). Once its room is written down as closed,
      // before its booked end, it is over and she can switch on.
      await db.update(schema.calls).set({ startsAt: new Date(now.getTime() - 5 * MINUTE), endsAt: new Date(now.getTime() + 10 * MINUTE) }).where(eq(schema.calls.id, callId));
      check("with a call under way, switching on is refused in a plain sentence", await refusedWith(N.setAvailableNow({ hostId: host.id, on: true, now }), "call under way"));
      await db.update(schema.calls).set({ closedAt: now }).where(eq(schema.calls.id, callId));
      check("once that call's room is closed, before its booked end, she can switch on", (await N.setAvailableNow({ hostId: host.id, on: true, now })).on === true);
      // Plan 84, decision 9: she is on, and a call of hers starts (here: the same call, its room open again). The
      // next "still here" slides her off, and she stays off when the call is over.
      await db.update(schema.calls).set({ closedAt: null }).where(eq(schema.calls.id, callId));
      const duringCall = await N.stillHere(host.id, new Date(now.getTime() + 2000));
      const rowDuring = (await db.select().from(schema.hostCalendars).where(eq(schema.hostCalendars.userId, host.id)))[0];
      check("a call of hers starting slides her off at the next sign of life", !duringCall.on && rowDuring.availableUntil === null && rowDuring.availablePeriod === null);
      await db.update(schema.calls).set({ closedAt: new Date(now.getTime() + 3000) }).where(eq(schema.calls.id, callId));
      await db.delete(schema.busyEntries).where(eq(schema.busyEntries.bookingId, testBooking.id));
      const afterCall = await N.stillHere(host.id, new Date(now.getTime() + 4000));
      check("and when the call is over she is still off: it does not come back by itself", !afterCall.on && (await B.instantOffer(host.id, new Date(now.getTime() + 4000))) === null);
      await db.delete(schema.busyEntries).where(eq(schema.busyEntries.bookingId, testBooking.id));
      await db.delete(schema.bookings).where(eq(schema.bookings.id, testBooking.id));
      await db.delete(schema.calls).where(eq(schema.calls.id, callId));
      check("a host who cannot be booked at all cannot be available", await refusedWith(N.setAvailableNow({ hostId: other.id, on: true, now }), "approved"));
    }

    // ----------------------------------------------------------------------
    console.log("\n2. A free call now: asked, accepted, started");
    {
      const host = await person("host2");
      await makeHost(host, 0);
      const ann = await person("ann");
      await N.setAvailableNow({ hostId: host.id, on: true, now });
      const { booking, clientSecret } = await askNow(ann, host.id, 30);
      check("a free instant request goes straight to the host", booking.stage === "waiting" && booking.source === "now" && clientSecret === null);
      check("the host has 2 minutes to answer; no payment deadline yet", booking.respondBy?.getTime() === now.getTime() + 2 * MINUTE && booking.payBy === null);
      const annBusy = await busyOf(ann.id);
      check("the customer is taken from now until the call could be over, and the 2 minutes after it", annBusy.length === 1 && annBusy[0].startsAt.getTime() === now.getTime() && annBusy[0].endsAt.getTime() === now.getTime() + 35 * MINUTE);
      check("the host's live page shows it", (await N.liveForHost(host.id, now)).requests.some((r) => r.id === booking.id && r.customerName === ann.name));
      check("the customer's waiting page sees it waiting", (await N.liveForCustomer(booking.id, ann.id))?.stage === "waiting");
      check("someone else cannot read it", (await N.liveForCustomer(booking.id, host.id)) === null);
      const hostMail = await emailsTo(host.email, "wants a call with you now");
      check("the host gets one short email that expires when their time to answer is up", hostMail.length === 1 && hostMail[0].expiresAt?.getTime() === booking.respondBy!.getTime());
      check("the customer cannot have a second instant request outstanding", await refusedWith(askNow(ann, host.id, 15), "already have a request"));
      check("the customer is free of the 1-an-hour digest: the host was told at once", (await reload(booking.id)).hostNotifiedAt !== null);

      // The customer is asked for a call herself, as a host, in the minutes her call now will take (plans/42): a request that waits, written by hand.
      const asker = await person("asker2");
      const [toTheCustomer] = await db
        .insert(schema.bookings)
        .values({ hostId: ann.id, customerId: asker.id, startsAt: new Date(now.getTime() + 10 * MINUTE), endsAt: new Date(now.getTime() + 25 * MINUTE), lengthMinutes: 15, breakMinutes: 5, pricePer15Cents: 0, totalCents: 0, freeCancelMinutes: 0, stage: "waiting", requestKey: randomUUID(), requestedAt: now, respondBy: new Date(now.getTime() + 5 * MINUTE) })
        .returning();
      await db.insert(schema.busyEntries).values({ bookingId: toTheCustomer.id, userId: asker.id, startsAt: toTheCustomer.startsAt, endsAt: toTheCustomer.endsAt });
      // And one for 34 minutes from now. While her request waits she is taken until minute 35 (the latest the call could end, and
      // 2 minutes). Accepted after 40 seconds, the real call ends at 31:40 and she is taken until 33:40: this request must stay.
      const laterAsker = await person("asker3");
      const [later] = await db
        .insert(schema.bookings)
        .values({ hostId: ann.id, customerId: laterAsker.id, startsAt: new Date(now.getTime() + 34 * MINUTE), endsAt: new Date(now.getTime() + 49 * MINUTE), lengthMinutes: 15, breakMinutes: 5, pricePer15Cents: 0, totalCents: 0, freeCancelMinutes: 0, stage: "waiting", requestKey: randomUUID(), requestedAt: now, respondBy: new Date(now.getTime() + 5 * MINUTE) })
        .returning();
      await db.insert(schema.busyEntries).values({ bookingId: later.id, userId: laterAsker.id, startsAt: later.startsAt, endsAt: later.endsAt });

      const acceptedAt = new Date(now.getTime() + 40 * 1000);
      await keptOpen(host.id, acceptedAt); // the host's page has been open all along
      const { callId } = await B.accept({ bookingId: booking.id, hostId: host.id, now: acceptedAt });
      const call = await callOf(callId);
      const ownEnded = await reload(toTheCustomer.id);
      check("a request to the customer herself, as a host, for those minutes ends when her call now is accepted", ownEnded.stage === "passed_over" && ownEnded.endedReason === "the host is no longer free at that time" && (await busyOf(asker.id)).length === 0, `${ownEnded.stage} ${ownEnded.endedReason}`);
      check("a request to her for after the real call and its 2 minutes stays: the times of the accepted call count, not the ones kept while it waited", (await reload(later.id)).stage === "waiting", (await reload(later.id)).stage);
      check("accepting times the call 60 seconds from that moment", call.startsAt.getTime() === acceptedAt.getTime() + 60 * 1000 && call.endsAt.getTime() === call.startsAt.getTime() + 30 * MINUTE);
      check("an instant call charges the time together, and can be cancelled free until it starts", call.billing === "together" && call.freeCancelMinutes === 0);
      const after = await reload(booking.id);
      check("the booking carries the real time", after.stage === "accepted" && after.startsAt.getTime() === call.startsAt.getTime() && after.callId === callId);
      const hostBusy = await busyOf(host.id);
      const annAfter = await busyOf(ann.id);
      check("both are taken for the real call (the host with the break, the customer with the 2 minutes after it)", hostBusy.length === 1 && hostBusy[0].startsAt.getTime() === call.startsAt.getTime() && hostBusy[0].endsAt.getTime() === call.endsAt.getTime() + 5 * MINUTE && annAfter[0].startsAt.getTime() === call.startsAt.getTime() && annAfter[0].endsAt.getTime() === call.endsAt.getTime() + 2 * MINUTE);
      check("accepting switched availability off", (await B.instantOffer(host.id, acceptedAt)) === null && !(await N.liveForHost(host.id, acceptedAt)).on);
      check("the customer's waiting page sees the call", (await N.liveForCustomer(booking.id, ann.id))?.callId === callId);
      check("the customer gets a \"ready for your call now\" email with the call's link", (await emailsTo(ann.email, "ready for your call now")).some((m) => m.body.includes(`/calls/${callId}`)));
      check("the host is not emailed about accepting (they are on the page)", (await emailsTo(host.email, "You accepted")).length === 0);
      const spare = await person("spare2");
      await makeHost(spare, 0);
      await N.setAvailableNow({ hostId: spare.id, on: true, now: acceptedAt });
      check("a second instant request for the customer, with another available host, is refused while the call is coming", await refusedWith(askNow(ann, spare.id, 15, acceptedAt), "already have a request or a call"));
      await cancelCall({ call, payment: null, by: "customer", now: new Date(call.startsAt.getTime() - 10 * 1000) });
      check("cancelling 10 seconds before the start is free", (await callOf(callId)).cancelledLate === false && (await reload(booking.id)).stage === "cancelled" && (await busyOf(host.id)).length === 0);
    }

    // ----------------------------------------------------------------------
    console.log("\n3. Not answered, declined, taken back");
    {
      const host = await person("host3");
      await makeHost(host, 0);
      const bea = await person("bea");
      const cal = await person("cal");
      await N.setAvailableNow({ hostId: host.id, on: true, now });

      const { booking: unanswered } = await askNow(bea, host.id, 15);
      await keptOpen(host.id, new Date(now.getTime() + MINUTE)); // the host's page is open all along; they just do not answer
      await runBookingJobs(new Date(now.getTime() + MINUTE));
      check("still waiting after 1 minute", (await reload(unanswered.id)).stage === "waiting");
      // A second person asks a minute after the first: when the first runs out, this one still has a minute left.
      const dee = await person("dee");
      const { booking: alsoWaiting } = await askNow(dee, host.id, 15, new Date(now.getTime() + MINUTE));
      await keptOpen(host.id, new Date(now.getTime() + 2 * MINUTE));
      await runBookingJobs(new Date(now.getTime() + 2 * MINUTE + 1000));
      check("not answered in 2 minutes: it ends by itself and the customer is free", (await reload(unanswered.id)).stage === "ran_out" && (await reload(unanswered.id)).endedReason === "not answered in time" && (await busyOf(bea.id)).length === 0);
      // Plan 84, decision 2: she did not answer, so she is slid off, and whoever else waits for her is told at once.
      const rowOff = (await db.select().from(schema.hostCalendars).where(eq(schema.hostCalendars.userId, host.id)))[0];
      check("and that slides the host off, although her page was open all along", rowOff.availableUntil === null && rowOff.availablePeriod === null && rowOff.availablePlace === null && (await B.instantOffer(host.id, new Date(now.getTime() + 2 * MINUTE + 1000))) === null);
      const alsoEnded = await reload(alsoWaiting.id);
      check("someone else who was still inside her 2 minutes is told at once that she is gone, and is free", alsoEnded.stage === "ran_out" && alsoEnded.endedReason === "the host is no longer available" && (await busyOf(dee.id)).length === 0 && (await emailsTo(dee.email, "could not take your call now")).length === 1);
      check("the customer is told", (await emailsTo(bea.email, "could not take your call now")).length === 1);
      check("the host can no longer accept it", await refusedWith(B.accept({ bookingId: unanswered.id, hostId: host.id, now }), "no longer waiting"));

      const later = new Date(now.getTime() + 5 * MINUTE);
      await N.setAvailableNow({ hostId: host.id, on: true, now: later }); // she comes back and slides it on again
      // Plan 84, decision 8: the one she did not answer waits 15 minutes, as after a "Decline".
      check("the customer she did not answer cannot ask her again for 15 minutes", await refusedWith(askNow(bea, host.id, 15, later), "did not answer your last request"));
      const { booking: deeAgain } = await askNow(dee, host.id, 15, later);
      check("but the one who only lost her place because the host was slid off can ask at once", deeAgain.stage === "waiting");
      await B.takeBack({ bookingId: deeAgain.id, customerId: dee.id, now: later });
      await db.update(schema.bookings).set({ endedAt: new Date(later.getTime() - 16 * MINUTE) }).where(eq(schema.bookings.id, unanswered.id));
      const { booking: declined } = await askNow(bea, host.id, 15, later);
      await B.decline({ bookingId: declined.id, hostId: host.id, now: later });
      check("after the 15 minutes she can be asked again by that customer", declined.stage === "waiting");
      check("declining leaves her on: a \"no\" to one person is not a \"no\" to everyone", (await B.instantOffer(host.id, later)) !== null);
      check("declined: ended, customer free, told once", (await reload(declined.id)).stage === "declined" && (await busyOf(bea.id)).length === 0 && (await emailsTo(bea.email, "could not take your call now")).length === 2);
      check("that customer cannot ask this host for a call now for 15 minutes", await refusedWith(askNow(bea, host.id, 15, later), "not taking calls from you"));
      check("but another customer can", (await askNow(cal, host.id, 15, later)).booking.stage === "waiting");
      await db.update(schema.bookings).set({ endedAt: new Date(later.getTime() - 16 * MINUTE) }).where(eq(schema.bookings.id, declined.id));
      const { booking: again } = await askNow(bea, host.id, 15, later);
      check("after 15 minutes they can ask again", again.stage === "waiting");
      await B.takeBack({ bookingId: again.id, customerId: bea.id, now: later });
      check("taking it back frees the customer and sends no email", (await reload(again.id)).stage === "taken_back" && (await busyOf(bea.id)).length === 0 && (await emailsTo(bea.email, "could not take your call now")).length === 2);

      console.log("   …decline and block; and a host who goes away while someone is waiting");
      {
        const hostB = await person("host3b");
        await makeHost(hostB, 0);
        const eve = await person("blk");
        const fay = await person("wtg");
        await N.setAvailableNow({ hostId: hostB.id, on: true, now });
        const { booking: unwanted } = await askNow(eve, hostB.id, 15);
        // What the "Decline and block" button does: the decline is the answer, the block is silent.
        await B.decline({ bookingId: unwanted.id, hostId: hostB.id, now });
        await block({ blockerId: hostB.id, blockedId: eve.id, now });
        check("declined and blocked: the customer is told only that the host could not take the call", (await reload(unwanted.id)).stage === "declined" && (await emailsTo(eve.email, "could not take your call now")).length === 1);
        const muchLater = new Date(now.getTime() + 20 * MINUTE);
        await keptOpen(hostB.id, muchLater);
        check("after the 15 minutes they still cannot ask: to them the host is simply not available", await refusedWith(askNow(eve, hostB.id, 15, muchLater), "not available right now"));

        await keptOpen(hostB.id, now);
        const { booking: waiting1 } = await askNow(fay, hostB.id, 15);
        // The host closes the page: it says "gone" as it closes, which is the same as switching off.
        await N.setAvailableNow({ hostId: hostB.id, on: false, now });
        const ended = await reload(waiting1.id);
        check("the host closes their page: the waiting request ends at once, not after 2 minutes", ended.stage === "ran_out" && ended.endedReason === "the host is no longer available" && (await busyOf(fay.id)).length === 0);
        const told = await emailsTo(fay.email, "could not take your call now");
        check("the customer is told the host is no longer available", told.length === 1 && told[0].body.includes("is no longer available"));
        check("and nobody can ask a host who has gone", (await B.instantOffer(hostB.id, now)) === null);

        // The page vanished without saying so (a crash, a lost connection): the sign of life stops, and the helper ends what was waiting.
        const gus = await person("crs");
        await N.setAvailableNow({ hostId: hostB.id, on: true, now });
        const { booking: waiting2 } = await askNow(gus, hostB.id, 15);
        await runBookingJobs(new Date(now.getTime() + 10 * 1000));
        check("10 seconds without a sign of life: still counted as there", (await reload(waiting2.id)).stage === "waiting");
        await runBookingJobs(new Date(now.getTime() + (NOW.presenceSeconds + 1) * 1000));
        check("after 15 seconds without one the host counts as gone, and the waiting request ends", (await reload(waiting2.id)).stage === "ran_out" && (await reload(waiting2.id)).endedReason === "the host is no longer available");
      }
      // Every try counts toward the daily limit, including ones taken back: bea has made 3; seven more taken back make 10.
      // (At most 3 requests to one host a day, as for booked calls, so these go to other hosts.)
      const otherHost = async (name: string) => {
        const p = await person(name);
        await makeHost(p, 0);
        await N.setAvailableNow({ hostId: p.id, on: true, now: later });
        return p;
      };
      for (let i = 0; i < 7; i++) {
        const h = await otherHost(`lim${i}`);
        const { booking: tried } = await askNow(bea, h.id, 15, later);
        await B.takeBack({ bookingId: tried.id, customerId: bea.id, now: later });
      }
      const eleventh = await otherHost("lim7");
      check("the eleventh try in a day is refused, withdrawn ones included", await refusedWith(askNow(bea, eleventh.id, 15, later), "a lot of calls today"));
    }

    // ----------------------------------------------------------------------
    console.log("\n4. A paid call now: card saved, accepted, money held at once");
    {
      const dan = await person("dan");
      await N.setAvailableNow({ hostId: hana.id, on: true, now });
      check("a customer whose bank has an open dispute cannot ask for a paid call now, and is told why", /Your bank has an open dispute/.test((await refusalWhileDisputed(dan.id, hana.id, () => askNow(dan, hana.id, 15, now, 2000))) ?? ""));
      const { booking, clientSecret } = await askNow(dan, hana.id, 15, now, 2000);
      check("a paid instant request first needs a card", booking.stage === "card" && Boolean(clientSecret) && booking.totalCents === 2000);
      check("a request from a page showing an old price is refused", await refusedWith(askNow(dan, hana.id, 15, now, 1500), "price changed"));
      {
        // Someone who left the card form (or never got one) and asks again is not told "you already have a request":
        // the unfinished one, which never reached the host, is replaced.
        const redo = await person("redo");
        const { booking: abandoned } = await askNow(redo, hana.id, 15, now, 2000);
        const { booking: fresh } = await askNow(redo, hana.id, 15, now, 2000);
        const old = await reload(abandoned.id);
        check("asking again replaces a request left at the card step", fresh.id !== abandoned.id && fresh.stage === "card" && old.stage === "ran_out" && old.endedReason === "replaced by a newer request");
        check("a refused retry (an old price) leaves the unfinished request as it was", (await refusedWith(askNow(redo, hana.id, 15, now, 1500), "price changed")) && (await reload(fresh.id)).stage === "card");
      }
      await cardFor(booking.id, "pm_card_visa");
      // The customer took 20 minutes over the card: the request still goes, timed from when it is sent.
      const cardDone = new Date(now.getTime() + 20 * MINUTE);
      await keptOpen(hana.id, cardDone);
      const sent = await B.finishCardStep({ bookingId: booking.id, customerId: dan.id, now: cardDone });
      check("once the card is saved the host is asked, with 2 minutes to answer from then", sent.stage === "waiting" && Boolean(sent.stripePaymentMethodId) && sent.respondBy!.getTime() === cardDone.getTime() + 2 * MINUTE);
      const danBusy = await busyOf(dan.id);
      check("the customer is taken from that moment until the call could be over, and the 2 minutes after it", danBusy.length === 1 && danBusy[0].startsAt.getTime() === cardDone.getTime() && danBusy[0].endsAt.getTime() === cardDone.getTime() + 20 * MINUTE);

      const acceptedAt = new Date(cardDone.getTime() + 30 * 1000);
      await keptOpen(hana.id, acceptedAt); // the host's page has been open all along
      const { callId } = await B.accept({ bookingId: booking.id, hostId: hana.id, now: acceptedAt });
      const accepted = await reload(booking.id);
      check("accepting sets a 2-minute payment deadline", accepted.payBy?.getTime() === acceptedAt.getTime() + 2 * MINUTE);
      let payment = await paymentOf(callId);
      check("the payment exists and is not held yet", payment.status === "awaiting_payment");
      const hold = await tryHoldForAcceptedBooking(booking.id, acceptedAt);
      payment = await paymentOf(callId);
      check("the saved card is tried at once and the money is held", hold === "held" && payment.status === "held" && Boolean(payment.stripePaymentIntentId));
      check("the one try is not made twice", (await tryHoldForAcceptedBooking(booking.id, acceptedAt)) === "already_tried");
      check("the hold is counted from the real call, 60 seconds after accepting", (await callOf(callId)).startsAt.getTime() === acceptedAt.getTime() + 60 * 1000 && (await callOf(callId)).billing === "together");
      await runBookingJobs(acceptedAt);
      check("with the money held, the saved card is kept for the call", (await reload(booking.id)).stripePaymentMethodId !== null && (await reload(booking.id)).stripeSetupIntentId !== null);
      check("the customer's email says the money is being held for the time together", (await emailsTo(dan.email, "ready for your call now")).some((m) => m.body.includes("time you were both in it")));

      // The customer cancels before the start: free, and the hold is let go.
      const call = await callOf(callId);
      const outcome = await cancelCall({ call, payment, by: "customer", now: new Date(call.startsAt.getTime() - 5 * 1000) });
      payment = await paymentOf(callId);
      check("cancelling before the start is free and releases the hold", outcome === "free" && payment.status === "closed_uncharged" && payment.chargedCents === null, payment.status);
      const intent = await stripe().paymentIntents.retrieve(payment.stripePaymentIntentId!);
      check("Stripe shows the hold cancelled, nothing captured", intent.status === "canceled" && intent.amount_received === 0);
      await runBookingJobs(call.startsAt);
      check("the saved card is removed once the call is cancelled", (await reload(booking.id)).stripePaymentMethodId === null && (await reload(booking.id)).stripeSetupIntentId === null);
    }

    // ----------------------------------------------------------------------
    console.log("\n5. A paid call now whose card is refused");
    {
      const eve = await person("eve");
      const at = new Date(now.getTime() + 10 * MINUTE);
      await N.setAvailableNow({ hostId: hana.id, on: true, now: at });
      const { booking } = await askNow(eve, hana.id, 15, at, 2000);
      await cardFor(booking.id, "pm_card_chargeCustomerFail"); // saving works; using it is refused
      await B.finishCardStep({ bookingId: booking.id, customerId: eve.id, now: at });
      const acceptedAt = new Date(at.getTime() + 20 * 1000);
      await keptOpen(hana.id, acceptedAt); // the host's page has been open all along
      const { callId } = await B.accept({ bookingId: booking.id, hostId: hana.id, now: acceptedAt });
      const hold = await tryHoldForAcceptedBooking(booking.id, acceptedAt);
      check("the refusal is known at once and the customer is told how to fix it", hold === "not_held" && (await reload(booking.id)).holdFailedAt !== null && (await emailsTo(eve.email, "needs your attention")).some((m) => m.body.includes(`/calls/${callId}`)));
      await runBookingJobs(new Date(acceptedAt.getTime() + 90 * 1000));
      check("before the deadline the call stands", (await callOf(callId)).cancelledAt === null);
      await runBookingJobs(new Date(acceptedAt.getTime() + 2 * MINUTE + 1000));
      const ended = await reload(booking.id);
      check("at the 2-minute deadline the call is cancelled for free; nothing was charged", (await callOf(callId)).cancelledAt !== null && ended.stage === "cancelled" && (await paymentOf(callId)).chargedCents === null);
      check("both are told", (await emailsTo(eve.email, "was cancelled")).length === 1 && (await emailsTo(hana.email, "was cancelled")).some((m) => m.body.includes("could not be held on the customer's card in time")));
      check("that counts as a card failure for the hour", ended.holdFailedAt !== null);
    }

    // ----------------------------------------------------------------------
    console.log("\n6. A period has a name and a place (plans/45-phone-apps/11-available-now.md, decision 2)");
    {
      const WEB = "web:tab-one-check";
      const APP = "app:phone-one-check";
      const APP2 = "app:phone-two-check";
      const calendarOf = async (hostId: string) => (await db.select().from(schema.hostCalendars).where(eq(schema.hostCalendars.userId, hostId)))[0];
      const secs = (n: number) => new Date(now.getTime() + n * 1000);
      /** Whoever starts a period keeps it alive and ends it by closing; `stranger` is any other place. */
      const onlyItsPlace = async (name: string, label: string, starter: string, stranger: string) => {
        const host = await person(name);
        await makeHost(host, 0);
        const on = await N.setAvailableNow({ hostId: host.id, on: true, now, place: starter });
        const row = await calendarOf(host.id);
        check(`${label}: the period is written down with its name and the place that started it`, on.on && on.mine && Boolean(on.period) && row.availablePeriod === on.period && row.availablePlace === starter);
        const seenThere = await N.liveForHost(host.id, now, stranger);
        check(`${label}: the other place shows the same period, and knows it is not its own`, seenThere.on && !seenThere.mine && seenThere.period === on.period && (await N.liveForHost(host.id, now, starter)).mine);
        // The other place says "still here" 10 seconds on: nothing moves.
        const foreign = await N.stillHere(host.id, secs(10), stranger);
        check(`${label}: the other place's "still here" changes nothing`, foreign.on && !foreign.mine && (await calendarOf(host.id)).availableSeenAt?.getTime() === now.getTime());
        check(`${label}: so without the starter's own sign of life the period lapses after 15 seconds, whoever else was open`, (await B.instantOffer(host.id, secs(NOW.presenceSeconds + 1))) === null);
        // Started again, half a minute on; this time the starter keeps it alive, and the other place closes.
        const again = await N.setAvailableNow({ hostId: host.id, on: true, now: secs(30), place: starter });
        check(`${label}: switched on again after a lapse it is a new period`, again.on && Boolean(again.period) && again.period !== on.period);
        const own = await N.stillHere(host.id, secs(40), starter);
        check(`${label}: the starter's own "still here" keeps it alive`, own.on && own.mine && (await calendarOf(host.id)).availableSeenAt?.getTime() === secs(40).getTime() && (await B.instantOffer(host.id, secs(50))) !== null);
        const closedElsewhere = await N.setAvailableNow({ hostId: host.id, on: false, now: secs(41), place: stranger, closing: { period: again.period } });
        check(`${label}: the other place closing does not end it, even naming the period`, closedElsewhere.on && closedElsewhere.period === again.period && (await B.instantOffer(host.id, secs(41))) !== null);
        const extended = await N.setAvailableNow({ hostId: host.id, on: true, now: secs(42), place: starter });
        check(`${label}: the starter sliding on again while it runs changes nothing: the same period goes on`, extended.on && extended.mine && extended.period === again.period);
        const closed = await N.setAvailableNow({ hostId: host.id, on: false, now: secs(43), place: starter, closing: { period: again.period } });
        check(`${label}: the starter closing ends it`, !closed.on && (await B.instantOffer(host.id, secs(43))) === null && (await calendarOf(host.id)).availablePeriod === null && (await calendarOf(host.id)).availablePlace === null);
        // Switched off on purpose from the other place.
        await N.setAvailableNow({ hostId: host.id, on: true, now: secs(44), place: starter });
        const offOnPurpose = await N.setAvailableNow({ hostId: host.id, on: false, now: secs(45), place: stranger });
        check(`${label}: the other place can switch it off on purpose`, !offOnPurpose.on && (await B.instantOffer(host.id, secs(45))) === null);
      };
      // (The last four letters of each name make the host's handle: they differ from every other host's in this script.)
      await onlyItsPlace("plwa", "started on the website, the app looks on", WEB, APP);
      await onlyItsPlace("plaw", "started in the app, the website looks on", APP, WEB);
      await onlyItsPlace("plpp", "started on one phone, another phone looks on", APP, APP2);

      console.log("   …a row from before periods had names counts as the website's");
      {
        const host = await person("legacy");
        await makeHost(host, 0);
        const cus = await person("legcus");
        // As the row stood before the change: on, seen a moment ago, and no period and no place.
        await db.update(schema.hostCalendars).set({ availableUntil: new Date(now.getTime() + 60 * MINUTE), availableSeenAt: now, availablePeriod: null, availablePlace: null }).where(eq(schema.hostCalendars.userId, host.id));
        check("it is on, for everyone who asks", (await B.instantOffer(host.id, now)) !== null);
        check("a phone's \"still here\" does not keep it alive", !(await N.stillHere(host.id, secs(5), APP)).mine && (await calendarOf(host.id)).availableSeenAt?.getTime() === now.getTime());
        check("a page that names no place (one loaded before the change) does", (await N.stillHere(host.id, secs(5))).mine && (await calendarOf(host.id)).availableSeenAt?.getTime() === secs(5).getTime());
        const { booking } = await askNow(cus, host.id, 15, secs(6));
        check("a request asked in it carries no period, and can be accepted", booking.nowPeriod === null && Boolean((await B.accept({ bookingId: booking.id, hostId: host.id, now: secs(7) })).callId));
      }

      console.log("   …a request belongs to the period it was asked in");
      {
        const host = await person("hostper");
        await makeHost(host, 0);
        const ann = await person("perann");
        const bea = await person("perbea");
        const first = await N.setAvailableNow({ hostId: host.id, on: true, now, place: WEB });
        const { booking: leftover } = await askNow(ann, host.id, 15);
        check("an instant request remembers the period it was asked in", leftover.stage === "waiting" && leftover.nowPeriod === first.period && Boolean(first.period));
        // The host switches off and on again so quickly that the tidying-up after the switch-off never saw her gone:
        // the row is written as that leaves it, with a newer period beside the request still waiting.
        const newer = randomUUID();
        await db.update(schema.hostCalendars).set({ availablePeriod: newer, availablePlace: APP, availableUntil: new Date(now.getTime() + 60 * MINUTE), availableSeenAt: secs(1) }).where(eq(schema.hostCalendars.userId, host.id));
        const { booking: fresh } = await askNow(bea, host.id, 15, secs(1));
        check("a request asked now is of the newer period", fresh.nowPeriod === newer);
        check("the leftover request cannot be accepted into the newer period", await refusedWith(B.accept({ bookingId: leftover.id, hostId: host.id, now: secs(2) }), "no longer available"));
        check("and trying did not end the newer period: she is still available, in it", (await B.instantOffer(host.id, secs(2)))?.period === newer && (await reload(leftover.id)).stage === "waiting");
        await B.endInstantRequestsOfAbsentHosts(secs(3), host.id);
        const ended = await reload(leftover.id);
        check("the tidying-up ends the leftover request, tells its customer, and leaves the newer period and its own request alone", ended.stage === "ran_out" && ended.endedReason === "the host is no longer available" && (await busyOf(ann.id)).length === 0 && (await reload(fresh.id)).stage === "waiting" && (await B.instantOffer(host.id, secs(3)))?.period === newer);
        // A request left over from an earlier period that runs out unanswered slides nothing off: the period that
        // runs now is not the one she left unanswered (plans/84, decision 2). Written by hand, as above.
        const dan = await person("perdan");
        const [old] = await db
          .insert(schema.bookings)
          .values({ hostId: host.id, customerId: dan.id, source: "now", nowPeriod: first.period, startsAt: secs(180), endsAt: secs(180 + 15 * 60), lengthMinutes: 15, breakMinutes: 5, pricePer15Cents: 0, totalCents: 0, freeCancelMinutes: 0, stage: "waiting", requestKey: randomUUID(), requestedAt: now, respondBy: secs(5) })
          .returning();
        await keptOpen(host.id, secs(6));
        await B.endUnanswered(secs(6), host.id);
        check("a request of an earlier period that runs out unanswered does not slide the newer period off", (await reload(old.id)).stage === "ran_out" && (await reload(old.id)).endedReason === "not answered in time" && (await B.instantOffer(host.id, secs(6)))?.period === newer && (await reload(fresh.id)).stage === "waiting");
        // Running out (not answered in 2 minutes) in the period that runs slides her off.
        const ranOutAt = new Date(secs(1).getTime() + 2 * MINUTE + 1000);
        await keptOpen(host.id, new Date(secs(1).getTime() + 2 * MINUTE));
        await B.endUnanswered(ranOutAt, host.id);
        check("a request of the period that runs out unanswered ends, and slides her off: no name and no place stay on the row", (await reload(fresh.id)).stage === "ran_out" && (await reload(fresh.id)).endedReason === "not answered in time" && (await B.instantOffer(host.id, ranOutAt)) === null && (await calendarOf(host.id)).availablePeriod === null && (await calendarOf(host.id)).availablePlace === null);
        // Accepting is of the request's own period, and ends it.
        const cal = await person("percal");
        const at = new Date(secs(1).getTime() + 3 * MINUTE);
        await N.setAvailableNow({ hostId: host.id, on: true, now: at, place: WEB });
        const { booking: mine } = await askNow(cal, host.id, 15, at);
        await B.accept({ bookingId: mine.id, hostId: host.id, now: at });
        check("accepting a request of the period that runs ends that period: no name and no place stay on the row", (await calendarOf(host.id)).availablePeriod === null && (await calendarOf(host.id)).availablePlace === null && (await B.instantOffer(host.id, at)) === null);
      }

      console.log("   …finishing the card: a request made in one period is not sent on into another");
      {
        const fay = await person("perfay");
        const at = new Date(now.getTime() + 40 * MINUTE);
        const first = await N.setAvailableNow({ hostId: hana.id, on: true, now: at, place: WEB });
        const { booking } = await askNow(fay, hana.id, 15, at, 2000);
        check("a paid request at its card step already carries its period", booking.stage === "card" && booking.nowPeriod === first.period);
        await cardFor(booking.id, "pm_card_visa");
        // While the card was being entered the host switched off and on again.
        await N.setAvailableNow({ hostId: hana.id, on: false, now: new Date(at.getTime() + 1000), place: WEB });
        const second = await N.setAvailableNow({ hostId: hana.id, on: true, now: new Date(at.getTime() + 2000), place: WEB });
        const sent = await B.finishCardStep({ bookingId: booking.id, customerId: fay.id, now: new Date(at.getTime() + 3000) });
        check("with the card saved it is not sent into the newer period: it ends, and nothing reaches the host", second.period !== first.period && sent.stage === "ran_out" && sent.endedReason === "This host is not available right now." && (await N.liveForHost(hana.id, new Date(at.getTime() + 3000), WEB)).requests.length === 0, `${sent.stage} ${sent.endedReason}`);
        check("the card is kept on the row for the helper to remove", sent.stripePaymentMethodId !== null);
        // In the same period it goes through as before.
        const gil = await person("pergil");
        const { booking: same } = await askNow(gil, hana.id, 15, new Date(at.getTime() + 4000), 2000);
        await cardFor(same.id, "pm_card_visa");
        await keptOpen(hana.id, new Date(at.getTime() + 9000));
        check("a request whose card is saved within its own period is sent to the host", (await B.finishCardStep({ bookingId: same.id, customerId: gil.id, now: new Date(at.getTime() + 9000) })).stage === "waiting");
        await B.takeBack({ bookingId: same.id, customerId: gil.id, now: new Date(at.getTime() + 10_000) });
        await N.setAvailableNow({ hostId: hana.id, on: false, now: new Date(at.getTime() + 11_000) });
      }

      console.log("   …her page and the Following list agree on \"available\"");
      {
        const { followedHosts } = await import("../src/lib/follows/follows");
        const host = await person("hostfol");
        await makeHost(host, 0);
        const fan = await person("folfan");
        await db.insert(schema.follows).values({ followerId: fan.id, hostId: host.id, how: "self" });
        const both = async (at: Date) => {
          const page = (await B.instantOffer(host.id, at)) !== null;
          const list = (await followedHosts(fan.id, at)).find((line) => line.hostId === host.id)?.available;
          return { page, list };
        };
        const before = await both(now);
        check("off: neither says available", before.page === false && before.list === false, JSON.stringify(before));
        await N.setAvailableNow({ hostId: host.id, on: true, now, place: APP });
        const during = await both(now);
        check("switched on from a phone: both say available", during.page === true && during.list === true, JSON.stringify(during));
        await N.stillHere(host.id, secs(10), WEB);
        const lapsed = await both(secs(NOW.presenceSeconds + 1));
        check("lapsed (only another place was open): neither says available", lapsed.page === false && lapsed.list === false, JSON.stringify(lapsed));
        await N.setAvailableNow({ hostId: host.id, on: true, now, place: WEB });
        // Five people waiting (each asked a second after the other): there is no room for another request, and both say so the same way.
        const askers = await Promise.all([1, 2, 3, 4, 5].map((n) => person(`folask${n}`)));
        for (const [n, asker] of askers.entries()) await askNow(asker, host.id, 15, secs(n + 1));
        const full = await both(secs(6));
        check("on, with no room for another request: neither says available", full.page === false && full.list === false, JSON.stringify(full));
      }
    }
  } finally {
    const people = made.length ? made : ["-"];
    const mine = await db.select({ id: schema.bookings.id, callId: schema.bookings.callId }).from(schema.bookings).where(or(inArray(schema.bookings.customerId, people), inArray(schema.bookings.hostId, people)));
    const ids = mine.map((b) => b.id);
    if (ids.length) {
      for (const id of ids) await db.delete(schema.emailOutbox).where(like(schema.emailOutbox.dedupeKey, `%:${id}:%`));
      await db.delete(schema.busyEntries).where(inArray(schema.busyEntries.bookingId, ids));
      await db.delete(schema.bookings).where(inArray(schema.bookings.id, ids));
    }
    // Calls and payments are left as test data, like the other scripts do; the people are kept with them.
    await db.delete(schema.emailOutbox).where(like(schema.emailOutbox.to, `nowcheck-${RUN}-%`));
    await db.delete(schema.identityChecks).where(inArray(schema.identityChecks.userId, people));
    await db.delete(schema.follows).where(or(inArray(schema.follows.followerId, people), inArray(schema.follows.hostId, people)));
    for (const id of made) await db.update(schema.hostProfiles).set({ status: "suspended", hidden: true }).where(eq(schema.hostProfiles.userId, id));
    await db.update(schema.hostCalendars).set({ availableUntil: null, availableSeenAt: null, availablePeriod: null, availablePlace: null }).where(inArray(schema.hostCalendars.userId, [...people, hana.id]));
    if (hanaProfileBefore) await db.update(schema.hostProfiles).set({ pricePer15Cents: hanaProfileBefore.pricePer15Cents, status: hanaProfileBefore.status, hidden: hanaProfileBefore.hidden }).where(eq(schema.hostProfiles.userId, hana.id));
    if (hanaCalendarBefore) await db.update(schema.hostCalendars).set({ lengths: hanaCalendarBefore.lengths, noticeHours: hanaCalendarBefore.noticeHours, horizonWeeks: hanaCalendarBefore.horizonWeeks, breakMinutes: hanaCalendarBefore.breakMinutes }).where(eq(schema.hostCalendars.userId, hana.id));
  }

  console.log(failures === 0 ? "\nAll checks passed." : `\n${failures} check(s) FAILED.`);
  process.exit(failures === 0 ? 0 : 1);
}

main().catch((error) => {
  // The error's own words, never the whole error: it can carry what was sent, or a line of the database's.
  console.error(error instanceof Error ? error.message : String(error));
  process.exit(1);
});
