/**
 * Testing tool: a call paid by card in the host's own name
 * (plans/78-six-more-host-countries/02-a-call-paid-the-second-way.md, piece 2c, first half),
 * against Stripe's test mode and this computer's test database. No real money moves.
 *
 * For a host in Australia and one in Japan it makes three calls with the app's own functions:
 *   1. paid with a card from the host's own country, and taken;
 *   2. paid with a card from the United States, and taken (the fee is the one for a card from
 *      elsewhere);
 *   3. held and then let go.
 * and shows, for each: what the hold tells Stripe (the host's account as the seller and as where
 * the money goes, Connect's name with the host's short name for the card statement), that the fee
 * Stripe gave Connect is to the cent the fee in the app's books, what arrived in the host's own
 * money, and that the host's Stripe balance is exactly what the app wrote down.
 *
 * Then two refunds before the host has collected (second half of piece 2c): $4.00 of the second
 * call, given the usual way, and the whole first call, whose request is left unanswered as by a
 * helper that died, so that the helper's own repeat makes it. Each must take the host's part back
 * out of the host's Stripe account and give the fee back to the cent; afterwards the host's Stripe
 * balance is again exactly what the app wrote down.
 *
 * Last (piece 2d, second half), "Collect earnings": refused while Stripe has not made the money
 * available; then, for calls paid with Stripe's test card whose money is available at once, one
 * payment from the host's Stripe account to the host's bank, after the payout fee was taken
 * there in the host's own money; the same press twice pays once; and a collection whose sending
 * never began is paid by the helper, once.
 *
 * Between the takings and the refunds (piece 2d, first half): the day from which Stripe counts the
 * money as available is written down, the share waits for the later of Connect's own rule and
 * Stripe's day, and it is also shown in the host's own money.
 *
 * What is real and what is pretended:
 *   real       the hold, the taking and the letting go (the app's own functions, at Stripe);
 *              every question to Stripe.
 *   pretended  that someone could apply from these countries (part 6); the host's typing on
 *              Stripe's form (the account is opened without a dashboard and filled in with
 *              Stripe's test values, as in host-way-account-check.ts); that the two were in the
 *              call; the waiting (a later clock is handed to the functions).
 *
 * It only ever acts on its own records: its people's ids start "hc-<run>-", their email is
 * "hostwaycall-<run>-<number>@example.com". At the end it removes exactly what it made here and,
 * at Stripe, its test accounts and test customers, each by its exact id. The test payments stay at
 * Stripe as history, as for every check script, and so would a test customer whose id Stripe gave
 * and that never got written down here.
 *
 * Usage: npx tsx scripts/host-way-call-check.ts            (Australia and Japan)
 *        npx tsx scripts/host-way-call-check.ts --only=NZ
 */
import { config } from "dotenv";
config({ path: ".env.local", quiet: true });

import { randomUUID } from "node:crypto";
import { and, eq, inArray, isNull, sql } from "drizzle-orm";
import { requireLocalDatabase } from "./local-only";
import { hostsTyping, TEST_HOSTS } from "./host-way-test-hosts";
import { APP_NAME } from "../src/lib/home/app-name";

let failures = 0;
function check(label: string, ok: boolean, detail: unknown = "") {
  console.log(`${ok ? "  ok  " : " FAIL "} ${label}${!ok && detail !== "" ? `  (${(typeof detail === "string" ? detail : JSON.stringify(detail)).slice(0, 500)})` : ""}`);
  if (!ok) failures++;
}

async function main() {
  if (!process.env.STRIPE_SECRET_KEY?.startsWith("sk_test_")) throw new Error("This script only runs with a Stripe test key.");
  requireLocalDatabase();
  const { db, schema } = await import("../src/db");
  const { stripe } = await import("../src/lib/payments/stripe");
  const { createPaymentForCall, startHold, syncHold } = await import("../src/lib/payments/hold");
  const { settleOrdinaryCharges } = await import("../src/lib/payments/take");
  const { releasePayment, refundPayment, refundPlan, currentSplit } = await import("../src/lib/payments/actions");
  const { startMoneyOperation } = await import("../src/lib/payments/operations");
  const { reconcileOperations } = await import("../src/lib/payments/jobs");
  const { settleHostSideAfterRefund } = await import("../src/lib/payments/host-side");
  const { collectEarnings, unsentEarnings } = await import("../src/lib/payments/collect");
  const { MoneyError } = await import("../src/lib/payments/operations");
  const { refreshPayoutsReady } = await import("../src/lib/payments/hosts");
  const { payoutAccountRequest, HOST_WAY_STATEMENT_NAME, statementSuffix } = await import("../src/lib/payments/host-account");
  const { noteHostSide, readHostSide } = await import("../src/lib/payments/host-side");
  const { placesOf } = await import("../src/lib/payments/own-money");
  const { feeTermsOnCard, paymentTermsFor, smallestPayoutOf } = await import("../src/lib/payments/pay-way");
  const { splitCharge } = await import("../src/lib/payments/pricing");

  const countries = process.argv.find((arg) => arg.startsWith("--only="))?.slice("--only=".length).split(",") ?? ["AU", "JP"];
  for (const country of countries) if (!TEST_HOSTS[country] || TEST_HOSTS[country].bankOnlyByForm) throw new Error(`A script cannot make a test account ready in ${country}.`);

  const MIN = 60_000;
  const RUN = randomUUID().slice(0, 8);
  const RETURN = "https://example.com/return";
  type Person = { id: string; name: string; email: string };
  let made = 0;
  /** Every person, test account and call this run made, noted the moment it exists: only these are removed. */
  const people: Person[] = [];
  const atStripe = new Set<string>();
  const callIds: string[] = [];
  /** Part 4: this run's tips (each a contribution of kind "tip"), and the bookings their calls were made with. */
  const tipIds: string[] = [];
  const bookingIds: string[] = [];

  async function person(kind: string, name: string): Promise<Person> {
    const n = ++made;
    const stamp = new Date();
    const row = { id: `hc-${RUN}-${n}-${kind}`, name, email: `hostwaycall-${RUN}-${n}@example.com` };
    await db.insert(schema.user).values({ ...row, emailVerified: true, adultConfirmedAt: stamp, termsAcceptedAt: stamp, termsVersion: "check", timeZone: "America/New_York" });
    people.push(row);
    return row;
  }
  /** A page address of the host's own: its number in this run (two hosts are made side by side). */
  const handleOf = (host: Person) => `hc${RUN}${host.id.split("-")[2]}`;
  /** A host with an approved profile in that country and a payout account Stripe has activated, written down as payout setup would. */
  async function readyHost(country: string, displayName: string): Promise<{ host: Person; accountId: string }> {
    const host = await person("host", displayName);
    const stamp = new Date();
    await db.insert(schema.hostProfiles).values({ userId: host.id, handle: handleOf(host), handleKey: handleOf(host), displayName, pricePer15Cents: 2000, status: "approved", sellerKind: "private", country, languages: ["en"], usConfirmedAt: stamp });
    const account = (await stripe().v2.core.accounts.create({ ...payoutAccountRequest(host, country, "https://accessible.stripe.com").params, dashboard: "none" } as never)) as unknown as { id: string };
    atStripe.add(account.id);
    await stripe().accounts.update(account.id, hostsTyping(country, host.email) as never);
    await db.insert(schema.hostSettings).values({ userId: host.id, stripeAccountId: account.id });
    let ready = false;
    for (let i = 0; i < 60 && !ready; i++) {
      if (i > 0) await new Promise((resolve) => setTimeout(resolve, 4000));
      ready = await refreshPayoutsReady(host.id);
    }
    if (!ready) throw new Error(`Stripe did not make the test account in ${country} ready within four minutes.`);
    return { host, accountId: account.id };
  }
  const reload = async (paymentId: string) => (await db.select().from(schema.payments).where(eq(schema.payments.id, paymentId)))[0];
  const ledger = async (paymentId: string, kind: string) =>
    (await db.select({ total: sql<number>`coalesce(sum(${schema.ledgerEntries.amountCents}), 0)::int` }).from(schema.ledgerEntries).where(sql`${schema.ledgerEntries.paymentId} = ${paymentId} and ${schema.ledgerEntries.kind} = ${kind}`))[0].total;

  /** A paid call of ten minutes with this host, held on a test card. `between` runs after the payment is written down and before the card is held. */
  async function heldCall(host: Person, customer: Person, card: string, between?: (written: typeof schema.payments.$inferSelect) => Promise<void>) {
    const startsAt = new Date(Math.ceil((Date.now() + 10 * MIN) / 1000) * 1000);
    const { call, payment } = await db.transaction(async (tx) => {
      const [newCall] = await tx.insert(schema.calls).values({ hostId: host.id, customerId: customer.id, startsAt, endsAt: new Date(startsAt.getTime() + 10 * MIN), roomName: `hostwaycall-${randomUUID()}`, pricePer15Cents: 2000 }).returning();
      callIds.push(newCall.id);
      await createPaymentForCall(tx, newCall);
      const [own] = await tx.select().from(schema.payments).where(eq(schema.payments.callId, newCall.id));
      return { call: newCall, payment: own };
    });
    await between?.(payment);
    await startHold({ payment, call, customer, now: new Date() });
    const withIntent = await reload(payment.id);
    await stripe().paymentIntents.confirm(withIntent.stripePaymentIntentId!, { payment_method: card, return_url: RETURN });
    const held = await syncHold(payment.id, new Date());
    if (held.status !== "held") throw new Error(`The test call's payment was not held (it is "${held.status}").`);
    return { call, payment: held, startsAt };
  }
  /** Both were there the whole ten minutes, and the call's moment to be charged has come: only this call is settled. */
  async function take(callId: string, startsAt: Date, hostId: string, customerId: string) {
    for (const who of [hostId, customerId]) {
      const event = (type: string, seconds: number) => ({ provider: "livekit", providerEventId: `EV_${randomUUID()}`, callId, type, roomSessionId: "RM_hostwaycall", participantIdentity: who, participantSessionId: `PA_${who.slice(-6)}_${callId.slice(0, 6)}`, providerTime: new Date(startsAt.getTime() + seconds * 1000), payload: "{}" });
      await db.insert(schema.attendanceEvents).values([event("participant_joined", 0), event("participant_left", 600)]);
    }
    await db.update(schema.calls).set({ closedAt: new Date(startsAt.getTime() + 11 * MIN) }).where(eq(schema.calls.id, callId));
    await settleOrdinaryCharges(callId, new Date(startsAt.getTime() + (24 * 60 + 3) * MIN));
  }
  const refused = async (work: Promise<unknown>): Promise<string | null> => {
    try {
      await work;
      return null;
    } catch (error) {
      if (error instanceof MoneyError) return error.message;
      throw error;
    }
  };

  // For part 3a: a person at Connect who refunds, and a published Host Agreement made up for this run and known to
  // this process only (the real one is still a draft; a take-back gets its notice only under a published version).
  let admin!: Person;
  const { DOCUMENTS } = await import("../src/legal/versions");
  const today = new Date().toISOString().slice(0, 10);
  const published = { version: `check-${RUN}`, effectiveFrom: today, addedOn: today, draft: false, summary: "" };
  DOCUMENTS["host-agreement"].versions.push(published);

  async function oneCountry(country: string) {
    const test = TEST_HOSTS[country];
    const displayName = country === "JP" ? "山田 太郎" : "Tom Tester";
    const { host, accountId } = await readyHost(country, displayName);
    const customer = await person("customer", "Maria Test");
    const terms = paymentTermsFor(country);
    const wantedText = `${HOST_WAY_STATEMENT_NAME.prefix}* ${statementSuffix(displayName)}`;
    check(`${country}: the host's short name for the card statement is "${statementSuffix(displayName)}"`, statementSuffix(displayName) === (country === "JP" ? "CALL" : "TOM T"));

    const taken: string[] = [];
    for (const [what, card, from] of [
      // (Stripe has no test card from Gibraltar: there only the second call is made.)
      ...(test.homeCard ? ([["a card from the host's own country", test.homeCard, country]] as const) : []),
      ["a card from the United States", "pm_card_visa", "US"],
    ] as const) {
      const { call, payment, startsAt } = await heldCall(host, customer, card);
      check(`${country}, ${what}: the payment is written as made in the host's name, with the terms of ${country}`, payment.sellerCountry === country && payment.feePercentBps === terms.feePercentBps && payment.feeFixedCents === terms.feeFixedCents && payment.feeForeignCardBps === terms.feeForeignCardBps, payment);
      check(`${country}, ${what}: the card's country is written down as ${from}`, payment.cardCountry === from, payment.cardCountry);
      const intent = await stripe().paymentIntents.retrieve(payment.stripePaymentIntentId!, { expand: ["latest_charge"] });
      const seller = typeof intent.on_behalf_of === "string" ? intent.on_behalf_of : intent.on_behalf_of?.id;
      const goesTo = typeof intent.transfer_data?.destination === "string" ? intent.transfer_data.destination : intent.transfer_data?.destination?.id;
      check(`${country}, ${what}: the hold names the host's account as the seller and as where the money goes`, seller === accountId && goesTo === accountId && intent.status === "requires_capture", { seller, goesTo, status: intent.status });
      const heldCharge = typeof intent.latest_charge === "object" ? intent.latest_charge : null;
      check(`${country}, ${what}: Stripe's text for the card statement is "${wantedText}"`, heldCharge?.calculated_statement_descriptor === wantedText, heldCharge?.calculated_statement_descriptor);

      await take(call.id, startsAt, host.id, customer.id);
      const charged = await reload(payment.id);
      const onCard = feeTermsOnCard(charged);
      const split = splitCharge(charged.chargedCents ?? 0, onCard.terms, onCard.foreignCard);
      check(`${country}, ${what}: the call is charged $13.33, and the fee is the one for ${from === country ? "a card from home" : "a card from elsewhere"}`, charged.status === "charged" && charged.chargedCents === 1333 && onCard.foreignCard === (from !== country) && charged.originalFeeCents === split.feeCents && charged.originalHostShareCents === split.hostShareCents, { status: charged.status, charged: charged.chargedCents, fee: charged.originalFeeCents, share: charged.originalHostShareCents, split });
      const charge = await stripe().charges.retrieve(charged.stripeChargeId!, { expand: ["application_fee"] });
      const fee = charge.application_fee && typeof charge.application_fee === "object" ? charge.application_fee : null;
      check(`${country}, ${what}: Stripe gave Connect exactly that fee out of the payment, in dollars`, charge.amount_captured === 1333 && fee?.amount === charged.originalFeeCents && fee?.currency === "usd", { captured: charge.amount_captured, fee: fee?.amount, currency: fee?.currency, books: charged.originalFeeCents });
      check(`${country}, ${what}: the books carry the same fee and share`, (await ledger(payment.id, "platform_fee")) === charged.originalFeeCents && (await ledger(payment.id, "host_share")) === charged.originalHostShareCents);

      let noted = false;
      for (let i = 0; i < 10 && !noted; i++) {
        if (i > 0) await new Promise((resolve) => setTimeout(resolve, 1500));
        noted = await noteHostSide(payment.id);
      }
      const arrived = await reload(payment.id);
      check(`${country}, ${what}: what arrived in the host's account is written down, in ${test.currency}`, noted && arrived.hostCurrency === test.currency && (arrived.hostArrivedAmount ?? 0) > 0 && (arrived.hostNetAmount ?? 0) > 0 && (arrived.hostNetAmount ?? 0) < (arrived.hostArrivedAmount ?? 0) && Number(arrived.hostExchangeRate) > 0, { noted, currency: arrived.hostCurrency, arrived: arrived.hostArrivedAmount, net: arrived.hostNetAmount, rate: arrived.hostExchangeRate });
      // The exchange is Stripe's own sum: the $13.33 Maria paid, times the rate per dollar that was written down, is
      // what arrived, to a unit of rounding. (Arrived amounts are in the money's smallest unit: cents, or whole yen.)
      const byRate = 13.33 * Number(arrived.hostExchangeRate) * 10 ** placesOf(test.currency);
      check(`${country}, ${what}: what arrived is the dollars paid times Stripe's own exchange rate`, Math.abs((arrived.hostArrivedAmount ?? 0) - byRate) <= 1, { arrived: arrived.hostArrivedAmount, byRate, rate: arrived.hostExchangeRate });
      console.log(`      (${country}: 1 US dollar became ${arrived.hostExchangeRate} of ${test.currency})`);
      // The host's part of the arrival is the same share of it as the host's share is of the dollars (to a unit or two of rounding).
      const byShare = ((arrived.hostArrivedAmount ?? 0) * (charged.originalHostShareCents ?? 0)) / 1333;
      check(`${country}, ${what}: the host's part of it is the host's share of the payment`, Math.abs((arrived.hostNetAmount ?? 0) - byShare) <= 2, { net: arrived.hostNetAmount, byShare });
      check(`${country}, ${what}: asked a second time, nothing is written again`, (await noteHostSide(payment.id)) === false && (await reload(payment.id)).hostNetAmount === arrived.hostNetAmount);
      taken.push(payment.id);
    }
    /** The host's Stripe balance in the host's own money, and what the app wrote down for the calls that were taken. */
    const balances = async () => {
      const balance = await stripe().balance.retrieve({}, { stripeAccount: accountId });
      const inAccount = [...balance.available, ...balance.pending].filter((line) => line.currency === test.currency).reduce((sum, line) => sum + line.amount, 0);
      let written = 0;
      for (const id of taken) written += (await reload(id)).hostNetAmount ?? 0;
      return { inAccount, written };
    };
    const afterTakings = await balances();
    check(`${country}: the host's Stripe account holds exactly what the app wrote down for the calls that were taken`, afterTakings.inAccount === afterTakings.written && afterTakings.written > 0, afterTakings);

    // Piece 2d, first half: Stripe's own day for the money, and what the earnings page says while a share waits.
    {
      const first = await reload(taken[0]);
      const atStripeNow = await readHostSide(first.stripeChargeId!);
      const due = first.transferDueAt;
      const available = first.hostAvailableAt;
      check(`${country}: the day from which Stripe counts the money as available is written down beside the payment`, available !== null && atStripeNow?.availableAt.getTime() === available.getTime(), { written: available, stripe: atStripeNow?.availableAt });
      if (due && available && first.chargedAt) {
        console.log(`      (${country}: Stripe makes the money available ${Math.round((available.getTime() - first.chargedAt.getTime()) / (24 * 60 * MIN))} day(s) after the payment, in test mode)`);
        const later = new Date(Math.max(due.getTime(), available.getTime()));
        const mine = async (at: Date) => (await unsentEarnings(at, host.id)).find((share) => share.payment.id === first.id);
        const before = await mine(new Date(later.getTime() - MIN));
        const wanted = available.getTime() > due.getTime() ? "at_stripe" : "not_yet";
        check(`${country}: a minute before the later of the two waits is over, the share waits for ${wanted === "at_stripe" ? "Stripe" : `${APP_NAME}'s own rule`}`, before?.heldBack === wanted, before?.heldBack);
        const after = await mine(new Date(later.getTime() + MIN));
        check(`${country}: a minute after it, nothing holds the share back`, after !== undefined && after.heldBack === null, after?.heldBack);
        check(`${country}: the share is also shown in the host's own money, as the app wrote it down`, after?.own?.amount === first.hostNetAmount && after?.own?.currency === test.currency, after?.own);
      }
    }

    /** What Stripe has after a refund of this payment: the refund with its take-back from the host's account, and the fee. */
    const atStripeAfterRefund = async (paymentId: string) => {
      const row = await reload(paymentId);
      const charge = await stripe().charges.retrieve(row.stripeChargeId!, { expand: ["application_fee"] });
      const fee = charge.application_fee && typeof charge.application_fee === "object" ? charge.application_fee : null;
      const refunds = (await stripe().refunds.list({ charge: row.stripeChargeId!, limit: 10 })).data;
      return { row, refundedAtStripe: charge.amount_refunded, takenBack: refunds.length > 0 && refunds.every((one) => Boolean(one.transfer_reversal)), feeBack: fee?.amount_refunded ?? -1, feeNowInBooks: currentSplit(row).feeCents, shareNowInBooks: currentSplit(row).hostShareCents };
    };

    // A refund the usual way: $4.00 of the last call that was taken.
    const part = taken[taken.length - 1];
    const partBefore = await reload(part);
    const partRefund = randomUUID();
    check(`${country}: a refund of $4.00 before collecting is accepted`, (await refused(refundPayment({ paymentId: part, amountCents: 400, decidedBy: host.id, decidedAs: "host", reason: "check", requestId: partRefund }))) === null);
    const partAfter = await atStripeAfterRefund(part);
    check(`${country}: Maria got $4.00 back, and the host's part of it was taken out of the host's Stripe account`, partAfter.row.refundedCents === 400 && partAfter.refundedAtStripe === 400 && partAfter.takenBack, partAfter);
    check(`${country}: the fee was given back to the cent: what Stripe gave back is the fee at the taking less the fee now`, partAfter.feeBack === (partBefore.originalFeeCents ?? 0) - partAfter.feeNowInBooks && partAfter.feeBack > 0 && partAfter.row.hostSideRefundedCents === 400, { feeBack: partAfter.feeBack, feeBefore: partBefore.originalFeeCents, feeNow: partAfter.feeNowInBooks, done: partAfter.row.hostSideRefundedCents });
    const partByShare = ((partAfter.row.hostArrivedAmount ?? 0) * partAfter.shareNowInBooks) / 1333;
    check(`${country}: what is the host's of that payment, in the host's own money, is written anew`, (partAfter.row.hostNetAmount ?? 0) < (partBefore.hostNetAmount ?? 0) && Math.abs((partAfter.row.hostNetAmount ?? 0) - partByShare) <= 2, { before: partBefore.hostNetAmount, after: partAfter.row.hostNetAmount, partByShare });
    await settleHostSideAfterRefund(part);
    check(`${country}: asked again, nothing more is given back`, (await atStripeAfterRefund(part)).feeBack === partAfter.feeBack && (await reload(part)).hostNetAmount === partAfter.row.hostNetAmount);
    // (Part 3a.) While a refund's part in the host's account is not written down, the account is not judged: the
    // money that refund took out of it must not be read as "taken back" and kept back from other earnings.
    const { lookAtOwnAccount } = await import("../src/lib/payments/own-account-collect");
    const lookNow = () => lookAtOwnAccount({ hostId: host.id, account: accountId, currency: test.currency, country, own: 1, charge: 0 });
    await db.update(schema.payments).set({ hostSideRefundedCents: 0 }).where(eq(schema.payments.id, part));
    const lookBehind = await lookNow();
    await db.update(schema.payments).set({ hostSideRefundedCents: 400 }).where(eq(schema.payments.id, part));
    const lookSettled = await lookNow();
    check(`${country}: while a refund's part in the host's account is not written down yet, a collection waits; once it is, nothing is missing in the account`, lookBehind.no === "not_settled" && lookSettled.no !== "not_settled" && lookSettled.missing === 0, { lookBehind, lookSettled });

    // A refund whose answer was lost: written down, never sent, and then made by the helper's own repeat. The whole first call.
    const whole = taken[0];
    if (whole !== part) {
      const wholeRefund = randomUUID();
      const started = await db.transaction((tx) => startMoneyOperation(tx, refundPlan({ paymentId: whole, amountCents: 1333, decidedBy: host.id, decidedAs: "host", reason: "check" }, wholeRefund)));
      if (started === "already_done") throw new Error("The test refund could not be written down.");
      await reconcileOperations(new Date(Date.now() + 5 * MIN), { operationIds: [started.operationId] });
      const repeated = await atStripeAfterRefund(whole);
      check(`${country}: the helper's repeat of a refund also takes the host's part out of the host's Stripe account`, repeated.row.refundedCents === 1333 && repeated.refundedAtStripe === 1333 && repeated.takenBack, repeated);
      // (The helper's own step for this one payment. Its round over every waiting payment is not run here: a check
      // acts only on its own records.)
      await settleHostSideAfterRefund(whole);
      const settled = await atStripeAfterRefund(whole);
      check(`${country}: after a refund of everything the whole fee is given back, and nothing of that payment is the host's`, settled.feeBack === (settled.row.originalFeeCents ?? -1) && settled.feeNowInBooks === 0 && settled.row.hostNetAmount === 0 && settled.row.hostSideRefundedCents === 1333, { feeBack: settled.feeBack, fee: settled.row.originalFeeCents, net: settled.row.hostNetAmount });
    }
    const afterRefunds = await balances();
    check(`${country}: after the refunds the host's Stripe account again holds exactly what the app wrote down`, afterRefunds.inAccount === afterRefunds.written, afterRefunds);

    // 3. Held and let go.
    const let_go = await heldCall(host, customer, "pm_card_visa");
    await releasePayment({ paymentId: let_go.payment.id, note: "check: the hold is let go" });
    const closed = await reload(let_go.payment.id);
    const gone = await stripe().paymentIntents.retrieve(let_go.payment.stripePaymentIntentId!);
    check(`${country}: a hold that is let go is cancelled at Stripe, and nothing is charged`, closed.status === "closed_uncharged" && gone.status === "canceled" && closed.hostNetAmount === null, { status: closed.status, stripe: gone.status });

    const afterLetGo = await balances();
    check(`${country}: the hold that was let go left nothing in the host's Stripe account`, afterLetGo.inAccount === afterRefunds.inAccount, afterLetGo);
    // Piece 2d, second half: "Collect earnings" is one payment from the host's own Stripe account to the host's bank.
    const DAY = 24 * 60 * MIN;
    const inAccount = async () => {
      const balance = await stripe().balance.retrieve({}, { stripeAccount: accountId });
      const of = (lines: Array<{ amount: number; currency: string }>) => lines.filter((line) => line.currency === test.currency).reduce((sum, line) => sum + line.amount, 0);
      return { available: of(balance.available), pending: of(balance.pending) };
    };
    const payoutsOf = async (collectionId: string) => (await stripe().payouts.list({ limit: 20 }, { stripeAccount: accountId })).data.filter((one) => one.metadata?.collectionId === collectionId);
    const collectionRow = async (id: string) => (await db.select().from(schema.collections).where(eq(schema.collections.id, id)))[0];
    /** A call paid with Stripe's test card whose money is available at once, taken, and what arrived written down. */
    const quickCall = async (): Promise<string> => {
      const { call, payment, startsAt } = await heldCall(host, customer, "pm_card_bypassPending");
      await take(call.id, startsAt, host.id, customer.id);
      for (let i = 0; i < 10 && !(await noteHostSide(payment.id)); i++) await new Promise((resolve) => setTimeout(resolve, 1500));
      return payment.id;
    };

    // Stripe has not made the money of the calls so far available (it does after some days). With the app's own two
    // waits over, a press is refused before anything is accepted: nothing is taken.
    const early = randomUUID();
    const earlyAnswer = await refused(collectEarnings({ collectionId: early, hostId: host.id, startedBy: host.id, now: new Date(Date.now() + 8 * DAY) }));
    check(`${country}: while Stripe has not made the money available, "Collect earnings" is refused and nothing is accepted`, /Stripe has not made all of this money available yet/.test(earlyAnswer ?? "") && (await collectionRow(early)) === undefined, earlyAnswer);

    // Two calls whose money Stripe makes available at once. Two days on they are ready, and the earlier calls still wait for Stripe.
    const first = await quickCall();
    const second = await quickCall();
    const clock = new Date(Date.now() + 2 * DAY);
    const readyNow = (await unsentEarnings(clock, host.id)).filter((share) => share.heldBack === null);
    check(`${country}: two days on, the two new calls are ready and nothing else is`, readyNow.length === 2 && readyNow.every((share) => [first, second].includes(share.payment.id)), readyNow.map((share) => share.payment.id));
    const { wouldCollect } = await import("../src/lib/payments/collect");
    const { inOwnMoney, ownMoneyText } = await import("../src/lib/payments/own-money");
    // (For part 3a, further down.)
    const would = wouldCollect(readyNow);
    const before = await inAccount();
    const ownBefore = ((await reload(first)).hostNetAmount ?? 0) + ((await reload(second)).hostNetAmount ?? 0);
    const collectionId = randomUUID();
    const pressed = await refused(collectEarnings({ collectionId, hostId: host.id, startedBy: host.id, now: clock }));
    const made = await collectionRow(collectionId);
    const paid = await payoutsOf(collectionId);
    const carrier = [await reload(first), await reload(second)].find((row) => (row.payoutFeeCents ?? 0) > 0);
    const chargeOwn = carrier ? inOwnMoney(25, { chargedCents: carrier.chargedCents!, arrivedAmount: carrier.hostArrivedAmount! }) : -1;
    check(`${country}: "Collect earnings" is accepted`, pressed === null && made !== undefined, pressed);
    check(`${country}: the 25-cent payout fee was taken from the host's Stripe account in the host's own money (${ownMoneyText({ amount: chargeOwn, currency: test.currency })})`, made?.ownFeeAmount === chargeOwn && chargeOwn > 0, { taken: made?.ownFeeAmount, chargeOwn });
    check(`${country}: Stripe made one payment to the host's bank, for the two shares less the charge, in ${test.currency}`, paid.length === 1 && paid[0].amount === ownBefore - chargeOwn && paid[0].currency === test.currency && made?.stripePayoutId === paid[0].id && made?.ownAmount === paid[0].amount, { payouts: paid.map((one) => one.amount), ownBefore, chargeOwn, written: made?.ownAmount });
    check(`${country}: that is the amount the page named beside the button beforehand`, would?.own?.paid.amount === paid[0]?.amount && would?.own?.fee.amount === chargeOwn, would?.own);
    const after = await inAccount();
    check(`${country}: exactly that much left the host's Stripe account, and what is still there is the money of the calls not collected`, before.available + before.pending - (after.available + after.pending) === ownBefore, { before, after, ownBefore });
    const sent = [await reload(first), await reload(second)];
    const sharesInBooks = sent.reduce((sum, row) => sum + currentSplit(row).hostShareCents, 0);
    check(`${country}: in the books both shares are sent, $0.25 of them as the payout fee`, sent.every((row) => row.transferStatus === "sent" && row.stripeTransferId === null) && sent.reduce((sum, row) => sum + (row.transferCents ?? 0), 0) === sharesInBooks - 25 && sent.reduce((sum, row) => sum + (row.payoutFeeCents ?? 0), 0) === 25, sent.map((row) => ({ status: row.transferStatus, sent: row.transferCents, charge: row.payoutFeeCents })));
    check(`${country}: the books carry the same`, (await ledger(first, "host_transfer")) + (await ledger(second, "host_transfer")) === -(sharesInBooks - 25) && (await ledger(first, "payout_fee")) + (await ledger(second, "payout_fee")) === 25);
    await collectEarnings({ collectionId, hostId: host.id, startedBy: host.id, now: clock });
    check(`${country}: the same press arriving twice pays nothing a second time`, (await payoutsOf(collectionId)).length === 1 && (await inAccount()).available === after.available);

    // A collection whose sending never began, as by a server that died: the helper pays it, once.
    const third = await quickCall();
    const { acceptCollection } = await import("../src/lib/payments/collect");
    const later = new Date(clock.getTime() + 25 * 60 * MIN);
    const lost = randomUUID();
    const accepted = await acceptCollection({ collectionId: lost, hostId: host.id, startedBy: host.id, now: later });
    check(`${country}: a second collection a day later is accepted, for the third call only`, accepted.started.length === 1 && accepted.started[0].paymentId === third && (await payoutsOf(lost)).length === 0, accepted.started.map((one) => one.paymentId));
    await reconcileOperations(new Date(Date.now() + 5 * MIN), { operationIds: accepted.started.map((one) => one.operationId) });
    const thirdNow = await reload(third);
    const lostPaid = await payoutsOf(lost);
    check(`${country}: the helper's repeat makes the payment to the bank, for what is the host's of that call after the charge`, lostPaid.length === 1 && lostPaid[0].amount === thirdNow.hostNetAmount && thirdNow.transferStatus === "sent" && (await collectionRow(lost))?.stripePayoutId === lostPaid[0].id, { payouts: lostPaid.map((one) => one.amount), own: thirdNow.hostNetAmount, status: thirdNow.transferStatus });
    await reconcileOperations(new Date(Date.now() + 5 * MIN), { operationIds: accepted.started.map((one) => one.operationId) });
    check(`${country}: asked again, the helper pays nothing more`, (await payoutsOf(lost)).length === 1);
    // Where Stripe pays a bank no less than a whole pound (Gibraltar): a collection that would come to less is
    // refused before anything is accepted, so the charge is never taken for a payment Stripe would then refuse.
    if (smallestPayoutOf(country) > 1) {
      const small = await quickCall();
      await refundPayment({ paymentId: small, amountCents: 1250, decidedBy: host.id, decidedAs: "host", reason: "check", requestId: randomUUID() });
      await settleHostSideAfterRefund(small);
      const smallId = randomUUID();
      const answer = await refused(collectEarnings({ collectionId: smallId, hostId: host.id, startedBy: host.id, now: new Date(later.getTime() + 25 * 60 * MIN) }));
      check(`${country}: a collection that would pay the bank less than Stripe's smallest amount there is refused, and nothing is accepted or taken`, /smallest amount Stripe pays to a bank/.test(answer ?? "") && (await collectionRow(smallId)) === undefined && (await reload(small)).transferStatus !== "sent", { answer, own: (await reload(small)).hostNetAmount });
    }
    // Piece 2e: once a share has waited 75 days in the host's own Stripe account, the app has what is ready paid to
    // the bank by itself, less the usual charge, and tells the host.
    const { collectUncollected, followUpUncollected } = await import("../src/lib/payments/uncollected");
    const triesOf = () => db.select().from(schema.uncollectedTries).where(eq(schema.uncollectedTries.hostId, host.id));
    const fourth = await quickCall();
    const paidAt = (await reload(fourth)).chargedAt!;
    // (This check's clock runs ahead of Stripe's: the money Stripe really still keeps pending stays "not available".)
    const pending: string[] = [];
    for (const share of await unsentEarnings(later, host.id)) {
      if (!share.payment.hostAvailableAt || share.payment.hostAvailableAt.getTime() <= Date.now() + 60 * MIN) continue;
      pending.push(share.payment.id);
      await db.update(schema.payments).set({ hostAvailableAt: new Date(paidAt.getTime() + 200 * DAY) }).where(eq(schema.payments.id, share.payment.id));
    }
    const day74 = new Date(paidAt.getTime() + 74 * DAY);
    await collectUncollected(day74, { hostIds: [host.id] });
    check(`${country}: 74 days after the newest payment the app starts nothing by itself`, (await triesOf()).length === 0 && (await reload(fourth)).transferStatus !== "sent");
    // An old payment that is stuck (here: one Stripe still keeps pending, made to look 100 days older) does not start
    // a collection of the host's other earnings: the app tries, and sends nothing.
    if (pending.length > 0) {
      const stuck = await reload(pending[0]);
      await db.update(schema.payments).set({ chargedAt: new Date(paidAt.getTime() - 100 * DAY) }).where(eq(schema.payments.id, stuck.id));
      await collectUncollected(new Date(day74.getTime() + MIN), { hostIds: [host.id] });
      const stuckTries = await triesOf();
      check(
        `${country}: an old payment that is held back does not start a collection of the newer earnings`,
        stuckTries.length === 1 && stuckTries[0].outcome === "nothing" && (await payoutsOf(stuckTries[0].id)).length === 0 && (await reload(fourth)).transferStatus !== "sent",
        stuckTries.map((one) => [one.outcome, one.reason]),
      );
      await db.update(schema.payments).set({ chargedAt: stuck.chargedAt }).where(eq(schema.payments.id, stuck.id));
    }
    const day76 = new Date(paidAt.getTime() + 76 * DAY);
    let readyOwn = 0;
    const readyIds: string[] = [];
    for (const share of (await unsentEarnings(day76, host.id)).filter((one) => one.heldBack === null)) {
      readyOwn += (await reload(share.payment.id)).hostNetAmount ?? 0;
      readyIds.push(share.payment.id);
    }
    const beforeSend = await inAccount();
    await collectUncollected(day76, { hostIds: [host.id] });
    const tries = (await triesOf()).filter((one) => one.outcome !== "nothing");
    const byItself = tries[0] ? await payoutsOf(tries[0].id) : [];
    const fourthNow = await reload(fourth);
    // (The founder's decision of 4 December 2026: this send takes the usual charge, like every collection.)
    const sentBySend = tries[0] ? await collectionRow(tries[0].id) : undefined;
    const chargeOwn76 = sentBySend?.ownFeeAmount ?? 0;
    let chargeInBooks76 = 0;
    for (const id of readyIds) chargeInBooks76 += (await reload(id)).payoutFeeCents ?? 0;
    check(
      `${country}: after 76 days the app has everything that is ready paid to the bank, in one payment, less the usual 25-cent payout fee`,
      tries.length === 1 && tries[0].outcome === "collected" && byItself.length === 1 && chargeOwn76 > 0 && byItself[0].amount === readyOwn - chargeOwn76 && sentBySend?.ownAmount === byItself[0].amount && fourthNow.transferStatus === "sent" && chargeInBooks76 === 25 && sentBySend?.startedAs === "helper" && beforeSend.available - (await inAccount()).available === readyOwn,
      { tries: tries.map((one) => [one.outcome, one.reason]), payouts: byItself.map((one) => one.amount), readyOwn, chargeOwn76, chargeInBooks76, status: fourthNow.transferStatus },
    );
    await followUpUncollected(new Date(day76.getTime() + 5 * MIN), { hostIds: [host.id] });
    const [toldHost] = await db.select().from(schema.messages).where(and(eq(schema.messages.userId, host.id), sql`${schema.messages.key} like 'uncollected:%'`));
    check(
      `${country}: the host is told why, and what was paid, in the host's own money`,
      Boolean(toldHost) && toldHost.body.includes("had waited in your Stripe account for 75 days") && toldHost.body.includes("less the usual payout fee.") && toldHost.body.includes(`Paid to your bank from your own Stripe account: ${ownMoneyText({ amount: readyOwn - chargeOwn76, currency: test.currency })}.`) && toldHost.body.includes("The payout fee that was taken: US$0.25.") && !/US dollars|payout account/.test(toldHost.body),
      toldHost?.body,
    );
    await collectUncollected(new Date(day76.getTime() + 60 * MIN), { hostIds: [host.id] });
    check(`${country}: an hour later nothing more is started or paid`, (await triesOf()).filter((one) => one.outcome !== "nothing").length === 1 && (await payoutsOf(tries[0]?.id ?? "")).length === 1);
    // Part 3a: Connect refunds a customer after the host has collected. Connect pays the refund alone; the host gets
    // the notice; 14 days after it arrived the amount is taken back out of the host's own Stripe account, in the
    // host's own money; and the host's next collection first fills what is then missing in that account.
    const { takeBackPass } = await import("../src/lib/disputes/takeback");
    const collected = [await reload(first), await reload(second)];
    const wholeShare = collected.find((row) => (row.payoutFeeCents ?? 0) === 0)!;
    await db.insert(schema.agreementAcceptances).values({ userId: host.id, document: "host-agreement", version: published.version, occasion: "host_application", acceptedAt: new Date(wholeShare.chargedAt!.getTime() - 60 * MIN) });
    const beforeRefund = await inAccount();
    const refundId = randomUUID();
    await refundPayment({ paymentId: wholeShare.id, amountCents: wholeShare.chargedCents!, decidedBy: admin.id, decidedAs: "admin", reason: `A check: refunded by ${APP_NAME} after the host had collected.`, afterCollection: true, requestId: refundId });
    await settleHostSideAfterRefund(wholeShare.id);
    const [refunded] = await db.select().from(schema.refunds).where(eq(schema.refunds.paymentId, wholeShare.id));
    const afterRefund = await inAccount();
    check(
      `${country}: Connect refunds the customer after the host collected, alone: nothing moves in the host's Stripe account that day`,
      refunded?.status === "done" && refunded.afterCollection === true && refunded.hostOwesCents === wholeShare.transferCents && afterRefund.available === beforeRefund.available && afterRefund.pending === beforeRefund.pending && (await reload(wholeShare.id)).hostNetAmount === wholeShare.hostNetAmount,
      { status: refunded?.status, owes: refunded?.hostOwesCents, sent: wholeShare.transferCents, beforeRefund, afterRefund },
    );
    const only = { disputeIds: [], refundIds: [refunded.id] };
    await takeBackPass(new Date(), only);
    const debtOf = async () => (await db.select().from(schema.hostDebts).where(eq(schema.hostDebts.refundId, refunded.id)))[0];
    const told = await debtOf();
    const [notice] = told ? await db.select().from(schema.messages).where(and(eq(schema.messages.userId, host.id), sql`${schema.messages.key} like ${`takeback:${told.id}:%`}`)) : [];
    const aboutOwn = ownMoneyText({ amount: inOwnMoney(wholeShare.transferCents!, { chargedCents: wholeShare.chargedCents!, arrivedAmount: wholeShare.hostArrivedAmount! }), currency: test.currency });
    check(
      `${country}: the host gets the notice, for what was sent for that call, in US dollars and about what that is in the host's own money`,
      told?.status === "told" && told.amountCents === wholeShare.transferCents && Boolean(notice?.body.includes(`(about ${aboutOwn})`)),
      { status: told?.status, amount: told?.amountCents, body: notice?.body?.slice(0, 400) },
    );
    // In the place of the sending service: the notice is reported as delivered, and the take-back gets its day.
    if (told?.noticeEmailId) await db.update(schema.emailOutbox).set({ status: "sent", sentAt: told.toldAt, deliveredAt: told.toldAt }).where(eq(schema.emailOutbox.id, told.noticeEmailId));
    await takeBackPass(new Date(0), only);
    const dated = await debtOf();
    await takeBackPass(new Date((dated?.dueAt?.getTime() ?? Date.now()) - DAY), only);
    check(`${country}: nothing is taken before the 14 days are over`, (await debtOf())?.status === "told" && (await inAccount()).available === afterRefund.available, (await debtOf())?.status);
    await takeBackPass(new Date((dated?.dueAt?.getTime() ?? Date.now()) + MIN), only);
    const debtTaken = await debtOf();
    const afterTake = await inAccount();
    const { transferId: wholeTransfer } = await (async () => {
      const charge = await stripe().charges.retrieve(wholeShare.stripeChargeId!, { expand: ["transfer"] });
      return { transferId: typeof charge.transfer === "string" ? charge.transfer : charge.transfer!.id };
    })();
    const reversals = (await stripe().transfers.listReversals(wholeTransfer, { limit: 100 })).data.filter((one) => one.metadata?.debtId === debtTaken?.id);
    check(
      `${country}: after the 14 days exactly what the host's bank got for that call is taken back out of the host's Stripe account, in the host's own money`,
      debtTaken?.status === "taken" && reversals.length === 1 && reversals[0].amount === wholeShare.hostNetAmount && afterRefund.available - afterTake.available === wholeShare.hostNetAmount && (await reload(wholeShare.id)).hostNetAmount === 0 && (await ledger(wholeShare.id, "host_takeback")) === wholeShare.transferCents,
      { status: debtTaken?.status, refusal: debtTaken?.refusal, reversals: reversals.map((one) => one.amount), own: wholeShare.hostNetAmount, afterRefund, afterTake },
    );
    await takeBackPass(new Date((dated?.dueAt?.getTime() ?? Date.now()) + 2 * DAY), only);
    check(`${country}: asked again, nothing more is taken`, (await stripe().transfers.listReversals(wholeTransfer, { limit: 100 })).data.filter((one) => one.metadata?.debtId === debtTaken?.id).length === 1 && (await inAccount()).available === afterTake.available);
    // The account now holds less than the earnings in it that are not collected. The next collection fills that first.
    const fifth = await quickCall();
    const sixth = await quickCall();
    const fillId = randomUUID();
    const fillAt = new Date(day76.getTime() + 3 * DAY);
    const fillWould = wouldCollect((await unsentEarnings(fillAt, host.id)).filter((one) => one.heldBack === null));
    await collectEarnings({ collectionId: fillId, hostId: host.id, startedBy: host.id, now: fillAt });
    const fill = await collectionRow(fillId);
    const fillPaid = await payoutsOf(fillId);
    const fillOwn = ((await reload(fifth)).hostNetAmount ?? 0) + ((await reload(sixth)).hostNetAmount ?? 0);
    check(
      `${country}: the host's next collection first fills what was taken back, and only the rest goes to the bank`,
      fill?.ownKeptAmount === wholeShare.hostNetAmount && fillPaid.length === 1 && fillPaid[0].amount === fillOwn - wholeShare.hostNetAmount! && fill.ownAmount === fillPaid[0].amount && fillWould?.own?.paid.amount === fillOwn && (await reload(fifth)).transferStatus === "sent" && (await reload(sixth)).transferStatus === "sent",
      { kept: fill?.ownKeptAmount, paid: fillPaid.map((one) => one.amount), fillOwn, taken: wholeShare.hostNetAmount },
    );
    // Part 3b: the customer's bank disputes a payment and the dispute is lost. Real disputes, with Stripe's own test
    // card; each is given up at Stripe, which loses it.
    const { handleStripeEvent } = await import("../src/lib/payments/stripe-events");
    const { lookAtOpenDisputes } = await import("../src/lib/disputes/record");
    const { applyTransferSent } = await import("../src/lib/payments/actions");
    const disputedCall = async (): Promise<{ paymentId: string; disputeId: string }> => {
      const { call, payment, startsAt } = await heldCall(host, customer, "pm_card_createDispute");
      await take(call.id, startsAt, host.id, customer.id);
      for (let i = 0; i < 10 && !(await noteHostSide(payment.id)); i++) await new Promise((resolve) => setTimeout(resolve, 1500));
      const intentId = (await reload(payment.id)).stripePaymentIntentId!;
      let found: string[] = [];
      for (let i = 0; i < 30 && found.length === 0; i++) {
        found = (await stripe().disputes.list({ payment_intent: intentId, limit: 10 })).data.map((dispute) => dispute.id);
        if (found.length === 0) await new Promise((resolve) => setTimeout(resolve, 2000));
      }
      if (found.length === 0) throw new Error(`${country}: Stripe opened no dispute on the test charge.`);
      return { paymentId: payment.id, disputeId: found[0] };
    };
    let looks = 0;
    const lose = async (disputeId: string) => {
      const about = (type: string) => ({ type, data: { object: { id: disputeId } } }) as never;
      await handleStripeEvent(about("charge.dispute.created"));
      await stripe().disputes.close(disputeId);
      await handleStripeEvent(about("charge.dispute.closed"));
      await lookAtOpenDisputes(new Date(Date.now() + 120_000 * ++looks), { disputeIds: [disputeId] });
      return (await db.select().from(schema.disputes).where(eq(schema.disputes.id, disputeId)))[0];
    };
    const debtOfDispute = async (disputeId: string) => (await db.select().from(schema.hostDebts).where(eq(schema.hostDebts.disputeId, disputeId)))[0];
    const transferOf = async (paymentId: string) => {
      const charge = await stripe().charges.retrieve((await reload(paymentId)).stripeChargeId!, { expand: ["transfer"] });
      return typeof charge.transfer === "string" ? charge.transfer : charge.transfer!.id;
    };
    const reversalsFor = async (paymentId: string, disputeId: string) => (await stripe().transfers.listReversals(await transferOf(paymentId), { limit: 100 })).data.filter((one) => one.metadata?.disputeId === disputeId || one.metadata?.debtId !== undefined);

    // (1) Lost while the host has not collected: the host's part is still in the host's Stripe account, and is taken
    // back out of it at once, without the notice and the 14 days.
    const early3b = await disputedCall();
    const earlyLost = await lose(early3b.disputeId);
    const earlyShare = await reload(early3b.paymentId);
    const beforeAtOnce = await inAccount();
    await takeBackPass(new Date(), { disputeIds: [early3b.disputeId] });
    const atOnce = await debtOfDispute(early3b.disputeId);
    const afterAtOnce = await inAccount();
    const atOnceReversals = await reversalsFor(early3b.paymentId, early3b.disputeId);
    const [atOnceTold] = atOnce ? await db.select().from(schema.messages).where(and(eq(schema.messages.userId, host.id), sql`${schema.messages.key} like ${`takeback:${atOnce.id}:taken-at-once:%`}`)) : [];
    check(
      `${country}: a dispute lost before the host collected: the host's part is taken back out of the host's Stripe account at once, in the host's own money, and the host is told`,
      earlyLost?.outcome === "lost" &&
        atOnce?.status === "taken" &&
        atOnce.amountCents === currentSplit(earlyShare).hostShareCents &&
        atOnceReversals.length === 1 &&
        atOnceReversals[0].amount === earlyShare.hostNetAmount &&
        beforeAtOnce.available + beforeAtOnce.pending - (afterAtOnce.available + afterAtOnce.pending) === earlyShare.hostNetAmount &&
        (await reload(early3b.paymentId)).hostNetAmount === 0 &&
        (await ledger(early3b.paymentId, "host_takeback")) === atOnce.amountCents &&
        Boolean(atOnceTold?.body.includes("back out of your Stripe account")),
      { outcome: earlyLost?.outcome, status: atOnce?.status, amount: atOnce?.amountCents, reversals: atOnceReversals.map((one) => one.amount), own: earlyShare.hostNetAmount, beforeAtOnce, afterAtOnce, told: atOnceTold?.body?.slice(0, 200) },
    );
    await takeBackPass(new Date(Date.now() + DAY), { disputeIds: [early3b.disputeId] });
    check(`${country}: asked again, nothing more is taken for that dispute`, (await reversalsFor(early3b.paymentId, early3b.disputeId)).length === 1 && (await db.select().from(schema.hostDebts).where(eq(schema.hostDebts.disputeId, early3b.disputeId))).length === 1);

    // (2) Lost after the host collected: the same notice and 14 days as for a refund (part 3a), then taken back.
    // A stand-in, and only this: the share is written down as collected by this script (the collecting itself is
    // checked above; Stripe's dispute card does not make its money available at once, so a real collection of it
    // would be refused).
    const late3b = await disputedCall();
    const lateBefore = await reload(late3b.paymentId);
    await db.transaction((tx) => applyTransferSent(lateBefore, { amountCents: currentSplit(lateBefore).hostShareCents, payoutFeeCents: 0, destination: accountId, group: lateBefore.callId! }, null, tx, "stand-in"));
    const lateShare = await reload(late3b.paymentId);
    const lateLost = await lose(late3b.disputeId);
    const lateOnly = { disputeIds: [late3b.disputeId] };
    await takeBackPass(new Date(), lateOnly);
    const lateTold = await debtOfDispute(late3b.disputeId);
    const [lateNotice] = lateTold ? await db.select().from(schema.messages).where(and(eq(schema.messages.userId, host.id), sql`${schema.messages.key} like ${`takeback:${lateTold.id}:owed:%`}`)) : [];
    const lateAbout = ownMoneyText({ amount: inOwnMoney(lateShare.transferCents!, { chargedCents: lateShare.chargedCents!, arrivedAmount: lateShare.hostArrivedAmount! }), currency: test.currency });
    const beforeLate = await inAccount();
    check(
      `${country}: a dispute lost after the host collected: the host gets the notice (in US dollars, and about what that is in the host's money), and nothing is taken yet`,
      lateLost?.outcome === "lost" && lateShare.transferStatus === "sent" && lateTold?.status === "told" && lateTold.amountCents === lateShare.transferCents && Boolean(lateNotice?.body.includes(`(about ${lateAbout})`)) && (await reversalsFor(late3b.paymentId, late3b.disputeId)).length === 0,
      { outcome: lateLost?.outcome, sent: lateShare.transferStatus, status: lateTold?.status, amount: lateTold?.amountCents, cents: lateShare.transferCents, body: lateNotice?.body?.slice(0, 300) },
    );
    if (lateTold?.noticeEmailId) await db.update(schema.emailOutbox).set({ status: "sent", sentAt: lateTold.toldAt, deliveredAt: lateTold.toldAt }).where(eq(schema.emailOutbox.id, lateTold.noticeEmailId));
    await takeBackPass(new Date(0), lateOnly);
    const lateDated = await debtOfDispute(late3b.disputeId);
    await takeBackPass(new Date((lateDated?.dueAt?.getTime() ?? Date.now()) - DAY), lateOnly);
    const lateEarly = await debtOfDispute(late3b.disputeId);
    await takeBackPass(new Date((lateDated?.dueAt?.getTime() ?? Date.now()) + MIN), lateOnly);
    const lateTaken = await debtOfDispute(late3b.disputeId);
    const afterLate = await inAccount();
    const lateReversals = await reversalsFor(late3b.paymentId, late3b.disputeId);
    check(
      `${country}: nothing is taken before the 14 days are over; after them exactly the host's part of that payment is taken back, in the host's own money`,
      lateEarly?.status === "told" && lateTaken?.status === "taken" && lateReversals.length === 1 && lateReversals[0].amount === lateShare.hostNetAmount && beforeLate.available + beforeLate.pending - (afterLate.available + afterLate.pending) === lateShare.hostNetAmount && (await reload(late3b.paymentId)).hostNetAmount === 0,
      { early: lateEarly?.status, status: lateTaken?.status, refusal: lateTaken?.refusal, reversals: lateReversals.map((one) => one.amount), own: lateShare.hostNetAmount, beforeLate, afterLate },
    );
    // Part 3c: the host's bank sends a payment back. Tried in Australia only, with Stripe's own test bank number
    // for "this account does not exist" (docs.stripe.com/connect/testing, "Bank numbers").
    if (country === "AU") {
      const { lookAtOwnPayouts } = await import("../src/lib/payments/own-account-came-back");
      const bank = (account_number: string) =>
        stripe().accounts.createExternalAccount(accountId, { external_account: { object: "bank_account", country, currency: test.currency, routing_number: test.bank.routing_number, account_number } as never, default_for_currency: true });
      await bank("111111116");
      const seventh = await quickCall();
      const eighth = await quickCall();
      const backId = randomUUID();
      const backAt = new Date(fillAt.getTime() + 3 * DAY);
      await collectEarnings({ collectionId: backId, hostId: host.id, startedBy: host.id, now: backAt });
      const sentBack = await collectionRow(backId);
      const firstPayout = sentBack?.stripePayoutId ?? "";
      // Stripe turns the test payment to "failed" by itself, a little later.
      let status = "";
      for (let i = 0; i < 90 && status !== "failed"; i++) {
        status = (await stripe().payouts.retrieve(firstPayout, {}, { stripeAccount: accountId })).status;
        if (status !== "failed") await new Promise((resolve) => setTimeout(resolve, 2000));
      }
      const onlyThis = { collectionIds: [backId] };
      await lookAtOwnPayouts(backAt, onlyThis);
      const seen = await collectionRow(backId);
      const [toldBack] = await db.select().from(schema.messages).where(and(eq(schema.messages.userId, host.id), sql`${schema.messages.key} like ${`collection:${backId}:came-back:%`}`));
      check(
        `${country}: the bank sends the payment back: the helper's look writes it down and the host is told, in the host's own money; the shares stay as sent`,
        firstPayout.startsWith("po_") && status === "failed" && seen?.ownCameBackAt !== null && seen?.ownCameBackAt !== undefined && seen.stripePayoutId === firstPayout && seen.ownTries === 0 && Boolean(toldBack?.body.includes(ownMoneyText({ amount: seen.ownAmount!, currency: test.currency }))) && (await reload(seventh)).transferStatus === "sent" && (await reload(eighth)).transferStatus === "sent",
        { firstPayout, status, cameBack: seen?.ownCameBackAt, why: seen?.ownCameBackWhy, told: toldBack?.body?.slice(0, 160) },
      );
      const { last: shownBack } = (await (await import("../src/lib/payments/collect")).lastCollectionOf(host.id)) ?? { last: null };
      check(`${country}: the earnings page says that the bank sent it back`, shownBack?.cameBack === true, shownBack);
      await lookAtOwnPayouts(new Date(backAt.getTime() + 60 * MIN), onlyThis);
      check(`${country}: an hour later nothing is tried: the host gets a day to put the bank details right`, (await collectionRow(backId))?.stripePayoutId === firstPayout && (await payoutsOf(backId)).length === 1);
      // The bank details are still wrong: the next day's payment is made, for the same amount, and comes back too.
      const HOUR = 60 * MIN;
      const waitFailed = async (payoutId: string) => {
        let now = "";
        for (let i = 0; i < 90 && now !== "failed"; i++) {
          now = (await stripe().payouts.retrieve(payoutId, {}, { stripeAccount: accountId })).status;
          if (now !== "failed") await new Promise((resolve) => setTimeout(resolve, 2000));
        }
        return now;
      };
      await lookAtOwnPayouts(new Date(backAt.getTime() + 25 * HOUR), onlyThis);
      const again = await collectionRow(backId);
      const secondPayout = again?.stripePayoutId ?? "";
      const twoPayouts = await payoutsOf(backId);
      check(
        `${country}: a day later the same amount is paid again, once`,
        secondPayout !== firstPayout && secondPayout.startsWith("po_") && again?.ownTries === 1 && again.ownCameBackAt === null && again.ownAmount === seen?.ownAmount && twoPayouts.length === 2 && twoPayouts.every((one) => one.amount === seen?.ownAmount),
        { payout: secondPayout, tries: again?.ownTries, cameBack: again?.ownCameBackAt, payouts: twoPayouts.map((one) => `${one.id} ${one.status} ${one.amount}`) },
      );
      const secondStatus = await waitFailed(secondPayout);
      await lookAtOwnPayouts(new Date(backAt.getTime() + 50 * HOUR), onlyThis);
      const seenTwice = await collectionRow(backId);
      const toldTwice = await db.select().from(schema.messages).where(and(eq(schema.messages.userId, host.id), sql`${schema.messages.key} like ${`collection:${backId}:came-back:%`}`));
      check(
        `${country}: that payment comes back too: written down again, and the host is told again`,
        secondStatus === "failed" && seenTwice?.ownCameBackAt !== null && seenTwice?.stripePayoutId === secondPayout && toldTwice.length === 2 && (await payoutsOf(backId)).length === 2,
        { secondStatus, cameBack: seenTwice?.ownCameBackAt, told: toldTwice.length },
      );
      // Meanwhile A$5.00 of the returned money is taken back out of the account. (A stand-in for a take-back after a
      // refund or a lost dispute: a reversal made by hand on the seventh call's own transfer.)
      const seventhRow = await reload(seventh);
      const seventhIntent = await stripe().paymentIntents.retrieve(seventhRow.stripePaymentIntentId!, { expand: ["latest_charge"] });
      const seventhCharge = typeof seventhIntent.latest_charge === "object" ? seventhIntent.latest_charge : null;
      const seventhTransfer = typeof seventhCharge?.transfer === "string" ? seventhCharge.transfer : (seventhCharge?.transfer?.id ?? "");
      await stripe().transfers.createReversal(seventhTransfer, { amount: 500, metadata: { what: "check: stand-in for a take-back" } });
      // The host puts the bank details right. The next day what is still there of the returned money is paid.
      await bank(test.bank.account_number);
      await lookAtOwnPayouts(new Date(backAt.getTime() + 75 * HOUR), onlyThis);
      const third = await collectionRow(backId);
      const threePayouts = await payoutsOf(backId);
      const { last: shownLess } = (await (await import("../src/lib/payments/collect")).lastCollectionOf(host.id)) ?? { last: null };
      check(
        `${country}: with the bank details put right, and A$5.00 of the returned money taken back meanwhile: the rest is paid, and the A$5.00 is written down as covering what was taken back`,
        Boolean(third?.stripePayoutId?.startsWith("po_")) && third?.stripePayoutId !== secondPayout && third?.ownTries === 2 && third.ownCameBackAt === null && third.ownAmount === seen!.ownAmount! - 500 && (third.ownKeptAmount ?? 0) === (seen!.ownKeptAmount ?? 0) + 500 && threePayouts.length === 3 && threePayouts.filter((one) => one.amount === seen!.ownAmount! - 500).length === 1 && shownLess?.cameBack === false && shownLess.paidOwn === ownMoneyText({ amount: seen!.ownAmount! - 500, currency: test.currency }) && shownLess.keptOwn !== null,
        { payout: third?.stripePayoutId, tries: third?.ownTries, amount: third?.ownAmount, kept: third?.ownKeptAmount, payouts: threePayouts.map((one) => `${one.id} ${one.status} ${one.amount}`), shown: shownLess },
      );
      await lookAtOwnPayouts(new Date(backAt.getTime() + 100 * HOUR), onlyThis);
      const settled = await collectionRow(backId);
      check(`${country}: looked at again a day later: it has not come back, and nothing more is paid`, settled?.stripePayoutId === third?.stripePayoutId && settled?.ownCameBackAt === null && settled?.ownTries === 2 && (await payoutsOf(backId)).length === 3);
    }
    const atEnd = await inAccount();
    let unsentOwn = 0;
    for (const share of await unsentEarnings(later, host.id)) unsentOwn += (await reload(share.payment.id)).hostNetAmount ?? 0;
    check(`${country}: at the end the host's Stripe account holds exactly the money of the calls that were not collected`, atEnd.available + atEnd.pending === unsentOwn, { atEnd, unsentOwn });

    // Part 4a: a tip. Its card payment is made in the host's own name, as a call's is: the whole tip lands in the
    // host's own Stripe account, and the payment fee goes to Connect.
    const { startTip } = await import("../src/lib/contributions/tip-start");
    const { payNow } = await import("../src/lib/contributions/start");
    const tipCharge = await import("../src/lib/contributions/charge");
    const { reachesHost, TIP_WORDING_VERSION, NO_TIP } = await import("../src/lib/contributions/tip-rules");
    const { tipTermsOfHost } = await import("../src/lib/contributions/tips");
    const { ContributionError } = await import("../src/lib/contributions/rules");
    // (A customer of their own: the customer of the calls above has lost bank disputes, and may start no new payment.)
    const giver = await person("customer", "Gina Test");
    /** A call that took place two days ago, with both there for twenty minutes: one a tip can be given for. */
    const hadCall = async (tipper: { id: string } = giver): Promise<string> => {
      const startsAt = new Date(Date.now() - 2 * DAY);
      const endsAt = new Date(startsAt.getTime() + 30 * MIN);
      const [call] = await db.insert(schema.calls).values({ hostId: host.id, customerId: tipper.id, startsAt, endsAt, roomName: `hostwaytip-${randomUUID()}`, pricePer15Cents: 0, closedAt: new Date(endsAt.getTime() + MIN) }).returning();
      callIds.push(call.id);
      const [booking] = await db.insert(schema.bookings).values({ hostId: host.id, customerId: tipper.id, startsAt, endsAt, lengthMinutes: 30, breakMinutes: 5, pricePer15Cents: 0, totalCents: 0, freeCancelMinutes: 0, stage: "accepted", requestKey: randomUUID(), callId: call.id }).returning({ id: schema.bookings.id });
      bookingIds.push(booking.id);
      for (const who of [host.id, tipper.id]) {
        const event = (type: string, minutes: number) => ({ provider: "livekit", providerEventId: `EV_${randomUUID()}`, callId: call.id, type, roomSessionId: "RM_hostwaytip", participantIdentity: who, participantSessionId: `PA_${who.slice(-6)}_${call.id.slice(0, 6)}`, providerTime: new Date(startsAt.getTime() + minutes * MIN), payload: "{}" });
        await db.insert(schema.attendanceEvents).values([event("participant_joined", 0), event("participant_left", 20)]);
      }
      return call.id;
    };
    const tipPayment = async (id: string) => (await db.select().from(schema.contributionPayments).where(eq(schema.contributionPayments.id, id)))[0];
    const tipRefused = (work: Promise<unknown>) => work.then(() => null, (error: unknown) => (error instanceof ContributionError ? error.message : Promise.reject(error)));

    const { terms: tipTerms, sellerCountry: tipSeller } = (await tipTermsOfHost(db, host.id))!;
    // The fee comes out of the tip (plans/117-tip-fee-out-of-the-tip.md): $5.00 is paid, and this reaches the host.
    const tipReaches = reachesHost(500, tipTerms);
    const tipBefore = await inAccount();
    const tipCall = await hadCall();
    const tip = await startTip({ customerId: giver.id, callId: tipCall, amount: "5.00", requestKey: randomUUID(), wordingVersion: TIP_WORDING_VERSION, now: new Date() });
    tipIds.push(tip.contributionId);
    const written = await tipPayment(tip.paymentId);
    check(
      `${country}: a tip of $5.00 is written down with the card cost of the host's country, and as a payment in the host's name`,
      tipSeller === country && written.sellerCountry === country && written.amountCents === 500 && tipReaches < 500 && (country !== "AU" || tipReaches === 452) && written.feePercentBps === tipTerms.percentBps && written.feeFixedCents === tipTerms.fixedCents,
      { amount: written.amountCents, reaches: tipReaches, usual: reachesHost(500), terms: tipTerms, seller: written.sellerCountry },
    );
    await payNow({ paymentId: tip.paymentId, contributorId: giver.id });
    const tipIntentId = (await tipPayment(tip.paymentId)).stripePaymentIntentId!;
    const tipIntent = await stripe().paymentIntents.retrieve(tipIntentId);
    const account = (value: unknown) => (typeof value === "string" ? value : ((value as { id?: string } | null)?.id ?? null));
    check(
      `${country}: its hold names the host's Stripe account as the seller and as where the money goes, and the payment fee as Connect's`,
      account(tipIntent.on_behalf_of) === accountId && account(tipIntent.transfer_data?.destination) === accountId && tipIntent.application_fee_amount === written.amountCents - tipReaches && tipIntent.amount === written.amountCents && tipIntent.currency === "usd",
      { onBehalfOf: tipIntent.on_behalf_of, destination: tipIntent.transfer_data?.destination, fee: tipIntent.application_fee_amount, amount: tipIntent.amount },
    );
    await stripe().paymentIntents.confirm(tipIntentId, { payment_method: "pm_card_bypassPending", return_url: RETURN });
    const tipHeld = await tipCharge.syncPayment(tip.paymentId, new Date());
    const tipWhileHeld = await inAccount();
    check(`${country}: the tip is held, and nothing is in the host's Stripe account for it yet`, tipHeld.status === "held" && tipWhileHeld.available + tipWhileHeld.pending === tipBefore.available + tipBefore.pending, { status: tipHeld.status });
    const tipTaken = await tipCharge.takePayment(tip.paymentId, tipHeld.takeAt!);
    const [tipShare] = await db.select().from(schema.payments).where(eq(schema.payments.contributionPaymentId, tip.paymentId));
    for (let i = 0; i < 10 && tipShare && !(await noteHostSide(tipShare.id)); i++) await new Promise((resolve) => setTimeout(resolve, 1500));
    const tipArrived = tipShare ? await reload(tipShare.id) : undefined;
    const tipAfter = await inAccount();
    const tipChargeAtStripe = await stripe().charges.retrieve(tipTaken.stripeChargeId!);
    check(
      `${country}: taken three days later: the host's share is the tip less the payment fee, as the page said, and it is in the host's own Stripe account in the host's own money`,
      tipTaken.status === "taken" && tipShare?.sellerCountry === country && tipShare.originalHostShareCents === tipReaches && tipShare.originalFeeCents === written.amountCents - tipReaches && tipChargeAtStripe.application_fee_amount === written.amountCents - tipReaches &&
        tipArrived?.hostCurrency === test.currency && (tipArrived.hostNetAmount ?? 0) > 0 && tipAfter.available + tipAfter.pending === tipBefore.available + tipBefore.pending + (tipArrived.hostNetAmount ?? 0),
      { status: tipTaken.status, share: tipShare?.originalHostShareCents, fee: tipShare?.originalFeeCents, feeAtStripe: tipChargeAtStripe.application_fee_amount, net: tipArrived?.hostNetAmount, currency: tipArrived?.hostCurrency, before: tipBefore, after: tipAfter },
    );
    // A tip waits seven days. Well after that, and after every collection above, "Collect earnings" pays it to the host's bank.
    const tipCollection = randomUUID();
    const tipDay = new Date(Date.now() + 120 * DAY);
    await collectEarnings({ collectionId: tipCollection, hostId: host.id, startedBy: host.id, now: tipDay });
    const tipCollected = await collectionRow(tipCollection);
    const tipSent = tipShare ? await reload(tipShare.id) : undefined;
    const tipPayouts = await payoutsOf(tipCollection);
    check(
      `${country}: "Collect earnings" pays the tip to the host's bank from the host's own Stripe account, less the payout fee`,
      tipSent?.transferStatus === "sent" && Boolean(tipCollected?.stripePayoutId?.startsWith("po_")) && tipPayouts.length === 1 && tipPayouts[0].amount === tipCollected?.ownAmount && (tipCollected?.ownAmount ?? 0) > 0 && (tipCollected?.ownAmount ?? 0) + (tipCollected?.ownFeeAmount ?? 0) + (tipCollected?.ownKeptAmount ?? 0) >= (tipArrived?.hostNetAmount ?? 0),
      { status: tipSent?.transferStatus, payout: tipCollected?.stripePayoutId, amount: tipCollected?.ownAmount, charge: tipCollected?.ownFeeAmount, kept: tipCollected?.ownKeptAmount, net: tipArrived?.hostNetAmount },
    );
    // Part 4b: the host gives a tip back before collecting it. The refund takes the money back out of the host's own
    // Stripe account, and the payment fee Connect no longer keeps goes back into it.
    const tipRefunds = await import("../src/lib/contributions/refund");
    const backBefore = await inAccount();
    const tipTwo = await startTip({ customerId: giver.id, callId: await hadCall(), amount: "5.00", requestKey: randomUUID(), wordingVersion: TIP_WORDING_VERSION, now: new Date() });
    tipIds.push(tipTwo.contributionId);
    await payNow({ paymentId: tipTwo.paymentId, contributorId: giver.id });
    await stripe().paymentIntents.confirm((await tipPayment(tipTwo.paymentId)).stripePaymentIntentId!, { payment_method: "pm_card_bypassPending", return_url: RETURN });
    const secondHeld = await tipCharge.syncPayment(tipTwo.paymentId, new Date());
    const secondTaken = await tipCharge.takePayment(tipTwo.paymentId, secondHeld.takeAt!);
    const [secondShare] = await db.select().from(schema.payments).where(eq(schema.payments.contributionPaymentId, tipTwo.paymentId));
    for (let i = 0; i < 10 && !(await noteHostSide(secondShare.id)); i++) await new Promise((resolve) => setTimeout(resolve, 1500));
    const secondNet = (await reload(secondShare.id)).hostNetAmount ?? 0;
    const secondPaid = secondTaken.amountCents;
    const giveBack = async (cents: number) => {
      const line = await tipRefunds.refundContribution({ paymentId: tipTwo.paymentId, amountCents: cents, by: "host", deciderId: host.id, reason: "check: the host gives it back", requestKey: randomUUID() });
      await tipRefunds.sendRefund(line.id);
      for (let i = 0; i < 10 && !(await settleHostSideAfterRefund(secondShare.id)); i++) await new Promise((resolve) => setTimeout(resolve, 1500));
      const [done] = await db.select().from(schema.contributionRefunds).where(eq(schema.contributionRefunds.id, line.id));
      return { line: done, atStripe: done.stripeRefundId ? await stripe().refunds.retrieve(done.stripeRefundId) : null };
    };
    const partBack = await giveBack(220);
    const afterPart = await reload(secondShare.id);
    const accountAfterPart = await inAccount();
    const feeAfterPart = await stripe().charges.retrieve(secondTaken.stripeChargeId!, { expand: ["application_fee"] });
    const feeBack = typeof feeAfterPart.application_fee === "object" ? (feeAfterPart.application_fee?.amount_refunded ?? null) : null;
    check(
      `${country}: $2.20 of the tip's payment given back before collecting: Stripe takes the host's part out of the host's account, the part of the fee Connect no longer keeps goes back into it, and the account holds what the books say`,
      secondNet > 0 && partBack.line.status === "done" && Boolean(partBack.atStripe?.transfer_reversal) && afterPart.refundedCents === 220 && afterPart.hostSideRefundedCents === 220 && currentSplit(afterPart).hostShareCents + currentSplit(afterPart).feeCents === secondPaid - 220 && feeBack === afterPart.originalFeeCents! - currentSplit(afterPart).feeCents && (country !== "AU" || (currentSplit(afterPart).hostShareCents === 253 && feeBack === 21)) &&
        (afterPart.hostNetAmount ?? 0) > 0 && (afterPart.hostNetAmount ?? 0) < secondNet && accountAfterPart.available + accountAfterPart.pending === backBefore.available + backBefore.pending + (afterPart.hostNetAmount ?? 0),
      { net: secondNet, netAfter: afterPart.hostNetAmount, refund: partBack.line.status, reversal: partBack.atStripe?.transfer_reversal, share: currentSplit(afterPart).hostShareCents, feeBack, before: backBefore, after: accountAfterPart },
    );
    const restBack = await giveBack(secondPaid - 220);
    const afterRest = await reload(secondShare.id);
    const accountAfterRest = await inAccount();
    // (Stripe turns each part into the host's money by itself, and rounds each time: after two parts the account can
    // be one of the smallest units off. The books say the same number as Stripe.)
    check(
      `${country}: the rest given back too: nothing of that tip is left in the host's account (to the cent Stripe's rounding allows), and nothing is owed to the host for it`,
      restBack.line.status === "done" && Boolean(restBack.atStripe?.transfer_reversal) && afterRest.refundedCents === secondPaid && Math.abs(afterRest.hostNetAmount ?? 99) <= 1 && afterRest.transferStatus === "not_owed" && accountAfterRest.available + accountAfterRest.pending === backBefore.available + backBefore.pending + (afterRest.hostNetAmount ?? 0),
      { refund: restBack.line.status, refunded: afterRest.refundedCents, net: afterRest.hostNetAmount, status: afterRest.transferStatus, before: backBefore, after: accountAfterRest },
    );

    // Part 4c (1): Connect gives a part of a tip back after the host collected it (the first tip above). Connect pays
    // the refund alone; the host gets the notice; 14 days after it arrived the host's part is taken back out of the
    // host's own Stripe account, in the host's own money. The same steps as for a call (part 3a).
    const lateTipBefore = await inAccount();
    const lateTipShare = await reload(tipShare.id);
    const lateTipLine = await tipRefunds.refundContribution({ paymentId: tip.paymentId, amountCents: 220, by: "founder", deciderId: admin.id, reason: `check: ${APP_NAME} gives it back after the host collected`, requestKey: randomUUID() });
    await tipRefunds.sendRefund(lateTipLine.id);
    await settleHostSideAfterRefund(tipShare.id);
    const [lateTipDone] = await db.select().from(schema.contributionRefunds).where(eq(schema.contributionRefunds.id, lateTipLine.id));
    const lateTipAtStripe = lateTipDone.stripeRefundId ? await stripe().refunds.retrieve(lateTipDone.stripeRefundId) : null;
    const [lateTipRow] = await db.select().from(schema.refunds).where(eq(schema.refunds.contributionRefundId, lateTipLine.id));
    const lateTipAfter = await inAccount();
    check(
      `${country}: Connect gives $2.20 of a collected tip back, alone: nothing moves in the host's Stripe account that day, and the host owes the host's part of it`,
      lateTipDone.status === "done" && lateTipAtStripe !== null && !lateTipAtStripe.transfer_reversal && lateTipRow?.afterCollection === true && lateTipRow.hostOwesCents > 0 && lateTipRow.hostOwesCents <= 220 && (country !== "AU" || lateTipRow.hostOwesCents === 199) &&
        lateTipAfter.available === lateTipBefore.available && lateTipAfter.pending === lateTipBefore.pending && (await reload(tipShare.id)).hostNetAmount === lateTipShare.hostNetAmount,
      { refund: lateTipDone.status, reversal: lateTipAtStripe?.transfer_reversal, owes: lateTipRow?.hostOwesCents, before: lateTipBefore, after: lateTipAfter },
    );
    const tipOnly = { disputeIds: [], refundIds: lateTipRow ? [lateTipRow.id] : [] };
    const tipDebt = async () => (lateTipRow ? (await db.select().from(schema.hostDebts).where(eq(schema.hostDebts.refundId, lateTipRow.id)))[0] : undefined);
    await takeBackPass(new Date(), tipOnly);
    const tipTold = await tipDebt();
    check(`${country}: the host gets the notice for that part of the tip`, tipTold?.status === "told" && tipTold.amountCents === lateTipRow?.hostOwesCents && tipTold.noticeEmailId !== null, { status: tipTold?.status, amount: tipTold?.amountCents });
    if (tipTold?.noticeEmailId) await db.update(schema.emailOutbox).set({ status: "sent", sentAt: tipTold.toldAt, deliveredAt: tipTold.toldAt }).where(eq(schema.emailOutbox.id, tipTold.noticeEmailId));
    await takeBackPass(new Date(0), tipOnly);
    const tipDated = await tipDebt();
    await takeBackPass(new Date((tipDated?.dueAt?.getTime() ?? Date.now()) - DAY), tipOnly);
    const tipEarly = await tipDebt();
    await takeBackPass(new Date((tipDated?.dueAt?.getTime() ?? Date.now()) + MIN), tipOnly);
    const tipDebtTaken = await tipDebt();
    const lateTipTaken = await inAccount();
    const tipReversals = (await stripe().transfers.listReversals(await transferOf(tipShare.id), { limit: 100 })).data.filter((one) => one.metadata?.debtId === tipDebtTaken?.id);
    const tipShareAfterTake = await reload(tipShare.id);
    check(
      `${country}: nothing is taken before the 14 days are over; after them the host's part of the refunded tip is taken back out of the host's Stripe account, in the host's own money`,
      tipEarly?.status === "told" && tipDebtTaken?.status === "taken" && tipReversals.length === 1 && tipReversals[0].amount > 0 && tipReversals[0].amount < (lateTipShare.hostNetAmount ?? 0) &&
        lateTipAfter.available + lateTipAfter.pending - (lateTipTaken.available + lateTipTaken.pending) === tipReversals[0].amount && tipShareAfterTake.hostNetAmount === (lateTipShare.hostNetAmount ?? 0) - tipReversals[0].amount,
      { early: tipEarly?.status, status: tipDebtTaken?.status, refusal: tipDebtTaken?.refusal, reversals: tipReversals.map((one) => one.amount), own: lateTipShare.hostNetAmount, ownAfter: tipShareAfterTake.hostNetAmount, before: lateTipAfter, after: lateTipTaken },
    );

    // Part 4c (2): the customer's bank disputes a tip, and the dispute is lost. Real disputes, with Stripe's own test
    // card. Each by a customer of their own: someone who has lost a bank dispute may start no new payment.
    const disputedTip = async (name: string): Promise<{ shareId: string; disputeId: string }> => {
      const tipper = await person("customer", name);
      const started = await startTip({ customerId: tipper.id, callId: await hadCall(tipper), amount: "5.00", requestKey: randomUUID(), wordingVersion: TIP_WORDING_VERSION, now: new Date() });
      tipIds.push(started.contributionId);
      await payNow({ paymentId: started.paymentId, contributorId: tipper.id });
      const intentId = (await tipPayment(started.paymentId)).stripePaymentIntentId!;
      await stripe().paymentIntents.confirm(intentId, { payment_method: "pm_card_createDispute", return_url: RETURN });
      const held = await tipCharge.syncPayment(started.paymentId, new Date());
      await tipCharge.takePayment(started.paymentId, held.takeAt!);
      const [share] = await db.select().from(schema.payments).where(eq(schema.payments.contributionPaymentId, started.paymentId));
      for (let i = 0; i < 10 && !(await noteHostSide(share.id)); i++) await new Promise((resolve) => setTimeout(resolve, 1500));
      let found: string[] = [];
      for (let i = 0; i < 30 && found.length === 0; i++) {
        found = (await stripe().disputes.list({ payment_intent: intentId, limit: 10 })).data.map((dispute) => dispute.id);
        if (found.length === 0) await new Promise((resolve) => setTimeout(resolve, 2000));
      }
      if (found.length === 0) throw new Error(`${country}: Stripe opened no dispute on the test tip.`);
      return { shareId: share.id, disputeId: found[0] };
    };
    // Lost while the host has not collected the tip: taken back out of the host's Stripe account at once.
    const earlyTip = await disputedTip("Dora Test");
    const earlyTipShare = await reload(earlyTip.shareId);
    const earlyTipLost = await lose(earlyTip.disputeId);
    // (A stand-in, and only this: a collection that has already paid the host's bank and has only not marked the
    // share as collected yet. Nothing is taken at once then: the money has gone to the bank.)
    const standIn = { collection: randomUUID(), operation: randomUUID() };
    await db.insert(schema.collections).values({ id: standIn.collection, hostId: host.id, startedBy: host.id, acceptedAt: new Date(), stripePayoutId: "po_standin" });
    await db.insert(schema.moneyOperations).values({ id: standIn.operation, paymentId: earlyTip.shareId, kind: "transfer", label: `standin:${standIn.operation}`, params: "{}" });
    await db.insert(schema.collectionItems).values({ collectionId: standIn.collection, paymentId: earlyTip.shareId, operationId: standIn.operation, amountCents: tipReaches, payoutFeeCents: 0 });
    await takeBackPass(new Date(), { disputeIds: [earlyTip.disputeId] });
    const heldOff = await debtOfDispute(earlyTip.disputeId);
    await db.delete(schema.collectionItems).where(eq(schema.collectionItems.collectionId, standIn.collection));
    await db.delete(schema.moneyOperations).where(eq(schema.moneyOperations.id, standIn.operation));
    await db.delete(schema.collections).where(eq(schema.collections.id, standIn.collection));
    check(`${country}: while a collection has paid the bank and has only not marked the tip as collected yet, nothing is taken at once`, heldOff === undefined && (await reversalsFor(earlyTip.shareId, earlyTip.disputeId)).length === 0, heldOff?.status);
    const earlyTipBefore = await inAccount();
    await takeBackPass(new Date(), { disputeIds: [earlyTip.disputeId] });
    const earlyTipDebt = await debtOfDispute(earlyTip.disputeId);
    const earlyTipReversals = await reversalsFor(earlyTip.shareId, earlyTip.disputeId);
    const earlyTipAfter = await inAccount();
    check(
      `${country}: a dispute over a tip, lost before the host collected it: the host's whole part of the tip is taken back out of the host's Stripe account at once, in the host's own money, and the host is told`,
      earlyTipLost?.outcome === "lost" && earlyTipLost.contributionPaymentId !== null && (earlyTipShare.hostNetAmount ?? 0) > 0 && earlyTipDebt?.status === "taken" && earlyTipDebt.amountCents === tipReaches && earlyTipReversals.length === 1 && earlyTipReversals[0].amount === earlyTipShare.hostNetAmount &&
        earlyTipBefore.available + earlyTipBefore.pending - (earlyTipAfter.available + earlyTipAfter.pending) === earlyTipShare.hostNetAmount && (await reload(earlyTip.shareId)).hostNetAmount === 0 &&
        (await db.select().from(schema.messages).where(and(eq(schema.messages.userId, host.id), sql`${schema.messages.key} like ${`takeback:${earlyTipDebt.id}:%`}`))).length === 1,
      { outcome: earlyTipLost?.outcome, status: earlyTipDebt?.status, amount: earlyTipDebt?.amountCents, reversals: earlyTipReversals.map((one) => one.amount), own: earlyTipShare.hostNetAmount, before: earlyTipBefore, after: earlyTipAfter },
    );
    await takeBackPass(new Date(Date.now() + DAY), { disputeIds: [earlyTip.disputeId] });
    check(`${country}: asked again, nothing more is taken for that tip`, (await reversalsFor(earlyTip.shareId, earlyTip.disputeId)).length === 1);
    const listedNow = (await unsentEarnings(new Date(), host.id)).map((one) => one.payment.id);
    check(`${country}: a payment whose whole part was taken back at once (that tip, and the call of part 3b) is no longer listed among the host's waiting earnings`, !listedNow.includes(earlyTip.shareId) && !listedNow.includes(early3b.paymentId), { tip: listedNow.includes(earlyTip.shareId), call: listedNow.includes(early3b.paymentId) });
    // Lost after the host collected the tip: the notice and the 14 days, then taken back. (A stand-in, as in part 3b:
    // the share is written down as collected by this script.)
    const lateTip = await disputedTip("Lena Test");
    const lateTipWas = await reload(lateTip.shareId);
    await db.transaction((tx) => applyTransferSent(lateTipWas, { amountCents: currentSplit(lateTipWas).hostShareCents, payoutFeeCents: 0, destination: accountId, group: lateTipWas.contributionPaymentId! }, null, tx, "stand-in"));
    const lateTipSent = await reload(lateTip.shareId);
    const lateTipLost = await lose(lateTip.disputeId);
    const lateTipOnly = { disputeIds: [lateTip.disputeId] };
    await takeBackPass(new Date(), lateTipOnly);
    const lateTipTold = await debtOfDispute(lateTip.disputeId);
    const beforeLateTip = await inAccount();
    check(
      `${country}: a dispute over a tip, lost after the host collected it: the host gets the notice for the host's whole part of the tip, and nothing is taken yet`,
      lateTipLost?.outcome === "lost" && lateTipSent.transferStatus === "sent" && lateTipTold?.status === "told" && lateTipTold.amountCents === tipReaches && (await reversalsFor(lateTip.shareId, lateTip.disputeId)).length === 0,
      { outcome: lateTipLost?.outcome, sent: lateTipSent.transferStatus, status: lateTipTold?.status, amount: lateTipTold?.amountCents },
    );
    if (lateTipTold?.noticeEmailId) await db.update(schema.emailOutbox).set({ status: "sent", sentAt: lateTipTold.toldAt, deliveredAt: lateTipTold.toldAt }).where(eq(schema.emailOutbox.id, lateTipTold.noticeEmailId));
    await takeBackPass(new Date(0), lateTipOnly);
    const lateTipDated = await debtOfDispute(lateTip.disputeId);
    await takeBackPass(new Date((lateTipDated?.dueAt?.getTime() ?? Date.now()) + MIN), lateTipOnly);
    const lateTipDebtTaken = await debtOfDispute(lateTip.disputeId);
    const afterLateTip = await inAccount();
    const lateTipReversals = await reversalsFor(lateTip.shareId, lateTip.disputeId);
    check(
      `${country}: after the 14 days the whole tip is taken back out of the host's Stripe account, in the host's own money`,
      lateTipDebtTaken?.status === "taken" && lateTipReversals.length === 1 && lateTipReversals[0].amount === lateTipSent.hostNetAmount && beforeLateTip.available + beforeLateTip.pending - (afterLateTip.available + afterLateTip.pending) === lateTipSent.hostNetAmount && (await reload(lateTip.shareId)).hostNetAmount === 0,
      { status: lateTipDebtTaken?.status, refusal: lateTipDebtTaken?.refusal, reversals: lateTipReversals.map((one) => one.amount), own: lateTipSent.hostNetAmount, before: beforeLateTip, after: afterLateTip },
    );

    // A host whose payout account is not ready has nowhere for a tip to go: none can be started.
    await db.update(schema.hostSettings).set({ payoutsReady: false }).where(eq(schema.hostSettings.userId, host.id));
    const notReady = await tipRefused(startTip({ customerId: giver.id, callId: await hadCall(), amount: "5.00", requestKey: randomUUID(), wordingVersion: TIP_WORDING_VERSION, now: new Date() }));
    await db.update(schema.hostSettings).set({ payoutsReady: true }).where(eq(schema.hostSettings.userId, host.id));
    check(`${country}: while the host's payout account is not ready, no tip can be started`, notReady === NO_TIP, notReady);

    // Part 5 is built (piece 5e took the guard away): memberships are on for a host in the six countries when the
    // founder's switch has them on, as for any other host. (scripts/host-way-member-check.ts tries a membership.)
    const { membershipsOnFor, switches: switchesNow } = await import("../src/lib/safety/switches");
    check(`${country}: memberships are on for a host here when the founder's switch has them on, as for any other host`, (await switchesNow()).memberships === "everyone" && (await membershipsOnFor(host.id)) && (await membershipsOnFor(admin.id)), (await switchesNow()).memberships);

    // Plan 83, part 3, piece 3a: a payment keeps the account it was made for. A call is booked and its payment
    // written down while the host is here. Then the host is moved away (pretended: her profile says Hungary
    // and another account is linked to her, as a finished move writes them), and only then is the card held.
    {
      const { canBePaidNow } = await import("../src/lib/payments/hosts");
      check(`${country}: every payment of this run that was made in the host's name wrote down the host's account`, (await db.select({ account: schema.payments.sellerAccountId }).from(schema.payments).innerJoin(schema.calls, eq(schema.calls.id, schema.payments.callId)).where(and(eq(schema.calls.hostId, host.id), eq(schema.payments.sellerCountry, country)))).every((one) => one.account === accountId));
      check(`${country}: a payment made Connect's way cannot be paid to a host here who has no earlier account in the 33 countries`, (await canBePaidNow(host.id, { sellerCountry: null, sellerAccountId: null })) === false);
      const elsewhere = `acct_elsewhere_${RUN}_${country}`;
      let payableBefore: boolean | null = null;
      const { call, payment, startsAt } = await heldCall(host, customer, "pm_card_visa", async (written) => {
        check(`${country}, before a move: the payment is written for the host's account here`, written.sellerCountry === country && written.sellerAccountId === accountId, { country: written.sellerCountry, account: written.sellerAccountId });
        await db.update(schema.hostProfiles).set({ country: "HU" }).where(eq(schema.hostProfiles.userId, host.id));
        await db.update(schema.hostSettings).set({ stripeAccountId: elsewhere }).where(eq(schema.hostSettings.userId, host.id));
        payableBefore = await canBePaidNow(host.id, written);
      });
      try {
        check(`${country}, after a move: Stripe is asked about the account the payment was made for, and it can be paid`, payableBefore === true, payableBefore);
        const intent = await stripe().paymentIntents.retrieve(payment.stripePaymentIntentId!);
        const seller = typeof intent.on_behalf_of === "string" ? intent.on_behalf_of : intent.on_behalf_of?.id;
        const goesTo = typeof intent.transfer_data?.destination === "string" ? intent.transfer_data.destination : intent.transfer_data?.destination?.id;
        check(`${country}, after a move: the hold names the account the payment was made for, not the one linked now`, seller === accountId && goesTo === accountId && intent.status === "requires_capture", { seller, goesTo, status: intent.status });
        await take(call.id, startsAt, host.id, customer.id);
        const charged = await reload(payment.id);
        let noted = false;
        for (let i = 0; i < 10 && !noted; i++) {
          if (i > 0) await new Promise((resolve) => setTimeout(resolve, 1500));
          noted = await noteHostSide(payment.id);
        }
        const arrived = await reload(payment.id);
        check(`${country}, after a move: the call is charged, and what arrived in the earlier account is written down in ${test.currency}`, charged.status === "charged" && charged.chargedCents === 1333 && noted && arrived.hostCurrency === test.currency && (arrived.hostNetAmount ?? 0) > 0, { status: charged.status, noted, currency: arrived.hostCurrency });
        // A new payment after the move is written for where she is now: Connect's way, with no account of its own.
        const { paymentTermsOfHost } = await import("../src/lib/payments/place");
        const now = await paymentTermsOfHost(db, host.id);
        check(`${country}, after a move: a new payment is written Connect's way, with no country and no account of its own`, now.sellerCountry === null && now.sellerAccountId === null, now);
      } finally {
        // Back where she was, for the clean-up.
        await db.update(schema.hostProfiles).set({ country }).where(eq(schema.hostProfiles.userId, host.id));
        await db.update(schema.hostSettings).set({ stripeAccountId: accountId }).where(eq(schema.hostSettings.userId, host.id));
      }
    }

    // Plan 83, part 3, pieces 3b and 3c: the move between the two kinds of country, and "Collect earnings" from one
    // place at a time. The host moves for real (profiles/move.ts): she starts a move, and the app switches her when
    // Stripe says the new account is ready. Pretended: Stripe's form for the move's own account; a second, real test
    // account in Hungary, filled in by this script, stands in for it (and, on the way back, her account here).
    //   First as Mia, who moved from here to Budapest: earnings in her own account here, and one call paid Connect's way.
    //   Then as Tom, who moved from Budapest to here: one call Connect holds for him, and one in his own account here.
    {
      const { previewOfCollection } = await import("../src/lib/payments/collect-preview");
      const { onePlaceWords } = await import("../src/lib/payments/earnings-words");
      const { accountReadyFor } = await import("../src/lib/payments/hosts");
      const { lastAcceptedAt } = await import("../src/lib/payments/collect");
      const { hostCountryName } = await import("../src/lib/profiles/countries");
      const uk = (await stripe().v2.core.accounts.create({ ...payoutAccountRequest(host, "HU", "https://accessible.stripe.com").params, dashboard: "none" } as never)) as unknown as { id: string };
      atStripe.add(uk.id);
      await stripe().accounts.update(uk.id, hostsTyping("HU", host.email) as never);
      let ukReady = false;
      for (let i = 0; i < 60 && !ukReady; i++) {
        if (i > 0) await new Promise((resolve) => setTimeout(resolve, 4000));
        ukReady = await accountReadyFor(uk.id, "HU");
      }
      if (!ukReady) throw new Error(`Stripe did not make the second test account (Hungary) of the host in ${country} ready within four minutes.`);

      const { changeCountryFor, countryWayOf, finishMove } = await import("../src/lib/profiles/move");
      const { moveSwitched } = await import("../src/lib/profiles/hosting-words");
      const { payWayOf } = await import("../src/lib/payments/pay-way");
      /** The app's own move: she starts it, the prepared account stands in for the one of Stripe's form, and the app switches her. */
      const moveTo = async (to: { country: string; account: string }, from: { country: string; account: string }) => {
        const offered = await countryWayOf({ id: host.id, paused: false }, from.country);
        const started = await changeCountryFor(host.id, to.country);
        const waiting = await finishMove(host.id);
        const [unchanged] = await db.select({ country: schema.hostProfiles.country, account: schema.hostSettings.stripeAccountId }).from(schema.hostProfiles).innerJoin(schema.hostSettings, eq(schema.hostSettings.userId, schema.hostProfiles.userId)).where(eq(schema.hostProfiles.userId, host.id));
        check(`${country}, a move from ${from.country} to ${to.country}: the page offers it, it starts, and until Stripe is done nothing changes`, offered.is === "move" && started.is === "moving" && waiting === "waiting" && unchanged.country === from.country && unchanged.account === from.account, { offered, started, waiting, unchanged });
        await db.update(schema.hostMoves).set({ accountId: to.account }).where(and(eq(schema.hostMoves.userId, host.id), isNull(schema.hostMoves.endedAt)));
        const outcome = await finishMove(host.id);
        const [now] = await db.select({ country: schema.hostProfiles.country, account: schema.hostSettings.stripeAccountId, ready: schema.hostSettings.payoutsReady }).from(schema.hostProfiles).innerJoin(schema.hostSettings, eq(schema.hostSettings.userId, schema.hostProfiles.userId)).where(eq(schema.hostProfiles.userId, host.id));
        const [kept] = await db.select().from(schema.hostCountryChanges).where(and(eq(schema.hostCountryChanges.userId, host.id), eq(schema.hostCountryChanges.toCountry, to.country))).orderBy(sql`${schema.hostCountryChanges.createdAt} desc`).limit(1);
        const said = moveSwitched(hostCountryName(to.country), { from: hostCountryName(from.country), fromWay: payWayOf(from.country), toWay: payWayOf(to.country) });
        const told = await db.select({ body: schema.messages.body }).from(schema.messages).where(and(eq(schema.messages.userId, host.id), eq(schema.messages.body, said)));
        check(`${country}, a move from ${from.country} to ${to.country}: Stripe says the new account is ready, and she is switched in one step, the account she left kept open`, outcome === "switched" && now.country === to.country && now.account === to.account && now.ready === true && kept?.fromAccountId === from.account && kept.fromAccountKept === true, { outcome, now, kept });
        check(`${country}, a move from ${from.country} to ${to.country}: she is told in the words for this kind of move`, told.length >= 1, said);
        if (outcome !== "switched") throw new Error(`The move from ${from.country} to ${to.country} was not switched (${outcome}), so the rest of this part cannot be shown.`);
      };
      const here = { country, account: accountId };
      const budapest = { country: "HU", account: uk.id };
      /** A call paid Connect's way (the host must be in one of the 33 countries at this moment), taken. */
      const connectCall = async (): Promise<string> => {
        const { call, payment, startsAt } = await heldCall(host, customer, "pm_card_visa");
        await take(call.id, startsAt, host.id, customer.id);
        return payment.id;
      };
      const itemsOf = async (collectionId: string) => (await db.select({ paymentId: schema.collectionItems.paymentId }).from(schema.collectionItems).where(eq(schema.collectionItems.collectionId, collectionId))).map((row) => row.paymentId);
      const readyAt = async (at: Date) => (await unsentEarnings(at, host.id)).filter((share) => share.heldBack === null);
      /** Where Stripe sent the share of a payment that Connect held: the account, and the amount in cents. */
      const sentTo = async (paymentId: string) => {
        const row = await reload(paymentId);
        if (!row.stripeTransferId) return { status: row.transferStatus, account: null, amount: null };
        const transfer = await stripe().transfers.retrieve(row.stripeTransferId);
        return { status: row.transferStatus, account: typeof transfer.destination === "string" ? transfer.destination : (transfer.destination?.id ?? null), amount: transfer.amount };
      };
      try {
        // This check's clock runs ahead of Stripe's: money Stripe really still keeps pending is made to wait in the
        // books too, so that only money Stripe can really pay counts as ready.
        const t1 = new Date(Math.max(Date.now(), (await lastAcceptedAt(db, host.id))?.getTime() ?? 0) + 3 * DAY);
        for (const share of await unsentEarnings(t1, host.id)) {
          if (share.payment.hostAvailableAt && share.payment.hostAvailableAt.getTime() > Date.now() + 60 * MIN) await db.update(schema.payments).set({ hostAvailableAt: new Date(t1.getTime() + 400 * DAY) }).where(eq(schema.payments.id, share.payment.id));
        }
        const unmoved = await previewOfCollection(host.id, await readyAt(t1), { payoutsReady: true, abroad: true, ownAccount: true });
        check(`${country}, before any move: the earnings page has no sentence about places`, unmoved.onePlace === null, unmoved.onePlace);

        // ---- As Mia: two calls here in her own name, then the move to Budapest, then one call paid Connect's way.
        const a1 = await quickCall();
        const a2 = await quickCall();
        // (Pretended: the first of them was written by an old copy of the app and carries no account. The switch fills it in.)
        await db.update(schema.payments).set({ sellerAccountId: null }).where(eq(schema.payments.id, a1));
        await moveTo(budapest, here);
        check(`${country}, moved to Budapest: a payment in her name that carried no account got the account she left, in the step that switched her`, (await reload(a1)).sellerAccountId === accountId && (await reload(a2)).sellerAccountId === accountId);
        const c1 = await connectCall();
        const c1Row = await reload(c1);
        check(`${country}, moved to Budapest: a call after the move is paid Connect's way, and the two before it stay in her account here`, c1Row.sellerCountry === null && c1Row.sellerAccountId === null && c1Row.status === "charged" && (await reload(a1)).sellerAccountId === accountId && (await reload(a2)).sellerAccountId === accountId, { way: c1Row.sellerCountry, status: c1Row.status });
        const readyMia = await readyAt(t1);
        check(`${country}, moved to Budapest: her ready earnings are in two places`, readyMia.some((share) => share.place === accountId) && readyMia.some((share) => share.place === "connect") && readyMia.every((share) => share.place === accountId || share.place === "connect"), readyMia.map((share) => share.place));
        const pageMia = await previewOfCollection(host.id, readyMia, { payoutsReady: true, abroad: true, ownAccount: false });
        check(
          `${country}, moved to Budapest: the earnings page shows the place with the oldest money (her own account here), and says so in one sentence`,
          pageMia.onePlace === onePlaceWords(hostCountryName(country)) && pageMia.ownAccount && pageMia.payoutsReady && pageMia.would?.own != null && pageMia.shares.every((share) => share.place === accountId) && [a1, a2].every((id) => pageMia.shares.some((share) => share.payment.id === id)),
          { sentence: pageMia.onePlace, own: pageMia.ownAccount, ready: pageMia.payoutsReady, shares: pageMia.shares.map((share) => share.place) },
        );
        // A press says which place it showed (plans/209, part B). One that carries these very figures and the mark of
        // her other place is refused, and nothing is accepted: she reads the new figures first. The press of the page
        // as it is drawn, with its own place, is the one that collects.
        const { seenOf } = await import("../src/lib/payments/collect");
        const otherPlace = randomUUID();
        const answerOther = await refused(collectEarnings({ collectionId: otherPlace, hostId: host.id, startedBy: host.id, now: t1, seen: seenOf(pageMia.would!, "connect") }));
        check(`${country}, moved to Budapest: a press that showed her other place is refused, and nothing is accepted`, /has changed since this page was opened/.test(answerOther ?? "") && (await collectionRow(otherPlace)) === undefined && pageMia.place === accountId, { answerOther, place: pageMia.place });
        const press1 = randomUUID();
        const answer1 = await refused(collectEarnings({ collectionId: press1, hostId: host.id, startedBy: host.id, now: t1, seen: seenOf(pageMia.would!, pageMia.place) }));
        const items1 = await itemsOf(press1);
        const rows1 = await Promise.all(items1.map(reload));
        const made1 = await collectionRow(press1);
        const paid1 = await payoutsOf(press1);
        check(`${country}, moved to Budapest: the press collects only what is in her own account here`, answer1 === null && [a1, a2].every((id) => items1.includes(id)) && !items1.includes(c1) && rows1.every((row) => row.sellerAccountId === accountId && row.transferStatus === "sent"), { answer1, items: rows1.map((row) => [row.sellerAccountId, row.transferStatus]) });
        check(`${country}, moved to Budapest: it is paid from the account here (not the one linked to her now) to its bank, in ${test.currency}, as much as the page named`, paid1.length === 1 && made1?.stripePayoutId === paid1[0].id && paid1[0].currency === test.currency && paid1[0].amount === made1?.ownAmount && (made1?.ownAmount ?? 0) + (made1?.ownKeptAmount ?? 0) === pageMia.would?.own?.paid.amount, { payouts: paid1.map((one) => [one.amount, one.currency]), written: made1?.ownAmount, kept: made1?.ownKeptAmount, named: pageMia.would?.own?.paid.amount });
        check(`${country}, moved to Budapest: the call paid Connect's way was not touched`, (await sentTo(c1)).status !== "sent" && (await reload(c1)).stripeTransferId === null);
        await collectEarnings({ collectionId: press1, hostId: host.id, startedBy: host.id, now: t1 });
        check(`${country}, moved to Budapest: the same press arriving twice pays once`, (await payoutsOf(press1)).length === 1 && (await itemsOf(press1)).length === items1.length && (await reload(c1)).transferStatus !== "sent");
        // (No 24 hours between two collections: the founder, 28 December 2026. The other place is collected with a press of its own, a minute later here.)
        const press2 = randomUUID();
        const answer2 = await refused(collectEarnings({ collectionId: press2, hostId: host.id, startedBy: host.id, now: new Date(t1.getTime() + MIN) }));
        const sent2 = await sentTo(c1);
        const share1 = currentSplit(await reload(c1)).hostShareCents;
        check(`${country}, moved to Budapest: a press a minute later collects the other place, the call paid Connect's way`, answer2 === null && (await itemsOf(press2)).join() === c1 && sent2.status === "sent", { answer2, items: await itemsOf(press2), status: sent2.status });
        check(`${country}, moved to Budapest: its share goes to her account in Hungary, less the 25 cents`, sent2.account === uk.id && sent2.amount === share1 - 25 && (await payoutsOf(press2)).length === 0, { ...sent2, share1, uk: uk.id });
        await collectEarnings({ collectionId: press2, hostId: host.id, startedBy: host.id, now: new Date(t1.getTime() + MIN) });
        check(`${country}, moved to Budapest: that press arriving twice sends once`, (await stripe().transfers.list({ destination: uk.id, limit: 20 })).data.filter((one) => one.metadata?.paymentId === c1).length === 1);

        // ---- As Tom: one more call paid Connect's way while in Budapest, then the move here, then a call in his own name.
        const c2 = await connectCall();
        // (While in Budapest he has a project with a monthly contribution, whose second month's card has just failed.
        // Written straight into the database: no card is asked.)
        const [project] = await db.insert(schema.projects).values({ hostId: host.id, name: `Host-way check ${RUN} ${country}`, description: "A project of the host-way check.", suggestedMonthly: "500", startedAt: new Date(Date.now() - 60 * DAY) }).returning();
        const [monthly] = await db
          .insert(schema.contributions)
          .values({ projectId: project.id, hostId: host.id, contributorId: customer.id, kind: "monthly", amountCents: 500, status: "running", requestKey: `hostwaycheck-${RUN}-${country}-monthly`, firstHoldAt: new Date(Date.now() - 32 * DAY), lastWrittenMonth: 2 })
          .returning();
        tipIds.push(monthly.id);
        const [failed] = await db
          .insert(schema.contributionPayments)
          .values({ contributionId: monthly.id, number: 2, originKey: `hostwaycheck-${RUN}-${country}-month-2`, amountCents: 500, feePercentBps: 0, feeFixedCents: 0, feeForeignCardBps: 0, status: "to_pay", try: 2, giveUpAt: new Date(Date.now() + 5 * DAY) })
          .returning();
        const beforeMove = Date.now();
        await moveTo(here, budapest);
        {
          const [kept] = await db.select().from(schema.contributions).where(eq(schema.contributions.id, monthly.id));
          const [gone] = await db.select().from(schema.contributionPayments).where(eq(schema.contributionPayments.id, failed.id));
          check(`${country}, moved here from Budapest: his monthly contribution is kept and marked with the moment of the switch, so no month is charged while he is based here`, kept.status === "running" && kept.switchOffAt !== null && kept.switchOffAt.getTime() >= beforeMove, { status: kept.status, mark: kept.switchOffAt });
          check(`${country}, moved here from Budapest: the month whose card had failed is given up in the same step, so it cannot end the contribution a week later`, gone.endedHow === "switch" && gone.status === "given_up", { status: gone.status, endedHow: gone.endedHow });
        }
        const a3 = await quickCall();
        check(`${country}, moved here from Budapest: a call after the move is paid in the host's name, into the account here`, (await reload(a3)).sellerAccountId === accountId && (await reload(c2)).sellerCountry === null);
        const t2 = new Date(t1.getTime() + 50 * 60 * MIN);
        const readyTom = await readyAt(t2);
        const pageTom = await previewOfCollection(host.id, readyTom, { payoutsReady: true, abroad: true, ownAccount: true });
        check(
          `${country}, moved here from Budapest: the earnings page shows what Connect holds for him (the oldest money), and says so in one sentence`,
          pageTom.onePlace === onePlaceWords(null) && !pageTom.ownAccount && pageTom.payoutsReady && pageTom.abroad && pageTom.would?.own === null && pageTom.shares.map((share) => share.payment.id).join() === c2,
          { sentence: pageTom.onePlace, own: pageTom.ownAccount, ready: pageTom.payoutsReady, shares: pageTom.shares.map((share) => share.place) },
        );
        // (An account he left that Stripe cannot be asked about is passed over: it does not hide his other place.
        // Pretended for one look: the line about his move names an account Stripe does not know.)
        const noSuch = "acct_1NoSuchAccountOfCheck";
        await db.update(schema.hostCountryChanges).set({ fromAccountId: noSuch }).where(and(eq(schema.hostCountryChanges.userId, host.id), eq(schema.hostCountryChanges.fromAccountId, uk.id)));
        const pageBroken = await previewOfCollection(host.id, readyTom, { payoutsReady: true, abroad: true, ownAccount: true }).finally(() =>
          db.update(schema.hostCountryChanges).set({ fromAccountId: uk.id }).where(and(eq(schema.hostCountryChanges.userId, host.id), eq(schema.hostCountryChanges.fromAccountId, noSuch))),
        );
        check(
          `${country}, moved here from Budapest: when the account he left cannot be asked about, the page shows his own account here instead, which a press would take`,
          pageBroken.ownAccount && pageBroken.payoutsReady && pageBroken.shares.map((share) => share.payment.id).join() === a3 && pageBroken.onePlace === onePlaceWords(hostCountryName(country)),
          { sentence: pageBroken.onePlace, own: pageBroken.ownAccount, ready: pageBroken.payoutsReady, shares: pageBroken.shares.map((share) => share.place) },
        );
        const press3 = randomUUID();
        const answer3 = await refused(collectEarnings({ collectionId: press3, hostId: host.id, startedBy: host.id, now: t2 }));
        const sent3 = await sentTo(c2);
        check(`${country}, moved here from Budapest: the press collects only what Connect holds for him`, answer3 === null && (await itemsOf(press3)).join() === c2 && sent3.status === "sent" && (await reload(a3)).transferStatus !== "sent", { answer3, items: await itemsOf(press3) });
        check(`${country}, moved here from Budapest: it goes to the account he left in Hungary, not to the one linked to him now`, sent3.account === uk.id && sent3.amount === currentSplit(await reload(c2)).hostShareCents - 25 && pageTom.would?.sendCents === sent3.amount, { ...sent3, uk: uk.id, named: pageTom.would?.sendCents });
        const press4 = randomUUID();
        const answer4 = await refused(collectEarnings({ collectionId: press4, hostId: host.id, startedBy: host.id, now: new Date(t2.getTime() + 25 * 60 * MIN) }));
        const items4 = await itemsOf(press4);
        const paid4 = await payoutsOf(press4);
        check(`${country}, moved here from Budapest: a later press pays what is in his own account here to its bank`, answer4 === null && items4.includes(a3) && !items4.includes(c2) && paid4.length === 1 && (await collectionRow(press4))?.stripePayoutId === paid4[0].id && (await reload(a3)).transferStatus === "sent", { answer4, payouts: paid4.map((one) => one.amount) });

        // ---- The sends the app starts by itself, for a host who moved (as Mia again: two calls here in her own name,
        // then the move to Budapest, then one call paid Connect's way). This check's clock is far ahead by now (the
        // 76-day send above), so the money in her own account has waited 75 days: that send comes first.
        const { whySend } = await import("../src/lib/payments/uncollected");
        const a4 = await quickCall();
        const a5 = await quickCall();
        await moveTo(budapest, here);
        const c3 = await connectCall();
        const t3 = new Date(t2.getTime() + 60 * 60 * MIN);
        // (The second call's money is made to look not yet available at Stripe, so that it is still there afterwards.)
        await db.update(schema.payments).set({ hostAvailableAt: new Date(t3.getTime() + 10 * DAY) }).where(eq(schema.payments.id, a5));
        // (The tries of the parts above are dated around this moment. They have been checked: taken away.)
        await db.delete(schema.uncollectedTries).where(eq(schema.uncollectedTries.hostId, host.id));
        const whyWaited = await whySend(db, host.id, t3);
        await collectUncollected(t3, { hostIds: [host.id] });
        const waitedTries = await triesOf();
        const waitedItems = waitedTries[0] ? await itemsOf(waitedTries[0].id) : [];
        const paidWaited = waitedTries[0] ? await payoutsOf(waitedTries[0].id) : [];
        check(
          `${country}, 75 days after a payment in her own name, when she lives in Budapest: the app has it paid to its bank from the account she left, and does not touch what Connect holds for her`,
          whyWaited === "waited" && waitedTries.length === 1 && waitedTries[0].outcome === "collected" && waitedItems.includes(a4) && !waitedItems.includes(c3) && paidWaited.length === 1 && (await collectionRow(waitedTries[0].id))?.stripePayoutId === paidWaited[0].id && (await collectionRow(waitedTries[0].id))?.startedAs === "helper" && (await reload(a4)).transferStatus === "sent" && (await reload(c3)).transferStatus !== "sent",
          { whyWaited, tries: waitedTries.map((one) => [one.outcome, one.reason]), payouts: paidWaited.length, a4: (await reload(a4)).transferStatus, c3: (await reload(c3)).transferStatus },
        );
        // Then her silence. 31 days later nothing in her own account has waited 75 days (pretended: the payments in her
        // name that are not sent are dated the day before, and the Connect-way one after them, so that the money in her
        // own account is the older), and she has given no sign of life for 90 days.
        const t5 = new Date(t3.getTime() + 31 * DAY);
        for (const share of await unsentEarnings(t5, host.id)) {
          if (share.payment.sellerCountry !== null) await db.update(schema.payments).set({ chargedAt: new Date(t5.getTime() - DAY) }).where(eq(schema.payments.id, share.payment.id));
        }
        await db.update(schema.payments).set({ chargedAt: new Date(t5.getTime() - 12 * 60 * MIN) }).where(eq(schema.payments.id, c3));
        await db.update(schema.user).set({ hostLastActiveAt: new Date(t5.getTime() - 91 * DAY) }).where(eq(schema.user.id, host.id));
        const readySilent = await readyAt(t5);
        const whySilent = await whySend(db, host.id, t5);
        await collectUncollected(t5, { hostIds: [host.id] });
        const silentTries = (await triesOf()).filter((one) => one.id !== waitedTries[0]?.id);
        const sentSilent = await sentTo(c3);
        check(
          `${country}, silent for 90 days after the move to Budapest: the app sends only what Connect holds for her, to her account in Hungary, and leaves her own account here alone, although its money is ready and the older`,
          whySilent === "silent" && readySilent.some((share) => share.payment.id === a5) && (await reload(a5)).chargedAt! < (await reload(c3)).chargedAt! && silentTries.length === 1 && silentTries[0].outcome === "collected" && (await itemsOf(silentTries[0].id)).join() === c3 && sentSilent.status === "sent" && sentSilent.account === uk.id && (await reload(a5)).transferStatus !== "sent" && (await collectionRow(silentTries[0].id))?.startedAs === "helper",
          { whySilent, ready: readySilent.map((share) => share.place), tries: silentTries.map((one) => [one.outcome, one.reason]), ...sentSilent, a5: (await reload(a5)).transferStatus },
        );

        // ---- The weekly payment (plans/209, part B) for this same host. She lives in Budapest, has money in her own
        // Stripe account here (the call whose money was kept back above) and, with one more call, money Connect holds
        // for her. One send a week: the place with the oldest money this Tuesday, the other one the next Tuesday.
        // Each goes whole: no payout fee is taken, in her own account or from what Connect sends.
        const { collectWeekly } = await import("../src/lib/payments/uncollected");
        const { latestWeeklyMoment } = await import("../src/lib/payments/weekly-moment");
        const zone = { AU: "Australia/Sydney", JP: "Asia/Tokyo", NZ: "Pacific/Auckland" }[country] ?? "Europe/Budapest";
        const STARTED = "2020-01-07";
        await db.update(schema.user).set({ timeZone: zone }).where(eq(schema.user.id, host.id));
        const c4 = await connectCall();
        // (Dated after the money in her own account, so that her own account is the place with the oldest money.)
        await db.update(schema.payments).set({ chargedAt: t5, transferDueAt: t5 }).where(eq(schema.payments.id, c4));
        const tuesday1 = latestWeeklyMoment(zone, new Date(t5.getTime() + 8 * DAY), STARTED)!;
        const ownReady = (await readyAt(tuesday1.at)).filter((share) => share.place === accountId);
        let ownWhole = 0;
        for (const share of ownReady) ownWhole += (await reload(share.payment.id)).hostNetAmount ?? 0;
        // (The tries of the parts above have been checked: taken away, so that what stops the older sends below is
        // the weekly try alone, not a try of their own from before.)
        await db.delete(schema.uncollectedTries).where(eq(schema.uncollectedTries.hostId, host.id));
        const messagesOf = async () => (await db.select({ id: schema.messages.id }).from(schema.messages).where(eq(schema.messages.userId, host.id))).length;
        const messagesBefore = await messagesOf();
        const triesBefore = (await triesOf()).map((one) => one.id);
        check(`${country}, weekly payment: before her Tuesday 4:00 AM (${zone}) she has money ready in both places`, ownReady.some((share) => share.payment.id === a5) && (await readyAt(tuesday1.at)).some((share) => share.payment.id === c4), { ready: ownReady.length });
        await collectWeekly(tuesday1.at, { hostIds: [host.id] }, STARTED);
        const week1 = (await triesOf()).filter((one) => !triesBefore.includes(one.id));
        const made5 = week1[0] ? await collectionRow(week1[0].id) : undefined;
        const paid5 = week1[0] ? await payoutsOf(week1[0].id) : [];
        const items5 = week1[0] ? await itemsOf(week1[0].id) : [];
        const rows5 = await Promise.all(items5.map(reload));
        check(
          `${country}, weekly payment: at her Tuesday 4:00 AM what is in her own account here is paid to its bank, in one payment, whole: no payout fee is taken out of her account`,
          week1.length === 1 && week1[0].outcome === "collected" && week1[0].weekOf === tuesday1.weekOf && week1[0].toldAt !== null && items5.length === ownReady.length && ownReady.every((share) => items5.includes(share.payment.id)) && rows5.every((row) => row.transferStatus === "sent" && (row.payoutFeeCents ?? 0) === 0) && (made5?.ownFeeAmount ?? 0) === 0 && paid5.length === 1 && made5?.stripePayoutId === paid5[0].id && paid5[0].currency === test.currency && paid5[0].amount === made5?.ownAmount && (made5?.ownAmount ?? 0) + (made5?.ownKeptAmount ?? 0) === ownWhole && made5?.startedBy === null,
          { tries: week1.map((one) => [one.outcome, one.reason, one.weekOf]), items: rows5.map((row) => [row.transferStatus, row.payoutFeeCents]), fee: made5?.ownFeeAmount, payouts: paid5.map((one) => one.amount), own: made5?.ownAmount, kept: made5?.ownKeptAmount, ownWhole },
        );
        check(`${country}, weekly payment: what Connect holds for her is not touched that Tuesday`, (await sentTo(c4)).status !== "sent" && (await reload(c4)).stripeTransferId === null);
        // The older sends beside it. She has been silent for 90 days and Connect holds money for her, so the send to a
        // silent host would be due: an hour later it starts nothing, because the weekly try counts as the app's last
        // try for her. And nothing more goes that week by the weekly payment.
        const { whySend: whyNow } = await import("../src/lib/payments/uncollected");
        check(`${country}, weekly payment: an hour later the send to a silent host would be due for her`, (await whyNow(db, host.id, new Date(tuesday1.at.getTime() + 60 * MIN))) === "silent");
        await collectUncollected(new Date(tuesday1.at.getTime() + 60 * MIN), { hostIds: [host.id] });
        await collectWeekly(new Date(tuesday1.at.getTime() + 60 * MIN), { hostIds: [host.id] }, STARTED);
        await collectWeekly(new Date(tuesday1.at.getTime() + 3 * DAY), { hostIds: [host.id] }, STARTED);
        check(`${country}, weekly payment: nothing more is started that day or that week: one send a week`, (await triesOf()).length === triesBefore.length + 1 && (await sentTo(c4)).status !== "sent");
        const tuesday2 = latestWeeklyMoment(zone, new Date(tuesday1.at.getTime() + 7 * DAY + 60 * MIN), STARTED)!;
        await collectWeekly(tuesday2.at, { hostIds: [host.id] }, STARTED);
        const week2 = (await triesOf()).filter((one) => !triesBefore.includes(one.id) && one.id !== week1[0]?.id);
        const sent6 = await sentTo(c4);
        check(
          `${country}, weekly payment: the next Tuesday sends what Connect holds for her to her account in Hungary, whole, with no 25 cents taken`,
          tuesday2.weekOf !== tuesday1.weekOf && week2.length === 1 && week2[0].outcome === "collected" && week2[0].weekOf === tuesday2.weekOf && (await itemsOf(week2[0].id)).join() === c4 && sent6.status === "sent" && sent6.account === uk.id && sent6.amount === currentSplit(await reload(c4)).hostShareCents && ((await reload(c4)).payoutFeeCents ?? 0) === 0 && (await payoutsOf(week2[0].id)).length === 0,
          { tries: week2.map((one) => [one.outcome, one.reason, one.weekOf]), ...sent6, share: currentSplit(await reload(c4)).hostShareCents, fee: (await reload(c4)).payoutFeeCents },
        );
        // (The round that tells a host of a send the app started is run, and every message of hers is counted.)
        await followUpUncollected(new Date(tuesday2.at.getTime() + 5 * MIN), { hostIds: [host.id] });
        check(`${country}, weekly payment: she is written nothing about either payment`, (await messagesOf()) === messagesBefore, { before: messagesBefore, after: await messagesOf() });
      } finally {
        // Back where she was, for the clean-up; and the lines about her moves, which only this part wrote.
        await db.update(schema.hostProfiles).set({ country }).where(eq(schema.hostProfiles.userId, host.id));
        await db.update(schema.hostSettings).set({ stripeAccountId: accountId }).where(eq(schema.hostSettings.userId, host.id));
        await db.delete(schema.hostCountryChanges).where(eq(schema.hostCountryChanges.userId, host.id));
        await db.delete(schema.hostMoves).where(eq(schema.hostMoves.userId, host.id));
      }
    }
  }

  // The moves below go into the six. Where the founder has them closed, they are opened for this run and closed
  // again after it (as scripts/abroad-check.ts does for its part 4b).
  const { setSwitches, switches: foundersSwitches } = await import("../src/lib/safety/switches");
  const sixWereClosed = (await foundersSwitches()).sixCountriesOff;
  try {
    if (sixWereClosed) await setSwitches({ sixCountriesOff: false });
    admin = await person("admin", "Admin Check");
    await db.insert(schema.admins).values({ userId: admin.id });
    // Side by side: Stripe takes about a minute to check each test account.
    const results = await Promise.allSettled(countries.map((country) => oneCountry(country)));
    results.forEach((result, i) => {
      if (result.status === "rejected") check(`${countries[i]}: the checks could be run to their end`, false, String((result.reason as Error)?.stack ?? result.reason));
    });
  } finally {
    if (sixWereClosed) await setSwitches({ sixCountriesOff: true }).catch((error) => check("afterwards: the founder's switch for the six could be put back", false, String((error as Error).message)));
    const ids = people.map((one) => one.id);
    // A test account whose id never came back is found by its email address: exactly one of this run's own.
    const emails = new Set(people.map((one) => one.email));
    await (async () => {
      for await (const account of stripe().accounts.list({ limit: 100 })) if (account.email && emails.has(account.email)) atStripe.add(account.id);
    })().catch((error) => check("clean-up: Stripe's list of test accounts could be read", false, String((error as Error).message)));
    for (const id of [...atStripe]) {
      await stripe()
        .accounts.del(id)
        .then(
          () => atStripe.delete(id),
          (error: unknown) => check(`clean-up: the test account ${id} at Stripe could be removed`, false, String((error as Error).message)),
        );
    }
    if (ids.length > 0) {
      for (const row of await db.select({ id: schema.stripeCustomers.stripeCustomerId }).from(schema.stripeCustomers).where(inArray(schema.stripeCustomers.userId, ids))) {
        await stripe()
          .customers.del(row.id)
          .catch((error: unknown) => check(`clean-up: the test customer ${row.id} at Stripe could be removed`, false, String((error as Error).message)));
      }
      // (Part 4: the tips' payments, and the shares under them.)
      const tipPays = tipIds.length > 0 ? (await db.select({ id: schema.contributionPayments.id }).from(schema.contributionPayments).where(inArray(schema.contributionPayments.contributionId, tipIds))).map((row) => row.id) : [];
      const shares = [
        ...(callIds.length > 0 ? (await db.select({ id: schema.payments.id }).from(schema.payments).where(inArray(schema.payments.callId, callIds))).map((row) => row.id) : []),
        ...(tipPays.length > 0 ? (await db.select({ id: schema.payments.id }).from(schema.payments).where(inArray(schema.payments.contributionPaymentId, tipPays))).map((row) => row.id) : []),
      ];
      await db.transaction(async (tx) => {
        if (shares.length > 0) {
          await tx.delete(schema.hostDebts).where(inArray(schema.hostDebts.paymentId, shares));
          await tx.delete(schema.refunds).where(inArray(schema.refunds.paymentId, shares));
          await tx.delete(schema.ledgerEntries).where(inArray(schema.ledgerEntries.paymentId, shares));
          // (This run's hosts' own collections, and their lines.)
          await tx.delete(schema.collectionItems).where(inArray(schema.collectionItems.paymentId, shares));
          await tx.delete(schema.collections).where(inArray(schema.collections.hostId, ids));
          await tx.delete(schema.moneyOperations).where(inArray(schema.moneyOperations.paymentId, shares));
          await tx.delete(schema.payments).where(inArray(schema.payments.id, shares));
        }
        if (tipPays.length > 0) {
          await tx.delete(schema.ledgerEntries).where(inArray(schema.ledgerEntries.contributionPaymentId, tipPays));
          await tx.delete(schema.moneyOperations).where(inArray(schema.moneyOperations.contributionPaymentId, tipPays));
          await tx.delete(schema.contributionRefunds).where(inArray(schema.contributionRefunds.contributionPaymentId, tipPays));
          await tx.delete(schema.contributionPayments).where(inArray(schema.contributionPayments.id, tipPays));
        }
        if (tipIds.length > 0) {
          await tx.delete(schema.contributionCards).where(inArray(schema.contributionCards.contributionId, tipIds));
          await tx.delete(schema.contributionAgreements).where(inArray(schema.contributionAgreements.contributionId, tipIds));
          await tx.delete(schema.contributions).where(inArray(schema.contributions.id, tipIds));
        }
        await tx.delete(schema.projects).where(inArray(schema.projects.hostId, ids));
        if (bookingIds.length > 0) {
          await tx.delete(schema.busyEntries).where(inArray(schema.busyEntries.bookingId, bookingIds));
          await tx.delete(schema.bookings).where(inArray(schema.bookings.id, bookingIds));
        }
        if (callIds.length > 0) {
          await tx.delete(schema.attendanceEvents).where(inArray(schema.attendanceEvents.callId, callIds));
          await tx.delete(schema.calls).where(inArray(schema.calls.id, callIds));
        }
        await tx.delete(schema.uncollectedTries).where(inArray(schema.uncollectedTries.hostId, ids));
        await tx.delete(schema.agreementAcceptances).where(inArray(schema.agreementAcceptances.userId, ids));
        await tx.delete(schema.adminActions).where(inArray(schema.adminActions.adminId, ids));
        await tx.delete(schema.admins).where(inArray(schema.admins.userId, ids));
        await tx.delete(schema.hostSettings).where(inArray(schema.hostSettings.userId, ids));
        await tx.delete(schema.hostProfiles).where(inArray(schema.hostProfiles.userId, ids));
        await tx.delete(schema.stripeCustomers).where(inArray(schema.stripeCustomers.userId, ids));
        await tx.delete(schema.emailOutbox).where(inArray(schema.emailOutbox.to, people.map((one) => one.email)));
        await tx.delete(schema.user).where(inArray(schema.user.id, ids));
      });
    }
    const left = ids.length > 0 ? await db.select({ id: schema.user.id }).from(schema.user).where(inArray(schema.user.id, ids)) : [];
    check("afterwards: none of this run's people is left here, and none of its test accounts at Stripe", left.length === 0 && atStripe.size === 0, { people: left.length, accounts: [...atStripe] });
  }
  console.log(failures === 0 ? "\nAll checks passed." : `\n${failures} check(s) FAILED.`);
  process.exit(failures === 0 ? 0 : 1);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
