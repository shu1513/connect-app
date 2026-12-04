/**
 * Testing tool: a membership with a host who is paid in the host's own name
 * (plans/78-six-more-host-countries/05-memberships.md, "Way 1"), against Stripe's test mode and
 * this computer's test database. No real money moves.
 *
 * Piece 5a, the month's payment. For a host in Australia and one in Japan, with the app's own
 * functions:
 *   1. a member joins with a card from the host's own country: the hold tells Stripe that the
 *      host's account is the seller and where the money goes, and keeps the card; the taking gives
 *      Connect the fee to the cent of the books; the month has ONE payment of its own in the
 *      books, and what arrived in the host's own money is exactly what Stripe's balance shows;
 *   2. that payment cannot be collected while the month runs;
 *   3. a member call that uses time is a record only: no fee, no share, nothing moves at Stripe;
 *   4. a second member pays with a card from the United States: the fee is the one for a card
 *      from elsewhere;
 *   5. at the month's end the expired time makes no payment of its own, and the next month is
 *      held in the background with the kept card, again in the host's name.
 *
 * Piece 5b, money that goes back to the member before the host has collected the month:
 *   6. time given back while the month runs is free again, and nothing moves at Stripe;
 *   7. at the month's end, time that came back because of the host is paid back to the card: Stripe
 *      takes it out of the host's own account, the fee on it goes back to the cent, and the account
 *      holds exactly what the books say;
 *   8. time given back after the month's end goes the same way;
 *   9. a cancellation within 14 days pays the whole month back, and the host's account is where it
 *      was before the taking;
 * Piece 5c, the month is over and the host collects (listed after 10 below):
 *  11. a finished month's own payment can be collected from one day after the month's end;
 *  12. a month paid with Stripe's test card whose money is available at once is collected for real:
 *      one payment to the host's bank, less the collection charge; time given back just before
 *      opens the month again and makes the collection wait; after collecting, nothing is given back.
 *
 *  10. (once per run) a pay-back that fails at the member's bank is owed again, and the next try
 *      does not take the money out of the host's account a second time; also not when the books
 *      never learned of the first try (pretended: its mark is taken away by hand).
 *
 * What is real and what is pretended:
 *   real       every request to Stripe (the hold, the taking, the next month's hold, every pay-back
 *              and the fee that goes back with it).
 *   pretended  that someone could apply from these countries (part 6); the host's typing on
 *              Stripe's form (as in host-way-call-check.ts); the joining (the membership is
 *              written at its card step, as in membership-check.ts); the member's call (written
 *              straight into the database); the waiting (a later clock is handed to the functions).
 *
 * It only ever acts on its own records: its people's ids start "hm-<run>-", their email is
 * "hostwaymember-<run>-<number>@example.com". At the end it removes exactly what it made here and,
 * at Stripe, its test accounts and test customers, each by its exact id. The switch for
 * memberships is put back as it was.
 *
 * Usage: npx tsx scripts/host-way-member-check.ts            (Australia and Japan)
 *        npx tsx scripts/host-way-member-check.ts --only=NZ
 */
import { config } from "dotenv";
config({ path: ".env.local", quiet: true });

import { randomUUID } from "node:crypto";
import { eq, inArray, sql } from "drizzle-orm";
import { requireLocalDatabase } from "./local-only";
import { hostsTyping, TEST_HOSTS } from "./host-way-test-hosts";

let failures = 0;
function check(label: string, ok: boolean, detail: unknown = "") {
  console.log(`${ok ? "  ok  " : " FAIL "} ${label}${!ok && detail !== "" ? `  (${(typeof detail === "string" ? detail : JSON.stringify(detail)).slice(0, 600)})` : ""}`);
  if (!ok) failures++;
}

async function main() {
  if (!process.env.STRIPE_SECRET_KEY?.startsWith("sk_test_")) throw new Error("This script only runs with a Stripe test key.");
  requireLocalDatabase();
  const { db, schema } = await import("../src/db");
  const { stripe } = await import("../src/lib/payments/stripe");
  const { refreshPayoutsReady } = await import("../src/lib/payments/hosts");
  const { payoutAccountRequest, statementSuffix } = await import("../src/lib/payments/host-account");
  const { noteHostSide, settleHostSideAfterRefund } = await import("../src/lib/payments/host-side");
  const { splitAfterRefunds } = await import("../src/lib/payments/pricing");
  const { inOwnMoney } = await import("../src/lib/payments/own-money");
  const { giveTimeBack } = await import("../src/lib/membership/give-back");
  const { applyPayBackOutcome, payBackFailedLate, sendPayBack } = await import("../src/lib/membership/payback");
  const { cancelWithin14Days } = await import("../src/lib/membership/fourteen-days");
  const { cleanUpEnding } = await import("../src/lib/membership/ending");
  const { collectEarnings, unsentEarnings } = await import("../src/lib/payments/collect");
  const { MoneyError } = await import("../src/lib/payments/operations");
  const { hostWayFeeCents, paymentTermsFor } = await import("../src/lib/payments/pay-way");
  const { membershipsOnFor, setSwitches, switches } = await import("../src/lib/safety/switches");
  const C = await import("../src/lib/membership/charge");
  const { closeMonth } = await import("../src/lib/membership/close");
  const { closeMemberPayment } = await import("../src/lib/membership/calls");
  const L = await import("../src/lib/membership/locks");
  const Mo = await import("../src/lib/membership/months");

  const countries = process.argv.find((arg) => arg.startsWith("--only="))?.slice("--only=".length).split(",") ?? ["AU", "JP"];
  for (const country of countries) if (!TEST_HOSTS[country] || TEST_HOSTS[country].bankOnlyByForm || !TEST_HOSTS[country].homeCard) throw new Error(`A script cannot try a membership in ${country}.`);

  const MIN = 60_000;
  const DAY = 24 * 60 * MIN;
  const RUN = randomUUID().slice(0, 8);
  const months = schema.membershipMonths;
  /** A month of 2 hours at $7.50 per 15 minutes: $60.00. */
  const PRICE = 750;
  const MINUTES = 120;
  const TOTAL = 6000;
  type Person = { id: string; name: string; email: string };
  let made = 0;
  /** Every person, test account and call this run made, noted the moment it exists: only these are removed. */
  const people: Person[] = [];
  const atStripe = new Set<string>();
  /** Test customers that could not be removed at Stripe: said at the end, with their ids, and the run fails. */
  const customersLeft: string[] = [];
  const callIds: string[] = [];
  const before = await switches();

  async function person(kind: string, name: string): Promise<Person> {
    const n = ++made;
    const stamp = new Date();
    const row = { id: `hm-${RUN}-${n}-${kind}`, name, email: `hostwaymember-${RUN}-${n}@example.com` };
    await db.insert(schema.user).values({ ...row, emailVerified: true, adultConfirmedAt: stamp, termsAcceptedAt: stamp, termsVersion: "check", timeZone: "America/New_York" });
    people.push(row);
    return row;
  }
  /** A host in that country with a payout account Stripe has activated, 3 hours a week, and a membership of 2 hours at $7.50. */
  async function readyHost(country: string, displayName: string): Promise<{ host: Person; accountId: string }> {
    const host = await person("host", displayName);
    const stamp = new Date();
    const handle = `hm${RUN}${host.id.split("-")[2]}`;
    await db.insert(schema.hostProfiles).values({ userId: host.id, handle, handleKey: handle, displayName, pricePer15Cents: 1000, status: "approved", sellerKind: "private", country, languages: ["en"], usConfirmedAt: stamp });
    const account = (await stripe().v2.core.accounts.create({ ...payoutAccountRequest(host, country, "https://accessible.stripe.com").params, dashboard: "none" } as never)) as unknown as { id: string };
    atStripe.add(account.id);
    await stripe().accounts.update(account.id, hostsTyping(country, host.email) as never);
    await db.insert(schema.hostSettings).values({ userId: host.id, stripeAccountId: account.id });
    await db.insert(schema.hostCalendars).values({ userId: host.id, timeZone: "America/New_York", lengths: "30", noticeHours: 24, horizonWeeks: 2, breakMinutes: 5 });
    await db.insert(schema.weeklyHours).values({ hostId: host.id, weekday: 1, startMinute: 540, endMinute: 720 });
    await db.insert(schema.membershipOffers).values({ hostId: host.id, on: true, pricePer15Cents: PRICE, includedMinutes: MINUTES });
    let ready = false;
    for (let i = 0; i < 60 && !ready; i++) {
      if (i > 0) await new Promise((resolve) => setTimeout(resolve, 4000));
      ready = await refreshPayoutsReady(host.id);
    }
    if (!ready) throw new Error(`Stripe did not make the test account in ${country} ready within four minutes.`);
    return { host, accountId: account.id };
  }
  /** A membership at the card step: written straight into the database, with its agreement and its first month (as in membership-check.ts). */
  async function atCardStep(host: Person, name: string): Promise<{ member: Person; membershipId: string; monthId: string }> {
    const member = await person("member", name);
    const at = new Date();
    return db.transaction(async (tx) => {
      await L.lockCalendar(tx, host.id);
      const [m] = await tx
        .insert(schema.memberships)
        .values({ hostId: host.id, customerId: member.id, status: "joining", period: 1, ownPricePer15Cents: PRICE, ownMinutes: MINUTES, inviteId: randomUUID(), invitedAt: at, inviteExpiresAt: new Date(at.getTime() + DAY), inviteOfferVersion: 1, inviteMinutes: MINUTES })
        .returning();
      const [agreement] = await tx.insert(schema.membershipAgreements).values({ membershipId: m.id, requestId: randomUUID(), kind: "joined", offerVersion: 1, pricePer15Cents: PRICE, minutes: MINUTES, cardWordingVersion: "check", firstMonthNumber: 1, at }).returning();
      const [agreed] = await tx.update(schema.memberships).set({ agreementId: agreement.id }).where(eq(schema.memberships.id, m.id)).returning();
      const month = await C.writeDownMonth(tx, agreed, { originKey: `agreement:${agreement.id}`, agreementId: agreement.id, pricePer15Cents: PRICE, includedMinutes: MINUTES, cardStepExpiresAt: new Date(at.getTime() + 30 * MIN) }, at);
      return { member, membershipId: m.id, monthId: month.id };
    });
  }
  const M = async (id: string) => (await db.select().from(months).where(eq(months.id, id)))[0];
  /** Pays a month the way the member's browser would, with one of Stripe's test cards. */
  async function pay(monthId: string, memberId: string, card: string) {
    if (!(await C.payNow({ monthId, memberId }))) return M(monthId);
    await stripe().paymentIntents.confirm((await M(monthId)).stripePaymentIntentId!, { payment_method: card, return_url: "https://example.com/return" });
    return C.syncMonth(monthId, new Date());
  }
  const linesOf = (monthId: string) => db.select().from(schema.membershipRefunds).where(eq(schema.membershipRefunds.monthId, monthId)).orderBy(schema.membershipRefunds.createdAt);
  /** Sends every pay-back of a month that is owed, as the helper's job does, and gives the month's lines back. */
  async function sendOwed(monthId: string, now: Date = new Date()) {
    for (const line of await linesOf(monthId)) if (line.status === "owed") await sendPayBack(line.id, now);
    return linesOf(monthId);
  }
  /** A member call that used this much of the month: written straight into the database, and closed with the app's own function. */
  async function memberCall(host: Person, member: Person, monthId: string, cents: number, endedAgoMs = 10 * MIN): Promise<string> {
    const callEnd = new Date(Date.now() - endedAgoMs);
    return db.transaction(async (tx) => {
      const locked = await L.lockForMonth(tx, monthId);
      const [call] = await tx.insert(schema.calls).values({ hostId: host.id, customerId: member.id, startsAt: new Date(callEnd.getTime() - 30 * MIN), endsAt: callEnd, roomName: `hostwaymember-${randomUUID()}`, pricePer15Cents: PRICE }).returning();
      callIds.push(call.id);
      const { hostCausedCents } = await Mo.setAside(tx, locked.month, cents);
      const [payment] = await tx
        .insert(schema.payments)
        .values({ kind: "member_call", callId: call.id, monthId, coversFrom: call.startsAt, coversUntil: call.endsAt, pricePer15Cents: PRICE, bookedCents: cents, hostCausedCents, feePercentBps: locked.month.feePercentBps, feeFixedCents: 0, feeForeignCardBps: locked.month.feeForeignCardBps, status: "held", heldAt: new Date(), cardCountry: locked.month.cardCountry })
        .returning();
      await closeMemberPayment(tx, call, payment, { usedCents: cents, what: "check", hostCaused: "all" }, new Date());
      return payment.id;
    });
  }
  /** The next month that a closing wrote down and held in the background is let go again: a check renews nothing. */
  async function letGoNext(membershipId: string, monthId: string, at: Date) {
    const [membership] = await db.select().from(schema.memberships).where(eq(schema.memberships.id, membershipId));
    if (membership?.currentMonthId && membership.currentMonthId !== monthId) await C.abandonMonth(membership.currentMonthId, "ending", at);
  }
  const ownPayment = async (monthId: string) => (await db.select().from(schema.payments).where(sql`${schema.payments.monthId} = ${monthId} and ${schema.payments.kind} = 'member_month'`))[0];
  const ledger = async (where: ReturnType<typeof sql>, kind: string) =>
    (await db.select({ total: sql<number>`coalesce(sum(${schema.ledgerEntries.amountCents}), 0)::int`, lines: sql<number>`count(*)::int` }).from(schema.ledgerEntries).where(sql`${where} and ${schema.ledgerEntries.kind} = ${kind}`))[0];

  try {
    for (const country of countries) {
      const test = TEST_HOSTS[country];
      console.log(`\n${country}: a membership with a host who is paid in the host's own name`);
      const { host, accountId } = await readyHost(country, `Tom ${country}`);
      const inAccount = async () => {
        const balance = await stripe().balance.retrieve({}, { stripeAccount: accountId });
        const of = (lines: Array<{ amount: number; currency: string }>) => lines.filter((line) => line.currency === test.currency).reduce((sum, line) => sum + line.amount, 0);
        return of(balance.available) + of(balance.pending);
      };

      // The guard of part 5: off for such a host, unless a check says otherwise.
      await setSwitches({ memberships: "everyone", membershipsHosts: [] });
      delete process.env.HOST_WAY_MEMBERSHIPS;
      const guarded = await membershipsOnFor(host.id);
      process.env.HOST_WAY_MEMBERSHIPS = "on";
      check(`${country}: the guard still keeps memberships off for this host, and this check alone sets it aside`, guarded === false && (await membershipsOnFor(host.id)) === true, { guarded });

      // --- 1. A member joins, with a card from the host's own country.
      const first = await atCardStep(host, "Maria Home");
      const written = await M(first.monthId);
      const terms = paymentTermsFor(country);
      check(
        `${country}: the month is written down as paid in the host's name, with the fee terms of the host's country`,
        written.sellerCountry === country && written.feePercentBps === terms.feePercentBps && written.feeFixedCents === terms.feeFixedCents && written.feeForeignCardBps === terms.feeForeignCardBps && written.feeNearCardBps === terms.feeNearCardBps && written.totalCents === TOTAL,
        written,
      );
      const emptyBefore = await inAccount();
      const held = await pay(first.monthId, first.member.id, test.homeCard!);
      const intent = await stripe().paymentIntents.retrieve(held.stripePaymentIntentId!);
      check(
        `${country}: the hold names the host's account as the seller and as where the money goes, carries the host's short name, and keeps the card`,
        held.status === "held" && intent.status === "requires_capture" && intent.on_behalf_of === accountId && intent.transfer_data?.destination === accountId && intent.statement_descriptor_suffix === statementSuffix(`Tom ${country}`) && intent.setup_future_usage === "off_session" && held.cardCountry === country,
        { status: held.status, stripe: intent.status, seller: intent.on_behalf_of, to: intent.transfer_data?.destination, suffix: intent.statement_descriptor_suffix, keeps: intent.setup_future_usage, card: held.cardCountry },
      );
      const taken = await C.takeMonth(first.monthId, new Date());
      const fee = hostWayFeeCents(taken, TOTAL);
      const charge = await stripe().charges.retrieve(taken.stripeChargeId!, { expand: ["application_fee"] });
      const feeAtStripe = typeof charge.application_fee === "object" ? (charge.application_fee?.amount ?? null) : null;
      const own = await ownPayment(first.monthId);
      check(
        `${country}: the taking gives Connect the fee of the books to the cent (${fee} cents of $60.00), and the month runs`,
        taken.status === "running" && taken.freeCents === TOTAL && charge.amount_captured === TOTAL && feeAtStripe === fee && fee > 0 && fee < TOTAL,
        { status: taken.status, free: taken.freeCents, captured: charge.amount_captured, feeAtStripe, fee },
      );
      const everyOwn = await db.select({ id: schema.payments.id }).from(schema.payments).where(eq(schema.payments.monthId, first.monthId));
      check(
        `${country}: the month has one payment of its own in the books: the whole month, the fee and the host's share, in the host's name, and no day yet to collect it`,
        everyOwn.length === 1 && own?.kind === "member_month" && own.status === "charged" && own.chargedCents === TOTAL && own.originalFeeCents === fee && own.originalHostShareCents === TOTAL - fee && own.sellerCountry === country && own.stripeChargeId === taken.stripeChargeId && own.cardCountry === country && own.transferStatus === "not_due" && own.transferDueAt === null && own.callId === null,
        own,
      );
      const feeLine = await ledger(sql`${schema.ledgerEntries.paymentId} = ${own.id}`, "platform_fee");
      const shareLine = await ledger(sql`${schema.ledgerEntries.paymentId} = ${own.id}`, "host_share");
      const chargeLine = await ledger(sql`${schema.ledgerEntries.monthId} = ${first.monthId}`, "customer_charge");
      check(`${country}: the books have one line each for the charge, the fee and the host's share`, chargeLine.total === TOTAL && chargeLine.lines === 1 && feeLine.total === fee && feeLine.lines === 1 && shareLine.total === TOTAL - fee && shareLine.lines === 1, { chargeLine, feeLine, shareLine });
      for (let i = 0; i < 10 && !(await noteHostSide(own.id)); i++) await new Promise((resolve) => setTimeout(resolve, 1500));
      const noted = await ownPayment(first.monthId);
      const afterFirst = await inAccount();
      check(
        `${country}: what arrived in the host's own money is written down, and the host's Stripe account holds exactly that`,
        noted.hostCurrency === test.currency && (noted.hostNetAmount ?? 0) > 0 && (noted.hostArrivedAmount ?? 0) > (noted.hostNetAmount ?? 0) && afterFirst - emptyBefore === noted.hostNetAmount,
        { currency: noted.hostCurrency, arrived: noted.hostArrivedAmount, net: noted.hostNetAmount, before: emptyBefore, after: afterFirst },
      );

      // --- 2. Nothing of it can be collected while the month runs.
      const waiting = (await unsentEarnings(new Date(), host.id)).filter((one) => one.payment.id === own.id);
      let refused: string | null = null;
      try {
        await collectEarnings({ hostId: host.id, collectionId: randomUUID(), startedBy: host.id, now: new Date() });
      } catch (error) {
        if (!(error instanceof MoneyError)) throw error;
        refused = error.message;
      }
      check(`${country}: the month's payment is listed as waiting, and "Collect earnings" has nothing to collect`, waiting.length === 1 && waiting[0].heldBack !== null && waiting[0].shareCents === TOTAL - fee && refused !== null && (await ownPayment(first.monthId)).transferStatus === "not_due", { waiting: waiting.map((one) => one.heldBack), refused });

      // --- 3. A member call that uses 30 minutes ($15.00): a record of the time used, and nothing else.
      const callPaymentId = await memberCall(host, first.member, first.monthId, 1500);
      const [used] = await db.select().from(schema.payments).where(eq(schema.payments.id, callPaymentId));
      const usedLines = await db.select({ id: schema.ledgerEntries.id }).from(schema.ledgerEntries).where(eq(schema.ledgerEntries.paymentId, callPaymentId));
      const afterCall = await M(first.monthId);
      const ownAfterCall = await ownPayment(first.monthId);
      check(
        `${country}: a member call that used $15.00 is a record of the time used: no fee, no share, nothing to collect, no line in the books`,
        used.status === "charged" && used.chargedCents === 1500 && used.originalFeeCents === 0 && used.originalHostShareCents === 0 && used.transferStatus === "not_owed" && used.transferDueAt === null && used.sellerCountry === null && usedLines.length === 0,
        { status: used.status, charged: used.chargedCents, fee: used.originalFeeCents, share: used.originalHostShareCents, transfer: used.transferStatus, lines: usedLines.length },
      );
      check(
        `${country}: the month counts the $15.00 as used, its own payment is untouched, and nothing moved in the host's Stripe account`,
        afterCall.usedCents === 1500 && afterCall.freeCents === TOTAL - 1500 && afterCall.setAsideCents === 0 && ownAfterCall.hostNetAmount === noted.hostNetAmount && ownAfterCall.refundedCents === 0 && (await inAccount()) === afterFirst,
        { used: afterCall.usedCents, free: afterCall.freeCents, net: ownAfterCall.hostNetAmount },
      );

      // --- 4. A second member pays with a card from the United States: the fee for a card from elsewhere.
      const second = await atCardStep(host, "Maria Abroad");
      await pay(second.monthId, second.member.id, "pm_card_visa");
      const takenAbroad = await C.takeMonth(second.monthId, new Date());
      const feeAbroad = hostWayFeeCents(takenAbroad, TOTAL);
      const chargeAbroad = await stripe().charges.retrieve(takenAbroad.stripeChargeId!, { expand: ["application_fee"] });
      const ownAbroad = await ownPayment(second.monthId);
      check(
        `${country}: with a card from the United States the fee is the one for a card from elsewhere (${feeAbroad} cents), at Stripe as in the books`,
        takenAbroad.status === "running" && takenAbroad.cardCountry === "US" && (typeof chargeAbroad.application_fee === "object" ? chargeAbroad.application_fee?.amount : null) === feeAbroad && ownAbroad.originalFeeCents === feeAbroad && (terms.feeForeignCardBps > 0 ? feeAbroad > fee : feeAbroad === fee),
        { card: takenAbroad.cardCountry, feeAbroad, fee, atStripe: typeof chargeAbroad.application_fee === "object" ? chargeAbroad.application_fee?.amount : null },
      );
      for (let i = 0; i < 10 && !(await noteHostSide(ownAbroad.id)); i++) await new Promise((resolve) => setTimeout(resolve, 1500));
      const notedAbroad = await ownPayment(second.monthId);
      check(`${country}: the host's Stripe account holds exactly the two months' money the books say`, (await inAccount()) - emptyBefore === (noted.hostNetAmount ?? 0) + (notedAbroad.hostNetAmount ?? -1), { first: noted.hostNetAmount, second: notedAbroad.hostNetAmount, account: (await inAccount()) - emptyBefore });

      // --- 5. The second month ends with nothing used: the time expires, and the next month is held with the kept card.
      const end = new Date(takenAbroad.endsAt!.getTime() + MIN);
      await closeMonth(second.monthId, end);
      const ended = await M(second.monthId);
      const rowsOfEnded = await db.select({ kind: schema.payments.kind }).from(schema.payments).where(eq(schema.payments.monthId, second.monthId));
      check(
        `${country}: at the month's end all $60.00 have expired, and they make no payment of their own: the month still has its one`,
        ended.status === "finished" && ended.expiredCents === TOTAL && ended.freeCents === 0 && rowsOfEnded.length === 1 && rowsOfEnded[0].kind === "member_month" && (await ownPayment(second.monthId)).hostNetAmount === notedAbroad.hostNetAmount,
        { status: ended.status, expired: ended.expiredCents, rows: rowsOfEnded },
      );
      const [membership] = await db.select().from(schema.memberships).where(eq(schema.memberships.id, second.membershipId));
      const next = membership.currentMonthId && membership.currentMonthId !== second.monthId ? await M(membership.currentMonthId) : null;
      const nextIntent = next?.stripePaymentIntentId ? await stripe().paymentIntents.retrieve(next.stripePaymentIntentId) : null;
      check(
        `${country}: the next month is held in the background with the kept card, again in the host's name`,
        next?.status === "held" && next.sellerCountry === country && nextIntent?.status === "requires_capture" && nextIntent.on_behalf_of === accountId && nextIntent.transfer_data?.destination === accountId,
        { status: next?.status, seller: next?.sellerCountry, stripe: nextIntent?.status, onBehalfOf: nextIntent?.on_behalf_of },
      );
      if (next) {
        const givenUp = await C.abandonMonth(next.id, "ending", end);
        check(`${country}: that hold is let go again`, givenUp.status === "given_up", givenUp.status);
      }

      // =====================================================================================================
      // Piece 5b: money that goes back to the member before the host has collected the month.
      // =====================================================================================================
      /** What Stripe has for a month's charge: the fee it has given back, and how much of the host's money it took back. */
      const atStripeFor = async (chargeId: string) => {
        const seen = await stripe().charges.retrieve(chargeId, { expand: ["application_fee", "transfer"] });
        const feeOf = seen.application_fee && typeof seen.application_fee === "object" ? seen.application_fee : null;
        const transfer = seen.transfer && typeof seen.transfer === "object" ? seen.transfer : null;
        return { refunded: seen.amount_refunded, feeBack: feeOf?.amount_refunded ?? -1, transferAmount: transfer?.amount ?? -1, reversed: transfer?.amount_reversed ?? -1 };
      };
      const settle = async (paymentId: string) => {
        let done = false;
        for (let i = 0; i < 10 && !done; i++) {
          if (i > 0) await new Promise((resolve) => setTimeout(resolve, 1500));
          done = await settleHostSideAfterRefund(paymentId);
        }
        return done;
      };
      const feeLeft = (payment: { chargedCents: number | null; originalHostShareCents: number | null }, refundedCents: number) => splitAfterRefunds({ chargeCents: payment.chargedCents!, refundedCents, originalHostShareCents: payment.originalHostShareCents! }).feeCents;

      // --- 6. The host gives $5.00 of the call back while the month runs: it is free again, and nothing moves at Stripe.
      const accountBefore6 = await inAccount();
      const toFree = await giveTimeBack({ paymentId: callPaymentId, amountCents: 500, decidedBy: host.id, decidedAs: "host", reason: null, requestId: randomUUID() });
      const month6 = await M(first.monthId);
      const call6 = (await db.select().from(schema.payments).where(eq(schema.payments.id, callPaymentId)))[0];
      const callLines6 = await db.select({ id: schema.ledgerEntries.id }).from(schema.ledgerEntries).where(eq(schema.ledgerEntries.paymentId, callPaymentId));
      check(
        `${country}: 5b: $5.00 of the call given back while the month runs is free again: nothing is owed to the card, the month's own payment is untouched, nothing moved at Stripe`,
        toFree === "free" && month6.usedCents === 1000 && month6.freeCents === TOTAL - 1000 && month6.hostCausedCents === 500 && call6.refundedCents === 500 && call6.transferStatus === "not_owed" && callLines6.length === 0 && (await ownPayment(first.monthId)).refundedCents === 0 && (await linesOf(first.monthId)).length === 0 && (await inAccount()) === accountBefore6,
        { toFree, used: month6.usedCents, free: month6.freeCents, hostCaused: month6.hostCausedCents, callLines: callLines6.length },
      );

      // --- 7. The month ends: the $5.00 that came back because of the host is paid back to the card, out of the host's account.
      const end1 = new Date(taken.endsAt!.getTime() + MIN);
      await closeMonth(first.monthId, end1);
      await letGoNext(first.membershipId, first.monthId, end1);
      const sent7 = await sendOwed(first.monthId, end1);
      const own7before = await ownPayment(first.monthId);
      const settled7 = await settle(own7before.id);
      const own7 = await ownPayment(first.monthId);
      const month7 = await M(first.monthId);
      const stripe7 = await atStripeFor(taken.stripeChargeId!);
      const refund7 = sent7[0]?.stripeRefundId ? await stripe().refunds.retrieve(sent7[0].stripeRefundId) : null;
      const feeBack7 = fee - feeLeft(own7, 500);
      check(
        `${country}: 5b: at the month's end the $5.00 is paid back to the card, and Stripe took it out of the host's own account (the pay-back carries a taking-back of the host's money, and is marked so)`,
        sent7.length === 1 && sent7[0].sourceKey === `monthend:${first.monthId}` && sent7[0].amountCents === 500 && sent7[0].status === "done" && sent7[0].hostSideTaken === true && Boolean(refund7?.transfer_reversal) && refund7?.amount === 500 && month7.status === "finished" && month7.paidBackCents === 500 && month7.expiredCents === TOTAL - 1500 && month7.usedCents === 1000,
        { lines: sent7.map((line) => ({ key: line.sourceKey, cents: line.amountCents, status: line.status, taken: line.hostSideTaken })), reversal: refund7?.transfer_reversal ?? null, month: month7.status, paidBack: month7.paidBackCents },
      );
      const feeLine7 = await ledger(sql`${schema.ledgerEntries.paymentId} = ${own7.id}`, "platform_fee");
      const shareLine7 = await ledger(sql`${schema.ledgerEntries.paymentId} = ${own7.id}`, "host_share");
      check(
        `${country}: 5b: the month's own payment says $5.00 is refunded, its fee shrank in proportion (${feeBack7} cents went back to the host at Stripe, to the cent), and the books add up`,
        own7before.refundedCents === 500 && settled7 && own7.hostSideRefundedCents === 500 && own7.transferStatus === "not_due" && feeBack7 > 0 && stripe7.feeBack === feeBack7 && stripe7.refunded === 500 && feeLine7.total === fee - feeBack7 && shareLine7.total === TOTAL - 500 - (fee - feeBack7),
        { refunded: own7before.refundedCents, settled7, feeBack7, atStripe: stripe7, feeLine7, shareLine7 },
      );
      check(
        `${country}: 5b: the host's Stripe account holds exactly what the books say is the host's of the two months`,
        (own7.hostNetAmount ?? 0) > 0 && (own7.hostNetAmount ?? 0) < (noted.hostNetAmount ?? 0) && (await inAccount()) - emptyBefore === (own7.hostNetAmount ?? 0) + (notedAbroad.hostNetAmount ?? 0),
        { before: noted.hostNetAmount, now: own7.hostNetAmount, account: (await inAccount()) - emptyBefore, other: notedAbroad.hostNetAmount },
      );

      // --- 8. After the month's end the host gives $4.00 more of the call back: now it goes to the card, the same way.
      const toCard = await giveTimeBack({ paymentId: callPaymentId, amountCents: 400, decidedBy: host.id, decidedAs: "host", reason: null, requestId: randomUUID(), now: end1 });
      const sent8 = await sendOwed(first.monthId, end1);
      const settled8 = await settle(own7.id);
      const own8 = await ownPayment(first.monthId);
      const month8 = await M(first.monthId);
      const stripe8 = await atStripeFor(taken.stripeChargeId!);
      check(
        `${country}: 5b: $4.00 given back after the month's end goes to the card and out of the host's account; the month's own payment says $9.00 is refunded, the fee went back to the cent, and the account holds what the books say`,
        toCard === "card" && sent8.length === 2 && sent8.every((line) => line.status === "done" && line.hostSideTaken) && own8.refundedCents === 900 && settled8 && own8.hostSideRefundedCents === 900 && stripe8.refunded === 900 && stripe8.feeBack === fee - feeLeft(own8, 900) && month8.status === "finished" && month8.usedCents === 600 && month8.paidBackCents === 900 && (await inAccount()) - emptyBefore === (own8.hostNetAmount ?? 0) + (notedAbroad.hostNetAmount ?? 0),
        { toCard, lines: sent8.map((line) => [line.status, line.hostSideTaken]), refunded: own8.refundedCents, atStripe: stripe8, month: month8.status, used: month8.usedCents, paidBack: month8.paidBackCents },
      );

      // --- 9. A member cancels within 14 days, with nothing used: all of it goes back, and the host's account is as before the taking.
      const accountBefore9 = await inAccount();
      const third = await atCardStep(host, "Maria Leaves");
      await pay(third.monthId, third.member.id, test.homeCard!);
      const taken9 = await C.takeMonth(third.monthId, new Date());
      const own9taken = await ownPayment(third.monthId);
      for (let i = 0; i < 10 && !(await noteHostSide(own9taken.id)); i++) await new Promise((resolve) => setTimeout(resolve, 1500));
      const arrived9 = (await inAccount()) - accountBefore9;
      await cancelWithin14Days({ membershipId: third.membershipId, by: { as: "member", memberId: third.member.id }, shownMonthId: third.monthId });
      await cleanUpEnding(third.membershipId);
      const sent9 = await sendOwed(third.monthId);
      const settled9 = await settle(own9taken.id);
      const own9 = await ownPayment(third.monthId);
      const month9 = await M(third.monthId);
      const stripe9 = await atStripeFor(taken9.stripeChargeId!);
      check(
        `${country}: 5b: a cancellation within 14 days with nothing used pays the whole $60.00 back: the month's own payment owes the host nothing, the whole fee went back, and the host's Stripe account is where it was before the taking`,
        arrived9 > 0 && sent9.length === 1 && sent9[0].amountCents === TOTAL && sent9[0].status === "done" && sent9[0].hostSideTaken && month9.paidBackCents === TOTAL && own9.refundedCents === TOTAL && own9.transferStatus === "not_owed" && settled9 && own9.hostNetAmount === 0 && stripe9.refunded === TOTAL && stripe9.feeBack === own9.originalFeeCents && stripe9.reversed === stripe9.transferAmount && (await inAccount()) === accountBefore9,
        { arrived9, lines: sent9.map((line) => [line.sourceKey, line.amountCents, line.status, line.hostSideTaken]), paidBack: month9.paidBackCents, own: { refunded: own9.refundedCents, transfer: own9.transferStatus, net: own9.hostNetAmount }, atStripe: stripe9, account: (await inAccount()) - accountBefore9 },
      );

      // --- 10. A pay-back that fails at the member's bank (once per run: it is Stripe's own behaviour, and takes minutes).
      /** The own payment of that month, whose pay-back stays owed: piece 5c shows that it cannot be collected. */
      let unsettledOwnId: string | null = null;
      if (country === countries[0]) {
        const fourth = await atCardStep(host, "Maria Bank Refuses");
        await pay(fourth.monthId, fourth.member.id, "pm_card_refundFail");
        const taken10 = await C.takeMonth(fourth.monthId, new Date());
        const own10taken = await ownPayment(fourth.monthId);
        unsettledOwnId = own10taken.id;
        for (let i = 0; i < 10 && !(await noteHostSide(own10taken.id)); i++) await new Promise((resolve) => setTimeout(resolve, 1500));
        const call10 = await memberCall(host, fourth.member, fourth.monthId, 1500);
        const end10 = new Date(taken10.endsAt!.getTime() + MIN);
        await closeMonth(fourth.monthId, end10);
        await letGoNext(fourth.membershipId, fourth.monthId, end10);
        // All of the call's $15.00 is given back after the month's end: owed to the card.
        await giveTimeBack({ paymentId: call10, amountCents: 1500, decidedBy: host.id, decidedAs: "host", reason: null, requestId: randomUUID(), now: end10 });
        const [line10] = await sendOwed(fourth.monthId, end10);
        const settled10 = await settle(own10taken.id);
        const own10 = await ownPayment(fourth.monthId);
        const stripe10 = await atStripeFor(taken10.stripeChargeId!);
        const account10 = await inAccount();
        check(
          `${country}: 5b: with a card whose refunds fail, the first try is accepted by Stripe and takes the $15.00 out of the host's account, once`,
          Boolean(line10?.stripeRefundId) && line10.hostSideTaken === true && own10.refundedCents === 1500 && settled10 && stripe10.reversed > 0 && stripe10.reversed < stripe10.transferAmount,
          { line: line10 && { status: line10.status, taken: line10.hostSideTaken, refund: line10.stripeRefundId }, refunded: own10.refundedCents, atStripe: stripe10 },
        );
        // Stripe says one to three minutes later that it failed. (No webhook reaches a script: it is asked by its number.)
        let failed10 = false;
        for (let i = 0; i < 60 && !failed10 && line10?.stripeRefundId; i++) {
          failed10 = (await stripe().refunds.retrieve(line10.stripeRefundId)).status === "failed";
          if (!failed10) await new Promise((resolve) => setTimeout(resolve, 5000));
        }
        if (failed10 && line10.status === "done") await payBackFailedLate(line10.id, line10.stripeRefundId!, "failed at the member's bank (check)");
        else if (failed10) await db.transaction(async (tx) => applyPayBackOutcome(tx, await L.lockForMonth(tx, fourth.monthId), { refundId: line10.id, attempt: line10.attempt, stripeRefundId: line10.stripeRefundId, status: "failed" }, new Date()));
        const owedAgain = (await linesOf(fourth.monthId))[0];
        check(
          `${country}: 5b: when that pay-back fails at the bank it is owed again as a new try, and it stays marked as taken from the host's account`,
          failed10 && owedAgain.status === "owed" && owedAgain.attempt === line10.attempt + 1 && owedAgain.hostSideTaken === true && (await M(fourth.monthId)).toPayBackCents === 1500,
          { failed10, status: owedAgain.status, attempt: owedAgain.attempt, taken: owedAgain.hostSideTaken },
        );
        const triesOf = async () => {
          const rows = await db.select().from(schema.moneyOperations).where(sql`${schema.moneyOperations.monthId} = ${fourth.monthId} and ${schema.moneyOperations.kind} = 'refund'`).orderBy(schema.moneyOperations.createdAt);
          return rows.map((one) => ({ status: one.status, error: one.error?.slice(0, 120) ?? null, ...(JSON.parse(one.params) as { attempt: number; fromHostsAccount?: boolean }) }));
        };
        const refundsAtStripe = async () => (await stripe().refunds.list({ payment_intent: taken10.stripePaymentIntentId!, limit: 100 })).data.length;

        // PRETENDED: the books never learned of that first try (two helpers at the same moment can record a try as
        // "not made" although it reached Stripe). The line is unmarked, and the month's own payment says nothing is refunded.
        await db.update(schema.membershipRefunds).set({ hostSideTaken: false }).where(eq(schema.membershipRefunds.id, owedAgain.id));
        await db.update(schema.payments).set({ refundedCents: 0, hostSideRefundedCents: 0 }).where(eq(schema.payments.id, own10.id));
        // The next try, an hour later, would ask for the host's account again. It finds the failed refund that already
        // took the money, is not sent, and writes the taking down.
        await sendPayBack(owedAgain.id, new Date(Date.now() + 2 * 3_600_000));
        const found = (await linesOf(fourth.monthId))[0];
        const tries2 = await triesOf();
        const settledAgain = await settle(own10.id);
        const ownFound = await ownPayment(fourth.monthId);
        const stripeFound = await atStripeFor(taken10.stripeChargeId!);
        check(
          `${country}: 5b: a try that would ask for the host's account again finds the failed pay-back that already took the money: it is not sent, the taking is written down, and nothing more left the host's account`,
          tries2.length === 2 && tries2[1].attempt === owedAgain.attempt && tries2[1].fromHostsAccount === true && (await refundsAtStripe()) === 1 && found.status === "owed" && found.attempt === owedAgain.attempt + 1 && found.hostSideTaken === true && ownFound.refundedCents === 1500 && settledAgain && ownFound.hostNetAmount === own10.hostNetAmount && stripeFound.reversed === stripe10.reversed && stripeFound.feeBack === stripe10.feeBack && (await inAccount()) === account10,
          { tries: tries2, refunds: await refundsAtStripe(), line: { status: found.status, attempt: found.attempt, taken: found.hostSideTaken }, refunded: ownFound.refundedCents, net: [own10.hostNetAmount, ownFound.hostNetAmount], atStripe: [stripe10, stripeFound] },
        );

        // The try after that does not ask for the host's account, whatever Stripe answers to it.
        await sendPayBack(found.id, new Date(Date.now() + 4 * 3_600_000));
        const tries3 = await triesOf();
        const after10 = await atStripeFor(taken10.stripeChargeId!);
        const ownAfter10 = await ownPayment(fourth.monthId);
        check(
          `${country}: 5b: the try after that does not say "take it from the host's account": nothing more left the host's account, and the month's own payment still says $15.00`,
          tries3.length === 3 && tries3[0].fromHostsAccount === true && tries3[2].attempt === found.attempt && tries3[2].fromHostsAccount === undefined && after10.reversed === stripe10.reversed && (await inAccount()) === account10 && ownAfter10.refundedCents === 1500 && ownAfter10.hostNetAmount === own10.hostNetAmount,
          { tries: tries3, reversedBefore: stripe10.reversed, reversedAfter: after10.reversed, account: [account10, await inAccount()] },
        );
      }

      // =====================================================================================================
      // Piece 5c: the month is over, and the host collects it.
      // =====================================================================================================
      const shareOf = async (paymentId: string, at: Date) => (await unsentEarnings(at, host.id)).find((one) => one.payment.id === paymentId);

      // --- 11. The first month is finished: its own payment has a day, one day after the month's end.
      const month11 = await M(first.monthId);
      const own11 = await ownPayment(first.monthId);
      const farOn = new Date(month11.endsAt!.getTime() + 10 * DAY);
      check(
        `${country}: 5c: a finished month's own payment can be collected from one day after the month's end: not before, and then it is ready`,
        month11.status === "finished" && own11.transferDueAt?.getTime() === month11.endsAt!.getTime() + DAY && (await shareOf(own11.id, end1))?.heldBack === "not_yet" && (await shareOf(own11.id, farOn))?.heldBack === null,
        { month: month11.status, due: own11.transferDueAt, end: month11.endsAt, early: (await shareOf(own11.id, end1))?.heldBack, late: (await shareOf(own11.id, farOn))?.heldBack },
      );
      if (unsettledOwnId) check(`${country}: 5c: a month with a pay-back that is still owed cannot be collected, however long it waits`, (await shareOf(unsettledOwnId, farOn))?.heldBack === "not_yet", (await shareOf(unsettledOwnId, farOn))?.heldBack);

      // --- 12. A month paid with Stripe's test card whose money is available at once, collected for real.
      const fifth = await atCardStep(host, "Maria Quick");
      await pay(fifth.monthId, fifth.member.id, "pm_card_bypassPending");
      const taken12 = await C.takeMonth(fifth.monthId, new Date());
      const fee12 = hostWayFeeCents(taken12, TOTAL);
      const own12taken = await ownPayment(fifth.monthId);
      for (let i = 0; i < 10 && !(await noteHostSide(own12taken.id)); i++) await new Promise((resolve) => setTimeout(resolve, 1500));
      // PRETENDED: the month began 32 days ago and ended two days ago, and its one call was three days ago. So it
      // is over at the real clock, and the other months of this run, which end a month from now, are not.
      await db.update(months).set({ startsAt: new Date(Date.now() - 32 * DAY), endsAt: new Date(Date.now() - 2 * DAY) }).where(eq(months.id, fifth.monthId));
      const call12 = await memberCall(host, fifth.member, fifth.monthId, 1500, 3 * DAY);
      await closeMonth(fifth.monthId, new Date());
      await letGoNext(fifth.membershipId, fifth.monthId, new Date());
      const clock12 = new Date(Date.now() + 60 * MIN);
      const ready12 = (await unsentEarnings(clock12, host.id)).filter((one) => one.heldBack === null);
      check(
        `${country}: 5c: once a month is over and settled, its payment is ready to collect, and it is the only one that is`,
        (await M(fifth.monthId)).status === "finished" && ready12.length === 1 && ready12[0].payment.id === own12taken.id && ready12[0].shareCents === TOTAL - fee12,
        { month: (await M(fifth.monthId)).status, ready: ready12.map((one) => [one.payment.kind, one.shareCents]), all: (await unsentEarnings(clock12, host.id)).map((one) => [one.payment.kind, one.heldBack]) },
      );
      // Time given back now opens the month again: nothing of it is collected until that money has gone back.
      const back12 = await giveTimeBack({ paymentId: call12, amountCents: 200, decidedBy: host.id, decidedAs: "host", reason: null, requestId: randomUUID(), now: clock12 });
      const open12 = (await shareOf(own12taken.id, clock12))?.heldBack;
      let refusedOpen: string | null = null;
      try {
        await collectEarnings({ hostId: host.id, collectionId: randomUUID(), startedBy: host.id, now: clock12 });
      } catch (error) {
        if (!(error instanceof MoneyError)) throw error;
        refusedOpen = error.message;
      }
      check(
        `${country}: 5c: $2.00 given back after that opens the month again: its payment waits and "Collect earnings" has nothing to collect`,
        back12 === "card" && (await M(fifth.monthId)).status === "closed" && open12 === "not_yet" && refusedOpen !== null && (await ownPayment(fifth.monthId)).transferStatus === "not_due",
        { back12, month: (await M(fifth.monthId)).status, open12, refusedOpen },
      );
      await sendOwed(fifth.monthId, clock12);
      const settled12 = await settle(own12taken.id);
      const own12 = await ownPayment(fifth.monthId);
      const before12 = await inAccount();
      const collectionId = randomUUID();
      let pressed: string | null = null;
      try {
        await collectEarnings({ hostId: host.id, collectionId, startedBy: host.id, now: clock12 });
      } catch (error) {
        if (!(error instanceof MoneyError)) throw error;
        pressed = error.message;
      }
      const [made] = await db.select().from(schema.collections).where(eq(schema.collections.id, collectionId));
      const paid = (await stripe().payouts.list({ limit: 20 }, { stripeAccount: accountId })).data.filter((one) => one.metadata?.collectionId === collectionId);
      const sent12 = await ownPayment(fifth.monthId);
      const chargeOwn = inOwnMoney(25, { chargedCents: sent12.chargedCents!, arrivedAmount: sent12.hostArrivedAmount! });
      check(
        `${country}: 5c: when the $2.00 has gone back, the month is finished again and "Collect earnings" is accepted`,
        settled12 && own12.refundedCents === 200 && (await M(fifth.monthId)).status === "finished" && pressed === null && made !== undefined,
        { settled12, refunded: own12.refundedCents, month: (await M(fifth.monthId)).status, pressed },
      );
      check(
        `${country}: 5c: Stripe made one payment to the host's bank for what is the host's of that month, less the 25-cent collection charge, in ${test.currency}; the month's payment is sent, and exactly that left the host's Stripe account`,
        paid.length === 1 && paid[0].currency === test.currency && paid[0].amount === (own12.hostNetAmount ?? 0) - chargeOwn && made?.ownFeeAmount === chargeOwn && chargeOwn > 0 && sent12.transferStatus === "sent" && before12 - (await inAccount()) === own12.hostNetAmount,
        { payouts: paid.map((one) => one.amount), net: own12.hostNetAmount, chargeOwn, taken: made?.ownFeeAmount, status: sent12.transferStatus, left: before12 - (await inAccount()) },
      );
      let afterCollecting: string | null = null;
      try {
        await giveTimeBack({ paymentId: call12, amountCents: 100, decidedBy: host.id, decidedAs: "host", reason: null, requestId: randomUUID(), now: clock12 });
      } catch (error) {
        if (!(error instanceof MoneyError)) throw error;
        afterCollecting = error.message;
      }
      check(`${country}: 5c: after the host has collected the month, time of it cannot be given back here yet, and the app says so`, /already collected this month/.test(afterCollecting ?? ""), afterCollecting);
    }
  } finally {
    // Only what this run made: its people by their exact ids, and at Stripe its test accounts and customers by theirs.
    await setSwitches({ memberships: before.memberships, membershipsHosts: before.membershipsHosts }).catch((error) => console.error("could not put the memberships switch back", error));
    delete process.env.HOST_WAY_MEMBERSHIPS;
    const ids = people.map((one) => one.id);
    if (ids.length > 0) {
      const theirs = await db.select().from(schema.memberships).where(inArray(schema.memberships.hostId, ids));
      const membershipIds = theirs.map((row) => row.id);
      const theirMonths = membershipIds.length > 0 ? await db.select().from(months).where(inArray(months.membershipId, membershipIds)) : [];
      const monthIds = theirMonths.map((month) => month.id);
      // Nothing stays held on a test card.
      for (const month of theirMonths) {
        if (month.stripePaymentIntentId && (month.status === "to_pay" || month.status === "held")) await stripe().paymentIntents.cancel(month.stripePaymentIntentId).catch(() => undefined);
      }
      for (const id of [...atStripe]) {
        await stripe()
          .accounts.del(id)
          .then(() => atStripe.delete(id))
          .catch((error) => console.error(`could not remove test account ${id}`, error));
      }
      for (const row of await db.select({ id: schema.stripeCustomers.stripeCustomerId }).from(schema.stripeCustomers).where(inArray(schema.stripeCustomers.userId, ids))) {
        await stripe()
          .customers.del(row.id)
          .catch((error) => {
            customersLeft.push(row.id);
            console.error(`could not remove test customer ${row.id}`, error);
          });
      }
      await db.transaction(async (tx) => {
        if (monthIds.length > 0) {
          const payments = (await tx.select({ id: schema.payments.id }).from(schema.payments).where(inArray(schema.payments.monthId, monthIds))).map((row) => row.id);
          if (payments.length > 0) {
            await tx.delete(schema.collectionItems).where(inArray(schema.collectionItems.paymentId, payments));
            await tx.delete(schema.ledgerEntries).where(inArray(schema.ledgerEntries.paymentId, payments));
            await tx.delete(schema.moneyOperations).where(inArray(schema.moneyOperations.paymentId, payments));
            await tx.delete(schema.refunds).where(inArray(schema.refunds.paymentId, payments));
          }
          await tx.delete(schema.ledgerEntries).where(inArray(schema.ledgerEntries.monthId, monthIds));
          await tx.delete(schema.moneyOperations).where(inArray(schema.moneyOperations.monthId, monthIds));
          await tx.delete(schema.membershipRefunds).where(inArray(schema.membershipRefunds.monthId, monthIds));
          if (payments.length > 0) await tx.delete(schema.payments).where(inArray(schema.payments.id, payments));
          await tx.delete(months).where(inArray(months.id, monthIds));
        }
        if (membershipIds.length > 0) {
          await tx.delete(schema.membershipCards).where(inArray(schema.membershipCards.membershipId, membershipIds));
          await tx.delete(schema.membershipAgreements).where(inArray(schema.membershipAgreements.membershipId, membershipIds));
          await tx.delete(schema.membershipInvitations).where(inArray(schema.membershipInvitations.membershipId, membershipIds));
          await tx.delete(schema.memberships).where(inArray(schema.memberships.id, membershipIds));
        }
        if (callIds.length > 0) {
          await tx.delete(schema.attendanceEvents).where(inArray(schema.attendanceEvents.callId, callIds));
          await tx.delete(schema.calls).where(inArray(schema.calls.id, callIds));
        }
        await tx.delete(schema.collections).where(inArray(schema.collections.hostId, ids));
        await tx.delete(schema.uncollectedTries).where(inArray(schema.uncollectedTries.hostId, ids));
        await tx.delete(schema.weeklyHours).where(inArray(schema.weeklyHours.hostId, ids));
        await tx.delete(schema.hostCalendars).where(inArray(schema.hostCalendars.userId, ids));
        await tx.delete(schema.membershipOffers).where(inArray(schema.membershipOffers.hostId, ids));
        await tx.delete(schema.hostSettings).where(inArray(schema.hostSettings.userId, ids));
        await tx.delete(schema.hostProfiles).where(inArray(schema.hostProfiles.userId, ids));
        await tx.delete(schema.stripeCustomers).where(inArray(schema.stripeCustomers.userId, ids));
        await tx.delete(schema.emailOutbox).where(inArray(schema.emailOutbox.to, people.map((one) => one.email)));
        await tx.delete(schema.user).where(inArray(schema.user.id, ids));
      });
    }
    const left = ids.length > 0 ? await db.select({ id: schema.user.id }).from(schema.user).where(inArray(schema.user.id, ids)) : [];
    check("afterwards: none of this run's people is left here, and none of its test accounts or test customers at Stripe", left.length === 0 && atStripe.size === 0 && customersLeft.length === 0, { people: left.length, accounts: [...atStripe], customers: customersLeft });
  }
  console.log(failures === 0 ? "\nAll checks passed." : `\n${failures} check(s) FAILED.`);
  process.exit(failures === 0 ? 0 : 1);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
