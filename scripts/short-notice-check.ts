/**
 * Testing tool: booking a call on short notice (plans/101-booking-on-short-notice.md), against a
 * local database and the Stripe sandbox. No real money moves.
 *
 * It makes its own customers and free hosts and uses host@test.local (whose payout account is
 * ready) as the paid host. Parts 1 to 4 work with the real clock, because the calls they book
 * start within the hour; the rest use a pretend "now".
 *
 * Stop the always-on helper first (it would do some of these steps itself).
 *
 * Careful: it replaces the calendar and weekly hours of host@test.local, removes her emails about
 * new requests, and runs the booking jobs for the whole database. So it only runs on a database
 * whose name ends in "_check".
 * (`--conditions=react-server`: it reads what the asking page gathers, and that file is the website's own.)
 * Usage: DATABASE_URL=postgres://…/…_check npx tsx --conditions=react-server scripts/short-notice-check.ts
 */
import { config } from "dotenv";
config({ path: ".env.local", quiet: true });

import { randomUUID } from "node:crypto";
import { and, desc, eq, gt, inArray, isNull, like, lte, or } from "drizzle-orm";
import { TERMS_VERSION } from "../src/lib/terms";
import { requireLocalDatabase } from "./local-only";

const RUN = randomUUID().slice(0, 8);
const HOUR = 3_600_000;
const MINUTE = 60_000;

let failures = 0;
function check(label: string, ok: boolean, detail: unknown = "") {
  console.log(`${ok ? "  ok  " : " FAIL "} ${label}${detail !== "" && !ok ? `  (${String(detail)})` : ""}`);
  if (!ok) failures++;
}

async function main() {
  requireLocalDatabase();
  if (!new URL(process.env.DATABASE_URL ?? "").pathname.endsWith("_check")) throw new Error('This script only runs on a database whose name ends in "_check".');
  if (!process.env.STRIPE_SECRET_KEY?.startsWith("sk_test_")) throw new Error("This script only runs with a Stripe test key.");
  const { db, schema } = await import("../src/db");
  const { stripe } = await import("../src/lib/payments/stripe");
  const B = await import("../src/lib/booking/bookings");
  const { BookingError } = B;
  const { gatherBookPage } = await import("../src/lib/booking/book-page");
  const { BOOK_WORDS } = await import("../src/lib/booking/book-words");
  const { runBookingJobs, tellHostsAboutNewRequests, cancelUnpaidAtCutoff } = await import("../src/lib/booking/jobs");
  const { answerDeadline, payByAtYes, LIMITS } = await import("../src/lib/booking/rules");
  const { startHold } = await import("../src/lib/payments/hold");
  const { MoneyError } = await import("../src/lib/payments/operations");
  const { cancelCall } = await import("../src/lib/payments/cancel");
  const { settleCancelledCalls, settleFinishedCalls, reconcileOperations } = await import("../src/lib/payments/jobs");
  const { deliverEmails } = await import("../src/lib/notifications/delivery");
  const { cardClockOf } = await import("../src/lib/booking/request-page");
  /** The whole second a time to pay by is cut down to (`payByAtYes`). */
  const wholeSecond = (ms: number) => Math.floor(ms / 1000) * 1000;
  const { refreshPayoutsReady } = await import("../src/lib/payments/hosts");

  /** What a refused request said, or null when it went through. */
  const refusal = async (work: Promise<unknown>) => {
    const error = await work.then(() => null).catch((e) => e);
    if (error === null) return null;
    if (error instanceof BookingError) return error.message;
    throw error;
  };
  const reload = async (id: string) => (await db.select().from(schema.bookings).where(eq(schema.bookings.id, id)))[0];
  const callOf = async (callId: string) => (await db.select().from(schema.calls).where(eq(schema.calls.id, callId)))[0];
  const paymentOf = async (callId: string) => (await db.select().from(schema.payments).where(eq(schema.payments.callId, callId)))[0];
  const emailsTo = async (email: string, subject: string) => db.select().from(schema.emailOutbox).where(and(eq(schema.emailOutbox.to, email), like(schema.emailOutbox.subject, `%${subject}%`)));
  const eventEmail = async (key: string) => (await db.select().from(schema.emailOutbox).where(eq(schema.emailOutbox.dedupeKey, key))).length === 1;

  async function person(name: string) {
    const id = `sn-${RUN}-${name}`;
    const email = `shortnotice-${RUN}-${name}@example.test`;
    const stamp = new Date();
    await db.insert(schema.user).values({ id, name: `Check ${name}`, email, emailVerified: true, adultConfirmedAt: stamp, termsAcceptedAt: stamp, termsVersion: TERMS_VERSION, timeZone: "America/New_York" });
    return { id, name: `Check ${name}`, email };
  }
  /** Gives a person an approved host profile that is open all week. */
  async function makeHost(p: { id: string }, price: number, noticeMinutes = 10) {
    await db.insert(schema.hostProfiles).values({ userId: p.id, handle: `sn${RUN}${p.id.slice(-4).replace(/[^a-z0-9]/g, "")}`.toLowerCase(), handleKey: `sn${RUN}${p.id.slice(-4)}`.toLowerCase(), displayName: `Host ${p.id.slice(-4)}`, pricePer15Cents: price, status: "approved", usConfirmedAt: new Date() }).onConflictDoNothing();
    await db.insert(schema.hostSettings).values({ userId: p.id }).onConflictDoNothing();
    const calendar = { timeZone: "America/New_York", lengths: "15,30", noticeMinutes, horizonWeeks: 2, breakMinutes: 5 };
    await db.insert(schema.hostCalendars).values({ userId: p.id, ...calendar }).onConflictDoUpdate({ target: schema.hostCalendars.userId, set: calendar });
    await db.delete(schema.weeklyHours).where(eq(schema.weeklyHours.hostId, p.id));
    await db.insert(schema.weeklyHours).values([1, 2, 3, 4, 5, 6, 7].map((weekday) => ({ hostId: p.id, weekday, startMinute: 0, endMinute: 1440 })));
  }
  /** Asks the way the summary page does: saying which price and cancelling rule were on screen. */
  const ask = async (customer: { id: string; name: string; email: string }, hostId: string, startsAt: Date, at: Date, keptTimeId?: string) => {
    const offer = await B.offerOf(hostId);
    const seen = { pricePer15Cents: offer?.pricePer15Cents ?? -1, freeCancelMinutes: offer?.freeCancelMinutes ?? -1 };
    return B.askForCall({ customer, hostId, startsAt, lengthMinutes: 30, note: "check", requestKey: randomUUID(), agreedToCardTerms: true, seen, now: at, keptTimeId });
  };
  /** The first open half hours of a host that start at least so many minutes after `at`. */
  const timesFrom = async (hostId: string, at: Date, minutesAhead: number) => (await B.openTimes((await B.offerOf(hostId))!, 30, at)).filter((t) => t.getTime() >= at.getTime() + minutesAhead * MINUTE);
  const page = (who: { id: string }, hostId: string, startsAt: Date, at: Date) => gatherBookPage(who, { userId: hostId }, { start: startsAt.toISOString(), length: 30 }, at);
  const stripeIntentsOf = async (userId: string) => {
    const [row] = await db.select().from(schema.stripeCustomers).where(eq(schema.stripeCustomers.userId, userId));
    return row ? (await stripe().paymentIntents.list({ customer: row.stripeCustomerId, limit: 10 })).data : [];
  };
  /** A paid request with its card saved, on its way to the host. */
  const askPaid = async (customer: { id: string; name: string; email: string }, hostId: string, startsAt: Date, at: Date, testCard = "pm_card_visa") => {
    const { booking } = await ask(customer, hostId, startsAt, at);
    await stripe().setupIntents.confirm(booking.stripeSetupIntentId!, { payment_method: testCard, return_url: "https://example.com/return" });
    return B.finishCardStep({ bookingId: booking.id, customerId: customer.id, now: at });
  };

  // --- the paid host: host@test.local, whose payout account is ready
  const [hana] = await db.select().from(schema.user).where(eq(schema.user.email, "host@test.local"));
  if (!hana) throw new Error("Run `npm run seed` first.");
  if (!(await refreshPayoutsReady(hana.id))) throw new Error("Set up payouts for host@test.local on the Hosting page first.");
  const [hanaProfileBefore] = await db.select().from(schema.hostProfiles).where(eq(schema.hostProfiles.userId, hana.id));
  const [hanaSettingsBefore] = await db.select().from(schema.hostSettings).where(eq(schema.hostSettings.userId, hana.id));
  if (!hanaProfileBefore) await db.insert(schema.hostProfiles).values({ userId: hana.id, handle: "hana_host", handleKey: "hanahost", displayName: "Hana Host", pricePer15Cents: 2000, status: "approved", usConfirmedAt: new Date() });
  await db.update(schema.hostProfiles).set({ pricePer15Cents: 2000, status: "approved", hidden: false }).where(eq(schema.hostProfiles.userId, hana.id));
  await makeHost(hana, 2000);
  await db.update(schema.hostSettings).set({ freeCancelMinutes: 1440 }).where(eq(schema.hostSettings.userId, hana.id));
  const hanaName = (await B.offerOf(hana.id))!.displayName;

  const made: string[] = [];
  const customer = async (name: string) => {
    const p = await person(name);
    made.push(p.id);
    // Test people have passed the identity check (a first call needs it since the safety module).
    await db.insert(schema.identityChecks).values({ userId: p.id, stripeSessionId: `vs_shortnotice_${randomUUID()}`, status: "verified", adult: true, verifiedName: p.name, checkedAt: new Date() });
    return p;
  };
  const freeHost = async (name: string, noticeMinutes = 10) => {
    const p = await customer(name);
    await makeHost(p, 0, noticeMinutes);
    return p;
  };

  try {
    // ----------------------------------------------------------------------
    console.log("\n1. A paid call asked for about 20 minutes ahead, accepted at once (the real clock)");
    {
      // A host with a call under way or about to start is not emailed about new requests (she is told after it). A
      // call that another check left behind for her would make the checks of that email fail for no reason of theirs.
      const { HOME } = await import("../src/lib/home/rules");
      const [inTheWay] = await db
        .select({ id: schema.calls.id })
        .from(schema.calls)
        .where(and(or(eq(schema.calls.hostId, hana.id), eq(schema.calls.customerId, hana.id)), isNull(schema.calls.cancelledAt), isNull(schema.calls.safetyEndedAt), gt(schema.calls.endsAt, new Date()), lte(schema.calls.startsAt, new Date(Date.now() + (HOME.urgentMinutes + 10) * MINUTE))))
        .limit(1);
      if (inTheWay) throw new Error(`host@test.local has a call under way or about to start (${inTheWay.id}), left by another check. Wait until it is over, or move it into the past, and run this check again.`);
      const requestMails = async () => (await db.select().from(schema.emailOutbox).where(like(schema.emailOutbox.dedupeKey, `requests:${hana.id}:%`))).length;
      // Her emails about new requests from earlier runs would count as "told within the hour".
      await db.delete(schema.emailOutbox).where(and(like(schema.emailOutbox.dedupeKey, `requests:${hana.id}:%`), gt(schema.emailOutbox.createdAt, new Date(Date.now() - 2 * HOUR))));
      await db.update(schema.bookings).set({ hostNotifiedAt: new Date() }).where(and(eq(schema.bookings.hostId, hana.id), eq(schema.bookings.stage, "waiting")));

      const now = new Date();
      const far = await timesFrom(hana.id, now, 72 * 60);
      const p1 = await customer("far1");
      const p2 = await customer("far2");
      const before = await requestMails();
      await askPaid(p1, hana.id, far[0], now);
      await tellHostsAboutNewRequests(now, hana.id);
      check("a request for a time days away: the host is emailed", (await requestMails()) === before + 1);
      // (Each look of the helper has its own moment: her email is written under that moment.)
      const second = await askPaid(p2, hana.id, far[4], new Date());
      await tellHostsAboutNewRequests(new Date(), hana.id);
      check("a second one within the hour: no second email, as before", (await requestMails()) === before + 1);

      const sam = await customer("sam");
      const [slot] = await timesFrom(hana.id, now, 20);
      const seen = await page(sam, hana.id, slot, now);
      check("the asking page for a time under 75 minutes ahead says he has 15 minutes to fix a card", seen.kind === "ok" && seen.payBy.kind === "close", seen.kind);
      check("and says that the host's time for free cancelling has already passed", seen.kind === "ok" && seen.cancelPassed === true);
      const sent = await askPaid(sam, hana.id, slot, now);
      check("the request goes to the host, to be answered until 5 minutes before the start", sent.stage === "waiting" && sent.respondBy?.getTime() === slot.getTime() - 5 * MINUTE && sent.respondBy?.getTime() === answerDeadline({ startsAt: slot, requestedAt: now }).getTime(), sent.respondBy?.toISOString());
      await tellHostsAboutNewRequests(new Date(), hana.id);
      const [latest] = await db.select().from(schema.emailOutbox).where(like(schema.emailOutbox.dedupeKey, `requests:${hana.id}:%`)).orderBy(desc(schema.emailOutbox.createdAt)).limit(1);
      check("a request that must be answered within the hour is told at once, also right after another email", (await requestMails()) === before + 2);
      check("that email covers the earlier request too, and goes out of date only when the last of them has run out", latest?.expiresAt?.getTime() === second.respondBy?.getTime(), latest?.expiresAt?.toISOString());

      const yesAt = new Date();
      const { callId } = await B.accept({ bookingId: sent.id, hostId: hana.id, now: yesAt });
      const accepted = await reload(sent.id);
      check("the yes writes down the time to pay by: 15 minutes after it, as a whole second", accepted.payBy?.getTime() === wholeSecond(yesAt.getTime() + 15 * MINUTE) && accepted.payBy?.getTime() === payByAtYes({ startsAt: slot, at: yesAt }).getTime(), accepted.payBy?.toISOString());
      await runBookingJobs(yesAt);
      const held = await paymentOf(callId);
      check("the card is tried right away and the money is held", held.status === "held" && (await reload(sent.id)).holdTriedAt !== null, held.status);
      const intent = await stripe().paymentIntents.retrieve(held.stripePaymentIntentId!);
      check("Stripe holds exactly the booked price", intent.status === "requires_capture" && intent.amount_capturable === 4000);
      await runBookingJobs(new Date(accepted.payBy!.getTime() + MINUTE));
      check("so the call stands after the time to pay by", (await reload(sent.id)).stage === "accepted" && (await callOf(callId)).cancelledAt === null);
      await cancelCall({ call: await callOf(callId), payment: held, by: "host", now: new Date() });
      await settleCancelledCalls();
      check("(the host cancels: the hold is let go)", (await paymentOf(callId)).status === "closed_uncharged");
    }

    // ----------------------------------------------------------------------
    console.log("\n2. The card fails for a call that close: 15 minutes to fix it, then cancelled at no cost");
    {
      const now = new Date();
      const yan = await customer("yan");
      const [slot] = await timesFrom(hana.id, now, 20);
      const sent = await askPaid(yan, hana.id, slot, now, "pm_card_chargeCustomerFail"); // saving works; using it later is refused
      const yesAt = new Date();
      const { callId } = await B.accept({ bookingId: sent.id, hostId: hana.id, now: yesAt });
      await runBookingJobs(yesAt);
      const payBy = (await reload(sent.id)).payBy!;
      const [told] = await emailsTo(yan.email, "needs your attention");
      check("nothing is held, and the customer is emailed at once", (await paymentOf(callId)).status === "awaiting_payment" && (await reload(sent.id)).holdFailedAt !== null && Boolean(told));
      check("that email goes out of date at the time to pay by, 15 minutes after the yes", payBy.getTime() === wholeSecond(yesAt.getTime() + 15 * MINUTE) && told?.expiresAt?.getTime() === payBy.getTime(), told?.expiresAt?.toISOString());
      const form = await startHold({ payment: await paymentOf(callId), call: await callOf(callId), customer: yan, now: new Date() });
      check("until then he is given the form to fix his card", "clientSecret" in form);
      await runBookingJobs(new Date(payBy.getTime() - MINUTE));
      check("a minute before, the call stands; there is no reminder in so short a time", (await reload(sent.id)).stage === "accepted" && !(await eventEmail(`card_reminder:${sent.id}:customer`)));
      const after = new Date(payBy.getTime() + MINUTE);
      const late = await startHold({ payment: await paymentOf(callId), call: await callOf(callId), customer: yan, now: after }).catch((e) => e);
      check("after it the form is no longer given out", late instanceof MoneyError);
      await runBookingJobs(after);
      await reconcileOperations(new Date(Date.now() + 5 * MINUTE));
      await settleCancelledCalls();
      const call = await callOf(callId);
      const p = await paymentOf(callId);
      check("and the call is cancelled as a free cancellation; nothing was charged", call.cancelledAt !== null && call.cancelledLate === false && (await reload(sent.id)).stage === "cancelled" && p.status === "closed_uncharged" && p.chargedCents === null, p.status);
      check("both people are told, and the time is open again", (await eventEmail(`cancelled_unpaid:${sent.id}:customer`)) && (await eventEmail(`cancelled_unpaid:${sent.id}:host`)) && (await timesFrom(hana.id, now, 0)).some((t) => t.getTime() === slot.getTime()));
    }

    {
      // The email about the card is written at once. The host cancels a moment later, before it has gone out.
      const now = new Date();
      const ivo = await customer("ivo");
      const [slot] = await timesFrom(hana.id, now, 20);
      const sent = await askPaid(ivo, hana.id, slot, now, "pm_card_chargeCustomerFail");
      const yesAt = new Date();
      const { callId } = await B.accept({ bookingId: sent.id, hostId: hana.id, now: yesAt });
      await runBookingJobs(yesAt);
      await cancelCall({ call: await callOf(callId), payment: await paymentOf(callId), by: "host", now: new Date() });
      await settleCancelledCalls();
      await deliverEmails(new Date(Date.now() + 1000), async () => ({ ok: true, providerId: "short-notice-check" }), { toLike: ivo.email });
      const [stopped] = await db.select().from(schema.emailOutbox).where(eq(schema.emailOutbox.dedupeKey, `card_problem:${sent.id}:customer`));
      check("an email about the card that is still waiting when the host cancels is not sent", stopped?.status === "failed" && Boolean(stopped.lastError?.includes("no longer open")), `${stopped?.status} ${stopped?.lastError}`);
    }

    // ----------------------------------------------------------------------
    console.log("\n3. The helper stood still until after the time to pay by");
    {
      const now = new Date();
      const zed = await customer("zed");
      const [slot] = await timesFrom(hana.id, now, 20);
      const sent = await askPaid(zed, hana.id, slot, now);
      const yesAt = new Date();
      const { callId } = await B.accept({ bookingId: sent.id, hostId: hana.id, now: yesAt });
      const payBy = (await reload(sent.id)).payBy!;
      await runBookingJobs(new Date(payBy.getTime() + MINUTE));
      await reconcileOperations(new Date(Date.now() + 5 * MINUTE));
      await settleCancelledCalls();
      const after = await reload(sent.id);
      check("the card is not tried any more: Stripe has no payment for this customer", after.holdTriedAt === null && (await stripeIntentsOf(zed.id)).length === 0);
      check("he is not sent an email about a card problem he could no longer fix", (await emailsTo(zed.email, "needs your attention")).length === 0);
      check("the call is cancelled at no cost and both are told", after.stage === "cancelled" && (await paymentOf(callId)).status === "closed_uncharged" && (await eventEmail(`cancelled_unpaid:${sent.id}:customer`)) && (await eventEmail(`cancelled_unpaid:${sent.id}:host`)), after.stage);
    }

    // ----------------------------------------------------------------------
    console.log("\n4. The helper stood still until after the call's end: still an unpaid call, cancelled");
    {
      const now = new Date();
      const quin = await customer("quin");
      const [slot] = await timesFrom(hana.id, now, 20);
      const sent = await askPaid(quin, hana.id, slot, now);
      const { callId } = await B.accept({ bookingId: sent.id, hostId: hana.id, now: new Date() });
      const ended = new Date(slot.getTime() + 40 * MINUTE);
      // The room was written down as closed by the time the helper looks again.
      await db.update(schema.calls).set({ closedAt: new Date(slot.getTime() + 31 * MINUTE) }).where(eq(schema.calls.id, callId));
      // The helper's order (worker/closer.ts): unpaid calls first, then the money work for finished calls.
      await cancelUnpaidAtCutoff(ended);
      await settleFinishedCalls(ended, callId);
      await reconcileOperations(new Date(Date.now() + 5 * MINUTE));
      await settleCancelledCalls();
      const call = await callOf(callId);
      const p = await paymentOf(callId);
      check("it is cancelled as unpaid, not settled as a call that took place", call.cancelledAt !== null && call.cancelledLate === false && (await reload(sent.id)).stage === "cancelled" && p.status === "closed_uncharged" && p.chargedCents === null, `${p.status}`);
      check("and both people are told", (await eventEmail(`cancelled_unpaid:${sent.id}:customer`)) && (await eventEmail(`cancelled_unpaid:${sent.id}:host`)));
    }
    {
      // The other order: the money work for finished calls looks first (a card try was still being asked about when
      // the unpaid calls were looked at). It leaves the unpaid booked call alone, and the next look cancels it.
      const now = new Date();
      const rex = await customer("rex");
      const [slot] = await timesFrom(hana.id, now, 20);
      const sent = await askPaid(rex, hana.id, slot, now);
      const { callId } = await B.accept({ bookingId: sent.id, hostId: hana.id, now: new Date() });
      const ended = new Date(slot.getTime() + 40 * MINUTE);
      await db.update(schema.calls).set({ closedAt: new Date(slot.getTime() + 31 * MINUTE) }).where(eq(schema.calls.id, callId));
      await settleFinishedCalls(ended, callId);
      check("the money work does not close a booked call's unpaid payment by itself", (await paymentOf(callId)).status === "awaiting_payment" && (await reload(sent.id)).stage === "accepted");
      await cancelUnpaidAtCutoff(ended);
      await reconcileOperations(new Date(Date.now() + 5 * MINUTE));
      await settleCancelledCalls();
      const call = await callOf(callId);
      const p = await paymentOf(callId);
      check("so it is still cancelled as unpaid, and both are told", call.cancelledAt !== null && (await reload(sent.id)).stage === "cancelled" && p.status === "closed_uncharged" && p.chargedCents === null && (await eventEmail(`cancelled_unpaid:${sent.id}:customer`)) && (await eventEmail(`cancelled_unpaid:${sent.id}:host`)), `${p.status}`);
    }

    // From here on a pretend clock: every part chooses its time first and sets the clock before it.
    const base = new Date();

    // ----------------------------------------------------------------------
    console.log("\n5. Answering until 5 minutes before the start");
    {
      const host = await freeHost("host5");
      const [slot, , , other] = await timesFrom(host.id, base, 3 * 60);
      const uma = await customer("uma");
      const askedAt = new Date(slot.getTime() - 20 * MINUTE);
      const { booking } = await ask(uma, host.id, slot, askedAt);
      const deadline = new Date(slot.getTime() - 5 * MINUTE);
      check("asked 20 minutes before: the host can answer until 5 minutes before the start", booking.stage === "waiting" && booking.respondBy?.getTime() === deadline.getTime());
      const justAfter = new Date(deadline.getTime() + 1);
      check("after that moment she cannot accept", (await refusal(B.accept({ bookingId: booking.id, hostId: host.id, now: justAfter }))) !== null);
      check("and cannot decline either: the request ends as not answered", (await refusal(B.decline({ bookingId: booking.id, hostId: host.id, now: justAfter }))) === "The time to answer this request has passed.");
      await B.endUnanswered(new Date(deadline.getTime() - 1), host.id);
      check("it is not ended before that moment", (await reload(booking.id)).stage === "waiting");
      await B.endUnanswered(new Date(deadline.getTime() + MINUTE), host.id);
      check("then it ends by itself and the customer is told", (await reload(booking.id)).stage === "ran_out" && (await emailsTo(uma.email, "not answered in time")).length === 1);
      // plans/142, rule A: told in a message on her Messages page, in words that blame nobody; the email's row is written and never sent.
      const [endedNote] = await db.select().from(schema.messages).where(eq(schema.messages.key, `ran_out:${booking.id}:customer`));
      check("in a message on her Messages page, which stays; no email goes", endedNote?.userId === uma.id && endedNote.body.includes("did not answer your request") && endedNote.body.includes("Nothing was held or charged"), JSON.stringify(endedNote ?? null));

      const vic = await customer("vic");
      const asked = await ask(vic, host.id, other, new Date(other.getTime() - 20 * MINUTE));
      const { callId } = await B.accept({ bookingId: asked.booking.id, hostId: host.id, now: new Date(other.getTime() - 6 * MINUTE) });
      check("a yes 6 minutes before the start makes the call", (await callOf(callId)).startsAt.getTime() === other.getTime() && (await reload(asked.booking.id)).stage === "accepted");
    }

    // ----------------------------------------------------------------------
    console.log("\n6. Too close to ask: the customer is told why");
    {
      const host = await freeHost("host6");
      const hostName = (await B.offerOf(host.id))!.displayName;
      const [slot, , , other, , , keptAt] = await timesFrom(host.id, base, 3 * 60);
      const kim = await customer("kim");
      const nine = new Date(slot.getTime() - 9 * MINUTE);
      const seen = await page(kim, host.id, slot, nine);
      check("9 minutes before a time the page says it starts too soon, with the host's notice", seen.kind === "too_soon" && seen.noticeMinutes === 10, seen.kind);
      const said = await refusal(ask(kim, host.id, slot, nine));
      check("and a request sent anyway is refused in the same words", said === BOOK_WORDS.tooSoon(hostName, 10) && /until 10 minutes before a time/.test(said ?? ""), said);
      const ten = new Date(slot.getTime() - 10 * MINUTE);
      check("exactly 10 minutes before he can still ask", (await page(kim, host.id, slot, ten)).kind === "ok" && (await ask(kim, host.id, slot, ten)).booking.stage === "waiting");

      // Someone she has blocked learns nothing from the clock: for him it is "no longer open", as for any time of hers.
      const ben = await customer("ben");
      await db.insert(schema.blocks).values({ blockerId: host.id, blockedId: ben.id });
      const closeBy = new Date(other.getTime() - 9 * MINUTE);
      const blockedSaid = await refusal(ask(ben, host.id, other, closeBy));
      check("a person she has blocked is not told that it is too soon", (await page(ben, host.id, other, closeBy)).kind === "gone" && blockedSaid !== null && !/too soon/.test(blockedSaid), blockedSaid);

      // A time she keeps for Kim: 9 minutes before it Kim is told why, and anyone else learns nothing.
      const [kept] = await db.insert(schema.keptTimes).values({ hostId: host.id, customerId: kim.id, startsAt: keptAt, lengthMinutes: 30 }).returning();
      const beforeKept = new Date(keptAt.getTime() - 9 * MINUTE);
      const keptPage = (who: { id: string }) => gatherBookPage(who, { userId: host.id }, { start: undefined, length: undefined, kept: kept.id }, beforeKept);
      const keptSeen = await keptPage(kim);
      check("a time kept for him, 9 minutes before it: too soon, in the words for a kept time", keptSeen.kind === "too_soon" && keptSeen.kept === true && (await refusal(ask(kim, host.id, keptAt, beforeKept, kept.id))) === BOOK_WORDS.tooSoonKept, keptSeen.kind);
      const dan = await customer("dan");
      const danSaid = await refusal(ask(dan, host.id, keptAt, beforeKept, kept.id));
      check("for anyone else that kept time is only \"no longer open\"", (await keptPage(dan)).kind === "gone" && danSaid !== null && !/too soon/.test(danSaid), danSaid);
      await db.delete(schema.keptTimes).where(eq(schema.keptTimes.id, kept.id));

      // A host who wants a day's notice: the sentence names her own notice.
      const dayHost = await freeHost("host6b", 1440);
      const dayName = (await B.offerOf(dayHost.id))!.displayName;
      const [first] = await timesFrom(dayHost.id, base, 0);
      const twentyHours = new Date(first.getTime() - 20 * HOUR);
      const daySeen = await page(kim, dayHost.id, first, twentyHours);
      const daySaid = await refusal(ask(kim, dayHost.id, first, twentyHours));
      check("a host on 1 day's notice: her first open time is a day ahead", first.getTime() >= base.getTime() + 24 * HOUR);
      check("20 hours before one of her times: too soon, and the sentence says 1 day", daySeen.kind === "too_soon" && daySeen.noticeMinutes === 1440 && daySaid === BOOK_WORDS.tooSoon(dayName, 1440) && /until 1 day before a time/.test(daySaid ?? ""), daySaid);

      // The paid host, too: the reason comes before any card step.
      const pat = await customer("pat");
      const [paidSlot] = await timesFrom(hana.id, base, 3 * 60);
      const paidSaid = await refusal(ask(pat, hana.id, paidSlot, new Date(paidSlot.getTime() - 9 * MINUTE)));
      {
        // A card step begun 12 minutes before the time and left open: the reason stays also once the time has started.
        const cardHost = await customer("host6c");
        await makeHost(cardHost, 0);
        const [t] = await timesFrom(cardHost.id, base, 5 * 60);
        const draft = { hostId: cardHost.id, customerId: kim.id, createdAt: new Date(t.getTime() - 12 * MINUTE), startsAt: t, source: "customer", keptTimeId: null };
        const before = await cardClockOf(draft, "Host", new Date(t.getTime() - 11 * MINUTE));
        const close = await cardClockOf(draft, "Host", new Date(t.getTime() - 9 * MINUTE));
        const started = await cardClockOf(draft, "Host", new Date(t.getTime() + MINUTE));
        check("a card step left open: no reason 11 minutes before, the reason 9 minutes before, and still after the start", before.tooSoon === null && before.until.getTime() === t.getTime() - 10 * MINUTE && close.tooSoon === BOOK_WORDS.tooSoon("Host", 10) && started.tooSoon === BOOK_WORDS.tooSoon("Host", 10), `${before.tooSoon} | ${close.tooSoon} | ${started.tooSoon}`);
      }
      check("for a paid time 9 minutes ahead the same reason, and no card step is begun", paidSaid === BOOK_WORDS.tooSoon(hanaName, 10) && (await db.select().from(schema.bookings).where(eq(schema.bookings.customerId, pat.id))).length === 0, paidSaid);
    }

    // ----------------------------------------------------------------------
    console.log("\n7. After a decline: ask again at once, within the day's limit");
    {
      const host = await freeHost("host7");
      const open = await timesFrom(host.id, base, 3 * 60);
      const tom = await customer("tom");
      const stages: string[] = [];
      for (let i = 0; i < LIMITS.sentPerHostPerDay; i++) {
        const { booking } = await ask(tom, host.id, open[i * 3], base);
        stages.push(booking.stage);
        await B.decline({ bookingId: booking.id, hostId: host.id, now: base });
      }
      check(`declined, he asks her again at once: ${LIMITS.sentPerHostPerDay} requests in a row are each sent`, stages.length === LIMITS.sentPerHostPerDay && stages.every((stage) => stage === "waiting"), stages.join(" "));
      check("each decline is told to him, with the words that he may ask again", (await db.select().from(schema.emailOutbox).where(and(eq(schema.emailOutbox.to, tom.email), like(schema.emailOutbox.body, "%You are welcome to ask for another time.%")))).length === LIMITS.sentPerHostPerDay);
      const fourth = await refusal(ask(tom, host.id, open[12], base));
      check("one more within 24 hours is refused by the day's limit, which is what keeps this from being used to pester her", fourth === "You have sent a lot of requests today. Please try again tomorrow.", fourth);
      check("a day later he can ask again", (await ask(tom, host.id, open[12 + 96], new Date(base.getTime() + 24 * HOUR + MINUTE))).booking.stage === "waiting");
    }
  } finally {
    // Remove the bookings this run made, so the hosts' calendars are clear for the next run.
    // (People, calls and payments are left as test data, like the other booking scripts do.)
    const ids = made.length ? (await db.select({ id: schema.bookings.id }).from(schema.bookings).where(or(inArray(schema.bookings.customerId, made), inArray(schema.bookings.hostId, made)))).map((b) => b.id) : [];
    if (ids.length) {
      for (const id of ids) await db.delete(schema.emailOutbox).where(like(schema.emailOutbox.dedupeKey, `%:${id}:%`));
      await db.delete(schema.busyEntries).where(inArray(schema.busyEntries.bookingId, ids));
      await db.delete(schema.bookings).where(inArray(schema.bookings.id, ids));
    }
    await db.delete(schema.emailOutbox).where(like(schema.emailOutbox.to, `shortnotice-${RUN}-%`));
    if (made.length) {
      await db.delete(schema.blocks).where(or(inArray(schema.blocks.blockerId, made), inArray(schema.blocks.blockedId, made)));
      await db.delete(schema.identityChecks).where(inArray(schema.identityChecks.userId, made));
      await db.update(schema.hostProfiles).set({ status: "suspended", hidden: true }).where(inArray(schema.hostProfiles.userId, made));
    }
    if (hanaProfileBefore) await db.update(schema.hostProfiles).set({ pricePer15Cents: hanaProfileBefore.pricePer15Cents, status: hanaProfileBefore.status, hidden: hanaProfileBefore.hidden }).where(eq(schema.hostProfiles.userId, hana.id));
    if (hanaSettingsBefore) await db.update(schema.hostSettings).set({ freeCancelMinutes: hanaSettingsBefore.freeCancelMinutes }).where(eq(schema.hostSettings.userId, hana.id));
  }

  console.log(failures === 0 ? "\nAll checks passed." : `\n${failures} check(s) FAILED.`);
  process.exit(failures === 0 ? 0 : 1);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
