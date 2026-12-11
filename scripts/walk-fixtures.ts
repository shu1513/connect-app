/**
 * Testing tool: sets up what two never-walked steps of the phone apps' walk need
 * (plans/45-phone-apps/20-the-whole-journey.md, section 3, steps 18 and 19), for the seeded host
 * (host@test.local) with the seeded customer (customer@test.local), and takes it away again.
 *
 * It makes, written straight into the database the way scripts/app-owed-check.ts and
 * scripts/app-disputes-check.ts write theirs (made-up numbers of Stripe's: no money moves and
 * Stripe is asked nothing):
 *   1. a take-back that WAITS for a person at Connect (after a refund of a collected call): on the
 *      phone it has no "I think this is wrong" box;
 *   2. a take-back the host was TOLD of (after a lost bank dispute): here she can press "I think
 *      this is wrong";
 *   3. a bank dispute over a call that waits for her choice, for about 20 hours: the line on her
 *      home screen, the dispute's screen, "Fight it" / "Give the money back";
 *   4. a bank dispute over a month of a membership (one that has ended), which waits for her
 *      choice a little longer: she reads it in every position of the apps' membership switch.
 *
 * What it made is written into a small file in the computer's temporary folder, and --remove takes
 * away exactly that, with what the walk itself hung on it (her objection's message and emails, a
 * row for her phone, the lines of the money books for these payments). Nothing else of the two
 * seeded people is touched. It refuses to make anything a second time while that file is there.
 *
 * It only runs against a database made for checking (its name must end in "_check"). Stop the
 * always-on helper (`npm run worker`) while these are there: it would act on the made-up disputes
 * and take-backs (it would try to answer a bank that does not know them).
 *
 * Usage: DATABASE_URL=…/something_check npx tsx scripts/walk-fixtures.ts
 *        DATABASE_URL=…/something_check npx tsx scripts/walk-fixtures.ts --remove
 */
import { config } from "dotenv";
config({ path: ".env.local", quiet: true });

import { randomUUID } from "node:crypto";
import { existsSync, readFileSync, unlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { eq, inArray, like, or, sql } from "drizzle-orm";
import { requireLocalDatabase } from "./local-only";
import { APP_NAME } from "../src/lib/home/app-name";

const RECORD = join(tmpdir(), "connect-walk-fixtures.json");
const HOST = "host@test.local";
const CUSTOMER = "customer@test.local";
const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

/** What one run made, by its own numbers: exactly this is removed again. */
type Made = { database: string; madeAt: string; calls: string[]; payments: string[]; refunds: string[]; debts: string[]; disputes: string[]; membership: string | null; agreement: string | null; month: string | null };

async function main() {
  requireLocalDatabase();
  const setting = new URL(process.env.DATABASE_URL ?? "");
  for (const override of ["database", "dbname", "host", "hostaddr", "port", "service"]) {
    if (setting.searchParams.has(override)) throw new Error(`DATABASE_URL must name its database in the address itself, not with "?${override}=".`);
  }
  const { db, schema } = await import("../src/db");
  const [{ name: database }] = (await db.execute(sql`select current_database() as name`)) as unknown as { name: string }[];
  if (!database.endsWith("_check")) throw new Error(`This script writes made-up money records, so it only runs against a database made for checking (a name ending in "_check"), not "${database}".`);
  const debts = schema.hostDebts;
  const D = schema.disputes;

  // ---- Taking it away again.
  if (process.argv.includes("--remove")) {
    if (!existsSync(RECORD)) {
      console.log(`Nothing to remove: there is no record of a run (${RECORD}).`);
      return;
    }
    const made = JSON.parse(readFileSync(RECORD, "utf8")) as Made;
    if (made.database !== database) throw new Error(`The record is of the database "${made.database}", and DATABASE_URL names "${database}". Nothing was removed.`);
    const some = (rows: string[]) => (rows.length ? rows : [randomUUID()]);
    // What the walk itself hung on these: messages and emails about them carry their number in their key.
    const keys = [...made.debts.map((id) => `takeback:${id}:%`), ...made.disputes.map((id) => `dispute:${id}:%`)];
    const about = [...made.debts, ...made.disputes];
    let failed = 0;
    const steps: Array<[string, () => Promise<unknown>]> = [
      ["what was written for a phone about them", () => db.delete(schema.phoneNotices).where(inArray(schema.phoneNotices.aboutId, some(about)))],
      ["the messages about them", async () => { for (const key of keys) await db.delete(schema.messages).where(like(schema.messages.key, key)); }],
      ["the emails about them", async () => { for (const key of keys) await db.delete(schema.emailOutbox).where(like(schema.emailOutbox.dedupeKey, key)); }],
      ["the take-backs", () => db.delete(debts).where(inArray(debts.id, some(made.debts)))],
      ["the bank disputes", () => db.delete(D).where(inArray(D.id, some(made.disputes)))],
      ["the refunds", () => db.delete(schema.refunds).where(inArray(schema.refunds.id, some(made.refunds)))],
      ["the lines of the money books for these payments", () => db.delete(schema.ledgerEntries).where(or(inArray(schema.ledgerEntries.paymentId, some(made.payments)), inArray(schema.ledgerEntries.monthId, some(made.month ? [made.month] : []))))],
      ["the money steps for these payments", () => db.delete(schema.moneyOperations).where(or(inArray(schema.moneyOperations.paymentId, some(made.payments)), inArray(schema.moneyOperations.monthId, some(made.month ? [made.month] : []))))],
      ["the payments", () => db.delete(schema.payments).where(inArray(schema.payments.id, some(made.payments)))],
      ["the calls", () => db.delete(schema.calls).where(inArray(schema.calls.id, some(made.calls)))],
      ["the membership's month", () => db.delete(schema.membershipMonths).where(inArray(schema.membershipMonths.id, some(made.month ? [made.month] : [])))],
      ["the membership's agreement", () => db.delete(schema.membershipAgreements).where(inArray(schema.membershipAgreements.id, some(made.agreement ? [made.agreement] : [])))],
      ["the membership", () => db.delete(schema.memberships).where(inArray(schema.memberships.id, some(made.membership ? [made.membership] : [])))],
    ];
    for (const [what, step] of steps) {
      await step().catch((error: Error) => {
        failed++;
        console.log(` FAILED to remove ${what}: ${error.message.split("\n")[0].slice(0, 160)}`);
      });
    }
    if (failed > 0) {
      console.log(`\n${failed} step(s) failed. The record is kept (${RECORD}); put right what stands in the way and run --remove again.`);
      process.exit(1);
    }
    unlinkSync(RECORD);
    console.log(`Removed what the run of ${made.madeAt} made: ${made.calls.length} calls with their payments, ${made.debts.length} take-backs, ${made.disputes.length} bank disputes, and the ended membership with its month.`);
    return;
  }

  // ---- Making it.
  if (existsSync(RECORD)) throw new Error(`An earlier run's fixtures are still recorded (${RECORD}). Run with --remove first.`);
  const { createPaymentForCall } = await import("../src/lib/payments/hold");
  const [hana] = await db.select().from(schema.user).where(eq(schema.user.email, HOST));
  const [cory] = await db.select().from(schema.user).where(eq(schema.user.email, CUSTOMER));
  if (!hana || !cory) throw new Error(`The seeded people are not in "${database}": ${HOST} and ${CUSTOMER}. Run the seed against it first.`);
  const [page] = await db.select().from(schema.hostProfiles).where(eq(schema.hostProfiles.userId, hana.id));
  if (!page) throw new Error(`${HOST} has no host profile in "${database}".`);
  // The refund behind a take-back was "decided" by a person at Connect: the seeded admin.
  const [boss] = await db.select({ id: schema.admins.userId }).from(schema.admins).limit(1);
  if (!boss) throw new Error(`There is no admin in "${database}": the refund behind the first take-back needs one who decided it. Run the seed against it first.`);
  const [settings] = await db.select().from(schema.hostSettings).where(eq(schema.hostSettings.userId, hana.id));
  if (!settings?.stripeAccountId) console.log(`NOTE: ${HOST} has no payout account here. Her earnings screen then has no box, and with it no list of take-backs or disputes; the screens themselves still open by their numbers.`);

  const now = new Date();
  const made: Made = { database, madeAt: now.toISOString(), calls: [], payments: [], refunds: [], debts: [], disputes: [], membership: null, agreement: null, month: null };
  /** Written after every step, so that a run that stops halfway can still be removed. */
  const record = () => writeFileSync(RECORD, JSON.stringify(made, null, 2));
  const transfer = () => `tr_walk${randomUUID().replace(/-/g, "")}`;
  let calls = 0;
  /**
   * Pretended: a 30-minute call the two had some days ago, whose payment was charged (made-up numbers: no money
   * moved). `collected`: her share was sent to her. Otherwise it is still with Connect, and a bank dispute holds it back.
   */
  async function callShare(collected: boolean) {
    const startsAt = new Date(Math.floor((now.getTime() - 6 * DAY) / 1000) * 1000 - ++calls * HOUR);
    const endsAt = new Date(startsAt.getTime() + 30 * MINUTE);
    const call = await db.transaction(async (tx) => {
      const [row] = await tx.insert(schema.calls).values({ hostId: hana.id, customerId: cory.id, startsAt, endsAt, roomName: `walk-${randomUUID()}`, pricePer15Cents: 2000, closedAt: new Date(endsAt.getTime() + MINUTE) }).returning();
      await createPaymentForCall(tx, row);
      return row;
    });
    made.calls.push(call.id);
    const [payment] = await db.select().from(schema.payments).where(eq(schema.payments.callId, call.id));
    made.payments.push(payment.id);
    record();
    const charged = { status: "charged", heldAt: startsAt, chargedCents: 2571, chargeReason: "attendance", chargedAt: new Date(endsAt.getTime() + 5 * MINUTE), originalFeeCents: 95, originalHostShareCents: 2476, stripeChargeId: `ch_walk${randomUUID().replace(/-/g, "")}` };
    await db
      .update(schema.payments)
      .set(collected ? { ...charged, transferStatus: "sent", transferCents: 2476, stripeTransferId: transfer(), transferredAt: new Date(now.getTime() - 3 * DAY) } : { ...charged, transferStatus: "due", transferDueAt: new Date(now.getTime() - 3 * DAY), disputeOpen: true })
      .where(eq(schema.payments.id, payment.id));
    return { call, paymentId: payment.id };
  }
  /** Pretended: a bank dispute as the website's record would hold it. As it comes, it waits for the host's choice until `askUntil`. */
  async function dispute(over: { paymentId: string } | { monthId: string }, amountCents: number, values: Partial<typeof D.$inferInsert> = {}) {
    const id = `du_walk${randomUUID().replace(/-/g, "")}`;
    const openedAt = new Date(Math.floor((now.getTime() - 2 * DAY) / 1000) * 1000 - made.disputes.length * MINUTE);
    await db.insert(D).values({ id, ...over, hostId: hana.id, customerId: cory.id, amountCents, reason: "fraudulent", stage: "chargeback", status: "needs_response", openedAt, dueBy: new Date(now.getTime() + 9 * DAY), stageBeganAt: openedAt, ...values });
    made.disputes.push(id);
    record();
    return id;
  }
  const hours = (n: number) => new Date(Math.floor((now.getTime() + n * HOUR) / 1000) * 1000);

  // 1. A take-back that waits for a person at Connect: Connect refunded $20.00 of a call she had collected, her
  //    share went from $24.76 to $12.38, and (the Host Agreement being a draft) the app does not take it by itself.
  const first = await callShare(true);
  const [refund] = await db
    .insert(schema.refunds)
    .values({ paymentId: first.paymentId, amountCents: 2000, decidedBy: boss.id, decidedAs: "admin", reason: "Made for the walk on the phones.", status: "done", finishedAt: now, afterCollection: true, shareBeforeCents: 2476, shareAfterCents: 1238, hostOwesCents: 1238, afterCollectionNo: 1, debtLookedAt: now })
    .returning({ id: schema.refunds.id });
  made.refunds.push(refund.id);
  record();
  const [waiting] = await db.insert(debts).values({ refundId: refund.id, paymentId: first.paymentId, hostId: hana.id, stripeTransferId: transfer(), amountCents: 1238, status: "waiting", toldAt: now }).returning({ id: debts.id });
  made.debts.push(waiting.id);
  record();

  // 2. A take-back she was told of: a bank dispute over another collected call was lost, and Connect will ask
  //    Stripe to take her share back, no sooner than in 10 days. This one she can object to.
  const second = await callShare(true);
  const lost = await dispute({ paymentId: second.paymentId }, 2571, { status: "lost", outcome: "lost", endedAt: now });
  const [told] = await db.insert(debts).values({ disputeId: lost, paymentId: second.paymentId, hostId: hana.id, stripeTransferId: transfer(), amountCents: 1238, status: "told", toldAt: now, dueAt: hours(10 * 24) }).returning({ id: debts.id });
  made.debts.push(told.id);
  record();

  // 3. A bank dispute over a call whose money is still with Connect: it waits for her choice for 20 hours.
  const third = await callShare(false);
  const open = await dispute({ paymentId: third.paymentId }, 2571, { askUntil: hours(20) });

  // 4. A bank dispute over a month of a membership the two once had (it has ended): it waits for her choice for
  //    22 hours, so the line on her home screen is about the call's dispute first, and about this one after that.
  const [membership] = await db.insert(schema.memberships).values({ hostId: hana.id, customerId: cory.id, status: "ended", period: 1 }).returning({ id: schema.memberships.id });
  made.membership = membership.id;
  record();
  const [agreement] = await db.insert(schema.membershipAgreements).values({ membershipId: membership.id, requestId: randomUUID(), kind: "joined", offerVersion: 1, pricePer15Cents: 750, minutes: 120, firstMonthNumber: 1, at: new Date(now.getTime() - 40 * DAY) }).returning({ id: schema.membershipAgreements.id });
  made.agreement = agreement.id;
  record();
  const [month] = await db
    .insert(schema.membershipMonths)
    .values({ membershipId: membership.id, period: 1, number: 2, agreementId: agreement.id, originKey: `walk-${randomUUID()}-month`, pricePer15Cents: 750, includedMinutes: 120, totalCents: 6000, feePercentBps: 0, feeFixedCents: 0, feeForeignCardBps: 0, startsAt: new Date(now.getTime() - 35 * DAY), endsAt: new Date(now.getTime() - 5 * DAY) } as typeof schema.membershipMonths.$inferInsert)
    .returning({ id: schema.membershipMonths.id });
  made.month = month.id;
  record();
  const monthly = await dispute({ monthId: month.id }, 6000, { askUntil: hours(22) });

  console.log(`Made in "${database}", for ${HOST} (host "${page.displayName}", @${page.handle}) with ${CUSTOMER}:`);
  console.log(`\nStep 18, money owed back (on her earnings screen, under her last collection; each opens with "Read about this"):`);
  console.log(`  1. a take-back that WAITS for a person at ${APP_NAME}, $12.38: no "I think this is wrong" box.`);
  console.log(`       in the app: connect://hosting/owed/${waiting.id}`);
  console.log(`  2. a take-back she was TOLD of, $12.38, after a lost bank dispute: here she presses "I think this is wrong".`);
  console.log(`       in the app: connect://hosting/owed/${told.id}`);
  console.log(`\nStep 19, bank disputes (the line at the top of her home screen, and the list on her earnings screen):`);
  console.log(`  3. a dispute over a call, $25.71, waiting for her choice until ${hours(20).toISOString()}.`);
  console.log(`       in the app: connect://hosting/disputes/${open}`);
  console.log(`  4. a dispute over a membership's month, $60.00, waiting for her choice until ${hours(22).toISOString()}.`);
  console.log(`       in the app: connect://hosting/disputes/${monthly}`);
  console.log(`     (Her home screen names the call's dispute first; once she has chosen there, this one.)`);
  console.log(`\nWhile these are there: keep the always-on helper stopped, and ${CUSTOMER} is refused any new paid booking (he has open bank disputes).`);
  console.log(`To take all of it away again: npx tsx scripts/walk-fixtures.ts --remove   (the record is ${RECORD})`);
}

main().then(
  () => process.exit(0),
  (error) => {
    // Only the error's own words: an error can carry a whole row with it, and that must not be printed.
    console.error(error instanceof Error ? `${error.name}: ${error.message}` : "The script stopped on something that is not an error.");
    process.exit(1);
  },
);
