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
 * What is real and what is pretended:
 *   real       every request to Stripe (the hold, the taking, the next month's hold).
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
  const { noteHostSide } = await import("../src/lib/payments/host-side");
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
      const callEnd = new Date(Date.now() - 10 * MIN);
      const callPaymentId = await db.transaction(async (tx) => {
        const locked = await L.lockForMonth(tx, first.monthId);
        const [call] = await tx.insert(schema.calls).values({ hostId: host.id, customerId: first.member.id, startsAt: new Date(callEnd.getTime() - 30 * MIN), endsAt: callEnd, roomName: `hostwaymember-${randomUUID()}`, pricePer15Cents: PRICE }).returning();
        callIds.push(call.id);
        const { hostCausedCents } = await Mo.setAside(tx, locked.month, 1500);
        const [payment] = await tx
          .insert(schema.payments)
          .values({ kind: "member_call", callId: call.id, monthId: first.monthId, coversFrom: call.startsAt, coversUntil: call.endsAt, pricePer15Cents: PRICE, bookedCents: 1500, hostCausedCents, feePercentBps: locked.month.feePercentBps, feeFixedCents: 0, feeForeignCardBps: locked.month.feeForeignCardBps, status: "held", heldAt: new Date(), cardCountry: locked.month.cardCountry })
          .returning();
        await closeMemberPayment(tx, call, payment, { usedCents: 1500, what: "check", hostCaused: "all" }, new Date());
        return payment.id;
      });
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
        check(`${country}: that hold is let go again (the check ends here)`, givenUp.status === "given_up", givenUp.status);
      }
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
