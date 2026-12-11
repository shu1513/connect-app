/**
 * Testing tool: a host's bank sends back a payment from her Stripe payout account
 * (plans/79-silent-host-is-sent-her-earnings.md, part 4).
 *
 * What is real and what is pretended:
 *   real       a test payout account at Stripe for a US host, opened without Stripe's own pages (as the other
 *              check scripts open theirs), with Stripe's own test bank number for "this account does not exist"; a test charge of $20 on Connect's own test account
 *              and a transfer of $10 from it to the host's account; a payment of that $10 to the bank, which
 *              Stripe turns to "failed"; Stripe's answer when the app asks about it. With --listen also Stripe's
 *              own message "payout.failed", passed on to the running app by Stripe's command-line tool.
 *   pretended  the host (rows of this run's own); Stripe's daily payment to the bank (the script asks for the
 *              payment itself, in the place of Stripe's schedule); without --listen the message (the words Stripe
 *              sends, handed to the step the app's inbox calls); that an account is closed, or wiped.
 *
 * It makes its own person ("payback-<run>-...@example.test") and removes that person, what was written about
 * her, and the test account at Stripe. It only runs with a Stripe test key and against a database made for
 * checking (its name must end in "_check").
 *
 * Usage: DATABASE_URL=…/something_check npx tsx scripts/payout-came-back-check.ts [--listen]
 *
 * --listen: the app runs on the same database, with STRIPE_CONNECT_WEBHOOK_SECRET set to the secret that
 *   `stripe listen --print-secret` gives, and `stripe listen --forward-connect-to <app>/api/stripe/webhook`
 *   is running. The script then hands no message over itself: it waits for the app to write the line.
 */
import { config } from "dotenv";
config({ path: ".env.local", quiet: true });

import { randomUUID } from "node:crypto";
import { and, eq, like } from "drizzle-orm";
import { requireLocalDatabase } from "./local-only";
import { APP_NAME } from "../src/lib/home/app-name";

const LISTEN = process.argv.includes("--listen");
const RUN = randomUUID().slice(0, 8);

let failures = 0;
function check(label: string, ok: boolean, detail: unknown = "") {
  console.log(`${ok ? "  ok  " : " FAIL "} ${label}${!ok && detail ? `  (${(typeof detail === "string" ? detail : JSON.stringify(detail)).slice(0, 500)})` : ""}`);
  if (!ok) failures++;
}
const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

async function main() {
  requireLocalDatabase();
  if (!new URL(process.env.DATABASE_URL ?? "").pathname.endsWith("_check")) throw new Error('This script only runs against a database made for checking (its name must end in "_check").');
  if (!process.env.STRIPE_SECRET_KEY?.startsWith("sk_test_")) throw new Error("This script only runs with a Stripe test key.");

  const { db, schema } = await import("../src/db");
  const { stripe } = await import("../src/lib/payments/stripe");
  const { payoutAccountRequest } = await import("../src/lib/payments/host-account");
  const { handleStripeEvent } = await import("../src/lib/payments/stripe-events");
  const { payoutCameBack, payoutReturnsList } = await import("../src/lib/payments/payout-came-back");

  const now = new Date();
  const tom = `payback-${RUN}-tom`;
  const email = `payback-${RUN}-tom@example.test`;
  let accountId: string | null = null;
  let transferId: string | null = null;

  const linesOf = () => db.select().from(schema.payoutReturns).where(eq(schema.payoutReturns.hostId, tom));
  const messagesOf = () => db.select().from(schema.messages).where(and(eq(schema.messages.userId, tom), like(schema.messages.key, "payout-came-back:%")));
  const emailsOf = () => db.select().from(schema.emailOutbox).where(and(eq(schema.emailOutbox.to, email), like(schema.emailOutbox.dedupeKey, "payout-came-back:%")));
  /** Takes away what was written about her, so that the same payment can be told again to a host in another state. */
  const forget = async () => {
    await db.delete(schema.emailOutbox).where(eq(schema.emailOutbox.to, email));
    await db.delete(schema.messages).where(eq(schema.messages.userId, tom));
    await db.delete(schema.payoutReturns).where(eq(schema.payoutReturns.hostId, tom));
  };
  const message = (account: string, payoutId: string) => ({ type: "payout.failed", account, data: { object: { id: payoutId } } });

  try {
    await db.insert(schema.user).values({ id: tom, name: "Tom", email, emailVerified: true, adultConfirmedAt: now, termsAcceptedAt: now, termsVersion: "check", timeZone: "America/New_York" });
    await db.insert(schema.hostProfiles).values({ userId: tom, handle: `pb${RUN}tom`, handleKey: `pb${RUN}tom`, displayName: "Host Tom", pricePer15Cents: 2000, status: "approved", usConfirmedAt: now });

    console.log("\n1. A test payout account at Stripe whose bank does not exist");
    const account = (await stripe().v2.core.accounts.create({ ...payoutAccountRequest({ id: tom, name: "Tom", email }, "US", "https://accessible.stripe.com").params, dashboard: "none" } as never)) as unknown as { id: string };
    accountId = account.id;
    await stripe().accounts.update(account.id, {
      business_type: "individual",
      business_profile: { mcc: "8999", url: "https://accessible.stripe.com", product_description: `Private one-to-one video calls with fans, booked and paid for on ${APP_NAME}.` },
      individual: { first_name: "Jenny", last_name: "Rosen", dob: { day: 1, month: 1, year: 1901 }, email, phone: "+14155550123", address: { line1: "address_full_match", city: "San Francisco", postal_code: "94103", country: "US", state: "CA" }, ssn_last_4: "0000", id_number: "000000000" },
      tos_acceptance: { date: Math.floor(Date.now() / 1000), ip: "8.8.8.8" },
      // Stripe's test bank number for "no bank account could be located" (docs.stripe.com/connect/testing).
      external_account: { object: "bank_account", country: "US", currency: "usd", routing_number: "110000000", account_number: "000111111116" } as never,
    });
    let active = false;
    for (let i = 0; i < 60 && !active; i++) {
      if (i > 0) await wait(4000);
      const seen = (await stripe().v2.core.accounts.retrieve(account.id, { include: ["configuration.recipient"] } as never)) as unknown as { configuration?: { recipient?: { capabilities?: { stripe_balance?: { stripe_transfers?: { status?: string }; payouts?: { status?: string } } } } } };
      const balance = seen.configuration?.recipient?.capabilities?.stripe_balance;
      active = balance?.stripe_transfers?.status === "active" && balance?.payouts?.status === "active";
    }
    if (!active) throw new Error("Stripe did not activate the test account within four minutes, so nothing can be shown with it.");
    await db.insert(schema.hostSettings).values({ userId: tom, stripeAccountId: account.id, payoutsReady: true });
    const schedule = (await stripe().accounts.retrieve(account.id)).settings?.payouts?.schedule?.interval;
    check("Stripe pays this host's bank by itself, on its own schedule (so the app never sees that payment being made)", schedule === "daily" || schedule === "weekly" || schedule === "monthly", schedule);

    console.log("\n2. Messages that are not about a payment of hers that failed write nothing");
    check("a message about an account that is no host's", (await payoutCameBack("acct_nobodyshost", "po_madeup")) === "not_ours");
    check("a message about a payment Stripe does not know on her account", (await payoutCameBack(account.id, "po_madeup")) === "not_ours");
    await db.update(schema.hostProfiles).set({ country: "AU" }).where(eq(schema.hostProfiles.userId, tom));
    check("a host who is paid in her own name: left to the collection's own watch (plan 78)", (await payoutCameBack(account.id, "po_madeup")) === "not_ours");
    await db.update(schema.hostProfiles).set({ country: "US" }).where(eq(schema.hostProfiles.userId, tom));
    await handleStripeEvent({ type: "payout.failed", data: { object: { id: "po_madeup" } } });
    check("a message that names no host's account (a payment of Connect's own)", (await linesOf()).length === 0);

    console.log("\n3. $10 reaches her Stripe account, Stripe pays her bank, and the bank sends it back");
    const charge = await stripe().charges.create({ amount: 2000, currency: "usd", source: "tok_bypassPending", description: "payout-came-back-check" });
    const transfer = await stripe().transfers.create({ amount: 1000, currency: "usd", destination: account.id, source_transaction: charge.id });
    transferId = transfer.id;
    const payout = await stripe().payouts.create({ amount: 1000, currency: "usd" }, { stripeAccount: account.id });
    if (!LISTEN) {
      const early = await payoutCameBack(account.id, payout.id);
      if (early === "not_failed") check("a message that comes while the payment has not failed writes nothing", (await linesOf()).length === 0);
      else {
        // Stripe was quicker than this script: the payment had failed already, and the line was rightly written.
        console.log(`   (Stripe had already turned the payment to "failed", so the case "not failed yet" could not be tried this time: "${early}".)`);
        await forget();
      }
    }
    let status = payout.status as string;
    let code: string | null = null;
    for (let i = 0; i < 90 && status !== "failed"; i++) {
      await wait(2000);
      const seen = await stripe().payouts.retrieve(payout.id, {}, { stripeAccount: account.id });
      status = seen.status;
      code = seen.failure_code ?? null;
    }
    check("Stripe says the payment failed, with the bank's reason", status === "failed" && code === "no_account", `${status} ${code}`);

    console.log(LISTEN ? "\n4. Stripe's own message reaches the running app" : "\n4. Stripe's message, handed to the step the app's inbox calls");
    if (LISTEN) {
      for (let i = 0; i < 45 && (await linesOf()).length === 0; i++) await wait(2000);
    } else {
      await handleStripeEvent(message(account.id, payout.id));
    }
    const [line] = await linesOf();
    check("one line is written: her, the payment, $10.00, the bank's reason", line?.stripePayoutId === payout.id && line.amount === 1000 && line.currency === "usd" && line.failureCode === "no_account", line);
    const [said] = await messagesOf();
    const [mailed] = await emailsOf();
    check(
      "she is told by a message and an email: the amount, the reason, that nothing is lost, and where to put her bank details right",
      said?.key === `payout-came-back:${line?.id}` &&
        said.subject === "A payment to your bank came back" &&
        said.body.includes("Stripe paid $10.00 from your payout account to your bank, and your bank sent the payment back. The reason Stripe gives: the bank could not find an account with these details. Nothing is lost") &&
        said.body.includes('under "Getting paid"') &&
        mailed?.dedupeKey === said.key &&
        mailed.subject === said.subject,
      { said: said?.body.slice(0, 200), mailed: mailed?.dedupeKey },
    );
    check("it asks her for no address", !/postal|street|home address|where you live/i.test(said?.body ?? "postal"));
    await handleStripeEvent(message(account.id, payout.id));
    check("the same message again writes nothing more", (await payoutCameBack(account.id, payout.id)) === "known" && (await linesOf()).length === 1 && (await messagesOf()).length === 1 && (await emailsOf()).length === 1);
    const listed = (await payoutReturnsList(new Date())).find((one) => one.hostId === tom);
    check("the founder's list shows it: Tom, $10.00, the reason's code", listed?.name === "Tom" && listed.email === email && listed.amount === "$10.00" && listed.failureCode === "no_account" && listed.accountClosed === false, listed);
    const balance = await stripe().balance.retrieve({}, { stripeAccount: account.id });
    check("at Stripe the $10 are in her account again, and her bank account is marked as failing", balance.available.find((one) => one.currency === "usd")?.amount === 1000 && (await stripe().accounts.listExternalAccounts(account.id, { limit: 3 })).data.some((bank) => (bank as { status?: string }).status === "errored"), balance.available);

    console.log("\n5. A host who can no longer sign in, and one whose details are removed");
    await forget();
    await db.update(schema.user).set({ closedAt: now, deletedByOwnerAt: now }).where(eq(schema.user.id, tom));
    await handleStripeEvent(message(account.id, payout.id));
    const [mailedClosed] = await emailsOf();
    check(
      "she deleted her account: an email only, which sends her to the support address and to no page",
      (await linesOf()).length === 1 && (await messagesOf()).length === 0 && Boolean(mailedClosed?.body.includes("Please write to us at")) && !/host page|Getting paid|Collect earnings/.test(mailedClosed?.body ?? "host page"),
      mailedClosed?.body,
    );
    check("the founder's list says her account is closed", (await payoutReturnsList(new Date())).find((one) => one.hostId === tom)?.accountClosed === true);
    await forget();
    await db.update(schema.user).set({ wipeFinishedAt: now }).where(eq(schema.user.id, tom));
    await handleStripeEvent(message(account.id, payout.id));
    check("her details are removed: the line is written, and nothing is sent to an address that reaches nobody", (await linesOf()).length === 1 && (await messagesOf()).length === 0 && (await emailsOf()).length === 0);
  } finally {
    await forget().catch(() => undefined);
    await db.delete(schema.hostSettings).where(eq(schema.hostSettings.userId, tom));
    await db.delete(schema.hostProfiles).where(eq(schema.hostProfiles.userId, tom));
    await db.delete(schema.user).where(eq(schema.user.id, tom));
    if (transferId) await stripe().transfers.createReversal(transferId).catch(() => undefined);
    if (accountId) await stripe().accounts.del(accountId).catch((error: Error) => console.log(`   The test account ${accountId} could not be removed at Stripe: ${error.message}`));
  }

  console.log(failures === 0 ? "\nAll checks passed." : `\n${failures} check(s) FAILED.`);
  process.exit(failures === 0 ? 0 : 1);
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
