/**
 * Testing tool for a host's refund after she was paid, out of her earnings that were not sent yet
 * (plans/210-a-hosts-refund-after-she-was-paid.md): plays hosts against Stripe's test area and a local database,
 * and checks every result. No real money moves.
 *
 * Every host here is paid Connect's way (the United States), with the one test payout account, which each new
 * host takes over in turn. Every call is charged $100.00; the host's share of it is then set by hand in the books
 * ($40.00, $25.00, $70.00), always below what was charged, so that Stripe can send it.
 *
 * Usage: npx tsx scripts/refund-from-earnings-check.ts --payouts   (needs host@test.local with a payout account that is ready)
 *
 * Never run two check scripts at the same time: their jobs act on every row in the local database.
 */
import { config } from "dotenv";
config({ path: ".env.local", quiet: true });

import { randomUUID } from "node:crypto";
import { and, eq, inArray, sql } from "drizzle-orm";
import { requireLocalDatabase } from "./local-only";

let failures = 0;
function check(label: string, ok: boolean, detail: unknown = "") {
  console.log(`${ok ? "  ok  " : " FAIL "} ${label}${!ok && detail !== "" ? `  (${typeof detail === "string" ? detail : JSON.stringify(detail)})` : ""}`);
  if (!ok) failures++;
}

async function main() {
  if (!process.env.STRIPE_SECRET_KEY?.startsWith("sk_test_")) throw new Error("This script only runs with a Stripe test key.");
  // The jobs below act on every call in the database, with a pretend "now". Never run them on shared data.
  requireLocalDatabase();
  if (!process.argv.includes("--payouts")) {
    console.log("Run with --payouts: every check here sends to the test host's payout account.");
    process.exit(1);
  }
  const { db, schema } = await import("../src/db");
  const { stripe } = await import("../src/lib/payments/stripe");
  const { createPaymentForCall, startHold, syncHold } = await import("../src/lib/payments/hold");
  const { settleFinishedCalls, reconcileOperations } = await import("../src/lib/payments/jobs");
  const { acceptCollection, collectEarnings } = await import("../src/lib/payments/collect");
  const { COLLECT_REFUSALS } = await import("../src/lib/payments/collect-refusals");
  const { isRefusal } = await import("../src/lib/home/refusal");
  const { refreshPayoutsReady, getHostSettings } = await import("../src/lib/payments/hosts");
  const { collectWeekly } = await import("../src/lib/payments/uncollected");
  const { latestWeeklyMoment } = await import("../src/lib/payments/weekly-moment");

  const [host] = await db.select().from(schema.user).where(eq(schema.user.email, "host@test.local"));
  const [customer] = await db.select().from(schema.user).where(eq(schema.user.email, "customer@test.local"));
  if (!host || !customer) throw new Error("Run `npm run seed` first.");

  const MIN = 60_000;
  const HOUR = 60 * MIN;
  const DAY = 24 * HOUR;
  const RUN = randomUUID().slice(0, 8);
  const PRICE = 15000; // $150 per 15 minutes
  const MINUTES = 10; // booked total: $100.00; each share is then set by hand, below what was charged
  
  /** The start day this script hands the helper: long ago, so every pretended Tuesday has a weekly payment. */
  const START = "2020-01-07";
  const LA = "America/Los_Angeles";

  // If an earlier run stopped half way, one of its made-up hosts still has the test payout account. Give it back first.
  const mine = await getHostSettings(host.id);
  if (!mine.stripeAccountId) {
    const [left] = await db.select().from(schema.hostSettings).where(sql`(${schema.hostSettings.userId} like 'wk-%' or ${schema.hostSettings.userId} like 're-%' or ${schema.hostSettings.userId} like 'cc-%') and ${schema.hostSettings.stripeAccountId} is not null`);
    if (left) {
      await db.transaction(async (tx) => {
        await tx.update(schema.hostSettings).set({ stripeAccountId: null, payoutsReady: false }).where(eq(schema.hostSettings.userId, left.userId));
        await tx.update(schema.hostSettings).set({ stripeAccountId: left.stripeAccountId }).where(eq(schema.hostSettings.userId, host.id));
      });
    }
  }
  const ready = await refreshPayoutsReady(host.id);
  const settings = await getHostSettings(host.id);
  check("the test host's payout account is ready", ready && Boolean(settings.stripeAccountId));
  if (!ready || !settings.stripeAccountId) {
    console.log("   Set up payouts for host@test.local on the Hosting page first.");
    process.exit(1);
  }
  const account = settings.stripeAccountId;
  let holder = host.id;
  let made = 0;
  const hostIds: string[] = [];

  /** A new host with nothing behind her, in this time zone. She takes over the one test payout account. */
  const freshHost = async (timeZone: string | null = LA): Promise<string> => {
    const id = `re-${RUN}-${++made}`;
    const stamp = new Date();
    await db.insert(schema.user).values({ id, name: `Refund check ${made}`, email: `refundcheck-${RUN}-${made}@example.test`, emailVerified: true, adultConfirmedAt: stamp, termsAcceptedAt: stamp, termsVersion: "check", timeZone });
    await db.transaction(async (tx) => {
      await tx.update(schema.hostSettings).set({ stripeAccountId: null, payoutsReady: false }).where(eq(schema.hostSettings.userId, holder));
      await tx.insert(schema.hostSettings).values({ userId: id, stripeAccountId: account, payoutsReady: true });
    });
    holder = id;
    hostIds.push(id);
    return id;
  };
  /** The payout account goes to this host (one account belongs to one host at a time). */
  const giveAccount = async (hostId: string) => {
    await db.transaction(async (tx) => {
      await tx.update(schema.hostSettings).set({ stripeAccountId: null, payoutsReady: false }).where(eq(schema.hostSettings.userId, holder));
      await tx.update(schema.hostSettings).set({ stripeAccountId: account, payoutsReady: true }).where(eq(schema.hostSettings.userId, hostId));
    });
    holder = hostId;
  };

  type Made = { call: typeof schema.calls.$inferSelect; payment: typeof schema.payments.$inferSelect };
  /** A call that was paid for and charged, both there for all of it: the host's share is $12.38. */
  const chargedCall = async (hostId: string): Promise<Made> => {
    const startsAt = new Date(Math.ceil((Date.now() + 600_000) / 1000) * 1000);
    const endsAt = new Date(startsAt.getTime() + MINUTES * MIN);
    const { call, payment } = await db.transaction(async (tx) => {
      const [one] = await tx.insert(schema.calls).values({ hostId, customerId: customer.id, startsAt, endsAt, roomName: `refundcheck-${randomUUID()}`, pricePer15Cents: PRICE }).returning();
      await createPaymentForCall(tx, one);
      const [its] = await tx.select().from(schema.payments).where(eq(schema.payments.callId, one.id));
      return { call: one, payment: its };
    });
    const started = await startHold({ payment, call, customer, now: new Date() });
    if (!("alreadyHeld" in started)) {
      const [withIntent] = await db.select().from(schema.payments).where(eq(schema.payments.id, payment.id));
      await stripe().paymentIntents.confirm(withIntent.stripePaymentIntentId!, { payment_method: "pm_card_visa", return_url: "https://example.com/return" });
    }
    await syncHold(payment.id, new Date());
    for (const who of [call.hostId, call.customerId]) {
      const row = (type: string, at: Date) => ({ provider: "livekit", providerEventId: `EV_${randomUUID()}`, callId: call.id, type, roomSessionId: "RM_refundcheck", participantIdentity: who, participantSessionId: `PA_${randomUUID().slice(0, 8)}`, providerTime: at, payload: "{}" });
      const session = row("participant_joined", call.startsAt);
      await db.insert(schema.attendanceEvents).values(session);
      await db.insert(schema.attendanceEvents).values({ ...row("participant_left", call.endsAt), participantSessionId: session.participantSessionId });
    }
    await db.update(schema.calls).set({ closedAt: new Date(call.endsAt.getTime() + MIN) }).where(eq(schema.calls.id, call.id));
    await settleFinishedCalls(new Date(call.startsAt.getTime() + (24 * 60 + 3) * MIN));
    return { call, payment };
  };
  const reload = async (c: Made) => (await db.select().from(schema.payments).where(eq(schema.payments.id, c.payment.id)))[0];
  /** The day a share became ready is set by hand, so that a pretended Tuesday finds it ready, or not yet. */
  const readyOn = (at: Date, ...calls: Made[]) => db.update(schema.payments).set({ transferDueAt: at }).where(inArray(schema.payments.id, calls.map((c) => c.payment.id)));
  /** The share of a call is made this small (pretended in the books; the charge at Stripe stays as it was). */
  const shareOf = (c: Made, cents: number) => db.update(schema.payments).set({ originalHostShareCents: cents, originalFeeCents: sql`${schema.payments.chargedCents} - ${cents}` }).where(eq(schema.payments.id, c.payment.id));
  const transfersFor = async (c: Made) => (await stripe().transfers.list({ transfer_group: c.call.id, limit: 10 })).data;
  /** What the host got for this share, with the payout fee it carried, once sent. */
  const sent = async (c: Made) => {
    const p = await reload(c);
    return { status: p.transferStatus, cents: p.transferCents ?? 0, fee: p.payoutFeeCents ?? 0, transfers: await transfersFor(c) };
  };
  const untouched = (s: Awaited<ReturnType<typeof sent>>) => s.status !== "sent" && s.transfers.length === 0;
  const collectionsOf = (hostId: string) => db.select().from(schema.collections).where(eq(schema.collections.hostId, hostId)).orderBy(schema.collections.acceptedAt);
  const triesOf = (hostId: string) => db.select().from(schema.uncollectedTries).where(eq(schema.uncollectedTries.hostId, hostId)).orderBy(schema.uncollectedTries.claimedAt);
  const anythingWritten = async (hostId: string) => (await db.select({ id: schema.messages.id }).from(schema.messages).where(eq(schema.messages.userId, hostId))).length;
  /** One press of "Collect earnings". Gives back the refusal, or null when the press was accepted. */
  const press = (hostId: string, now: Date, seen: string | null = null) => collectEarnings({ collectionId: randomUUID(), hostId, startedBy: hostId, now, seen }).then(() => null, (e: unknown) => e as Error);
  /** The helper's look every ten minutes, at this pretended moment, for these hosts only. */
  const look = (now: Date, ...ids: string[]) => collectWeekly(now, { hostIds: ids }, START);
  /** The first Tuesday 4:00 AM in this zone that comes after this moment. */
  const tuesdayAfter = (after: Date, zone: string | null = LA): Date => {
    const found = latestWeeklyMoment(zone, new Date(after.getTime() + 7 * DAY), START)!;
    return found.at.getTime() > after.getTime() ? found.at : new Date(found.at.getTime() + 7 * DAY);
  };
  const plus = (at: Date, ms: number) => new Date(at.getTime() + ms);

  const { refundFromEarnings, fromEarningsQuestion, shareLossOf } = await import("../src/lib/payments/refund-from-earnings");
  const { openSetAsides } = await import("../src/lib/payments/set-aside");
  const { previewOfCollection } = await import("../src/lib/payments/collect-preview");
  const { unsentEarnings } = await import("../src/lib/payments/collect");
  const { refundPayment } = await import("../src/lib/payments/actions");
  const { failOperation } = await import("../src/lib/payments/operations");
  const { REFUND_REFUSALS } = await import("../src/lib/refunds/refusal-words");
  const { takeBackPass } = await import("../src/lib/disputes/takeback");

  /** The moment every press and refund here is made at: after the real days the test calls need to become ready. */
  const T = new Date(Date.now() + 3 * DAY);
  const said = (error: unknown) => (error instanceof Error ? error.message : String(error));
  /** A call whose share is this much, ready a day before `T`. */
  const callWorth = async (hostId: string, cents: number): Promise<Made> => {
    const c = await chargedCall(hostId);
    await shareOf(c, cents);
    await readyOn(plus(T, -DAY), c);
    return c;
  };
  /** A call she was paid for: $40.00 was her share, collected by her own press, which took the 25-cent payout fee. */
  const paidCall = async (hostId: string, cents = 4000): Promise<Made> => {
    const c = await callWorth(hostId, cents);
    const no = await press(hostId, T);
    if (no) throw new Error(`The first collection was refused: ${no.message}`);
    return c;
  };
  const refundsOf = (c: Made) => db.select().from(schema.refunds).where(eq(schema.refunds.paymentId, c.payment.id)).orderBy(schema.refunds.createdAt);
  const setAsidesOf = (hostId: string) => db.select().from(schema.earningsSetAsides).where(eq(schema.earningsSetAsides.hostId, hostId)).orderBy(schema.earningsSetAsides.createdAt);
  const stillSetAside = async (hostId: string) => (await openSetAsides(db, hostId)).reduce((sum, one) => sum + one.leftCents, 0);
  const stripeRefunds = async (c: Made) => (await stripe().refunds.list({ payment_intent: (await reload(c)).stripePaymentIntentId!, limit: 10 })).data;
  /** What her Earnings page says a press would do. */
  const page = async (hostId: string) => (await previewOfCollection(hostId, (await unsentEarnings(T, hostId)).filter((share) => share.heldBack === null), { payoutsReady: true, abroad: false, ownAccount: false })).would;
  const ask = (c: Made, hostId: string, amountCents: number, now = T) => fromEarningsQuestion({ paymentId: c.payment.id, hostId, amountCents, now });
  /** The refund, with the two amounts she confirmed. Gives back the refusal, or null. */
  const refund = (c: Made, hostId: string, amountCents: number, saw: { fromEarningsCents: number; leftCents: number }, more: { requestId?: string; onlyWriteDown?: boolean } = {}) =>
    refundFromEarnings({ paymentId: c.payment.id, hostId, amountCents, reason: null, requestId: more.requestId ?? randomUUID(), saw, now: T, onlyWriteDown: more.onlyWriteDown }).then(() => null, (e: unknown) => e as Error);
  /** What a share carried for a refund, once it is sent. */
  const carried = async (c: Made) => (await reload(c)).refundCarriedCents;

  try {
    console.log("\n1. Hana: paid $40.00 for Sam's call, $95.00 ready, she refunds Sam in full");
    {
      const h = await freshHost();
      const a = await paidCall(h);
      const sa = await sent(a);
      check("she was paid for Sam's call: $39.75 was sent, the share carried the 25-cent payout fee", sa.status === "sent" && sa.cents === 3975 && sa.fee === 25, sa);
      const b = await callWorth(h, 2500);
      const c = await callWorth(h, 7000);
      const charged = (await reload(a)).chargedCents!;
      check("before: her page says a press would send $94.75", (await page(h))?.sendCents === 9475);
      const q = await ask(a, h, charged);
      check("the question: $40.00 will come from her earnings, $55.00 will be left", q.fromEarningsCents === 4000 && q.leftCents === 5500, q);
      check("the whole of what her share loses, although only $39.75 was sent for it", q.fromEarningsCents === shareLossOf(await reload(a), charged));
      const requestId = randomUUID();
      const no = await refund(a, h, charged, q, { requestId });
      const [line] = await refundsOf(a);
      check("the refund is given: done, marked as hers, out of her earnings", no === null && line?.status === "done" && line.fromEarnings && line.afterCollection && line.decidedAs === "host" && line.id === requestId, [no?.message, line?.status]);
      const atStripe = await stripeRefunds(a);
      check("Stripe paid Sam back the whole charge, once", atStripe.length === 1 && atStripe[0].amount === charged && atStripe[0].status === "succeeded", atStripe.map((one) => [one.amount, one.status]));
      const [old] = await transfersFor(a);
      check("the transfer she was paid with is untouched: nothing is taken back from her", old?.amount === 3975 && old.amount_reversed === 0, [old?.amount, old?.amount_reversed]);
      const [aside] = await setAsidesOf(h);
      check("$40.00 is set aside in the books, under the refund's own id", aside?.id === requestId && aside.amountCents === 4000 && aside.status === "set_aside" && aside.place === "connect" && aside.currency === "usd" && (await stillSetAside(h)) === 4000, aside);
      await takeBackPass(new Date(), { disputeIds: [], refundIds: [requestId] });
      const debts = await db.select().from(schema.hostDebts).where(eq(schema.hostDebts.paymentId, a.payment.id));
      check("it is not a take-back: the helper writes no debt and no notice for it", debts.length === 0 && (await anythingWritten(h)) === 0, debts.length);
      const after = await page(h);
      check("after: her page says a press would send $54.75, and that $40.00 goes to the refund", after?.sendCents === 5475 && after.feeCents === 25 && after.refundCents === 4000, after);
      const again = await ask(a, h, 1).then(() => null, said);
      check("nothing more of Sam's payment can be refunded", again === REFUND_REFUSALS.moreThanLeftRefund, again);
      const pressed = await press(h, T);
      const [pb, pc] = [await reload(b), await reload(c)];
      const [tb, tc] = [await transfersFor(b), await transfersFor(c)];
      check("her press sends $54.75: the set-aside is taken first, then the payout fee", pressed === null && pb.transferStatus === "sent" && pc.transferStatus === "sent" && (pb.transferCents ?? 0) + (pc.transferCents ?? 0) === 5475 && [...tb, ...tc].reduce((sum, one) => sum + one.amount, 0) === 5475, [pressed?.message, pb.transferCents, pc.transferCents]);
      check("the two shares carried the $40.00 between them, and 25 cents of payout fee", pb.refundCarriedCents + pc.refundCarriedCents === 4000 && (pb.payoutFeeCents ?? 0) + (pc.payoutFeeCents ?? 0) === 25, [pb.refundCarriedCents, pc.refundCarriedCents]);
      check("each share adds up: sent, fee and what went to the refund are the share", (pb.transferCents ?? 0) + (pb.payoutFeeCents ?? 0) + pb.refundCarriedCents === 2500 && (pc.transferCents ?? 0) + (pc.payoutFeeCents ?? 0) + pc.refundCarriedCents === 7000);
      const takes = await db.select().from(schema.setAsideTakes).where(eq(schema.setAsideTakes.setAsideId, requestId));
      const [book] = await db.select({ total: sql<number>`coalesce(sum(${schema.ledgerEntries.amountCents}), 0)::int` }).from(schema.ledgerEntries).where(and(inArray(schema.ledgerEntries.paymentId, [b.payment.id, c.payment.id]), eq(schema.ledgerEntries.kind, "refund_carried")));
      check("what was taken is written down, share by share, and nothing is set aside any more", takes.reduce((sum, one) => sum + one.cents, 0) === 4000 && book.total === 4000 && (await stillSetAside(h)) === 0, [takes.length, book.total]);
      const second = await press(h, T);
      check("a second press finds nothing", second !== null && isRefusal(second, COLLECT_REFUSALS.nothing), second?.message);
      // The same confirmation once more, while a bank's dispute message waits to be handled: it is done, not refused.
      const eventId = `evt_refundcheck_again_${RUN}`;
      await db.insert(schema.stripeEvents).values({ id: eventId, type: "charge.dispute.created", payload: "{}" });
      const sameAgain = await refund(a, h, charged, q, { requestId });
      await db.delete(schema.stripeEvents).where(eq(schema.stripeEvents.id, eventId));
      check("the same confirmation sent again later is answered as done, and refunds nothing more", sameAgain === null && (await refundsOf(a)).length === 1 && (await stripeRefunds(a)).length === 1, sameAgain?.message);
    }

    console.log("\n2. With $39.99 nothing happens; with exactly $40.00 it does, and the weekly payment takes it");
    {
      const h = await freshHost();
      const a = await paidCall(h);
      const b = await callWorth(h, 3999);
      const charged = (await reload(a)).chargedCents!;
      const short = await ask(a, h, charged).then(() => null, said);
      check('with $39.99: "You need $40.00 in earnings that are ready. You have $39.99."', short === "You need $40.00 in earnings that are ready. You have $39.99.", short);
      const tried = await refund(a, h, charged, { fromEarningsCents: 4000, leftCents: 0 });
      check("a confirmation sent anyway is refused with the same sentence, and nothing is written or asked of Stripe", tried?.message === short && (await refundsOf(a)).length === 0 && (await setAsidesOf(h)).length === 0 && (await stripeRefunds(a)).length === 0, tried?.message);
      const part = await ask(a, h, Math.floor(charged / 2));
      check("she can refund less: half of the charge takes $20.00", part.fromEarningsCents === 2000 && part.leftCents === 1999, part);
      await shareOf(b, 4000);
      const q = await ask(a, h, charged);
      check("with exactly $40.00: $40.00 will come from her earnings, $0.00 will be left", q.fromEarningsCents === 4000 && q.leftCents === 0, q);
      const stale = await refund(a, h, charged, { fromEarningsCents: 4000, leftCents: 1 });
      check("a confirmation that carries other amounts than are so now is refused, and she is asked again", stale !== null && isRefusal(stale, REFUND_REFUSALS.noLongerSo) && (await refundsOf(a)).length === 0, stale?.message);
      check("the refund is given", (await refund(a, h, charged, q)) === null && (await refundsOf(a))[0]?.status === "done" && (await stillSetAside(h)) === 4000);
      check("her page offers nothing to collect", (await page(h)) === null);
      const pressed = await press(h, T);
      check("her press finds nothing: all that is ready goes to the refund", pressed !== null && isRefusal(pressed, COLLECT_REFUSALS.nothing) && untouched(await sent(b)), pressed?.message);
      // Her Tuesday: the weekly payment takes it, and sends nothing.
      const TUESDAY = tuesdayAfter(T);
      await look(TUESDAY, h);
      const pb = await reload(b);
      const [try1] = await triesOf(h);
      check("the weekly payment takes the $40.00 and sends nothing: the share is finished in the books at once, with no transfer and no fee", pb.transferStatus === "sent" && pb.transferCents === 0 && pb.refundCarriedCents === 4000 && (pb.payoutFeeCents ?? 0) === 0 && (await transfersFor(b)).length === 0 && (await stillSetAside(h)) === 0, [pb.transferStatus, pb.transferCents, pb.refundCarriedCents]);
      check("it is that week's payment", try1?.outcome === "collected" && (await collectionsOf(h)).some((one) => one.id === try1.id));
    }

    console.log("\n3. Two part refunds: the cent of rounding is never taken twice");
    {
      const h = await freshHost();
      const a = await paidCall(h);
      const b = await callWorth(h, 7000);
      const charged = (await reload(a)).chargedCents!;
      const first = Math.floor(charged / 3);
      const q1 = await ask(a, h, first);
      check("a third of the charge", (await refund(a, h, first, q1)) === null, q1);
      const q2 = await ask(a, h, charged - first);
      check("then the rest", (await refund(a, h, charged - first, q2)) === null, q2);
      const asides = await setAsidesOf(h);
      check("the two amounts set aside come to her $40.00 share, to the cent", asides.length === 2 && q1.fromEarningsCents + q2.fromEarningsCents === 4000 && asides.reduce((sum, one) => sum + one.amountCents, 0) === 4000 && q2.leftCents === 3000, [q1, q2]);
      check("her press sends $29.75", (await press(h, T)) === null && (await reload(b)).transferCents === 2975 && (await carried(b)) === 4000 && (await stillSetAside(h)) === 0);
    }

    console.log("\n4. Two refunds at once, and the same request twice");
    {
      const h = await freshHost();
      const a1 = await callWorth(h, 4000);
      const a2 = await callWorth(h, 4000);
      check("she was paid for both calls in one collection", (await press(h, T)) === null && (await reload(a1)).transferStatus === "sent" && (await reload(a2)).transferStatus === "sent");
      const b = await callWorth(h, 5000);
      const [c1, c2] = [(await reload(a1)).chargedCents!, (await reload(a2)).chargedCents!];
      const [q1, q2] = [await ask(a1, h, c1), await ask(a2, h, c2)];
      const [r1, r2] = await Promise.all([refund(a1, h, c1, q1), refund(a2, h, c2, q2)]);
      const done = [...(await refundsOf(a1)), ...(await refundsOf(a2))].filter((one) => one.status === "done");
      check("$50.00 ready and two refunds of $40.00 pressed at once: one is given, the other refused", [r1, r2].filter((one) => one === null).length === 1 && done.length === 1 && (await stillSetAside(h)) === 4000, [r1?.message, r2?.message]);
      const loser = r1 === null ? r2 : r1;
      check('the other reads "You need $40.00 in earnings that are ready. You have $10.00."', loser?.message === "You need $40.00 in earnings that are ready. You have $10.00.", loser?.message);
      const [winner, its] = r1 === null ? [a1, c1] : [a2, c2];
      const same = done[0].id;
      await refund(winner, h, its, r1 === null ? q1 : q2, { requestId: same });
      check("the same request once more refunds nothing a second time", (await refundsOf(winner)).length === 1 && (await stripeRefunds(winner)).length === 1 && (await setAsidesOf(h)).length === 1);
      check("her press sends what is left: $9.75", (await press(h, T)) === null && (await reload(b)).transferCents === 975 && (await carried(b)) === 4000);
    }

    console.log("\n5. Her press and the weekly payment at the same moment");
    {
      const h = await freshHost();
      const a = await paidCall(h);
      const b = await callWorth(h, 2500);
      const c = await callWorth(h, 7000);
      const charged = (await reload(a)).chargedCents!;
      check("the refund is given", (await refund(a, h, charged, await ask(a, h, charged))) === null);
      const TUESDAY = tuesdayAfter(T);
      await Promise.all([press(h, TUESDAY), look(TUESDAY, h)]);
      await reconcileOperations(new Date(Date.now() + 2 * MIN));
      const [pb, pc] = [await reload(b), await reload(c)];
      const sentCents = (pb.transferCents ?? 0) + (pc.transferCents ?? 0);
      check("the $40.00 is taken once: $54.75 (her press) or $55.00 (the weekly payment) is sent", pb.transferStatus === "sent" && pc.transferStatus === "sent" && pb.refundCarriedCents + pc.refundCarriedCents === 4000 && (sentCents === 5475 || sentCents === 5500) && (await stillSetAside(h)) === 0, [sentCents, pb.refundCarriedCents, pc.refundCarriedCents]);
      check("each share went once", (await transfersFor(b)).length <= 1 && (await transfersFor(c)).length <= 1);
    }

    console.log("\n6. Stripe says no; and a server that stops before Stripe is asked");
    {
      const h = await freshHost();
      const a = await paidCall(h);
      await callWorth(h, 7000);
      const charged = (await reload(a)).chargedCents!;
      // Stripe has already given the whole charge back (by hand, outside the app): it refuses a second refund.
      await stripe().refunds.create({ payment_intent: (await reload(a)).stripePaymentIntentId! });
      const q = await ask(a, h, charged);
      await refund(a, h, charged, q);
      const [line] = await refundsOf(a);
      const [aside] = await setAsidesOf(h);
      check("Stripe refuses the refund: it is written down as failed, and what was set aside is let go in the same step", line?.status === "failed" && aside?.status === "let_go" && (await stillSetAside(h)) === 0 && (await reload(a)).refundedCents === 0, [line?.status, line?.failure, aside?.status]);
      check("her page says a press would send $69.75 again", (await page(h))?.sendCents === 6975);

      // The server stops after the refund was written down and set aside, before Stripe was asked.
      const a2 = await callWorth(h, 4000);
      check("she is paid for another call (and the $70.00)", (await press(h, T)) === null && (await reload(a2)).transferStatus === "sent");
      const c = await callWorth(h, 6000);
      const charged2 = (await reload(a2)).chargedCents!;
      const requestId = randomUUID();
      await refund(a2, h, charged2, await ask(a2, h, charged2), { requestId, onlyWriteDown: true });
      const [open] = await refundsOf(a2);
      check("written down and set aside, with no answer from Stripe", open?.status === "in_progress" && (await stillSetAside(h)) === 4000);
      const pressed = await press(h, T);
      check("while the answer is not known her press collects nothing", pressed !== null && isRefusal(pressed, COLLECT_REFUSALS.earlierUnfinished) && untouched(await sent(c)), pressed?.message);
      const TUESDAY = tuesdayAfter(T);
      await look(TUESDAY, h);
      check("and the weekly payment starts nothing", (await triesOf(h)).length === 0 && untouched(await sent(c)));
      const second = await ask(a2, h, 100).then(() => null, said);
      check("nor can a second refund of that payment be begun", second === REFUND_REFUSALS.onItsWay, second);
      // The money helper comes by: the refund was written down a moment ago, so it still sends it, under the same key.
      await reconcileOperations(new Date(Date.now() + 30 * MIN));
      const [ended] = await refundsOf(a2);
      const [, kept] = await setAsidesOf(h);
      check("the helper finishes the refund: done once at Stripe, and the $40.00 stays set aside", ended?.status === "done" && kept?.status === "set_aside" && (await stillSetAside(h)) === 4000 && (await stripeRefunds(a2)).length === 1, [ended?.status, ended?.failure, kept?.status]);
      check("her press sends $19.75: the $60.00 less the $40.00 and the fee", (await press(h, T)) === null && (await reload(c)).transferCents === 1975 && (await carried(c)) === 4000);
    }

    console.log("\n7. Who cannot: another country, after 30 days, another host, the old request");
    {
      const h = await freshHost();
      const a = await paidCall(h);
      const unpaid = await callWorth(h, 7000);
      const charged = (await reload(a)).chargedCents!;
      const COLLECTED = REFUND_REFUSALS.collectedCard;
      // A confirmation of such a refund for a call she was NOT paid for yet: it is not an ordinary refund by another door.
      const notPaid = await refund(unpaid, h, 100, { fromEarningsCents: 0, leftCents: 7000 });
      check("a call she was not paid for yet cannot be refunded by this door", notPaid !== null && (await refundsOf(unpaid)).length === 0 && (await stripeRefunds(unpaid)).length === 0, notPaid?.message);
      // An Australian host's payment is in his own Stripe account (pretended in the books).
      await db.update(schema.payments).set({ sellerCountry: "AU" }).where(eq(schema.payments.id, a.payment.id));
      const tom = await ask(a, h, charged).then(() => null, said);
      const tomPress = await refund(a, h, charged, { fromEarningsCents: 4000, leftCents: 3000 });
      await db.update(schema.payments).set({ sellerCountry: null }).where(eq(schema.payments.id, a.payment.id));
      check("a payment made in the host's own name: refused, also when the request comes without the screen, and nothing is written", tom === COLLECTED && tomPress?.message === COLLECTED && (await refundsOf(a)).length === 0 && (await setAsidesOf(h)).length === 0, [tom, tomPress?.message]);
      // The call ended 30 days and a minute ago; then 30 days less a minute.
      const endedOn = (endsAt: Date) => db.update(schema.calls).set({ startsAt: plus(endsAt, -MINUTES * MIN), endsAt, closedAt: plus(endsAt, 3 * HOUR) }).where(eq(schema.calls.id, a.call.id));
      await endedOn(plus(T, -30 * DAY - MIN));
      const late = await ask(a, h, charged).then(() => null, said);
      await endedOn(plus(T, -30 * DAY + MIN));
      const inTime = await ask(a, h, charged).then((q) => q.fromEarningsCents, said);
      check("30 days and a minute after the call ended: refused. A minute before the 30 days are over: allowed (its room was cleared away three hours later, which counts for nothing)", late === COLLECTED && inTime === 4000, [late, inTime]);
      // One of the two ended the call for both, five minutes before its booked end: the 30 days count from then.
      await db.update(schema.calls).set({ safetyEndedAt: plus(T, -30 * DAY - 4 * MIN) }).where(eq(schema.calls.id, a.call.id));
      const endedEarly = await ask(a, h, charged).then(() => null, said);
      await db.update(schema.calls).set({ safetyEndedAt: null }).where(eq(schema.calls.id, a.call.id));
      check("a call that was ended early: the 30 days count from that moment", endedEarly === COLLECTED, endedEarly);
      const other = await freshHost();
      await giveAccount(h);
      const stranger = await ask(a, other, charged).then(() => null, said);
      check("another host cannot", stranger !== null, stranger);
      const oldWay = await refundPayment({ paymentId: a.payment.id, amountCents: charged, decidedBy: h, decidedAs: "host", reason: null, requestId: randomUUID() }).then(() => null, said);
      check("the request an old app sends, without the two amounts, is refused as before", oldWay === COLLECTED && (await refundsOf(a)).length === 0, oldWay);
      await db.update(schema.payments).set({ disputeOpen: true }).where(eq(schema.payments.id, a.payment.id));
      const disputed = await ask(a, h, charged).then(() => null, said);
      await db.update(schema.payments).set({ disputeOpen: false }).where(eq(schema.payments.id, a.payment.id));
      check("nor a payment the guest's bank has disputed", disputed !== null, disputed);
      // A bank's dispute message that waits to be handled may be about the very earnings that would pay for it.
      const eventId = `evt_refundcheck_${RUN}`;
      await db.insert(schema.stripeEvents).values({ id: eventId, type: "charge.dispute.created", payload: "{}" });
      const waiting = await ask(a, h, charged).then(() => null, said);
      await db.delete(schema.stripeEvents).where(eq(schema.stripeEvents.id, eventId));
      check("while a bank's dispute message waits to be handled, nothing counts as ready", waiting === "Stripe has told us about a disputed charge and we are still checking which one. Please try again in a few minutes.", waiting);
      // A collection of hers whose transfer has no answer yet.
      const { started } = await acceptCollection({ collectionId: randomUUID(), hostId: h, startedBy: h, now: T });
      const during = await ask(a, h, charged).then(() => null, said);
      for (const one of started) await failOperation(one.operationId, one.paymentId, "Refused, for the check.");
      check("nor while a collection of hers has a transfer without its answer", started.length === 1 && during === "Your last collection is still being finished. Please try again later.", during);
      check("afterwards she can again", (await ask(a, h, charged)).fromEarningsCents === 4000);
    }

    console.log("\n8. A transfer Stripe refuses takes nothing");
    {
      const h = await freshHost();
      const a = await paidCall(h);
      const b = await callWorth(h, 7000);
      const charged = (await reload(a)).chargedCents!;
      check("the refund is given", (await refund(a, h, charged, await ask(a, h, charged))) === null);
      // A collection is accepted, and its transfer is then refused (played in the books: Stripe is not asked).
      const { started } = await acceptCollection({ collectionId: randomUUID(), hostId: h, startedBy: h, now: T });
      check("accepted: the share would carry the $40.00, which counts as on its way", started.length === 1 && started[0].params.amountCents === 2975 && started[0].params.refundCarriedCents === 4000 && (await stillSetAside(h)) === 0, started.map((one) => one.params));
      for (const one of started) await failOperation(one.operationId, one.paymentId, "Refused, for the check.");
      check("refused: the share is ready again and the $40.00 is still set aside", untouched(await sent(b)) && (await carried(b)) === 0 && (await stillSetAside(h)) === 4000);
      check("her next press sends $29.75 and takes the $40.00", (await press(h, T)) === null && (await reload(b)).transferCents === 2975 && (await carried(b)) === 4000 && (await stillSetAside(h)) === 0);
    }

    console.log("\n9. A page drawn before the refund; a weekly payment Stripe refuses in part; a small rest waits");
    {
      const h = await freshHost();
      const a = await paidCall(h);
      const b = await callWorth(h, 7000);
      const charged = (await reload(a)).chargedCents!;
      check("before the refund her page says a press would send $69.75", (await page(h))?.sendCents === 6975);
      check("the refund is given", (await refund(a, h, charged, await ask(a, h, charged))) === null);
      const stale = await press(h, T, "usd:6975:25");
      check("a press from the page drawn before the refund is refused, and nothing is sent: she reads the smaller amount first", stale !== null && isRefusal(stale, COLLECT_REFUSALS.changed) && untouched(await sent(b)) && (await stillSetAside(h)) === 4000, stale?.message);
      check("a press with the amounts of the new page is taken: $29.75", (await press(h, T, "usd:2975:25")) === null && (await reload(b)).transferCents === 2975 && (await carried(b)) === 4000);
    }
    {
      // The set-aside is carried by the share with the smaller id first: that one is made the $25.00 share.
      const h = await freshHost();
      const a = await paidCall(h);
      const [small, large] = [await callWorth(h, 2500), await callWorth(h, 2500)].sort((x, y) => (x.payment.id < y.payment.id ? -1 : 1));
      await shareOf(large, 7000);
      const charged = (await reload(a)).chargedCents!;
      check("the refund is given", (await refund(a, h, charged, await ask(a, h, charged))) === null);
      const real = (await reload(large)).stripeChargeId!;
      await db.update(schema.payments).set({ stripeChargeId: "ch_not_a_real_charge" }).where(eq(schema.payments.id, large.payment.id));
      const TUESDAY = tuesdayAfter(T);
      await look(TUESDAY, h);
      const [ps, pl] = [await reload(small), await reload(large)];
      const [try1] = await triesOf(h);
      check("Tuesday: the $25.00 share goes whole to the refund, and Stripe refuses the $55.00 transfer of the other", try1?.outcome === "collected" && ps.transferStatus === "sent" && ps.transferCents === 0 && ps.refundCarriedCents === 2500 && pl.transferStatus !== "sent" && (await transfersFor(large)).length === 0 && (await stillSetAside(h)) === 1500, [try1?.outcome, ps.transferStatus, ps.refundCarriedCents, pl.transferStatus, await stillSetAside(h)]);
      await db.update(schema.payments).set({ stripeChargeId: real }).where(eq(schema.payments.id, large.payment.id));
      await look(plus(TUESDAY, DAY + MIN), h);
      const tries = await triesOf(h);
      const after = await reload(large);
      check("that was not her week's payment: Wednesday's try sends the $55.00 and takes the other $15.00", tries[0]?.weekEnded === "refused" && tries.length === 2 && tries[1].outcome === "collected" && tries[1].weekOf === tries[0].weekOf && after.transferStatus === "sent" && after.transferCents === 5500 && after.refundCarriedCents === 1500 && (await stillSetAside(h)) === 0, [tries.map((one) => [one.outcome, one.weekEnded]), after.transferCents, after.refundCarriedCents]);
    }
    {
      // A $40.00 share that has been ready for 29 days goes whole to the refund. The 50 cents beside it became ready
      // yesterday: a small amount that waits, and the old share does not lend it its age.
      const h = await freshHost();
      const a = await paidCall(h);
      const [old, fresh] = [await callWorth(h, 4000), await callWorth(h, 4000)].sort((x, y) => (x.payment.id < y.payment.id ? -1 : 1));
      await shareOf(fresh, 50);
      await readyOn(plus(T, -29 * DAY), old);
      const charged = (await reload(a)).chargedCents!;
      check("the refund is given", (await refund(a, h, charged, await ask(a, h, charged))) === null);
      await look(tuesdayAfter(T), h);
      check("Tuesday: the 50 cents are not sent on the strength of the old share's 29 days", untouched(await sent(fresh)) && (await transfersFor(fresh)).length === 0, await sent(fresh));
    }

    console.log("\n10. Money set aside cannot be spent twice: a refund of a call she was not paid for yet");
    {
      const { giveMoneyBack } = await import("../src/lib/refunds/give-back");
      /** Her own refund of a call she was NOT paid for yet, as its page makes it. Gives back what was said. */
      const ordinary = (c: Made, hostId: string, cents: number) => giveMoneyBack({ callId: c.call.id, paymentId: c.payment.id, userId: hostId, adminLogin: false, amount: (cents / 100).toFixed(2), reason: "", requestId: randomUUID(), now: T });
      const h = await freshHost();
      const a = await paidCall(h);
      const amy = await callWorth(h, 4000);
      const charged = (await reload(a)).chargedCents!;
      check("Hana refunds Sam out of Amy's call: $40.00 is set aside, and Amy's $40.00 is all that is ready", (await refund(a, h, charged, await ask(a, h, charged))) === null && (await stillSetAside(h)) === 4000);
      const amyCharged = (await reload(amy)).chargedCents!;
      const second = await ordinary(amy, h, amyCharged);
      check('then she refunds Amy too: refused, "You need $40.00 in earnings that are ready. You have $0.00."', second.is === "refused" && second.words === "You need $40.00 in earnings that are ready. You have $0.00." && (await refundsOf(amy)).length === 0 && (await stripeRefunds(amy)).length === 0, second);
      const little = await ordinary(amy, h, 100);
      check("nor a part of it, however small", little.is === "refused" && (await refundsOf(amy)).length === 0, little);
      // A first refund of $1.00 that is still on its way (written by hand) does not let a second one through unseen.
      const onItsWay = randomUUID();
      await db.insert(schema.refunds).values({ id: onItsWay, paymentId: amy.payment.id, amountCents: 100, decidedBy: h, decidedAs: "host", status: "in_progress" });
      const behind = await ordinary(amy, h, 500);
      await db.delete(schema.refunds).where(eq(schema.refunds.id, onItsWay));
      check('nor while an earlier refund of Amy\'s call is still on its way: "A refund for this call is on its way. Look again in a minute."', behind.is === "refused" && behind.words === REFUND_REFUSALS.onItsWay && (await refundsOf(amy)).length === 0, behind);
      // Another $70.00 becomes ready: now Amy's refund leaves enough behind the $40.00.
      const c = await callWorth(h, 7000);
      const third = await ordinary(amy, h, amyCharged);
      check("with $70.00 more ready she can: Amy is refunded, and the $40.00 is still set aside", third.is === "said" && (await refundsOf(amy))[0]?.status === "done" && !(await refundsOf(amy))[0]?.fromEarnings && (await stillSetAside(h)) === 4000, third);
      check("her next press sends $29.75: the $70.00, less the $40.00 and the payout fee", (await press(h, T)) === null && (await reload(c)).transferCents === 2975 && (await stillSetAside(h)) === 0);
    }
    {
      // A call that is not counted as ready takes nothing away: she can always give that money back.
      const { giveMoneyBack } = await import("../src/lib/refunds/give-back");
      const h = await freshHost();
      const a = await paidCall(h);
      const b = await callWorth(h, 4000);
      const later = await callWorth(h, 4000);
      await readyOn(plus(T, 2 * DAY), later);
      const charged = (await reload(a)).chargedCents!;
      check("the refund is given", (await refund(a, h, charged, await ask(a, h, charged))) === null && (await stillSetAside(h)) === 4000);
      const done = await giveMoneyBack({ callId: later.call.id, paymentId: later.payment.id, userId: h, adminLogin: false, amount: ((await reload(later)).chargedCents! / 100).toFixed(2), reason: "", requestId: randomUUID(), now: T });
      check("a call whose share is not ready yet can be refunded: it backs nothing", done.is === "said" && (await refundsOf(later))[0]?.status === "done" && (await stillSetAside(h)) === 4000 && untouched(await sent(b)), done);
    }

    console.log("\n11. The refund fails days later: it stands, her earnings stay used, and Sam is owed by hand");
    {
      const { refundFailedAtStripe } = await import("../src/lib/disputes/takeback");
      const { FAILED_BY_DISPUTE } = await import("../src/lib/payments/refund-tries");
      const { cameBackCents } = await import("../src/lib/payments/set-aside");
      const owedFor = (refundId: string) => db.select().from(schema.owedByHand).where(eq(schema.owedByHand.refundId, refundId));
      const founderMails = (refundId: string) => db.select({ to: schema.emailOutbox.to, key: schema.emailOutbox.dedupeKey }).from(schema.emailOutbox).where(sql`${schema.emailOutbox.dedupeKey} like ${`refund-failed-late:${refundId}:founder:%`}`);
      const admins = await db.select({ id: schema.user.id, email: schema.user.email }).from(schema.admins).innerJoin(schema.user, eq(schema.user.id, schema.admins.userId));
      const h = await freshHost();
      const a = await paidCall(h);
      const b = await callWorth(h, 9500);
      const charged = (await reload(a)).chargedCents!;
      const requestId = randomUUID();
      check("the refund is given", (await refund(a, h, charged, await ask(a, h, charged), { requestId })) === null && (await refundsOf(a))[0]?.status === "done");
      const atStripe = (await refundsOf(a))[0].stripeRefundId!;
      // Stripe's message, played: the refund that had gone through has failed (the card no longer exists).
      await refundFailedAtStripe(requestId, "expired_or_canceled_card", new Date(), atStripe);
      const afterFirst = await founderMails(requestId);
      await refundFailedAtStripe(requestId, "expired_or_canceled_card", new Date(), atStripe);
      const [line] = await refundsOf(a);
      const pa = await reload(a);
      check("the refund stands in the books: still done, marked as failed late, the payment still counts as refunded", line.status === "done" && line.failedLateAt !== null && line.failure === "expired_or_canceled_card" && pa.refundedCents === charged && pa.transferStatus === "sent", [line.status, line.failedLateAt, pa.refundedCents]);
      const owed = await owedFor(requestId);
      check("Sam is on the list \"Owed by hand\" for his $" + (charged / 100).toFixed(2) + ", once, although the message came twice", owed.length === 1 && owed[0].reason === "refund_failed" && owed[0].amountCents === charged && owed[0].personId === a.call.customerId && owed[0].closedAt === null, owed.map((one) => [one.reason, one.amountCents]));
      const mails = await founderMails(requestId);
      check("each founder is told once, and the second message adds no email", admins.length > 0 && afterFirst.length === admins.length && mails.length === admins.length && admins.every((one) => mails.filter((mail) => mail.to === one.email && mail.key === `refund-failed-late:${requestId}:founder:${one.id}`).length === 1), mails);
      check("her $40.00 stays used: still set aside, and no take-back is written", (await stillSetAside(h)) === 4000 && (await db.select().from(schema.hostDebts).where(eq(schema.hostDebts.paymentId, a.payment.id))).length === 0);
      check("what stands in the app and not at Stripe is known: the whole refund", (await cameBackCents(db, a.payment.id)) === charged);
      const again = await ask(a, h, 100).then(() => null, said);
      check("no second refund of that money can be started", again === REFUND_REFUSALS.moreThanLeftRefund, again);
      check("her next press sends $54.75, as if nothing had happened", (await press(h, T)) === null && (await reload(b)).transferCents === 5475 && (await carried(b)) === 4000 && (await stillSetAside(h)) === 0);

      // Failed because the guest disputed the payment at the bank: the dispute decides, nobody is paid by hand.
      const h2 = await freshHost();
      const a2 = await paidCall(h2);
      await callWorth(h2, 9500);
      const charged2 = (await reload(a2)).chargedCents!;
      const id2 = randomUUID();
      check("a second host's refund is given", (await refund(a2, h2, charged2, await ask(a2, h2, charged2), { requestId: id2 })) === null);
      await refundFailedAtStripe(id2, FAILED_BY_DISPUTE, new Date(), (await refundsOf(a2))[0].stripeRefundId!);
      check("failed because of a bank dispute: marked, nothing owed by hand while the bank decides, her earnings stay used", (await refundsOf(a2))[0].failedLateAt !== null && (await owedFor(id2)).length === 0 && (await stillSetAside(h2)) === 4000);
    }

    console.log("\n12. Creator Blvd refunds a call whose earnings went to her refund: she owes it back, and her next payments pay what its own transfer cannot");
    {
      const { refundFailedAtStripe, backToTold, holdDebt } = await import("../src/lib/disputes/takeback");
      const { DOCUMENTS } = await import("../src/legal/versions");
      // A published Host Agreement, made up for this run and known to this process only (as scripts/owed-check.ts):
      // a refund's take-back is only told, and ever taken, under a published version accepted before the charge.
      const today = new Date().toISOString().slice(0, 10);
      const published = { version: `check-${RUN}`, effectiveFrom: today, addedOn: today, draft: false, summary: "" };
      DOCUMENTS["host-agreement"].versions.push(published);
      const accept = (hostId: string) => db.insert(schema.agreementAcceptances).values({ userId: hostId, document: "host-agreement", version: published.version, occasion: "host_application", acceptedAt: new Date(Date.now() - DAY) });
      const [admin] = await db.select({ id: schema.admins.userId }).from(schema.admins).limit(1);
      if (!admin) throw new Error("This check needs an admin (`npm run seed`).");
      const debtOf = async (refundId: string) => (await db.select().from(schema.hostDebts).where(eq(schema.hostDebts.refundId, refundId)))[0];
      const passOn = (at: Date, refundId: string) => takeBackPass(at, { disputeIds: [], refundIds: [refundId] });
      /** In the place of the sending service: the take-back's notice is marked as sent and as reported delivered. */
      const noticeArrives = async (refundId: string) => {
        const debt = await debtOf(refundId);
        if (debt?.noticeEmailId) await db.update(schema.emailOutbox).set({ status: "sent", sentAt: debt.toldAt, deliveredAt: debt.toldAt }).where(eq(schema.emailOutbox.id, debt.noticeEmailId));
        await passOn(new Date(0), refundId);
      };
      const ledgerOf = async (c: Made, kind: string) => (await db.select().from(schema.ledgerEntries).where(and(eq(schema.ledgerEntries.paymentId, c.payment.id), eq(schema.ledgerEntries.kind, kind)))).reduce((sum, line) => sum + line.amountCents, 0);
      const takings = (c: Made) => db.select().from(schema.moneyOperations).where(and(eq(schema.moneyOperations.paymentId, c.payment.id), eq(schema.moneyOperations.kind, "take_back")));
      /** Creator Blvd refunds all of this call, after her share of it counts as sent. Gives back the refund's number. */
      const byConnect = async (c: Made) => {
        const requestId = randomUUID();
        await refundPayment({ paymentId: c.payment.id, amountCents: (await reload(c)).chargedCents!, decidedBy: admin.id, decidedAs: "admin", reason: "A check of plan 210.", requestId, afterCollection: true });
        return requestId;
      };
      const LATER = new Date(Date.now() + 16 * DAY);

      // ---- Amy's $70.00 share carried $40.00 of Sam's refund: $29.75 was transferred, 25 cents was the payout fee.
      const h = await freshHost();
      await accept(h);
      const sam = await paidCall(h);
      const amy = await callWorth(h, 7000);
      const charged = (await reload(sam)).chargedCents!;
      check("Hana refunds Sam out of Amy's call, and her press sends $29.75 of Amy's $70.00", (await refund(sam, h, charged, await ask(sam, h, charged))) === null && (await press(h, T)) === null && (await reload(amy)).transferCents === 2975 && (await carried(amy)) === 4000);
      const rid = await byConnect(amy);
      check("Creator Blvd refunds Amy: done at Stripe, after collection", (await refundsOf(amy))[0]?.status === "done" && (await refundsOf(amy))[0]?.afterCollection === true);
      await passOn(new Date(), rid);
      let debt = await debtOf(rid);
      check("she owes $69.75 back: the $29.75 that was transferred and the $40.00 that went to Sam's refund (not the payout fee)", debt?.status === "told" && debt.amountCents === 6975 && debt.toEarnCents === 0, [debt?.status, debt?.amountCents]);
      await noticeArrives(rid);
      // A new call becomes ready while her notice runs.
      const bea = await callWorth(h, 9500);
      await passOn(new Date(), rid);
      check("during the 14 days nothing is taken and nothing is kept back", (await debtOf(rid))?.status === "told" && (await stillSetAside(h)) === 0 && (await takings(amy)).length === 0);
      // Stripe refuses a taking that had been split (played on the row itself): the part is owed whole again.
      await db.update(schema.hostDebts).set({ status: "taking", amountCents: 2975, toEarnCents: 4000 }).where(eq(schema.hostDebts.id, debt!.id));
      await db.transaction((tx) => backToTold(tx, debt!.id, "A check of plan 210."));
      debt = await debtOf(rid);
      check("when Stripe refuses the taking, the take-back is back at its notice for the whole $69.75, and nothing is kept back", debt?.status === "told" && debt.amountCents === 6975 && debt.toEarnCents === 0 && (await stillSetAside(h)) === 0, [debt?.status, debt?.amountCents, debt?.toEarnCents]);
      await passOn(LATER, rid);
      debt = await debtOf(rid);
      const [taking] = await takings(amy);
      check("on its day $29.75 is taken out of Amy's own transfer at Stripe", debt?.status === "taken" && debt.amountCents === 2975 && taking?.status === "succeeded" && (await ledgerOf(amy, "host_takeback")) === 2975, [debt?.status, debt?.amountCents, taking?.status]);
      check("and the other $40.00 is kept back from her next payments, under the take-back's own number", debt?.toEarnCents === 4000 && debt.earnedCents === 0 && (await stillSetAside(h)) === 4000, [debt?.toEarnCents, await stillSetAside(h)]);
      check("her next press sends $54.75 of Bea's $95.00: the $40.00 is taken first", (await press(h, T)) === null && (await reload(bea)).transferCents === 5475 && (await carried(bea)) === 4000 && (await stillSetAside(h)) === 0);
      await passOn(LATER, rid);
      debt = await debtOf(rid);
      check("that payment is written down as paid back, once: $69.75 in all", debt?.earnedCents === 4000 && (await ledgerOf(amy, "host_takeback")) === 6975, [debt?.earnedCents, await ledgerOf(amy, "host_takeback")]);
      await passOn(LATER, rid);
      check("a second look adds nothing", (await debtOf(rid))?.earnedCents === 4000 && (await ledgerOf(amy, "host_takeback")) === 6975 && (await takings(amy)).length === 1);
      // Her objection had come by email a day before all that, and is entered only now.
      const held = await holdDebt({ debtId: debt!.id, adminId: admin.id, note: "A check of plan 210.", arrivedAt: new Date(Date.now() - DAY) });
      const lines = await db.select().from(schema.owedByHand).where(and(eq(schema.owedByHand.debtId, debt!.id), eq(schema.owedByHand.reason, "objection_in_time")));
      check("an objection that had arrived in time: both parts are on \"Owed by hand\" for her, the $29.75 taken at Stripe and the $40.00 her payment paid", held === "in_time" && lines.length === 2 && lines.reduce((sum, line) => sum + line.amountCents, 0) === 6975, [held, lines.map((line) => line.amountCents)]);

      // ---- Amy's $40.00 share went WHOLE to Sam's refund: nothing was transferred for it.
      const h2 = await freshHost();
      await accept(h2);
      const sam2 = await paidCall(h2);
      const amy2 = await callWorth(h2, 4000);
      const charged2 = (await reload(sam2)).chargedCents!;
      check("a second host: Hana refunds Sam, and her weekly payment takes Amy's whole $40.00 for it", (await refund(sam2, h2, charged2, await ask(sam2, h2, charged2))) === null);
      await look(tuesdayAfter(T), h2);
      check("nothing was transferred for Amy's call", (await reload(amy2)).transferStatus === "sent" && (await reload(amy2)).transferCents === 0 && (await carried(amy2)) === 4000 && (await reload(amy2)).stripeTransferId === null);
      const rid2 = await byConnect(amy2);
      await passOn(new Date(), rid2);
      let debt2 = await debtOf(rid2);
      check("she owes the $40.00 back all the same, with a notice: the part a share carried counts as sent to her", debt2?.status === "told" && debt2.amountCents === 4000 && debt2.stripeTransferId === null, [debt2?.status, debt2?.amountCents]);
      await noticeArrives(rid2);
      await passOn(LATER, rid2);
      debt2 = await debtOf(rid2);
      check("on its day nothing is asked of Stripe: all $40.00 is kept back from her next payments", debt2?.status === "taken" && debt2.amountCents === 0 && debt2.toEarnCents === 4000 && (await takings(amy2)).length === 0 && (await stillSetAside(h2)) === 4000, [debt2?.status, debt2?.amountCents, debt2?.toEarnCents]);
      // She earns $25.00: her next weekly payment takes all of it and sends nothing.
      const small = await callWorth(h2, 2500);
      await look(tuesdayAfter(plus(tuesdayAfter(T), DAY)), h2);
      await passOn(LATER, rid2);
      debt2 = await debtOf(rid2);
      check("with $25.00 ready her weekly payment takes $25.00 and sends nothing: $15.00 is still to come", (await reload(small)).transferStatus === "sent" && (await reload(small)).transferCents === 0 && (await carried(small)) === 2500 && debt2?.earnedCents === 2500 && (await stillSetAside(h2)) === 1500, [(await reload(small)).transferStatus, debt2?.earnedCents, await stillSetAside(h2)]);
      // Creator Blvd's refund to Amy fails days later: she owed nothing after all.
      const line2 = (await refundsOf(amy2)).find((one) => one.id === rid2)!;
      await refundFailedAtStripe(rid2, "expired_or_canceled_card", new Date(), line2.stripeRefundId!);
      debt2 = await debtOf(rid2);
      const back = await db.select().from(schema.owedByHand).where(and(eq(schema.owedByHand.debtId, debt2!.id), eq(schema.owedByHand.reason, "fell_away")));
      check("the refund to Amy fails days later: nothing more is kept back, and the $25.00 she paid goes on the list \"Owed by hand\" for her", (await stillSetAside(h2)) === 0 && debt2?.toEarnCents === 2500 && debt2.leftoverToldAt !== null && back.length === 1 && back[0].amountCents === 2500 && back[0].personId === h2, [await stillSetAside(h2), debt2?.toEarnCents, back.map((one) => one.amountCents)]);
    }

    // Every share of every host here: what was sent, the payout fee and what went to a refund are the share.
    const everything = await db.select().from(schema.payments).innerJoin(schema.calls, eq(schema.calls.id, schema.payments.callId)).where(inArray(schema.calls.hostId, hostIds));
    let wrong = 0;
    for (const { payments: payment } of everything) {
      if (payment.transferStatus !== "sent") continue;
      // (A share is what it was when it was sent: a refund given afterwards lowers the share, not what was sent.)
      if ((payment.transferCents ?? 0) + (payment.payoutFeeCents ?? 0) + payment.refundCarriedCents !== payment.originalHostShareCents) wrong++;
    }
    check(`at the end: for each of the ${everything.length} shares, what was sent, the fee and what went to a refund add up to the share`, wrong === 0 && everything.length > 0, wrong);
  } finally {
    // Give the test payout account back to host@test.local, whatever happened above.
    await db.transaction(async (tx) => {
      await tx.update(schema.hostSettings).set({ stripeAccountId: null, payoutsReady: false }).where(eq(schema.hostSettings.userId, holder));
      await tx.update(schema.hostSettings).set({ stripeAccountId: account }).where(eq(schema.hostSettings.userId, host.id));
    });
    await refreshPayoutsReady(host.id).catch(() => undefined);
  }

  console.log(failures === 0 ? "\nAll checks passed." : `\n${failures} check(s) FAILED.`);
  process.exit(failures === 0 ? 0 : 1);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
