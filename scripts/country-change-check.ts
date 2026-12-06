/**
 * Testing tool: a host changes the country on her profile herself (plans/83-a-host-changes-her-country.md,
 * part 1: the wrong pick; and of part 2, a move: how it starts, waits and is cancelled), against Stripe's test
 * mode and this computer's test database. No real money moves. (The switch of a move itself needs an account
 * that Stripe has activated: scripts/abroad-check.ts, part 4.)
 *
 * It only ever acts on its own records. It makes its own people (their ids start "cc-", their email is
 * "countrycheck-<run>-<number>@example.test"), never touches the test host host@test.local or its payout
 * account, and never runs the always-on helper's other jobs. Its two helper jobs, the hourly look for accounts a
 * change left behind and the hourly look at moves, are the app's own functions; this script makes sure beforehand
 * that every row they would act on is its own, and stops if one is not.
 *
 * What is real: applying as a host (the app's own function), "Set up payouts" (the app's own function, which
 * opens an account at Stripe), the change of country (the app's own function, which closes that account at
 * Stripe), and what Stripe says about each account afterwards. What is pretended: a request (a line written
 * straight into the table), a pause and a closure (written straight onto the person), and one bad minute at
 * Stripe (the one call that closes an account is made to fail once).
 *
 * At the end it removes what it made here, and at Stripe every test account it opened that is still open.
 *
 * Usage: npx tsx scripts/country-change-check.ts
 */
import { config } from "dotenv";
config({ path: ".env.local", quiet: true });

import { randomUUID } from "node:crypto";
import { eq, inArray, isNotNull, isNull, and, like, not, sql } from "drizzle-orm";
import Stripe from "stripe";
import { requireLocalDatabase } from "./local-only";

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
  const { ensurePayoutAccount, getHostSettings, payoutSetupLink, PayoutSetupError } = await import("../src/lib/payments/hosts");
  const { createHostProfile, ProfileError } = await import("../src/lib/profiles/profiles");
  const { changeOwnCountry, closeLeftAccounts, nothingWithMoney } = await import("../src/lib/profiles/country-change");
  const { COUNTRY_WORDS, moveAlready } = await import("../src/lib/profiles/hosting-words");
  const { cancelMove, changeCountryFor, countryWayOf, finishMove, lookAtMoves, moveAccount, moveLink, openMoveOf } = await import("../src/lib/profiles/move");
  const moves = schema.hostMoves;
  const consent = { sellerKind: "private", agreements: (await import("../src/legal/accept")).hostAgreementShown(new Date()) };
  const changes = schema.hostCountryChanges;

  const RUN = randomUUID().slice(0, 8);
  type Person = { id: string; name: string; email: string };
  let made = 0;
  const people: Person[] = [];
  /** Every test account this run opened at Stripe, noted the moment its id is known. */
  const atStripe = new Set<string>();

  async function person(kind: string): Promise<Person> {
    const id = `cc-${RUN}-${++made}-${kind}`;
    const stamp = new Date();
    const row = { id, name: `Country check ${kind} ${made}`, email: `countrycheck-${RUN}-${made}@example.test` };
    await db.insert(schema.user).values({ ...row, emailVerified: true, adultConfirmedAt: stamp, termsAcceptedAt: stamp, termsVersion: "check", timeZone: "America/New_York" });
    people.push(row);
    return row;
  }
  const applyFrom = (who: Person, country: string) => createHostProfile(who.id, { handle: `cc${RUN}${made}`, displayName: `Host ${made}`, about: "", pricePer15Cents: 2000, country, languages: ["en"], ...consent });
  const refusal = async (work: Promise<unknown>): Promise<string | null> => {
    try {
      await work;
      return null;
    } catch (error) {
      return error instanceof ProfileError || error instanceof PayoutSetupError ? error.message : `not a refusal she can read: ${String(error).slice(0, 200)}`;
    }
  };
  const countryOf = async (who: Person) => (await db.select({ country: schema.hostProfiles.country }).from(schema.hostProfiles).where(eq(schema.hostProfiles.userId, who.id)))[0]?.country;
  const changesOf = (who: Person) => db.select().from(changes).where(eq(changes.userId, who.id)).orderBy(changes.createdAt);
  /** What Stripe says about an account: its country while it is open, and whether it is closed. */
  const atStripeNow = async (accountId: string): Promise<{ country: string | null; closed: boolean }> => {
    const account = (await stripe().v2.core.accounts.retrieve(accountId, { include: ["identity"] } as never)) as unknown as { closed?: boolean; identity?: { country?: string | null } | null };
    return { country: account.identity?.country?.toUpperCase() ?? null, closed: account.closed === true };
  };
  const setUp = async (who: Person): Promise<string> => {
    const id = await ensurePayoutAccount(who);
    atStripe.add(id);
    return id;
  };

  async function cleanUp(): Promise<void> {
    for (const id of atStripe) {
      try {
        await stripe().accounts.del(id);
      } catch (error) {
        // Closed already by the change of country: that is what this script checks.
        if (!(error instanceof Stripe.errors.StripeError && (error.code === "account_invalid" || error.code === "resource_missing"))) console.log(` NOTE  a test account could not be removed at Stripe: ${String(error).slice(0, 160)}`);
      }
    }
    const ids = people.map((one) => one.id);
    if (ids.length === 0) return;
    await db.transaction(async (tx) => {
      // (Part 8: one host's project and the contribution to it.)
      const given = (await tx.select({ id: schema.contributions.id }).from(schema.contributions).where(inArray(schema.contributions.hostId, ids))).map((row) => row.id);
      if (given.length > 0) {
        await tx.delete(schema.contributionPayments).where(inArray(schema.contributionPayments.contributionId, given));
        await tx.delete(schema.contributionAgreements).where(inArray(schema.contributionAgreements.contributionId, given));
        await tx.delete(schema.contributions).where(inArray(schema.contributions.id, given));
      }
      await tx.delete(schema.projects).where(inArray(schema.projects.hostId, ids));
      await tx.delete(schema.bookings).where(inArray(schema.bookings.hostId, ids));
      await tx.delete(changes).where(inArray(changes.userId, ids));
      await tx.delete(moves).where(inArray(moves.userId, ids));
      await tx.delete(schema.hostSettings).where(inArray(schema.hostSettings.userId, ids));
      await tx.delete(schema.agreementAcceptances).where(inArray(schema.agreementAcceptances.userId, ids));
      await tx.delete(schema.hostProfiles).where(inArray(schema.hostProfiles.userId, ids));
      await tx.delete(schema.emailOutbox).where(like(schema.emailOutbox.to, `countrycheck-${RUN}-%@example.test`));
      await tx.delete(schema.user).where(inArray(schema.user.id, ids));
    });
  }

  // The hourly look acts on every account a change left behind. This script may only run it when none of those
  // rows is somebody else's.
  const foreign = await db.select({ id: changes.id }).from(changes).where(and(isNotNull(changes.fromAccountId), isNull(changes.fromAccountClosedAt), not(like(changes.userId, "cc-%"))));
  if (foreign.length > 0) throw new Error("This database holds accounts left behind by other people's changes of country. This script would close them; run it on a database of its own.");

  const foreignMoves = await db.select({ id: moves.id }).from(moves).where(and(isNotNull(moves.accountId), isNull(moves.accountClosedAt), not(eq(moves.outcome, "switched")), not(like(moves.userId, "cc-%"))));
  const foreignOpen = await db.select({ id: moves.id }).from(moves).where(and(isNull(moves.endedAt), not(like(moves.userId, "cc-%"))));
  if (foreignMoves.length + foreignOpen.length > 0) throw new Error("This database holds other people's moves to another country. This script's look at moves would act on them; run it on a database of its own.");

  try {
    console.log("\n1. Mei picked the wrong country and has not started payout setup");
    {
      const mei = await person("mei");
      await applyFrom(mei, "US");
      check("she may change her country herself", await nothingWithMoney(mei.id));
      const answer = await changeOwnCountry(mei.id, "CA");
      check("the change says the new country by name, and that she had no payout account", answer.country === "Canada" && answer.hadAccount === false, answer);
      check("her profile says Canada", (await countryOf(mei)) === "CA");
      const rows = await changesOf(mei);
      check("the change is written down, with no account", rows.length === 1 && rows[0].fromCountry === "US" && rows[0].toCountry === "CA" && rows[0].fromAccountId === null && rows[0].fromAccountClosedAt === null, rows);

      console.log("\n2. She starts payout setup, then changes again: the account she leaves is closed at Stripe");
      const canada = await setUp(mei);
      check("payout setup opens an account in Canada", (await atStripeNow(canada)).country === "CA");
      check("pressing again gives the same account", (await setUp(mei)) === canada);
      const back = await changeOwnCountry(mei.id, "US");
      check("the change says she had a payout account", back.country === "United States" && back.hadAccount === true, back);
      const settings = await getHostSettings(mei.id);
      check("her payout account is forgotten, and she is not ready to be paid", settings.stripeAccountId === null && settings.payoutsReady === false && settings.payoutsCheckedAt === null, settings);
      check("the account she left is closed at Stripe", (await atStripeNow(canada)).closed === true);
      const after = await changesOf(mei);
      check("the second change names that account and when it was closed", after.length === 2 && after[1].fromAccountId === canada && after[1].fromAccountClosedAt !== null, after[1]);
      const states = await setUp(mei);
      const statesNow = await atStripeNow(states);
      check("payout setup starts again: a new account, in the United States, open", states !== canada && statesNow.country === "US" && !statesNow.closed, statesNow);
      check("Stripe gives a setup link for it", (await payoutSetupLink(states, { returnUrl: "https://example.com/return", refreshUrl: "https://example.com/again" })).startsWith("https://"));

      console.log("\n3. Back to a country she had before: never the account that was closed");
      await changeOwnCountry(mei.id, "CA");
      const second = await setUp(mei);
      const secondNow = await atStripeNow(second);
      check("a new account in Canada, not the closed one", second !== canada && second !== states && secondNow.country === "CA" && !secondNow.closed, secondNow);
      check("the account in the United States was closed in turn", (await atStripeNow(states)).closed === true);

      console.log("\n4. What is refused, with nothing changed");
      check("the country she already has", (await refusal(changeOwnCountry(mei.id, "CA"))) === COUNTRY_WORDS.same);
      check("a country hosts cannot be paid in", (await refusal(changeOwnCountry(mei.id, "BR"))) === COUNTRY_WORDS.notInList);
      check("no country at all", (await refusal(changeOwnCountry(mei.id, ""))) === COUNTRY_WORDS.notInList);
      const nobody = await person("no-profile");
      check("a person with no host profile", (await refusal(changeOwnCountry(nobody.id, "CA"))) === "You do not have a host profile yet.");
      await db.update(schema.user).set({ pausedAt: new Date() }).where(eq(schema.user.id, mei.id));
      check("a paused account", (await refusal(changeOwnCountry(mei.id, "GB"))) === "Your account cannot do this at the moment.");
      await db.update(schema.user).set({ pausedAt: null }).where(eq(schema.user.id, mei.id));
      check("after all of those: still Canada, still the same account, still three changes", (await countryOf(mei)) === "CA" && (await getHostSettings(mei.id)).stripeAccountId === second && (await changesOf(mei)).length === 3);

      console.log("\n5. Once someone has asked her for a call, she can no longer change it herself");
      const customer = await person("customer");
      const start = new Date(Date.now() + 48 * 3_600_000);
      // A paid request whose card was never entered, dropped by the helper: it never reached her.
      const [neverSent] = await db
        .insert(schema.bookings)
        .values({ hostId: mei.id, customerId: customer.id, startsAt: start, endsAt: new Date(start.getTime() + 15 * 60_000), lengthMinutes: 15, breakMinutes: 0, pricePer15Cents: 2000, totalCents: 2000, freeCancelMinutes: 0, stage: "card", requestKey: `cc-${RUN}-card` })
        .returning({ id: schema.bookings.id });
      check("a card step that is still open counts: it can become a request any minute", !(await nothingWithMoney(mei.id)));
      await db.update(schema.bookings).set({ stage: "ran_out", endedReason: "the card was not entered in time", endedAt: new Date() }).where(eq(schema.bookings.id, neverSent.id));
      check("a request that was dropped before it reached her does not count", await nothingWithMoney(mei.id));
      await db.insert(schema.bookings).values({
        hostId: mei.id,
        customerId: customer.id,
        startsAt: start,
        endsAt: new Date(start.getTime() + 15 * 60_000),
        lengthMinutes: 15,
        breakMinutes: 0,
        pricePer15Cents: 2000,
        totalCents: 2000,
        freeCancelMinutes: 0,
        // A request she declined: strict on purpose, it still counts.
        stage: "declined",
        requestedAt: new Date(),
        endedAt: new Date(),
        requestKey: `cc-${RUN}-request`,
      });
      check("the page no longer offers the change", !(await nothingWithMoney(mei.id)));
      check("and the change itself is refused", (await refusal(changeOwnCountry(mei.id, "GB"))) === COUNTRY_WORDS.tooLate);
      check("nothing was changed: Canada, the same account, open at Stripe", (await countryOf(mei)) === "CA" && (await getHostSettings(mei.id)).stripeAccountId === second && !(await atStripeNow(second)).closed);

      console.log("\n5b. From then on, changing her country is a move: a second account, and nothing changes until Stripe is done");
      const way = async () => countryWayOf({ id: mei.id, paused: false }, (await countryOf(mei))!);
      check("the page offers a move", (await way()).is === "move");
      const started = await changeCountryFor(mei.id, "GB");
      check("the same press that changed a wrong pick now starts a move", started.is === "moving" && started.country === "United Kingdom", started);
      check("nothing about her has changed: Canada, the same payout account", (await countryOf(mei)) === "CA" && (await getHostSettings(mei.id)).stripeAccountId === second);
      const wayNow = await way();
      check("the page says the move is under way", wayNow.is === "moving" && wayNow.toCountry === "GB", wayNow);
      const again = await changeCountryFor(mei.id, "GB");
      check("pressing again for the same country starts no second move", again.is === "moving" && (await db.select().from(moves).where(eq(moves.userId, mei.id))).length === 1);
      check("a move to yet another country is refused while this one is under way", (await refusal(changeCountryFor(mei.id, "IE"))) === moveAlready("United Kingdom"));
      const british = await moveAccount(mei);
      atStripe.add(british);
      const britishNow = await atStripeNow(british);
      check("Stripe opened a second account, in the United Kingdom", british !== second && britishNow.country === "GB" && !britishNow.closed, britishNow);
      check("asking again gives the same account", (await moveAccount(mei)) === british);
      check("Stripe gives its form for it", (await moveLink(mei, { returnUrl: "https://example.com/return", refreshUrl: "https://example.com/again" })).startsWith("https://"));
      check("Stripe has not checked it yet: asking whether the move is finished says \"waiting\"", (await finishMove(mei.id)) === "waiting");
      const looked = await lookAtMoves();
      check("the helper's hourly look switches nothing and closes nothing", looked.switched === 0 && looked.closed === 0, looked);
      check("still Canada, still her first account, and that one is open at Stripe", (await countryOf(mei)) === "CA" && (await getHostSettings(mei.id)).stripeAccountId === second && !(await atStripeNow(second)).closed);
      await db.update(schema.user).set({ pausedAt: new Date() }).where(eq(schema.user.id, mei.id));
      check("a paused account is not switched, and is offered nothing new", (await finishMove(mei.id)) === "waiting" && (await countryWayOf({ id: mei.id, paused: true }, "CA")).is === "moving");
      check("she can cancel her move even while paused", (await cancelMove(mei.id)) === true);
      await db.update(schema.user).set({ pausedAt: null }).where(eq(schema.user.id, mei.id));
      const [ended] = await db.select().from(moves).where(eq(moves.userId, mei.id));
      check("the move is written down as cancelled, and its account is closed at Stripe", ended.outcome === "cancelled" && ended.endedAt !== null && ended.accountClosedAt !== null && (await atStripeNow(british)).closed === true, ended);
      check("no move is under way, and a second cancel does nothing", (await openMoveOf(mei.id)) === null && (await cancelMove(mei.id)) === false);
      check("her own payout account was never touched", (await getHostSettings(mei.id)).stripeAccountId === second && !(await atStripeNow(second)).closed && (await countryOf(mei)) === "CA");
      check("a move to a country hosts cannot be based in is refused", (await refusal(changeCountryFor(mei.id, "BR"))) === COUNTRY_WORDS.notInList && (await openMoveOf(mei.id)) === null);
      // (The six countries where a card is charged in the host's name are on the list since plans/78, part 6. A move
      // into one of them is a move like any other since part 3 of plans/83, piece 3c. The whole story, with calls
      // before and after and both collected, is in host-way-call-check.ts, where the accounts of that kind are made.)
      const intoTheSix = await changeCountryFor(mei.id, "AU");
      check("a move into one of the six countries starts like any other, and nothing has changed yet", intoTheSix.is === "moving" && intoTheSix.country === "Australia" && (await openMoveOf(mei.id))?.toCountry === "AU" && (await countryOf(mei)) === "CA", intoTheSix);
      check("she cancels it again", (await cancelMove(mei.id)) === true && (await openMoveOf(mei.id)) === null);
      check("the page offers a move again", (await way()).is === "move");
    }

    console.log("\n5b2. The owner of a move closes her account: the move is ended, and the helper closes its unused account");
    {
      const noa = await person("noa");
      await applyFrom(noa, "IT");
      const italian = await setUp(noa);
      const start = new Date(Date.now() + 48 * 3_600_000);
      await db.insert(schema.bookings).values({ hostId: noa.id, customerId: (await person("customer-of-noa")).id, startsAt: start, endsAt: new Date(start.getTime() + 15 * 60_000), lengthMinutes: 15, breakMinutes: 0, pricePer15Cents: 2000, totalCents: 2000, freeCancelMinutes: 0, stage: "declined", requestedAt: new Date(), endedAt: new Date(), requestKey: `cc-${RUN}-noa` });
      await changeCountryFor(noa.id, "PT");
      const portuguese = await moveAccount(noa);
      atStripe.add(portuguese);
      await db.update(schema.user).set({ closedAt: new Date() }).where(eq(schema.user.id, noa.id));
      const looked = await lookAtMoves();
      const [ended] = await db.select().from(moves).where(eq(moves.userId, noa.id));
      check("the helper's look ends the move and closes its account at Stripe", looked.switched === 0 && looked.closed === 1 && ended.outcome === "cancelled" && ended.accountClosedAt !== null && (await atStripeNow(portuguese)).closed === true, { looked, ended });
      check("her own payout account is left as it was", (await getHostSettings(noa.id)).stripeAccountId === italian && !(await atStripeNow(italian)).closed && (await countryOf(noa)) === "IT");
    }

    console.log("\n5c. Someone asked Lin for a call before she ever set up payouts: there is no account to leave, so she is changed at once");
    {
      const lin = await person("lin");
      await applyFrom(lin, "FR");
      const customer = await person("customer-of-lin");
      const start = new Date(Date.now() + 48 * 3_600_000);
      await db.insert(schema.bookings).values({ hostId: lin.id, customerId: customer.id, startsAt: start, endsAt: new Date(start.getTime() + 15 * 60_000), lengthMinutes: 15, breakMinutes: 0, pricePer15Cents: 2000, totalCents: 2000, freeCancelMinutes: 0, stage: "declined", requestedAt: new Date(), endedAt: new Date(), requestKey: `cc-${RUN}-lin` });
      check("something has happened with money, and the page still offers her the change at once", !(await nothingWithMoney(lin.id)) && (await countryWayOf({ id: lin.id, paused: false }, "FR")).is === "at_once");
      const answer = await changeCountryFor(lin.id, "ES");
      check("the press changes her country at once, and says she had no payout account", answer.is === "changed" && answer.country === "Spain" && answer.hadAccount === false, answer);
      const rows = await changesOf(lin);
      check("her profile says Spain, no move was started, and the change is written down", (await countryOf(lin)) === "ES" && (await openMoveOf(lin.id)) === null && rows.length === 1 && rows[0].fromCountry === "FR" && rows[0].fromAccountId === null, rows);
    }

    console.log("\n6. Stripe has a bad minute: the change is made all the same, and the helper closes the account later");
    {
      const ana = await person("ana");
      await applyFrom(ana, "GB");
      const british = await setUp(ana);
      check("her account is in the United Kingdom", (await atStripeNow(british)).country === "GB");
      const accounts = stripe().accounts;
      const real = accounts.del.bind(accounts);
      let refused = 0;
      (accounts as unknown as { del: unknown }).del = async () => {
        refused++;
        throw new Stripe.errors.StripeConnectionError({ message: "pretended: Stripe could not be reached", type: "api_connection_error" } as never);
      };
      let answer: { country: string; hadAccount: boolean } | null = null;
      try {
        answer = await changeOwnCountry(ana.id, "IE");
      } finally {
        (accounts as unknown as { del: unknown }).del = real;
      }
      check("Stripe was asked once and could not be reached", refused === 1);
      check("she is told Ireland all the same", answer?.country === "Ireland" && answer.hadAccount === true, answer);
      check("her profile says Ireland and the account is forgotten", (await countryOf(ana)) === "IE" && (await getHostSettings(ana.id)).stripeAccountId === null);
      const [waiting] = await changesOf(ana);
      check("the change is written down as still to close", waiting.fromAccountId === british && waiting.fromAccountClosedAt === null, waiting);
      check("the account is still open at Stripe", !(await atStripeNow(british)).closed);
      const closed = await closeLeftAccounts();
      check("the helper's look closes it", closed === 1 && (await atStripeNow(british)).closed === true, closed);
      check("and writes down when", (await changesOf(ana))[0].fromAccountClosedAt !== null);
      check("a second look finds nothing left", (await closeLeftAccounts()) === 0);
      const irish = await setUp(ana);
      check("her new account is in Ireland", irish !== british && (await atStripeNow(irish)).country === "IE");

      console.log("\n6b. The helper never closes the earlier account of a host who moved");
      const leaving = await setUp(await (async () => { const eva = await person("eva"); await applyFrom(eva, "GB"); return eva; })());
      const [keptRow] = await db.insert(changes).values({ userId: ana.id, fromCountry: "GB", toCountry: "IE", fromAccountId: leaving, fromAccountKept: true }).returning({ id: changes.id });
      // (Pretended: the row a finished move writes. The account is nobody's payout account once the link is taken away.)
      await db.update(schema.hostSettings).set({ stripeAccountId: null }).where(eq(schema.hostSettings.stripeAccountId, leaving));
      check("an account written down as kept is left open, however often the helper looks", (await closeLeftAccounts()) === 0 && !(await atStripeNow(leaving)).closed);
      await db.delete(changes).where(eq(changes.id, keptRow.id));

      console.log("\n7. The helper never closes an account that is somebody's payout account today");
      const [wrong] = await db.insert(changes).values({ userId: ana.id, fromCountry: "GB", toCountry: "IE", fromAccountId: irish }).returning({ id: changes.id });
      check("such a line is left alone", (await closeLeftAccounts()) === 0 && !(await atStripeNow(irish)).closed);
      await db.delete(changes).where(eq(changes.id, wrong.id));
    }

    console.log("\n8. A contribution to her project and a change of country at the same moment (part 3, piece 3d)");
    {
      const { setSwitches, switches } = await import("../src/lib/safety/switches");
      const { startContribution } = await import("../src/lib/contributions/start");
      const { ContributionError } = await import("../src/lib/contributions/rules");
      const { CONTRIBUTION_WORDING_VERSION } = await import("../src/lib/contributions/wording");
      const { lockCalendar } = await import("../src/lib/membership/locks");
      const zoe = await person("zoe");
      await applyFrom(zoe, "US");
      // (Pretended: the founder's approval, and that the founder's projects switch names her.)
      await db.update(schema.hostProfiles).set({ status: "approved" }).where(eq(schema.hostProfiles.userId, zoe.id));
      const giver = await person("giver");
      const switchBefore = await switches();
      try {
        if (switchBefore.projects !== "everyone") await setSwitches({ projects: "named", projectsHosts: [...(switchBefore.projects === "named" ? switchBefore.projectsHosts : []), zoe.id] });
        // (Pretended too: her project, written straight into the table. Starting one asks for a payout account that is ready.)
        const [project] = await db.insert(schema.projects).values({ hostId: zoe.id, name: `Country check ${RUN}`, description: "A project of the country check.", suggestedOnce: "2500", startedAt: new Date() }).returning();
        const contribute = (): Promise<string> =>
          startContribution({ contributorId: giver.id, projectId: project.id, kind: "once", amount: "25", requestKey: randomUUID(), agreed: true, wordingVersion: CONTRIBUTION_WORDING_VERSION, now: new Date() }).then(
            () => "started",
            (error) => (error instanceof ContributionError ? `refused: ${error.message}` : `failed: ${String(error).slice(0, 200)}`),
          );
        const contributionsOf = async () => (await db.select({ id: schema.contributions.id }).from(schema.contributions).where(eq(schema.contributions.hostId, zoe.id))).length;
        // A change of her country holds her calendar from its first step to its last. Pretended here as that step,
        // held open for a moment: her calendar is taken, then her country becomes Australia (one of the six, where
        // a contribution in the host's name is not built).
        let letGo = () => {};
        const gate = new Promise<void>((resolve) => (letGo = resolve));
        let isHeld = () => {};
        const held = new Promise<void>((resolve) => (isHeld = resolve));
        const change = db.transaction(async (tx) => {
          await lockCalendar(tx, zoe.id);
          isHeld();
          await gate;
          await tx.update(schema.hostProfiles).set({ country: "AU" }).where(eq(schema.hostProfiles.userId, zoe.id));
        });
        // (If that step fails before it holds her calendar, the wait ends with its error, and the clean-up below still runs.)
        await Promise.race([held, change]);
        let answer: string | null = null;
        const racing = contribute().then((said) => {
          answer = said;
        });
        // Waits until the contribution is really waiting for her calendar's lock (named as booking/bookings.ts names
        // it; nothing else waits for that one): only then are the two in the order this part is about.
        let waiting = false;
        for (let i = 0; i < 100 && !waiting; i++) {
          const [row] = await db.execute<{ n: number }>(sql`select count(*)::int as n from pg_locks where locktype = 'advisory' and not granted and objid::bigint = (hashtext(${`calendar:${zoe.id}`})::bigint & 4294967295)`);
          waiting = row.n > 0;
          if (!waiting) await new Promise((resolve) => setTimeout(resolve, 100));
        }
        check("while her country is being changed, a contribution to her project waits for her calendar's lock", waiting && answer === null, { waiting, answer });
        letGo();
        await change;
        await racing;
        check("once the change is made, the contribution is refused and nothing is written", String(answer).startsWith("refused: ") && (await contributionsOf()) === 0, answer);
        check("so she could still change her country herself: nothing has happened with money", await nothingWithMoney(zoe.id));
        // The other way round: the contribution comes first.
        await db.update(schema.hostProfiles).set({ country: "US" }).where(eq(schema.hostProfiles.userId, zoe.id));
        const first = await contribute();
        check("a contribution that comes first is written down", first === "started" && (await contributionsOf()) === 1, first);
        check("and then she can no longer change her country herself", !(await nothingWithMoney(zoe.id)) && (await refusal(changeOwnCountry(zoe.id, "CA"))) === COUNTRY_WORDS.tooLate && (await countryOf(zoe)) === "US");
      } finally {
        await setSwitches({ projects: switchBefore.projects, projectsHosts: switchBefore.projectsHosts });
      }
    }
  } finally {
    await cleanUp();
    const left = await db.select({ id: schema.user.id }).from(schema.user).where(like(schema.user.id, `cc-${RUN}-%`));
    check("the script's own test data was cleaned up", left.length === 0, left);
  }

  console.log(failures === 0 ? "\nAll checks passed." : `\n${failures} check(s) FAILED.`);
  process.exit(failures === 0 ? 0 : 1);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
