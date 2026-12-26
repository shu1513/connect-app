/**
 * Testing tool: plays "a host's page goes live before the identity check, and the check comes
 * before her first call" (plans/82-id-check-before-the-first-call.md) against the local database
 * and checks every result. No money moves and Stripe is not asked: the calls here are free.
 *
 * It makes its own people (their ids begin with "idc-" and this run's mark) and at its end deletes
 * exactly what it made. It needs no running server.
 *
 * What an age under 18 does to a live page is checked where that pause is played: scripts/safety-check.ts.
 * That a page goes live with a proven account alone: scripts/verified-check.ts, journey 8.
 *
 * Usage: npx tsx scripts/id-before-call-check.ts
 */
import { config } from "dotenv";
config({ path: ".env.local", quiet: true });

import { randomUUID } from "node:crypto";
import { Temporal } from "@js-temporal/polyfill";
import { eq, inArray, like, or, sql } from "drizzle-orm";
import { TERMS_VERSION } from "../src/lib/terms";
import { requireLocalDatabase } from "./local-only";

let failures = 0;
function check(label: string, ok: boolean, detail: unknown = "") {
  console.log(`${ok ? "  ok  " : " FAIL "} ${label}${!ok && detail !== "" ? `  (${typeof detail === "string" ? detail : JSON.stringify(detail)})` : ""}`);
  if (!ok) failures++;
}

async function main() {
  requireLocalDatabase();
  const { db, schema } = await import("../src/db");
  // It switches "no new requests" off while it runs, which is everyone's switch: only on a database made for checking.
  const [{ name: database }] = (await db.execute(sql`select current_database() as name`)) as unknown as { name: string }[];
  if (!database.endsWith("_check")) throw new Error(`This script changes the founder's switches, so it only runs against a database made for checking (a name ending in "_check"), not "${database}".`);
  const B = await import("../src/lib/booking/bookings");
  const K = await import("../src/lib/booking/kept-times");
  const N = await import("../src/lib/booking/now");
  const O = await import("../src/lib/membership/offers");
  const { tellHostsAboutNewRequests } = await import("../src/lib/booking/jobs");
  const { CalendarError } = await import("../src/lib/booking/calendar");
  const { CARD_CONSENT_VERSION } = await import("../src/lib/booking/rules");
  const { approveIfReadyIn, publicProfile } = await import("../src/lib/profiles/profiles");
  const { hostIdStand, identityState } = await import("../src/lib/safety/identity");
  const { HOST_ID_WORDS } = await import("../src/lib/safety/identity-words");
  const { setSwitches, switches } = await import("../src/lib/safety/switches");
  const { BookingError } = B;

  const MIN = 60_000;
  const RUN = randomUUID().slice(0, 8);
  const MINE = `idc-${RUN}-%`;
  const ZONE = "America/New_York";
  const now = new Date();
  type Person = { id: string; name: string; email: string };
  let made = 0;
  let cleanUpFailures = 0;

  /** A person who has finished sign-up. With `identity`, one who has passed the identity check. */
  async function person(kind: string, opts: { identity?: boolean } = {}): Promise<Person> {
    const id = `idc-${RUN}-${++made}-${kind}`;
    const stamp = new Date();
    const row = { id, name: `Check ${kind} ${made}`, email: `idcheck-${RUN}-${made}@example.test` };
    await db.insert(schema.user).values({ ...row, emailVerified: true, adultConfirmedAt: stamp, termsAcceptedAt: stamp, termsVersion: TERMS_VERSION, timeZone: ZONE });
    if (opts.identity) await pass(row);
    return row;
  }
  /** The person passes the identity check: a real adult. */
  const pass = (who: Person) => db.insert(schema.identityChecks).values({ userId: who.id, stripeSessionId: `vs_idcheck_${randomUUID()}`, status: "verified", adult: true, verifiedName: who.name, checkedAt: new Date() });
  /**
   * A new host who has NOT done the identity check: her profile is sent (so it waits), she has a calendar with hours
   * from 9 to 12 every day and calls of 30 minutes, and one YouTube account that Connect confirmed by itself.
   * Free unless given a price. Nothing here makes her page live: that is asked of the app itself.
   */
  async function newHost(kind: string, opts: { price?: number } = {}): Promise<Person & { handle: string }> {
    const p = await person(kind);
    const handle = `idc${RUN}${made}`;
    await db.insert(schema.hostProfiles).values({ userId: p.id, handle, handleKey: handle, displayName: `Host ${made}`, pricePer15Cents: opts.price ?? 0, status: "pending", usConfirmedAt: new Date() });
    // (Marked as able to be paid: a payout account cannot be made ready from a script.)
    await db.insert(schema.hostSettings).values({ userId: p.id, payoutsReady: true, freeCancelMinutes: 0 });
    await db.insert(schema.hostCalendars).values({ userId: p.id, timeZone: ZONE, lengths: "30", noticeHours: 24, noticeMinutes: 1440, horizonWeeks: 2, breakMinutes: 5 });
    for (let weekday = 1; weekday <= 7; weekday++) await db.insert(schema.weeklyHours).values({ hostId: p.id, weekday, startMinute: 540, endMinute: 720 });
    await db.insert(schema.socialAccounts).values({ userId: p.id, network: "youtube", nameTyped: handle, nameKey: handle, url: `https://example.test/youtube/${handle}`, code: "check", codeExpiresAt: new Date(Date.now() + 86_400_000), claimedAt: new Date(), confirmedAt: new Date() });
    return { ...p, handle };
  }
  const statusOf = async (userId: string) => (await db.select({ status: schema.hostProfiles.status }).from(schema.hostProfiles).where(eq(schema.hostProfiles.userId, userId)))[0]?.status;
  const today = Temporal.Now.zonedDateTimeISO(ZONE).toPlainDate();
  /** A moment so many days from today, at this time of day in New York. */
  const at = (days: number, hour: number, minute = 0) => new Date(today.add({ days }).toPlainDateTime({ hour, minute }).toZonedDateTime(ZONE).epochMilliseconds);
  /** Asks the way the booking page does. */
  const ask = async (customer: Person, hostId: string, startsAt: Date) => {
    const offer = await B.offerOf(hostId);
    return (
      await B.askForCall({
        customer,
        hostId,
        startsAt,
        lengthMinutes: 30,
        note: "",
        requestKey: randomUUID(),
        agreedToCardTerms: true,
        seen: { pricePer15Cents: offer?.pricePer15Cents ?? -1, freeCancelMinutes: offer?.freeCancelMinutes ?? -1, cardTermsVersion: CARD_CONSENT_VERSION },
        now,
      })
    ).booking;
  };
  /** The sentence a step was refused with, or null when it went through. Anything that is not a refusal fails the journey. */
  const refusal = (work: Promise<unknown>): Promise<string | null> =>
    work.then(
      () => null,
      (error: unknown) => (error instanceof BookingError || error instanceof CalendarError ? error.message : Promise.reject(error)),
    );
  const booking = async (id: string) => (await db.select().from(schema.bookings).where(eq(schema.bookings.id, id)))[0];
  const requestEmail = async (host: Person) => (await db.select().from(schema.emailOutbox).where(like(schema.emailOutbox.dedupeKey, `requests:${host.id}:%`)))[0];
  const membershipOn = { on: true, pricePer15Cents: 800, includedMinutes: 120 };

  async function wipe() {
    const quiet = async (step: () => Promise<unknown>) =>
      step().catch((error) => {
        cleanUpFailures++;
        console.log(`   (clean-up: ${error instanceof Error ? error.message.split("\n")[0] : error})`);
      });
    const people = (await db.select({ id: schema.user.id }).from(schema.user).where(like(schema.user.id, MINE))).map((row) => row.id);
    if (people.length === 0) return;
    const bookings = (await db.select({ id: schema.bookings.id }).from(schema.bookings).where(or(like(schema.bookings.hostId, MINE), like(schema.bookings.customerId, MINE)))).map((row) => row.id);
    const calls = (await db.select({ id: schema.calls.id }).from(schema.calls).where(or(like(schema.calls.hostId, MINE), like(schema.calls.customerId, MINE)))).map((row) => row.id);
    if (bookings.length > 0) {
      await quiet(() => db.delete(schema.busyEntries).where(inArray(schema.busyEntries.bookingId, bookings)));
      await quiet(() => db.delete(schema.bookings).where(inArray(schema.bookings.id, bookings)));
    }
    await quiet(() => db.delete(schema.keptTimes).where(like(schema.keptTimes.hostId, MINE)));
    if (calls.length > 0) await quiet(() => db.delete(schema.calls).where(inArray(schema.calls.id, calls)));
    const steps: Array<() => Promise<unknown>> = [
      () => db.delete(schema.phoneNotices).where(like(schema.phoneNotices.userId, MINE)),
      () => db.delete(schema.messages).where(like(schema.messages.userId, MINE)),
      () => db.delete(schema.emailOutbox).where(like(schema.emailOutbox.to, `idcheck-${RUN}-%`)),
      () => db.delete(schema.identityChecks).where(like(schema.identityChecks.userId, MINE)),
      () => db.delete(schema.socialAccounts).where(like(schema.socialAccounts.userId, MINE)),
      () => db.delete(schema.weeklyHours).where(like(schema.weeklyHours.hostId, MINE)),
      () => db.delete(schema.hostCalendars).where(like(schema.hostCalendars.userId, MINE)),
      () => db.delete(schema.hostSettings).where(like(schema.hostSettings.userId, MINE)),
      () => db.delete(schema.hostProfiles).where(like(schema.hostProfiles.userId, MINE)),
      () => db.delete(schema.user).where(like(schema.user.id, MINE)),
    ];
    for (const step of steps) await quiet(step);
  }

  // The journeys ask for calls: "no new requests" is off for them, and put back as it was at the end.
  const before = await switches();
  try {
    if (before.requestsOff) await setSwitches({ requestsOff: false });

    console.log("\n1. Ana's page goes live with a proven account alone, and she can be asked");
    const ana = await newHost("ana");
    const ben = await person("ben", { identity: true });
    check("before anything is asked, her page waits and cannot be opened", (await statusOf(ana.id)) === "pending" && (await publicProfile(ana.handle)) === null);
    check("asked, the page goes live by itself: she has not done the identity check", (await db.transaction((tx) => approveIfReadyIn(tx, ana.id))) && (await statusOf(ana.id)) === "approved" && !(await identityState(ana.id)).passed);
    check("anyone can open it", (await publicProfile(ana.handle))?.userId === ana.id);
    check("for the screens she stands at \"to do\"", hostIdStand(await identityState(ana.id)) === "to_do");
    const first = await ask(ben, ana.id, at(3, 9));
    check("Ben's request reaches her and waits for her answer", first.stage === "waiting" && first.respondBy !== null);

    console.log("\n2. Until she has passed the check, every step that fixes a call is refused, and nothing changes");
    check("Accept is refused with its sentence", (await refusal(B.accept({ bookingId: first.id, hostId: ana.id, now }))) === HOST_ID_WORDS.refusedAccept);
    check("the request still waits, and no call was made", (await booking(first.id)).stage === "waiting" && (await booking(first.id)).callId === null);
    check("\"Available now\" cannot be switched on", (await refusal(N.setAvailableNow({ hostId: ana.id, on: true, now }))) === HOST_ID_WORDS.refusedNow);
    check("and she is not shown as available", (await db.select().from(schema.hostCalendars).where(eq(schema.hostCalendars.userId, ana.id)))[0].availableUntil === null);
    check("switching it off is never refused", (await refusal(N.setAvailableNow({ hostId: ana.id, on: false, now }))) === null);
    check("\"Propose another time\" is refused, and Ben's request is not ended by the try", (await refusal(K.proposeTime({ hostId: ana.id, bookingId: first.id, startsAt: at(4, 9), now }))) === HOST_ID_WORDS.refusedKeep && (await booking(first.id)).stage === "waiting");
    check("no time is kept for anyone", (await db.select().from(schema.keptTimes).where(eq(schema.keptTimes.hostId, ana.id))).length === 0);
    // A membership is for a host who charges: Paula has a price, a live page and no identity check.
    const paula = await newHost("paula", { price: 1000 });
    await db.transaction((tx) => approveIfReadyIn(tx, paula.id));
    check("a membership cannot be switched on: the page that shows what a change would do says why", (await O.previewOfferChange(paula.id, membershipOn)).problem === HOST_ID_WORDS.refusedMembership);
    check("and saving it is refused too", /Confirm who you are before you offer a membership/.test(await O.saveOffer(paula.id, membershipOn, (await O.previewOfferChange(paula.id, membershipOn)).mark, now).then(() => "", (error: Error) => error.message)));
    check("she has no membership", (await db.select().from(schema.membershipOffers).where(eq(schema.membershipOffers.hostId, paula.id))).length === 0);

    console.log("\n3. She is told when it matters: the email about a new request names the check");
    await tellHostsAboutNewRequests(now, ana.id);
    const told = await requestEmail(ana);
    // (The one button for it is on her requests, whose address the email carries: plans/176-two-steps-to-start.md.)
    check("the email about Ben's request says to confirm her ID, on her requests", Boolean(told?.body.includes(HOST_ID_WORDS.inEmail) && told.body.includes("/host/requests") && !told.body.includes("/identity")), told?.body);

    console.log("\n4. With the check passed, each of them works");
    await pass(ana);
    check("for the screens she now stands at \"passed\"", hostIdStand(await identityState(ana.id)) === "passed");
    const accepted = await B.accept({ bookingId: first.id, hostId: ana.id, now });
    check("Accept books the call", Boolean(accepted.callId) && (await booking(first.id)).stage === "accepted");
    const second = await ask(await person("cara", { identity: true }), ana.id, at(5, 9));
    const proposed = await K.proposeTime({ hostId: ana.id, bookingId: second.id, startsAt: at(6, 9), now });
    check("\"Propose another time\" keeps the new time and ends the old request", proposed.hostId === ana.id && (await booking(second.id)).stage === "passed_over");
    const on = await N.setAvailableNow({ hostId: ana.id, on: true, now });
    check("\"Available now\" switches on", on.on);
    await N.setAvailableNow({ hostId: ana.id, on: false, now });
    await pass(paula);
    check("and the membership is no longer refused for the identity check", (await O.previewOfferChange(paula.id, membershipOn)).problem !== HOST_ID_WORDS.refusedMembership);
    const dora = await newHost("dora");
    await db.transaction((tx) => approveIfReadyIn(tx, dora.id));
    await pass(dora);
    await ask(await person("eli", { identity: true }), dora.id, at(3, 9));
    await tellHostsAboutNewRequests(now, dora.id);
    const plain = await requestEmail(dora);
    check("a host who has passed gets the email about a new request without that sentence", Boolean(plain) && !plain.body.includes(HOST_ID_WORDS.inEmail) && !plain.body.includes("/identity"));

    console.log("\n5. A host who never does the check: the request runs out by itself, as any unanswered request does");
    const fay = await newHost("fay");
    await db.transaction((tx) => approveIfReadyIn(tx, fay.id));
    const unanswered = await ask(await person("gus", { identity: true }), fay.id, at(3, 9));
    await B.endUnanswered(new Date(unanswered.respondBy!.getTime() + MIN), fay.id);
    const ended = await booking(unanswered.id);
    check("it ends as \"ran out\", with the email every unanswered request gets", ended.stage === "ran_out" && (await db.select().from(schema.emailOutbox).where(eq(schema.emailOutbox.dedupeKey, `ran_out:${unanswered.id}:customer`))).length === 1, ended.stage);
  } catch (error) {
    check("the journeys ran to their end", false, error instanceof Error ? `${error.message}\n${error.stack}` : String(error));
  } finally {
    if (before.requestsOff) await setSwitches({ requestsOff: true });
    await wipe();
  }
  const left = (await db.select({ id: schema.user.id }).from(schema.user).where(like(schema.user.id, MINE))).length;
  console.log("\nAfterwards");
  check("everything this run made was deleted again", cleanUpFailures === 0 && left === 0, `${cleanUpFailures} step(s) failed, ${left} row(s) left`);

  console.log(failures === 0 ? "\nAll checks passed." : `\n${failures} check(s) FAILED.`);
  process.exit(failures === 0 ? 0 : 1);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
