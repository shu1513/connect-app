/**
 * Testing tool: plays "a card kept in the account" (plans/121-saved-cards.md) against the local
 * database and Stripe's test area, and checks every result. No real money moves.
 *
 * It makes its own people (their ids begin with "sc-" and this run's mark) and at its end deletes
 * exactly what it made, in the database and at Stripe. It needs no running server. The helper's two
 * card clean-ups are run for this run's own requests and people only.
 *
 * Usage: npx tsx scripts/saved-cards-check.ts
 */
import { config } from "dotenv";
config({ path: ".env.local", quiet: true });

import { randomUUID } from "node:crypto";
import { Temporal } from "@js-temporal/polyfill";
import { eq, inArray, like, or } from "drizzle-orm";
import { TERMS_VERSION } from "../src/lib/terms";
import { requireLocalDatabase } from "./local-only";

let failures = 0;
function check(label: string, ok: boolean, detail: unknown = "") {
  console.log(`${ok ? "  ok  " : " FAIL "} ${label}${!ok && detail !== "" ? `  (${typeof detail === "string" ? detail : JSON.stringify(detail)})` : ""}`);
  if (!ok) failures++;
}

async function main() {
  if (!process.env.STRIPE_SECRET_KEY?.startsWith("sk_test_")) throw new Error("This script only runs with a Stripe test key.");
  requireLocalDatabase();
  const { db, schema } = await import("../src/db");
  const { stripe } = await import("../src/lib/payments/stripe");
  const B = await import("../src/lib/booking/bookings");
  const K = await import("../src/lib/booking/kept-times");
  const S = await import("../src/lib/booking/saved-cards");
  const { MAX_SAVED_CARDS } = await import("../src/lib/booking/saved-card-rules");
  const { CARD_CONSENT_VERSION, cardStaysInAccount, CARD_KEPT_FOR_THE_CALL, WHOLE_BOOKING_SAID } = await import("../src/lib/booking/rules");
  const { removeSavedCards } = await import("../src/lib/booking/jobs");
  const { setSwitches, switches } = await import("../src/lib/safety/switches");
  const { BookingError } = B;

  const MIN = 60_000;
  const RUN = randomUUID().slice(0, 8);
  const MINE = `sc-${RUN}-%`;
  const ZONE = "America/New_York";
  const now = new Date();
  type Person = { id: string; name: string; email: string };
  let made = 0;
  let cleanUpFailures = 0;

  async function person(kind: string): Promise<Person> {
    const id = `sc-${RUN}-${++made}-${kind}`;
    const stamp = new Date();
    const row = { id, name: `Cards ${kind} ${made}`, email: `cardscheck-${RUN}-${made}@example.test` };
    await db.insert(schema.user).values({ ...row, emailVerified: true, adultConfirmedAt: stamp, termsAcceptedAt: stamp, termsVersion: TERMS_VERSION, timeZone: ZONE });
    await db.insert(schema.identityChecks).values({ userId: id, stripeSessionId: `vs_cardscheck_${randomUUID()}`, status: "verified", adult: true, verifiedName: row.name, checkedAt: stamp });
    return row;
  }
  /** A host with 30-minute calls at $10.00 per 15 minutes, a day's notice, and hours from 9 to 12 every day (New York time). */
  async function host(): Promise<Person> {
    const p = await person("host");
    await db.insert(schema.hostProfiles).values({ userId: p.id, handle: `sc${RUN}${made}`, handleKey: `sc${RUN}${made}`, displayName: `Host ${made}`, pricePer15Cents: 1000, status: "approved", usConfirmedAt: new Date() });
    // (Marked as able to be paid: a payout account cannot be made ready from a script.)
    await db.insert(schema.hostSettings).values({ userId: p.id, payoutsReady: true, freeCancelMinutes: 0 });
    await db.insert(schema.hostCalendars).values({ userId: p.id, timeZone: ZONE, lengths: "30,60", noticeHours: 24, horizonWeeks: 2, breakMinutes: 5 });
    for (let weekday = 1; weekday <= 7; weekday++) await db.insert(schema.weeklyHours).values({ hostId: p.id, weekday, startMinute: 540, endMinute: 720 });
    return p;
  }
  /** The two have had a call that happened: so the host has someone she "has talked to", and can keep a time for them. */
  async function talked(as: Person, customer: Person): Promise<void> {
    const startsAt = new Date(Math.floor((Date.now() - 2 * 24 * 60 * MIN) / 1000) * 1000);
    const [call] = await db.insert(schema.calls).values({ hostId: as.id, customerId: customer.id, startsAt, endsAt: new Date(startsAt.getTime() + 30 * MIN), roomName: `cardscheck-${randomUUID()}`, pricePer15Cents: 0, closedAt: new Date(startsAt.getTime() + 31 * MIN) }).returning();
    await db.insert(schema.bookings).values({ hostId: as.id, customerId: customer.id, startsAt, endsAt: call.endsAt, lengthMinutes: 30, breakMinutes: 5, pricePer15Cents: 0, totalCents: 0, freeCancelMinutes: 0, stage: "accepted", requestKey: randomUUID(), callId: call.id });
    for (const who of [as.id, customer.id]) {
      await db.insert(schema.attendanceEvents).values({ provider: "livekit", providerEventId: `EV_${randomUUID()}`, callId: call.id, type: "participant_joined", roomSessionId: "RM_cardscheck", participantIdentity: who, participantSessionId: `PA_${randomUUID().slice(0, 8)}`, providerTime: startsAt, payload: "{}" });
    }
  }

  const today = Temporal.Now.zonedDateTimeISO(ZONE).toPlainDate();
  /** A moment so many days from today, at this time of day in New York. */
  const at = (days: number, hour: number, minute = 0) => new Date(today.add({ days }).toPlainDateTime({ hour, minute }).toZonedDateTime(ZONE).epochMilliseconds);
  /** Asks the way the box under the times does. `card`: the saved card the box showed as chosen. */
  const ask = async (customer: Person, hostId: string, what: { startsAt?: Date; kept?: string; card?: string | null }) => {
    const offer = await B.offerOf(hostId);
    return B.askForCall({
      customer,
      hostId,
      startsAt: what.startsAt ?? new Date(0),
      lengthMinutes: 30,
      note: "",
      requestKey: randomUUID(),
      agreedToCardTerms: true,
      seen: { pricePer15Cents: offer?.pricePer15Cents ?? -1, freeCancelMinutes: offer?.freeCancelMinutes ?? -1, cardTermsVersion: CARD_CONSENT_VERSION },
      ...(what.kept !== undefined ? { keptTimeId: what.kept } : {}),
      savedCardId: what.card ?? null,
      now,
    });
  };
  const refusal = (work: Promise<unknown>): Promise<string | null> =>
    work.then(
      () => null,
      (error: unknown) => (error instanceof BookingError ? error.message : Promise.reject(error)),
    );
  const booking = async (id: string) => (await db.select().from(schema.bookings).where(eq(schema.bookings.id, id)))[0];
  const rows = (userId: string) => db.select().from(schema.savedCards).where(eq(schema.savedCards.userId, userId));
  const requestsOf = async (userId: string) => (await db.select({ id: schema.bookings.id }).from(schema.bookings).where(eq(schema.bookings.customerId, userId))).length;
  /** Types Stripe's test Visa at the request's card step (each typing is a new copy of the same card at Stripe), and finishes the step. */
  const typeCard = async (bookingId: string, customer: Person) => {
    await stripe().setupIntents.confirm((await booking(bookingId)).stripeSetupIntentId!, { payment_method: "pm_card_visa", return_url: "https://example.com/return" });
    return B.finishCardStep({ bookingId, customerId: customer.id, now });
  };
  const atStripe = async (card: string) => (await stripe().paymentMethods.retrieve(card)).customer;

  const journeys: Array<[string, () => Promise<void>]> = [];
  const journey = (title: string, run: () => Promise<void>) => journeys.push([title, run]);

  journey("The wording with no tick box is one that keeps the card", async () => {
    check("today's wording says the card stays in the account, keeps it for the call, and covers the whole booking", cardStaysInAccount(CARD_CONSENT_VERSION) && CARD_KEPT_FOR_THE_CALL.includes(CARD_CONSENT_VERSION) && WHOLE_BOOKING_SAID.includes(CARD_CONSENT_VERSION), CARD_CONSENT_VERSION);
    check("an older wording, and none, do not", !cardStaysInAccount("2026-12-g") && !cardStaysInAccount(null));
  });

  journey("Sam types a card for his first call: it is saved; his second call needs nothing typed", async () => {
    const maya = await host();
    const sam = await person("sam");
    const first = await ask(sam, maya.id, { startsAt: at(5, 9) });
    check("with no saved card a paid request waits at its card step", first.booking.stage === "card" && Boolean(first.clientSecret));
    check("nothing is in his cards before a card is typed", (await S.savedCardsOf(sam.id, now)).length === 0);
    const sent = await typeCard(first.booking.id, sam);
    const cards = await S.savedCardsOf(sam.id, now);
    const [row] = await rows(sam.id);
    check("once typed, the request is sent, and the card is in his cards: \"Visa ending 4242\", used first, with the wording he saw", sent.stage === "waiting" && cards.length === 1 && cards[0].label === "Visa ending 4242" && cards[0].first && !cards[0].expired && row.stripePaymentMethodId === sent.stripePaymentMethodId && row.consentVersion === CARD_CONSENT_VERSION && row.funding === "credit" && Boolean(row.fingerprint), JSON.stringify(cards));

    const second = await ask(sam, maya.id, { startsAt: at(6, 9), card: cards[0].id });
    check("the second call, asked for with that card, is sent in the same step: no card step, the card and the wording written on the request", second.booking.stage === "waiting" && second.clientSecret === null && second.booking.stripePaymentMethodId === row.stripePaymentMethodId && second.booking.stripeSetupIntentId === null && second.booking.cardConsentVersion === CARD_CONSENT_VERSION && second.booking.cardConsentAt !== null, second.booking.stage);
    const [busy] = await db.select().from(schema.busyEntries).where(eq(schema.busyEntries.bookingId, second.booking.id));
    check("it stands in his calendar like any request that was sent", busy?.userId === sam.id);

    console.log("   …he cancels the second request, and the helper tidies up");
    await B.takeBack({ bookingId: second.booking.id, customerId: sam.id, now });
    await removeSavedCards(new Date(), second.booking.id);
    check("the ended request forgets the card; the card stays in his cards and at Stripe", (await booking(second.booking.id)).stripePaymentMethodId === null && (await atStripe(row.stripePaymentMethodId)) !== null && (await S.savedCardsOf(sam.id, now)).length === 1);
  });

  journey("Only the card the page showed, and only his own", async () => {
    const maya = await host();
    const sam = await person("sam");
    const eve = await person("eve");
    await typeCard((await ask(sam, maya.id, { startsAt: at(5, 9) })).booking.id, sam);
    const [sams] = await S.savedCardsOf(sam.id, now);
    const before = await requestsOf(eve.id);
    const NOT = B.CARD_NOT_IN_ACCOUNT;
    check("someone else cannot ask with his card, and nothing is made", (await refusal(ask(eve, maya.id, { startsAt: at(6, 9), card: sams.id }))) === NOT && (await requestsOf(eve.id)) === before);
    check("nor with a card that does not exist, or with words that are no id", (await refusal(ask(eve, maya.id, { startsAt: at(6, 9), card: randomUUID() }))) === NOT && (await refusal(ask(eve, maya.id, { startsAt: at(6, 9), card: "'; drop" }))) === NOT && (await requestsOf(eve.id)) === before);
    check("nobody else can put it first or remove it", !(await S.putCardFirst(eve.id, sams.id, now)) && !(await S.removeCard(eve.id, sams.id, now)).removed && (await S.savedCardsOf(sam.id, now)).length === 1);
  });

  journey("Removing a card always works; it is deleted once nothing needs it", async () => {
    const maya = await host();
    const sam = await person("sam");
    const waiting = await typeCard((await ask(sam, maya.id, { startsAt: at(5, 9) })).booking.id, sam);
    const card = waiting.stripePaymentMethodId!;
    const [shown] = await S.savedCardsOf(sam.id, now);
    const removed = await S.removeCard(sam.id, shown.id, now);
    check("removed while a request waits: it leaves his cards at once, and he is told the request still uses it", removed.removed && removed.stillNeeded && (await S.savedCardsOf(sam.id, now)).length === 0);
    check("a second press finds nothing to remove", !(await S.removeCard(sam.id, shown.id, now)).removed);
    const before = await requestsOf(sam.id);
    check("a new call cannot be asked for with it, and nothing is made", (await refusal(ask(sam, maya.id, { startsAt: at(6, 9), card: shown.id }))) === B.CARD_NOT_IN_ACCOUNT && (await requestsOf(sam.id)) === before);
    // Someone who knows the removed card's id at Stripe hands it over in place of typing a card (it is still there, for the waiting request).
    const sly = await ask(sam, maya.id, { startsAt: at(6, 9) });
    await stripe().setupIntents.confirm(sly.booking.stripeSetupIntentId!, { payment_method: card, return_url: "https://example.com/return" });
    const slyDone = await B.finishCardStep({ bookingId: sly.booking.id, customerId: sam.id, now });
    check("handed to Stripe by hand at a new request's card step, the removed card sends nothing and does not come back into his cards", slyDone.stage === "ran_out" && slyDone.callId === null && (await S.savedCardsOf(sam.id, now)).length === 0 && !(await db.select().from(schema.busyEntries).where(eq(schema.busyEntries.bookingId, sly.booking.id))).length, slyDone.stage);
    // (That ended request keeps the card's id for the helper, as every request that ends at its card step does.)
    await removeSavedCards(new Date(), sly.booking.id);
    check("while the request waits the card is not deleted: not by the pass over removed cards", (await S.deleteLeftCards(new Date(), sam.id)) === 0 && (await atStripe(card)) !== null && (await booking(waiting.id)).stripePaymentMethodId === card);

    console.log("   …the request ends");
    await B.takeBack({ bookingId: waiting.id, customerId: sam.id, now });
    await removeSavedCards(new Date(), waiting.id);
    check("then it is deleted at Stripe, and the request has forgotten it", (await atStripe(card)) === null && (await booking(waiting.id)).stripePaymentMethodId === null);
    // Marked as deleted by the pass over the cards, which finds Stripe has none: never before Stripe was asked.
    await S.deleteLeftCards(new Date(), sam.id);
    const [row] = await rows(sam.id);
    check("and the pass over the cards marks it as deleted", row.deletedAt !== null);

    console.log("   …a card removed when nothing uses it");
    const again = await typeCard((await ask(sam, maya.id, { startsAt: at(7, 9) })).booking.id, sam);
    await B.takeBack({ bookingId: again.id, customerId: sam.id, now });
    await removeSavedCards(new Date(), again.id);
    const [kept] = await S.savedCardsOf(sam.id, now);
    check("before: the new card is in his cards, and no request names it", kept?.label === "Visa ending 4242" && (await atStripe(again.stripePaymentMethodId!)) !== null);
    const gone = await S.removeCard(sam.id, kept.id, now);
    check("he removes it: nothing still needs it", gone.removed && !gone.stillNeeded);
    check("the pass over removed cards deletes it at Stripe, once", (await S.deleteLeftCards(new Date(), sam.id)) === 1 && (await atStripe(again.stripePaymentMethodId!)) === null && (await S.deleteLeftCards(new Date(), sam.id)) === 0);
    check("a card that was deleted can never be put on a request", (await refusal(ask(sam, maya.id, { startsAt: at(8, 9), card: kept.id }))) === B.CARD_NOT_IN_ACCOUNT);
  });

  journey("The same card typed twice is kept once; the list holds five", async () => {
    const maya = await host();
    const sam = await person("sam");
    const one = await typeCard((await ask(sam, maya.id, { startsAt: at(5, 9) })).booking.id, sam);
    const two = await typeCard((await ask(sam, maya.id, { startsAt: at(6, 9) })).booking.id, sam);
    const list = await S.savedCardsOf(sam.id, now);
    const all = await rows(sam.id);
    check("typed again, the card is in his cards once: the newer copy, and the older one counts as removed", one.stripePaymentMethodId !== two.stripePaymentMethodId && list.length === 1 && all.length === 2 && all.find((row) => row.stripePaymentMethodId === one.stripePaymentMethodId)?.removedAt !== null && all.find((row) => row.stripePaymentMethodId === two.stripePaymentMethodId)?.removedAt === null, `${list.length} ${all.length}`);
    check("the older copy is not deleted while its request waits", (await S.deleteLeftCards(new Date(), sam.id)) === 0 && (await atStripe(one.stripePaymentMethodId!)) !== null);

    console.log("   …a bank renews a card: the date written down is behind Stripe's");
    await db.update(schema.savedCards).set({ expYear: 2020 }).where(eq(schema.savedCards.stripePaymentMethodId, two.stripePaymentMethodId!));
    const renewed = await S.savedCardsOf(sam.id, now);
    check("a card that looks expired is asked about at Stripe, and offered with its new date", renewed.length === 1 && !renewed[0].expired && renewed[0].first, JSON.stringify(renewed));

    console.log("   …five cards in the list");
    // Older than the Visa by the Visa's own stamp, however long Stripe took meanwhile.
    const stamp = (await rows(sam.id)).find((card) => card.stripePaymentMethodId === two.stripePaymentMethodId)!.usedFirstAt!;
    for (let n = 0; n < MAX_SAVED_CARDS - 1; n++) {
      await db.insert(schema.savedCards).values({ userId: sam.id, stripePaymentMethodId: `pm_cardscheck_${RUN}_${n}`, brand: "mastercard", last4: `000${n}`, expMonth: 12, expYear: 2040, fingerprint: `fp_cardscheck_${RUN}_${n}`, consentVersion: CARD_CONSENT_VERSION, savedAt: stamp, usedFirstAt: new Date(stamp.getTime() - 1000 * (n + 1)) });
    }
    const full = await S.savedCardsOf(sam.id, now);
    check("the newest card is the one used first, and \"Use first\" moves another to the top", full.length === MAX_SAVED_CARDS && full[0].label === "Visa ending 4242" && full[0].first && (await S.putCardFirst(sam.id, full[2].id, new Date())) && (await S.savedCardsOf(sam.id, now))[0].id === full[2].id);
    // A sixth card (the website does not offer to type one then; the phone app still does until its own part).
    await db.update(schema.savedCards).set({ fingerprint: `fp_other_${RUN}` }).where(eq(schema.savedCards.stripePaymentMethodId, two.stripePaymentMethodId!));
    const sixth = await typeCard((await ask(sam, maya.id, { startsAt: at(7, 9) })).booking.id, sam);
    check("a sixth card is used for its request and not saved", sixth.stage === "waiting" && (await S.savedCardsOf(sam.id, now)).length === MAX_SAVED_CARDS && !(await rows(sam.id)).some((row) => row.stripePaymentMethodId === sixth.stripePaymentMethodId));
    await B.takeBack({ bookingId: sixth.id, customerId: sam.id, now });
    await removeSavedCards(new Date(), sixth.id);
    check("it is deleted when its request ends, as a card of one call always was", (await atStripe(sixth.stripePaymentMethodId!)) === null);
  });

  journey("A time Maya keeps for Sam is booked in one press with his saved card", async () => {
    const maya = await host();
    const sam = await person("sam");
    await talked(maya, sam);
    await typeCard((await ask(sam, maya.id, { startsAt: at(5, 9) })).booking.id, sam);
    const [card] = await S.savedCardsOf(sam.id, now);
    const kept = await K.keepTime({ hostId: maya.id, customerId: sam.id, startsAt: at(6, 20), lengthMinutes: 30, now });
    const done = (await ask(sam, maya.id, { kept: kept.id, card: card.id })).booking;
    const [payment] = await db.select().from(schema.payments).where(eq(schema.payments.callId, done.callId ?? randomUUID()));
    check("the call is booked at once, with his card on it and its payment record waiting for the hold", done.stage === "accepted" && done.callId !== null && done.stripePaymentMethodId !== null && payment?.bookedCents === 2000, done.stage);
    const second = await K.keepTime({ hostId: maya.id, customerId: sam.id, startsAt: at(7, 20), lengthMinutes: 30, now });
    await S.removeCard(sam.id, card.id, now);
    const before = await requestsOf(sam.id);
    check("with a card he removed meanwhile, nothing is booked and the kept time stays open", (await refusal(ask(sam, maya.id, { kept: second.id, card: card.id }))) === B.CARD_NOT_IN_ACCOUNT && (await requestsOf(sam.id)) === before && !(await K.keptTimeOver(second.id, now)));
  });

  async function wipe() {
    const quiet = async (step: () => Promise<unknown>) =>
      step().catch((error) => {
        cleanUpFailures++;
        console.log(`   (clean-up: ${error instanceof Error ? error.message.split("\n")[0] : error})`);
      });
    const theirs = <T extends { hostId: unknown; customerId: unknown }>(table: T) => or(like(table.hostId as typeof schema.calls.hostId, MINE), like(table.customerId as typeof schema.calls.customerId, MINE));
    const calls = (await db.select({ id: schema.calls.id }).from(schema.calls).where(theirs(schema.calls))).map((row) => row.id);
    const bookingIds = (await db.select({ id: schema.bookings.id }).from(schema.bookings).where(theirs(schema.bookings))).map((row) => row.id);
    // Stripe's test area first: the test customers go, and every card with them.
    for (const row of await db.select().from(schema.stripeCustomers).where(like(schema.stripeCustomers.userId, MINE))) await quiet(() => stripe().customers.del(row.stripeCustomerId));
    if (calls.length > 0) {
      const payments = (await db.select({ id: schema.payments.id }).from(schema.payments).where(inArray(schema.payments.callId, calls))).map((row) => row.id);
      if (payments.length > 0) {
        await quiet(() => db.delete(schema.ledgerEntries).where(inArray(schema.ledgerEntries.paymentId, payments)));
        await quiet(() => db.delete(schema.moneyOperations).where(inArray(schema.moneyOperations.paymentId, payments)));
        await quiet(() => db.delete(schema.payments).where(inArray(schema.payments.id, payments)));
      }
    }
    if (bookingIds.length > 0) {
      await quiet(() => db.delete(schema.busyEntries).where(inArray(schema.busyEntries.bookingId, bookingIds)));
      await quiet(() => db.delete(schema.bookingCards).where(inArray(schema.bookingCards.bookingId, bookingIds)));
      await quiet(() => db.delete(schema.bookings).where(inArray(schema.bookings.id, bookingIds)));
    }
    await quiet(() => db.delete(schema.keptTimes).where(theirs(schema.keptTimes)));
    if (calls.length > 0) {
      await quiet(() => db.delete(schema.attendanceEvents).where(inArray(schema.attendanceEvents.callId, calls)));
      await quiet(() => db.delete(schema.calls).where(inArray(schema.calls.id, calls)));
    }
    const steps = [
      () => db.delete(schema.messages).where(like(schema.messages.userId, MINE)),
      () => db.delete(schema.emailOutbox).where(like(schema.emailOutbox.to, `cardscheck-${RUN}-%`)),
      () => db.delete(schema.identityChecks).where(like(schema.identityChecks.userId, MINE)),
      () => db.delete(schema.weeklyHours).where(like(schema.weeklyHours.hostId, MINE)),
      () => db.delete(schema.hostCalendars).where(like(schema.hostCalendars.userId, MINE)),
      () => db.delete(schema.hostSettings).where(like(schema.hostSettings.userId, MINE)),
      () => db.delete(schema.hostProfiles).where(like(schema.hostProfiles.userId, MINE)),
      () => db.delete(schema.stripeCustomers).where(like(schema.stripeCustomers.userId, MINE)),
      () => db.delete(schema.savedCards).where(like(schema.savedCards.userId, MINE)),
      () => db.delete(schema.session).where(like(schema.session.userId, MINE)),
      () => db.delete(schema.user).where(like(schema.user.id, MINE)),
    ];
    for (const step of steps) await quiet(step);
  }

  // The journeys ask for calls: "no new requests" is off for them, and put back as it was at the end.
  const before = await switches();
  try {
    if (before.requestsOff) await setSwitches({ requestsOff: false });
    for (const [index, [title, run]] of journeys.entries()) {
      console.log(`\n${index + 1}. ${title}`);
      try {
        await run();
      } catch (error) {
        check("the journey ran to its end", false, error instanceof Error ? `${error.message}\n${error.stack}` : String(error));
      }
    }
  } finally {
    if (before.requestsOff) await setSwitches({ requestsOff: true });
    await wipe();
  }
  const left = await db.select({ id: schema.user.id }).from(schema.user).where(like(schema.user.id, MINE));
  check("everything this run made is gone again", left.length === 0 && cleanUpFailures === 0, `${left.length} people, ${cleanUpFailures} failed steps`);
  console.log(failures === 0 ? "\nAll checks passed." : `\n${failures} check(s) FAILED.`);
  process.exit(failures === 0 ? 0 : 1);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
