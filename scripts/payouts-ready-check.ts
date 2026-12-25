/**
 * Testing tool: a host's hours go live by themselves when Stripe approves her payout account, and she gets one
 * email (plans/175-hours-live-when-stripe-approves.md).
 *
 * What is real and what is pretended:
 *   real       three test payout accounts at Stripe for US hosts, opened without Stripe's own pages (as the other
 *              check scripts open theirs): one left unfinished, two filled in with Stripe's test values so that
 *              Stripe approves them; Stripe's answers when the helper's round asks about them.
 *   pretended  the hosts (rows of this run's own); the passing of time (the round is handed a later moment); a
 *              fourth host whose account number does not exist at Stripe, for a question that fails.
 *
 * It makes its own people ("ready-<run>-...@example.test") and removes them, what was written about them, and the
 * test accounts at Stripe. It only runs with a Stripe test key and against a database made for checking (its name
 * must end in "_check"). It sends no email: it reads what was written into the outbox.
 *
 * Usage: DATABASE_URL=…/something_check npx tsx scripts/payouts-ready-check.ts
 */
import { config } from "dotenv";
config({ path: ".env.local", quiet: true });

import { randomUUID } from "node:crypto";
import { eq, inArray } from "drizzle-orm";
import { requireLocalDatabase } from "./local-only";

const RUN = randomUUID().slice(0, 8);
const MINUTE = 60_000;
const DAY = 24 * 60 * MINUTE;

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
  const { refreshPayoutsReady } = await import("../src/lib/payments/hosts");
  const { refreshWaitingPayouts, payoutsReadyEmailProblem } = await import("../src/lib/payments/payouts-ready-round");
  const { payoutsReadyKey } = await import("../src/lib/payments/payouts-ready-rules");
  const { hostsWhoFit } = await import("../src/lib/profiles/search");

  const started = new Date();
  const people = ["maya", "hana", "tom", "zed"].map((name) => ({ name, id: `ready-${RUN}-${name}`, email: `ready-${RUN}-${name}@example.test`, handle: `rd${RUN}${name}` }));
  const [maya, hana, tom, zed] = people;
  const ids = people.map((one) => one.id);
  const atStripe: string[] = [];

  const settingsOf = async (id: string) => (await db.select().from(schema.hostSettings).where(eq(schema.hostSettings.userId, id)))[0];
  const emailsTo = (email: string) => db.select().from(schema.emailOutbox).where(eq(schema.emailOutbox.to, email));
  const round = (now: Date, only = ids) => refreshWaitingPayouts(now, { hostIds: only });

  /** A test account of a US host. Filled in with Stripe's test values, Stripe approves it within a minute or two; left empty, it stays unfinished. */
  const accountFor = async (host: (typeof people)[number], filledIn: boolean): Promise<string> => {
    const account = (await stripe().v2.core.accounts.create({ ...payoutAccountRequest({ id: host.id, name: host.name, email: host.email }, "US", "https://accessible.stripe.com").params, dashboard: "none" } as never)) as unknown as { id: string };
    atStripe.push(account.id);
    if (filledIn) {
      await stripe().accounts.update(account.id, {
        business_type: "individual",
        business_profile: { mcc: "8999", url: "https://accessible.stripe.com", product_description: "Private one-on-one video calls with fans." },
        individual: { first_name: "Jenny", last_name: "Rosen", dob: { day: 1, month: 1, year: 1901 }, email: host.email, phone: "+14155550123", address: { line1: "address_full_match", city: "San Francisco", postal_code: "94103", country: "US", state: "CA" }, ssn_last_4: "0000", id_number: "000000000" },
        tos_acceptance: { date: Math.floor(Date.now() / 1000), ip: "8.8.8.8" },
        external_account: { object: "bank_account", country: "US", currency: "usd", routing_number: "110000000", account_number: "000123456789" } as never,
      });
    }
    return account.id;
  };
  const approvedAtStripe = async (accountId: string): Promise<boolean> => {
    for (let i = 0; i < 60; i++) {
      if (i > 0) await wait(4000);
      const seen = (await stripe().v2.core.accounts.retrieve(accountId, { include: ["configuration.recipient"] } as never)) as unknown as { configuration?: { recipient?: { capabilities?: { stripe_balance?: { stripe_transfers?: { status?: string }; payouts?: { status?: string } } } } } };
      const balance = seen.configuration?.recipient?.capabilities?.stripe_balance;
      if (balance?.stripe_transfers?.status === "active" && balance?.payouts?.status === "active") return true;
    }
    return false;
  };

  try {
    for (const one of people) {
      await db.insert(schema.user).values({ id: one.id, name: one.name[0].toUpperCase() + one.name.slice(1), email: one.email, emailVerified: true, adultConfirmedAt: started, termsAcceptedAt: started, termsVersion: "check", timeZone: "America/New_York" });
      await db.insert(schema.hostProfiles).values({ userId: one.id, handle: one.handle, handleKey: one.handle, displayName: `Host ${one.name}`, pricePer15Cents: 2000, status: "approved", usConfirmedAt: started });
    }
    // Hana has hours open to everyone; the others have none.
    await db.insert(schema.hostCalendars).values({ userId: hana.id, timeZone: "America/New_York", lengths: "15,30", noticeHours: 24, horizonWeeks: 4, breakMinutes: 5 });
    await db.insert(schema.weeklyHours).values({ hostId: hana.id, weekday: 4, startMinute: 14 * 60, endMinute: 16 * 60 });

    console.log("\n1. Three test accounts at Stripe: Maya's unfinished, Hana's and Tom's filled in; Zed's does not exist");
    const mayaAccount = await accountFor(maya, false);
    const hanaAccount = await accountFor(hana, true);
    const tomAccount = await accountFor(tom, true);
    for (const [host, accountId] of [[maya, mayaAccount], [hana, hanaAccount], [tom, tomAccount], [zed, `acct_ready${RUN}none`]] as const) {
      await db.insert(schema.hostSettings).values({ userId: host.id, stripeAccountId: accountId, payoutSetupAt: started });
    }
    check("Stripe approves Hana's and Tom's accounts", (await approvedAtStripe(hanaAccount)) && (await approvedAtStripe(tomAccount)));
    check("before the helper looks, Hana is not among the hosts people are shown", !(await hostsWhoFit(null)).includes(hana.id));

    console.log("\n2. Tom opens his Hosting page first: he reads it there, and gets no email");
    check("his page's own look finds his account ready", (await refreshPayoutsReady(tom.id)) === true);
    check("the first time is marked, and no email was written", (await settingsOf(tom.id)).payoutsReadyFirstAt !== null && (await emailsTo(tom.email)).length === 0);

    console.log("\n3. The helper's round");
    const first = await round(new Date());
    check("it asks about Maya, Hana and Zed (Tom is ready already), and one of them is ready", first.asked === 3 && first.ready === 1, first);
    const hanaNow = await settingsOf(hana.id);
    check("Hana is ready, with the first time marked", hanaNow.payoutsReady === true && hanaNow.payoutsReadyFirstAt !== null && hanaNow.payoutsCheckedAt !== null, hanaNow);
    check("Hana is now among the hosts people are shown", (await hostsWhoFit(null)).includes(hana.id));
    const hanaEmails = await emailsTo(hana.email);
    check("Hana got one email, labelled by her account", hanaEmails.length === 1 && hanaEmails[0].dedupeKey === payoutsReadyKey(hanaAccount), hanaEmails.map((one) => one.dedupeKey));
    check("it says her account is ready and her hours are live, and leads to her page", hanaEmails[0]?.subject === "You can now receive payments" && hanaEmails[0]?.body.startsWith("Hi Hana,\n\nYou can now receive payments. Your available hours are now live.\n\n") && hanaEmails[0]?.body.endsWith(`/h/${hana.handle}`), hanaEmails[0]?.body);
    check("the last look before sending lets it go", (await payoutsReadyEmailProblem(hanaEmails[0])) === null);
    const mayaNow = await settingsOf(maya.id);
    check("Maya's unfinished account is not ready, the look is written down, and she got no email", mayaNow.payoutsReady === false && mayaNow.payoutsCheckedAt !== null && mayaNow.payoutsReadyFirstAt === null && (await emailsTo(maya.email)).length === 0, mayaNow);
    const zedNow = await settingsOf(zed.id);
    check("Zed's question failed at Stripe: he stays as he was, goes to the back of the line, and the others were still asked about", zedNow.payoutsReady === false && zedNow.payoutsCheckedAt !== null && zedNow.payoutsReadyFirstAt === null, zedNow);

    console.log("\n4. How often Stripe is asked");
    const later = (ms: number) => new Date(Date.now() + ms);
    check("a round right after asks about nobody", (await round(new Date())).asked === 0);
    check("six minutes later Maya and Zed are asked about again", (await round(later(6 * MINUTE))).asked === 2);
    await db.update(schema.hostSettings).set({ payoutSetupAt: new Date(Date.now() - 10 * DAY) }).where(inArray(schema.hostSettings.userId, [maya.id, zed.id]));
    check("a host who last worked on her setup ten days ago is not asked about after six minutes", (await round(later(6 * MINUTE))).asked === 0);
    check("but is after an hour", (await round(later(61 * MINUTE))).asked === 2);
    await db.update(schema.hostSettings).set({ payoutSetupAt: null }).where(inArray(schema.hostSettings.userId, [maya.id, zed.id]));
    check("a host with no setup moment written is asked about once a day", (await round(later(23 * 60 * MINUTE))).asked === 0 && (await round(later(DAY + MINUTE))).asked === 2);

    console.log("\n5. One email for one account, ever");
    await db.update(schema.hostSettings).set({ payoutsReady: false, payoutsCheckedAt: null }).where(inArray(schema.hostSettings.userId, [hana.id, tom.id]));
    const again = await round(new Date(), [hana.id, tom.id]);
    check("Hana and Tom, found not ready for a while, are found ready again", again.asked === 2 && again.ready === 2, again);
    check("Hana still has one email, and Tom none", (await emailsTo(hana.email)).length === 1 && (await emailsTo(tom.email)).length === 0);

    console.log("\n6. The email is held back when it is no longer true");
    await db.update(schema.hostSettings).set({ payoutsReady: false }).where(eq(schema.hostSettings.userId, hana.id));
    check("not sent once Stripe has taken its yes back", (await payoutsReadyEmailProblem(hanaEmails[0])) === "the payout account is not ready any more");
    await db.update(schema.hostSettings).set({ stripeAccountId: null }).where(eq(schema.hostSettings.userId, hana.id));
    check("not sent once the account is no longer hers", (await payoutsReadyEmailProblem(hanaEmails[0])) === "the payout account is no longer the host's");
    check("an email of another kind is not judged here", (await payoutsReadyEmailProblem({ dedupeKey: "accepted:1:host", to: hana.email })) === undefined);

    console.log("\n7. A host whose hours are not live is told only that her account is ready");
    await db.delete(schema.emailOutbox).where(eq(schema.emailOutbox.to, hana.email));
    await db.delete(schema.weeklyHours).where(eq(schema.weeklyHours.hostId, hana.id));
    await db.update(schema.hostSettings).set({ stripeAccountId: hanaAccount, payoutsReady: false, payoutsCheckedAt: null, payoutsReadyFirstAt: null }).where(eq(schema.hostSettings.userId, hana.id));
    await round(new Date(), [hana.id]);
    const plain = await emailsTo(hana.email);
    check("one email, without the sentence about her hours, leading to her Hosting page", plain.length === 1 && plain[0].body.startsWith("Hi Hana,\n\nYou can now receive payments.\n\n") && plain[0].body.endsWith("/host"), plain[0]?.body);

    console.log("\n8. With the founder's switch \"No new requests for calls\" on, her hours are not called live");
    const [before] = await db.select({ requestsOff: schema.siteSwitches.requestsOff }).from(schema.siteSwitches).where(eq(schema.siteSwitches.id, 1));
    await db.delete(schema.emailOutbox).where(eq(schema.emailOutbox.to, hana.email));
    await db.insert(schema.weeklyHours).values({ hostId: hana.id, weekday: 4, startMinute: 14 * 60, endMinute: 16 * 60 });
    await db.update(schema.hostSettings).set({ payoutsReady: false, payoutsCheckedAt: null, payoutsReadyFirstAt: null }).where(eq(schema.hostSettings.userId, hana.id));
    await db.insert(schema.siteSwitches).values({ id: 1, requestsOff: true }).onConflictDoUpdate({ target: schema.siteSwitches.id, set: { requestsOff: true } });
    try {
      await round(new Date(), [hana.id]);
    } finally {
      // The switch goes back to what it was (this database is one made for checking).
      if (before) await db.update(schema.siteSwitches).set({ requestsOff: before.requestsOff }).where(eq(schema.siteSwitches.id, 1));
      else await db.delete(schema.siteSwitches).where(eq(schema.siteSwitches.id, 1));
    }
    const switched = await emailsTo(hana.email);
    check("she has hours, but the email says only that her account is ready", switched.length === 1 && switched[0].body.startsWith("Hi Hana,\n\nYou can now receive payments.\n\n") && switched[0].body.endsWith("/host"), switched[0]?.body);

  } finally {
    await db.delete(schema.emailOutbox).where(inArray(schema.emailOutbox.to, people.map((one) => one.email)));
    await db.delete(schema.weeklyHours).where(inArray(schema.weeklyHours.hostId, ids));
    await db.delete(schema.hostCalendars).where(inArray(schema.hostCalendars.userId, ids));
    await db.delete(schema.hostSettings).where(inArray(schema.hostSettings.userId, ids));
    await db.delete(schema.hostProfiles).where(inArray(schema.hostProfiles.userId, ids));
    await db.delete(schema.user).where(inArray(schema.user.id, ids));
    for (const accountId of atStripe) await stripe().accounts.del(accountId).catch(() => console.log(`  (the test account ${accountId} could not be closed at Stripe)`));
  }

  console.log(failures === 0 ? "\nAll checks passed." : `\n${failures} check(s) failed.`);
  process.exit(failures === 0 ? 0 : 1);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
