/**
 * A check of plans/182-a-hosts-own-currency.md against a real database, grown with each part of the plan.
 *
 * Part 2: every new price and promise is in US dollars unless it says otherwise, and a line of the money record
 * is in the money of its owner: an Australian-dollar payment, member month or tip never writes a US-dollar line.
 *
 * Part 4: which money a host's price is in. Nobody chooses it (the founder, 28 December 2026): it is the money of
 * her country when she applies, where the founder's switch is open, and US dollars otherwise; a save never changes
 * it. This part writes for real, because the steps it tries open pieces of work of their own, and takes away what
 * it wrote at its end.
 *
 * Parts 0 to 2 are written inside one piece of work that is undone at the end: nothing is left in the database.
 * Still, it only runs against a database made for checking (a name ending in "_check").
 *
 * Usage: DATABASE_URL=…/something_check npx tsx --conditions=react-server scripts/own-currency-check.ts
 * (`--conditions=react-server`: section 8 reads a row of the list of calls, and that file is the website's own.)
 */
import { randomUUID } from "node:crypto";
import { config } from "dotenv";
import { requireLocalDatabase } from "./local-only";

config({ path: ".env.local", quiet: true });

const RUN = Date.now().toString(36);
const MIN = 60_000;
const DAY = 24 * 60 * MIN;
const TERMS_VERSION = "check";

let failures = 0;
function check(label: string, ok: boolean, detail: unknown = "") {
  console.log(`${ok ? "  ok  " : " FAIL "} ${label}${detail ? `  (${typeof detail === "string" ? detail : JSON.stringify(detail)})` : ""}`);
  if (!ok) failures++;
}

/** Thrown at the end of the work, so that the database undoes all of it. */
class Undo extends Error {}

async function main() {
  requireLocalDatabase();
  // (Part 7 asks Stripe for a card step: only ever with a test key.)
  if (!process.env.STRIPE_SECRET_KEY?.startsWith("sk_test_")) throw new Error("This script only runs with a Stripe test key.");
  const address = new URL(process.env.DATABASE_URL ?? "");
  const database = address.pathname.replace(/^\//, "");
  // (The database driver lets "?database=" in the address win over the name in it, so an address that carries one is refused.)
  if (!database.endsWith("_check") || address.searchParams.has("database")) throw new Error(`This script only runs against a database made for checking (a name ending in "_check"), not "${database}".`);
  const { db, schema } = await import("../src/db");
  const { and, eq, inArray, isNull, like, sql } = await import("drizzle-orm");
  const { addLedgerEntry } = await import("../src/lib/payments/operations");
  const now = new Date();

  /**
   * Part 4: which money a host's price is in. Nobody chooses it (the founder, 28 December 2026: "do native currency
   * only", "no button anywhere"): it is the money of her country when she applies, and it stays. The steps under test open pieces of work of
   * their own, so this part writes for real and takes away what it wrote at its end; the founder's switch is put
   * back as it was.
   */
  async function chooseMoney() {
    const { createHostProfile, updateHostProfile, ProfileError } = await import("../src/lib/profiles/profiles");
    const { newHostCurrencies, newPriceField, priceFieldOf } = await import("../src/lib/profiles/price-currency");
    const { setSwitches, switches } = await import("../src/lib/safety/switches");
    const { HOST_PROFILE_REFUSALS } = await import("../src/lib/profiles/host-profile-refusals");
    const consent = { sellerKind: "private", agreements: (await import("../src/legal/accept")).hostAgreementShown(new Date()) };
    const before = await switches();
    const ids: string[] = [];
    /** The test accounts this run opened at Stripe, noted the moment each exists. */
    const atStripe: string[] = [];
    const { stripe } = await import("../src/lib/payments/stripe");
    const person = async (name: string, timeZone = "Australia/Sydney") => {
      const id = `occ-${RUN}-4${name}`;
      await db.insert(schema.user).values({ id, name, email: `${id}@example.test`, emailVerified: true, adultConfirmedAt: now, termsAcceptedAt: now, termsVersion: TERMS_VERSION, timeZone });
      ids.push(id);
      return id;
    };
    const said = async (step: () => Promise<unknown>): Promise<string | null> => {
      try {
        await step();
        return null;
      } catch (error) {
        if (error instanceof ProfileError) return error.message;
        throw error;
      }
    };
    const profileOf = async (id: string) => (await db.select().from(schema.hostProfiles).where(eq(schema.hostProfiles.userId, id)))[0];
    const apply = (id: string, country: string, priceCurrency?: string, pricePer15Cents = 4000) => createHostProfile(id, { handle: `occ${RUN}${ids.indexOf(id)}`, displayName: "Tom of the check", about: "", pricePer15Cents, country, languages: ["en"], ...(priceCurrency ? { priceCurrency } : {}), ...consent });
    const save = (id: string, pricePer15Cents: number, priceCurrency?: string) => updateHostProfile(id, { displayName: "Tom of the check", about: "", pricePer15Cents, languages: ["en"], ...(priceCurrency ? { priceCurrency } : {}) });
    const cannot = HOST_PROFILE_REFUSALS.priceCurrency;
    try {
      console.log("\n2b. Where the switch starts: open (the founder, 28 December 2026: \"it should be on by default\")");
      // Looked at inside a step that is taken back, so the switches of this database stay as they are: first with no
      // row at all (nobody has saved a switch yet, as on the live site that day), then with a row that is just born.
      const born: { noRow?: string; noRowMoney?: string; row?: string; rowReads?: string } = {};
      await db
        .transaction(async (tx) => {
          await tx.delete(schema.siteSwitches);
          born.noRow = (await switches(tx)).ownCurrency;
          born.noRowMoney = JSON.stringify(await newHostCurrencies([{ code: "AU" }, { code: "US" }], tx));
          born.row = (await tx.insert(schema.siteSwitches).values({ id: 1, updatedAt: new Date() }).returning({ stored: schema.siteSwitches.ownCurrency }))[0]?.stored;
          born.rowReads = (await switches(tx)).ownCurrency;
          tx.rollback();
        })
        .catch((error) => {
          // Only the taking back that was asked for; anything else (a lost connection, say) is a fault. (By its name:
          // the script runner loads the database library twice, so the error is not an instance of the class a
          // script can import.)
          if ((error as { constructor?: { name?: string } } | null)?.constructor?.name !== "TransactionRollbackError") throw error;
        });
      check("before anyone has saved a switch it is open: someone who applies from Australia gets Australian dollars", born.noRow === "everyone" && born.noRowMoney === JSON.stringify({ AU: "aud" }), born);
      check("a row of switches that is just born holds \"everyone\", and reads as open", born.row === "everyone" && born.rowReads === "everyone", born);

      console.log("\n3. The founder's switch is closed: every price is in US dollars (part 4)");
      await setSwitches({ ownCurrency: "off", ownCurrencyHosts: [] });
      const ned = await person("ned");
      const maya = await person("maya", "America/New_York");
      check("no country gives someone who applies another money than US dollars", Object.keys(await newHostCurrencies([{ code: "AU" }, { code: "US" }])).length === 0 && Object.keys((await newPriceField([{ code: "AU" }, { code: "US" }])).limits).join(",") === "usd");
      check("applying in Australian dollars is refused, and no profile is made", (await said(() => apply(ned, "AU", "aud"))) === cannot && !(await profileOf(ned)));
      await apply(ned, "AU");
      await apply(maya, "US");
      check("Ned's profile, from Australia, is made in US dollars, and his price field is the US dollar one", (await profileOf(ned)).priceCurrency === "usd" && priceFieldOf(await profileOf(ned)).currency === "usd" && Object.keys(priceFieldOf(await profileOf(ned)).limits).join(",") === "usd");
      check("a save that names Australian dollars is refused, and nothing changes", (await said(() => save(ned, 5000, "aud"))) === cannot && (await profileOf(ned)).pricePer15Cents === 4000 && (await profileOf(ned)).priceCurrency === "usd");
      check("a save that names the money his price is in, or none, goes through", (await said(() => save(ned, 4000, "usd"))) === null && (await said(() => save(ned, 4000))) === null);
      // "named" is what the switch could be set to before 28 December 2026: it opens nothing for a price.
      await setSwitches({ ownCurrency: "named", ownCurrencyHosts: [ned] });
      check("a switch still stored as \"named\" reads as \"off\"", (await db.select({ stored: schema.siteSwitches.ownCurrency }).from(schema.siteSwitches))[0]?.stored === "named" && (await switches()).ownCurrency === "off");
      check("a switch still on \"named\" opens nothing: no money for someone who applies, and Ned stays in US dollars", Object.keys(await newHostCurrencies([{ code: "AU" }])).length === 0 && (await said(() => save(ned, 4000, "aud"))) === cannot && (await profileOf(ned)).priceCurrency === "usd");

      console.log("\n4. Open for everyone: someone who applies gets the money of her country, by itself (part 4)");
      await setSwitches({ ownCurrency: "everyone", ownCurrencyHosts: [] });
      const fresh = await newHostCurrencies([{ code: "AU" }, { code: "US" }, { code: "GB" }, { code: "BE" }, { code: "JP" }, { code: "HU" }]);
      check("every country has its own money (plans/189): Australian dollars, pounds, euros; the United States, Japan and Hungary are US dollars", JSON.stringify(fresh) === JSON.stringify({ AU: "aud", GB: "gbp", BE: "eur" }), fresh);
      const freshField = await newPriceField([{ code: "AU" }, { code: "US" }]);
      check("the form of someone who applies knows the limits of both moneys, per hour: $4 to $4,000 and A$4 to A$4,000", JSON.stringify(freshField.byCountry) === JSON.stringify({ AU: "aud" }) && freshField.limits.usd?.min === 4 && freshField.limits.usd.max === 4000 && freshField.limits.aud?.min === 4 && freshField.limits.aud.max === 4000, freshField);
      const tom = await person("tom");
      const ana = await person("ana");
      const ben = await person("ben", "America/Chicago");
      check("applying from the United States in Australian dollars is refused", (await said(() => apply(ben, "US", "aud"))) === cannot && !(await profileOf(ben)));
      check("a money that is no price's money is refused", (await said(() => apply(ben, "US", "gbp"))) === cannot && (await said(() => apply(ben, "US", "constructor"))) === cannot && !(await profileOf(ben)));
      check("applying from Australia at A$2,000.00 is refused in that money's words", (await said(() => apply(ana, "AU", "aud", 200_000))) === "Your price can be up to A$4,000.00 per hour.");
      await apply(ana, "AU", "aud");
      check("Ana's profile is made in Australian dollars", (await profileOf(ana)).priceCurrency === "aud" && (await profileOf(ana)).pricePer15Cents === 4000);
      await apply(tom, "AU", "aud", 4500);
      check("Tom's too, at A$45.00, and his price field is the Australian dollar one", (await profileOf(tom)).priceCurrency === "aud" && (await profileOf(tom)).pricePer15Cents === 4500 && priceFieldOf(await profileOf(tom)).currency === "aud" && Object.keys(priceFieldOf(await profileOf(tom)).limits).join(",") === "aud");
      await apply(ben, "US");
      check("Ben's, from a form that names no money (an app from before the plan), in US dollars", (await profileOf(ben)).priceCurrency === "usd");
      const olda = await person("olda");
      const usda = await person("usda");
      await apply(olda, "AU");
      check("from Australia with no money named (an app from before the plan): US dollars, the money she saw", (await profileOf(olda)).priceCurrency === "usd");
      // plans/189, the review's point: a form that names US dollars where the country's form shows another money is
      // not taken (nobody chooses the money of a price); she is asked to type her price again.
      check("from Australia with US dollars named: refused, and she is asked to type her price again", (await said(() => apply(usda, "AU", "usd"))) === HOST_PROFILE_REFUSALS.priceCurrencyOfCountry && !(await profileOf(usda)));
      check("Ned, who applied while the switch was closed, stays in US dollars: there is no way to change the money of a price", (await said(() => save(ned, 4000, "aud"))) === cannot && (await profileOf(ned)).priceCurrency === "usd" && priceFieldOf(await profileOf(ned)).currency === "usd");

      console.log("\n5. The money of Tom's price stays, and his price is his to change (part 4)");
      check("A$0.50 is refused in his money's words", (await said(() => save(tom, 50))) === "Your price must be at least A$4.00 per hour.");
      check("so is A$1,500.00", (await said(() => save(tom, 150_000, "aud"))) === "Your price can be up to A$4,000.00 per hour.");
      await save(tom, 5000);
      const [change] = await db.select().from(schema.hostPriceChanges).where(eq(schema.hostPriceChanges.hostId, tom));
      check("a new price is written for his graph, in Australian dollars", change?.currency === "aud" && change.wasPer15Cents === 4500 && change.nowPer15Cents === 5000, change);
      check("a save that names no money (an older app) leaves it", (await profileOf(tom)).priceCurrency === "aud");
      check("a save that names US dollars is refused, and nothing changes: nobody has asked Tom for anything yet, and still he cannot change it", (await said(() => save(tom, 5500, "usd"))) === cannot && (await profileOf(tom)).priceCurrency === "aud" && (await profileOf(tom)).pricePer15Cents === 5000);
      // A call Tom has had, in his money (what follows reads it).
      const mia = await person("mia");
      const startsAt = new Date(now.getTime() - DAY);
      await db.insert(schema.calls).values({ hostId: tom, customerId: mia, startsAt, endsAt: new Date(startsAt.getTime() + 30 * MIN), roomName: `occ-${randomUUID()}`, closedAt: startsAt, pricePer15Cents: 5000, currency: "aud" });
      check("he changes his price as often as before", (await said(() => save(tom, 6000, "aud"))) === null && (await said(() => save(tom, 6500))) === null && (await profileOf(tom)).pricePer15Cents === 6500);
      await setSwitches({ ownCurrency: "off" });
      check("the switch closed again: his price stays in Australian dollars, and he can still change it", (await said(() => save(tom, 7000))) === null && (await profileOf(tom)).priceCurrency === "aud" && (await profileOf(tom)).pricePer15Cents === 7000);
      const late = await person("late");
      await apply(late, "AU");
      check("and someone who applies from Australia now is in US dollars again", (await profileOf(late)).priceCurrency === "usd");

      console.log("\n6. Open for everyone again, for everything that follows");
      await setSwitches({ ownCurrency: "everyone" });

      console.log("\n7. What a customer agrees to is in the host's money (part 5)");
      const B = await import("../src/lib/booking/bookings");
      const { BookingError } = await import("../src/lib/booking/refused");
      const { BOOKING_REFUSALS } = await import("../src/lib/booking/refusal-words");
      const { priceSaid, ENGLISH_BOOK } = await import("../src/lib/booking/book-words");
      const bookable = async (hostId: string) => {
        await db.update(schema.hostProfiles).set({ status: "approved", hidden: false }).where(eq(schema.hostProfiles.userId, hostId));
        await db.insert(schema.hostCalendars).values({ userId: hostId, timeZone: "Australia/Sydney", lengths: "30", noticeMinutes: 10, horizonWeeks: 2, breakMinutes: 2 }).onConflictDoNothing();
        await db.insert(schema.weeklyHours).values([1, 2, 3, 4, 5, 6, 7].map((weekday) => ({ hostId, weekday, startMinute: 0, endMinute: 1440 })));
      };
      await bookable(tom);
      await bookable(ben);
      const tomOffer = await B.offerOf(tom);
      const benOffer = await B.offerOf(ben);
      check("Tom's offer carries his money, Ben's US dollars", tomOffer?.currency === "aud" && tomOffer.pricePer15Cents === 7000 && benOffer?.currency === "usd", `${tomOffer?.currency} ${benOffer?.currency}`);
      check("30 minutes with Tom read \"A$140.00 for 30 minutes\"", tomOffer !== null && priceSaid(ENGLISH_BOOK, 14_000, 30, tomOffer.currency) === "A$140.00 for 30 minutes");
      const sam = await person("sam", "America/Chicago");
      // A time each host really has open, a different one for every request.
      const times = { [tom]: await B.openTimes(tomOffer!, 30, now), [ben]: await B.openTimes(benOffer!, 30, now) };
      const slot = (hostId: string, nth: number) => times[hostId][nth * 8];
      const ask = (customerId: string, hostId: string, at: Date, seen: { pricePer15Cents: number; currency?: string }) =>
        B.askForCall({ customer: { id: customerId, name: "Mia of the check", email: `${customerId}@example.test` }, hostId, startsAt: at, lengthMinutes: 30, note: "", requestKey: randomUUID(), agreedToCardTerms: true, seen: { ...seen, freeCancelMinutes: 0 }, now }).then(
          (made) => made.booking,
          (error: unknown) => {
            if (error instanceof BookingError) return error.message;
            throw error;
          },
        );
      const requestsOf = async (customerId: string) => db.select().from(schema.bookings).where(eq(schema.bookings.customerId, customerId));
      const wrong = await ask(sam, tom, slot(tom, 1), { pricePer15Cents: 7000, currency: "usd" });
      check("Sam, who was shown US dollars, sends nothing: he is shown the new price first", wrong === BOOKING_REFUSALS.termsChanged && (await requestsOf(sam)).length === 0, wrong);
      const right = await ask(sam, tom, slot(tom, 1), { pricePer15Cents: 7000, currency: "aud" });
      check("shown Australian dollars, his request is written in them: A$140.00 for 30 minutes", typeof right !== "string" && right.currency === "aud" && right.totalCents === 14_000 && right.pricePer15Cents === 7000, right);
      const older = await ask(mia, tom, slot(tom, 2), { pricePer15Cents: 7000 });
      check("an older phone app names no money: its words came from the server, and its request is in Tom's money", typeof older !== "string" && older.currency === "aud", older);
      const dollars = await ask(mia, ben, slot(ben, 3), { pricePer15Cents: 4000, currency: "aud" });
      check("a request to Ben that was shown Australian dollars is refused", dollars === BOOKING_REFUSALS.termsChanged && (await requestsOf(mia)).filter((one) => one.hostId === ben).length === 0, dollars);
      const plain = await ask(mia, ben, slot(ben, 3), { pricePer15Cents: 4000, currency: "usd" });
      check("and one shown US dollars is written in US dollars, as always", typeof plain !== "string" && plain.currency === "usd" && plain.totalCents === 8000, plain);

      console.log("\n8. The call and its payment are in the money that was agreed (part 6; Stripe's test mode)");
      const { payoutAccountRequest } = await import("../src/lib/payments/host-account");
      const { refreshPayoutsReady } = await import("../src/lib/payments/hosts");
      const { placeHoldWithSavedCard } = await import("../src/lib/payments/hold");
      const { settleOrdinaryCharges } = await import("../src/lib/payments/take");
      const { paymentTermsFor } = await import("../src/lib/payments/pay-way");
      const { cardIsKnown } = await import("../src/lib/booking/known-card");
      const { listCalls } = await import("../src/lib/home/list-calls");
      const { hostsTyping } = await import("./host-way-test-hosts");
      // Tom's payout account, as payout setup would write it: opened without a dashboard and filled in with Stripe's
      // own test values for a person in Australia (as scripts/host-way-call-check.ts does).
      const tomAtStripe = { id: tom, name: "Tom Tester", email: `owncurrency-${RUN}@example.com` };
      const account = (await stripe().v2.core.accounts.create({ ...payoutAccountRequest(tomAtStripe, "AU", "https://accessible.stripe.com").params, dashboard: "none" } as never)) as unknown as { id: string };
      atStripe.push(account.id);
      await stripe().accounts.update(account.id, hostsTyping("AU", tomAtStripe.email) as never);
      await db.insert(schema.hostSettings).values({ userId: tom, stripeAccountId: account.id }).onConflictDoUpdate({ target: schema.hostSettings.userId, set: { stripeAccountId: account.id } });
      let ready = false;
      for (let i = 0; i < 60 && !ready; i++) {
        if (i > 0) await new Promise((resolve) => setTimeout(resolve, 4000));
        ready = await refreshPayoutsReady(tom);
      }
      check("Stripe made Tom's Australian test account ready", ready);
      // (A host confirms who he is before he accepts a first request: pretended here, as in the other check scripts.)
      await db.insert(schema.identityChecks).values({ userId: tom, stripeSessionId: `vs_owncurrency_${randomUUID()}`, status: "verified", adult: true, verifiedName: "Tom Tester", checkedAt: new Date() });
      const terms = paymentTermsFor("AU", "aud");
      /** One request from its card step to the charge: the card is typed, Tom accepts, the card is held, both are there for the 30 minutes, and the call is settled. */
      const paidCall = async (who: string, customerId: string, request: typeof right, card: string, from: string, wanted: { fee: number; stripes: number }) => {
        if (typeof request === "string") return check(`${who}: the request was made`, false, request);
        await stripe().setupIntents.confirm(request.stripeSetupIntentId!, { payment_method: card, return_url: "https://example.com/return" });
        const waiting = await B.finishCardStep({ bookingId: request.id, customerId, now });
        check(`${who}: with the card typed, the request waits for Tom`, waiting.stage === "waiting" && waiting.currency === "aud", waiting.stage);
        const { callId } = await B.accept({ bookingId: request.id, hostId: tom, now });
        const [call] = await db.select().from(schema.calls).where(eq(schema.calls.id, callId));
        const [payment] = await db.select().from(schema.payments).where(eq(schema.payments.callId, callId));
        check(`${who}: the call is in Australian dollars, A$70.00 per 15 minutes`, call.currency === "aud" && call.pricePer15Cents === 7000, call.currency);
        check(`${who}: its payment is in Australian dollars, A$140.00, in Tom's name and into his account`, payment.currency === "aud" && payment.bookedCents === 14_000 && payment.sellerCountry === "AU" && payment.sellerAccountId === account.id, { currency: payment.currency, booked: payment.bookedCents, seller: payment.sellerCountry });
        check(`${who}: with the fee list for Australian dollars: 3.65% and 30 cents, 1.85% more for a card from elsewhere`, payment.feePercentBps === 365 && payment.feeFixedCents === 30 && payment.feeForeignCardBps === 185 && payment.feePercentBps === terms.feePercentBps && payment.feeFixedCents === terms.feeFixedCents && payment.feeForeignCardBps === terms.feeForeignCardBps, { percent: payment.feePercentBps, fixed: payment.feeFixedCents, foreign: payment.feeForeignCardBps });
        const held = await placeHoldWithSavedCard({ payment, call, customer: { id: customerId, name: "Mia of the check", email: `${customerId}@example.test` }, paymentMethodId: waiting.stripePaymentMethodId!, now: new Date() });
        const afterHold = (await db.select().from(schema.payments).where(eq(schema.payments.id, payment.id)))[0];
        check(`${who}: the saved card is held, and its country is written down as ${from}`, held === "held" && afterHold.status === "held" && afterHold.cardCountry === from, { held, status: afterHold.status, country: afterHold.cardCountry });
        const intent = await stripe().paymentIntents.retrieve(afterHold.stripePaymentIntentId!);
        const seller = typeof intent.on_behalf_of === "string" ? intent.on_behalf_of : intent.on_behalf_of?.id;
        check(`${who}: Stripe holds A$140.00 in Australian dollars, with Tom's account as the seller`, intent.currency === "aud" && intent.amount === 14_000 && intent.status === "requires_capture" && seller === account.id, { currency: intent.currency, amount: intent.amount, status: intent.status, seller });
        for (const person of [tom, customerId]) {
          const event = (type: string, seconds: number) => ({ provider: "livekit", providerEventId: `EV_${randomUUID()}`, callId, type, roomSessionId: "RM_owncurrency", participantIdentity: person, participantSessionId: `PA_${person.slice(-6)}_${callId.slice(0, 6)}`, providerTime: new Date(call.startsAt.getTime() + seconds * 1000), payload: "{}" });
          await db.insert(schema.attendanceEvents).values([event("participant_joined", 0), event("participant_left", 1800)]);
        }
        await db.update(schema.calls).set({ closedAt: new Date(call.startsAt.getTime() + 31 * MIN) }).where(eq(schema.calls.id, callId));
        await settleOrdinaryCharges(callId, new Date(call.endsAt.getTime() + (24 * 60 + 5) * MIN));
        const charged = (await db.select().from(schema.payments).where(eq(schema.payments.id, payment.id)))[0];
        check(`${who}: the call is charged A$140.00; the fee is A$${(wanted.fee / 100).toFixed(2)} and Tom's share A$${((14_000 - wanted.fee) / 100).toFixed(2)}`, charged.status === "charged" && charged.chargedCents === 14_000 && charged.originalFeeCents === wanted.fee && charged.originalHostShareCents === 14_000 - wanted.fee, { status: charged.status, charged: charged.chargedCents, fee: charged.originalFeeCents, share: charged.originalHostShareCents });
        const charge = await stripe().charges.retrieve(charged.stripeChargeId!, { expand: ["application_fee", "balance_transaction", "transfer"] });
        const fee = charge.application_fee && typeof charge.application_fee === "object" ? charge.application_fee : null;
        const atConnect = charge.balance_transaction && typeof charge.balance_transaction === "object" ? charge.balance_transaction : null;
        check(`${who}: Stripe took A$140.00 in Australian dollars and gave Connect exactly that fee, in Australian dollars`, charge.currency === "aud" && charge.amount_captured === 14_000 && fee?.amount === wanted.fee && fee?.currency === "aud", { currency: charge.currency, captured: charge.amount_captured, fee: fee?.amount, feeCurrency: fee?.currency });
        // No exchange took place: Stripe's own part is its Australian price, and what is left of the fee is Connect's 2%.
        check(`${who}: Stripe's own part is A$${(wanted.stripes / 100).toFixed(2)} with no exchange, so Connect keeps its 2%, A$2.80`, atConnect?.currency === "aud" && atConnect.exchange_rate === null && atConnect.fee === wanted.stripes && wanted.fee - wanted.stripes === 280, { currency: atConnect?.currency, rate: atConnect?.exchange_rate, fee: atConnect?.fee });
        const lines = await db.select({ kind: schema.ledgerEntries.kind, amountCents: schema.ledgerEntries.amountCents, currency: schema.ledgerEntries.currency }).from(schema.ledgerEntries).where(eq(schema.ledgerEntries.paymentId, payment.id));
        const amountOf = (kind: string) => lines.find((line) => line.kind === kind)?.amountCents;
        check(`${who}: the books have exactly three lines for it, all in Australian dollars: the charge, the fee, Tom's share`, lines.length === 3 && lines.every((line) => line.currency === "aud") && amountOf("customer_charge") === 14_000 && amountOf("platform_fee") === wanted.fee && amountOf("host_share") === 14_000 - wanted.fee, lines);
        const transfer = charge.transfer && typeof charge.transfer === "object" ? charge.transfer : null;
        const goesTo = typeof transfer?.destination === "string" ? transfer.destination : transfer?.destination?.id;
        check(`${who}: the money went to Tom's own Stripe account, in Australian dollars`, goesTo === account.id && transfer?.currency === "aud" && transfer.amount === 14_000, { goesTo, currency: transfer?.currency, amount: transfer?.amount });
        // What Tom reads in his list of calls: his share of this call, in its money.
        // (The list goes by the real clock, and this call's booked time is still to come: the row is asked for the call as it would stand a day later.)
        const [row] = await listCalls(tom, [{ ...(await db.select().from(schema.calls).where(eq(schema.calls.id, callId)))[0], startsAt: new Date(Date.now() - DAY), endsAt: new Date(Date.now() - DAY + 30 * MIN) }], new Date(), "en");
        const share = `A$${((14_000 - wanted.fee) / 100).toFixed(2)}`;
        check(`${who}: Tom's row for the call says he earned ${share}`, row?.earned?.text === share && (row.earned.line ?? "").includes(share) && !/(^|[^A])\$/.test(row.earned.line ?? ""), row?.earned ?? "no earned line");
        return { callId, paymentId: payment.id, bookingId: request.id };
      };
      // Sam's card is from Australia (Stripe's test card): 1.65% + 2% of A$140.00 is A$5.11, plus 30 cents.
      const sams = await paidCall("Sam, a card from Australia", sam, right, "pm_card_au", "AU", { fee: 541, stripes: 261 });
      // Mia's card is from the United States: Stripe takes 3.5%, so the fee is 5.5% of A$140.00, A$7.70, plus 30 cents.
      const mias = await paidCall("Mia, a card from the United States", mia, older, "pm_card_visa", "US", { fee: 800, stripes: 520 });
      // A card is known by what it paid, in a call now, in the same money. Pretended: that Sam's call was a call now
      // paid for afterwards with a card Stripe marks "fp_occ" (the rows are marked; the A$140.00 was really charged).
      if (sams) {
        const mark = `fp_occ_${RUN}`;
        await db.update(schema.bookings).set({ payAfter: true, cardFingerprint: mark }).where(eq(schema.bookings.id, sams.bookingId));
        await db.update(schema.calls).set({ payAfter: true }).where(eq(schema.calls.id, sams.callId));
        await db.update(schema.payments).set({ payAfter: true }).where(eq(schema.payments.id, sams.paymentId));
        // (At A$20.00 per 15 minutes a first stretch of 75 minutes costs A$100.00: the A$140.00 he paid is enough.)
        const known = (currency: string) => cardIsKnown(db, { customerId: sam, fingerprint: mark, pricePer15Cents: 2000, currency });
        check("Sam's card, which paid A$140.00, is known for a call in Australian dollars", await known("aud"));
        check("and it is not known for a call in US dollars: what it paid in other money does not count", !(await known("usd")));
      }

      console.log("\n9. Mia's membership is in Tom's money (part 7; Stripe's test mode)");
      if (mias) {
        const O = await import("../src/lib/membership/offers");
        const J = await import("../src/lib/membership/join");
        const C = await import("../src/lib/membership/charge");
        const MB = await import("../src/lib/membership/book");
        const { closeMonth } = await import("../src/lib/membership/close");
        const { MEMBERSHIP_WORDING_VERSION } = await import("../src/lib/membership/wording");
        const { CARD_CONSENT_VERSION } = await import("../src/lib/booking/rules");
        const { hostWayFeeCents } = await import("../src/lib/payments/pay-way");
        const monthOf = async (id: string) => (await db.select().from(schema.membershipMonths).where(eq(schema.membershipMonths.id, id)))[0];
        const inAud = (rows: Array<{ currency: string }>) => rows.length > 0 && rows.every((row) => row.currency === "aud");
        await setSwitches({ memberships: "everyone", membershipsHosts: [] });
        // Tom's member price: A$20.00 per 15 minutes and one hour a month, so A$80.00 a month.
        const wantedOffer = { on: true, pricePer15Cents: 2000, includedMinutes: 60 };
        const preview = await O.previewOfferChange(tom, wantedOffer);
        check("Tom can switch a membership on", preview.problem === null, preview.problem ?? "");
        await O.saveOffer(tom, wantedOffer, preview.mark, new Date());
        const [offer] = await db.select().from(schema.membershipOffers).where(eq(schema.membershipOffers.hostId, tom));
        check("his member price is written in Australian dollars", offer?.currency === "aud" && offer.pricePer15Cents === 2000, offer?.currency);
        // (A host invites someone he has had a call with: Mia's call of section 8 is moved into the past for it.)
        await db.update(schema.calls).set({ startsAt: new Date(Date.now() - 2 * DAY), endsAt: new Date(Date.now() - 2 * DAY + 30 * MIN) }).where(eq(schema.calls.id, mias.callId));
        const invited = await J.invite({ hostId: tom, customerId: mia, now: new Date() });
        const joined = await J.join({ customerId: mia, inviteId: invited.inviteId, requestId: randomUUID(), agreed: true, wordingVersion: MEMBERSHIP_WORDING_VERSION, now: new Date() });
        const [agreement] = await db.select().from(schema.membershipAgreements).where(eq(schema.membershipAgreements.membershipId, joined.membershipId));
        const written = await monthOf(joined.monthId);
        check("what Mia agreed to is in Australian dollars", agreement?.currency === "aud" && agreement.pricePer15Cents === 2000, agreement?.currency);
        check(
          "her first month is A$80.00 in Australian dollars, in Tom's name, with the fee list for Australian dollars",
          written.currency === "aud" && written.totalCents === 8000 && written.sellerCountry === "AU" && written.sellerAccountId === account.id && written.feePercentBps === 365 && written.feeFixedCents === 30 && written.feeForeignCardBps === 185,
          { currency: written.currency, total: written.totalCents, seller: written.sellerCountry, percent: written.feePercentBps, fixed: written.feeFixedCents, foreign: written.feeForeignCardBps },
        );
        // Mia pays as her browser would, with Stripe's Australian test card.
        check("the month can be paid", (await C.payNow({ monthId: joined.monthId, memberId: mia })) !== null);
        await stripe().paymentIntents.confirm((await monthOf(joined.monthId)).stripePaymentIntentId!, { payment_method: "pm_card_au", return_url: "https://example.com/return" });
        const heldMonth = await C.syncMonth(joined.monthId, new Date());
        const monthIntent = await stripe().paymentIntents.retrieve(heldMonth.stripePaymentIntentId!);
        const monthSeller = typeof monthIntent.on_behalf_of === "string" ? monthIntent.on_behalf_of : monthIntent.on_behalf_of?.id;
        check(
          "Stripe holds A$80.00 in Australian dollars with Tom's account as the seller, and the card is kept for the months that follow",
          heldMonth.status === "held" && monthIntent.currency === "aud" && monthIntent.amount === 8000 && monthSeller === account.id && monthIntent.setup_future_usage === "off_session" && heldMonth.cardCountry === "AU",
          { status: heldMonth.status, currency: monthIntent.currency, amount: monthIntent.amount, seller: monthSeller, card: heldMonth.cardCountry },
        );
        const taken = await C.takeMonth(joined.monthId, new Date());
        const monthFee = hostWayFeeCents(taken, 8000);
        const monthCharge = await stripe().charges.retrieve(taken.stripeChargeId!, { expand: ["application_fee", "balance_transaction", "transfer"] });
        const feeAtStripe = monthCharge.application_fee && typeof monthCharge.application_fee === "object" ? monthCharge.application_fee : null;
        const monthAtConnect = monthCharge.balance_transaction && typeof monthCharge.balance_transaction === "object" ? monthCharge.balance_transaction : null;
        // 3.65% of A$80.00 is A$2.92, plus 30 cents: A$3.22. Stripe's own Australian price is 1.65% plus 30 cents: A$1.62.
        check(
          "the month is taken in Australian dollars: the fee is A$3.22, Stripe's own part A$1.62 with no exchange, and Connect keeps its 2%, A$1.60",
          taken.status === "running" && monthFee === 322 && monthCharge.currency === "aud" && monthCharge.amount_captured === 8000 && feeAtStripe?.amount === 322 && feeAtStripe.currency === "aud" && monthAtConnect?.currency === "aud" && monthAtConnect.exchange_rate === null && monthAtConnect.fee === 162,
          { status: taken.status, fee: monthFee, currency: monthCharge.currency, captured: monthCharge.amount_captured, feeAtStripe: feeAtStripe?.amount, stripes: monthAtConnect?.fee, rate: monthAtConnect?.exchange_rate },
        );
        const [ownOfMonth] = await db.select().from(schema.payments).where(and(eq(schema.payments.monthId, joined.monthId), eq(schema.payments.kind, "member_month")));
        const monthLines = await db.select({ kind: schema.ledgerEntries.kind, amountCents: schema.ledgerEntries.amountCents, currency: schema.ledgerEntries.currency }).from(schema.ledgerEntries).where(eq(schema.ledgerEntries.monthId, joined.monthId));
        const ownLines = ownOfMonth ? await db.select({ kind: schema.ledgerEntries.kind, amountCents: schema.ledgerEntries.amountCents, currency: schema.ledgerEntries.currency }).from(schema.ledgerEntries).where(eq(schema.ledgerEntries.paymentId, ownOfMonth.id)) : [];
        const lineOf = (rows: typeof monthLines, kind: string) => rows.find((row) => row.kind === kind)?.amountCents;
        check(
          "the month's own payment (fee A$3.22, Tom's share A$76.78) and the books are in Australian dollars: exactly the charge for the month, and the fee and Tom's share for its payment",
          ownOfMonth?.currency === "aud" && ownOfMonth.originalFeeCents === 322 && ownOfMonth.originalHostShareCents === 7678 && inAud(monthLines) && inAud(ownLines) && monthLines.length === 1 && lineOf(monthLines, "customer_charge") === 8000 && ownLines.length === 2 && lineOf(ownLines, "platform_fee") === 322 && lineOf(ownLines, "host_share") === 7678,
          { own: ownOfMonth?.currency, monthLines, ownLines },
        );
        const monthTransfer = monthCharge.transfer && typeof monthCharge.transfer === "object" ? monthCharge.transfer : null;
        const monthGoesTo = typeof monthTransfer?.destination === "string" ? monthTransfer.destination : monthTransfer?.destination?.id;
        check("the month's money went to Tom's own Stripe account, in Australian dollars", monthGoesTo === account.id && monthTransfer?.currency === "aud" && monthTransfer.amount === 8000, { monthGoesTo, currency: monthTransfer?.currency, amount: monthTransfer?.amount });
        // Mia books 30 minutes with her member time: A$40.00 of the month's A$80.00.
        const view = await MB.memberBookingView(mia, tom, new Date());
        const openForHer = view ? await MB.memberOpenTimes(view, 30, new Date()) : [];
        check("Mia can book with her member time", view !== null && openForHer.length > 0, { view: view !== null, times: openForHer.length });
        if (view && openForHer.length > 0) {
          const booked = await MB.bookAsMember({ customer: { id: mia, name: "Mia of the check", email: `${mia}@example.test` }, hostId: tom, startsAt: openForHer[openForHer.length - 1].startsAt, lengthMinutes: 30, requestKey: randomUUID(), seen: { pricePer15Cents: view.month.pricePer15Cents, freeCancelMinutes: view.offer.freeCancelMinutes, wordsVersion: CARD_CONSENT_VERSION, monthId: view.month.id }, now: new Date() });
          const [memberCall] = booked.booking.callId ? await db.select().from(schema.calls).where(eq(schema.calls.id, booked.booking.callId)) : [];
          const [memberPayment] = memberCall ? await db.select().from(schema.payments).where(eq(schema.payments.callId, memberCall.id)) : [];
          check(
            "her member call, its booking and its payment are in Australian dollars: A$40.00, and A$40.00 of the month is left",
            booked.outcome === "booked" && booked.booking.currency === "aud" && memberCall?.currency === "aud" && memberPayment?.currency === "aud" && memberPayment.kind === "member_call" && memberPayment.bookedCents === 4000 && (await monthOf(joined.monthId)).freeCents === 4000,
            { outcome: booked.outcome, message: booked.message, booking: booked.booking.currency, call: memberCall?.currency, payment: memberPayment?.currency, booked: memberPayment?.bookedCents },
          );
        }
        // The month ends: the next one is written down and its A$80.00 held on the kept card, with nobody there.
        const endOfMonth = (await monthOf(joined.monthId)).endsAt!;
        await closeMonth(joined.monthId, new Date(endOfMonth.getTime() + MIN));
        const [member] = await db.select().from(schema.memberships).where(eq(schema.memberships.id, joined.membershipId));
        const next = member.currentMonthId && member.currentMonthId !== joined.monthId ? await monthOf(member.currentMonthId) : null;
        const nextIntent = next?.stripePaymentIntentId ? await stripe().paymentIntents.retrieve(next.stripePaymentIntentId) : null;
        const nextSeller = typeof nextIntent?.on_behalf_of === "string" ? nextIntent.on_behalf_of : nextIntent?.on_behalf_of?.id;
        const cardOf = (intent: typeof nextIntent) => (typeof intent?.payment_method === "string" ? intent.payment_method : intent?.payment_method?.id);
        check(
          "the next month is A$80.00 in Australian dollars too, held on the kept card without Mia, in Tom's name and on the same fee list",
          next?.currency === "aud" && next.totalCents === 8000 && next.sellerCountry === "AU" && next.sellerAccountId === account.id && next.feePercentBps === 365 && next.feeFixedCents === 30 && next.feeForeignCardBps === 185 && next.status === "held" && nextIntent?.currency === "aud" && nextIntent.amount === 8000 && nextIntent.status === "requires_capture" && nextSeller === account.id && cardOf(nextIntent) !== undefined && cardOf(nextIntent) === cardOf(monthIntent),
          { currency: next?.currency, total: next?.totalCents, status: next?.status, stripe: nextIntent?.status, at: nextIntent?.currency, seller: nextSeller, sameCard: cardOf(nextIntent) === cardOf(monthIntent) },
        );
        // (A check renews nothing: the hold is let go again, and once more in the clean-up, whatever happened here.)
        if (next) await C.abandonMonth(next.id, "ending", new Date(endOfMonth.getTime() + 2 * MIN));
      }

      console.log("\n10. A tip after a call in Tom's money: the fee of the very card (part 8; Stripe's test mode)");
      if (sams && mias) {
        const T = await import("../src/lib/contributions/tip-start");
        const S = await import("../src/lib/contributions/start");
        const CH = await import("../src/lib/contributions/charge");
        const { tipFeeOnCard } = await import("../src/lib/contributions/tip-card");
        const { onCardWords, TIP_WORDING_BY_CARD, TIP_WORDING_VERSION } = await import("../src/lib/contributions/tip-rules");
        const { tipTermsOfHost, termsFollowCard } = await import("../src/lib/contributions/tips");
        const tipPays = schema.contributionPayments;
        const tipPay = async (id: string) => (await db.select().from(tipPays).where(eq(tipPays.id, id)))[0];
        const refused = (promise: Promise<unknown>) => promise.then(() => "not refused", (error: unknown) => String((error as Error).message));
        // A tip is for a call that has taken place: both calls of section 8 stand two days back, with both people there.
        for (const [callId, customerId] of [[sams.callId, sam], [mias.callId, mia]] as const) {
          const startsAt = new Date(Date.now() - 2 * DAY);
          await db.update(schema.calls).set({ startsAt, endsAt: new Date(startsAt.getTime() + 30 * MIN), closedAt: new Date(startsAt.getTime() + 31 * MIN) }).where(eq(schema.calls.id, callId));
          await db.delete(schema.attendanceEvents).where(eq(schema.attendanceEvents.callId, callId));
          for (const person of [tom, customerId]) {
            const event = (type: string, seconds: number) => ({ provider: "livekit", providerEventId: `EV_${randomUUID()}`, callId, type, roomSessionId: "RM_owncurrency", participantIdentity: person, participantSessionId: `PA_${person.slice(-6)}_${callId.slice(0, 6)}`, providerTime: new Date(startsAt.getTime() + seconds * 1000), payload: "{}" });
            await db.insert(schema.attendanceEvents).values([event("participant_joined", 0), event("participant_left", 1800)]);
          }
        }
        const tipTerms = (await tipTermsOfHost(db, tom, "aud"))!;
        check(
          "a tip for Tom in Australian dollars goes by the card: Stripe's 1.65% and 30 cents, 1.85% more for a card from elsewhere, and nothing of Connect's",
          termsFollowCard(tipTerms) && tipTerms.terms.percentBps === 165 && tipTerms.terms.fixedCents === 30 && tipTerms.terms.foreignCardBps === 185 && tipTerms.sellerCountry === "AU" && tipTerms.sellerAccountId === account.id && tipTerms.currency === "aud",
          tipTerms,
        );
        check("a tip in US dollars keeps its one rate while the founder's switch for it is closed", !(await switches()).tipCardFee && !termsFollowCard((await tipTermsOfHost(db, tom, "usd"))!));
        check("a page with the older wording cannot start such a tip", /wording of this page has changed/.test(await refused(T.startTip({ customerId: sam, callId: sams.callId, amount: "10", requestKey: randomUUID(), wordingVersion: TIP_WORDING_VERSION, now: new Date() }))));
        check("a tip under A$2 is refused, and the refusal names the limit in Tom's money", /A\$2/.test(await refused(T.startTip({ customerId: sam, callId: sams.callId, amount: "1", requestKey: randomUUID(), wordingVersion: TIP_WORDING_BY_CARD, now: new Date() }))));

        /** One tip of A$10.00 from its start to the taking of its money, paid with one of Stripe's test cards. */
        const tip = async (who: string, customerId: string, callId: string, card: string, from: string, wanted: { fee: number }) => {
          const started = await T.startTip({ customerId, callId, amount: "10", requestKey: randomUUID(), wordingVersion: TIP_WORDING_BY_CARD, now: new Date() });
          const [written] = await db.select().from(schema.contributions).where(eq(schema.contributions.id, started.contributionId));
          const [agreed] = await db.select().from(schema.contributionAgreements).where(eq(schema.contributionAgreements.contributionId, started.contributionId));
          const waiting = await tipPay(started.paymentId);
          check(`${who}: the tip, what was agreed and its payment are A$10.00 in Australian dollars, with the wording that goes by the card`, written.currency === "aud" && written.amountCents === 1000 && agreed.currency === "aud" && agreed.version === TIP_WORDING_BY_CARD && waiting.currency === "aud" && waiting.amountCents === 1000, { tip: written.currency, agreed: agreed.currency, version: agreed.version, payment: waiting.currency });
          check(`${who}: the payment is in Tom's name, with Stripe's own price list and nothing of Connect's`, waiting.sellerCountry === "AU" && waiting.sellerAccountId === account.id && waiting.feePercentBps === 165 && waiting.feeFixedCents === 30 && waiting.feeForeignCardBps === 185 && waiting.feeNearCardBps === null, { seller: waiting.sellerCountry, percent: waiting.feePercentBps, fixed: waiting.feeFixedCents, foreign: waiting.feeForeignCardBps });
          await S.payNow({ paymentId: started.paymentId, contributorId: customerId });
          const intentId = (await tipPay(started.paymentId)).stripePaymentIntentId!;
          const asked = await stripe().paymentIntents.retrieve(intentId);
          const seller = typeof asked.on_behalf_of === "string" ? asked.on_behalf_of : asked.on_behalf_of?.id;
          check(`${who}: Stripe is asked for A$10.00 in Australian dollars, with Tom's account as the seller`, asked.currency === "aud" && asked.amount === 1000 && asked.capture_method === "manual" && seller === account.id, { currency: asked.currency, amount: asked.amount, seller });
          // The card step: the card is typed and read before anything is confirmed (a "confirmation token", as the
          // card form makes one), and the page says what Tom receives with that very card.
          const token = await stripe().testHelpers.confirmationTokens.create({ payment_method: card, return_url: "https://example.com/return" });
          const onCard = await tipFeeOnCard(await tipPay(started.paymentId), token.id);
          const line = onCardWords({ paidCents: 1000, feeCents: onCard.feeCents, currency: "aud", hostName: "Tom" });
          const fee = `A$${(wanted.fee / 100).toFixed(2)}`;
          const reaches = `A$${((1000 - wanted.fee) / 100).toFixed(2)}`;
          check(`${who}: before the last press the card is known to be from ${from}, and the card step says "${`Tom receives ${reaches}.`}" and that the ${fee} is the payment processing fee`, onCard.cardCountry === from && onCard.feeCents === wanted.fee && line === `Tom receives ${reaches}. Creator Blvd takes no fee: the ${fee} is the payment processing fee.`, { country: onCard.cardCountry, fee: onCard.feeCents, line });
          // The last press: the very card that was read, on the payment the app made.
          await stripe().paymentIntents.confirm(intentId, { confirmation_token: token.id });
          const held = await CH.syncPayment(started.paymentId, new Date());
          const [known] = await db.select().from(schema.contributions).where(eq(schema.contributions.id, started.contributionId));
          check(`${who}: the tip is held, the card's country is written down, and what Tom receives is now written to the cent: ${reaches}`, held.status === "held" && held.cardCountry === from && known.tipCents === 1000 - wanted.fee, { status: held.status, country: held.cardCountry, reaches: known.tipCents });
          // The two emails of the hold say that same amount, in Tom's money (the one to Tom, and the one to the customer).
          const mails = await db.select({ to: schema.emailOutbox.to, text: schema.emailOutbox.body }).from(schema.emailOutbox).where(like(schema.emailOutbox.dedupeKey, `%${started.paymentId}%`));
          const toTom = (await db.select({ text: schema.emailOutbox.body }).from(schema.emailOutbox).where(and(eq(schema.emailOutbox.to, `${tom}@example.test`), like(schema.emailOutbox.dedupeKey, `tip-new:%${callId}%`))))[0];
          check(`${who}: Tom's email says the fee of ${fee} and that ${reaches} is his, and the customer's email says the same two amounts`, Boolean(toTom?.text.includes(fee) && toTom.text.includes(reaches) && !/(^|[^A])\$\d/.test(toTom.text)) && mails.some((mail) => mail.to === `${customerId}@example.test` && mail.text.includes(fee) && mail.text.includes(reaches) && !/(^|[^A])\$\d/.test(mail.text)), { tom: toTom?.text.slice(0, 260), others: mails.map((mail) => mail.text.slice(0, 200)) });
          const taken = await CH.takePayment(started.paymentId, held.takeAt!);
          const [share] = await db.select().from(schema.payments).where(eq(schema.payments.contributionPaymentId, started.paymentId));
          check(`${who}: the money is taken; of the A$10.00 the fee is ${fee} and Tom's share ${reaches}, written in Australian dollars`, taken.status === "taken" && taken.takenCents === 1000 && share?.currency === "aud" && share.chargedCents === 1000 && share.originalFeeCents === wanted.fee && share.originalHostShareCents === 1000 - wanted.fee && share.sellerAccountId === account.id, { status: taken.status, taken: taken.takenCents, currency: share?.currency, fee: share?.originalFeeCents, share: share?.originalHostShareCents });
          const lines = share ? await db.select({ kind: schema.ledgerEntries.kind, amountCents: schema.ledgerEntries.amountCents, currency: schema.ledgerEntries.currency }).from(schema.ledgerEntries).where(eq(schema.ledgerEntries.paymentId, share.id)) : [];
          check(`${who}: Tom's share stands in the books in Australian dollars`, lines.length > 0 && lines.every((one) => one.currency === "aud") && lines.find((one) => one.kind === "host_share")?.amountCents === 1000 - wanted.fee, lines);
          const paidLines = await db.select({ kind: schema.ledgerEntries.kind, amountCents: schema.ledgerEntries.amountCents, currency: schema.ledgerEntries.currency }).from(schema.ledgerEntries).where(eq(schema.ledgerEntries.contributionPaymentId, started.paymentId));
          check(`${who}: what the guest paid stands in the books as A$10.00, in Australian dollars`, paidLines.some((one) => one.kind === "customer_charge" && one.amountCents === 1000 && one.currency === "aud") && paidLines.every((one) => one.currency === "aud"), paidLines);
          const charge = await stripe().charges.retrieve(taken.stripeChargeId!, { expand: ["application_fee", "balance_transaction", "transfer"] });
          const given = charge.application_fee && typeof charge.application_fee === "object" ? charge.application_fee : null;
          const atConnect = charge.balance_transaction && typeof charge.balance_transaction === "object" ? charge.balance_transaction : null;
          const transfer = charge.transfer && typeof charge.transfer === "object" ? charge.transfer : null;
          const goesTo = typeof transfer?.destination === "string" ? transfer.destination : transfer?.destination?.id;
          check(`${who}: Stripe took A$10.00 in Australian dollars into Tom's own account and gave Connect exactly ${fee}`, charge.currency === "aud" && charge.amount_captured === 1000 && given?.amount === wanted.fee && given.currency === "aud" && goesTo === account.id, { currency: charge.currency, captured: charge.amount_captured, fee: given?.amount, goesTo });
          // Stripe's own part is the whole fee, with no exchange: nothing of the tip stays with Connect, and Connect pays nothing towards it.
          check(`${who}: Stripe's own part is that same ${fee}, with no exchange: Connect keeps nothing of the tip and pays nothing for it`, atConnect?.currency === "aud" && atConnect.exchange_rate === null && atConnect.fee === wanted.fee, { currency: atConnect?.currency, rate: atConnect?.exchange_rate, stripes: atConnect?.fee, given: given?.amount });
        };
        // Sam's card is from Australia: 1.65% of A$10.00 and 30 cents, A$0.47. Mia's is from the United States: 3.5% and 30 cents, A$0.65.
        await tip("Sam, a card from Australia", sam, sams.callId, "pm_card_au", "AU", { fee: 47 });
        await tip("Mia, a card from the United States", mia, mias.callId, "pm_card_visa", "US", { fee: 65 });
      }

      console.log("\n11. Tom collects what he earned, in his own money (part 9; Stripe's test mode)");
      {
        const { collectEarnings, lastCollectionOf, seenOf, unsentEarnings, wouldCollect } = await import("../src/lib/payments/collect");
        const { noteHostSide } = await import("../src/lib/payments/host-side");
        const { collectionChargeOf } = await import("../src/lib/payments/pricing");
        const { sharesText, ownMoneyText } = await import("../src/lib/payments/own-money");
        const { EARNINGS_IN_ENGLISH } = await import("../src/lib/payments/earnings-lines");
        const { earningsFor } = await import("../src/lib/app-door/earnings");
        const { moneyText: written } = await import("../src/lib/home/money");
        const ava = await person("ava", "America/Chicago");
        const leo = await person("leo", "America/Chicago");
        // Two more calls with Tom, paid with Stripe's test card whose money is available at once (a card from the United States).
        const avas = await paidCall("Ava, whose call Tom collects", ava, await ask(ava, tom, slot(tom, 4), { pricePer15Cents: 7000, currency: "aud" }), "pm_card_bypassPending", "US", { fee: 800, stripes: 520 });
        const leos = await paidCall("Leo, whose call Tom collects", leo, await ask(leo, tom, slot(tom, 5), { pricePer15Cents: 7000, currency: "aud" }), "pm_card_bypassPending", "US", { fee: 800, stripes: 520 });
        if (avas && leos) {
          const mine = [avas.paymentId, leos.paymentId];
          const inToms = () => db.select().from(schema.payments).where(and(eq(schema.payments.sellerAccountId, account.id), eq(schema.payments.status, "charged")));
          // What arrived in Tom's account is written down for every payment of his, as the helper does it (Stripe needs a moment).
          for (let round = 0; round < 20; round++) {
            const open = (await inToms()).filter((one) => one.hostNetAmount === null);
            if (open.length === 0) break;
            if (round > 0) await new Promise((resolve) => setTimeout(resolve, 3000));
            for (const one of open) await noteHostSide(one.id).catch(() => false);
          }
          const all = await inToms();
          check("what arrived in Tom's account is written down for every payment: in Australian dollars, with no exchange rate", all.length >= 2 && all.every((one) => one.hostNetAmount !== null && one.hostCurrency === "aud" && one.hostExchangeRate === null), all.map((one) => ({ own: one.hostNetAmount, currency: one.hostCurrency, rate: one.hostExchangeRate })));
          check("for a payment in his own money, what arrived after the fee is his share in the books, to the cent", all.filter((one) => mine.includes(one.id)).every((one) => one.hostNetAmount === one.originalHostShareCents && one.hostNetAmount === 13_200), all.filter((one) => mine.includes(one.id)).map((one) => ({ own: one.hostNetAmount, share: one.originalHostShareCents })));
          // Only the two new calls are collected here: the money of the earlier payments is not available at Stripe yet.
          const clock = new Date(Date.now() + 4 * DAY);
          for (const one of all) if (!mine.includes(one.id)) await db.update(schema.payments).set({ hostAvailableAt: new Date(clock.getTime() + 200 * DAY) }).where(eq(schema.payments.id, one.id));
          const ready = (await unsentEarnings(clock, tom)).filter((share) => share.heldBack === null);
          check("the two new calls are ready, in one place: Tom's own account, with his money", ready.length === 2 && ready.every((share) => mine.includes(share.payment.id) && share.place === `${account.id}|aud` && share.payment.currency === "aud"), ready.map((share) => ({ place: share.place, currency: share.payment.currency })));
          const total = ready.reduce((sum, share) => sum + share.shareCents, 0);
          const would = wouldCollect(ready);
          check(
            "the charge for A$264.00 is 0.25% of it, rounded up, and 25 cents: A$0.91, counted in his money and exact",
            total === 26_400 && collectionChargeOf(total, "aud") === 91 && would?.currency === "aud" && would.feeCents === 91 && would.sendCents === 26_309 && would.own?.exact === true && would.own.fee.amount === 91 && would.own.fee.currency === "aud" && would.own.paid.amount === 26_309,
            would,
          );
          const beside = would?.own ? EARNINGS_IN_ENGLISH.collectOwnMoney({ ready: sharesText(ready), charge: ownMoneyText(would.own.fee), paid: ownMoneyText(would.own.paid) }) : "";
          check(`beside the button he reads: "${beside}"`, beside === "A$264.00, less the A$0.91 payout fee: A$263.09 will be paid to your bank from your own Stripe account.", beside);
          // The phone app's screen is sent the same sentences.
          const screen = await earningsFor({ id: tom, timeZone: "Australia/Sydney" }, undefined, clock);
          const flat = (parts: unknown) => (Array.isArray(parts) ? parts.map((part) => (typeof part === "string" ? part : part && typeof part === "object" && "bold" in part ? String((part as { bold: string }).bold) : "")).join("") : "");
          const amounts = [flat(screen.box?.ready), screen.box?.collect?.words ?? "", flat(screen.box?.waiting?.words), ...(screen.box?.waiting?.lines ?? []).map((line) => flat(line.words))];
          check(
            "the phone app's screen says the same: \"Ready to collect: A$264.00 (from 2 calls)\", that sentence beside the button, and no amount in US dollars anywhere",
            flat(screen.box?.ready) === "Ready to collect: A$264.00 (from 2 calls)" && screen.box?.collect?.words === beside && amounts.every((text) => !/(^|[^A])\$\d/.test(text)) && amounts.every((text) => !text.includes("(A$")),
            amounts,
          );
          check("and the paragraph about his money says nothing of an exchange", (screen.box?.rules ?? []).includes(EARNINGS_IN_ENGLISH.terms.rulesOwnMoney) && !(screen.box?.rules ?? []).includes(EARNINGS_IN_ENGLISH.terms.rulesOwnAccount), screen.box?.rules);

          // A press that carries other figures than the ones that are ready now (his page was drawn before the second call was ready) takes nothing.
          const { COLLECT_REFUSALS } = await import("../src/lib/payments/collect-refusals");
          const stale = await collectEarnings({ collectionId: randomUUID(), hostId: tom, startedBy: tom, now: clock, seen: seenOf({ sendCents: 13_142, feeCents: 58 }) }).then(
            () => null,
            (error: unknown) => String((error as Error).message),
          );
          check("a press with the figures of an older page is refused, and nothing is collected: he reads the new amounts first", stale === COLLECT_REFUSALS.changed && (await db.select({ id: schema.collections.id }).from(schema.collections).where(eq(schema.collections.hostId, tom))).length === 0 && screen.box?.collect?.seen === seenOf(would!, `${account.id}|aud`), [stale, screen.box?.collect?.seen]);
          // He presses, with the figures he read.
          const collectionId = randomUUID();
          // (With the whole mark his phone app was handed: figures and place.)
          const pressed = await collectEarnings({ collectionId, hostId: tom, startedBy: tom, now: clock, seen: screen.box?.collect?.seen ?? seenOf(would!) }).then(
            () => null,
            (error: unknown) => String((error as Error).message),
          );
          const [made] = await db.select().from(schema.collections).where(eq(schema.collections.id, collectionId));
          const payoutsOf = async () => (await stripe().payouts.list({ limit: 20 }, { stripeAccount: account.id })).data.filter((one) => one.metadata?.collectionId === collectionId);
          const paid = await payoutsOf();
          check("the collection is accepted, and the A$0.91 was taken from Tom's Stripe account in Australian dollars", pressed === null && made?.ownFeeAmount === 91 && made.ownCurrency === "aud", { pressed, fee: made?.ownFeeAmount, currency: made?.ownCurrency });
          check("Stripe made one payment to Tom's bank, of A$263.09 in Australian dollars: the amount he read beforehand", paid.length === 1 && paid[0].amount === 26_309 && paid[0].currency === "aud" && made?.ownAmount === 26_309 && made.stripePayoutId === paid[0].id && (made.ownKeptAmount ?? 0) === 0, { payouts: paid.map((one) => [one.amount, one.currency]), own: made?.ownAmount, kept: made?.ownKeptAmount });
          const sent = await db.select().from(schema.payments).where(inArray(schema.payments.id, mine));
          const sumOf = (pick: (row: (typeof sent)[number]) => number | null) => sent.reduce((sum, row) => sum + (pick(row) ?? 0), 0);
          check("in the books both shares are sent: A$263.09, and A$0.91 as the payout fee", sent.every((row) => row.transferStatus === "sent") && sumOf((row) => row.transferCents) === 26_309 && sumOf((row) => row.payoutFeeCents) === 91, sent.map((row) => ({ status: row.transferStatus, sent: row.transferCents, charge: row.payoutFeeCents })));
          const lines = await db.select({ kind: schema.ledgerEntries.kind, amountCents: schema.ledgerEntries.amountCents, currency: schema.ledgerEntries.currency }).from(schema.ledgerEntries).where(inArray(schema.ledgerEntries.paymentId, mine));
          const lineSum = (kind: string) => lines.filter((line) => line.kind === kind).reduce((sum, line) => sum + line.amountCents, 0);
          check("and every line of the books for them is in Australian dollars, the two new ones too", lines.every((line) => line.currency === "aud") && lineSum("host_transfer") === -26_309 && lineSum("payout_fee") === 91, lines.filter((line) => line.kind === "host_transfer" || line.kind === "payout_fee"));
          const last = (await lastCollectionOf(tom))?.last;
          const lastSaid = last ? EARNINGS_IN_ENGLISH.last(last, (cents) => written(cents, last.currency)) : "";
          check(`his last collection reads: "${lastSaid}"`, last?.currency === "aud" && last.oneMoney === true && lastSaid === "A$263.09 paid to your bank from your own Stripe account, after the A$0.91 payout fee.", { currency: last?.currency, oneMoney: last?.oneMoney, lastSaid });
          // (Its number in capital letters is the same collection: Stripe is asked by the spelling the database keeps.)
          await collectEarnings({ collectionId: collectionId.toUpperCase(), hostId: tom, startedBy: tom, now: clock });
          check("the same press arriving twice, its number in capitals the second time, pays nothing a second time", (await payoutsOf()).length === 1 && (await db.select({ id: schema.collections.id }).from(schema.collections).where(eq(schema.collections.hostId, tom))).length === 1);

          console.log("\n12. A refund and a take-back in Tom's money (part 10; Stripe's test mode)");
          {
            const { refundPayment, currentSplit } = await import("../src/lib/payments/actions");
            const { refundOutcome, refundAnswer } = await import("../src/lib/payments/founder-refund");
            const { takeBackPass } = await import("../src/lib/disputes/takeback");
            const { previewOfCollection } = await import("../src/lib/payments/collect-preview");
            const { lookAtOwnAccount } = await import("../src/lib/payments/own-account-collect");
            const { DOCUMENTS } = await import("../src/legal/versions");
            const reload = async (id: string) => (await db.select().from(schema.payments).where(eq(schema.payments.id, id)))[0];
            const noPlainDollar = (said: string) => !/(^|[^A])\$\d/.test(said);

            // Before he collected: Tom gives Sam A$10.00 of the first call back. Stripe takes his part out of his own account.
            if (sams) {
              const before = await reload(sams.paymentId);
              const no = await refundPayment({ paymentId: sams.paymentId, amountCents: 1000, decidedBy: tom, decidedAs: "host", reason: "check", requestId: randomUUID() }).then(
                () => null,
                (error: unknown) => String((error as Error).message),
              );
              const after = await reload(sams.paymentId);
              const charge = await stripe().charges.retrieve(after.stripeChargeId!, { expand: ["application_fee"] });
              const fee = charge.application_fee && typeof charge.application_fee === "object" ? charge.application_fee : null;
              const atStripe = (await stripe().refunds.list({ charge: after.stripeChargeId!, limit: 10 })).data;
              check(
                "a refund of A$10.00 before collecting: Sam gets A$10.00 back in Australian dollars, and Tom's part of it is taken out of his own Stripe account",
                no === null && after.refundedCents === 1000 && charge.amount_refunded === 1000 && atStripe.length === 1 && atStripe[0].currency === "aud" && atStripe[0].amount === 1000 && Boolean(atStripe[0].transfer_reversal),
                { no, refunded: after.refundedCents, atStripe: atStripe.map((one) => [one.amount, one.currency, Boolean(one.transfer_reversal)]) },
              );
              const now_ = currentSplit(after);
              check(
                "the fee Connect no longer keeps went back to Tom to the cent, and what is his of that payment is his share in the books, with nothing turned into another money",
                fee?.amount_refunded === (before.originalFeeCents ?? 0) - now_.feeCents && (fee?.amount_refunded ?? 0) > 0 && after.hostSideRefundedCents === 1000 && after.hostNetAmount === now_.hostShareCents && after.hostCurrency === "aud",
                { feeBack: fee?.amount_refunded, feeBefore: before.originalFeeCents, feeNow: now_.feeCents, own: after.hostNetAmount, share: now_.hostShareCents },
              );
              const [given] = await db.select().from(schema.refunds).where(eq(schema.refunds.paymentId, sams.paymentId));
              const answer = given ? refundAnswer(await refundOutcome(given.id), "host") : "";
              check(`what Tom reads afterwards names Australian dollars, and no amount in US dollars: "${answer}"`, answer.includes("A$10.00") && noPlainDollar(answer), answer);
              // (The refund's own email, by its key: Sam also got an email about a tip of A$10.00 earlier in this run.)
              const mails = given ? await db.select({ to: schema.emailOutbox.to, text: schema.emailOutbox.body }).from(schema.emailOutbox).where(eq(schema.emailOutbox.dedupeKey, `refund:${given.id}`)) : [];
              check("Sam's email about the refund says A$10.00, and no amount in US dollars", mails.length === 1 && mails[0].to === `${sam}@example.test` && mails[0].text.includes("refunded A$10.00") && noPlainDollar(mails[0].text), mails.map((mail) => mail.text.slice(0, 300)));
            }

            // After he collected: Connect gives Ava her whole A$140.00 back, alone. Tom owes what his bank got for that call.
            const collected = await db.select().from(schema.payments).where(inArray(schema.payments.id, mine));
            // (The share that carried the payout fee: what was sent for it is less than the share by the charge.)
            const carrier = collected.find((row) => (row.payoutFeeCents ?? 0) > 0) ?? collected[0];
            const customerOf = carrier.id === avas.paymentId ? ava : leo;
            const admin = await person("admin");
            await db.insert(schema.admins).values({ userId: admin });
            // A published Host Agreement made up for this run and known to this process only: a take-back gets its notice only under one.
            const today = new Date().toISOString().slice(0, 10);
            const published = { version: `check-${RUN}`, effectiveFrom: today, addedOn: today, draft: false, summary: "" };
            DOCUMENTS["host-agreement"].versions.push(published);
            try {
              await db.insert(schema.agreementAcceptances).values({ userId: tom, document: "host-agreement", version: published.version, occasion: "host_application", acceptedAt: new Date(carrier.chargedAt!.getTime() - 60 * MIN) });
              const balance = async () => {
                const at = await stripe().balance.retrieve({}, { stripeAccount: account.id });
                const of = (lines: Array<{ amount: number; currency: string }>) => lines.filter((line) => line.currency === "aud").reduce((sum, line) => sum + line.amount, 0);
                return of(at.available) + of(at.pending);
              };
              const beforeRefund = await balance();
              const wholeNo = await refundPayment({ paymentId: carrier.id, amountCents: carrier.chargedCents!, decidedBy: admin, decidedAs: "admin", reason: "A check: refunded after the host had collected.", afterCollection: true, requestId: randomUUID() }).then(
                () => null,
                (error: unknown) => String((error as Error).message),
              );
              const [refunded] = await db.select().from(schema.refunds).where(eq(schema.refunds.paymentId, carrier.id));
              check(
                `after collecting, Connect gives ${customerOf === ava ? "Ava" : "Leo"} the whole A$140.00 back alone: nothing moves in Tom's Stripe account that day; his share of ${written(carrier.originalHostShareCents ?? 0, "aud")} is gone, of which his bank got ${written(carrier.transferCents ?? 0, "aud")} (the rest was the payout fee)`,
                wholeNo === null && refunded?.status === "done" && refunded.afterCollection === true && refunded.hostOwesCents === carrier.originalHostShareCents && (carrier.transferCents ?? 0) + (carrier.payoutFeeCents ?? 0) === carrier.originalHostShareCents && (await balance()) === beforeRefund,
                { wholeNo, status: refunded?.status, owes: refunded?.hostOwesCents, sent: carrier.transferCents },
              );
              const founderReads = refunded ? refundAnswer(await refundOutcome(refunded.id), "founder") : "";
              check(`what the founder reads afterwards is in Australian dollars: "${founderReads}"`, founderReads.includes("A$140.00") && noPlainDollar(founderReads), founderReads);
              if (refunded) {
                const only = { disputeIds: [], refundIds: [refunded.id] };
                await takeBackPass(new Date(), only);
                const debtOf = async () => (await db.select().from(schema.hostDebts).where(eq(schema.hostDebts.refundId, refunded.id)))[0];
                const told = await debtOf();
                const [notice] = told ? await db.select().from(schema.messages).where(and(eq(schema.messages.userId, tom), like(schema.messages.key, `takeback:${told.id}:%`))) : [];
                const owed = written(carrier.transferCents ?? 0, "aud");
                check(
                  `Tom gets the notice for ${owed}, what his bank got and never more, written once in Australian dollars: no "(about ...)" and no amount in US dollars`,
                  told?.status === "told" && told.currency === "aud" && told.amountCents === carrier.transferCents && Boolean(notice?.body.includes(owed)) && !notice?.body.includes("(about") && noPlainDollar(notice?.body ?? ""),
                  { status: told?.status, currency: told?.currency, amount: told?.amountCents, body: notice?.body?.slice(0, 400) },
                );
                // In the place of the sending service: the notice is reported as delivered, three hours after it was
                // written, and the take-back gets its day: 14 days from the delivery, not from the writing.
                const delivered = new Date((told?.toldAt?.getTime() ?? Date.now()) + 180 * MIN);
                if (told?.noticeEmailId) await db.update(schema.emailOutbox).set({ status: "sent", sentAt: delivered, deliveredAt: delivered }).where(eq(schema.emailOutbox.id, told.noticeEmailId));
                await takeBackPass(new Date(0), only);
                const dated = await debtOf();
                const due = dated?.dueAt?.getTime() ?? 0;
                const reversalsNow = async () => {
                  const charge = await stripe().charges.retrieve(carrier.stripeChargeId!, { expand: ["transfer"] });
                  const id = typeof charge.transfer === "string" ? charge.transfer : charge.transfer!.id;
                  return (await stripe().transfers.listReversals(id, { limit: 100 })).data.filter((one) => one.metadata?.debtId === dated?.id);
                };
                await takeBackPass(new Date(due - MIN), only);
                check(
                  "the take-back's day is no sooner than 14 days after the notice was delivered, and a minute before it nothing is taken",
                  due >= delivered.getTime() + 14 * DAY && due < delivered.getTime() + 15 * DAY && (await debtOf())?.status === "told" && (await reversalsNow()).length === 0 && (await balance()) === beforeRefund,
                  { delivered: delivered.toISOString(), due: dated?.dueAt?.toISOString(), status: (await debtOf())?.status },
                );
                await takeBackPass(new Date(due + MIN), only);
                const taken = await debtOf();
                const transferId = await (async () => {
                  const charge = await stripe().charges.retrieve(carrier.stripeChargeId!, { expand: ["transfer"] });
                  return typeof charge.transfer === "string" ? charge.transfer : charge.transfer!.id;
                })();
                const reversals = (await stripe().transfers.listReversals(transferId, { limit: 100 })).data.filter((one) => one.metadata?.debtId === taken?.id);
                const lines = await db.select({ kind: schema.ledgerEntries.kind, amountCents: schema.ledgerEntries.amountCents, currency: schema.ledgerEntries.currency }).from(schema.ledgerEntries).where(eq(schema.ledgerEntries.paymentId, carrier.id));
                check(
                  `after the 14 days exactly ${owed} is taken back out of Tom's Stripe account, in Australian dollars: the cents he owes, with no rule of three`,
                  taken?.status === "taken" && reversals.length === 1 && reversals[0].amount === carrier.transferCents && reversals[0].currency === "aud" && beforeRefund - (await balance()) === carrier.transferCents && lines.filter((line) => line.kind === "host_takeback").length === 1 && lines.filter((line) => line.kind === "host_takeback").every((line) => line.currency === "aud" && Math.abs(line.amountCents) === carrier.transferCents) && (await reload(carrier.id)).hostNetAmount === 0,
                  { status: taken?.status, refusal: taken?.refusal, reversals: reversals.map((one) => [one.amount, one.currency]), sent: carrier.transferCents, own: (await reload(carrier.id)).hostNetAmount },
                );
                // That money had gone to his bank, so it is now missing in his account. His next collection fills it first,
                // and the page says so before he presses (part 9, CodeRabbit's second point).
                const far = new Date(clock.getTime() + 201 * DAY);
                const next = (await unsentEarnings(far, tom)).filter((share) => share.heldBack === null);
                const plain = wouldCollect(next);
                const look = plain?.own ? await lookAtOwnAccount({ hostId: tom, account: account.id, currency: "aud", country: "AU", own: plain.own.paid.amount + plain.own.fee.amount, charge: plain.own.fee.amount }) : null;
                const page = await previewOfCollection(tom, next, { payoutsReady: true, abroad: true, ownAccount: true });
                const kept = page.would?.own?.kept;
                const pageSaid = page.would?.own ? EARNINGS_IN_ENGLISH.collectOwnMoney({ ready: sharesText(page.shares), charge: ownMoneyText(page.would.own.fee), paid: ownMoneyText(page.would.own.paid), kept: kept ? ownMoneyText(kept) : null }) : "";
                check(
                  `before his next collection the page takes what is missing off what his bank is paid, and says so: "${pageSaid}"`,
                  Boolean(plain?.own && look && look.missing === carrier.transferCents && kept && kept.amount === Math.min(carrier.transferCents ?? 0, plain.own.paid.amount) && page.would?.own?.paid.amount === plain.own.paid.amount - kept.amount && pageSaid.includes(`A further ${ownMoneyText(kept)} of these earnings covers money that was taken back from your Stripe account.`)),
                  { missing: look?.missing, no: look?.no, plainPaid: plain?.own?.paid.amount, kept: kept?.amount, paid: page.would?.own?.paid.amount },
                );
              }
            } finally {
              DOCUMENTS["host-agreement"].versions.splice(DOCUMENTS["host-agreement"].versions.indexOf(published), 1);
            }
          }
        }
      }

      // ---- What sections 15 and 16 share. Section 15 (part 14) stands in two blocks, each where the state it needs
      // exists: "15a" here, while Tom's price is in Australian dollars, and "15b" after section 14, when he has both
      // moneys. Section 16 stands here too: its journeys need his Australian price.
      const http = await import("node:http");
      // (A site behind https is asked the same way: `http.request` refuses such an address.)
      const https = await import("node:https");
      const { createHmac: hmacOf } = await import("node:crypto");
      const { TERMS_VERSION: termsToday } = await import("../src/lib/terms");
      const { APP_HEADER, SIGN_IN_HEADER } = await import("../src/lib/app-door/rules");
      const { APP_NAME: appName } = await import("../src/lib/home/app-name");
      const N = await import("../src/lib/booking/now");
      const { payAfterChecks } = await import("../src/lib/booking/pay-after");
      const { PAY_AFTER_CARD_VERSION } = await import("../src/lib/booking/rules");
      const { settleFinishedCalls } = await import("../src/lib/payments/jobs");
      // The running website, read as a person would get it. Only with "--app=" and the address of a website that runs
      // on this same database (as in section 14, step 8). Pretended: each sign-in, written straight into the database
      // with the cookie the website would have set for it (the website signs it with its own secret, from .env.local).
      const siteAt = process.argv.find((arg) => arg.startsWith("--app="))?.slice("--app=".length).replace(/\/$/, "");
      const cookieSecret = process.env.BETTER_AUTH_SECRET;
      const canRead = Boolean(siteAt && cookieSecret);
      const signIns = new Map<string, string>();
      /** One sign-in for a person, as the cookie's name and value: the website reads it as a cookie, the app's door in the app's own header. */
      const signInOf = async (userId: string) => {
        const kept = signIns.get(userId);
        if (kept) return kept;
        const token = `occ-${randomUUID()}`;
        await db.insert(schema.session).values({ id: `occ-${randomUUID()}`, token, userId, expiresAt: new Date(Date.now() + 120 * MIN) });
        const pair = `better-auth.session_token=${encodeURIComponent(`${token}.${hmacOf("sha256", cookieSecret!).update(token).digest("base64")}`)}`;
        signIns.set(userId, pair);
        return pair;
      };
      /** A page's words as a person reads them (as scripts/admin-menu-check.ts reads them). */
      const wordsOf = (html: string) =>
        html
          .replace(/<script[\s\S]*?<\/script>/g, " ")
          .replace(/<!--.*?-->/g, "")
          .replace(/<[^>]+>/g, " ")
          .replace(/&quot;/g, '"')
          .replace(/&#x27;/g, "'")
          .replace(/&amp;/g, "&")
          .replace(/\s+/g, " ");
      /** A page of the running website, as this person (or as nobody). A first answer that is a fault of the server is asked for once more. */
      const pageFor = async (userId: string | null, path: string) => {
        const headers = userId ? { cookie: await signInOf(userId) } : undefined;
        for (let again = 0; ; again++) {
          const reply = await fetch(`${siteAt}${path}`, { headers, redirect: "manual" });
          const text = await reply.text();
          if (reply.status < 500 || again > 0) return { status: reply.status, text, said: wordsOf(text), to: reply.headers.get("location") };
          await new Promise((resolve) => setTimeout(resolve, 5000));
        }
      };
      /**
       * One request the way a copy of the phone app sends it: its own mark ("ios 1.1.0") and its sign-in in the app's
       * own header, and nothing else. (The usual `fetch` of this tool adds a browser's marks, which the door refuses:
       * scripts/app-disputes-check.ts.)
       */
      const asApp = async (userId: string, path: string, copy: string) => {
        const signIn = await signInOf(userId);
        const once = () =>
          new Promise<{ status: number; code: string | null; json: Record<string, unknown> | null }>((resolve, reject) => {
            const request = (siteAt?.startsWith("https:") ? https : http).request(new URL(`${siteAt}${path}`), { method: "GET", headers: { [APP_HEADER]: copy, [SIGN_IN_HEADER]: signIn }, signal: AbortSignal.timeout(120_000) }, (response) => {
              const chunks: Buffer[] = [];
              response.on("error", reject);
              response.on("data", (chunk: Buffer) => chunks.push(chunk));
              response.on("end", () => {
                let json: Record<string, unknown> | null = null;
                try {
                  json = JSON.parse(Buffer.concat(chunks).toString("utf8"));
                } catch {
                  // not JSON
                }
                const error = json?.error as { code?: string } | undefined;
                resolve({ status: response.statusCode ?? 0, code: error?.code ?? null, json });
              });
            });
            request.on("error", reject);
            request.end();
          });
        const first = await once();
        if (first.status < 500) return first;
        await new Promise((resolve) => setTimeout(resolve, 5000));
        return once();
      };
      /** Pretended while `work` runs: these people have today's general terms on their line, as someone the website lets in. Put back afterwards. */
      const welcomed = async <T>(people: string[], work: () => Promise<T>): Promise<T> => {
        await db.update(schema.user).set({ termsVersion: termsToday }).where(inArray(schema.user.id, people));
        try {
          return await work();
        } finally {
          await db.update(schema.user).set({ termsVersion: TERMS_VERSION }).where(inArray(schema.user.id, people));
        }
      };
      /** Every word of an answer of the app's door, in its order: the parts of one sentence joined as they are read. */
      const allWords = (value: unknown): string =>
        typeof value === "string" ? value : Array.isArray(value) ? value.map(allWords).join("") : value && typeof value === "object" ? ("bold" in value ? String((value as { bold: unknown }).bold) : Object.values(value).map(allWords).join(" ")) : "";
      const emailOf = async (key: string) => (await db.select({ to: schema.emailOutbox.to, subject: schema.emailOutbox.subject, text: schema.emailOutbox.body }).from(schema.emailOutbox).where(eq(schema.emailOutbox.dedupeKey, key)))[0];
      const noDollarAlone = (said: string) => !/(^|[^A])\$\d/.test(said);
      const callNowOf = async (id: string) => (await db.select().from(schema.calls).where(eq(schema.calls.id, id)))[0];
      const paymentNow = async (id: string) => (await db.select().from(schema.payments).where(eq(schema.payments.id, id)))[0];
      /** The payments of a call, in the order of the minutes they pay for. */
      const stretchesOf = async (callId: string) => (await db.select().from(schema.payments).where(eq(schema.payments.callId, callId))).sort((a, b) => a.coversFrom.getTime() - b.coversFrom.getTime());
      /** The video service's messages, written by hand (they do not reach this computer): one connection of each person. */
      const videoSaid = (call: { id: string }, who: string, type: "participant_joined" | "participant_left", at: Date) =>
        db.insert(schema.attendanceEvents).values({ provider: "livekit", providerEventId: `EV_${randomUUID()}`, callId: call.id, type, roomSessionId: "RM_owncurrency", participantIdentity: who, participantSessionId: `PA_${who.slice(-6)}_${call.id.slice(0, 6)}`, providerTime: at, payload: "{}" });
      /**
       * A call now with Tom, which has no length and is paid for afterwards (plans/85), asked for at `t` in Australian
       * dollars and accepted 40 seconds later, as scripts/pay-after-check.ts plays it: Tom is available now, the card
       * is typed, and his page kept sending its sign of life. `t` is a made-up time on which Tom has nothing.
       */
      const callNow = async (customerId: string, t: Date, card: string) => {
        await N.setAvailableNow({ hostId: tom, on: true, now: t });
        const { booking } = await B.askNow({ customer: { id: customerId, name: "Mia of the check", email: `${customerId}@example.test` }, hostId: tom, requestKey: randomUUID(), agreedToCardTerms: true, seen: { pricePer15Cents: 7000, cardTermsVersion: PAY_AFTER_CARD_VERSION, currency: "aud" }, now: t });
        const [asked] = await db.select().from(schema.bookings).where(eq(schema.bookings.id, booking.id));
        await stripe().setupIntents.confirm(asked.stripeSetupIntentId!, { payment_method: card, return_url: "https://example.com/return" });
        const sent = await B.finishCardStep({ bookingId: booking.id, customerId, now: t });
        const acceptedAt = new Date(t.getTime() + 40_000);
        await db.update(schema.hostCalendars).set({ availableSeenAt: acceptedAt }).where(eq(schema.hostCalendars.userId, tom));
        const { callId } = await B.accept({ bookingId: sent.id, hostId: tom, now: acceptedAt });
        return { bookingId: sent.id, sent, call: await callNowOf(callId) };
      };
      /** The helper's look at one such call during it, at this moment (its own clock too, so that the made-up time holds throughout). */
      const lookAt = (call: { id: string }, at: Date) => payAfterChecks(at, { onlyCallId: call.id, clock: () => at });
      /** The moment the helper asks the bank for the stretch that ends then: a little inside its last 150 seconds. */
      const askMoment = (endsAt: Date) => new Date(endsAt.getTime() - 140_000);
      /** Tom's calendar as it stood, for what "available now" writes on it: put back after the calls now of this run. */
      const calendarOf = async (id: string) => (await db.select().from(schema.hostCalendars).where(eq(schema.hostCalendars.userId, id)))[0];
      const calendarBack = async (was: Awaited<ReturnType<typeof calendarOf>>) =>
        db.update(schema.hostCalendars).set({ availableUntil: was.availableUntil, availableSeenAt: was.availableSeenAt, availablePeriod: was.availablePeriod, availablePlace: was.availablePlace, announceAt: was.announceAt, againAfterCall: was.againAfterCall, updatedAt: was.updatedAt }).where(eq(schema.hostCalendars.userId, was.userId));
      /**
       * Takes away what a block made for itself, at its end: these calls with their payments, lines, requests and
       * attendance, and a membership with its months. The sections that follow then find Tom's calls, earnings and
       * members exactly as they did before these blocks were written. A hold that is still open at Stripe is let go
       * first. (What was charged at Stripe's test mode stays there as history, as everything else of this script.)
       */
      const takeAway = async (callIds: string[], membershipId?: string | null) => {
        const monthIds = membershipId ? (await db.select({ id: schema.membershipMonths.id }).from(schema.membershipMonths).where(eq(schema.membershipMonths.membershipId, membershipId))).map((one) => one.id) : [];
        const intents = [
          ...(callIds.length > 0 ? await db.select({ id: schema.payments.stripePaymentIntentId }).from(schema.payments).where(inArray(schema.payments.callId, callIds)) : []),
          ...(monthIds.length > 0 ? await db.select({ id: schema.membershipMonths.stripePaymentIntentId }).from(schema.membershipMonths).where(inArray(schema.membershipMonths.id, monthIds)) : []),
        ];
        for (const { id } of intents) {
          if (!id) continue;
          const left = await stripe()
            .paymentIntents.retrieve(id)
            .then(async (at) => (at.status === "succeeded" || at.status === "canceled" ? at.status : (await stripe().paymentIntents.cancel(id)).status))
            .catch((error: unknown) => `not known: ${String((error as Error).message).slice(0, 120)}`);
          if (left !== "succeeded" && left !== "canceled") check(`clean-up: nothing stays held at Stripe for ${id.slice(0, 12)}`, false, left);
        }
        await db.transaction(async (tx) => {
          const pays = [
            ...(callIds.length > 0 ? await tx.select({ id: schema.payments.id }).from(schema.payments).where(inArray(schema.payments.callId, callIds)) : []),
            ...(monthIds.length > 0 ? await tx.select({ id: schema.payments.id }).from(schema.payments).where(inArray(schema.payments.monthId, monthIds)) : []),
          ].map((one) => one.id);
          if (pays.length > 0) {
            await tx.delete(schema.refunds).where(inArray(schema.refunds.paymentId, pays));
            await tx.delete(schema.collectionItems).where(inArray(schema.collectionItems.paymentId, pays));
            await tx.delete(schema.ledgerEntries).where(inArray(schema.ledgerEntries.paymentId, pays));
            await tx.delete(schema.moneyOperations).where(inArray(schema.moneyOperations.paymentId, pays));
          }
          if (monthIds.length > 0) {
            await tx.delete(schema.ledgerEntries).where(inArray(schema.ledgerEntries.monthId, monthIds));
            await tx.delete(schema.moneyOperations).where(inArray(schema.moneyOperations.monthId, monthIds));
            await tx.delete(schema.membershipRefunds).where(inArray(schema.membershipRefunds.monthId, monthIds));
          }
          if (pays.length > 0) await tx.delete(schema.payments).where(inArray(schema.payments.id, pays));
          if (callIds.length > 0) {
            await tx.delete(schema.callExtensions).where(inArray(schema.callExtensions.callId, callIds));
            await tx.delete(schema.attendanceEvents).where(inArray(schema.attendanceEvents.callId, callIds));
            const requests = (await tx.select({ id: schema.bookings.id }).from(schema.bookings).where(inArray(schema.bookings.callId, callIds))).map((one) => one.id);
            if (requests.length > 0) {
              await tx.delete(schema.busyEntries).where(inArray(schema.busyEntries.bookingId, requests));
              await tx.delete(schema.bookings).where(inArray(schema.bookings.id, requests));
            }
            await tx.delete(schema.calls).where(inArray(schema.calls.id, callIds));
          }
          if (membershipId) {
            if (monthIds.length > 0) await tx.delete(schema.membershipMonths).where(inArray(schema.membershipMonths.id, monthIds));
            await tx.delete(schema.membershipCards).where(eq(schema.membershipCards.membershipId, membershipId));
            await tx.delete(schema.membershipAgreements).where(eq(schema.membershipAgreements.membershipId, membershipId));
            await tx.delete(schema.membershipInvitations).where(eq(schema.membershipInvitations.membershipId, membershipId));
            await tx.delete(schema.memberships).where(eq(schema.memberships.id, membershipId));
          }
        });
      };
      /** Kept in section 13, at the one moment a member's page says that the host switched the membership off, and judged in block 15b. */
      let switchedOffSeen: { door: string[]; whole: string; page: { status: number; said: string } | null } | null = null;

      console.log("\n15a. The last words, the switch and the gate, while Tom's price is in Australian dollars (part 14)");
      {
        const { EARNINGS_TERMS } = await import("../src/lib/payments/earnings-box-words");
        const { earningsFor } = await import("../src/lib/app-door/earnings");
        const { versionsOf, currentVersion, versionHref, DOCUMENTS: documents } = await import("../src/legal/versions");
        const tomsCalendar = await calendarOf(tom);

        // a. A call now in Australian dollars that ends owing money. Nothing is pretended but the clock and the video
        // service's messages: Stripe's test card that can be saved and is refused when money is asked of it. Tom is
        // there from the start, Owen comes 3 minutes late, and both stay to the end of the first 15 minutes: they
        // talked 12 minutes, which at A$70.00 per 15 minutes are 7000 x 720 / 900 = 5600 cents, A$56.00.
        const owen = await person("owen", "America/Chicago");
        const owes = await callNow(owen, new Date(now.getTime() + 21 * DAY), "pm_card_chargeCustomerFail");
        try {
          const { call } = owes;
          await videoSaid(call, tom, "participant_joined", call.startsAt);
          await videoSaid(call, owen, "participant_joined", new Date(call.startsAt.getTime() + 3 * MIN));
          await lookAt(call, askMoment(call.endsAt));
          const stopped = await callNowOf(call.id);
          const [asked, ...more] = await stretchesOf(call.id);
          check(
            "a. Owen's call now with Tom is in Australian dollars, and near the end of its first 15 minutes the bank says no: nothing is held, and the call gets no more time",
            call.payAfter && call.currency === "aud" && call.pricePer15Cents === 7000 && stopped.payAfterStop === "bank_no" && stopped.endsAt.getTime() === call.endsAt.getTime() && more.length === 0 && asked?.status === "awaiting_payment" && asked.currency === "aud",
            { payAfter: call.payAfter, currency: call.currency, stop: stopped.payAfterStop, status: asked?.status, payments: more.length + 1 },
          );
          for (const who of [tom, owen]) await videoSaid(call, who, "participant_left", call.endsAt);
          await db.update(schema.calls).set({ closedAt: new Date(call.endsAt.getTime() + 1000) }).where(eq(schema.calls.id, call.id));
          await settleFinishedCalls(new Date(call.endsAt.getTime() + 5 * MIN), call.id);
          const [owed] = await stretchesOf(call.id);
          const OWED = Math.round((7000 * 720) / 900);
          check("after the call Owen owes for the 12 minutes they talked: A$56.00, in Australian dollars", OWED === 5600 && owed.status === "awaiting_payment" && owed.unpaidAt !== null && owed.bookedCents === OWED && owed.currency === "aud", { status: owed.status, owed: owed.bookedCents, currency: owed.currency, unpaid: owed.unpaidAt !== null });
          const toOwen = await emailOf(`owed:${owes.bookingId}:customer`);
          const toTom = await emailOf(`owed:${owes.bookingId}:host`);
          check("his email says \"You owe A$56.00 for it.\", and no amount with a plain dollar sign", toOwen?.to === `${owen}@example.test` && toOwen.text.includes("You owe A$56.00 for it.") && noDollarAlone(toOwen.text), toOwen?.text.slice(0, 260) ?? "no email");
          check("Tom's email names the same amount, \"(A$56.00).\", and no amount with a plain dollar sign", toTom?.to === `${tom}@example.test` && toTom.text.includes("(A$56.00).") && noDollarAlone(toTom.text), toTom?.text.slice(0, 260) ?? "no email");
        } finally {
          await takeAway([owes.call.id]);
          await calendarBack(tomsCalendar);
        }

        // d (before the move). Tom has earnings in Australian dollars alone: the paragraph about his money and the
        // sentence under his last collection are the ones for his own money, as before part 14.
        const screen = await earningsFor({ id: tom, timeZone: "Australia/Sydney" }, undefined, new Date());
        check(
          "d. with Australian dollars alone, the app's earnings screen keeps the paragraph for his own money, and under his last collection the sentence about his own Stripe account",
          (screen.box?.rules ?? []).includes(EARNINGS_TERMS.rulesOwnMoney) && !(screen.box?.rules ?? []).includes(EARNINGS_TERMS.rulesAbroad) && !(screen.box?.rules ?? []).includes(EARNINGS_TERMS.rulesOwnAccount) && screen.box?.after === EARNINGS_TERMS.afterOwnAccount.first,
          { rules: screen.box?.rules, after: screen.box?.after },
        );

        if (!canRead) console.log("        (the running website is not read: no --app= address was given, or BETTER_AUTH_SECRET is not set)");
        else {
          const hostPage = await welcomed([tom], () => pageFor(tom, "/host"));
          check(
            "and his Hosting page, as the website gives it to him, says the same two sentences and none of the ones for US dollars",
            hostPage.status === 200 && hostPage.said.includes(EARNINGS_TERMS.rulesOwnMoney) && hostPage.said.includes(EARNINGS_TERMS.afterOwnAccount.first) && !hostPage.said.includes(EARNINGS_TERMS.rulesAbroad) && !hostPage.said.includes(EARNINGS_TERMS.rulesOwnAccount) && !hostPage.said.includes(EARNINGS_TERMS.afterAbroad.first) && !hostPage.said.includes(EARNINGS_TERMS.afterAbroad.later),
            { status: hostPage.status, to: hostPage.to, ownMoney: hostPage.said.includes(EARNINGS_TERMS.rulesOwnMoney), after: hostPage.said.includes(EARNINGS_TERMS.afterOwnAccount.first) },
          );

          // e. The gate: a copy of the app from before a host's own money ("ios 1.1.0") would show Tom wrong amounts,
          // so it is asked to update; nobody else is. The switch stands on "everyone" (section 6).
          const old = "ios 1.1.0";
          const knows = "ios 1.2.0";
          const stood = await switches();
          const seen = (answer: { status: number; code: string | null; json: Record<string, unknown> | null }) => [answer.status, answer.code ?? answer.json?.updateNeeded ?? ""];
          await welcomed([tom, sam, ben], async () => {
            const home = await asApp(tom, "/api/app/home", old);
            const earnings = await asApp(tom, "/api/app/hosting/earnings", old);
            check("e. Tom on \"ios 1.1.0\", with a price in Australian dollars and the switch on \"everyone\": his home screen and his earnings are refused with 426 \"update_needed\"", stood.ownCurrency === "everyone" && home.status === 426 && home.code === "update_needed" && earnings.status === 426 && earnings.code === "update_needed", { home: seen(home), earnings: seen(earnings) });
            const opening = await asApp(tom, "/api/app/start", old);
            check("the opening address still answers him with 200, and tells that copy to update", opening.status === 200 && opening.json?.updateNeeded === true, seen(opening));
            const afterCall = sams ? await asApp(tom, `/api/app/calls/${sams.callId}/ended`, old) : null;
            check("the screen after a call, a safety address, is not refused for this reason: it answers 200", afterCall?.status === 200 && afterCall.code === null, afterCall ? seen(afterCall) : "no call");
            const samsHome = await asApp(sam, "/api/app/home", old);
            const samsOpening = await asApp(sam, "/api/app/start", old);
            check("Sam, a customer, on the same old copy: 200, and nothing to update", samsHome.status === 200 && samsOpening.status === 200 && samsOpening.json?.updateNeeded === false, { home: seen(samsHome), opening: seen(samsOpening) });
            const bensHome = await asApp(ben, "/api/app/home", old);
            const bensEarnings = await asApp(ben, "/api/app/hosting/earnings", old);
            const bensOpening = await asApp(ben, "/api/app/start", old);
            check("Ben, a host with US dollars alone, on the same old copy: 200 at his home screen and his earnings, and nothing to update", bensHome.status === 200 && bensEarnings.status === 200 && bensOpening.status === 200 && bensOpening.json?.updateNeeded === false, { home: seen(bensHome), earnings: seen(bensEarnings), opening: seen(bensOpening) });
            const newHome = await asApp(tom, "/api/app/home", knows);
            const newEarnings = await asApp(tom, "/api/app/hosting/earnings", knows);
            const newOpening = await asApp(tom, "/api/app/start", knows);
            check("Tom on \"ios 1.2.0\", a copy that knows moneys: 200 at all three, and nothing to update", newHome.status === 200 && newEarnings.status === 200 && newOpening.status === 200 && newOpening.json?.updateNeeded === false, { home: seen(newHome), earnings: seen(newEarnings), opening: seen(newOpening) });
            // The founder's switch closed again takes no price away: Tom's is still in Australian dollars, so his old copy
            // is still asked to update (the switch is not asked; decided with the founder's session on 27 December 2026).
            try {
              await setSwitches({ ownCurrency: "off" });
              const closedHome = await asApp(tom, "/api/app/home", old);
              const closedOpening = await asApp(tom, "/api/app/start", old);
              const closedBen = await asApp(ben, "/api/app/home", old);
              check(
                "with the switch on \"off\" Tom's old copy is asked to update all the same (426 \"update_needed\", and the opening says so), and Ben's is not",
                (await switches()).ownCurrency === "off" && closedHome.status === 426 && closedHome.code === "update_needed" && closedOpening.status === 200 && closedOpening.json?.updateNeeded === true && closedBen.status === 200,
                { home: seen(closedHome), opening: seen(closedOpening), ben: seen(closedBen) },
              );
            } finally {
              await setSwitches({ ownCurrency: stood.ownCurrency, ownCurrencyHosts: stood.ownCurrencyHosts });
            }
            const back = await switches();
            check("and the switch is put back exactly as it stood", back.ownCurrency === stood.ownCurrency && back.ownCurrencyHosts.join(",") === stood.ownCurrencyHosts.join(","), [back.ownCurrency, back.ownCurrencyHosts.length]);
          });

          // f. The two forms on the settings page, pressed as a browser without scripts would send them (as
          // scripts/admin-menu-check.ts presses a form). Pretended: a founder of this run's own, "boss", written as
          // scripts/app-disputes-check.ts writes one (a line in `admins`, which is a "master", secured before the
          // sign-in, and the second step of the login switched on).
          const boss = await person("boss", "America/Chicago");
          await db.insert(schema.admins).values({ userId: boss, securedAt: new Date(0) });
          await db.update(schema.user).set({ twoFactorEnabled: true }).where(eq(schema.user.id, boss));
          const switchRow = async () => (await db.select().from(schema.siteSwitches))[0];
          const staffLines = () => db.select({ action: schema.adminActions.action, detail: schema.adminActions.detail }).from(schema.adminActions).where(eq(schema.adminActions.adminId, boss));
          const formsOf = (html: string, mark: string) => (html.match(/<form[\s\S]*?<\/form>/g) ?? []).filter((one) => one.includes(`data-setting="${mark}"`));
          /** Presses the one form of the settings page with this mark, with its hidden fields and these fields besides. What the redirect carries back is the sentence the page then shows. */
          const press = async (mark: string, fields: Record<string, string>) => {
            const forms = formsOf((await pageFor(boss, "/admin/settings")).text, mark);
            if (forms.length !== 1) return { status: 0, notice: `${forms.length} forms with ${mark}, not one` };
            const data = new FormData();
            for (const [, name, , value] of forms[0].matchAll(/<input type="hidden" name="([^"]+)"( value="([^"]*)")?\/>/g)) data.append(name, (value ?? "").replace(/&amp;/g, "&"));
            for (const [name, value] of Object.entries(fields)) data.append(name, value);
            const reply = await fetch(`${siteAt}/admin/settings`, { method: "POST", headers: { origin: siteAt!, "sec-fetch-site": "same-origin", cookie: await signInOf(boss) }, body: data, redirect: "manual" });
            await reply.text();
            return { status: reply.status, notice: new URL(reply.headers.get("location") ?? "", siteAt).searchParams.get("notice") ?? "" };
          };
          const before15 = await switches();
          try {
            await welcomed([boss], async () => {
              const settings = await pageFor(boss, "/admin/settings");
              const ownForm = formsOf(settings.text, "own-currency");
              const tipForm = formsOf(settings.text, "tip-card-fee");
              check(
                "f. the settings page shows a master the form for a host's own currency (off or everyone: no host is named for it, and no list of handles) and the one for the tip fee by the card, each once",
                settings.status === 200 && ownForm.length === 1 && tipForm.length === 1 && ownForm[0].includes('name="ownCurrency"') && !ownForm[0].includes('name="hosts"') && !ownForm[0].includes('value="named"') && ["off", "everyone"].every((value) => ownForm[0].includes(`value="${value}"`)) && tipForm[0].includes('name="tipCardFee"'),
                { status: settings.status, to: settings.to, own: ownForm.length, tip: tipForm.length },
              );
              const closed = await press("own-currency", { ownCurrency: "off" });
              const afterClosed = await switchRow();
              check(
                "saved as off: the switch is written as \"off\", the page says so, and it is on the staff record",
                closed.status === 303 && closed.notice === "A host's own currency is off." && afterClosed.ownCurrency === "off" && (await staffLines()).some((line) => line.action === "own currency switch set" && line.detail === "off"),
                { status: closed.status, notice: closed.notice, row: afterClosed.ownCurrency },
              );
              const opened = await press("own-currency", { ownCurrency: "everyone" });
              const afterOpened = await switchRow();
              check(
                "saved as on for everyone: the switch is written as \"everyone\", the page says so, and it is on the staff record",
                opened.status === 303 && opened.notice === "A host's own currency is on for everyone." && afterOpened.ownCurrency === "everyone" && (await staffLines()).some((line) => line.action === "own currency switch set" && line.detail === "on for everyone"),
                { status: opened.status, notice: opened.notice, row: afterOpened.ownCurrency },
              );
              const handle = (await profileOf(tom)).handle;
              const named = await press("own-currency", { ownCurrency: "named", hosts: `@${handle}` });
              const afterNamed = await switchRow();
              check(
                "a form from before 28 December 2026 that names a host is saved as off: nobody is named for it any more",
                named.status === 303 && named.notice === "A host's own currency is off." && afterNamed.ownCurrency === "off",
                { status: named.status, notice: named.notice, row: [afterNamed.ownCurrency, afterNamed.ownCurrencyHosts] },
              );
              const tipOn = await press("tip-card-fee", { tipCardFee: "on" });
              const afterTip = await switchRow();
              check(
                "the tip fee by the card switched on: the switch is written as on, the page says so, and it is on the staff record",
                before15.tipCardFee === false && tipOn.status === 303 && /tip fee by the card is on\.$/.test(tipOn.notice) && afterTip.tipCardFee === true && (await staffLines()).some((line) => line.action === "tip card fee switch set" && line.detail === "on"),
                { status: tipOn.status, notice: tipOn.notice, row: afterTip.tipCardFee },
              );
            });
          } finally {
            await setSwitches({ ownCurrency: before15.ownCurrency, ownCurrencyHosts: before15.ownCurrencyHosts, tipCardFee: before15.tipCardFee });
            await db.delete(schema.adminActions).where(eq(schema.adminActions.adminId, boss));
            await db.delete(schema.admins).where(eq(schema.admins.userId, boss));
          }
          const put = await switches();
          check("and all three are put back as they stood: the switch, its list, the tip fee", put.ownCurrency === before15.ownCurrency && put.ownCurrencyHosts.join(",") === before15.ownCurrencyHosts.join(",") && put.tipCardFee === before15.tipCardFee, [put.ownCurrency, put.ownCurrencyHosts.length, put.tipCardFee]);

          // g. The two agreements, as the running website shows them to anyone: the new sections, and the version
          // before each still under its own address, the way an older version is reached ("?version=").
          // (The Host Agreement's newest is of 29 December: section 21.8b no longer speaks of a choice of currency.)
          // `fresh`: words only the newest version has (the version before the Host Agreement's has the section too, with the choice in it).
          for (const [name, section, heading, newest, fresh] of [
            ["payment-terms", "1.3a", "A price in the host's own currency", "2026-12-28", "A price in the host's own currency"],
            ["host-agreement", "21.8b", "Where your prices are in your own currency", "2026-12-29", "You do not choose the currency of your prices"],
          ] as const) {
            const versions = versionsOf(name);
            const current = currentVersion(name, new Date());
            const earlier = versions[versions.indexOf(current) - 1];
            const page = await pageFor(null, documents[name].path);
            check(
              `g. /${name} shows its version of ${newest} with section ${section}, "${heading}"`,
              current.version === newest && page.status === 200 && page.text.includes(`data-legal-version="${newest}"`) && page.said.includes(section) && page.said.includes(heading) && page.said.includes(fresh),
              { version: current.version, status: page.status, section: page.said.includes(section), heading: page.said.includes(heading), fresh: page.said.includes(fresh) },
            );
            const older = earlier ? await pageFor(null, versionHref(name, earlier.version)) : null;
            check(
              `the version before it (${earlier?.version}) is still there under the address the page links to: marked as an earlier version, and without the new words`,
              Boolean(earlier && older && page.text.includes(`href="${versionHref(name, earlier.version).replace(/&/g, "&amp;")}"`) && older.status === 200 && older.text.includes(`data-legal-version="${earlier.version}"`) && older.said.includes("This is an earlier version.") && !older.said.includes(fresh)),
              { status: older?.status, linked: earlier ? page.text.includes(`href="${versionHref(name, earlier.version)}"`) : false, earlier: older?.said.includes("This is an earlier version.") },
            );
          }
        }
      }

      console.log("\n16. The journeys of a call in Australian dollars (before the opening; Stripe's test mode)");
      // Each of these is played in US dollars by a script of its own (scripts/extend-check.ts, pay-after-check.ts,
      // booking-check.ts, membership-check.ts). Here each is played once with Tom, in Australian dollars, with real
      // steps at Stripe's test mode: the money and the amounts are read on our rows AND at Stripe. It stands here,
      // before Tom's move, because it needs his Australian price; what it made is taken away at its end, so that the
      // sections after it find Tom's calls, earnings and members as they always did.
      {
        const X = await import("../src/lib/extend/extend");
        const { cancelCall } = await import("../src/lib/payments/cancel");
        const J = await import("../src/lib/membership/join");
        const C = await import("../src/lib/membership/charge");
        const MB = await import("../src/lib/membership/book");
        const { MEMBERSHIP_WORDING_VERSION } = await import("../src/lib/membership/wording");
        const { CARD_CONSENT_VERSION } = await import("../src/lib/booking/rules");
        const tomsCalendar = await calendarOf(tom);
        const madeCalls: string[] = [];
        let madeMembership: string | null = null;
        const sellerOf = (intent: { on_behalf_of: string | { id: string } | null }) => (typeof intent.on_behalf_of === "string" ? intent.on_behalf_of : (intent.on_behalf_of?.id ?? null));
        const audTerms = (row: { feePercentBps: number; feeFixedCents: number; feeForeignCardBps: number | null; sellerCountry: string | null; sellerAccountId: string | null }) =>
          row.feePercentBps === 365 && row.feeFixedCents === 30 && row.feeForeignCardBps === 185 && row.sellerCountry === "AU" && row.sellerAccountId === account.id;
        /** What Stripe holds for a payment that is not taken yet: its money, its amount, and in whose name. */
        const heldAtStripe = async (paymentId: string, cents: number) => {
          const row = await paymentNow(paymentId);
          const intent = row.stripePaymentIntentId ? await stripe().paymentIntents.retrieve(row.stripePaymentIntentId) : null;
          return { ok: row.status === "held" && row.currency === "aud" && row.bookedCents === cents && audTerms(row) && intent?.currency === "aud" && intent.amount === cents && intent.status === "requires_capture" && sellerOf(intent) === account.id, seen: { status: row.status, currency: row.currency, booked: row.bookedCents, stripe: intent ? [intent.status, intent.currency, intent.amount, sellerOf(intent)] : "no payment at Stripe" } };
        };
        /**
         * A payment that was taken, on our rows and at Stripe: the amount, the fee by the Australian list for a card
         * from the United States (3.65% and 1.85% more, and 30 cents), Tom's share, every line of the books, the
         * charge, Connect's fee and Stripe's own part of it, and the transfer to Tom's account: all in Australian
         * dollars, nothing in US dollars, and no exchange.
         */
        const takenInAud = async (who: string, paymentId: string, cents: number, wanted: { fee: number; stripes: number }) => {
          const row = await paymentNow(paymentId);
          const lines = await db.select({ kind: schema.ledgerEntries.kind, amountCents: schema.ledgerEntries.amountCents, currency: schema.ledgerEntries.currency }).from(schema.ledgerEntries).where(eq(schema.ledgerEntries.paymentId, paymentId));
          const amountOf = (kind: string) => lines.find((line) => line.kind === kind)?.amountCents;
          const amount = `A$${(cents / 100).toFixed(2)}`;
          check(
            `${who}: on our rows ${amount} is taken in Australian dollars; the fee is A$${(wanted.fee / 100).toFixed(2)} and Tom's share A$${((cents - wanted.fee) / 100).toFixed(2)}, and the books have exactly the charge, the fee and his share, each in Australian dollars`,
            row.status === "charged" && row.currency === "aud" && row.chargedCents === cents && row.originalFeeCents === wanted.fee && row.originalHostShareCents === cents - wanted.fee && audTerms(row) && lines.length === 3 && lines.every((line) => line.currency === "aud") && amountOf("customer_charge") === cents && amountOf("platform_fee") === wanted.fee && amountOf("host_share") === cents - wanted.fee,
            { status: row.status, currency: row.currency, charged: row.chargedCents, fee: row.originalFeeCents, share: row.originalHostShareCents, lines },
          );
          const charge = row.stripeChargeId ? await stripe().charges.retrieve(row.stripeChargeId, { expand: ["application_fee", "balance_transaction", "transfer"] }) : null;
          const fee = charge?.application_fee && typeof charge.application_fee === "object" ? charge.application_fee : null;
          const atConnect = charge?.balance_transaction && typeof charge.balance_transaction === "object" ? charge.balance_transaction : null;
          const transfer = charge?.transfer && typeof charge.transfer === "object" ? charge.transfer : null;
          const goesTo = typeof transfer?.destination === "string" ? transfer.destination : transfer?.destination?.id;
          check(
            `${who}: at Stripe ${amount} is taken in Australian dollars, Connect is given exactly that fee in Australian dollars, Stripe's own part is A$${(wanted.stripes / 100).toFixed(2)} with no exchange, and the money went to Tom's own account`,
            charge?.currency === "aud" && charge.amount_captured === cents && fee?.amount === wanted.fee && fee.currency === "aud" && atConnect?.currency === "aud" && atConnect.exchange_rate === null && atConnect.fee === wanted.stripes && goesTo === account.id && transfer?.currency === "aud" && transfer.amount === cents,
            { currency: charge?.currency, captured: charge?.amount_captured, fee: [fee?.amount, fee?.currency], stripes: [atConnect?.fee, atConnect?.currency, atConnect?.exchange_rate], goesTo, transfer: [transfer?.amount, transfer?.currency] },
          );
        };
        /** A booked call of 30 minutes with Tom from asking to the hold: asked in Australian dollars, the card typed, Tom accepts, and A$140.00 is held on the saved card. Null (and a failed check) when it was not made. */
        const heldCall = async (who: string, customerId: string, at: Date, card: string) => {
          const request = await ask(customerId, tom, at, { pricePer15Cents: 7000, currency: "aud" });
          if (typeof request === "string") {
            check(`${who}: the request was made`, false, request);
            return null;
          }
          await stripe().setupIntents.confirm(request.stripeSetupIntentId!, { payment_method: card, return_url: "https://example.com/return" });
          const waiting = await B.finishCardStep({ bookingId: request.id, customerId, now });
          const { callId } = await B.accept({ bookingId: request.id, hostId: tom, now });
          madeCalls.push(callId);
          const call = await callNowOf(callId);
          const [payment] = await db.select().from(schema.payments).where(eq(schema.payments.callId, callId));
          const held = await placeHoldWithSavedCard({ payment, call, customer: { id: customerId, name: "Mia of the check", email: `${customerId}@example.test` }, paymentMethodId: waiting.stripePaymentMethodId!, now: new Date() });
          const atStripeNow = await heldAtStripe(payment.id, 14_000);
          check(`${who}: the call is in Australian dollars, and Stripe holds A$140.00 for it in Australian dollars with Tom's account as the seller`, held === "held" && call.currency === "aud" && call.pricePer15Cents === 7000 && atStripeNow.ok, { held, call: call.currency, ...atStripeNow.seen });
          return { call, paymentId: payment.id, bookingId: request.id };
        };
        /** Both were in the room for these seconds from the call's start, and the room is written down as closed after its end. */
        const attended = async (callId: string, seconds: { host: number; customer: number }) => {
          const call = await callNowOf(callId);
          await videoSaid(call, call.hostId, "participant_joined", call.startsAt);
          await videoSaid(call, call.customerId, "participant_joined", call.startsAt);
          await videoSaid(call, call.hostId, "participant_left", new Date(call.startsAt.getTime() + seconds.host * 1000));
          await videoSaid(call, call.customerId, "participant_left", new Date(call.startsAt.getTime() + seconds.customer * 1000));
          await db.update(schema.calls).set({ closedAt: new Date(call.endsAt.getTime() + MIN) }).where(eq(schema.calls.id, callId));
          return call;
        };
        try {
          // a. Minutes added during a call (src/lib/extend). Ida books 30 minutes; 80 seconds before the end she asks
          // for 15 more, which at A$70.00 per 15 minutes are A$70.00; Tom says yes; both stay for the 45 minutes. With
          // a card from the United States the fee is 5.5% and 30 cents: A$8.00 of the A$140.00, A$4.15 of the A$70.00.
          // Stripe's own part of each is 3.5% and 30 cents (A$5.20 and A$2.75), so Connect keeps its 2%.
          const ida = await person("ida", "America/Chicago");
          const first = await heldCall("a. Ida", ida, slot(tom, 10), "pm_card_visa");
          if (first) {
            const endsAt = first.call.endsAt;
            const asked = await X.askForMoreTime({ callId: first.call.id, customerId: ida, minutes: 15, now: new Date(endsAt.getTime() - 80_000) });
            const [extra] = await db.select().from(schema.payments).where(eq(schema.payments.extensionId, asked.extensionId));
            const extraHeld = extra ? await heldAtStripe(extra.id, 7000) : null;
            check(
              "a. she asks for 15 more minutes: a payment of its own, for exactly those minutes, of A$70.00 in Australian dollars on the call's own fee list, and Stripe holds A$70.00 for it in Australian dollars before Tom is asked",
              asked.state === "waiting" && extraHeld?.ok === true && extra.callId === first.call.id && extra.pricePer15Cents === 7000 && extra.coversFrom.getTime() === endsAt.getTime() && extra.coversUntil.getTime() === endsAt.getTime() + 15 * MIN,
              { state: asked.state, ...(extraHeld?.seen ?? { payment: "none" }) },
            );
            const answered = await X.answerExtension({ extensionId: asked.extensionId, hostId: tom, accept: true, now: new Date(endsAt.getTime() - 40_000) });
            const longer = await callNowOf(first.call.id);
            const [request] = await db.select().from(schema.bookings).where(eq(schema.bookings.id, first.bookingId));
            check(
              "Tom says yes: the call ends 15 minutes later, and the request stands at 45 minutes and A$210.00, in Australian dollars",
              answered === "accepted" && longer.endsAt.getTime() === endsAt.getTime() + 15 * MIN && longer.currency === "aud" && request.lengthMinutes === 45 && request.totalCents === 21_000 && request.currency === "aud",
              { answered, minutes: request.lengthMinutes, total: request.totalCents, currency: request.currency },
            );
            await attended(first.call.id, { host: 2700, customer: 2700 });
            await settleFinishedCalls(new Date(longer.startsAt.getTime() + (24 * 60 + 10) * MIN), first.call.id);
            await takenInAud("the call's own 30 minutes", first.paymentId, 14_000, { fee: 800, stripes: 520 });
            if (extra) await takenInAud("the 15 minutes added", extra.id, 7000, { fee: 415, stripes: 275 });
          }

          // b. A call now, paid for afterwards (src/lib/payments/pay-after.ts; scripts/pay-after-check.ts plays this
          // journey in US dollars). Nothing is held when Tom accepts. Near the end of the first 15 minutes the bank is
          // asked for them (A$70.00) and says yes, so the call gets its next hour, with a payment of its own. Both
          // hang up 30 minutes in: of that hour they used 15 minutes, and after the call the bank is asked for exactly
          // those (A$70.00). A day later both are taken.
          // (Its made-up time is two hours after the start of the time kept for Cal's call below, where Tom has nothing:
          // near enough that the two holds, which Stripe dates by the real clock, still stand when the money is taken.)
          const bea = await person("bea", "America/Chicago");
          const later = await callNow(bea, new Date(slot(tom, 11).getTime() + 2 * 60 * MIN), "pm_card_visa");
          madeCalls.push(later.call.id);
          {
            const { call } = later;
            const [waits, ...others] = await stretchesOf(call.id);
            check(
              "b. Bea's call now with Tom has no length and is in Australian dollars; when Tom accepts nothing is held, and its first payment waits in Australian dollars on the Australian fee list",
              later.sent.payAfter && later.sent.currency === "aud" && call.payAfter && call.currency === "aud" && call.pricePer15Cents === 7000 && others.length === 0 && waits?.status === "awaiting_payment" && waits.currency === "aud" && waits.bookedCents === 7000 && waits.stripePaymentIntentId === null && audTerms(waits),
              { request: [later.sent.payAfter, later.sent.currency], call: [call.payAfter, call.currency], payment: waits ? [waits.status, waits.currency, waits.bookedCents, waits.stripePaymentIntentId] : "none" },
            );
            const firstEnd = call.endsAt;
            for (const who of [tom, bea]) await videoSaid(call, who, "participant_joined", call.startsAt);
            await lookAt(call, askMoment(firstEnd));
            const longer = await callNowOf(call.id);
            const [firstPart, hour, ...more] = await stretchesOf(call.id);
            const firstHeld = await heldAtStripe(firstPart.id, 7000);
            check(
              "near the end of the first 15 minutes the bank is asked for A$70.00 in Australian dollars, with Tom's account as the seller, and says yes; the call gets its next hour, whose own payment waits in Australian dollars on the same fee list",
              firstHeld.ok && longer.endsAt.getTime() === firstEnd.getTime() + 60 * MIN && longer.payAfterStop === null && more.length === 0 && hour?.status === "awaiting_payment" && hour.currency === "aud" && hour.payAfter && hour.bookedCents === 28_000 && hour.stripePaymentIntentId === null && audTerms(hour),
              { ...firstHeld.seen, hour: hour ? [hour.status, hour.currency, hour.bookedCents] : "none", stop: longer.payAfterStop },
            );
            for (const who of [tom, bea]) await videoSaid(call, who, "participant_left", new Date(call.startsAt.getTime() + 30 * MIN));
            await lookAt(longer, askMoment(longer.endsAt));
            await db.update(schema.calls).set({ closedAt: new Date(longer.endsAt.getTime() + 1000) }).where(eq(schema.calls.id, call.id));
            await settleFinishedCalls(new Date(longer.endsAt.getTime() + 5 * MIN), call.id);
            const exact = await heldAtStripe(hour.id, 7000);
            check("after the call the bank is asked for exactly the 15 minutes they used of that hour: A$70.00 in Australian dollars, held with Tom's account as the seller", exact.ok, exact.seen);
            await settleFinishedCalls(new Date(call.startsAt.getTime() + (24 * 60 + 10) * MIN), call.id);
            await takenInAud("the first 15 minutes of the call now", firstPart.id, 7000, { fee: 415, stripes: 275 });
            await takenInAud("the 15 minutes used of its next hour", hour.id, 7000, { fee: 415, stripes: 275 });
          }

          // c. A part charge: the hold is taken for less. Cal books 30 minutes and A$140.00 is held; Tom leaves after
          // 15 minutes, and a booked call charges the host's time: A$70.00 is taken of the hold, and the rest is let go.
          const cal = await person("cal", "America/Chicago");
          const part = await heldCall("c. Cal", cal, slot(tom, 11), "pm_card_visa");
          if (part) {
            await attended(part.call.id, { host: 900, customer: 1800 });
            await settleOrdinaryCharges(part.call.id, new Date(part.call.endsAt.getTime() + (24 * 60 + 5) * MIN));
            const after = await paymentNow(part.paymentId);
            const intent = await stripe().paymentIntents.retrieve(after.stripePaymentIntentId!);
            check(
              "c. Tom was there for 15 of the 30 minutes: of the A$140.00 that was held, A$70.00 is taken, and Stripe took exactly that of the hold and let the rest go",
              after.status === "charged" && after.bookedCents === 14_000 && after.chargedCents === 7000 && intent.currency === "aud" && intent.amount === 14_000 && intent.amount_received === 7000 && intent.status === "succeeded" && intent.amount_capturable === 0,
              { status: after.status, booked: after.bookedCents, charged: after.chargedCents, stripe: [intent.status, intent.currency, intent.amount, intent.amount_received, intent.amount_capturable] },
            );
            await takenInAud("the 15 minutes Tom was there", part.paymentId, 7000, { fee: 415, stripes: 275 });
          }

          // d. A hold let go. Dee books 30 minutes and A$140.00 is held; she cancels before the call starts, which
          // costs nothing: nothing is charged, and the hold is released at Stripe.
          const dee = await person("dee", "America/Chicago");
          const gone = await heldCall("d. Dee", dee, slot(tom, 9), "pm_card_au");
          if (gone) {
            const outcome = await cancelCall({ call: gone.call, payment: await paymentNow(gone.paymentId), by: "customer", now: new Date() });
            const after = await paymentNow(gone.paymentId);
            const intent = await stripe().paymentIntents.retrieve(after.stripePaymentIntentId!);
            const lines = await db.select({ kind: schema.ledgerEntries.kind }).from(schema.ledgerEntries).where(eq(schema.ledgerEntries.paymentId, gone.paymentId));
            check(
              "d. she cancels before the start, at no charge: the payment is closed with nothing charged, the books have no line for it, and the hold of A$140.00 in Australian dollars is released at Stripe",
              outcome === "free" && (await callNowOf(gone.call.id)).cancelledAt !== null && after.status === "closed_uncharged" && after.currency === "aud" && (after.chargedCents ?? 0) === 0 && lines.length === 0 && intent.status === "canceled" && intent.currency === "aud" && intent.amount === 14_000 && intent.amount_received === 0,
              { outcome, status: after.status, charged: after.chargedCents, lines: lines.length, stripe: [intent.status, intent.currency, intent.amount, intent.amount_received] },
            );
          }

          // e. The first booking of a membership whose first month is still only held (the "paying" step of
          // src/lib/membership/book.ts). Cal, who has had a call with Tom (the one of c, moved into the past for the
          // invitation, as Mia's was in section 9), joins: A$80.00 a month for one hour. He pays with a card from the
          // United States and the month is held, not taken. His first booking of 30 minutes takes the month's money
          // first, and books only then. The fee of the month: 5.5% of A$80.00 and 30 cents, A$4.70; Stripe's own part
          // is 3.5% and 30 cents, A$3.10, so Connect keeps its 2%, A$1.60.
          if (part) {
            const monthOf = async (id: string) => (await db.select().from(schema.membershipMonths).where(eq(schema.membershipMonths.id, id)))[0];
            await db.update(schema.calls).set({ startsAt: new Date(Date.now() - 2 * DAY), endsAt: new Date(Date.now() - 2 * DAY + 30 * MIN) }).where(eq(schema.calls.id, part.call.id));
            const invited = await J.invite({ hostId: tom, customerId: cal, now: new Date() });
            const joined = await J.join({ customerId: cal, inviteId: invited.inviteId, requestId: randomUUID(), agreed: true, wordingVersion: MEMBERSHIP_WORDING_VERSION, now: new Date() });
            madeMembership = joined.membershipId;
            await C.payNow({ monthId: joined.monthId, memberId: cal });
            await stripe().paymentIntents.confirm((await monthOf(joined.monthId)).stripePaymentIntentId!, { payment_method: "pm_card_visa", return_url: "https://example.com/return" });
            const heldMonth = await C.syncMonth(joined.monthId, new Date());
            const heldIntent = await stripe().paymentIntents.retrieve(heldMonth.stripePaymentIntentId!);
            check(
              "e. Cal's first month is A$80.00 in Australian dollars and only held: Stripe holds it in Australian dollars with Tom's account as the seller, and nothing is taken yet",
              heldMonth.status === "held" && heldMonth.currency === "aud" && heldMonth.totalCents === 8000 && audTerms(heldMonth) && heldIntent.currency === "aud" && heldIntent.amount === 8000 && heldIntent.status === "requires_capture" && sellerOf(heldIntent) === account.id,
              { status: heldMonth.status, currency: heldMonth.currency, total: heldMonth.totalCents, stripe: [heldIntent.status, heldIntent.currency, heldIntent.amount, sellerOf(heldIntent)] },
            );
            const view = await MB.memberBookingView(cal, tom, new Date());
            const openForHim = view ? await MB.memberOpenTimes(view, 30, new Date()) : [];
            check("with the month only held he is offered times to book with his member time", view !== null && view.month.id === joined.monthId && openForHim.length > 5, { view: view !== null, times: openForHim.length });
            if (view && openForHim.length > 5) {
              const booked = await MB.bookAsMember({ customer: { id: cal, name: "Mia of the check", email: `${cal}@example.test` }, hostId: tom, startsAt: openForHim[openForHim.length - 5].startsAt, lengthMinutes: 30, requestKey: randomUUID(), seen: { pricePer15Cents: view.month.pricePer15Cents, freeCancelMinutes: view.offer.freeCancelMinutes, wordsVersion: CARD_CONSENT_VERSION, monthId: view.month.id }, now: new Date() });
              if (booked.booking.callId) madeCalls.push(booked.booking.callId);
              const taken = await monthOf(joined.monthId);
              const intent = await stripe().paymentIntents.retrieve(taken.stripePaymentIntentId!);
              const charge = taken.stripeChargeId ? await stripe().charges.retrieve(taken.stripeChargeId, { expand: ["application_fee", "balance_transaction", "transfer"] }) : null;
              const fee = charge?.application_fee && typeof charge.application_fee === "object" ? charge.application_fee : null;
              const atConnect = charge?.balance_transaction && typeof charge.balance_transaction === "object" ? charge.balance_transaction : null;
              const transfer = charge?.transfer && typeof charge.transfer === "object" ? charge.transfer : null;
              const goesTo = typeof transfer?.destination === "string" ? transfer.destination : transfer?.destination?.id;
              check(
                "his first booking takes the month's money first: the month runs, and Stripe took A$80.00 in Australian dollars into Tom's own account; Connect's fee is A$4.70 in Australian dollars, Stripe's own part A$3.10 with no exchange",
                taken.status === "running" && taken.currency === "aud" && intent.status === "succeeded" && intent.currency === "aud" && intent.amount_received === 8000 && charge?.currency === "aud" && charge.amount_captured === 8000 && fee?.amount === 470 && fee.currency === "aud" && atConnect?.currency === "aud" && atConnect.exchange_rate === null && atConnect.fee === 310 && goesTo === account.id && transfer?.currency === "aud" && transfer.amount === 8000,
                { status: taken.status, stripe: [intent.status, intent.currency, intent.amount_received], fee: [fee?.amount, fee?.currency], stripes: [atConnect?.fee, atConnect?.currency, atConnect?.exchange_rate], goesTo },
              );
              const [ownOfMonth] = await db.select().from(schema.payments).where(and(eq(schema.payments.monthId, joined.monthId), eq(schema.payments.kind, "member_month")));
              const monthLines = await db.select({ kind: schema.ledgerEntries.kind, amountCents: schema.ledgerEntries.amountCents, currency: schema.ledgerEntries.currency }).from(schema.ledgerEntries).where(eq(schema.ledgerEntries.monthId, joined.monthId));
              const ownLines = ownOfMonth ? await db.select({ kind: schema.ledgerEntries.kind, amountCents: schema.ledgerEntries.amountCents, currency: schema.ledgerEntries.currency }).from(schema.ledgerEntries).where(eq(schema.ledgerEntries.paymentId, ownOfMonth.id)) : [];
              const lineOf = (rows: typeof monthLines, kind: string) => rows.find((row) => row.kind === kind)?.amountCents;
              check(
                "the month's own payment (fee A$4.70, Tom's share A$75.30) and every line of the books for it are in Australian dollars",
                ownOfMonth?.currency === "aud" && ownOfMonth.originalFeeCents === 470 && ownOfMonth.originalHostShareCents === 7530 && [...monthLines, ...ownLines].every((line) => line.currency === "aud") && lineOf(monthLines, "customer_charge") === 8000 && lineOf(ownLines, "platform_fee") === 470 && lineOf(ownLines, "host_share") === 7530,
                { own: ownOfMonth ? [ownOfMonth.currency, ownOfMonth.originalFeeCents, ownOfMonth.originalHostShareCents] : "none", monthLines, ownLines },
              );
              const memberCall = booked.booking.callId ? await callNowOf(booked.booking.callId) : null;
              const [memberPayment] = memberCall ? await db.select().from(schema.payments).where(eq(schema.payments.callId, memberCall.id)) : [];
              check(
                "and only then the call is booked, in that same press: the booking, the call and its payment from the month's money are in Australian dollars, A$40.00 of the month's A$80.00, and A$40.00 is left",
                booked.outcome === "booked" && booked.booking.stage === "accepted" && booked.booking.currency === "aud" && memberCall?.currency === "aud" && memberPayment?.currency === "aud" && memberPayment.kind === "member_call" && memberPayment.bookedCents === 4000 && taken.freeCents === 4000,
                { outcome: booked.outcome, message: booked.message, stage: booked.booking.stage, booking: booked.booking.currency, call: memberCall?.currency, payment: memberPayment ? [memberPayment.kind, memberPayment.currency, memberPayment.bookedCents] : "none", free: taken.freeCents },
              );
            }
          }
        } finally {
          await takeAway(madeCalls, madeMembership);
          await calendarBack(tomsCalendar);
        }
        const left = madeCalls.length > 0 ? await db.select({ id: schema.calls.id }).from(schema.calls).where(inArray(schema.calls.id, madeCalls)) : [];
        check("what these journeys made is taken away again: Tom's calls, earnings and members are as they were for the sections that follow", left.length === 0 && (madeMembership === null || (await db.select({ id: schema.memberships.id }).from(schema.memberships).where(eq(schema.memberships.id, madeMembership))).length === 0), { calls: left.length });
      }

      console.log("\n13. Tom moves from Sydney to Budapest (part 11; Stripe's test mode)");
      if (sams && mias) {
        const { changeCountryFor, finishMove } = await import("../src/lib/profiles/move");
        const { accountReadyFor } = await import("../src/lib/payments/hosts");
        const { COUNTRY_REFUSALS } = await import("../src/lib/profiles/country-refusals");
        const { movePriceField } = await import("../src/lib/profiles/price-currency");
        const { paymentTermsOfCall, NoPlaceForMoneyError } = await import("../src/lib/payments/hold");
        const { CALL_REFUSALS } = await import("../src/lib/payments/refusal-words");
        const { HOST_REQUEST_REFUSALS } = await import("../src/lib/booking/host-request-refusals");
        const { feeWordsViewFor } = await import("../src/lib/payments/pay-way");
        const { asPriceCurrency } = await import("../src/lib/payments/pricing");
        // The phone apps' Hosting screen sits behind `src/lib/language`, which loads the website's own helpers for
        // moving between pages (`next/navigation`). Those only load inside the website. Nothing checked here uses
        // them (the screen is asked for in English), so ones that refuse stand in for them, as in scripts/pay-after-check.ts.
        const navigation = require.resolve("next/navigation");
        const notHere = () => {
          throw new Error("next/navigation is not there in a check script");
        };
        require.cache[navigation] = { id: navigation, filename: navigation, loaded: true, exports: { redirect: notHere, notFound: notHere, unstable_rethrow: notHere } } as unknown as NodeJS.Module;
        const { hostingFor } = await import("../src/lib/app-door/hosting");
        const { earningsFor } = await import("../src/lib/app-door/earnings");
        const { membershipPageFor } = await import("../src/lib/app-door/membership");
        const O = await import("../src/lib/membership/offers");
        const J = await import("../src/lib/membership/join");
        const C = await import("../src/lib/membership/charge");
        const { closeMonth } = await import("../src/lib/membership/close");
        const { undoStop, offerLessTime, offerMoreTime } = await import("../src/lib/membership/ending");
        const { memberPriceFloor } = await import("../src/lib/membership/room");
        const { MembershipError } = await import("../src/lib/membership/rules");
        const { MEMBERSHIP_REFUSALS } = await import("../src/lib/membership/refusal-words");
        const { gatherMembership } = await import("../src/lib/membership/member-page");
        const { memberSaidIn } = await import("../src/lib/membership/member-said");
        const { membershipEmailsIn } = await import("../src/lib/membership/email-said");
        const { MEMBERSHIP_WORDING_VERSION } = await import("../src/lib/membership/wording");
        const { appUrl } = await import("../src/lib/messages/messages");
        /** The sentence a step is refused with, as its reader gets it; null when it went through. */
        const no = (step: Promise<unknown>): Promise<string | null> =>
          step.then(
            () => null,
            (error: unknown) => {
              if (error instanceof BookingError || error instanceof MembershipError || error instanceof ProfileError) return error.message;
              throw error;
            },
          );
        const movesOf = (id: string) => db.select().from(schema.hostMoves).where(eq(schema.hostMoves.userId, id));
        const changesOf = (id: string) => db.select().from(schema.hostCountryChanges).where(eq(schema.hostCountryChanges.userId, id));
        const settingsOf = async (id: string) => (await db.select().from(schema.hostSettings).where(eq(schema.hostSettings.userId, id)))[0];
        const requestOf = async (id: string) => (await db.select().from(schema.bookings).where(eq(schema.bookings.id, id)))[0];
        const monthOf = async (id: string) => (await db.select().from(schema.membershipMonths).where(eq(schema.membershipMonths.id, id)))[0];
        const membershipOfferOf = async (id: string) => (await db.select().from(schema.membershipOffers).where(eq(schema.membershipOffers.hostId, id)))[0];
        const priceLinesOf = async (id: string) => (await db.select().from(schema.hostPriceChanges).where(eq(schema.hostPriceChanges.hostId, id))).length;
        /** One email, by the key it was written under. */
        const mailOf = async (key: string) => (await db.select({ to: schema.emailOutbox.to, subject: schema.emailOutbox.subject, text: schema.emailOutbox.body }).from(schema.emailOutbox).where(eq(schema.emailOutbox.dedupeKey, key)))[0];
        const inApp = (id: string, name: string) => ({ id, name, paused: false, timeZone: "Australia/Sydney" });
        const flat = (parts: unknown) => (Array.isArray(parts) ? parts.map((part) => (typeof part === "string" ? part : part && typeof part === "object" && "bold" in part ? String((part as { bold: string }).bold) : "")).join("") : "");
        /** One request from asking to waiting for its host: asked in Australian dollars, the card typed. Null (and a failed check) when it was not made. */
        const waitingRequest = async (who: string, customerId: string, hostId: string, at: Date, pricePer15Cents: number, card: string) => {
          const asked = await ask(customerId, hostId, at, { pricePer15Cents, currency: "aud" });
          if (typeof asked === "string") {
            check(`${who}: the request was made`, false, asked);
            return null;
          }
          await stripe().setupIntents.confirm(asked.stripeSetupIntentId!, { payment_method: card, return_url: "https://example.com/return" });
          return B.finishCardStep({ bookingId: asked.id, customerId, now });
        };

        // Tom's second payout account, for Hungary, as scripts/host-way-call-check.ts makes one for its move:
        // opened without a dashboard and filled in with Stripe's own test values. Opened first, so that Stripe checks it
        // while the rest goes on. Pretended: Stripe's form for the move's own account; this prepared one stands in for it.
        const budapest = (await stripe().v2.core.accounts.create({ ...payoutAccountRequest(tomAtStripe, "HU", "https://accessible.stripe.com").params, dashboard: "none" } as never)) as unknown as { id: string };
        atStripe.push(budapest.id);
        await stripe().accounts.update(budapest.id, hostsTyping("HU", tomAtStripe.email) as never);

        // Sam becomes Tom's member the way Mia did in section 9 (her renewal was let go there, so no month of hers runs):
        // A$20.00 per 15 minutes and one hour a month, paid with Stripe's Australian test card.
        const invited = await J.invite({ hostId: tom, customerId: sam, now: new Date() });
        const joined = await J.join({ customerId: sam, inviteId: invited.inviteId, requestId: randomUUID(), agreed: true, wordingVersion: MEMBERSHIP_WORDING_VERSION, now: new Date() });
        await C.payNow({ monthId: joined.monthId, memberId: sam });
        await stripe().paymentIntents.confirm((await monthOf(joined.monthId)).stripePaymentIntentId!, { payment_method: "pm_card_au", return_url: "https://example.com/return" });
        await C.syncMonth(joined.monthId, new Date());
        const samsMonth = await C.takeMonth(joined.monthId, new Date());
        const memberNow = async () => (await db.select().from(schema.memberships).where(eq(schema.memberships.id, joined.membershipId)))[0];
        const agreementsNow = () => db.select().from(schema.membershipAgreements).where(eq(schema.membershipAgreements.membershipId, joined.membershipId));
        const offerInSydney = await membershipOfferOf(tom);
        check(
          "before the move: Sam is Tom's member at A$20.00 per 15 minutes, and his month of A$80.00 is paid into Tom's Australian account and running",
          samsMonth.status === "running" && samsMonth.currency === "aud" && samsMonth.totalCents === 8000 && samsMonth.sellerCountry === "AU" && samsMonth.sellerAccountId === account.id && (await memberNow()).ownPricePer15Cents === 2000 && offerInSydney.on && offerInSydney.currency === "aud" && offerInSydney.pricePer15Cents === 2000,
          { status: samsMonth.status, currency: samsMonth.currency, total: samsMonth.totalCents, offer: [offerInSydney.on, offerInSydney.currency, offerInSydney.pricePer15Cents] },
        );
        // A top price of his own from the founder, in the money he has: A$1,500.00 (as in section 4).
        await db.update(schema.hostProfiles).set({ topPricePer15Cents: 150_000 }).where(eq(schema.hostProfiles.userId, tom));

        // 1. A change to Hungary, the one country abroad where only US dollars can be paid (plans/189), needs his price in US dollars.
        const priceAsked = movePriceField([{ code: "AU" }, { code: "HU" }, { code: "US" }], "aud");
        const cardInSydney = (await hostingFor(inApp(tom, "tom"))).profile?.countryChange;
        check(
          "the two country forms ask a host with a price in Australian dollars for one price in US dollars, for Hungary and the United States, and so does the phone apps' card",
          priceAsked.countries.join() === "HU,US" && priceAsked.currency === "usd" && priceAsked.limits.usd.min === 4 && priceAsked.limits.usd.max === 4000 && cardInSydney?.price?.countries.includes("HU") === true && !cardInSydney.price.countries.includes("AU") && cardInSydney.price.label === "Price per hour, in US dollars" && cardInSydney.price.byCountry?.SE?.label === "Price per hour, in Swedish kronor" && cardInSydney.price.byCountry?.HU?.label === "Price per hour, in US dollars",
          { asked: priceAsked, card: cardInSydney?.price ?? "no price field" },
        );
        const noPrice = await said(() => changeCountryFor(tom, "HU"));
        check(`with no price the change is refused: "${COUNTRY_REFUSALS.priceNeeded}"`, noPrice === "Enter your price for your new country." && noPrice === COUNTRY_REFUSALS.priceNeeded, noPrice);
        const tooLow = await said(() => changeCountryFor(tom, "HU", 50));
        check("with US$0.50 it is refused in the profile form's own sentence", tooLow === "Your price must be at least $4.00 per hour.", tooLow);
        const tooHigh = await said(() => changeCountryFor(tom, "HU", 120_000));
        check("with US$1,200.00 too: his top price of A$1,500.00 was an amount in the old money and does not carry over", tooHigh === "Your price can be up to $4,000.00 per hour.", tooHigh);
        const inSydney = await profileOf(tom);
        check(
          "and nothing was written: no move, no change of country, his profile as it was",
          (await movesOf(tom)).length === 0 && (await changesOf(tom)).length === 0 && inSydney.country === "AU" && inSydney.pricePer15Cents === 7000 && inSydney.priceCurrency === "aud" && inSydney.topPricePer15Cents === 150_000,
          { moves: (await movesOf(tom)).length, changes: (await changesOf(tom)).length, country: inSydney.country, price: inSydney.pricePer15Cents, money: inSydney.priceCurrency },
        );

        // 2. With US$60.00 the move starts. The price waits on the move's row; nothing about him changes yet.
        const priceLinesBefore = await priceLinesOf(tom);
        const started = await changeCountryFor(tom, "HU", 6000);
        const [underWay] = await movesOf(tom);
        const notYet = await finishMove(tom);
        const during = await profileOf(tom);
        check(
          "with US$60.00 the move starts, and the price is kept on the move's row",
          started.is === "moving" && started.country === "Hungary" && underWay?.fromCountry === "AU" && underWay.toCountry === "HU" && underWay.pricePer15Cents === 6000 && underWay.endedAt === null,
          { started, row: underWay ? [underWay.fromCountry, underWay.toCountry, underWay.pricePer15Cents] : "no row" },
        );
        check(
          "until Stripe is done nothing about him changes: Australia, A$70.00 per 15 minutes, his top price, his Australian account, his membership on",
          notYet === "waiting" && during.country === "AU" && during.pricePer15Cents === 7000 && during.priceCurrency === "aud" && during.topPricePer15Cents === 150_000 && (await settingsOf(tom)).stripeAccountId === account.id && (await membershipOfferOf(tom)).on && (await changesOf(tom)).length === 0,
          { notYet, country: during.country, price: during.pricePer15Cents, money: during.priceCurrency, top: during.topPricePer15Cents },
        );

        // 3. While the move is under way, two people ask him for 30 minutes: both requests are in Australian dollars.
        const zoe = await person("zoe");
        const yan = await person("yan");
        const zoes = await waitingRequest("Zoe", zoe, tom, slot(tom, 6), 7000, "pm_card_au");
        const yans = await waitingRequest("Yan", yan, tom, slot(tom, 7), 7000, "pm_card_visa");
        check(
          "two requests sent before the switch wait for Tom, each A$140.00 for 30 minutes in Australian dollars",
          zoes?.stage === "waiting" && zoes.currency === "aud" && zoes.totalCents === 14_000 && yans?.stage === "waiting" && yans.currency === "aud" && yans.totalCents === 14_000,
          { zoe: [zoes?.stage, zoes?.currency, zoes?.totalCents, zoes?.endedReason], yan: [yans?.stage, yans?.currency, yans?.totalCents, yans?.endedReason] },
        );

        // 4. Stripe says the new account is ready, and the app switches him in one step.
        let budapestReady = false;
        for (let i = 0; i < 60 && !budapestReady; i++) {
          if (i > 0) await new Promise((resolve) => setTimeout(resolve, 4000));
          budapestReady = await accountReadyFor(budapest.id, "HU");
        }
        check("Stripe made Tom's second test account, for Hungary, ready", budapestReady);
        await db.update(schema.hostMoves).set({ accountId: budapest.id }).where(and(eq(schema.hostMoves.userId, tom), isNull(schema.hostMoves.endedAt)));
        const outcome = await finishMove(tom);
        const inBudapest = await profileOf(tom);
        const linked = await settingsOf(tom);
        const [finished] = await movesOf(tom);
        const [keptRow] = await changesOf(tom);
        check(
          "the switch, in one step: Hungary, US$60.00 per 15 minutes, in US dollars, and no top price of his own",
          outcome === "switched" && inBudapest.country === "HU" && inBudapest.pricePer15Cents === 6000 && inBudapest.priceCurrency === "usd" && inBudapest.topPricePer15Cents === null,
          { outcome, country: inBudapest.country, price: inBudapest.pricePer15Cents, money: inBudapest.priceCurrency, top: inBudapest.topPricePer15Cents },
        );
        check(
          "his earnings go to the new account from now on, the Australian one is kept open, and the new price is no line of his price graph",
          linked.stripeAccountId === budapest.id && linked.payoutsReady === true && finished?.outcome === "switched" && finished.endedAt !== null && keptRow?.fromCountry === "AU" && keptRow.toCountry === "HU" && keptRow.fromAccountId === account.id && keptRow.fromAccountKept === true && (await priceLinesOf(tom)) === priceLinesBefore,
          { linked: linked.stripeAccountId === budapest.id, ready: linked.payoutsReady, move: finished?.outcome, kept: keptRow ? [keptRow.fromCountry, keptRow.toCountry, keptRow.fromAccountId === account.id, keptRow.fromAccountKept] : "no row", priceLines: [priceLinesBefore, await priceLinesOf(tom)] },
        );
        const told = finished ? await db.select({ id: schema.messages.id }).from(schema.messages).where(and(eq(schema.messages.userId, tom), eq(schema.messages.key, `host-moved:${finished.id}`))) : [];
        check("he is told in writing, once", told.length === 1, told.length);
        const offerOff = await membershipOfferOf(tom);
        check(
          "his membership is switched off in that same step; its price of A$20.00, its money and its time stay as they were",
          offerOff.on === false && offerOff.currency === "aud" && offerOff.pricePer15Cents === 2000 && offerOff.includedMinutes === 60 && offerOff.version === offerInSydney.version,
          { on: offerOff.on, currency: offerOff.currency, price: offerOff.pricePer15Cents, minutes: offerOff.includedMinutes, version: [offerInSydney.version, offerOff.version] },
        );
        const stopped = await memberNow();
        const keptMonth = await monthOf(joined.monthId);
        check(
          "Sam keeps the month he paid for, at his A$20.00, and its renewal is stopped",
          stopped.status === "active" && stopped.currentMonthId === joined.monthId && keptMonth.status === "running" && keptMonth.endedHow === null && stopped.offerStoppedAt !== null && stopped.ownPricePer15Cents === 2000,
          { status: stopped.status, month: keptMonth.status, stoppedAt: stopped.offerStoppedAt, own: stopped.ownPricePer15Cents },
        );
        // His email, by its key: the one a host's own "switch off" sends, without the sentence about keeping the membership.
        const offMail = stopped.offerStoppedAt ? await mailOf(`membership-offer-off:${joined.membershipId}:${stopped.offerStoppedAt.getTime()}`) : undefined;
        const offGiven = { host: "Tom of the check", endsAt: keptMonth.endsAt!, page: `${appUrl()}/memberships/${joined.membershipId}` };
        const offWritten = membershipEmailsIn("en").offerOff({ name: "sam", timeZone: "America/Chicago" }, { ...offGiven, noKeep: true });
        const offUsual = membershipEmailsIn("en").offerOff({ name: "sam", timeZone: "America/Chicago" }, offGiven);
        check(
          "Sam's email says that the membership is off and that nothing changes until his month ends, word for word the email of a host's own \"switch off\" without its sentence about keeping the membership",
          offMail?.to === `${sam}@example.test` &&
            offMail.subject === "Tom of the check is not offering the membership at the moment" &&
            offMail.text === offWritten.text &&
            offMail.text.includes("Tom of the check has switched the membership off. Nothing changes until ") &&
            offMail.text.includes("No new month is charged, and on that day your membership is paused.") &&
            !offMail.text.includes("you can keep yours") &&
            !offMail.text.includes("Keep my membership") &&
            offUsual.text.includes('If Tom of the check switches the membership on again before then, you can keep yours with "Keep my membership".'),
          offMail?.text ?? "no email under that key",
        );
        const stillZoes = zoes ? await requestOf(zoes.id) : undefined;
        const stillYans = yans ? await requestOf(yans.id) : undefined;
        check(
          "the two requests still wait, in Australian dollars: Tom can answer them from Budapest",
          stillZoes?.stage === "waiting" && stillZoes.currency === "aud" && stillZoes.endedAt === null && stillYans?.stage === "waiting" && stillYans.currency === "aud" && stillYans.endedAt === null,
          { zoe: [stillZoes?.stage, stillZoes?.endedReason], yan: [stillYans?.stage, stillYans?.endedReason] },
        );
        const offerInBudapest = await B.offerOf(tom);
        check("and whoever asks from now on is shown US$60.00 per 15 minutes", offerInBudapest?.currency === "usd" && offerInBudapest.pricePer15Cents === 6000, `${offerInBudapest?.currency} ${offerInBudapest?.pricePer15Cents}`);

        if (outcome === "switched" && zoes && yans && keptRow) {
          // 5. Tom's yes from Budapest to Zoe's request: the payment is written for the place the money was agreed for.
          const { callId } = await B.accept({ bookingId: zoes.id, hostId: tom, now });
          const [call] = await db.select().from(schema.calls).where(eq(schema.calls.id, callId));
          const [payment] = await db.select().from(schema.payments).where(eq(schema.payments.callId, callId));
          const reload = async () => (await db.select().from(schema.payments).where(eq(schema.payments.id, payment.id)))[0];
          // Sam's payment of section 8 was written while Tom lived in Sydney, and was paid with the same kind of card.
          const [earlier] = await db.select().from(schema.payments).where(eq(schema.payments.id, sams.paymentId));
          const placeOn = (one: typeof payment) => ({ sellerCountry: one.sellerCountry, sellerAccountId: one.sellerAccountId, currency: one.currency, feePercentBps: one.feePercentBps, feeFixedCents: one.feeFixedCents, feeForeignCardBps: one.feeForeignCardBps, feeNearCardBps: one.feeNearCardBps });
          check(
            "Tom's yes from Budapest to Zoe's request: the call is in Australian dollars, and its payment of A$140.00 is written for Australia and his Australian account, not the new one",
            call.currency === "aud" && call.pricePer15Cents === 7000 && payment.currency === "aud" && payment.bookedCents === 14_000 && payment.sellerCountry === "AU" && payment.sellerAccountId === account.id && payment.sellerAccountId !== budapest.id,
            { call: call.currency, payment: payment.currency, booked: payment.bookedCents, seller: payment.sellerCountry, australian: payment.sellerAccountId === account.id },
          );
          check(
            "with the fee list of Australian dollars (3.65% and 30 cents, 1.85% more for a card from elsewhere): every one of these is what Sam's payment from before the move has",
            payment.feePercentBps === 365 && payment.feeFixedCents === 30 && payment.feeForeignCardBps === 185 && JSON.stringify(placeOn(payment)) === JSON.stringify(placeOn(earlier)),
            { now: placeOn(payment), before: placeOn(earlier) },
          );
          try {
            const held = await placeHoldWithSavedCard({ payment, call, customer: { id: zoe, name: "Mia of the check", email: `${zoe}@example.test` }, paymentMethodId: zoes.stripePaymentMethodId!, now: new Date() });
            const afterHold = await reload();
            const intent = await stripe().paymentIntents.retrieve(afterHold.stripePaymentIntentId!);
            const seller = typeof intent.on_behalf_of === "string" ? intent.on_behalf_of : intent.on_behalf_of?.id;
            const goesTo = typeof intent.transfer_data?.destination === "string" ? intent.transfer_data.destination : intent.transfer_data?.destination?.id;
            check(
              "Zoe's card is held at Stripe: A$140.00 in Australian dollars, with Tom's Australian account as the seller and as where the money goes",
              held === "held" && afterHold.status === "held" && afterHold.cardCountry === "AU" && intent.currency === "aud" && intent.amount === 14_000 && intent.status === "requires_capture" && seller === account.id && goesTo === account.id,
              { held, status: afterHold.status, currency: intent.currency, amount: intent.amount, stripe: intent.status, seller: seller === account.id, goesTo: goesTo === account.id },
            );
            // Both are there for the 30 minutes, and the call is settled, as in section 8: nothing stays held.
            for (const who of [tom, zoe]) {
              const event = (type: string, seconds: number) => ({ provider: "livekit", providerEventId: `EV_${randomUUID()}`, callId, type, roomSessionId: "RM_owncurrency", participantIdentity: who, participantSessionId: `PA_${who.slice(-6)}_${callId.slice(0, 6)}`, providerTime: new Date(call.startsAt.getTime() + seconds * 1000), payload: "{}" });
              await db.insert(schema.attendanceEvents).values([event("participant_joined", 0), event("participant_left", 1800)]);
            }
            await db.update(schema.calls).set({ closedAt: new Date(call.startsAt.getTime() + 31 * MIN) }).where(eq(schema.calls.id, callId));
            await settleOrdinaryCharges(callId, new Date(call.endsAt.getTime() + (24 * 60 + 5) * MIN));
            const charged = await reload();
            const charge = charged.stripeChargeId ? await stripe().charges.retrieve(charged.stripeChargeId, { expand: ["application_fee", "transfer"] }) : null;
            const fee = charge?.application_fee && typeof charge.application_fee === "object" ? charge.application_fee : null;
            const transfer = charge?.transfer && typeof charge.transfer === "object" ? charge.transfer : null;
            const landsIn = typeof transfer?.destination === "string" ? transfer.destination : transfer?.destination?.id;
            // (A card from Australia: 1.65% + 2% of A$140.00 is A$5.11, plus 30 cents, as for Sam in section 8.)
            check(
              "the call is charged as before the move: A$140.00, the fee A$5.41 and Tom's share A$134.59, and the money lands in his Australian account in Australian dollars",
              charged.status === "charged" && charged.chargedCents === 14_000 && charged.originalFeeCents === 541 && charged.originalFeeCents === earlier.originalFeeCents && charged.originalHostShareCents === 13_459 && charge?.currency === "aud" && charge.amount_captured === 14_000 && fee?.amount === 541 && fee.currency === "aud" && landsIn === account.id && transfer?.currency === "aud" && transfer.amount === 14_000,
              { status: charged.status, charged: charged.chargedCents, fee: charged.originalFeeCents, share: charged.originalHostShareCents, currency: charge?.currency, feeAtStripe: fee?.amount, australian: landsIn === account.id },
            );
          } finally {
            // (Whatever happened above: no hold of this check stays on a test card.)
            const left = await reload();
            if (left.stripePaymentIntentId && left.status !== "charged") {
              const at = await stripe().paymentIntents.retrieve(left.stripePaymentIntentId);
              if (at.status !== "succeeded" && at.status !== "canceled") await stripe().paymentIntents.cancel(left.stripePaymentIntentId).catch(() => undefined);
            }
          }

          // The net behind it. Pretended: that Tom kept no account in Australia (the line of his move says the account he
          // left was not kept). A change of country ends such requests itself; his yes then ends what slipped through.
          await db.update(schema.hostCountryChanges).set({ fromAccountKept: false }).where(eq(schema.hostCountryChanges.id, keptRow.id));
          try {
            const noPlace = await db.transaction(async (tx) => paymentTermsOfCall(tx, sams.callId)).then(
              () => null,
              (error: unknown) => error,
            );
            check(
              "with no account kept where the money was agreed, no payment is written for a call in Australian dollars: \"This call can no longer be paid for.\"",
              noPlace instanceof NoPlaceForMoneyError && noPlace.message === "This call can no longer be paid for." && noPlace.message === CALL_REFUSALS.noLongerPaid,
              noPlace instanceof Error ? noPlace.message : "no refusal",
            );
            const yesToYan = await no(B.accept({ bookingId: yans.id, hostId: tom, now }));
            const endedYans = await requestOf(yans.id);
            const yansMail = await mailOf(`declined:${yans.id}:customer`);
            check(
              "Tom's yes to Yan's request then ends the request: he reads \"This request can no longer be accepted.\", no call is made, and Yan gets the email that says Tom is no longer available and nothing was held or charged",
              yesToYan === "This request can no longer be accepted." && yesToYan === HOST_REQUEST_REFUSALS.notAcceptedNow && endedYans.stage === "declined" && endedYans.endedReason === "the host is no longer available" && endedYans.callId === null && yansMail?.to === `${yan}@example.test` && yansMail.subject === "Tom of the check could not take your request" && /Tom of the check is no longer available, so your request for .+ has ended\. Nothing was held or charged\./.test(yansMail.text),
              { yesToYan, stage: endedYans.stage, reason: endedYans.endedReason, call: endedYans.callId, mail: yansMail?.text ?? "no email" },
            );
          } finally {
            await db.update(schema.hostCountryChanges).set({ fromAccountKept: true }).where(eq(schema.hostCountryChanges.id, keptRow.id));
          }

          // 6. What reads his country and the money of his price together no longer fails.
          const feeWords = (country: string, money: string) => {
            try {
              return { view: feeWordsViewFor(country, asPriceCurrency(money)) };
            } catch (error) {
              return { fault: String((error as Error).message) };
            }
          };
          const wordsNow = feeWords(inBudapest.country, inBudapest.priceCurrency);
          check("the fee words of his Hosting page are read without a fault for Hungary and US dollars (Connect's way: nothing of his own to say)", !("fault" in wordsNow) && wordsNow.view === undefined, wordsNow);
          const wordsBefore = feeWords("HU", "aud");
          check("(the pair he would have had without part 11, Hungary with Australian dollars, has no fee list, and is refused as it always was)", "fault" in wordsBefore && wordsBefore.fault === 'There is no fee list for a payment in "aud" for a host in "HU".', wordsBefore);
          const hostingScreen = await hostingFor(inApp(tom, "tom")).catch((error: unknown) => String((error as Error).message));
          check(
            "the phone apps' Hosting screen opens for him, and its country card asks for no price any more",
            typeof hostingScreen !== "string" && hostingScreen.profile !== null && hostingScreen.profile.countryChange?.price === undefined,
            typeof hostingScreen === "string" ? hostingScreen : (hostingScreen.profile?.countryChange?.price ?? "no price field"),
          );
          const earningsScreen = await earningsFor({ id: tom, timeZone: "Australia/Sydney" }, undefined, new Date()).catch((error: unknown) => String((error as Error).message));
          check("and so does their Earnings screen, with the paragraph about his fee", typeof earningsScreen !== "string" && (earningsScreen.box?.rules ?? []).length > 0, typeof earningsScreen === "string" ? earningsScreen : (earningsScreen.box?.rules ?? "no box"));

          // 7. His members from before the move: nothing of theirs is compared with a member price in another money.
          const floor = (money?: string) => memberPriceFloor(db, tom, money);
          check(
            "Sam's running month at A$20.00 does not hold up Tom's price in US dollars: only what is in the money of the price counts",
            (await floor("usd")) === 0 && (await floor("aud")) === 2000 && (await floor()) === 2000,
            { usd: await floor("usd"), aud: await floor("aud"), every: await floor() },
          );
          // Tom saves a member price in his new money: US$16.00 per 15 minutes and an hour and a half a month, then US$15.00.
          const firstOffer = { on: true, pricePer15Cents: 1600, includedMinutes: 90 };
          const first = await O.previewOfferChange(tom, firstOffer);
          check("Tom can switch a membership on again from Budapest", first.problem === null, first.problem ?? "");
          const firstSaved = await O.saveOffer(tom, firstOffer, first.mark, new Date());
          const lowerOffer = { on: true, pricePer15Cents: 1500, includedMinutes: 90 };
          const second = await O.previewOfferChange(tom, lowerOffer);
          const secondSaved = await O.saveOffer(tom, lowerOffer, second.mark, new Date());
          const usOffer = await membershipOfferOf(tom);
          check(
            "his member price is now US$15.00 per 15 minutes, with an hour and a half a month, in US dollars",
            second.problem === null && usOffer.on && usOffer.currency === "usd" && usOffer.pricePer15Cents === 1500 && usOffer.includedMinutes === 90,
            { problem: second.problem, on: usOffer.on, currency: usOffer.currency, price: usOffer.pricePer15Cents, minutes: usOffer.includedMinutes },
          );
          const notLowered = await memberNow();
          const onRecord = await agreementsNow();
          check(
            "Sam's A$20.00 is not lowered to US$15.00, on the first save in the new money or on the one after it: his own price is still 2000, and nothing new is on record for him",
            first.lowered.length === 0 && firstSaved.lowered.length === 0 && second.lowered.length === 0 && secondSaved.lowered.length === 0 && notLowered.ownPricePer15Cents === 2000 && notLowered.ownMinutes === 60 && onRecord.length === 1 && onRecord[0].kind === "joined" && onRecord[0].currency === "aud" && onRecord[0].pricePer15Cents === 2000,
            { lowered: [first.lowered.length, firstSaved.lowered.length, second.lowered.length, secondSaved.lowered.length], own: notLowered.ownPricePer15Cents, onRecord: onRecord.map((one) => [one.kind, one.currency, one.pricePer15Cents]) },
          );
          check("the lowest price Tom may have in US dollars is now his member price of US$15.00, not Sam's 2000", (await floor("usd")) === 1500 && (await floor("aud")) === 2000, { usd: await floor("usd"), aud: await floor("aud") });
          const keep = await no(undoStop({ membershipId: joined.membershipId, by: "member", actorId: sam, shownCents: 8000, now: new Date() }));
          check(
            "\"Keep my membership\" is refused though Tom's membership is on again: \"This host is not offering a membership at the moment.\"",
            keep === "This host is not offering a membership at the moment." && keep === MEMBERSHIP_REFUSALS.hostNotOffering && (await memberNow()).offerStoppedAt?.getTime() === stopped.offerStoppedAt?.getTime(),
            keep ?? "not refused",
          );
          const runningPage = await gatherMembership(sam, joined.membershipId, new Date());
          const runningScreen = await membershipPageFor({ id: sam, paused: false }, joined.membershipId, "on", new Date());
          // (Kept for block 15b, part 14: this is the one moment at which a member's page says that the host switched the
          // membership off during a month that runs. What the app's door hands over, and the website's page as Sam gets it.)
          switchedOffSeen = { door: (runningScreen?.renewal?.lines ?? []).map(flat), whole: allWords(runningScreen), page: canRead ? await welcomed([sam], () => pageFor(sam, `/memberships/${joined.membershipId}`)) : null };
          check("and his page offers no such button: for him her membership is not on", runningPage?.otherMoney === true && runningPage.offerOn === false && runningScreen !== null && runningScreen.keep === null, { otherMoney: runningPage?.otherMoney, offerOn: runningPage?.offerOn, keep: runningScreen?.keep ?? null });
          const less = await no(offerLessTime({ membershipId: joined.membershipId, hostId: tom, minutes: 30, now: new Date() }));
          const more = await no(offerMoreTime({ membershipId: joined.membershipId, hostId: tom, minutes: 120, now: new Date() }));
          check(
            "Tom can offer him neither less time nor more: there is no next month to offer it for",
            less === "Their membership is set to pause when this month ends, so there is no next month to offer less time for." && less === MEMBERSHIP_REFUSALS.lessNoNextMonth && more === "Their membership is set to pause when this month ends, so there is no next month to offer more time for." && more === MEMBERSHIP_REFUSALS.moreNoNextMonth,
            { less, more },
          );
          // The net behind it. Pretended: the mark that stops his renewal is off for a moment, as if the move had not set it.
          await db.update(schema.memberships).set({ offerStoppedAt: null }).where(eq(schema.memberships.id, joined.membershipId));
          let lessAcross: string | null = null;
          let moreAcross: string | null = null;
          try {
            lessAcross = await no(offerLessTime({ membershipId: joined.membershipId, hostId: tom, minutes: 30, now: new Date() }));
            moreAcross = await no(offerMoreTime({ membershipId: joined.membershipId, hostId: tom, minutes: 120, now: new Date() }));
          } finally {
            await db.update(schema.memberships).set({ offerStoppedAt: stopped.offerStoppedAt }).where(eq(schema.memberships.id, joined.membershipId));
          }
          const noOffers = await memberNow();
          check(
            "and without that mark an offer across two moneys is refused for itself, and none is written",
            lessAcross === "Less time cannot be offered to this member at the moment." && lessAcross === MEMBERSHIP_REFUSALS.lessNotNow && moreAcross === "More time cannot be offered to this member at the moment." && moreAcross === MEMBERSHIP_REFUSALS.moreNotNow && noOffers.offerId === null && noOffers.moreOfferId === null,
            { lessAcross, moreAcross },
          );
          // His month ends: no next month in Australian dollars, and none in US dollars that he never agreed to.
          const monthEnd = keptMonth.endsAt!;
          await closeMonth(joined.monthId, new Date(monthEnd.getTime() + MIN));
          const paused = await memberNow();
          const allMonths = await db.select().from(schema.membershipMonths).where(eq(schema.membershipMonths.membershipId, joined.membershipId));
          check(
            "when his month ends he is paused because the membership he agreed to is no longer offered, and no new month is written: there is nothing to ask Stripe for",
            paused.status === "paused" && paused.pausedReason === "offer_off" && paused.currentMonthId === null && allMonths.length === 1 && allMonths[0].id === joined.monthId && ["closed", "finished"].includes(allMonths[0].status),
            { status: paused.status, reason: paused.pausedReason, months: allMonths.map((one) => [one.status, one.currency, one.originKey.split(":")[0]]) },
          );
          const pausedMail = await mailOf(`membership-paused:${joined.membershipId}:${paused.period}:member`);
          check(
            "his email about the pause says what resuming gives him: Tom's membership as it is then, not the price he had",
            pausedMail?.to === `${sam}@example.test` && pausedMail.text.includes("When you resume, you get Tom of the check's membership as it is then.") && !pausedMail.text.includes("at the price you had"),
            pausedMail?.text ?? "no email under that key",
          );
          const pausedPage = await gatherMembership(sam, joined.membershipId, new Date());
          const pageSaid = pausedPage ? memberSaidIn("en", pausedPage.currency).pausedResuming(pausedPage.membership.pausedReason, pausedPage.hostName, pausedPage.otherMoney) : "";
          check(`his page says: "${pageSaid}"`, pausedPage?.otherMoney === true && pageSaid === "When you resume, you get Tom of the check's membership as it is on that day.", { otherMoney: pausedPage?.otherMoney, pageSaid });
          const pausedScreen = await membershipPageFor({ id: sam, paused: false }, joined.membershipId, "on", new Date());
          check(
            "the phone apps' screen says that same sentence, and offers to resume at US$15.00 per 15 minutes with an hour and a half",
            pausedScreen !== null && pausedScreen.lines.some((line) => flat(line.words) === pageSaid) && pausedScreen.resume?.shown.price === 1500 && pausedScreen.resume.shown.minutes === 90 && pausedScreen.resume.offerVersion === usOffer.version,
            { lines: pausedScreen?.lines.map((line) => flat(line.words)), shown: pausedScreen?.resume?.shown ?? "no resume" },
          );
          // He resumes: as someone who joins, at what Tom offers today.
          const resumed = await J.resume({ customerId: sam, membershipId: joined.membershipId, requestId: randomUUID(), agreed: true, offerVersion: usOffer.version, wordingVersion: MEMBERSHIP_WORDING_VERSION, shown: { pricePer15Cents: 1500, includedMinutes: 90 }, now: new Date() });
          const back = await memberNow();
          const agreedAgain = (await agreementsNow()).find((one) => one.id === back.agreementId);
          const usMonth = await monthOf(resumed.monthId);
          check(
            "he resumes at Tom's US$15.00 with Tom's hour and a half of today, under a new agreement in US dollars: nothing of his A$20.00 or his one hour is carried over",
            agreedAgain?.kind === "resumed" && agreedAgain.currency === "usd" && agreedAgain.pricePer15Cents === 1500 && agreedAgain.minutes === 90 && back.ownPricePer15Cents === 1500 && back.ownMinutes === 90 && (await agreementsNow()).length === 2,
            { kind: agreedAgain?.kind, currency: agreedAgain?.currency, price: agreedAgain?.pricePer15Cents, minutes: agreedAgain?.minutes, own: [back.ownPricePer15Cents, back.ownMinutes] },
          );
          check(
            "his new month is US$90.00 in US dollars, written Connect's way: in nobody's name, with no account of its own",
            usMonth.currency === "usd" && usMonth.totalCents === 9000 && usMonth.pricePer15Cents === 1500 && usMonth.includedMinutes === 90 && usMonth.sellerCountry === null && usMonth.sellerAccountId === null,
            { currency: usMonth.currency, total: usMonth.totalCents, seller: usMonth.sellerCountry, account: usMonth.sellerAccountId },
          );
          // His card step, as far as section 9 goes for a first month: the card is typed, and Stripe holds the amount.
          // (Section 14 takes it. A hold that is still there at the end is let go in the clean-up.)
          check("the new month can be paid", (await C.payNow({ monthId: resumed.monthId, memberId: sam })) !== null);
          await stripe().paymentIntents.confirm((await monthOf(resumed.monthId)).stripePaymentIntentId!, { payment_method: "pm_card_visa", return_url: "https://example.com/return" });
          const heldUsMonth = await C.syncMonth(resumed.monthId, new Date());
          const usIntent = await stripe().paymentIntents.retrieve(heldUsMonth.stripePaymentIntentId!);
          check(
            "Stripe holds US$90.00 in US dollars for it, with Connect itself as the seller",
            heldUsMonth.status === "held" && usIntent.currency === "usd" && usIntent.amount === 9000 && usIntent.status === "requires_capture" && (usIntent.on_behalf_of ?? null) === null,
            { status: heldUsMonth.status, currency: usIntent.currency, amount: usIntent.amount, stripe: usIntent.status, seller: usIntent.on_behalf_of ?? null },
          );
        }

        // 8. A host with a price in Australian dollars and no payout account changes at once.
        // Ana (section 6): A$40.00 per 15 minutes, and one request that waits for her (a request may be sent before payouts are set up).
        await bookable(ana);
        await db.update(schema.hostProfiles).set({ topPricePer15Cents: 150_000 }).where(eq(schema.hostProfiles.userId, ana));
        const anasOffer = await B.offerOf(ana);
        const anasTimes = anasOffer ? await B.openTimes(anasOffer, 30, now) : [];
        const zed = await person("zed");
        const zeds = anasTimes.length > 8 ? await waitingRequest("Zed", zed, ana, anasTimes[8], 4000, "pm_card_au") : null;
        check(
          "Ana, in Australia with a price of A$40.00 and no payout account, has Zed's request waiting: A$80.00 for 30 minutes",
          zeds?.stage === "waiting" && zeds.currency === "aud" && zeds.totalCents === 8000 && !(await settingsOf(ana))?.stripeAccountId,
          { stage: zeds?.stage, currency: zeds?.currency, total: zeds?.totalCents, reason: zeds?.endedReason, times: anasTimes.length },
        );
        if (zeds) {
          const anaNoPrice = await said(() => changeCountryFor(ana, "HU"));
          check(
            "her change to Hungary is refused without a price too, and nothing is touched: the request still waits",
            anaNoPrice === COUNTRY_REFUSALS.priceNeeded && (await profileOf(ana)).country === "AU" && (await profileOf(ana)).priceCurrency === "aud" && (await requestOf(zeds.id)).stage === "waiting" && (await changesOf(ana)).length === 0,
            anaNoPrice,
          );
          const anaChanged = await changeCountryFor(ana, "HU", 5500);
          const anaNow = await profileOf(ana);
          const [anasChange] = await changesOf(ana);
          check(
            "with US$55.00 she is changed at once: Hungary, US$55.00 per 15 minutes, in US dollars, no top price of her own, and no move",
            anaChanged.is === "changed" && anaChanged.country === "Hungary" && anaChanged.hadAccount === false && anaNow.country === "HU" && anaNow.pricePer15Cents === 5500 && anaNow.priceCurrency === "usd" && anaNow.topPricePer15Cents === null && (await movesOf(ana)).length === 0 && anasChange?.fromCountry === "AU" && anasChange.toCountry === "HU" && anasChange.fromAccountId === null && anasChange.fromAccountKept === false,
            { anaChanged, country: anaNow.country, price: anaNow.pricePer15Cents, money: anaNow.priceCurrency, top: anaNow.topPricePer15Cents },
          );
          const endedZeds = await requestOf(zeds.id);
          const zedsMail = await mailOf(`declined:${zeds.id}:customer`);
          const stillTaken = await db.select({ id: schema.busyEntries.id }).from(schema.busyEntries).where(eq(schema.busyEntries.bookingId, zeds.id));
          check(
            "Zed's request in Australian dollars ended as declined, \"the host is no longer available\": his time is free again, and he got the email that says she is no longer available and nothing was held or charged",
            endedZeds.stage === "declined" && endedZeds.endedReason === "the host is no longer available" && endedZeds.endedAt !== null && endedZeds.callId === null && stillTaken.length === 0 && zedsMail?.to === `${zed}@example.test` && zedsMail.subject === "Tom of the check could not take your request" && /Tom of the check is no longer available, so your request for .+ has ended\. Nothing was held or charged\./.test(zedsMail.text),
            { stage: endedZeds.stage, reason: endedZeds.endedReason, taken: stillTaken.length, mail: zedsMail?.text ?? "no email" },
          );
        }
        // Eve, for whom nothing has happened with money (the other step that writes a country, at once).
        const eve = await person("eve");
        await apply(eve, "AU", "aud");
        const eveNoPrice = await said(() => changeCountryFor(eve, "HU"));
        const eveChanged = await changeCountryFor(eve, "HU", 6000);
        const eveNow = await profileOf(eve);
        check(
          "Eve, with a price in Australian dollars and nobody who ever asked her: refused without a price, and with US$60.00 changed at once, her price written in US dollars",
          eveNoPrice === COUNTRY_REFUSALS.priceNeeded && eveChanged.is === "changed" && eveNow.country === "HU" && eveNow.pricePer15Cents === 6000 && eveNow.priceCurrency === "usd" && eveNow.topPricePer15Cents === null,
          { eveNoPrice, eveChanged, country: eveNow.country, price: eveNow.pricePer15Cents, money: eveNow.priceCurrency },
        );

        // 9. A host whose price is in US dollars changes her country exactly as before: nothing is asked, nothing about her price is touched.
        const nedsCard = (await hostingFor(inApp(ned, "ned"))).profile?.countryChange;
        check("a host with a price in US dollars is asked for no price, in the forms or in the phone apps' card", movePriceField([{ code: "AU" }, { code: "HU" }, { code: "US" }], "usd").countries.length === 0 && nedsCard != null && nedsCard.countries.some((one) => one.value === "HU") && nedsCard.price === undefined, nedsCard?.price ?? "no price field");
        const nedChanged = await changeCountryFor(ned, "HU");
        const nedNow = await profileOf(ned);
        check("Ned, in Australia with US$40.00 per 15 minutes, changes to Hungary with no price typed: US$40.00, still in US dollars", nedChanged.is === "changed" && nedNow.country === "HU" && nedNow.pricePer15Cents === 4000 && nedNow.priceCurrency === "usd", { nedChanged, country: nedNow.country, price: nedNow.pricePer15Cents, money: nedNow.priceCurrency });
        // Ben has no payout account, and Mia's request of section 7 stands at its card step: the step of a host with something of money.
        const bensBefore = await db.select({ id: schema.bookings.id, stage: schema.bookings.stage, endedAt: schema.bookings.endedAt }).from(schema.bookings).where(eq(schema.bookings.hostId, ben));
        const benChanged = await changeCountryFor(ben, "HU");
        const benNow = await profileOf(ben);
        const bensAfter = await db.select({ id: schema.bookings.id, stage: schema.bookings.stage, endedAt: schema.bookings.endedAt }).from(schema.bookings).where(eq(schema.bookings.hostId, ben));
        check(
          "Ben, in the United States, too: US$40.00 as it was, and the request to him is left alone",
          benChanged.is === "changed" && benNow.country === "HU" && benNow.pricePer15Cents === 4000 && benNow.priceCurrency === "usd" && bensBefore.length === 1 && JSON.stringify(bensAfter) === JSON.stringify(bensBefore),
          { benChanged, country: benNow.country, price: benNow.pricePer15Cents, money: benNow.priceCurrency, requests: bensAfter.map((one) => one.stage) },
        );
        const mayaChanged = await changeCountryFor(maya, "AU");
        const mayaNow = await profileOf(maya);
        check("Maya moves INTO Australia with no price typed, and her price stays in US dollars: never the new country's own money", mayaChanged.is === "changed" && mayaNow.country === "AU" && mayaNow.pricePer15Cents === 4000 && mayaNow.priceCurrency === "usd", { mayaChanged, country: mayaNow.country, price: mayaNow.pricePer15Cents, money: mayaNow.priceCurrency });

        console.log("\n14. Tom's totals in two moneys (part 12; Stripe's test mode)");
        {
          const { currentSplit } = await import("../src/lib/payments/actions");
          const { moneyText: written } = await import("../src/lib/home/money");
          const { gatherHome } = await import("../src/lib/home/gather");
          const { allTimeHanded, daysInView, hostedTotal } = await import("../src/lib/home/calendar");
          const { weekLine } = await import("../src/lib/home/host-calendar-words");
          const { dayOf } = await import("../src/lib/home/rules");
          const { paidSaid } = await import("../src/lib/home/people-words");
          const { APP_NAME } = await import("../src/lib/home/app-name");
          const { words } = await import("../src/words/areas");
          const { homeFor } = await import("../src/lib/app-door/home");
          const { switchesForApps } = await import("../src/lib/app-door/start");
          const { insightsFor } = await import("../src/lib/app-door/insights");
          const { callNotesFor } = await import("../src/lib/app-door/people");
          const { deleteAccountFor } = await import("../src/lib/app-door/delete-account");
          const { earnedAllTime, earnedOnDays } = await import("../src/lib/home/earned-all-time");
          const { postResultsFor } = await import("../src/lib/posts/results");
          const { insightsCustomersFor } = await import("../src/lib/posts/customers");
          const { graphMoments } = await import("../src/lib/posts/result-rules");
          const { paidTo } = await import("../src/lib/people/paid");
          const { COLUMNS, plainDollars, statementCsv, statementFor, statementsCsv, statementsFor } = await import("../src/lib/payments/statement");
          const { STATEMENT_WORDS } = await import("../src/lib/payments/statement-words");
          const { whatDeletingDoes } = await import("../src/lib/profiles/deleting");
          const { earningsSentence } = await import("../src/lib/profiles/delete-lines");
          const { deleteSaidIn } = await import("../src/lib/profiles/delete-said");
          const { deletedEmail } = await import("../src/lib/profiles/delete-words");
          const { personFacts } = await import("../src/lib/admin/person");
          const { unsentEarnings } = await import("../src/lib/payments/collect");
          const { TERMS_VERSION: termsNow } = await import("../src/lib/terms");
          const { createHmac } = await import("node:crypto");
          // The phone's own adding: the rule the app's Home screen lays its calendar out with, and its check of the server's answer.
          const { calendarView, isHome } = await import("../mobile/src/lib/home-rules");

          /** Two amounts as they are read in the place where one stood: US dollars first, each only while it is more than nothing. */
          const both = (usdCents: number, audCents: number) => [usdCents > 0 ? written(usdCents) : null, audCents > 0 ? written(audCents, "aud") : null].filter(Boolean).join(" + ");
          /** Such a pair as a list of sums, as the code hands it on. */
          const sums = (usdCents: number, audCents: number) => JSON.stringify([...(usdCents > 0 ? [{ currency: "usd", cents: usdCents }] : []), ...(audCents > 0 ? [{ currency: "aud", cents: audCents }] : [])]);
          /** No amount in a text is the cents of the two moneys added together, written in either money. */
          const neverAdded = (text: string, usdCents: number, audCents: number) => !text.includes(written(usdCents + audCents).slice(1));
          /**
           * Every charged payment that is one host's, read plainly and one by one: by its call, else by its member month,
           * else by its tip. With each: who paid, its money, and the host's share of it as it stands now (the one rule for
           * a share after refunds). What the totals below must come to is added up from these, each money by itself.
           */
          const chargedOf = async (hostId: string) => {
            const P = schema.payments;
            const charged = eq(P.status, "charged");
            const rows = [
              ...(await db.select({ payment: P, customerId: schema.calls.customerId }).from(P).innerJoin(schema.calls, eq(schema.calls.id, P.callId)).where(and(charged, eq(schema.calls.hostId, hostId)))),
              ...(await db.select({ payment: P, customerId: schema.memberships.customerId }).from(P).innerJoin(schema.membershipMonths, eq(schema.membershipMonths.id, P.monthId)).innerJoin(schema.memberships, eq(schema.memberships.id, schema.membershipMonths.membershipId)).where(and(charged, isNull(P.callId), eq(schema.memberships.hostId, hostId)))),
              ...(await db.select({ payment: P, customerId: schema.contributions.contributorId }).from(P).innerJoin(schema.contributionPayments, eq(schema.contributionPayments.id, P.contributionPaymentId)).innerJoin(schema.contributions, eq(schema.contributions.id, schema.contributionPayments.contributionId)).where(and(charged, isNull(P.callId), isNull(P.monthId), eq(schema.contributions.hostId, hostId)))),
            ];
            return rows.map(({ payment, customerId }) => ({ payment, customerId, currency: payment.currency, shareCents: currentSplit(payment).hostShareCents }));
          };
          const sumIn = (rows: Array<{ currency: string; shareCents: number }>, currency: string) => rows.filter((row) => row.currency === currency).reduce((sum, row) => sum + row.shareCents, 0);

          // What this part starts from: Tom in Budapest, his price in US dollars, and everything he earned so far in Australian
          // dollars: before his move, and Zoe's call after it.
          const start = await profileOf(tom);
          const [zoesFirst] = await db.select().from(schema.calls).where(and(eq(schema.calls.hostId, tom), eq(schema.calls.customerId, zoe), eq(schema.calls.currency, "aud")));
          const atStart = await chargedOf(tom);
          const [zoesFirstPayment] = zoesFirst ? atStart.filter((row) => row.payment.callId === zoesFirst.id) : [];
          check(
            "this part starts from Tom in Budapest with a price in US dollars: everything he has earned is in Australian dollars, Zoe's call from after his move too (his share of it A$134.59)",
            start.country === "HU" && start.priceCurrency === "usd" && atStart.length > 0 && atStart.every((row) => row.currency === "aud") && zoesFirstPayment?.shareCents === 13_459,
            { country: start.country, money: start.priceCurrency, payments: atStart.length, moneys: [...new Set(atStart.map((row) => row.currency))], zoes: zoesFirstPayment?.shareCents },
          );
          if (start.country === "HU" && start.priceCurrency === "usd" && zoesFirst && zoesFirstPayment) {
            // 1. Tom lowers his price to US$20.00 per 15 minutes, and Zoe books 30 minutes with him in US dollars: $40.00,
            // paid with Stripe's test card from the United States. Connect's own fee is 4.9% and 30 cents: $1.96 and
            // 30 cents are $2.26, and Tom's share is $37.74.
            const lowered = await said(() => save(tom, 2000));
            const priceLines = (await db.select().from(schema.hostPriceChanges).where(eq(schema.hostPriceChanges.hostId, tom))).sort((a, b) => a.changedAt.getTime() - b.changedAt.getTime());
            const newest = priceLines[priceLines.length - 1];
            check(
              "Tom lowers his price to US$20.00 per 15 minutes, and that change is written for his graph in US dollars",
              lowered === null && (await profileOf(tom)).pricePer15Cents === 2000 && (await profileOf(tom)).priceCurrency === "usd" && newest?.currency === "usd" && newest.wasPer15Cents === 6000 && newest.nowPer15Cents === 2000,
              { lowered, line: newest ? [newest.currency, newest.wasPer15Cents, newest.nowPer15Cents] : "no line" },
            );
            let usCallId: string | null = null;
            const asked = await ask(zoe, tom, slot(tom, 8), { pricePer15Cents: 2000, currency: "usd" });
            if (typeof asked === "string") check("Zoe's request in US dollars was made", false, asked);
            else {
              await stripe().setupIntents.confirm(asked.stripeSetupIntentId!, { payment_method: "pm_card_visa", return_url: "https://example.com/return" });
              const waiting = await B.finishCardStep({ bookingId: asked.id, customerId: zoe, now });
              const { callId } = await B.accept({ bookingId: asked.id, hostId: tom, now });
              const [call] = await db.select().from(schema.calls).where(eq(schema.calls.id, callId));
              const [payment] = await db.select().from(schema.payments).where(eq(schema.payments.callId, callId));
              const reload = async () => (await db.select().from(schema.payments).where(eq(schema.payments.id, payment.id)))[0];
              check(
                "Zoe's request, its call and its payment are in US dollars: $40.00 for 30 minutes, written Connect's way (in nobody's name), with Connect's own fee list of 4.9% and 30 cents",
                asked.currency === "usd" && asked.totalCents === 4000 && call.currency === "usd" && call.pricePer15Cents === 2000 && payment.currency === "usd" && payment.bookedCents === 4000 && payment.sellerCountry === null && payment.sellerAccountId === null && payment.feePercentBps === 490 && payment.feeFixedCents === 30,
                { request: [asked.currency, asked.totalCents], call: call.currency, payment: [payment.currency, payment.bookedCents, payment.sellerCountry, payment.feePercentBps, payment.feeFixedCents] },
              );
              try {
                const held = await placeHoldWithSavedCard({ payment, call, customer: { id: zoe, name: "Mia of the check", email: `${zoe}@example.test` }, paymentMethodId: waiting.stripePaymentMethodId!, now: new Date() });
                const afterHold = await reload();
                const intent = await stripe().paymentIntents.retrieve(afterHold.stripePaymentIntentId!);
                check("Zoe's card is held at Stripe: $40.00 in US dollars", held === "held" && afterHold.status === "held" && afterHold.cardCountry === "US" && intent.currency === "usd" && intent.amount === 4000 && intent.status === "requires_capture", { held, status: afterHold.status, country: afterHold.cardCountry, currency: intent.currency, amount: intent.amount, stripe: intent.status });
                // Both are there for the 30 minutes, and the call is settled, as in section 8.
                for (const who of [tom, zoe]) {
                  const event = (type: string, seconds: number) => ({ provider: "livekit", providerEventId: `EV_${randomUUID()}`, callId, type, roomSessionId: "RM_owncurrency", participantIdentity: who, participantSessionId: `PA_${who.slice(-6)}_${callId.slice(0, 6)}`, providerTime: new Date(call.startsAt.getTime() + seconds * 1000), payload: "{}" });
                  await db.insert(schema.attendanceEvents).values([event("participant_joined", 0), event("participant_left", 1800)]);
                }
                await db.update(schema.calls).set({ closedAt: new Date(call.startsAt.getTime() + 31 * MIN) }).where(eq(schema.calls.id, callId));
                await settleOrdinaryCharges(callId, new Date(call.endsAt.getTime() + (24 * 60 + 5) * MIN));
                const charged = await reload();
                const charge = charged.stripeChargeId ? await stripe().charges.retrieve(charged.stripeChargeId) : null;
                const lines = await db.select({ kind: schema.ledgerEntries.kind, amountCents: schema.ledgerEntries.amountCents, currency: schema.ledgerEntries.currency }).from(schema.ledgerEntries).where(eq(schema.ledgerEntries.paymentId, payment.id));
                check(
                  "the call is charged $40.00 in US dollars at Stripe; the fee is $2.26 and Tom's share $37.74, and the books hold exactly those three lines, in US dollars",
                  charged.status === "charged" && charged.chargedCents === 4000 && charged.originalFeeCents === 226 && charged.originalHostShareCents === 3774 && charge?.currency === "usd" && charge.amount_captured === 4000 && lines.length === 3 && lines.every((line) => line.currency === "usd") && lines.find((line) => line.kind === "customer_charge")?.amountCents === 4000 && lines.find((line) => line.kind === "platform_fee")?.amountCents === 226 && lines.find((line) => line.kind === "host_share")?.amountCents === 3774,
                  { status: charged.status, charged: charged.chargedCents, fee: charged.originalFeeCents, share: charged.originalHostShareCents, currency: charge?.currency, lines },
                );
                if (charged.status === "charged") usCallId = callId;
              } finally {
                // (Whatever happened above: no hold of this check stays on a test card.)
                const left = await reload();
                if (left.stripePaymentIntentId && left.status !== "charged") {
                  const at = await stripe().paymentIntents.retrieve(left.stripePaymentIntentId);
                  if (at.status !== "succeeded" && at.status !== "canceled") await stripe().paymentIntents.cancel(left.stripePaymentIntentId).catch((error) => check("the hold of this check on the test card is let go", false, String(error)));
                }
              }
            }
            // Sam's month in US dollars, held since section 13, is taken: US$90.00. So Sam has paid Tom in both moneys too:
            // in Australian dollars his call (A$140.00, of which A$10.00 went back in section 12), his first month
            // (A$80.00) and his tip (A$10.00): A$220.00.
            const [samsMembership] = await db.select().from(schema.memberships).where(and(eq(schema.memberships.hostId, tom), eq(schema.memberships.customerId, sam)));
            const heldMonth = samsMembership?.currentMonthId ? await monthOf(samsMembership.currentMonthId) : null;
            const takenMonth = heldMonth?.status === "held" && heldMonth.currency === "usd" ? await C.takeMonth(heldMonth.id, new Date()) : null;
            check("Sam's month in US dollars is taken: US$90.00, and it runs", takenMonth?.status === "running" && takenMonth.currency === "usd" && takenMonth.takenCents === 9000 && samsMembership?.status === "active", { membership: samsMembership?.status, held: heldMonth?.status, status: takenMonth?.status, taken: takenMonth?.takenCents });

            if (usCallId) {
              // The line over the calendar goes by the real clock. Zoe's two calls stand three days back (as section 10 put
              // Sam's and Mia's two days back), at noon and at one o'clock on the world's clock.
              const dayBack = (days: number) => new Date(Date.now() - days * DAY).toISOString().slice(0, 10);
              const viewed = dayBack(3);
              for (const [id, hour] of [[zoesFirst.id, 12], [usCallId, 13]] as const) {
                const startsAt = new Date(`${viewed}T${hour}:00:00.000Z`);
                await db.update(schema.calls).set({ startsAt, endsAt: new Date(startsAt.getTime() + 30 * MIN), closedAt: new Date(startsAt.getTime() + 31 * MIN) }).where(eq(schema.calls.id, id));
              }
              // Ben, a host with US dollars alone, for whom everything must read as it always did. He has no payout
              // account, so no call of his can be charged at Stripe. Pretended: one call of 30 minutes with Mia three days
              // back that was paid, written straight into the database and the books (as scripts/statement-check.ts
              // writes its payments): $80.00 charged, the fee $4.22 (4.9% and 30 cents), his share $75.78, ready to
              // collect; and a payout account that is written down as ready.
              const bensStart = new Date(`${viewed}T15:00:00.000Z`);
              const bensEnd = new Date(bensStart.getTime() + 30 * MIN);
              const [bensCall] = await db.insert(schema.calls).values({ hostId: ben, customerId: mia, startsAt: bensStart, endsAt: bensEnd, roomName: `occ-${randomUUID()}`, closedAt: bensEnd, pricePer15Cents: 4000 }).returning();
              await db.insert(schema.bookings).values({ hostId: ben, customerId: mia, startsAt: bensStart, endsAt: bensEnd, lengthMinutes: 30, breakMinutes: 2, pricePer15Cents: 4000, totalCents: 8000, freeCancelMinutes: 0, stage: "accepted", requestKey: `occ-${randomUUID()}`, requestedAt: bensStart, decidedAt: bensStart, callId: bensCall.id });
              for (const who of [ben, mia]) {
                const event = (type: string, seconds: number) => ({ provider: "livekit", providerEventId: `EV_${randomUUID()}`, callId: bensCall.id, type, roomSessionId: "RM_owncurrency", participantIdentity: who, participantSessionId: `PA_${who.slice(-6)}_${bensCall.id.slice(0, 6)}`, providerTime: new Date(bensStart.getTime() + seconds * 1000), payload: "{}" });
                await db.insert(schema.attendanceEvents).values([event("participant_joined", 0), event("participant_left", 1800)]);
              }
              const [bensPayment] = await db
                .insert(schema.payments)
                .values({ callId: bensCall.id, coversFrom: bensStart, coversUntil: bensEnd, pricePer15Cents: 4000, bookedCents: 8000, feePercentBps: 490, feeFixedCents: 30, feeForeignCardBps: 150, status: "charged", chargedCents: 8000, chargedAt: new Date(), originalFeeCents: 422, originalHostShareCents: 7578, frozenTogetherSeconds: 1800, transferDueAt: new Date(Date.now() - 60 * MIN) })
                .returning();
              await db.transaction(async (tx) => {
                for (const [kind, amountCents] of [["customer_charge", 8000], ["platform_fee", 422], ["host_share", 7578]] as const) await addLedgerEntry(tx, { paymentId: bensPayment.id, kind, amountCents });
              });
              await db.insert(schema.hostSettings).values({ userId: ben, stripeAccountId: `acct_occ${RUN}`, payoutsReady: true }).onConflictDoUpdate({ target: schema.hostSettings.userId, set: { stripeAccountId: `acct_occ${RUN}`, payoutsReady: true } });

              // What everything below must come to, from the payments themselves.
              const all = await chargedOf(tom);
              const [usdAll, audAll] = [sumIn(all, "usd"), sumIn(all, "aud")];
              check(
                `Tom's charged payments, one by one: ${written(usdAll)} in US dollars, which is his share of the one call of this part, and ${written(audAll, "aud")} in Australian dollars, as before it`,
                usdAll === 3774 && audAll === sumIn(atStart, "aud") && audAll > 13_459 && (await chargedOf(ben)).length === 1 && sumIn(await chargedOf(ben), "usd") === 7578,
                { usd: usdAll, aud: audAll, bens: sumIn(await chargedOf(ben), "usd") },
              );

              // 2. The line over the Home calendar. On the website: seven days in a browser on the world's clock, whose
              // week holds the three days back and today. In the phone app: the three days from the day in view.
              const forApps = switchesForApps(await switches());
              const lineWords = words("en", "host-calendar");
              const week = daysInView(viewed, 7, new Date(`${dayBack(6)}T12:00:00.000Z`).getUTCDay());
              const threeDays = daysInView(viewed, 3, 0);
              const touches = (days: string[]) => (call: { startsAt: string | Date; endsAt: string | Date }) => days.includes(dayOf(new Date(call.startsAt), "UTC")) || days.includes(dayOf(new Date(new Date(call.endsAt).getTime() - 1), "UTC"));
              /** What the calls a host hosted in these days earned, from their charged payments: a call counts once it is over, in the money it is in. */
              const earnedIn = async (hostId: string, days: string[], drawn: Date) => {
                const over = (await db.select().from(schema.calls).where(and(eq(schema.calls.hostId, hostId), isNull(schema.calls.cancelledAt)))).filter(touches(days)).filter((call) => call.endsAt.getTime() <= drawn.getTime());
                const rows = (await chargedOf(hostId)).filter((row) => over.some((call) => call.id === row.payment.callId));
                return { usd: sumIn(rows, "usd"), aud: sumIn(rows, "aud") };
              };
              /**
               * The line as the website's calendar says it and as the phone app says it: the steps the two screens take,
               * with what the home page and the phone apps' door hand them.
               */
              const linesFor = async (person: { id: string; name: string; paused: boolean; timeZone: string }) => {
                const home = await gatherHome(person, viewed, { diary: true, followers: false, language: "en" });
                const handed = allTimeHanded(home.earnedAllTime);
                const total = hostedTotal(home.listed.filter(touches(week)), home.ownProfile?.priceCurrency ?? null);
                const site = weekLine(lineWords, total, { days: 7, holdsToday: week.includes(dayOf(home.drawn, "UTC")) }, handed.allTimeText ?? handed.allTimeCents, home.cut, "en");
                // (As it travels to the phone: written out and read back.)
                const sent = JSON.parse(JSON.stringify(await homeFor(person, viewed, forApps))) as Awaited<ReturnType<typeof homeFor>>;
                const view = calendarView({ calls: sent.calls, asks: sent.calendar.asks, own: sent.calendar.own, notes: sent.calendar.notes, reminders: sent.calendar.reminders, kept: sent.calendar.kept, day: sent.calendar.day, serverNow: sent.serverNow, zone: "UTC", first: sent.calendar.currency });
                const phone = weekLine(lineWords, view.total, { days: view.days.length, holdsToday: view.days.includes(view.today) }, sent.calendar.allTimeText ?? sent.calendar.allTimeCents ?? 0, sent.calendar.cut, "en");
                return { drawn: home.drawn, handed, total, site: { days: flat(site?.days), allTime: flat(site?.allTime) }, sent, view, phone: { days: flat(phone?.days), allTime: flat(phone?.allTime) } };
              };
              const asTom = { id: tom, name: "tom", paused: false, timeZone: "Australia/Sydney" };
              const asBen = { id: ben, name: "ben", paused: false, timeZone: "America/Chicago" };
              const toms = await linesFor(asTom);
              const inWeek = await earnedIn(tom, week, toms.drawn);
              const inThree = await earnedIn(tom, threeDays, toms.drawn);
              check(
                `over the website's calendar Tom reads "${toms.site.days}": both moneys where the one amount stood, US dollars first (his price is in US dollars now), each the sum of that money's payments for the calls of those days`,
                inWeek.usd === 3774 && inWeek.aud > 13_459 && toms.site.days.endsWith(`, ${both(inWeek.usd, inWeek.aud)} earned`) && JSON.stringify(toms.total?.earned) === sums(inWeek.usd, inWeek.aud),
                { wanted: both(inWeek.usd, inWeek.aud), earned: toms.total?.earned },
              );
              const allTimeAlone = await earnedAllTime(tom);
              check(
                `and after it "${toms.site.allTime}": everything he ever earned, each money by itself`,
                toms.site.allTime === `All time: ${both(usdAll, audAll)} earned` && toms.handed.allTimeCents === 3774 && toms.handed.allTimeText === both(usdAll, audAll) && allTimeAlone.length === 2 && allTimeAlone.find((one) => one.currency === "usd")?.cents === usdAll && allTimeAlone.find((one) => one.currency === "aud")?.cents === audAll,
                { wanted: both(usdAll, audAll), handed: toms.handed, alone: allTimeAlone },
              );
              check(
                "no amount in that line is the cents of the two moneys added together",
                neverAdded(toms.site.days + toms.site.allTime, inWeek.usd, inWeek.aud) && neverAdded(toms.site.days + toms.site.allTime, usdAll, audAll),
                { week: written(inWeek.usd + inWeek.aud), allTime: written(usdAll + audAll) },
              );
              const sentUs = toms.sent.calls.find((call) => call.id === usCallId);
              const sentAud = toms.sent.calls.find((call) => call.id === zoesFirst.id);
              check(
                "the phone apps' door: the answer passes the app's own check; \"All time\" is his US dollars alone as a number, both moneys as the text the app says, and no money of his price is named (US dollars stand first)",
                isHome(toms.sent) && toms.sent.calendar.allTimeCents === 3774 && toms.sent.calendar.allTimeText === both(usdAll, audAll) && !("currency" in toms.sent.calendar),
                { passes: isHome(toms.sent), cents: toms.sent.calendar.allTimeCents, text: toms.sent.calendar.allTimeText, currency: toms.sent.calendar.currency ?? null },
              );
              check(
                "each call is sent with the money of its cents only where that is not US dollars: Zoe's call in US dollars (3774) names none, her call in Australian dollars (13459) says \"aud\"",
                sentUs?.earned?.cents === 3774 && sentUs.earned.text === "$37.74" && !("currency" in sentUs.earned) && sentAud?.earned?.cents === 13_459 && sentAud.earned.text === "A$134.59" && sentAud.earned.currency === "aud",
                { us: sentUs?.earned ?? null, aud: sentAud?.earned ?? null },
              );
              check(
                `the phone adds the line up itself, each money by itself, and reads "${toms.phone.days}" and "${toms.phone.allTime}"`,
                inThree.usd === 3774 && inThree.aud > 13_459 && JSON.stringify(toms.view.total?.earned) === sums(inThree.usd, inThree.aud) && toms.phone.days.endsWith(`, ${both(inThree.usd, inThree.aud)} earned`) && toms.phone.allTime === toms.site.allTime && neverAdded(toms.phone.days + toms.phone.allTime, inThree.usd, inThree.aud) && neverAdded(toms.phone.days, usdAll, audAll),
                { wanted: both(inThree.usd, inThree.aud), earned: toms.view.total?.earned },
              );
              const bens = await linesFor(asBen);
              check(
                `Ben, with US dollars alone, reads what he always did: "${bens.site.days}" and "${bens.site.allTime}" on the website, "${bens.phone.days}" in the app`,
                bens.site.days === "This week: 1 call hosted, $75.78 earned" && bens.site.allTime === "All time: $75.78 earned" && bens.phone.days === "These 3 days: 1 call hosted, $75.78 earned" && bens.phone.allTime === "All time: $75.78 earned",
                { site: bens.site, phone: bens.phone },
              );
              check(
                "and his answer from the door is as it was before this part: the number alone for \"All time\", no text, no money named, on the calendar or on any call",
                isHome(bens.sent) && bens.sent.calendar.allTimeCents === 7578 && !("allTimeText" in bens.sent.calendar) && !("currency" in bens.sent.calendar) && bens.sent.calls.length === 1 && bens.sent.calls[0].earned?.cents === 7578 && !("currency" in (bens.sent.calls[0].earned ?? {})) && JSON.stringify(bens.handed) === JSON.stringify({ allTimeCents: 7578 }),
                { calendar: [bens.sent.calendar.allTimeCents, bens.sent.calendar.allTimeText ?? null, bens.sent.calendar.currency ?? null], earned: bens.sent.calls[0]?.earned ?? null },
              );

              // 3. Insights: the graph's 30 days end today, on Tom's own clock. What he earned in them, from the payments charged in them.
              const stamp = new Date();
              const zone = "Australia/Sydney";
              const days = graphMoments(stamp, zone);
              const onDays = all.filter((row) => row.payment.chargedAt !== null && row.payment.chargedAt.getTime() >= days.from.getTime() && row.payment.chargedAt.getTime() < days.before.getTime());
              const [usdDays, audDays] = [sumIn(onDays, "usd"), sumIn(onDays, "aud")];
              const earnedDays = await earnedOnDays(tom, days.from, days.before);
              const results = await postResultsFor(tom, zone, stamp);
              const earnedPart = results.totals.find((one) => one.kind === "earned");
              check(
                `Insights: over his graph Tom reads "${earnedPart?.amount} ${earnedPart?.word}": what the payments charged in those days come to, in each money by itself, US dollars first`,
                usdDays === 3774 && audDays > 13_459 && earnedDays.sums.length === 2 && earnedDays.sums.find((one) => one.currency === "usd")?.cents === usdDays && earnedDays.sums.find((one) => one.currency === "aud")?.cents === audDays && earnedPart?.amount === both(usdDays, audDays) && earnedPart.word === "earned" && earnedPart.value === usdDays && JSON.stringify(earnedPart.sums) === sums(usdDays, audDays) && neverAdded(earnedPart.amount, usdDays, audDays),
                { wanted: both(usdDays, audDays), days: earnedDays.sums, part: earnedPart ?? null },
              );
              // "a month" is what his members' months cost, before fees. He has two members: Sam, in his month of US$90.00
              // taken above, and Mia, in the month that followed her first one in section 9, at her price from before the
              // move (A$20.00 per 15 minutes and one hour: A$80.00).
              const membersSaid = (page: typeof results) => page.members.map((one) => `${one.amount} ${one.word}`).join(" · ");
              const running = await db.select({ customerId: schema.memberships.customerId, month: schema.membershipMonths }).from(schema.memberships).innerJoin(schema.membershipMonths, eq(schema.membershipMonths.id, schema.memberships.currentMonthId)).where(and(eq(schema.memberships.hostId, tom), eq(schema.memberships.status, "active")));
              const monthOfMember = (customerId: string) => running.find((one) => one.customerId === customerId)?.month;
              check(
                "Tom's members are Sam, whose month costs US$90.00, and Mia, whose month costs A$80.00",
                running.length === 2 && monthOfMember(sam)?.currency === "usd" && monthOfMember(sam)?.totalCents === 9000 && monthOfMember(mia)?.currency === "aud" && monthOfMember(mia)?.totalCents === 8000,
                running.map((one) => [one.customerId === sam ? "sam" : one.customerId === mia ? "mia" : one.customerId, one.month.currency, one.month.totalCents]),
              );
              const appScreen = await insightsFor({ id: tom, timeZone: zone, paused: false }, forApps, stamp);
              const aMonth = results.members.find((one) => one.kind === "aMonth");
              check(
                'over his graph the members are one count and two sums, by the money of each one\'s month: "2 members · $90.00 + A$80.00 a month", never $170.00',
                membersSaid(results) === "2 members · $90.00 + A$80.00 a month" && aMonth?.value === 9000 && JSON.stringify(aMonth.sums) === sums(9000, 8000) && neverAdded(membersSaid(results), 9000, 8000),
                membersSaid(results),
              );
              check(
                "under his graph the last two changes of his price are each written in the money they were in: A$130.00 → A$140.00 for 30 minutes from Sydney, $120.00 → $40.00 for 30 minutes from Budapest",
                results.prices.length === 2 && results.prices[0].line.endsWith(" · A$130.00 → A$140.00 for 30 minutes") && results.prices[1].line.endsWith(" · $120.00 → $40.00 for 30 minutes"),
                results.prices.map((one) => one.line),
              );
              // "People I talked with": what he earned from each, from that person's payments of those days.
              const customers = await insightsCustomersFor(tom, zone, stamp);
              const from = (customerId: string) => ({ usd: sumIn(onDays.filter((row) => row.customerId === customerId), "usd"), aud: sumIn(onDays.filter((row) => row.customerId === customerId), "aud") });
              const zoesRow = customers.find((one) => one.id === zoe);
              const others = customers.filter((one) => one.id !== zoe);
              check(
                `Zoe, who paid in both moneys, stands there with both: "${zoesRow?.earned} earned"`,
                JSON.stringify(from(zoe)) === JSON.stringify({ usd: 3774, aud: 13_459 }) && zoesRow?.earned === "$37.74 + A$134.59" && flat(zoesRow.earnedSaid) === "$37.74 + A$134.59 earned" && zoesRow.cents === 3774 && JSON.stringify(zoesRow.otherCents) === "[13459]",
                zoesRow ? { earned: zoesRow.earned, cents: zoesRow.cents, other: zoesRow.otherCents } : "no row",
              );
              check(
                "every other customer of his reads one amount, in Australian dollars: what their payments of those days come to",
                others.length >= 3 &&
                  others.every((one) => {
                    const wanted = from(one.id);
                    return wanted.usd === 0 && one.cents === 0 && (one.otherCents ?? [])[0] === wanted.aud && one.earned === (wanted.aud > 0 ? written(wanted.aud, "aud") : null);
                  }),
                others.map((one) => [one.name, one.earned, from(one.id).aud]),
              );
              const miaEarned = from(mia).aud;
              check(
                `the order "Most earned" goes by the money of his price today, with no exchange rate: Zoe stands first with her $37.74, before Mia, from whom he earned ${written(miaEarned, "aud")}, more cents than Zoe's two amounts together; after Zoe the others by their Australian dollars, the largest first`,
                customers[0]?.id === zoe && miaEarned > 3774 + 13_459 && customers.findIndex((one) => one.id === mia) > 0 && others.every((one, at) => at === 0 || (others[at - 1].otherCents?.[0] ?? 0) >= (one.otherCents?.[0] ?? 0)),
                customers.map((one) => [one.name, one.cents, one.otherCents ?? []]),
              );
              const lineForApps = [...results.totals, ...(forApps.memberships !== "off" ? results.members : [])].map((one) => `${one.amount} ${one.word}`);
              const appEarned = appScreen.graph?.totals?.find((one) => one.word === "earned");
              check(
                "the phone apps' Insights screen is sent the same: the line over the graph with both amounts written by the server, the two price changes, and the customers in the server's order with Zoe's two amounts",
                appEarned?.amount === both(usdDays, audDays) &&
                  flat(appEarned.said) === `${both(usdDays, audDays)} earned` &&
                  JSON.stringify(appScreen.graph?.totals?.map((one) => `${one.amount} ${one.word}`)) === JSON.stringify(lineForApps) &&
                  JSON.stringify(appScreen.graph?.prices.map((one) => one.line)) === JSON.stringify(results.prices.map((one) => one.line)) &&
                  JSON.stringify(appScreen.customers?.rows.map((one) => one.earned)) === JSON.stringify(customers.map((one) => one.earned)) &&
                  appScreen.customers?.rows[0].earned === "$37.74 + A$134.59" &&
                  flat(appScreen.customers.rows[0].earnedSaid) === "$37.74 + A$134.59 earned",
                { line: appScreen.graph?.totals?.map((one) => `${one.amount} ${one.word}`), wanted: lineForApps, first: appScreen.customers?.rows[0]?.earned ?? null },
              );
              // (The apps show memberships only while their own switch is on. As the door answers with it on:)
              const withMembers = await insightsFor({ id: tom, timeZone: zone, paused: false }, { ...forApps, memberships: "on" }, stamp);
              const appMonth = withMembers.graph?.totals?.find((one) => one.word === "a month");
              check(
                'and with memberships on for the apps, the line ends with his members as on the website: "2 members" and "$90.00 + A$80.00 a month"',
                JSON.stringify(withMembers.graph?.totals?.map((one) => `${one.amount} ${one.word}`)) === JSON.stringify([...results.totals.map((one) => `${one.amount} ${one.word}`), "2 members", "$90.00 + A$80.00 a month"]) && appMonth?.amount === "$90.00 + A$80.00" && flat(appMonth.said) === "$90.00 + A$80.00 a month",
                withMembers.graph?.totals?.map((one) => flat(one.said)),
              );
              const bensResults = await postResultsFor(ben, "America/Chicago", stamp);
              const bensCustomers = await insightsCustomersFor(ben, "America/Chicago", stamp);
              const bensEarned = bensResults.totals.find((one) => one.kind === "earned");
              check(
                'Ben\'s Insights read as they always did: "30 minutes talked · $75.78 earned", and Mia with "$75.78"',
                bensResults.totals.map((one) => `${one.amount} ${one.word}`).join(" · ") === "30 minutes talked · $75.78 earned" && bensEarned?.value === 7578 && JSON.stringify(bensEarned.sums) === sums(7578, 0) && bensCustomers.length === 1 && bensCustomers[0].id === mia && bensCustomers[0].earned === "$75.78" && bensCustomers[0].cents === 7578 && !("otherCents" in bensCustomers[0]),
                { line: bensResults.totals.map((one) => `${one.amount} ${one.word}`), customers: bensCustomers.map((one) => [one.name, one.earned, one.cents]) },
              );

              // 4. What a customer paid him, on the page about that person and in the phone apps.
              const people = words("en", "people");
              const paidBy = async (hostId: string, customerId: string, name: string) => {
                const paid = await paidTo(hostId, customerId);
                return { paid: JSON.stringify(paid), page: paid.length > 0 ? paidSaid(people, name, paid, "en") : null, app: (await callNotesFor(hostId, customerId, new Date(), name, "en"))?.paid ?? null };
              };
              const zoePaid = await paidBy(tom, zoe, "zoe");
              check(
                `Zoe paid Tom $40.00 and A$140.00, each by itself: her page says "${zoePaid.page}", and the app is sent the same sentence`,
                zoePaid.paid === sums(4000, 14_000) && zoePaid.page === "zoe supported me with $40.00 + A$140.00 in total" && zoePaid.app === zoePaid.page,
                zoePaid,
              );
              const samPaid = await paidBy(tom, sam, "sam");
              check(
                `Sam paid a month of US$90.00, and in Australian dollars A$220.00: the A$10.00 that went back to him is taken off his Australian dollars alone: "${samPaid.page}"`,
                samPaid.paid === sums(9000, 22_000) && samPaid.page === "sam supported me with $90.00 + A$220.00 in total" && samPaid.app === samPaid.page,
                samPaid,
              );
              const miaPaid = await paidBy(tom, mia, "mia");
              check(
                `Mia paid in Australian dollars alone (her call A$140.00, her month A$80.00, her tip A$10.00), and reads one amount in that money: "${miaPaid.page}"`,
                miaPaid.paid === sums(0, 23_000) && miaPaid.page === "mia supported me with A$230.00 in total" && miaPaid.app === miaPaid.page,
                miaPaid,
              );
              const bensMia = await paidBy(ben, mia, "mia");
              check(`and what Mia paid Ben, in US dollars, reads as it always did: "${bensMia.page}"`, bensMia.paid === sums(8000, 0) && bensMia.page === "mia supported me with $80.00 in total" && bensMia.app === bensMia.page, bensMia);

              // 5. The year's summary: a statement for each money, and a file with a part for each.
              const year = new Date().getUTCFullYear();
              const statements = await statementsFor(tom, year);
              const usd = statements.find((one) => one.currency === "usd")?.statement;
              const aud = statements.find((one) => one.currency === "aud")?.statement;
              const addUp = (statement: NonNullable<typeof usd>) => COLUMNS.every(({ key }) => statement.months.reduce((sum, month) => sum + month[key], 0) === statement.total[key]);
              // What his customers paid in Australian dollars, and what went back to them, from the payments themselves:
              // his calls paid by card, his members' months and his tips.
              const audCards = all.filter((row) => row.currency === "aud" && row.payment.kind === "card" && row.payment.callId !== null);
              const audMonths = (await db.select({ month: schema.membershipMonths }).from(schema.membershipMonths).innerJoin(schema.memberships, eq(schema.memberships.id, schema.membershipMonths.membershipId)).where(and(eq(schema.memberships.hostId, tom), eq(schema.membershipMonths.currency, "aud")))).map((row) => row.month);
              const audTips = (await db.select({ tip: schema.contributionPayments }).from(schema.contributionPayments).innerJoin(schema.contributions, eq(schema.contributions.id, schema.contributionPayments.contributionId)).where(and(eq(schema.contributions.hostId, tom), eq(schema.contributionPayments.currency, "aud")))).map((row) => row.tip);
              const audPaid = audCards.reduce((sum, row) => sum + (row.payment.chargedCents ?? 0), 0) + audMonths.reduce((sum, month) => sum + (month.takenCents ?? 0), 0) + audTips.reduce((sum, tip) => sum + (tip.takenCents ?? 0), 0);
              const audBack = audCards.reduce((sum, row) => sum + row.payment.refundedCents, 0) + audMonths.reduce((sum, month) => sum + month.paidBackCents, 0) + audTips.reduce((sum, tip) => sum + tip.refundedCents, 0);
              check(
                "the year's summary is two statements, US dollars first, and in each the twelve months add up to that statement's own year, column by column",
                statements.length === 2 && statements[0].currency === "usd" && statements[1].currency === "aud" && usd !== undefined && aud !== undefined && addUp(usd) && addUp(aud),
                statements.map((one) => [one.currency, one.statement.total.paidCents]),
              );
              check(
                "the one in US dollars holds Zoe's call and Sam's month and nothing else: $130.00 paid ($40.00 for a call, $90.00 for a membership month), fees of $2.26, his share $37.74",
                usd?.total.paidCents === 13_000 && usd.paidBy.call === 4000 && usd.paidBy.membership === 9000 && usd.paidBy.tip === 0 && usd.total.givenBackCents === 0 && usd.total.feesCents === 226 && usd.total.shareCents === 3774,
                usd?.total ?? "no statement in US dollars",
              );
              check(
                `the one in Australian dollars holds what was paid in them, ${written(audPaid, "aud")}, and what went back, ${written(audBack, "aud")}: the sums of those payments, with nothing of the US dollars in them`,
                audPaid > 0 && audBack >= 1000 && aud?.total.paidCents === audPaid && aud.total.givenBackCents === audBack && aud.paidBy.call + aud.paidBy.membership + aud.paidBy.tip + aud.paidBy.contribution === audPaid,
                aud ? { paid: aud.total.paidCents, back: aud.total.givenBackCents, by: aud.paidBy } : "no statement in Australian dollars",
              );
              const file = statementsCsv(statements, STATEMENT_WORDS, "en");
              const fileLines = file.split("\r\n");
              // A part is what the file of one statement always held after its first line.
              const partOf = (statement: NonNullable<typeof usd>) => statementCsv(statement, STATEMENT_WORDS, "en").split("\r\n").slice(1, -1);
              const firstLine = `"${STATEMENT_WORDS.fileNoteMoney.replaceAll("{app}", APP_NAME).replaceAll("{year}", String(year))}"`;
              check(
                "his file has a part for each money, under a line that holds \"USD\" and one that holds \"AUD\" and nothing else; each part is the file its statement would be alone, and no cell is the two moneys added together",
                usd !== undefined && aud !== undefined && file === [fileLines[0], "USD", ...partOf(usd), "", "AUD", ...partOf(aud), ""].join("\r\n") && fileLines.filter((line) => /^[A-Z]{3}$/.test(line)).join() === "USD,AUD" && file.includes(`Year ${year},130.00,`) && file.includes(`Year ${year},${plainDollars(audPaid)},`) && !file.includes(plainDollars(13_000 + audPaid)),
                fileLines.filter((line) => /^[A-Z]{3}$/.test(line) || line.startsWith("Year ")),
              );
              check(
                "the file's first line names no money: \"Each part's amounts are in the currency named on the line above it.\" stands where \"US dollars.\" stood",
                fileLines[0] === firstLine && fileLines[0].includes(" Not a tax form. Each part's amounts are in the currency named on the line above it. Counted by ") && !fileLines[0].includes("US dollars") && STATEMENT_WORDS.fileNoteMoney === STATEMENT_WORDS.fileNote.replace("US dollars.", "Each part's amounts are in the currency named on the line above it."),
                fileLines[0],
              );
              const bensStatements = await statementsFor(ben, year);
              const bensFile = statementsCsv(bensStatements, STATEMENT_WORDS, "en");
              const bensOld = statementCsv(await statementFor(ben, year), STATEMENT_WORDS, "en");
              check(
                "Ben's file, with US dollars alone, is byte for byte the file of his one statement as it always was: \"US dollars.\" in its first line, no line that names a money, $80.00 paid, the fee $4.22, his share $75.78",
                bensStatements.length === 1 && bensStatements[0].currency === "usd" && bensFile === bensOld && bensFile.split("\r\n")[0] === `"${STATEMENT_WORDS.fileNote.replaceAll("{app}", APP_NAME).replaceAll("{year}", String(year))}"` && bensFile.includes(" Not a tax form. US dollars. Counted by ") && !bensFile.split("\r\n").some((line) => /^[A-Z]{3}$/.test(line)) && bensFile.includes(`\r\nYear ${year},80.00,0.00,0.00,4.22,0.00,75.78,0.00,0.00,0.00\r\n`),
                bensFile.split("\r\n").filter((line) => line.startsWith("Year ")),
              );

              // 6. Before an account is deleted, more than a year on: every share has had its time by then.
              const far = new Date(Date.now() + 400 * DAY);
              const unsent = await unsentEarnings(far, tom);
              const side = (ready: boolean, currency: string) => unsent.filter((one) => (one.heldBack === null) === ready && one.payment.currency === currency).reduce((sum, one) => sum + one.shareCents, 0);
              // (From the payments themselves: a share is not collected while its sending is "not due" or "due".)
              const left = all.filter((row) => row.payment.transferStatus === "not_due" || row.payment.transferStatus === "due");
              // (A side with nothing reads as nothing in the money that stands first of all his amounts.)
              const nothing = written(0, side(true, "usd") > 0 ? "usd" : side(true, "aud") > 0 ? "aud" : side(false, "usd") > 0 ? "usd" : "aud");
              const wantedSentence = `Earnings you have not collected: ${both(side(true, "usd"), side(true, "aud")) || nothing} ready and ${both(side(false, "usd"), side(false, "aud")) || nothing} not ready yet. Collect what is ready first, under "Earnings". What you leave is sent to your payout account at Stripe by itself once it is ready, less the usual payout fee for each send. An amount no larger than the fee is sent whole.`;
              const what = await whatDeletingDoes(tom, far);
              const { said: deleteSaid } = deleteSaidIn("en");
              const sentence = earningsSentence(what, deleteSaid);
              check(
                "what Tom has not collected, from his payments: his $37.74 and his Australian dollars, each total by itself and US dollars first, with both moneys among what is ready",
                side(true, "usd") + side(false, "usd") === 3774 && sumIn(left, "usd") === 3774 && side(true, "aud") + side(false, "aud") === sumIn(left, "aud") && side(true, "usd") > 0 && side(true, "aud") > 0 && JSON.stringify(what.host?.ready) === sums(side(true, "usd"), side(true, "aud")) && JSON.stringify(what.host?.waiting) === sums(side(false, "usd"), side(false, "aud")) && what.host?.otherMoney === true,
                { ready: what.host?.ready, waiting: what.host?.waiting, left: [sumIn(left, "usd"), sumIn(left, "aud")], payoutReady: what.host?.payoutReady },
              );
              check(
                `before deleting his account Tom reads: "${sentence}": both moneys, and the payout fee named without "25 cents"`,
                sentence === wantedSentence && !sentence.includes("25 cents") && neverAdded(sentence, side(true, "usd"), side(true, "aud")) && (await deleteAccountFor({ id: tom, twoFactorEnabled: false }, "en", far)).earnings === sentence,
                { wanted: wantedSentence },
              );
              const bensWhat = await whatDeletingDoes(ben, far);
              const bensSentence = earningsSentence(bensWhat, deleteSaid);
              check(
                "Ben reads the sentence as it always was, to the letter, with its 25 cents; the app is sent the same",
                bensSentence === 'Earnings you have not collected: $75.78 ready and $0.00 not ready yet. Collect what is ready first, under "Earnings". What you leave is sent to your payout account at Stripe by itself once it is ready, less the usual payout fee of 25 cents for each send. 25 cents or less is sent whole.' && bensWhat.host?.otherMoney === false && (await deleteAccountFor({ id: ben, twoFactorEnabled: false }, "en", far)).earnings === bensSentence,
                bensSentence ?? "no sentence",
              );
              // (The email at the lock itself needs a signed-in person's press: here only its two wordings, as the writer gives them.)
              const mail = (otherMoney: boolean) => deletedEmail({ name: "Tom", reference: tom, supportEmail: "support@example.test", photoDeleted: false, host: true, otherMoney }).text;
              check(
                "the email of a deleted account has the same two wordings: for a host with another money the charge without a figure, for US dollars alone the 25 cents as before",
                mail(true).includes("less the usual payout fee for each send. An amount no larger than the fee is sent whole.") && !mail(true).includes("25 cents") && mail(false).includes("less the usual payout fee of 25 cents for each send. 25 cents or less is sent whole."),
              );

              // 7. The founder's page about the person: "Not collected".
              const tomsFacts = await personFacts(tom, far);
              const bensFacts = await personFacts(ben, far);
              check(
                `the founder reads "Not collected: ${tomsFacts?.host?.notCollected}" for Tom, both moneys, and "${bensFacts?.host?.notCollected}" for Ben`,
                tomsFacts?.host?.notCollected === both(sumIn(left, "usd"), sumIn(left, "aud")) && sumIn(left, "aud") > 0 && neverAdded(tomsFacts.host.notCollected, sumIn(left, "usd"), sumIn(left, "aud")) && bensFacts?.host?.notCollected === "$75.78",
                { wanted: both(sumIn(left, "usd"), sumIn(left, "aud")) },
              );

              // 8. The pages themselves, read from the running website as Tom and as Ben would get them. Only with
              // "--app=" and the address of a website that runs on this same database. Pretended: a sign-in for each,
              // written straight into the database (as scripts/phone-probe.ts writes one) with the cookie the website
              // would have set for it, and the general terms of today on their line.
              const website = process.argv.find((arg) => arg.startsWith("--app="))?.slice("--app=".length).replace(/\/$/, "");
              if (!website) console.log("        (the pages themselves are not read: no --app= address was given)");
              else {
                // (The website signs the cookie of a sign-in with its own secret, from .env.local: without it no page can be read.)
                const secret = process.env.BETTER_AUTH_SECRET;
                const signedIn: string[] = [];
                const pageAs = async (userId: string, path: string) => {
                  if (!secret) return { status: 0, text: "", to: "BETTER_AUTH_SECRET is not set: no page can be read" };
                  const token = `occ-${randomUUID()}`;
                  await db.insert(schema.session).values({ id: `occ-${randomUUID()}`, token, userId, expiresAt: new Date(Date.now() + 60 * MIN) });
                  signedIn.push(token);
                  const signed = `${token}.${createHmac("sha256", secret).update(token).digest("base64")}`;
                  const reply = await fetch(`${website}${path}`, { headers: { cookie: `better-auth.session_token=${encodeURIComponent(signed)}` }, redirect: "manual" });
                  return { status: reply.status, text: await reply.text(), to: reply.headers.get("location") };
                };
                try {
                  await db.update(schema.user).set({ termsVersion: termsNow }).where(inArray(schema.user.id, [tom, ben]));
                  const tomsPage = await pageAs(tom, `/host/statement?year=${year}`);
                  const totals = (text: string) => [...text.matchAll(/data-total="paidCents"[^>]*>(?:<!-- -->)?([^<]*)/g)].map((found) => found[1]);
                  check(
                    "the page of the year's summary, as Tom gets it: a table under \"USD\" and one under \"AUD\", each with its own year's total, and the box says \"Each amount is in the currency shown with it.\"",
                    tomsPage.status === 200 && tomsPage.text.indexOf('data-statement-money="usd"') > 0 && tomsPage.text.indexOf('data-statement-money="aud"') > tomsPage.text.indexOf('data-statement-money="usd"') && totals(tomsPage.text).join() === [written(13_000), written(audPaid, "aud")].join() && tomsPage.text.includes("Each amount is in the currency shown with it.") && !tomsPage.text.includes("All amounts are in US dollars."),
                    { status: tomsPage.status, to: tomsPage.to, totals: totals(tomsPage.text) },
                  );
                  const tomsFile = await pageAs(tom, `/host/statement/csv?year=${year}`);
                  check("the file he downloads is that file, byte for byte", tomsFile.status === 200 && tomsFile.text === file, { status: tomsFile.status, to: tomsFile.to, length: [tomsFile.text.length, file.length] });
                  const zoesPage = await pageAs(tom, `/contacts/${zoe}`);
                  check(
                    "the page about Zoe says \"zoe supported me with $40.00 + A$140.00 in total\", and its mark for the checks holds each sum with its money",
                    zoesPage.status === 200 && zoesPage.text.includes("zoe supported me with $40.00 + A$140.00 in total") && zoesPage.text.includes('data-paid="4000 usd + 14000 aud"'),
                    { status: zoesPage.status, to: zoesPage.to, mark: zoesPage.text.match(/data-paid="[^"]*"/)?.[0] ?? null },
                  );
                  const bensPage = await pageAs(ben, `/host/statement?year=${year}`);
                  const bensDownload = await pageAs(ben, `/host/statement/csv?year=${year}`);
                  const miasPage = await pageAs(ben, `/contacts/${mia}`);
                  check(
                    "Ben gets what he always got: one table with no money over it and \"All amounts are in US dollars.\", his old file byte for byte, and on the page about Mia \"$80.00\" with the cents alone as the mark",
                    bensPage.status === 200 && !bensPage.text.includes("data-statement-money") && totals(bensPage.text).join() === "$80.00" && bensPage.text.includes("All amounts are in US dollars.") && bensDownload.status === 200 && bensDownload.text === bensOld && miasPage.status === 200 && miasPage.text.includes("mia supported me with $80.00 in total") && miasPage.text.includes('data-paid="8000"'),
                    { statuses: [bensPage.status, bensDownload.status, miasPage.status], to: [bensPage.to, bensDownload.to, miasPage.to], totals: totals(bensPage.text), mark: miasPage.text.match(/data-paid="[^"]*"/)?.[0] ?? null },
                  );
                } finally {
                  if (signedIn.length > 0) await db.delete(schema.session).where(inArray(schema.session.token, signedIn));
                  await db.update(schema.user).set({ termsVersion: TERMS_VERSION }).where(inArray(schema.user.id, [tom, ben]));
                }
              }
            }
          }
        }
        console.log("\n15b. The last words after Tom's move, when he has both moneys (part 14)");
        {
          const { EARNINGS_TERMS } = await import("../src/lib/payments/earnings-box-words");
          const { unsentEarnings } = await import("../src/lib/payments/collect");
          const { queueCanResumeEmail, queueHostTakesCallsAgainEmail } = await import("../src/lib/membership/emails");
          const { MEMBERSHIP_EMAIL_TERMS } = await import("../src/lib/membership/email-sentences");
          const { MEMBER_TERMS } = await import("../src/lib/membership/member-sentences");
          const { DISPUTE_TERMS } = await import("../src/lib/disputes/page-words");
          const { DISPUTE_EMAIL_TERMS } = await import("../src/lib/disputes/email-words");
          const { disputeSaidIn } = await import("../src/lib/disputes/page-said");
          const { planFor } = await import("../src/lib/disputes/rules");
          const { bankInOtherMoney } = await import("../src/lib/disputes/takeback-rules");
          const { aboutOwner, ownerOf, tellAll } = await import("../src/lib/disputes/record");
          const { disputeFor } = await import("../src/lib/app-door/disputes");
          const { moneyText: written } = await import("../src/lib/home/money");
          const D = schema.disputes;
          const oneMoney = [EARNINGS_TERMS.rulesAbroad, EARNINGS_TERMS.rulesOwnAccount, EARNINGS_TERMS.rulesOwnMoney, ...Object.values(EARNINGS_TERMS.afterAbroad), ...Object.values(EARNINGS_TERMS.afterOwnAccount)];

          // d. Tom's earnings are in both moneys now: nothing over them names one money. Ben, with US dollars alone,
          // reads what he always read, to the letter.
          const waitingMoneys = [...new Set((await unsentEarnings(new Date(), tom)).map((share) => share.payment.currency))].sort();
          const tomsScreen = await earningsFor({ id: tom, timeZone: "Europe/Budapest" }, undefined, new Date());
          const tomsSaid = [...(tomsScreen.box?.rules ?? []), tomsScreen.box?.after ?? ""];
          check(
            "d. Tom's earnings that are not collected yet are in Australian dollars and in US dollars, and the app's earnings screen has no sentence over them that names one money",
            waitingMoneys.join() === "aud,usd" && oneMoney.every((sentence) => !tomsSaid.includes(sentence)) && !tomsSaid.some((sentence) => /in US dollars|your own money/.test(sentence)),
            { moneys: waitingMoneys, rules: tomsScreen.box?.rules, after: tomsScreen.box?.after ?? null },
          );
          const bensScreen = await earningsFor({ id: ben, timeZone: "America/Chicago" }, undefined, new Date());
          const bensRules = "Your earnings are counted in US dollars. When you collect, Stripe turns them into your own money at its exchange rate of that moment, and pays your bank. What that exchange costs is in Stripe's rate.";
          // (Ben has never been paid: the sentence for a very first payment, plans/209, part A.)
          const bensAfter = "The amounts here are in US dollars, as we send them. Stripe turns them into your own money and pays your bank. Your very first payment typically takes 7 to 14 days. After that, 1 to 4 business days. Your Stripe dashboard shows what arrived and when it is paid.";
          check(
            "Ben, in Hungary with US dollars alone, reads his sentences to the letter: that his earnings are counted in US dollars, and that the amounts are in US dollars as we send them",
            bensRules === EARNINGS_TERMS.rulesAbroad && bensAfter === EARNINGS_TERMS.afterAbroad.first && (bensScreen.box?.rules ?? []).includes(bensRules) && bensScreen.box?.after === bensAfter,
            { rules: bensScreen.box?.rules, after: bensScreen.box?.after ?? null },
          );
          if (canRead) {
            const [tomsPage, bensPage] = await welcomed([tom, ben], async () => [await pageFor(tom, "/host"), await pageFor(ben, "/host")]);
            check(
              "the Hosting page, as the website gives it to each: Tom's has none of the sentences that name one money, Ben's has his two",
              tomsPage.status === 200 && oneMoney.every((sentence) => !tomsPage.said.includes(sentence)) && bensPage.status === 200 && bensPage.said.includes(bensRules) && bensPage.said.includes(bensAfter),
              { statuses: [tomsPage.status, bensPage.status], to: [tomsPage.to, bensPage.to], toms: oneMoney.map((sentence) => tomsPage.said.includes(sentence)), bens: [bensPage.said.includes(bensRules), bensPage.said.includes(bensAfter)] },
            );
            // e, once more. Tom's price is in US dollars now, and he was paid in Australian dollars: his old copy is still asked to update.
            const [tomsOld, tomsOpening, tomsNew] = await welcomed([tom], async () => [await asApp(tom, "/api/app/hosting/earnings", "ios 1.1.0"), await asApp(tom, "/api/app/start", "ios 1.1.0"), await asApp(tom, "/api/app/hosting/earnings", "ios 1.2.0")]);
            check(
              "e. Tom's price is in US dollars now, but he was paid in Australian dollars: \"ios 1.1.0\" is still refused with 426 \"update_needed\" and told to update at its opening, and \"ios 1.2.0\" gets his earnings",
              (await profileOf(tom)).priceCurrency === "usd" && tomsOld.status === 426 && tomsOld.code === "update_needed" && tomsOpening.status === 200 && tomsOpening.json?.updateNeeded === true && tomsNew.status === 200,
              { old: [tomsOld.status, tomsOld.code], opening: [tomsOpening.status, tomsOpening.json?.updateNeeded], knows: tomsNew.status },
            );
          }

          // b. "You can resume". Mia agreed to Tom's membership in Australian dollars, and his membership of today is in
          // US dollars: she comes back only as someone who joins, and her two emails say so. Sam resumed in US dollars
          // (section 13): for him the old sentence stands. Pretended: the two emails are written by calling their own
          // writers for the real memberships (the pause of an account or of a host's calls, and its end, is not played).
          const [miasMembership] = await db.select().from(schema.memberships).where(and(eq(schema.memberships.hostId, tom), eq(schema.memberships.customerId, mia)));
          const [samsMembership] = await db.select().from(schema.memberships).where(eq(schema.memberships.id, joined.membershipId));
          const newestAgreed = async (membershipId: string) => (await db.select().from(schema.membershipAgreements).where(eq(schema.membershipAgreements.membershipId, membershipId))).sort((a, b) => b.at.getTime() - a.at.getTime())[0];
          const offerNow = await membershipOfferOf(tom);
          const at = new Date();
          if (miasMembership && samsMembership) {
            await db.transaction(async (tx) => {
              for (const one of [miasMembership, samsMembership]) {
                await queueCanResumeEmail(tx, one, at);
                await queueHostTakesCallsAgainEmail(tx, one, at);
              }
            });
          }
          const resumeMails = async (membershipId: string | undefined) => [await emailOf(`membership-can-resume:${membershipId}:${at.getTime()}`), await emailOf(`membership-host-takes-calls-again:${membershipId}:${at.getTime()}`)];
          const anew = MEMBERSHIP_EMAIL_TERMS.canResumeHowAnew.replaceAll("{host}", "Tom of the check");
          const asBefore = "Your membership is still paused, and no new month starts until you resume it yourself. When you resume, a new month starts, with the time you had, at the price you had (or at Tom of the check's member price of that day, if that is lower). If resuming is not possible at that moment (the host's hours may be full, say), the page tells you why.";
          const toMia = await resumeMails(miasMembership?.id);
          const toSam = await resumeMails(samsMembership?.id);
          check(
            "b. Mia agreed in Australian dollars and Tom's membership of today is in US dollars: both \"you can resume\" emails to her say \"When you resume, you get Tom of the check's membership as it is then.\", and neither says \"price you had\"",
            offerNow.on && offerNow.currency === "usd" && (await newestAgreed(miasMembership?.id ?? "")).currency === "aud" && toMia.every((mail) => mail?.to === `${mia}@example.test` && mail.text.includes(anew) && mail.text.includes("When you resume, you get Tom of the check's membership as it is then.") && !mail.text.includes("price you had") && !mail.text.includes("time you had")),
            { offer: [offerNow.on, offerNow.currency], mails: toMia.map((mail) => mail?.text.slice(0, 420) ?? "no email") },
          );
          check(
            "Sam, who resumed in US dollars, reads the old paragraph in both, to the letter: \"with the time you had, at the price you had (or at Tom of the check's member price of that day, if that is lower)\"",
            (await newestAgreed(samsMembership?.id ?? "")).currency === "usd" && asBefore === MEMBERSHIP_EMAIL_TERMS.canResumeHow.replaceAll("{host}", "Tom of the check") && toSam.every((mail) => mail?.to === `${sam}@example.test` && mail.text.includes(asBefore) && !mail.text.includes(anew)),
            { mails: toSam.map((mail) => mail?.text.slice(0, 420) ?? "no email") },
          );
          // The member's page. The one moment at which it says that the host switched the membership off during a month
          // that runs was in section 13, for Sam (his month in Australian dollars ran when Tom's membership came back
          // in US dollars; Mia had no running month then): what the app's door handed over and the website's page were
          // kept there, and are judged here.
          const cut = MEMBER_TERMS.offerSwitchedOffAnew.replaceAll("{host}", "Tom of the check");
          check(
            "the member's page, kept in section 13 while Sam's month ran: the app's door hands over \"Tom of the check switched the membership off during this month, so it does not renew.\" and stops there, and nothing on the screen says \"Keep my membership\"",
            cut === "Tom of the check switched the membership off during this month, so it does not renew." && switchedOffSeen !== null && switchedOffSeen.door.includes(cut) && !switchedOffSeen.whole.includes("Keep my membership") && !switchedOffSeen.whole.includes("Once it is on again"),
            { door: switchedOffSeen?.door ?? "not kept" },
          );
          if (canRead)
            check(
              "and the website's page, as Sam got it then, says that same sentence and no \"Keep my membership\"",
              switchedOffSeen?.page?.status === 200 && switchedOffSeen.page.said.includes(cut) && !switchedOffSeen.page.said.includes("Keep my membership") && !switchedOffSeen.page.said.includes("Once it is on again"),
              { status: switchedOffSeen?.page?.status ?? "not kept", cut: switchedOffSeen?.page?.said.includes(cut) ?? false },
            );

          // c. Bank disputes. Pretended: each dispute is a row written as the website's record would hold it (as
          // scripts/app-disputes-check.ts writes one), on a real payment of this run. What the host reads is then asked
          // of the code that writes it: the page's words, the app's door, her email (by the step that tells everyone
          // about a dispute), and the page itself as the running website gives it to Tom.
          const [usPayment] = (await db.select({ payment: schema.payments }).from(schema.payments).innerJoin(schema.calls, eq(schema.calls.id, schema.payments.callId)).where(and(eq(schema.calls.hostId, tom), eq(schema.calls.customerId, zoe), eq(schema.payments.currency, "usd"), eq(schema.payments.status, "charged")))).map((row) => row.payment);
          const disputesMade: string[] = [];
          const disputeOn = async (paymentId: string, customerId: string, values: Partial<typeof D.$inferInsert>) => {
            const id = `du_occ${RUN}${disputesMade.length}`;
            const openedAt = new Date(Math.floor((Date.now() - 2 * DAY) / 1000) * 1000 - disputesMade.length * MIN);
            disputesMade.push(id);
            await db.insert(D).values({ id, paymentId, hostId: tom, customerId, amountCents: 14_000, currency: "aud", reason: "fraudulent", stage: "chargeback", status: "needs_response", openedAt, dueBy: new Date(Date.now() + 9 * DAY), stageBeganAt: openedAt, askUntil: new Date(Math.floor((Date.now() + 20 * 60 * MIN) / 1000) * 1000), ...values });
            return id;
          };
          const disputeNow = async (id: string) => (await db.select().from(D).where(eq(D.id, id)))[0];
          /** Everything Tom reads about one dispute at this moment: the page's paragraphs, the app's screen, the website's page, and (after `event`) his email. */
          const read = async (id: string, payment: { currency: string }, event?: { began: true } | { ended: "lost" }) => {
            const dispute = await disputeNow(id);
            const amount = written(dispute.amountCents, dispute.currency);
            const means = disputeSaidIn("en").means(dispute, planFor(dispute), amount, bankInOtherMoney(dispute, payment)).map((line) => line.sentence);
            const door = await disputeFor({ id: tom, timeZone: "Europe/Budapest" }, id, "en", new Date());
            const about = await aboutOwner(db, ownerOf(dispute));
            if (event && about) await db.transaction((tx) => tellAll(tx, about, dispute, event));
            const mail = event ? await emailOf(`dispute:${id}:${"began" in event ? `${dispute.stage}:began` : "ended:lost"}:host:${tom}`) : undefined;
            const everyMail = event ? await db.select({ key: schema.emailOutbox.dedupeKey, text: schema.emailOutbox.body }).from(schema.emailOutbox).where(like(schema.emailOutbox.dedupeKey, `dispute:${id}:%`)) : [];
            const page = canRead ? await welcomed([tom], () => pageFor(tom, `/disputes/${id}`)) : null;
            return { dispute, amount, means, door, screen: allWords(door), mail, everyMail, page };
          };
          try {
            if (sams && usPayment) {
              const networkOwn = DISPUTE_TERMS.means.networkOtherMoney.replaceAll("{app}", appName);
              const networkUsd = `This is a dispute about the card network's own rules. Fighting one costs ${appName} 500 dollars each time, so ${appName} does not fight one of this size by itself.`;
              // A dispute about the card network's rules ("compliance") over Sam's call, paid in Australian dollars.
              const inAud = await read(await disputeOn(sams.paymentId, sam, { compliance: true, askUntil: null }), { currency: "aud" }, { began: true });
              check(
                `c. a dispute about the card network's rules over a payment in Australian dollars: the page's words, the app's screen and Tom's email say "${networkOwn}", and none of them the sentence about 500 dollars`,
                networkOwn.startsWith("This is a dispute about the card network's own rules.") && networkOwn.includes("US dollars") && !networkOwn.includes("500") && inAud.means.includes(networkOwn) && inAud.screen.includes(networkOwn) && inAud.mail?.to === `${tom}@example.test` && inAud.mail.text.includes(networkOwn) && [inAud.means.join(" "), inAud.screen, inAud.mail.text].every((said) => !said.includes("500 dollars")),
                { plan: planFor(inAud.dispute), means: inAud.means, mail: inAud.mail?.text.slice(0, 500) ?? "no email" },
              );
              // The same over Zoe's call of section 14, paid in US dollars: $40.00, far under the founder's line.
              const inUsd = await read(await disputeOn(usPayment.id, zoe, { compliance: true, askUntil: null, amountCents: 4000, currency: "usd" }), { currency: "usd" }, { began: true });
              check(
                "over a payment in US dollars all three say the old sentence, to the letter: fighting one costs 500 dollars each time, so one of this size is not fought",
                networkUsd === DISPUTE_TERMS.means.network.replaceAll("{app}", appName) && inUsd.means.includes(networkUsd) && inUsd.screen.includes(networkUsd) && Boolean(inUsd.mail?.text.includes(networkUsd)) && [inUsd.means.join(" "), inUsd.screen, inUsd.mail?.text ?? ""].every((said) => !said.includes(networkOwn)),
                { plan: planFor(inUsd.dispute), means: inUsd.means, mail: inUsd.mail?.text.slice(0, 500) ?? "no email" },
              );
              if (canRead)
                check(
                  "and the two pages themselves, as the website gives them to Tom, say each its own sentence",
                  inAud.page?.status === 200 && inAud.page.said.includes(networkOwn) && !inAud.page.said.includes("500 dollars") && inUsd.page?.status === 200 && inUsd.page.said.includes(networkUsd) && !inUsd.page.said.includes(networkOwn),
                  { statuses: [inAud.page?.status, inUsd.page?.status], to: [inAud.page?.to, inUsd.page?.to] },
                );
            } else check("c. Sam's payment in Australian dollars and Zoe's in US dollars are there for the disputes", false, { sams: Boolean(sams), us: Boolean(usPayment) });

            // A dispute over Mia's call, paid in Australian dollars, whose figure from the bank is in US dollars
            // ($91.00): the app works out no amount of its own, and promises no 14 days anywhere Tom reads.
            if (mias) {
              const bankId = await disputeOn(mias.paymentId, mia, { amountCents: 9100, currency: "usd" });
              const waiting = await read(bankId, { currency: "aud" }, { began: true });
              const giveBack = waiting.door?.choose?.options.find((option) => option.choice === "give_back")?.words ?? "";
              const giveBackOther = DISPUTE_TERMS.giveBackWordsBankOtherMoney.replaceAll("{app}", appName).replaceAll("{amount}", "$91.00");
              check(
                "a dispute whose figure from the bank ($91.00) is in another money than the payment (Australian dollars), while Tom can still choose: what giving back means says \"Your share of it is no longer yours.\", and no \"14 days\" on the app's screen, in his email or on the page",
                giveBack === giveBackOther && giveBackOther.endsWith("Your share of it is no longer yours.") && !waiting.screen.includes("14 days") && waiting.mail !== undefined && !waiting.mail.text.includes("14 days") && (waiting.page === null || (waiting.page.status === 200 && !waiting.page.said.includes("14 days"))),
                { giveBack, mail: waiting.mail?.text.slice(0, 400) ?? "no email", page: waiting.page?.status ?? "not read" },
              );
              const ended = new Date(Math.floor(Date.now() / 1000) * 1000);
              await db.update(D).set({ choice: "fight", chosenAs: "host", chosenAt: new Date(ended.getTime() - 2 * 60 * MIN), answer: "proof", answeredAt: new Date(ended.getTime() - 60 * MIN), status: "lost", outcome: "lost", endedAt: ended, askUntil: null }).where(eq(D.id, bankId));
              const lost = await read(bankId, { currency: "aud" }, { ended: "lost" });
              const lostOther = DISPUTE_TERMS.means.lostBankOtherMoney.replaceAll("{app}", appName).replaceAll("{amount}", "$91.00");
              const lostShare = DISPUTE_EMAIL_TERMS.host.lostShareBankOtherMoney.replaceAll("{app}", appName);
              check(
                "that dispute lost: the page's words and the app's screen say \"Your share of the $91.00 the bank took back is no longer yours, and the money for this payment stays held back.\", Tom's email says his share is no longer his, and \"14 days\" stands in none of them, nor in any email about it (the founder's too)",
                lostOther === "Your share of the $91.00 the bank took back is no longer yours, and the money for this payment stays held back." && lost.means.includes(lostOther) && lost.screen.includes(lostOther) && Boolean(lost.mail?.text.includes(lostShare)) && [lost.means.join(" "), lost.screen, lost.mail?.text ?? ""].every((said) => !said.includes("14 days")) && lost.everyMail.length >= 2 && lost.everyMail.filter((mail) => (mail.key ?? "").includes(":ended:lost:")).every((mail) => !mail.text.includes("14 days")),
                { means: lost.means, mail: lost.mail?.text.slice(0, 500) ?? "no email", with14: lost.everyMail.filter((mail) => mail.text.includes("14 days")).map((mail) => mail.key) },
              );
              if (canRead) check("and the page itself, as the website gives it to Tom, says that sentence and no \"14 days\"", lost.page?.status === 200 && lost.page.said.includes(lostOther) && !lost.page.said.includes("14 days"), { status: lost.page?.status, to: lost.page?.to });
              // (The other side of it: the same lost dispute with the bank's figure in the payment's own money keeps the usual sentence, with its 14 days.)
              await db.update(D).set({ amountCents: 14_000, currency: "aud" }).where(eq(D.id, bankId));
              const same = await read(bankId, { currency: "aud" });
              const lostUsual = DISPUTE_TERMS.means.lost.replaceAll("{app}", appName).replaceAll("{amount}", "A$140.00");
              check("with the bank's figure in the payment's own money the usual sentence stands, with its 14 days", lostUsual.includes("14 days") && same.means.includes(lostUsual) && same.screen.includes(lostUsual), same.means);
            }
          } finally {
            // (Each by its exact name. The emails first, to whomever they went: a founder of this database gets one too.)
            for (const id of disputesMade) {
              await db.delete(schema.emailOutbox).where(like(schema.emailOutbox.dedupeKey, `dispute:${id}:%`));
              await db.delete(schema.messages).where(like(schema.messages.key, `dispute:${id}:%`));
              await db.delete(D).where(eq(D.id, id));
            }
          }
        }
      }
    } finally {
      await setSwitches({ ownCurrency: before.ownCurrency, ownCurrencyHosts: before.ownCurrencyHosts, memberships: before.memberships, membershipsHosts: before.membershipsHosts }).catch((error) => console.error("could not put the switch back", error));
      const after = await switches();
      check("afterwards the founder's switches are as they were", after.ownCurrency === before.ownCurrency && after.ownCurrencyHosts.join(",") === before.ownCurrencyHosts.join(",") && after.memberships === before.memberships && after.membershipsHosts.join(",") === before.membershipsHosts.join(","));
      // Nothing stays held on a test card: every month and every tip of this run that is still to pay or held is let go at Stripe.
      if (ids.length > 0) {
        const openTips = await db
          .select({ id: schema.contributionPayments.id, intent: schema.contributionPayments.stripePaymentIntentId })
          .from(schema.contributionPayments)
          .innerJoin(schema.contributions, eq(schema.contributions.id, schema.contributionPayments.contributionId))
          .where(inArray(schema.contributions.hostId, ids));
        for (const one of openTips) {
          if (!one.intent) continue;
          // (One payment Stripe cannot be asked about must not stop the clean-up of the others.)
          const left = await (async () => {
            const at = await stripe().paymentIntents.retrieve(one.intent!);
            if (at.status !== "succeeded" && at.status !== "canceled") await stripe().paymentIntents.cancel(one.intent!).catch(() => undefined);
            return (await stripe().paymentIntents.retrieve(one.intent!)).status;
          })().catch((error) => `not known: ${error instanceof Error ? error.message.slice(0, 120) : "an error"}`);
          check(`clean-up: nothing stays held for tip payment ${one.id.slice(0, 8)}`, left === "canceled" || left === "succeeded", left);
        }
        const open = await db
          .select({ id: schema.membershipMonths.id, intent: schema.membershipMonths.stripePaymentIntentId, status: schema.membershipMonths.status })
          .from(schema.membershipMonths)
          .innerJoin(schema.memberships, eq(schema.memberships.id, schema.membershipMonths.membershipId))
          .where(inArray(schema.memberships.hostId, ids));
        for (const month of open) {
          if (!month.intent) continue;
          const at = await stripe().paymentIntents.retrieve(month.intent);
          if (at.status === "requires_capture" || at.status === "requires_payment_method" || at.status === "requires_confirmation" || at.status === "requires_action") await stripe().paymentIntents.cancel(month.intent).catch(() => undefined);
          const left = (await stripe().paymentIntents.retrieve(month.intent)).status;
          check(`clean-up: nothing stays held for month ${month.id.slice(0, 8)}`, left === "canceled" || left === "succeeded", left);
        }
      }
      // At Stripe: this run's test account and test customers, each by its exact id. (The test payments stay there as history.)
      for (const id of atStripe) await stripe().accounts.del(id).catch((error: unknown) => check(`clean-up: the test account ${id} at Stripe could be removed`, false, String((error as Error).message)));
      if (ids.length > 0) {
        for (const row of await db.select({ id: schema.stripeCustomers.stripeCustomerId }).from(schema.stripeCustomers).where(inArray(schema.stripeCustomers.userId, ids))) {
          await stripe().customers.del(row.id).catch((error: unknown) => check(`clean-up: the test customer ${row.id} at Stripe could be removed`, false, String((error as Error).message)));
        }
        await db.transaction(async (tx) => {
          // A membership of this run: its months, their payments and lines, its cards and agreements (as scripts/host-way-member-check.ts removes them).
          const memberships = (await tx.select({ id: schema.memberships.id }).from(schema.memberships).where(inArray(schema.memberships.hostId, ids))).map((one) => one.id);
          const monthIds = memberships.length > 0 ? (await tx.select({ id: schema.membershipMonths.id }).from(schema.membershipMonths).where(inArray(schema.membershipMonths.membershipId, memberships))).map((one) => one.id) : [];
          if (monthIds.length > 0) {
            const ofMonths = (await tx.select({ id: schema.payments.id }).from(schema.payments).where(inArray(schema.payments.monthId, monthIds))).map((one) => one.id);
            if (ofMonths.length > 0) {
              await tx.delete(schema.collectionItems).where(inArray(schema.collectionItems.paymentId, ofMonths));
              await tx.delete(schema.ledgerEntries).where(inArray(schema.ledgerEntries.paymentId, ofMonths));
              await tx.delete(schema.moneyOperations).where(inArray(schema.moneyOperations.paymentId, ofMonths));
            }
            await tx.delete(schema.ledgerEntries).where(inArray(schema.ledgerEntries.monthId, monthIds));
            await tx.delete(schema.moneyOperations).where(inArray(schema.moneyOperations.monthId, monthIds));
            await tx.delete(schema.membershipRefunds).where(inArray(schema.membershipRefunds.monthId, monthIds));
            if (ofMonths.length > 0) await tx.delete(schema.payments).where(inArray(schema.payments.id, ofMonths));
          }
          // The tips of this run: the host's share under each payment and its lines, then the payments, what was agreed, and the tips.
          const tips = (await tx.select({ id: schema.contributions.id }).from(schema.contributions).where(inArray(schema.contributions.hostId, ids))).map((one) => one.id);
          const tipPayments = tips.length > 0 ? (await tx.select({ id: schema.contributionPayments.id }).from(schema.contributionPayments).where(inArray(schema.contributionPayments.contributionId, tips))).map((one) => one.id) : [];
          if (tipPayments.length > 0) {
            const shares = (await tx.select({ id: schema.payments.id }).from(schema.payments).where(inArray(schema.payments.contributionPaymentId, tipPayments))).map((one) => one.id);
            if (shares.length > 0) {
              await tx.delete(schema.collectionItems).where(inArray(schema.collectionItems.paymentId, shares));
              await tx.delete(schema.ledgerEntries).where(inArray(schema.ledgerEntries.paymentId, shares));
              await tx.delete(schema.moneyOperations).where(inArray(schema.moneyOperations.paymentId, shares));
              await tx.delete(schema.payments).where(inArray(schema.payments.id, shares));
            }
            await tx.delete(schema.ledgerEntries).where(inArray(schema.ledgerEntries.contributionPaymentId, tipPayments));
            await tx.delete(schema.moneyOperations).where(inArray(schema.moneyOperations.contributionPaymentId, tipPayments));
            await tx.delete(schema.contributionRefunds).where(inArray(schema.contributionRefunds.contributionPaymentId, tipPayments));
            await tx.delete(schema.contributionPayments).where(inArray(schema.contributionPayments.id, tipPayments));
          }
          if (tips.length > 0) {
            await tx.delete(schema.contributionCards).where(inArray(schema.contributionCards.contributionId, tips));
            await tx.delete(schema.contributionAgreements).where(inArray(schema.contributionAgreements.contributionId, tips));
            await tx.delete(schema.contributions).where(inArray(schema.contributions.id, tips));
          }
          const calls = (await tx.select({ id: schema.calls.id }).from(schema.calls).where(inArray(schema.calls.hostId, ids))).map((one) => one.id);
          const pays = calls.length > 0 ? (await tx.select({ id: schema.payments.id }).from(schema.payments).where(inArray(schema.payments.callId, calls))).map((one) => one.id) : [];
          if (pays.length > 0) {
            // (Section 12: a take-back and the refunds of two calls. Its emails go first, to whomever they went: a
            // founder of this database gets one too, and it would link to a take-back that is gone.)
            for (const debt of await tx.select({ id: schema.hostDebts.id }).from(schema.hostDebts).where(inArray(schema.hostDebts.paymentId, pays))) {
              await tx.delete(schema.emailOutbox).where(like(schema.emailOutbox.dedupeKey, `takeback:${debt.id}:%`));
            }
            await tx.delete(schema.hostDebts).where(inArray(schema.hostDebts.paymentId, pays));
            await tx.delete(schema.refunds).where(inArray(schema.refunds.paymentId, pays));
            await tx.delete(schema.collectionItems).where(inArray(schema.collectionItems.paymentId, pays));
            await tx.delete(schema.ledgerEntries).where(inArray(schema.ledgerEntries.paymentId, pays));
            await tx.delete(schema.moneyOperations).where(inArray(schema.moneyOperations.paymentId, pays));
            await tx.delete(schema.payments).where(inArray(schema.payments.id, pays));
          }
          // (The collection of section 11: its lines went with their payments above.)
          await tx.delete(schema.collections).where(inArray(schema.collections.hostId, ids));
          if (calls.length > 0) await tx.delete(schema.attendanceEvents).where(inArray(schema.attendanceEvents.callId, calls));
          // (Section 16: a request for more time, should its own taking away not have run.)
          if (calls.length > 0) await tx.delete(schema.callExtensions).where(inArray(schema.callExtensions.callId, calls));
          const requests = (await tx.select({ id: schema.bookings.id }).from(schema.bookings).where(inArray(schema.bookings.hostId, ids))).map((one) => one.id);
          if (requests.length > 0) await tx.delete(schema.busyEntries).where(inArray(schema.busyEntries.bookingId, requests));
          await tx.delete(schema.bookings).where(inArray(schema.bookings.hostId, ids));
          await tx.delete(schema.stripeCustomers).where(inArray(schema.stripeCustomers.userId, ids));
          await tx.delete(schema.identityChecks).where(inArray(schema.identityChecks.userId, ids));
          await tx.delete(schema.weeklyHours).where(inArray(schema.weeklyHours.hostId, ids));
          await tx.delete(schema.hostCalendars).where(inArray(schema.hostCalendars.userId, ids));
          await tx.delete(schema.calls).where(inArray(schema.calls.hostId, ids));
          // (After the requests and calls, which name a month.)
          if (monthIds.length > 0) await tx.delete(schema.membershipMonths).where(inArray(schema.membershipMonths.id, monthIds));
          if (memberships.length > 0) {
            await tx.delete(schema.membershipCards).where(inArray(schema.membershipCards.membershipId, memberships));
            await tx.delete(schema.membershipAgreements).where(inArray(schema.membershipAgreements.membershipId, memberships));
            await tx.delete(schema.membershipInvitations).where(inArray(schema.membershipInvitations.membershipId, memberships));
            await tx.delete(schema.memberships).where(inArray(schema.memberships.id, memberships));
          }
          await tx.delete(schema.membershipOffers).where(inArray(schema.membershipOffers.hostId, ids));
          await tx.delete(schema.hostPriceChanges).where(inArray(schema.hostPriceChanges.hostId, ids));
          await tx.delete(schema.hostSettings).where(inArray(schema.hostSettings.userId, ids));
          await tx.delete(schema.agreementAcceptances).where(inArray(schema.agreementAcceptances.userId, ids));
          await tx.delete(schema.adminActions).where(inArray(schema.adminActions.adminId, ids));
          await tx.delete(schema.admins).where(inArray(schema.admins.userId, ids));
          // (Section 13: Tom's move, and every change of country of this run. Neither goes away with its person by itself.)
          await tx.delete(schema.hostMoves).where(inArray(schema.hostMoves.userId, ids));
          await tx.delete(schema.hostCountryChanges).where(inArray(schema.hostCountryChanges.userId, ids));
          await tx.delete(schema.hostProfiles).where(inArray(schema.hostProfiles.userId, ids));
          await tx.delete(schema.emailOutbox).where(like(schema.emailOutbox.to, `occ-${RUN}-%@example.test`));
          // (Sections 15 and 16: the sign-ins written for reading the running website.)
          await tx.delete(schema.session).where(inArray(schema.session.userId, ids));
          await tx.delete(schema.user).where(inArray(schema.user.id, ids));
        });
      }
    }
  }

  await db
    .transaction(async (tx) => {
      // Asked of the database itself, before the first write: the name it answers to, not the one in the address.
      const [{ name: connected }] = (await tx.execute(sql`select current_database() as name`)) as unknown as { name: string }[];
      if (!String(connected).endsWith("_check")) throw new Error(`Connected to "${connected}", which is not a database made for checking.`);

      console.log("\n0. Every new column is there, and fills in US dollars by itself (part 2)");
      const NEW_COLUMNS = ["host_profiles.price_currency", "host_price_changes.currency", "bookings.currency", "calls.currency", "call_extensions.currency", "membership_offers.currency", "membership_agreements.currency", "membership_months.currency", "contributions.currency", "contribution_agreements.currency", "contribution_payments.currency", "owed_by_hand.currency"];
      const columns = (await tx.execute(sql`select table_name || '.' || column_name as name, column_default as fills, is_nullable as empty_allowed, data_type as kind from information_schema.columns where table_schema = 'public' and column_name in ('currency', 'price_currency')`)) as unknown as { name: string; fills: string | null; empty_allowed: string; kind: string }[];
      for (const name of NEW_COLUMNS) {
        const found = columns.find((column) => column.name === name);
        check(name, found?.fills === "'usd'::text" && found.empty_allowed === "NO" && found.kind === "text", found ?? "missing");
      }

      const person = async (name: string) => {
        const id = `occ-${RUN}-${name}`;
        await tx.insert(schema.user).values({ id, name, email: `${id}@example.test`, emailVerified: true, adultConfirmedAt: now, termsAcceptedAt: now, termsVersion: TERMS_VERSION, timeZone: "Australia/Sydney" });
        return id;
      };
      const tom = await person("tom");
      const mia = await person("mia");

      console.log("\n1. What is new is in US dollars unless it says otherwise (part 2)");
      const [profile] = await tx.insert(schema.hostProfiles).values({ userId: tom, handle: `occ${RUN}`, handleKey: `occ${RUN}`, displayName: "Tom", pricePer15Cents: 4000, status: "approved", usConfirmedAt: now }).returning();
      check("a host's price", profile.priceCurrency === "usd", profile.priceCurrency);
      const startsAt = new Date(now.getTime() - DAY);
      const endsAt = new Date(startsAt.getTime() + 30 * MIN);
      const call = async (currency?: string) => {
        const [made] = await tx.insert(schema.calls).values({ hostId: tom, customerId: mia, startsAt, endsAt, roomName: `occ-${randomUUID()}`, closedAt: endsAt, pricePer15Cents: 4000, ...(currency ? { currency } : {}) }).returning();
        return made;
      };
      const payment = async (callId: string, currency?: string) => {
        const [made] = await tx
          .insert(schema.payments)
          .values({ callId, coversFrom: startsAt, coversUntil: endsAt, pricePer15Cents: 4000, bookedCents: 8000, feePercentBps: 365, feeFixedCents: 30, feeForeignCardBps: 185, status: "charged", chargedCents: 8000, chargedAt: endsAt, ...(currency ? { currency } : {}) })
          .returning();
        return made;
      };
      const usCall = await call();
      const usPayment = await payment(usCall.id);
      check("a call and its payment", usCall.currency === "usd" && usPayment.currency === "usd", `${usCall.currency} ${usPayment.currency}`);

      console.log("\n2. A line of the money record is in its owner's money (part 2)");
      const linesOf = async (where: Parameters<typeof eq>[0], id: string) => (await tx.select().from(schema.ledgerEntries).where(eq(where, id))).map((line) => `${line.kind} ${line.amountCents} ${line.currency}`);
      await addLedgerEntry(tx, { paymentId: usPayment.id, kind: "customer_charge", amountCents: 8000 });
      check("a US-dollar payment's line is in US dollars, as before", (await linesOf(schema.ledgerEntries.paymentId, usPayment.id)).join() === "customer_charge 8000 usd", await linesOf(schema.ledgerEntries.paymentId, usPayment.id));

      const auCall = await call("aud");
      const auPayment = await payment(auCall.id, "aud");
      await addLedgerEntry(tx, { paymentId: auPayment.id, kind: "customer_charge", amountCents: 8000 });
      await addLedgerEntry(tx, { paymentId: auPayment.id, kind: "platform_fee", amountCents: -322 });
      await addLedgerEntry(tx, { paymentId: auPayment.id, kind: "host_share", amountCents: -7678 });
      const auLines = await linesOf(schema.ledgerEntries.paymentId, auPayment.id);
      check("an Australian-dollar payment writes no US-dollar line: all three are in Australian dollars", auLines.length === 3 && auLines.every((line) => line.endsWith(" aud")), auLines);

      const [membership] = await tx.insert(schema.memberships).values({ hostId: tom, customerId: mia, status: "active", period: 1, since: startsAt }).returning({ id: schema.memberships.id });
      const [agreement] = await tx.insert(schema.membershipAgreements).values({ membershipId: membership.id, requestId: randomUUID(), kind: "joined", offerVersion: 1, pricePer15Cents: 2000, minutes: 30, firstMonthNumber: 1, at: startsAt, currency: "aud" }).returning();
      const [month] = await tx
        .insert(schema.membershipMonths)
        .values({ membershipId: membership.id, period: 1, number: 1, agreementId: agreement.id, originKey: `occ-${RUN}-month`, pricePer15Cents: 2000, includedMinutes: 30, totalCents: 4000, currency: "aud", feePercentBps: 365, feeFixedCents: 30, feeForeignCardBps: 185, status: "running", freeCents: 4000, startsAt, endsAt: new Date(startsAt.getTime() + 30 * DAY) } as typeof schema.membershipMonths.$inferInsert)
        .returning();
      await addLedgerEntry(tx, { monthId: month.id, kind: "customer_charge", amountCents: 4000 });
      check("a member month in Australian dollars: its line too", (await linesOf(schema.ledgerEntries.monthId, month.id)).join() === "customer_charge 4000 aud", await linesOf(schema.ledgerEntries.monthId, month.id));

      const [tip] = await tx.insert(schema.contributions).values({ hostId: tom, contributorId: mia, kind: "tip", amountCents: 1000, tipCents: 953, currency: "aud", requestKey: randomUUID(), callId: auCall.id } as typeof schema.contributions.$inferInsert).returning();
      const [tipPayment] = await tx.insert(schema.contributionPayments).values({ contributionId: tip.id, number: 1, originKey: `occ-${RUN}-tip`, amountCents: 1000, currency: "aud", feePercentBps: 165, feeFixedCents: 30, feeForeignCardBps: 185 }).returning();
      await addLedgerEntry(tx, { contributionPaymentId: tipPayment.id, kind: "customer_charge", amountCents: 1000 });
      check("a tip in Australian dollars: its line too", (await linesOf(schema.ledgerEntries.contributionPaymentId, tipPayment.id)).join() === "customer_charge 1000 aud", await linesOf(schema.ledgerEntries.contributionPaymentId, tipPayment.id));

      // A line whose owner does not exist finds no money to take: the database refuses it for the missing money
      // (its code 23502, on the column "currency"), before it even looks whether the owner exists.
      for (const [what, owner] of [["payment", { paymentId: randomUUID() }], ["member month", { monthId: randomUUID() }], ["tip", { contributionPaymentId: randomUUID() }]] as const) {
        let refused: { code?: string; column?: string; message?: string } = {};
        try {
          // (Tried in a piece of its own, so that the refusal does not end the whole work.)
          await tx.transaction(async (inner) => addLedgerEntry(inner, { ...owner, kind: "customer_charge", amountCents: 100 }));
        } catch (error) {
          const cause = (error as { cause?: { code?: string; column_name?: string; message?: string } }).cause ?? (error as { code?: string; column_name?: string; message?: string });
          refused = { code: cause.code, column: cause.column_name, message: cause.message };
        }
        check(`a line for a ${what} that does not exist is refused for its missing money, not written in US dollars`, refused.code === "23502" && refused.column === "currency", refused);
      }

      throw new Undo();
    })
    .catch((error) => {
      if (!(error instanceof Undo)) throw error;
    });

  await chooseMoney();

  const left = await db.select({ id: schema.user.id }).from(schema.user).where(like(schema.user.id, `occ-${RUN}-%`));
  check("nothing of this check is left in the database", left.length === 0, left);

  console.log(failures === 0 ? "\nAll checks passed." : `\n${failures} check(s) FAILED.`);
  process.exit(failures === 0 ? 0 : 1);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
