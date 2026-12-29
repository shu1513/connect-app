/**
 * Testing tool: the payout account of a host whose customers' cards are charged in the host's own
 * name (plans/78-six-more-host-countries/02-a-call-paid-the-second-way.md, piece 2b), against
 * Stripe's test mode and this computer's test database. No money moves at all.
 *
 * For each of the six countries it shows three things:
 *   1. The account that payout setup opens (the app's own function) is in the host's country and
 *      carries Connect's name for card statements. Not filled in, it is not "ready".
 *   2. An account Stripe has activated is "ready" only once it pays the host's bank only when
 *      asked. The function that only asks (`payoutsReadyNow`) says "not ready" and changes
 *      nothing; the one that is used before money moves (`refreshPayoutsReady`) makes the setting
 *      and then says "ready". (Not for Singapore: there Stripe asks the host for a check of the
 *      living person that only its own form can make, so a script's account can take cards but
 *      not pay a bank. For it the script shows that such an account is not ready and that its
 *      payout setting is left alone.)
 *   3. For a host who is paid Connect's way (Hungary, as the example) none of this happens: no name
 *      for card statements, and Stripe's payout schedule is left as Stripe set it.
 *
 * What is real and what is pretended:
 *   real       opening the account at Stripe (the app's own function, and for the activated one
 *              the app's own request); every question to Stripe; the setting made at Stripe.
 *   pretended  that someone could apply from these countries (the sign-up list opens in part 6,
 *              so the profile is written directly, approved); and, for the activated account,
 *              the host's typing: as in abroad-check.ts it is opened without a Stripe dashboard,
 *              which lets this script fill in Stripe's own test values. Stripe's own form, filled
 *              in by a person, is looked at once in the browser.
 *
 * It only ever acts on its own records: its people's ids start "hw-<run>-" and their email is
 * "hostwaycheck-<run>-<number>@example.com". At the end it removes exactly the people it made here
 * and, at Stripe, the test accounts it opened, each by its exact id (one whose id never came back
 * is found by its email address, which is one of this run's own).
 *
 * Usage: npx tsx scripts/host-way-account-check.ts            (the six, and Hungary)
 *        npx tsx scripts/host-way-account-check.ts --only=AU,JP
 */
import { config } from "dotenv";
config({ path: ".env.local", quiet: true });

import { randomUUID } from "node:crypto";
import { eq, inArray } from "drizzle-orm";
import { requireLocalDatabase } from "./local-only";
import { hostsTyping, TEST_HOSTS } from "./host-way-test-hosts";
import { APP_NAME } from "../src/lib/home/app-name";

let failures = 0;
function check(label: string, ok: boolean, detail: unknown = "") {
  console.log(`${ok ? "  ok  " : " FAIL "} ${label}${!ok && detail !== "" ? `  (${(typeof detail === "string" ? detail : JSON.stringify(detail)).slice(0, 500)})` : ""}`);
  if (!ok) failures++;
}

// (Hungary: since plans/189 the one country abroad that is still paid Connect's way.)
const TODAY = "HU";

async function main() {
  if (!process.env.STRIPE_SECRET_KEY?.startsWith("sk_test_")) throw new Error("This script only runs with a Stripe test key.");
  requireLocalDatabase();
  const { db, schema } = await import("../src/db");
  const { stripe } = await import("../src/lib/payments/stripe");
  const { ensurePayoutAccount, refreshPayoutsReady, payoutsReadyNow, getHostSettings } = await import("../src/lib/payments/hosts");
  const { payoutAccountRequest, HOST_WAY_STATEMENT_NAME } = await import("../src/lib/payments/host-account");
  const { HOST_WAY_COUNTRIES, payWayOf } = await import("../src/lib/payments/pay-way");

  const only = process.argv.find((arg) => arg.startsWith("--only="))?.slice("--only=".length).split(",");
  // (The six of plans/78 by default: since plans/189 the host's way holds for 37 countries, and an account in each
  // of them is what every-currency-check.ts opens for four more.)
  const countries = only ?? [...HOST_WAY_COUNTRIES.filter((country) => ["AU", "GI", "HK", "JP", "NZ", "SG"].includes(country)), TODAY];
  for (const country of countries) if (!TEST_HOSTS[country]) throw new Error(`No test values for ${country}.`);

  const RUN = randomUUID().slice(0, 8);
  type Person = { id: string; name: string; email: string };
  let made = 0;
  /** Every test account this run opened at Stripe, noted the moment its id is known. */
  const atStripe = new Set<string>();
  /** Every person this run made here, noted the moment its line is written: only these are removed at the end. */
  const people: Person[] = [];

  /** A person with an approved host profile in that country. Pretended: that the country is on the sign-up list. */
  async function hostIn(country: string, kind: string): Promise<Person> {
    const n = ++made;
    const stamp = new Date();
    const row = { id: `hw-${RUN}-${n}-${kind}`, name: `Tom Test ${n}`, email: `hostwaycheck-${RUN}-${n}@example.com` };
    await db.insert(schema.user).values({ ...row, emailVerified: true, adultConfirmedAt: stamp, termsAcceptedAt: stamp, termsVersion: "check", timeZone: "America/New_York" });
    people.push(row);
    await db.insert(schema.hostProfiles).values({ userId: row.id, handle: `hw${RUN}${n}`, handleKey: `hw${RUN}${n}`, displayName: `Tom ${n}`, pricePer15Cents: 2000, status: "approved", sellerKind: "private", country, languages: ["en"], usConfirmedAt: stamp });
    return row;
  }
  type Seen = {
    country: string | null;
    dashboard: string | null;
    name: { descriptor?: string | null; prefix?: string | null } | null;
    transfers?: string;
    payouts?: string;
    card?: string;
  };
  /** What Stripe says about an account, in the format the app opens it in. */
  async function seen(accountId: string): Promise<Seen> {
    const account = (await stripe().v2.core.accounts.retrieve(accountId, { include: ["identity", "configuration.recipient", "configuration.merchant"] } as never)) as unknown as {
      dashboard?: string | null;
      identity?: { country?: string } | null;
      configuration?: {
        recipient?: { capabilities?: { stripe_balance?: { stripe_transfers?: { status?: string }; payouts?: { status?: string } } } } | null;
        merchant?: { statement_descriptor?: { descriptor?: string | null; prefix?: string | null } | null; capabilities?: { card_payments?: { status?: string } } } | null;
      } | null;
    };
    const balance = account.configuration?.recipient?.capabilities?.stripe_balance;
    return {
      country: account.identity?.country?.toUpperCase() ?? null,
      dashboard: account.dashboard ?? null,
      name: account.configuration?.merchant?.statement_descriptor ?? null,
      transfers: balance?.stripe_transfers?.status,
      payouts: balance?.payouts?.status,
      card: account.configuration?.merchant?.capabilities?.card_payments?.status,
    };
  }
  /** How often Stripe pays this account's bank by itself: "manual" means only when asked. */
  const schedule = async (accountId: string) => (await stripe().accounts.retrieve(accountId)).settings?.payouts?.schedule?.interval ?? null;

  /**
   * An account Stripe has activated, for a host in that country: the app's own request (a test web address in place
   * of Connect's, no label against a second press), without a Stripe dashboard, filled in with Stripe's test values.
   * Written beside the host as payout setup would write it.
   */
  async function activatedAccount(host: Person, country: string): Promise<string> {
    const test = TEST_HOSTS[country];
    const account = (await stripe().v2.core.accounts.create({ ...payoutAccountRequest(host, country, "https://accessible.stripe.com").params, dashboard: "none" } as never)) as unknown as { id: string };
    atStripe.add(account.id);
    await stripe().accounts.update(account.id, hostsTyping(country, host.email) as never);
    let now = await seen(account.id);
    const activated = () => now.transfers === "active" && now.card === "active" && (test.bankOnlyByForm ? now.payouts !== "active" : now.payouts === "active");
    for (let i = 0; i < 60 && !activated(); i++) {
      await new Promise((resolve) => setTimeout(resolve, 4000));
      now = await seen(account.id);
    }
    if (!activated()) {
      const due = (await stripe().accounts.retrieve(account.id)).requirements?.currently_due ?? [];
      throw new Error(`Stripe did not activate the test account in ${country} within four minutes (transfers "${now.transfers}", bank "${now.payouts}", cards "${now.card}"; still asked for: ${due.join(", ") || "nothing"}).`);
    }
    await db.insert(schema.hostSettings).values({ userId: host.id }).onConflictDoNothing();
    await db.update(schema.hostSettings).set({ stripeAccountId: account.id }).where(eq(schema.hostSettings.userId, host.id));
    return account.id;
  }

  async function oneCountry(country: string) {
    const hostWay = payWayOf(country) === "host";
    const wantedName = hostWay ? HOST_WAY_STATEMENT_NAME : null;
    // (For a host of today Stripe makes up a name by itself, from the web address. It is never printed: such an account takes no card payment.)
    const sameName = (name: Seen["name"]) => (wantedName ? name?.descriptor === wantedName.descriptor && name?.prefix === wantedName.prefix : name?.descriptor !== HOST_WAY_STATEMENT_NAME.descriptor && name?.prefix !== HOST_WAY_STATEMENT_NAME.prefix);

    // 1. The account as payout setup opens it.
    const setupHost = await hostIn(country, "setup");
    const opened = await ensurePayoutAccount(setupHost);
    atStripe.add(opened);
    const first = await seen(opened);
    check(`${country}: payout setup opens an account in ${country}, with Stripe's own dashboard for the host`, first.country === country && first.dashboard === "express", first);
    check(`${country}: ${hostWay ? `its name for card statements is ${APP_NAME}'s ("${wantedName!.prefix}", "${wantedName!.descriptor}")` : `it was not given ${APP_NAME}'s name for card statements`}`, sameName(first.name), first.name);
    check(`${country}: a second press opens no second account`, (await ensurePayoutAccount(setupHost)) === opened);
    check(`${country}: not filled in, the host is not ready`, (await refreshPayoutsReady(setupHost.id)) === false && (await getHostSettings(setupHost.id)).payoutsReady === false, first);

    // 2. An account Stripe has activated.
    const host = await hostIn(country, "active");
    const accountId = await activatedAccount(host, country);
    const active = await seen(accountId);
    check(`${country}: the activated test account ${hostWay ? `kept ${APP_NAME}'s name for card statements` : `has no name of ${APP_NAME}'s for card statements`}`, sameName(active.name), active.name);
    const before = await schedule(accountId);
    if (TEST_HOSTS[country].bankOnlyByForm) {
      check(`${country}: an account that can take cards but cannot pay a bank yet is not ready`, (await refreshPayoutsReady(host.id)) === false && (await payoutsReadyNow(host.id, accountId)) === false, active);
      check(`${country}: and its payout setting was left alone`, (await schedule(accountId)) === before, { before, after: await schedule(accountId) });
    } else if (hostWay) {
      check(`${country}: left alone, Stripe would pay the host's bank by itself`, before !== null && before !== "manual", before);
      check(`${country}: the question that only asks says "not ready"`, (await payoutsReadyNow(host.id, accountId)) === false);
      check(`${country}: and it changed nothing at Stripe`, (await schedule(accountId)) === before, await schedule(accountId));
      check(`${country}: the check before money moves says "ready"`, (await refreshPayoutsReady(host.id)) === true && (await getHostSettings(host.id)).payoutsReady === true);
      check(`${country}: and the account now pays the bank only when asked`, (await schedule(accountId)) === "manual", await schedule(accountId));
      check(`${country}: the question that only asks now says "ready" too`, (await payoutsReadyNow(host.id, accountId)) === true);
    } else {
      check(`${country}: the host is ready, as before`, (await refreshPayoutsReady(host.id)) === true && (await payoutsReadyNow(host.id, accountId)) === true);
      check(`${country}: and Stripe's payout schedule was left as Stripe set it`, (await schedule(accountId)) === before && before !== "manual", { before, after: await schedule(accountId) });
    }
  }

  try {
    // Side by side: Stripe takes about a minute to check each test account.
    const results = await Promise.allSettled(countries.map((country) => oneCountry(country)));
    results.forEach((result, i) => {
      if (result.status === "rejected") check(`${countries[i]}: the checks could be run to their end`, false, String((result.reason as Error)?.message ?? result.reason));
    });
  } finally {
    const ids = people.map((person) => person.id);
    // An account that payout setup opened and then could not keep (its id never came back) is found by its email
    // address: exactly one of this run's own, which nobody else has.
    const emails = new Set(people.map((person) => person.email));
    await (async () => {
      for (const row of ids.length > 0 ? await db.select({ id: schema.hostSettings.stripeAccountId }).from(schema.hostSettings).where(inArray(schema.hostSettings.userId, ids)) : []) if (row.id) atStripe.add(row.id);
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
      await db.transaction(async (tx) => {
        await tx.delete(schema.hostSettings).where(inArray(schema.hostSettings.userId, ids));
        await tx.delete(schema.hostProfiles).where(inArray(schema.hostProfiles.userId, ids));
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
