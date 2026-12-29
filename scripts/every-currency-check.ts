/**
 * Testing tool for plans/189-every-host-countrys-own-currency.md: a call paid in the host's own currency, in the
 * host's own name, for hosts in countries that were paid Connect's way and in US dollars before that plan.
 * Against Stripe's test mode and a check database. No real money moves.
 *
 * For a host in Belgium (euros), the United Kingdom (pounds), Sweden (kronor) and Switzerland (francs) it makes, with
 * the app's own functions:
 *   1. a call paid with a card from the host's own country, and one paid with a card from the United States, both
 *      taken: the hold and the charge are in her currency and in her name, the fee is the one for that card, Stripe
 *      gave Connect exactly that fee in that currency, and what arrived in her Stripe account is her share to the
 *      smallest unit, with nothing exchanged;
 *   2. "Collect earnings" for two calls whose money Stripe makes available at once: one payment to her bank in her
 *      currency, after the payout fee of her currency (0.25% and a fixed amount).
 *
 * What is real and what is pretended: as in scripts/host-way-call-check.ts, whose helpers these are (the host's
 * typing on Stripe's form is pretended with Stripe's test values; that the two were in the call; the waiting).
 * It only ever acts on its own records and removes them at the end, with its test accounts at Stripe.
 *
 * Usage: DATABASE_URL=…/something_check npx tsx scripts/every-currency-check.ts              (BE, GB, SE, CH)
 *        DATABASE_URL=…/something_check npx tsx scripts/every-currency-check.ts --only=BE
 */
import { config } from "dotenv";
config({ path: ".env.local", quiet: true });

import { randomUUID } from "node:crypto";
import { eq, inArray, sql } from "drizzle-orm";
import { requireLocalDatabase } from "./local-only";
import { hostsTyping, TEST_HOSTS } from "./host-way-test-hosts";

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
  const { currentSplit } = await import("../src/lib/payments/actions");
  const { collectEarnings, unsentEarnings, wouldCollect } = await import("../src/lib/payments/collect");
  const { refreshPayoutsReady } = await import("../src/lib/payments/hosts");
  const { payoutAccountRequest } = await import("../src/lib/payments/host-account");
  const { noteHostSide } = await import("../src/lib/payments/host-side");
  const { cardFrom, feeTermsOnCard, ownCurrencyOf, paymentTermsFor, payWayOf } = await import("../src/lib/payments/pay-way");
  const { collectionChargeOf, splitCharge } = await import("../src/lib/payments/pricing");
  const { examplePriceOf } = await import("../src/lib/payments/fee-parts");
  const { moneyText } = await import("../src/lib/home/money");

  const countries = process.argv.find((arg) => arg.startsWith("--only="))?.slice("--only=".length).split(",") ?? ["BE", "GB", "SE", "CH"];
  for (const country of countries) if (!TEST_HOSTS[country] || !ownCurrencyOf(country)) throw new Error(`No test values, or no currency of its own, for ${country}.`);

  const MIN = 60_000;
  const DAY = 24 * 60 * MIN;
  const RUN = randomUUID().slice(0, 8);
  type Person = { id: string; name: string; email: string };
  let made = 0;
  /** Every person, test account and call this run made, noted the moment it exists: only these are removed. */
  const people: Person[] = [];
  const atStripe = new Set<string>();
  const callIds: string[] = [];

  async function person(kind: string, name: string): Promise<Person> {
    const n = ++made;
    const stamp = new Date();
    const row = { id: `ec-${RUN}-${n}-${kind}`, name, email: `everycurrency-${RUN}-${n}@example.com` };
    await db.insert(schema.user).values({ ...row, emailVerified: true, adultConfirmedAt: stamp, termsAcceptedAt: stamp, termsVersion: "check", timeZone: "Europe/Brussels" });
    people.push(row);
    return row;
  }
  const reload = async (paymentId: string) => (await db.select().from(schema.payments).where(eq(schema.payments.id, paymentId)))[0];
  const ledger = async (paymentId: string, kind: string) =>
    (await db.select({ total: sql<number>`coalesce(sum(${schema.ledgerEntries.amountCents}), 0)::int` }).from(schema.ledgerEntries).where(sql`${schema.ledgerEntries.paymentId} = ${paymentId} and ${schema.ledgerEntries.kind} = ${kind}`))[0].total;

  async function oneCountry(country: string) {
    const test = TEST_HOSTS[country];
    const money = ownCurrencyOf(country)!;
    const price = examplePriceOf(money);
    const said = (amount: number) => moneyText(amount, money);
    console.log(`\n${country}: a host whose price is ${said(price)} for 15 minutes`);
    check(`${country}: a host there is paid in her own name, in ${money}`, payWayOf(country) === "host" && money === test.currency);

    // A host with an approved profile there, her price in her own currency, and a payout account Stripe has activated.
    const host = await person("host", "Marie Tester");
    const handle = `ec${RUN}${country.toLowerCase()}`;
    const stamp = new Date();
    await db.insert(schema.hostProfiles).values({ userId: host.id, handle, handleKey: handle, displayName: "Marie Tester", pricePer15Cents: price, priceCurrency: money, status: "approved", sellerKind: "private", country, languages: ["en"], usConfirmedAt: stamp });
    const account = (await stripe().v2.core.accounts.create({ ...payoutAccountRequest(host, country, "https://accessible.stripe.com").params, dashboard: "none" } as never)) as unknown as { id: string };
    atStripe.add(account.id);
    await stripe().accounts.update(account.id, hostsTyping(country, host.email) as never);
    await db.insert(schema.hostSettings).values({ userId: host.id, stripeAccountId: account.id });
    let ready = false;
    for (let i = 0; i < 60 && !ready; i++) {
      if (i > 0) await new Promise((resolve) => setTimeout(resolve, 4000));
      ready = await refreshPayoutsReady(host.id);
    }
    if (!ready) {
      const asked = (await stripe().accounts.retrieve(account.id)).requirements?.currently_due ?? [];
      check(`${country}: Stripe made the test account ready`, false, { stillAskedFor: asked });
      return;
    }
    check(`${country}: Stripe made the test account ready, from the app's own request for a host paid in her own name`, true);
    const customer = await person("customer", "Sam Test");
    const terms = paymentTermsFor(country, money);

    /** A paid call of 15 minutes with her, held on a test card, then taken as if both were there the whole time. */
    async function takenCall(card: string) {
      const startsAt = new Date(Math.ceil((Date.now() + 10 * MIN) / 1000) * 1000);
      const { call, payment } = await db.transaction(async (tx) => {
        const [newCall] = await tx.insert(schema.calls).values({ hostId: host.id, customerId: customer.id, startsAt, endsAt: new Date(startsAt.getTime() + 15 * MIN), roomName: `everycurrency-${randomUUID()}`, pricePer15Cents: price, currency: money }).returning();
        callIds.push(newCall.id);
        await createPaymentForCall(tx, newCall);
        const [own] = await tx.select().from(schema.payments).where(eq(schema.payments.callId, newCall.id));
        return { call: newCall, payment: own };
      });
      await startHold({ payment, call, customer, now: new Date() });
      const withIntent = await reload(payment.id);
      await stripe().paymentIntents.confirm(withIntent.stripePaymentIntentId!, { payment_method: card, return_url: "https://example.com/return" });
      const held = await syncHold(payment.id, new Date());
      if (held.status !== "held") throw new Error(`The test call's payment was not held (it is "${held.status}").`);
      const intent = await stripe().paymentIntents.retrieve(held.stripePaymentIntentId!);
      for (const who of [host.id, customer.id]) {
        const event = (type: string, seconds: number) => ({ provider: "livekit", providerEventId: `EV_${randomUUID()}`, callId: call.id, type, roomSessionId: "RM_everycurrency", participantIdentity: who, participantSessionId: `PA_${who.slice(-6)}_${call.id.slice(0, 6)}`, providerTime: new Date(startsAt.getTime() + seconds * 1000), payload: "{}" });
        await db.insert(schema.attendanceEvents).values([event("participant_joined", 0), event("participant_left", 900)]);
      }
      await db.update(schema.calls).set({ closedAt: new Date(startsAt.getTime() + 16 * MIN) }).where(eq(schema.calls.id, call.id));
      await settleOrdinaryCharges(call.id, new Date(startsAt.getTime() + (24 * 60 + 3) * MIN));
      for (let i = 0; i < 10 && !(await noteHostSide(payment.id)); i++) await new Promise((resolve) => setTimeout(resolve, 1500));
      return { held, intent, charged: await reload(payment.id) };
    }

    for (const [what, card, from] of [
      // (Stripe has no test card from Gibraltar: there only the second call is made, as in host-way-call-check.ts.)
      ...(test.homeCard ? ([["a card from her own country", test.homeCard, country]] as const) : []),
      ["a card from the United States", "pm_card_visa", "US"],
    ] as const) {
      const { held, intent, charged } = await takenCall(card);
      const seller = typeof intent.on_behalf_of === "string" ? intent.on_behalf_of : intent.on_behalf_of?.id;
      check(
        `${country}, ${what}: the hold is ${said(price)} in ${money}, in her name, with the fee list of ${country} for ${money}`,
        held.currency === money && held.sellerCountry === country && held.feePercentBps === terms.feePercentBps && held.feeFixedCents === terms.feeFixedCents && intent.currency === money && intent.amount === price && seller === account.id,
        { currency: [held.currency, intent.currency], amount: intent.amount, seller, terms: [held.feePercentBps, held.feeFixedCents, held.feeForeignCardBps, held.feeNearCardBps] },
      );
      const onCard = feeTermsOnCard(charged);
      const split = splitCharge(charged.chargedCents ?? 0, onCard.terms, onCard.foreignCard);
      const home = cardFrom(country, from) === "home";
      check(
        `${country}, ${what}: the call is charged ${said(price)}, and the fee is the one for ${home ? "a card from home" : "a card from elsewhere"}: ${said(split.feeCents)}, so she gets ${said(split.hostShareCents)}`,
        charged.status === "charged" && charged.chargedCents === price && charged.cardCountry === from && onCard.foreignCard === !home && charged.originalFeeCents === split.feeCents && charged.originalHostShareCents === split.hostShareCents,
        { status: charged.status, charged: charged.chargedCents, card: charged.cardCountry, fee: charged.originalFeeCents, share: charged.originalHostShareCents },
      );
      const charge = await stripe().charges.retrieve(charged.stripeChargeId!, { expand: ["application_fee"] });
      const fee = charge.application_fee && typeof charge.application_fee === "object" ? charge.application_fee : null;
      check(`${country}, ${what}: Stripe gave Connect exactly that fee out of the payment, in ${money}`, charge.currency === money && charge.amount_captured === price && fee?.amount === charged.originalFeeCents && fee?.currency === money, { captured: charge.amount_captured, fee: fee?.amount, currency: [charge.currency, fee?.currency] });
      check(`${country}, ${what}: the books carry the same fee and share`, (await ledger(charged.id, "platform_fee")) === charged.originalFeeCents && (await ledger(charged.id, "host_share")) === charged.originalHostShareCents);
      check(
        `${country}, ${what}: what arrived in her Stripe account is her share to the smallest unit, in ${money}, with nothing exchanged`,
        charged.hostCurrency === money && charged.hostArrivedAmount === price && charged.hostNetAmount === charged.originalHostShareCents,
        { currency: charged.hostCurrency, arrived: charged.hostArrivedAmount, net: charged.hostNetAmount, rate: charged.hostExchangeRate },
      );
    }

    // "Collect earnings": two calls whose money Stripe makes available at once (its test card for that, a US card).
    const quick = [await takenCall("pm_card_bypassPending"), await takenCall("pm_card_bypassPending")].map((one) => one.charged);
    const clock = new Date(Date.now() + 2 * DAY);
    const readyNow = (await unsentEarnings(clock, host.id)).filter((share) => share.heldBack === null);
    check(`${country}: two days on, the two new calls are ready and nothing else is`, readyNow.length === 2 && readyNow.every((share) => quick.some((one) => one.id === share.payment.id)), readyNow.map((share) => share.payment.id));
    const would = wouldCollect(readyNow);
    const shares = quick.reduce((sum, row) => sum + currentSplit(row).hostShareCents, 0);
    const payoutFee = collectionChargeOf(shares, money);
    const toBank = shares - payoutFee;
    const collectionId = randomUUID();
    let pressed: string | null = null;
    try {
      await collectEarnings({ collectionId, hostId: host.id, startedBy: host.id, now: clock });
    } catch (error) {
      pressed = error instanceof Error ? error.message : String(error);
    }
    const [row] = await db.select().from(schema.collections).where(eq(schema.collections.id, collectionId));
    const payouts = (await stripe().payouts.list({ limit: 10 }, { stripeAccount: account.id })).data.filter((one) => one.metadata?.collectionId === collectionId || one.id === row?.stripePayoutId);
    check(`${country}: "Collect earnings" is accepted`, pressed === null && row !== undefined, pressed);
    check(
      `${country}: Stripe made one payment to her bank of ${said(toBank)}: the two shares (${said(shares)}) less the payout fee of ${said(payoutFee)}`,
      payouts.length === 1 && payouts[0].amount === toBank && payouts[0].currency === money,
      { payouts: payouts.map((one) => [one.amount, one.currency]), toBank, shares, payoutFee, row: row ? { ownAmount: row.ownAmount, ownFee: row.ownFeeAmount } : null },
    );
    check(`${country}: that is the amount the page named beside the button beforehand`, would?.own?.paid.amount === toBank && would?.own?.fee.amount === payoutFee, would?.own);
    const sent = [await reload(quick[0].id), await reload(quick[1].id)];
    check(`${country}: in the books both shares are sent, ${said(payoutFee)} of them as the payout fee`, sent.every((one) => one.transferStatus === "sent") && sent.reduce((sum, one) => sum + (one.payoutFeeCents ?? 0), 0) === payoutFee, sent.map((one) => [one.transferStatus, one.transferCents, one.payoutFeeCents]));
  }

  try {
    for (const country of countries) await oneCountry(country);
  } catch (error) {
    failures++;
    console.error(error);
  } finally {
    // Only what this run made, each by its exact id.
    for (const id of atStripe) {
      try {
        await stripe().accounts.del(id);
        atStripe.delete(id);
      } catch (error) {
        // (An account with a balance cannot be deleted at Stripe; it stays there as test history, named below.
        // Why Stripe kept this one is printed, so another reason is never taken for that one.)
        console.log(`  (kept at Stripe: ${id}: ${error instanceof Error ? error.message : String(error)})`);
      }
    }
    const ids = people.map((one) => one.id);
    if (ids.length > 0) {
      for (const row of await db.select({ id: schema.stripeCustomers.stripeCustomerId }).from(schema.stripeCustomers).where(inArray(schema.stripeCustomers.userId, ids))) {
        await stripe()
          .customers.del(row.id)
          .catch((error: unknown) => check(`clean-up: the test customer ${row.id} at Stripe could be removed`, false, String((error as Error).message)));
      }
      const shares = callIds.length > 0 ? (await db.select({ id: schema.payments.id }).from(schema.payments).where(inArray(schema.payments.callId, callIds))).map((row) => row.id) : [];
      await db.transaction(async (tx) => {
        if (shares.length > 0) {
          await tx.delete(schema.hostDebts).where(inArray(schema.hostDebts.paymentId, shares));
          await tx.delete(schema.refunds).where(inArray(schema.refunds.paymentId, shares));
          await tx.delete(schema.ledgerEntries).where(inArray(schema.ledgerEntries.paymentId, shares));
          await tx.delete(schema.collectionItems).where(inArray(schema.collectionItems.paymentId, shares));
          await tx.delete(schema.collections).where(inArray(schema.collections.hostId, ids));
          await tx.delete(schema.moneyOperations).where(inArray(schema.moneyOperations.paymentId, shares));
          await tx.delete(schema.payments).where(inArray(schema.payments.id, shares));
        }
        if (callIds.length > 0) {
          await tx.delete(schema.attendanceEvents).where(inArray(schema.attendanceEvents.callId, callIds));
          await tx.delete(schema.calls).where(inArray(schema.calls.id, callIds));
        }
        await tx.delete(schema.uncollectedTries).where(inArray(schema.uncollectedTries.hostId, ids));
        await tx.delete(schema.agreementAcceptances).where(inArray(schema.agreementAcceptances.userId, ids));
        await tx.delete(schema.hostSettings).where(inArray(schema.hostSettings.userId, ids));
        await tx.delete(schema.hostProfiles).where(inArray(schema.hostProfiles.userId, ids));
        await tx.delete(schema.stripeCustomers).where(inArray(schema.stripeCustomers.userId, ids));
        await tx.delete(schema.emailOutbox).where(inArray(schema.emailOutbox.to, people.map((one) => one.email)));
        await tx.delete(schema.user).where(inArray(schema.user.id, ids));
      });
    }
    const left = ids.length > 0 ? await db.select({ id: schema.user.id }).from(schema.user).where(inArray(schema.user.id, ids)) : [];
    check("afterwards: none of this run's people is left here", left.length === 0, { people: left.length });
    if (atStripe.size > 0) console.log(`      (${atStripe.size} test account(s) with a test balance stay at Stripe as history: ${[...atStripe].join(", ")})`);
  }
  console.log(failures === 0 ? "\nAll checks passed." : `\n${failures} check(s) FAILED.`);
  process.exit(failures === 0 ? 0 : 1);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
