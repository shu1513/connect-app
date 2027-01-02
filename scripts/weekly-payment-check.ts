/**
 * Testing tool for the weekly payment (plans/209-paid-automatically-every-week.md, part B): plays hosts through
 * pretended Tuesdays against Stripe's test area and a local database, and checks every result. No real money moves.
 *
 * The weekly payment is built and not switched on: the app has no start day (src/lib/payments/weekly-moment.ts).
 * This script hands the helper's look a start day of its own, and a pretended "now", so nothing has to wait.
 *
 * Every host here is paid Connect's way (the United States), with the one test payout account, which each new
 * host takes over in turn. A host who is paid from her own Stripe account (Sydney), and a host who moved, are
 * played in scripts/host-way-call-check.ts, which has such accounts.
 *
 * Usage: npx tsx scripts/weekly-payment-check.ts --payouts   (needs host@test.local with a payout account that is ready)
 *
 * Never run two check scripts at the same time: their jobs act on every row in the local database.
 */
import { config } from "dotenv";
config({ path: ".env.local", quiet: true });

import { randomUUID } from "node:crypto";
import { and, eq, inArray, isNull, or, sql } from "drizzle-orm";
import { requireLocalDatabase } from "./local-only";
import { phoneProbe } from "./phone-probe";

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
  const { currentSplit } = await import("../src/lib/payments/actions");
  const { settleFinishedCalls, reconcileOperations } = await import("../src/lib/payments/jobs");
  const { acceptCollection, collectEarnings, lastCollectionOf } = await import("../src/lib/payments/collect");
  const { COLLECT_REFUSALS, EARNINGS_REFUSALS } = await import("../src/lib/payments/collect-refusals");
  const { isRefusal } = await import("../src/lib/home/refusal");
  const { refreshPayoutsReady, getHostSettings } = await import("../src/lib/payments/hosts");
  const { claimWeeklyTry, collectWeekly, collectUncollected, followUpUncollected, mayCollect, runTry, WEEK_EMPTY } = await import("../src/lib/payments/uncollected");
  const { latestWeeklyMoment, WEEKLY_START_DAY } = await import("../src/lib/payments/weekly-moment");

  const [host] = await db.select().from(schema.user).where(eq(schema.user.email, "host@test.local"));
  const [customer] = await db.select().from(schema.user).where(eq(schema.user.email, "customer@test.local"));
  if (!host || !customer) throw new Error("Run `npm run seed` first.");

  const MIN = 60_000;
  const HOUR = 60 * MIN;
  const DAY = 24 * HOUR;
  const RUN = randomUUID().slice(0, 8);
  const PRICE = 2000; // $20 per 15 minutes
  const MINUTES = 10; // booked total: $13.33, the host's share $12.38
  const SHARE = 1238;
  /** The start day this script hands the helper: long ago, so every pretended Tuesday has a weekly payment. */
  const START = "2020-01-07";
  const LA = "America/Los_Angeles";

  // If an earlier run stopped half way, one of its made-up hosts still has the test payout account. Give it back first.
  const mine = await getHostSettings(host.id);
  if (!mine.stripeAccountId) {
    const [left] = await db.select().from(schema.hostSettings).where(sql`(${schema.hostSettings.userId} like 'wk-%' or ${schema.hostSettings.userId} like 'cc-%') and ${schema.hostSettings.stripeAccountId} is not null`);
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
    const id = `wk-${RUN}-${++made}`;
    const stamp = new Date();
    await db.insert(schema.user).values({ id, name: `Weekly check ${made}`, email: `weeklycheck-${RUN}-${made}@example.test`, emailVerified: true, adultConfirmedAt: stamp, termsAcceptedAt: stamp, termsVersion: "check", timeZone });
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
      const [one] = await tx.insert(schema.calls).values({ hostId, customerId: customer.id, startsAt, endsAt, roomName: `weeklycheck-${randomUUID()}`, pricePer15Cents: PRICE }).returning();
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
      const row = (type: string, at: Date) => ({ provider: "livekit", providerEventId: `EV_${randomUUID()}`, callId: call.id, type, roomSessionId: "RM_weeklycheck", participantIdentity: who, participantSessionId: `PA_${randomUUID().slice(0, 8)}`, providerTime: at, payload: "{}" });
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
  const whole = (s: Awaited<ReturnType<typeof sent>>, cents = SHARE) => s.status === "sent" && s.cents === cents && s.fee === 0 && s.transfers.length === 1 && s.transfers[0].amount === cents && s.transfers[0].destination === account;
  const untouched = (s: Awaited<ReturnType<typeof sent>>) => s.status !== "sent" && s.transfers.length === 0;
  const collectionsOf = (hostId: string) => db.select().from(schema.collections).where(eq(schema.collections.hostId, hostId)).orderBy(schema.collections.acceptedAt);
  const triesOf = (hostId: string) => db.select().from(schema.uncollectedTries).where(eq(schema.uncollectedTries.hostId, hostId)).orderBy(schema.uncollectedTries.claimedAt);
  const toldOf = (hostId: string, about: string) => db.select().from(schema.messages).where(and(eq(schema.messages.userId, hostId), sql`${schema.messages.key} like ${`${about}:%`}`));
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
  const weekOf = (at: Date, zone: string | null = LA) => latestWeeklyMoment(zone, at, START)!.weekOf;
  /** Every pretended Tuesday is after the real days the test calls need to become ready. */
  // This script counts a week as 7 times 24 hours. That is her Tuesday 4:00 AM again only while no clock changes,
  // so its first Tuesday is one with no change of the clocks, in the zones it uses, in the ten weeks after it.
  // (CodeRabbit: run in October, the ninth Tuesday was looked at at 3:00 AM, and the check said a payment failed.)
  const steady = (from: Date) => [LA, "America/New_York"].every((zone) => tuesdayAfter(new Date(from.getTime() + 10 * 7 * DAY - HOUR), zone).getTime() - tuesdayAfter(new Date(from.getTime() - HOUR), zone).getTime() === 10 * 7 * DAY);
  let FIRST = tuesdayAfter(new Date(Date.now() + 3 * DAY));
  while (!steady(FIRST)) FIRST = tuesdayAfter(FIRST);
  const plus = (at: Date, ms: number) => new Date(at.getTime() + ms);

  try {
    console.log("\n1. Not switched on: with no start day nothing is sent, whatever is ready");
    {
      const h = await freshHost();
      const a = await chargedCall(h);
      await readyOn(plus(FIRST, -2 * DAY), a);
      check("the app has no start day", WEEKLY_START_DAY === null);
      await collectWeekly(plus(FIRST, MIN), { hostIds: [h] });
      check("the helper's look, as the app runs it, writes no try and sends nothing", (await triesOf(h)).length === 0 && (await collectionsOf(h)).length === 0 && untouched(await sent(a)));
      await collectWeekly(plus(FIRST, MIN), { hostIds: [h] }, weekOf(plus(FIRST, 8 * DAY)));
      check("a Tuesday before the start day has no weekly payment", (await triesOf(h)).length === 0 && untouched(await sent(a)));

      console.log("\n2. A Tuesday send: what is ready goes whole, with no payout fee, and she is written nothing");
      const b = await chargedCall(h);
      await readyOn(plus(FIRST, -5 * HOUR), b); // Monday 11:00 PM
      const phone = await phoneProbe(h);
      await look(plus(FIRST, -MIN), h);
      check("one minute before her Tuesday 4:00 AM nothing happens", (await triesOf(h)).length === 0 && untouched(await sent(a)));
      await look(FIRST, h);
      const [sa, sb] = [await sent(a), await sent(b)];
      const [try1] = await triesOf(h);
      const [made1] = await collectionsOf(h);
      check("at 4:00 AM both shares are sent whole to her payout account: $12.38 and $12.38, no fee", whole(sa) && whole(sb), { a: [sa.status, sa.cents, sa.fee], b: [sb.status, sb.cents, sb.fee] });
      check("it is one collection, started by nobody, under the try's own id", (await collectionsOf(h)).length === 1 && made1?.startedAs === "helper" && made1.id === try1?.id && try1.outcome === "collected");
      check("the try names the week by that Tuesday's date, and is marked as told at once", try1?.weekOf === weekOf(FIRST) && try1.toldAt !== null && try1.weekEnded === null, { weekOf: try1?.weekOf, told: try1?.toldAt });
      await followUpUncollected(plus(FIRST, 27 * HOUR), { hostIds: [h] });
      check("nothing is written to her: no message, no email, nothing on her phone", (await anythingWritten(h)) === 0 && (await phone.wrote()).length === 0 && (await db.select({ id: schema.emailOutbox.id }).from(schema.emailOutbox).where(eq(schema.emailOutbox.to, `weeklycheck-${RUN}-1@example.test`))).length === 0);
      await phone.remove();
      check("her Hosting page is told that the app started it", (await lastCollectionOf(h))?.last.startedAs === "helper");
      const waiting = await db.select({ id: schema.uncollectedTries.id }).from(schema.uncollectedTries).where(and(eq(schema.uncollectedTries.hostId, h), or(isNull(schema.uncollectedTries.outcome), and(eq(schema.uncollectedTries.outcome, "collected"), isNull(schema.uncollectedTries.toldAt)))));
      check("the deletion of her account would not be held up by a weekly try (none is open or untold)", waiting.length === 0);

      console.log("\n3. No second send that week; a call ready on Wednesday waits for the next Tuesday");
      const c = await chargedCall(h);
      await readyOn(plus(FIRST, DAY + 6 * HOUR), c); // Wednesday 10:00 AM
      for (const days of [1.5, 3, 6.9]) await look(plus(FIRST, days * DAY), h);
      check("on Wednesday, Friday and Monday night nothing is sent and no try is written", (await triesOf(h)).length === 1 && untouched(await sent(c)));
      await look(plus(FIRST, 7 * DAY), h);
      check("the next Tuesday sends it, whole", whole(await sent(c)) && (await triesOf(h)).length === 2 && (await triesOf(h))[1].weekOf === weekOf(plus(FIRST, 7 * DAY)));

      console.log("\n4. A press on Saturday, then a smaller Tuesday");
      const d = await chargedCall(h);
      const e = await chargedCall(h);
      await readyOn(plus(FIRST, 10 * DAY), d); // Friday of the second week
      await readyOn(plus(FIRST, 12 * DAY + 18 * HOUR), e); // Sunday 10:00 PM
      const saturday = await press(h, plus(FIRST, 11 * DAY));
      const sd = await sent(d);
      check("her press on Saturday sends the first call less the 25-cent payout fee: $12.13", saturday === null && sd.status === "sent" && sd.cents === SHARE - 25 && sd.fee === 25, { refusal: saturday?.message, cents: sd.cents, fee: sd.fee });
      await look(plus(FIRST, 14 * DAY), h);
      check("Tuesday sends the second call, all $12.38, and leaves the first alone", whole(await sent(e)) && (await sent(d)).transfers.length === 1);

      console.log("\n5. A question left open over 4:00 AM");
      const f = await chargedCall(h);
      await readyOn(plus(FIRST, 20 * DAY), f);
      // Her page showed "Collect $12.13?" on Monday night. The weekly payment goes at 4:00 AM. She confirms at 8:00 AM.
      await look(plus(FIRST, 21 * DAY), h);
      const late = await press(h, plus(FIRST, 21 * DAY + 4 * HOUR), `usd:${SHARE - 25}:25`);
      check("the weekly payment took the share, whole; her late confirmation finds nothing and sends nothing", whole(await sent(f)) && isRefusal(late, COLLECT_REFUSALS.nothing), late?.message);
    }

    console.log("\n6. An empty Tuesday stays empty: a hold that ends on Wednesday starts no Wednesday payment");
    {
      const h = await freshHost();
      const a = await chargedCall(h);
      await readyOn(plus(FIRST, -2 * DAY), a);
      await db.update(schema.payments).set({ disputeOpen: true }).where(eq(schema.payments.id, a.payment.id));
      await look(FIRST, h);
      const [note] = await triesOf(h);
      check("on Tuesday her only share is held back: nothing is sent, and the week is written down as empty", untouched(await sent(a)) && (await triesOf(h)).length === 1 && note?.outcome === "nothing" && note.weekEnded === "empty" && note.reason === WEEK_EMPTY && note.weekOf === weekOf(FIRST), { outcome: note?.outcome, ended: note?.weekEnded });
      await db.update(schema.payments).set({ disputeOpen: false }).where(eq(schema.payments.id, a.payment.id));
      for (const days of [1, 2, 4, 6.9]) await look(plus(FIRST, days * DAY), h);
      check("the hold ends on Wednesday: nothing is sent for the rest of that week", untouched(await sent(a)) && (await triesOf(h)).length === 1);
      // (The note of an empty week is not a try: it does not make the next Tuesday's payment wait a day.)
      const b = await chargedCall(h);
      await readyOn(plus(FIRST, 7 * DAY - HOUR), b); // Tuesday 3:00 AM
      await look(plus(FIRST, 7 * DAY - 30 * MIN), h);
      await look(plus(FIRST, 7 * DAY), h);
      check("the next Tuesday sends both shares, at 4:00 AM", whole(await sent(a)) && whole(await sent(b)), (await triesOf(h)).map((one) => [one.weekOf, one.outcome, one.weekEnded]));

      console.log("\n7. Less than $1.00 waits; $1.00 is sent; and a small amount never waits more than 28 days");
      const c = await chargedCall(h);
      await shareOf(c, 99);
      await readyOn(plus(FIRST, 13 * DAY), c);
      await look(plus(FIRST, 14 * DAY), h);
      check("99 cents on Tuesday: nothing is sent, it joins the next payment", untouched(await sent(c)));
      const d = await chargedCall(h);
      await shareOf(d, 1);
      await readyOn(plus(FIRST, 20 * DAY), d);
      await look(plus(FIRST, 21 * DAY), h);
      const [sc, sdd] = [await sent(c), await sent(d)];
      check("a week later one more cent is ready: $1.00 goes, 99 cents and 1 cent, no fee", whole(sc, 99) && whole(sdd, 1), { c: [sc.status, sc.cents], d: [sdd.status, sdd.cents] });
      const f = await chargedCall(h);
      await shareOf(f, 50);
      await readyOn(plus(FIRST, 28 * DAY + HOUR), f); // Tuesday 5:00 AM, an hour late for that Tuesday
      for (const weeks of [4, 5, 6, 7, 8]) await look(plus(FIRST, weeks * 7 * DAY), h);
      check("50 cents waits over four Tuesdays: at the fourth it has been ready for 27 days and 23 hours", untouched(await sent(f)));
      await look(plus(FIRST, 9 * 7 * DAY), h);
      check("the first Tuesday after it has been ready for 28 days sends it anyway, whole (five weeks at most)", whole(await sent(f), 50));
    }

    console.log("\n8. Her payout account is not ready, then ready on Thursday: one message, one payment");
    {
      const h = await freshHost();
      const a = await chargedCall(h);
      await readyOn(plus(FIRST, -2 * DAY), a);
      await db.update(schema.hostSettings).set({ stripeAccountId: null, payoutsReady: false }).where(eq(schema.hostSettings.userId, h));
      await look(FIRST, h);
      await look(plus(FIRST, 12 * HOUR), h);
      const told = await toldOf(h, "weekly-could-not-send");
      check("on Tuesday nothing is sent, and the try ends with the reason", untouched(await sent(a)) && (await triesOf(h)).length === 1 && (await triesOf(h))[0].outcome === "nothing" && (await triesOf(h))[0].weekEnded === null);
      check(
        "she gets the one message, in the founder's sentence, with its email",
        told.length === 1 && told[0].subject === "We could not send your weekly payment" && told[0].body === "We could not send your weekly payment of $12.38: your payout account at Stripe is not ready. Nothing was taken. Please check your payout details under Earnings. We try again once a day." && (await db.select().from(schema.emailOutbox).where(eq(schema.emailOutbox.dedupeKey, told[0].key))).length === 1,
        told.map((one) => one.body),
      );
      await look(plus(FIRST, DAY + MIN), h);
      check("it is tried again once a day, and she is not written to again", (await triesOf(h)).length === 2 && (await toldOf(h, "weekly-could-not-send")).length === 1 && untouched(await sent(a)));
      await db.update(schema.hostSettings).set({ stripeAccountId: account, payoutsReady: true }).where(eq(schema.hostSettings.userId, h));
      await look(plus(FIRST, 2 * DAY + 2 * MIN), h);
      const tries = await triesOf(h);
      check("she fixes it on Wednesday: Thursday's try pays her, whole, for that same Tuesday", whole(await sent(a)) && tries.length === 3 && tries[2].outcome === "collected" && tries[2].weekOf === weekOf(FIRST) && (await collectionsOf(h)).length === 1);
      // A payment has gone through. The next time it cannot go she is told again, once.
      const b = await chargedCall(h);
      await readyOn(plus(FIRST, 6 * DAY), b);
      await db.update(schema.hostSettings).set({ stripeAccountId: null, payoutsReady: false }).where(eq(schema.hostSettings.userId, h));
      await look(plus(FIRST, 7 * DAY), h);
      await look(plus(FIRST, 8 * DAY + MIN), h);
      check("after a payment went through, a new failure is told once more, and only once", (await toldOf(h, "weekly-could-not-send")).length === 2 && untouched(await sent(b)));
      await db.update(schema.hostSettings).set({ stripeAccountId: account, payoutsReady: true }).where(eq(schema.hostSettings.userId, h));

      console.log("\n9. A try that was written and not run before her next Tuesday is ended without sending");
      // (The helper stopped right after writing Wednesday's try, and came back a week later.)
      await db.delete(schema.uncollectedTries).where(and(eq(schema.uncollectedTries.hostId, h), eq(schema.uncollectedTries.weekOf, weekOf(plus(FIRST, 7 * DAY)))));
      const old = await claimWeeklyTry(h, plus(FIRST, 9 * DAY), START);
      await followUpUncollected(plus(FIRST, 14 * DAY + MIN), { hostIds: [h] });
      const ended = (await triesOf(h)).find((one) => one.id === old?.id);
      check("the old try ends with nothing, and nothing was sent under its number", old !== null && ended?.outcome === "nothing" && ended.weekEnded === "empty" && (await collectionsOf(h)).every((one) => one.id !== old?.id) && untouched(await sent(b)), { outcome: ended?.outcome, reason: ended?.reason });
      await look(plus(FIRST, 14 * DAY + 2 * MIN), h);
      check("the new week has its own try, and it pays her", whole(await sent(b)) && (await triesOf(h)).at(-1)?.weekOf === weekOf(plus(FIRST, 14 * DAY)));
    }

    console.log("\n9b. A try of another kind the day before; and her own press a moment before the weekly try is run");
    {
      // A host whose old share in an own account is stuck gets a try of the 75-day send every day, each ending with
      // nothing (here: written by hand, two hours before her Tuesday). It does not hold her weekly payment back.
      const h = await freshHost();
      const a = await chargedCall(h);
      await readyOn(plus(FIRST, -2 * DAY), a);
      await db.insert(schema.uncollectedTries).values({ hostId: h, claimedAt: plus(FIRST, -2 * HOUR), uncollectedSince: plus(FIRST, -2 * DAY), outcome: "nothing", reason: "check", endedAt: plus(FIRST, -2 * HOUR) });
      await look(FIRST, h);
      check("a try of another kind two hours earlier does not hold the weekly payment back", whole(await sent(a)));

      // Her own press accepts every ready share a moment after the weekly try was written, and Stripe has not
      // answered it yet. The weekly try finds nothing to send, and the week is NOT written down as over: if Stripe
      // refused her press, the share would be ready again.
      const b = await chargedCall(h);
      await readyOn(plus(FIRST, 6 * DAY), b);
      const written = await claimWeeklyTry(h, plus(FIRST, 7 * DAY), START);
      await acceptCollection({ collectionId: randomUUID(), hostId: h, startedBy: h, now: plus(FIRST, 7 * DAY) });
      await runTry(written!, plus(FIRST, 7 * DAY));
      const after = (await triesOf(h)).find((one) => one.id === written?.id);
      check("her press took the share and has no answer yet: the weekly try sends nothing, and the week is not over", written !== null && after?.outcome === "nothing" && after.weekEnded === null && (await collectionsOf(h)).every((one) => one.id !== written?.id), [after?.outcome, after?.reason, after?.weekEnded]);
      await reconcileOperations(new Date(Date.now() + 2 * MIN));
      const sb = await sent(b);
      check("the money helper finishes her press: the share goes once, less the press's 25 cents", sb.status === "sent" && sb.cents === SHARE - 25 && sb.fee === 25 && sb.transfers.length === 1, { cents: sb.cents, fee: sb.fee, transfers: sb.transfers.length });
    }

    console.log("\n10. A bank's dispute message waits to be handled, then it is gone");
    {
      const h = await freshHost();
      const a = await chargedCall(h);
      await readyOn(plus(FIRST, -2 * DAY), a);
      const eventId = `evt_weeklycheck_${RUN}`;
      await db.insert(schema.stripeEvents).values({ id: eventId, type: "charge.dispute.created", payload: "{}" });
      try {
        await look(FIRST, h);
        const [first] = await triesOf(h);
        check("on Tuesday nothing is sent, the week is not over, and she is written nothing", untouched(await sent(a)) && first?.outcome === "nothing" && first.weekEnded === null && first.reason === EARNINGS_REFUSALS.disputeWaiting && (await anythingWritten(h)) === 0, { outcome: first?.outcome, reason: first?.reason });
      } finally {
        await db.delete(schema.stripeEvents).where(eq(schema.stripeEvents.id, eventId));
      }
      await look(plus(FIRST, 6 * HOUR), h);
      check("the message is handled that morning: nothing more is tried that day", (await triesOf(h)).length === 1);
      await look(plus(FIRST, DAY + MIN), h);
      check("Wednesday's try pays her, whole", whole(await sent(a)) && (await triesOf(h)).length === 2);

      console.log("\n11. Stripe refuses the whole collection: it is not that week's payment");
      const b = await chargedCall(h);
      await readyOn(plus(FIRST, 6 * DAY), b);
      const real = (await reload(b)).stripeChargeId!;
      await db.update(schema.payments).set({ stripeChargeId: "ch_not_a_real_charge" }).where(eq(schema.payments.id, b.payment.id));
      await look(plus(FIRST, 7 * DAY), h);
      const refusedTry = (await triesOf(h)).at(-1);
      check("the collection is accepted, and Stripe refuses its only share: nothing is sent, and the share is ready again", refusedTry?.outcome === "collected" && refusedTry.weekOf === weekOf(plus(FIRST, 7 * DAY)) && (await reload(b)).transferStatus !== "sent" && (await transfersFor(b)).length === 0, { outcome: refusedTry?.outcome, status: (await reload(b)).transferStatus });
      await db.update(schema.payments).set({ stripeChargeId: real }).where(eq(schema.payments.id, b.payment.id));
      await look(plus(FIRST, 7 * DAY + 6 * HOUR), h);
      check("nothing more that day (a day between two tries)", (await transfersFor(b)).length === 0);
      await look(plus(FIRST, 8 * DAY + MIN), h);
      const after = await triesOf(h);
      check("the refused try is marked so and keeps its week's date; Wednesday's try makes that week's payment", whole(await sent(b)) && after.find((one) => one.id === refusedTry?.id)?.weekEnded === "refused" && after.at(-1)?.outcome === "collected" && after.at(-1)?.weekOf === refusedTry?.weekOf && after.at(-1)?.weekEnded === null, after.map((one) => [one.weekOf, one.outcome, one.weekEnded]));
    }

    console.log("\n12. A host who owes Creator Blvd money is sent nothing by itself");
    {
      const h = await freshHost();
      const a = await chargedCall(h);
      await readyOn(plus(FIRST, -3 * DAY), a);
      check("her own press collects the first call", (await press(h, plus(FIRST, -2 * DAY))) === null && (await reload(a)).transferStatus === "sent");
      const b = await chargedCall(h);
      await readyOn(plus(FIRST, -DAY), b);
      // Pretended: a refund of the first call after she had collected it, $1.00 of which is hers to give back.
      const paidA = await reload(a);
      const [refund] = await db.insert(schema.refunds).values({ paymentId: paidA.id, amountCents: 108, decidedBy: customer.id, decidedAs: "admin", status: "done", stripeRefundId: `re_weeklycheck${randomUUID()}`, finishedAt: plus(FIRST, -DAY), afterCollection: true, hostOwesCents: 100, debtLookedAt: plus(FIRST, -DAY) }).returning();
      const [debt] = await db.insert(schema.hostDebts).values({ refundId: refund.id, paymentId: paidA.id, hostId: h, stripeTransferId: paidA.stripeTransferId!, amountCents: 100, status: "told", toldAt: plus(FIRST, -DAY) }).returning();
      await look(FIRST, h);
      check("on Tuesday nothing is sent while she owes money, and the week is empty", untouched(await sent(b)) && (await triesOf(h)).at(-1)?.weekEnded === "empty");
      await db.update(schema.hostDebts).set({ status: "cancelled" }).where(eq(schema.hostDebts.id, debt.id));
      await look(plus(FIRST, 2 * DAY), h);
      check("the debt is called off on Wednesday: still nothing that week", untouched(await sent(b)));
      await look(plus(FIRST, 7 * DAY), h);
      check("the next Tuesday pays her, whole", whole(await sent(b)));
      await db.delete(schema.hostDebts).where(eq(schema.hostDebts.id, debt.id));
      await db.delete(schema.refunds).where(eq(schema.refunds.id, refund.id));
    }

    console.log("\n13. Two helpers and a press at the same moment; the helper stops half-way");
    {
      const h = await freshHost();
      const a = await chargedCall(h);
      const b = await chargedCall(h);
      await readyOn(plus(FIRST, -2 * DAY), a, b);
      await Promise.all([look(FIRST, h), look(FIRST, h), press(h, FIRST)]);
      await reconcileOperations(new Date(Date.now() + 2 * MIN));
      const [sa, sb] = [await sent(a), await sent(b)];
      const all = await collectionsOf(h);
      const total = sa.cents + sb.cents + sa.fee + sb.fee;
      check("every share goes once, in one collection, and the amounts add up to the cent", sa.status === "sent" && sb.status === "sent" && sa.transfers.length + sb.transfers.length === (sa.cents > 0 ? 1 : 0) + (sb.cents > 0 ? 1 : 0) && all.length === 1 && total === 2 * SHARE && (await triesOf(h)).filter((one) => one.outcome === null).length === 0, { collections: all.length, a: [sa.cents, sa.fee], b: [sb.cents, sb.fee] });
      check("the fee is the press's 25 cents, or none when the weekly payment came first", all[0]?.startedAs === "helper" ? sa.fee + sb.fee === 0 : sa.fee + sb.fee === 25, { by: all[0]?.startedAs, fee: sa.fee + sb.fee });

      // The helper stops after the try was written down.
      const c = await chargedCall(h);
      await readyOn(plus(FIRST, 6 * DAY), c);
      const written = await claimWeeklyTry(h, plus(FIRST, 7 * DAY), START);
      check("a try is written down for the next Tuesday", written !== null && written.outcome === null && written.weekOf === weekOf(plus(FIRST, 7 * DAY)));
      check("while it is open, no second try is written", (await claimWeeklyTry(h, plus(FIRST, 7 * DAY + MIN), START)) === null);
      await followUpUncollected(plus(FIRST, 7 * DAY + 3 * MIN), { hostIds: [h] });
      check("the helper comes back three minutes later and runs it: the share goes whole, once", whole(await sent(c)) && (await triesOf(h)).find((one) => one.id === written?.id)?.outcome === "collected");

      // The helper stops after the collection was accepted, before anything was asked of Stripe.
      const d = await chargedCall(h);
      await readyOn(plus(FIRST, 13 * DAY), d);
      const second = await claimWeeklyTry(h, plus(FIRST, 14 * DAY), START);
      // (Accepted as the helper accepts it: with its last question, which marks the try in the same step.)
      await acceptCollection({ collectionId: second!.id, hostId: h, startedBy: null, weekly: true, now: plus(FIRST, 14 * DAY), onlyIf: (tx, when) => mayCollect(tx, second!.id, h, "weekly", when) });
      const marked = (await triesOf(h)).find((one) => one.id === second!.id);
      check("accepted and not yet sent: the share is written down whole, with no fee, and the try says collected and told in that same step", (await db.select().from(schema.collectionItems).where(eq(schema.collectionItems.collectionId, second!.id))).every((item) => item.amountCents === SHARE && item.payoutFeeCents === 0) && (await transfersFor(d)).length === 0 && marked?.outcome === "collected" && marked.toldAt !== null, [marked?.outcome, marked?.toldAt]);
      await reconcileOperations(new Date(Date.now() + 2 * MIN));
      await followUpUncollected(plus(FIRST, 14 * DAY + 3 * MIN), { hostIds: [h] });
      check("the money helper finishes the transfer under its own key", whole(await sent(d)));
      await runTry(second!, plus(FIRST, 14 * DAY + 5 * MIN));
      await look(plus(FIRST, 15 * DAY + MIN), h);
      check("run again, and looked at the next day: nothing is sent a second time", (await transfersFor(d)).length === 1 && (await collectionsOf(h)).filter((one) => one.id === second!.id).length === 1);
    }

    console.log("\n14. Her time zone changes after Tuesday's send; two hosts at their own 4:00 AM; a paused host; a closed account");
    {
      const h = await freshHost("Asia/Tokyo");
      const TOKYO = tuesdayAfter(plus(FIRST, -DAY), "Asia/Tokyo");
      const a = await chargedCall(h);
      await readyOn(plus(TOKYO, -2 * DAY), a);
      await look(TOKYO, h);
      check("in Tokyo she is paid at her Tuesday 4:00 AM", whole(await sent(a)) && (await triesOf(h))[0]?.weekOf === weekOf(TOKYO, "Asia/Tokyo"));
      // An hour later she sets her account to Los Angeles, where it is still Monday. A share that was held on
      // Tuesday becomes free.
      const b = await chargedCall(h);
      await readyOn(plus(TOKYO, -9 * DAY), b);
      await db.update(schema.user).set({ timeZone: LA }).where(eq(schema.user.id, h));
      await look(plus(TOKYO, HOUR), h);
      await look(plus(TOKYO, 2 * HOUR), h);
      check("she is not paid a second time for the Tuesday before", untouched(await sent(b)) && (await triesOf(h)).length === 1);
      const LOS = tuesdayAfter(TOKYO, LA);
      await look(LOS, h);
      check("and not again on the same Tuesday's date in Los Angeles: one Tuesday is one week in any zone", weekOf(LOS) === weekOf(TOKYO, "Asia/Tokyo") && untouched(await sent(b)));
      // (More than a day after the payment, so that only the week's own mark can stop a second one.)
      await look(plus(LOS, 25 * HOUR), h);
      await look(plus(LOS, 3 * DAY), h);
      check("nor on Wednesday or Friday there, more than a day after the payment: that Tuesday is paid", untouched(await sent(b)) && (await triesOf(h)).length === 1);
      await look(plus(LOS, 7 * DAY), h);
      check("the next Tuesday, on her new clock, pays her", whole(await sent(b)));

      // New York is three hours ahead of Los Angeles.
      const ny = await freshHost("America/New_York");
      const n = await chargedCall(ny);
      const la = await freshHost(LA);
      const l = await chargedCall(la);
      const NY = tuesdayAfter(plus(FIRST, -DAY), "America/New_York");
      await readyOn(plus(NY, -2 * DAY), n, l);
      await db.update(schema.user).set({ pausedAt: new Date() }).where(eq(schema.user.id, ny));
      await giveAccount(ny);
      await look(NY, ny, la);
      check("at 4:00 AM in New York the host there is paid, paused or not; the host in Los Angeles is not yet", whole(await sent(n)) && untouched(await sent(l)) && (await triesOf(la)).length === 0);
      await giveAccount(la);
      await look(plus(NY, 3 * HOUR - MIN), ny, la);
      check("one minute before 4:00 AM in Los Angeles: still not", untouched(await sent(l)));
      await look(plus(NY, 3 * HOUR), ny, la);
      check("at her own 4:00 AM the host in Los Angeles is paid", whole(await sent(l)) && (await triesOf(ny)).length === 1);

      const closed = await freshHost();
      const k = await chargedCall(closed);
      await readyOn(plus(FIRST, -2 * DAY), k);
      await db.update(schema.user).set({ closedAt: new Date() }).where(eq(schema.user.id, closed));
      await look(FIRST, closed);
      check("an account the founder closed gets no weekly payment: the founder's final collection is for it", untouched(await sent(k)) && (await triesOf(closed)).length === 0);
      await db.update(schema.user).set({ closedAt: null }).where(eq(schema.user.id, closed));
      // The helper's other sends stand beside it: the daily round looks at her, finds she is none of its three kinds, and leaves her.
      await collectUncollected(FIRST, { hostIds: [closed] });
      check("the daily round for deleted and silent hosts does not touch an open account that uses the app", untouched(await sent(k)) && (await triesOf(closed)).length === 0);
      await look(FIRST, closed);
      check("opened again: the weekly payment is hers", whole(await sent(k)));
    }

    // Every share of this run's hosts went once, and the books agree with Stripe.
    const everything = await db
      .select({ payment: schema.payments, callId: schema.calls.id })
      .from(schema.payments)
      .innerJoin(schema.calls, eq(schema.calls.id, schema.payments.callId))
      .where(inArray(schema.calls.hostId, hostIds));
    let sentTwice = 0;
    let wrongAmount = 0;
    for (const { payment, callId } of everything) {
      const transfers = (await stripe().transfers.list({ transfer_group: callId, limit: 10 })).data;
      if (transfers.length > 1) sentTwice++;
      if (payment.transferStatus === "sent" && (payment.transferCents ?? 0) + (payment.payoutFeeCents ?? 0) !== currentSplit(payment).hostShareCents) wrongAmount++;
      if (payment.transferStatus === "sent" && (payment.transferCents ?? 0) > 0 && transfers[0]?.amount !== payment.transferCents) wrongAmount++;
    }
    check(`at the end: each of the ${everything.length} shares went once at most, and what was sent and what was kept add up to the share, to the cent`, sentTwice === 0 && wrongAmount === 0 && everything.length > 0, { sentTwice, wrongAmount });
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
