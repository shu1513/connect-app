/**
 * Testing tool: a host who is not there for her booked calls (plans/99-host-misses-calls.md),
 * against the Stripe sandbox and the local database. No real money moves.
 *
 * What it proves: which calls count as missed and which do not; two in a row pause her hosting,
 * with everything that follows (nobody can book, coming calls cancelled, a held month let go, a
 * running month marked, the emails); at the month's end all unused money of a marked month goes
 * back to the member; she lifts the first pause herself, and her next booked call decides (there:
 * all is reset; not there: paused again, and only an admin lifts it); the admin's lift is a fresh
 * start; and running the helper again changes nothing.
 *
 * And the second reason for the same pause (plans/155-away-pause-invitation-and-note.md): a host who
 * gave no sign of life for 14 days while requests of three different people ran out. When it comes
 * and when not; that her booked calls stay booked and a waiting request ends; her members; that she
 * always lifts it herself; and that missed calls still pause her the first way, in its place.
 *
 * Members are made the real way (invited, joined, paid with a test card). Calls of the past are
 * written with their attendance record. The helper is kept to this script's own hosts
 * (`runMissedCalls(now, { hostIds })`), and a month's end is played for one month by its id, so
 * nothing here runs a job over the whole database.
 *
 * Needs: memberships on for everyone and "no new requests" off (where both start).
 * Usage: npx tsx scripts/missed-calls-check.ts            (everything)
 *        npx tsx scripts/missed-calls-check.ts --only=2   (one journey)
 */
import { config } from "dotenv";
config({ path: ".env.local", quiet: true });

import { randomUUID } from "node:crypto";
import { and, eq, inArray, like, or, sql } from "drizzle-orm";
import { CARD_CONSENT_VERSION, HOST_AWAY, NOT_ANSWERED, TIME_TAKEN } from "../src/lib/booking/rules";
import { requireLocalDatabase } from "./local-only";
import { endMoneyFor } from "../src/lib/call-page/end-words";
import { APP_NAME } from "../src/lib/home/app-name";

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
  const { switches } = await import("../src/lib/safety/switches");
  const C = await import("../src/lib/membership/charge");
  const { closeMonth } = await import("../src/lib/membership/close");
  const { sendPayBack } = await import("../src/lib/membership/payback");
  const J = await import("../src/lib/membership/join");
  const B = await import("../src/lib/membership/book");
  const { hostForMember, unusedGoesBackAt } = await import("../src/lib/membership/access");
  const { MembershipError, HOST_CALLS_PAUSE, resumeTerms } = await import("../src/lib/membership/rules");
  const { MEMBERSHIP_WORDING_VERSION: WORDING } = await import("../src/lib/membership/wording");
  const { offerOf, BookingError } = await import("../src/lib/booking/bookings");
  const { setAvailableNow } = await import("../src/lib/booking/now");
  const { NOW_WORDS } = await import("../src/lib/booking/now-words");
  const { runMissedCalls, runAwayPauses, takeCallsAgain, callsPauseOf, MissedCallsError } = await import("../src/lib/missed-calls/missed-calls");
  const { MISSED_CALLS_WORDS, pauseBox } = await import("../src/lib/missed-calls/words");
  const { writeMembershipReminders, membershipReminderProblem } = await import("../src/lib/notifications/membership-reminders");
  const { endCallNow } = await import("../src/lib/safety/calls");
  const { block, unblock } = await import("../src/lib/safety/blocks");
  const { endedNowOf } = await import("../src/lib/payments/owed");
  type Call = import("../src/db/schema").Call;

  const MIN = 60_000;
  const HOUR = 60 * MIN;
  const RUN = randomUUID().slice(0, 8);
  const months = schema.membershipMonths;
  const only = process.argv.find((arg) => arg.startsWith("--only="))?.slice(7).split(",").map(Number);
  type Person = { id: string; name: string; email: string };
  let made = 0;

  // ------------------------------------------------------------------------
  // Making people, hosts, members and calls
  // ------------------------------------------------------------------------
  async function person(kind: string): Promise<Person> {
    const id = `mx-${RUN}-${++made}-${kind}`;
    const stamp = new Date();
    const row = { id, name: `Missed check ${kind} ${made}`, email: `missedcalls-${RUN}-${made}@example.test` };
    await db.insert(schema.user).values({ ...row, emailVerified: true, adultConfirmedAt: stamp, termsAcceptedAt: stamp, termsVersion: "check", timeZone: "America/New_York" });
    return row;
  }
  /** A host with a regular price of $10.00 and a membership of 2 hours at $7.50 ($60.00 a month), open from 9 to 15 every day (New York time). */
  async function newHost(): Promise<Person> {
    const p = await person("host");
    const stamp = new Date();
    await db.insert(schema.hostProfiles).values({ userId: p.id, handle: `mx${RUN}${made}`, handleKey: `mx${RUN}${made}`, displayName: `Host ${made}`, pricePer15Cents: 1000, status: "approved", usConfirmedAt: stamp });
    await db.insert(schema.identityChecks).values({ userId: p.id, stripeSessionId: `vs_mx_${p.id}`, status: "verified", adult: true, verifiedName: "Check Host", checkedAt: new Date() });
    // (Marked as able to be paid: a payout account cannot be made ready from a script.)
    await db.insert(schema.hostSettings).values({ userId: p.id, payoutsReady: true, freeCancelMinutes: 0 }).onConflictDoNothing();
    await db.insert(schema.hostCalendars).values({ userId: p.id, timeZone: "America/New_York", lengths: "30", noticeHours: 24, noticeMinutes: 1440, horizonWeeks: 2, breakMinutes: 5 });
    for (let weekday = 1; weekday <= 7; weekday++) await db.insert(schema.weeklyHours).values({ hostId: p.id, weekday, startMinute: 540, endMinute: 900 });
    await db.insert(schema.membershipOffers).values({ hostId: p.id, on: true, pricePer15Cents: 750, includedMinutes: 120 });
    return p;
  }
  type There = [from: number, until: number] | null;
  /**
   * A booked call of the past with its record: who was in the room from which second to which.
   * `closed: false` leaves the room open (its record is not final). Its start is `hoursAgo` before now.
   */
  async function pastCall(host: Person, customer: Person, opts: { hoursAgo: number; host?: There; customer?: There; source?: string; cancelled?: boolean; closed?: boolean; judged?: boolean }): Promise<Call> {
    const startsAt = new Date(Math.floor((Date.now() - opts.hoursAgo * HOUR) / 1000) * 1000);
    const endsAt = new Date(startsAt.getTime() + 30 * MIN);
    const closedAt = opts.closed === false ? null : new Date(endsAt.getTime() + MIN);
    const [call] = await db
      .insert(schema.calls)
      .values({ hostId: host.id, customerId: customer.id, startsAt, endsAt, roomName: `missedcalls-${randomUUID()}`, pricePer15Cents: 0, closedAt, cancelledAt: opts.cancelled ? new Date(startsAt.getTime() - HOUR) : null, cancelledBy: opts.cancelled ? "customer" : null, missCheckedAt: opts.judged ? new Date() : null })
      .returning();
    await db.insert(schema.bookings).values({ hostId: host.id, customerId: customer.id, startsAt, endsAt, lengthMinutes: 30, breakMinutes: 5, pricePer15Cents: 0, totalCents: 0, freeCancelMinutes: 0, stage: opts.cancelled ? "cancelled" : "accepted", source: opts.source ?? "customer", requestKey: randomUUID(), callId: call.id });
    const there: Array<[string, There | undefined]> = [[host.id, opts.host], [customer.id, opts.customer]];
    for (const [id, stretch] of there) {
      if (!stretch) continue;
      const event = (type: string, offset: number) => ({ provider: "livekit", providerEventId: `EV_${randomUUID()}`, callId: call.id, type, roomSessionId: `RM_${call.id.slice(0, 8)}`, participantIdentity: id, participantSessionId: `PA_${id.slice(-6)}_${randomUUID().slice(0, 6)}`, providerTime: new Date(startsAt.getTime() + offset * 1000), payload: "{}" });
      const joined = event("participant_joined", stretch[0]);
      await db.insert(schema.attendanceEvents).values([joined, { ...event("participant_left", stretch[1]), participantSessionId: joined.participantSessionId }]);
    }
    return call;
  }
  const WAITED: There = [0, 600];
  /** She was not there at all; the customer waited ten minutes. */
  const missed = (host: Person, customer: Person, hoursAgo: number) => pastCall(host, customer, { hoursAgo, customer: WAITED });
  /** Both were there for the whole call. */
  const held = (host: Person, customer: Person, hoursAgo: number) => pastCall(host, customer, { hoursAgo, host: [0, 1800], customer: [0, 1800] });

  type Made = { host: Person; member: Person; membershipId: string; monthId: string };
  /** A member the real way: invited, joined with the box ticked, paid (the month is held), and, unless told otherwise, the money taken (the month runs). */
  async function member(host: Person, opts: { take?: boolean } = {}): Promise<Made> {
    const who = await person("member");
    // The two have had a call, so she can invite the person. (Already judged: it plays no part in her count.)
    await pastCall(host, who, { hoursAgo: 24 * 20, host: [0, 1800], customer: [0, 1800], judged: true });
    const invitation = await J.invite({ hostId: host.id, customerId: who.id, now: new Date() });
    const started = await J.join({ customerId: who.id, inviteId: invitation.inviteId, requestId: randomUUID(), agreed: true, wordingVersion: WORDING, now: new Date() });
    await C.payNow({ monthId: started.monthId, memberId: who.id });
    await stripe().paymentIntents.confirm((await M(started.monthId)).stripePaymentIntentId!, { payment_method: "pm_card_visa", return_url: "https://example.com/return" });
    await C.syncMonth(started.monthId, new Date());
    if (opts.take !== false) await C.takeNow(started.monthId, new Date());
    return { host, member: who, ...started };
  }
  /** A call booked from the member's time, at their first open time. */
  async function memberBooks(m: Made): Promise<Call> {
    const now = new Date();
    const view = await B.memberBookingView(m.member.id, m.host.id, now);
    if (!view) throw new Error("the member cannot book");
    const [first] = await B.memberOpenTimes(view, 30, now);
    const month = await M(m.monthId);
    const result = await B.bookAsMember({ customer: m.member, hostId: m.host.id, startsAt: first.startsAt, lengthMinutes: 30, requestKey: randomUUID(), seen: { pricePer15Cents: month.pricePer15Cents, freeCancelMinutes: view.offer.freeCancelMinutes, wordsVersion: CARD_CONSENT_VERSION }, now });
    if (result.outcome !== "booked") throw new Error(`could not book: ${result.outcome} ${result.message}`);
    return (await db.select().from(schema.calls).where(eq(schema.calls.id, result.booking.callId!)))[0];
  }

  // ------------------------------------------------------------------------
  // Reading
  // ------------------------------------------------------------------------
  const M = async (id: string) => (await db.select().from(months).where(eq(months.id, id)))[0];
  const MS = async (id: string) => (await db.select().from(schema.memberships).where(eq(schema.memberships.id, id)))[0];
  const P = async (host: Person) => (await db.select().from(schema.hostProfiles).where(eq(schema.hostProfiles.userId, host.id)))[0];
  const callNow = async (call: Call) => (await db.select().from(schema.calls).where(eq(schema.calls.id, call.id)))[0];
  const count = async (host: Person) => {
    const p = await P(host);
    return `${p.callsPausedAt ? `paused:${p.callsPauseLift}` : "taking"} count:${p.missedInARow} trial:${p.callsOnTrial}`;
  };
  const emails = async (to: string, subject: string) => (await db.select().from(schema.emailOutbox).where(and(eq(schema.emailOutbox.to, to), like(schema.emailOutbox.subject, `%${subject}%`)))).map((row) => row.body);
  const founderEmails = async (host: Person) => (await db.select().from(schema.emailOutbox).where(like(schema.emailOutbox.dedupeKey, `calls-paused:${host.id}:%:founder:%`))).length;
  /** The helper's round, kept to this script's own host. */
  const round = (host: Person, now = new Date()) => runMissedCalls(now, { hostIds: [host.id] });

  // ------------------------------------------------------------------------
  // A host who is away (plans/155)
  // ------------------------------------------------------------------------
  const DAY = 24 * HOUR;
  /** The hourly look for hosts who are away, kept to this script's own host. Returns how many were paused. */
  const awayRound = (host: Person, now = new Date()) => runAwayPauses(now, { hostIds: [host.id] });
  /** Her last sign of life, written as it would stand `days` days later. */
  const lastSeen = (host: Person, daysAgo: number, from = new Date()) => db.update(schema.user).set({ hostLastActiveAt: new Date(from.getTime() - daysAgo * DAY) }).where(eq(schema.user.id, host.id));
  const request = (host: Person, customer: Person, startsAt: Date) => ({ hostId: host.id, customerId: customer.id, startsAt, endsAt: new Date(startsAt.getTime() + 30 * MIN), lengthMinutes: 30, breakMinutes: 5, pricePer15Cents: 1000, totalCents: 2000, freeCancelMinutes: 0, requestKey: randomUUID() });
  /** A request that ended `daysAgo` days ago: by default one for a later time that she left without an answer. */
  async function ranOut(host: Person, customer: Person, daysAgo: number, opts: { source?: string; reason?: string; stage?: string; from?: Date } = {}) {
    const endedAt = new Date((opts.from ?? new Date()).getTime() - daysAgo * DAY);
    await db.insert(schema.bookings).values({ ...request(host, customer, new Date(endedAt.getTime() + 2 * DAY)), stage: opts.stage ?? "ran_out", source: opts.source ?? "customer", endedReason: opts.reason ?? NOT_ANSWERED, requestedAt: new Date(endedAt.getTime() - DAY), respondBy: endedAt, endedAt });
  }
  /** A request that waits for her answer now. */
  async function waiting(host: Person, customer: Person) {
    const [row] = await db.insert(schema.bookings).values({ ...request(host, customer, new Date(Date.now() + 3 * DAY)), stage: "waiting", source: "customer", requestedAt: new Date(Date.now() - HOUR), respondBy: new Date(Date.now() + 23 * HOUR) }).returning();
    return row;
  }
  /** A call a customer has booked with her, `daysAhead` days from now. */
  async function comingCall(host: Person, customer: Person, daysAhead: number): Promise<Call> {
    const startsAt = new Date(Math.floor((Date.now() + daysAhead * DAY) / 1000) * 1000);
    const endsAt = new Date(startsAt.getTime() + 30 * MIN);
    const [call] = await db.insert(schema.calls).values({ hostId: host.id, customerId: customer.id, startsAt, endsAt, roomName: `missedcalls-${randomUUID()}`, pricePer15Cents: 0 }).returning();
    await db.insert(schema.bookings).values({ ...request(host, customer, startsAt), pricePer15Cents: 0, totalCents: 0, stage: "accepted", source: "customer", callId: call.id });
    return call;
  }
  /** Three different people whose requests she left without an answer, 9, 6 and 3 days before `from`. */
  async function threeUnanswered(host: Person, from = new Date()): Promise<Person[]> {
    const people = [await person("customer"), await person("customer"), await person("customer")];
    for (const [index, who] of people.entries()) await ranOut(host, who, 9 - 3 * index, { from });
    return people;
  }
  const away = async (host: Person) => {
    const p = await P(host);
    return `${p.callsPausedAt ? `paused:${p.callsPauseReason ?? "missed"}:${p.callsPauseLift}` : "taking"} count:${p.missedInARow} trial:${p.callsOnTrial}`;
  };
  const refused = (work: Promise<unknown>) =>
    work.then(
      () => null,
      (error: unknown) => (error instanceof BookingError || error instanceof MembershipError || error instanceof MissedCallsError ? error.message || "refused" : Promise.reject(error)),
    );

  // ------------------------------------------------------------------------
  // Cleaning up: only what this run made (ids starting "mx-" and this run's own mark), never another run's
  // ------------------------------------------------------------------------
  const MINE = `mx-${RUN}-%`;
  let cleanUpFailures = 0;
  async function letGoAtStripe(intentId: string) {
    try {
      await stripe().paymentIntents.cancel(intentId);
    } catch {
      const intent = await stripe().paymentIntents.retrieve(intentId).catch(() => null);
      if (!intent || (intent.status !== "canceled" && intent.status !== "succeeded")) {
        cleanUpFailures++;
        console.log(`   (clean-up: the test hold ${intentId} could not be let go at Stripe)`);
      }
    }
  }
  async function wipe(everything = false) {
    const quiet = async (step: () => Promise<unknown>) =>
      step().catch((error) => {
        cleanUpFailures++;
        console.log(`   (clean-up: ${error instanceof Error ? error.message.split("\n")[0] : error})`);
      });
    const ids = (await db.select({ id: schema.memberships.id }).from(schema.memberships).where(or(like(schema.memberships.hostId, MINE), like(schema.memberships.customerId, MINE)))).map((row) => row.id);
    const theirMonths = ids.length > 0 ? await db.select().from(months).where(inArray(months.membershipId, ids)) : [];
    const monthIds = theirMonths.map((month) => month.id);
    const theirCalls = (await db.select({ id: schema.calls.id }).from(schema.calls).where(or(like(schema.calls.hostId, MINE), like(schema.calls.customerId, MINE)))).map((row) => row.id);
    // Nothing stays held on a test card.
    for (const month of theirMonths) {
      if (month.stripePaymentIntentId && (month.status === "to_pay" || month.status === "held")) await letGoAtStripe(month.stripePaymentIntentId);
    }
    const theirPayments = await db
      .select({ id: schema.payments.id })
      .from(schema.payments)
      .where(or(theirCalls.length > 0 ? inArray(schema.payments.callId, theirCalls) : undefined, monthIds.length > 0 ? inArray(schema.payments.monthId, monthIds) : undefined, sql`false`));
    const paymentIds = theirPayments.map((row) => row.id);
    if (monthIds.length > 0) await quiet(() => db.delete(schema.membershipRefunds).where(inArray(schema.membershipRefunds.monthId, monthIds)));
    if (paymentIds.length > 0) {
      await quiet(() => db.delete(schema.ledgerEntries).where(inArray(schema.ledgerEntries.paymentId, paymentIds)));
      await quiet(() => db.delete(schema.moneyOperations).where(inArray(schema.moneyOperations.paymentId, paymentIds)));
      await quiet(() => db.delete(schema.payments).where(inArray(schema.payments.id, paymentIds)));
    }
    const theirBookings = (await db.select({ id: schema.bookings.id }).from(schema.bookings).where(or(like(schema.bookings.hostId, MINE), like(schema.bookings.customerId, MINE)))).map((row) => row.id);
    if (theirBookings.length > 0) {
      await quiet(() => db.delete(schema.busyEntries).where(inArray(schema.busyEntries.bookingId, theirBookings)));
      await quiet(() => db.delete(schema.bookingCards).where(inArray(schema.bookingCards.bookingId, theirBookings)));
      await quiet(() => db.delete(schema.bookings).where(inArray(schema.bookings.id, theirBookings)));
    }
    if (theirCalls.length > 0) {
      await quiet(() => db.delete(schema.attendanceEvents).where(inArray(schema.attendanceEvents.callId, theirCalls)));
      await quiet(() => db.delete(schema.calls).where(inArray(schema.calls.id, theirCalls)));
    }
    if (ids.length > 0) {
      if (monthIds.length > 0) {
        await quiet(() => db.delete(schema.ledgerEntries).where(inArray(schema.ledgerEntries.monthId, monthIds)));
        await quiet(() => db.delete(schema.moneyOperations).where(inArray(schema.moneyOperations.monthId, monthIds)));
      }
      await quiet(() => db.update(schema.memberships).set({ currentMonthId: null, agreementId: null, offerMonthId: null }).where(inArray(schema.memberships.id, ids)));
      if (monthIds.length > 0) await quiet(() => db.delete(months).where(inArray(months.id, monthIds)));
      await quiet(() => db.delete(schema.membershipCards).where(inArray(schema.membershipCards.membershipId, ids)));
      await quiet(() => db.delete(schema.membershipAgreements).where(inArray(schema.membershipAgreements.membershipId, ids)));
      await quiet(() => db.delete(schema.membershipInvitations).where(inArray(schema.membershipInvitations.membershipId, ids)));
      await quiet(() => db.delete(schema.memberships).where(inArray(schema.memberships.id, ids)));
    }
    if (!everything) return;
    const steps: Array<() => Promise<unknown>> = [
      () => db.delete(schema.blocks).where(or(like(schema.blocks.blockerId, MINE), like(schema.blocks.blockedId, MINE))),
      () => db.delete(schema.adminActions).where(like(schema.adminActions.targetUserId, MINE)),
      () => db.delete(schema.weeklyHours).where(like(schema.weeklyHours.hostId, MINE)),
      () => db.delete(schema.hostCalendars).where(like(schema.hostCalendars.userId, MINE)),
      () => db.delete(schema.membershipOffers).where(like(schema.membershipOffers.hostId, MINE)),
      () => db.delete(schema.hostSettings).where(like(schema.hostSettings.userId, MINE)),
      () => db.delete(schema.hostProfiles).where(like(schema.hostProfiles.userId, MINE)),
      () => db.delete(schema.stripeCustomers).where(like(schema.stripeCustomers.userId, MINE)),
      () => db.delete(schema.emailOutbox).where(or(like(schema.emailOutbox.to, `missedcalls-${RUN}-%`), like(schema.emailOutbox.dedupeKey, `calls-paused:mx-${RUN}-%`))),
      () => db.delete(schema.messages).where(like(schema.messages.userId, MINE)),
      () => db.delete(schema.session).where(like(schema.session.userId, MINE)),
      () => db.delete(schema.identityChecks).where(like(schema.identityChecks.userId, MINE)),
      () => db.delete(schema.user).where(like(schema.user.id, MINE)),
    ];
    for (const step of steps) await quiet(step);
  }

  const journeys: Array<[string, () => Promise<void>]> = [];
  const journey = (title: string, run: () => Promise<void>) => journeys.push([title, run]);

  // ========================================================================
  journey("Which calls count, and that two in a row pause her", async () => {
    const hana = await newHost();
    const dan = await person("customer");
    const cory = await person("customer");

    const first = await missed(hana, dan, 60);
    await round(hana);
    check("one missed booked call is counted and pauses nothing", (await count(hana)) === "taking count:1 trial:false" && (await callNow(first)).hostMissed === true, await count(hana));
    check("after one missed call she can still be booked", (await offerOf(hana.id)) !== null);

    // She came 20 minutes late and stayed 5 minutes: she came.
    const late = await pastCall(hana, cory, { hoursAgo: 56, host: [1200, 1500], customer: [0, 1800] });
    await round(hana);
    check("a call she joined, however late, is not missed, and the count starts again", (await count(hana)) === "taking count:0 trial:false" && (await callNow(late)).hostMissed === false, await count(hana));

    // All in one round, in the order the calls were to start.
    const a = await missed(hana, dan, 50);
    const nobody = await pastCall(hana, cory, { hoursAgo: 48 });
    const cancelled = await pastCall(hana, cory, { hoursAgo: 46, customer: WAITED, cancelled: true });
    const instant = await pastCall(hana, cory, { hoursAgo: 44, customer: WAITED, source: "now" });
    const open = await pastCall(hana, cory, { hoursAgo: 43, closed: false });
    await round(hana);
    check("a call nobody came to, a cancelled call and a call from Available now count neither way", (await count(hana)) === "taking count:1 trial:false", await count(hana));
    const judged = await Promise.all([a, nobody, cancelled, instant, open].map(callNow));
    check("each of them is written down as what it was", judged.map((call) => String(call.hostMissed)).join(",") === "true,null,null,null,null" && judged.slice(0, 4).every((call) => call.missCheckedAt !== null), judged.map((call) => `${call.hostMissed}/${Boolean(call.missCheckedAt)}`).join(" "));
    check("a call whose room is still open is not judged yet", (await callNow(open)).missCheckedAt === null);
    // Its room is closed now (nobody came to it). While it stood open, a miss after it would not have been counted:
    // the last journey shows that.
    await db.update(schema.calls).set({ closedAt: new Date(open.endsAt.getTime() + MIN) }).where(eq(schema.calls.id, open.id));

    const b = await missed(hana, cory, 40);
    await round(hana);
    check("the second missed call in a row pauses her, and she can lift it herself", (await count(hana)) === "paused:host count:0 trial:false", await count(hana));
    const pause = await callsPauseOf(hana.id);
    check("her box names the two calls, the earlier first", pause?.lift === "host" && pause.missed.length === 2 && pause.missed[0].startsAt.getTime() === a.startsAt.getTime() && pause.missed[1].startsAt.getTime() === b.startsAt.getTime() && pause.missed[0].name === dan.name && pause.missed[1].name === cory.name, pause);
    const box = pause ? pauseBox({ lift: pause.lift, missed: pause.missed, supportEmail: "help@example.test" }) : null;
    check("the box has the button and says what a next miss does", box?.button === MISSED_CALLS_WORDS.button && JSON.stringify(box.paragraphs).includes(`only ${APP_NAME} can start it again`));
    const toHana = await emails(hana.email, `You are not taking calls on ${APP_NAME} at the moment`);
    check("she is emailed once, with both calls and the way back", toHana.length === 1 && toHana[0].includes(`with ${dan.name} on `) && toHana[0].includes(`with ${cory.name} on `) && toHana[0].includes('press "Take calls again"'), toHana);
    check("the founder is not written to for the first pause", (await founderEmails(hana)) === 0);

    check("nobody can book her or ask her for a call", (await offerOf(hana.id)) === null && (await offerOf(hana.id, db, { forMember: true })) === null);
    check('she cannot switch "Available now" on, and is told why', (await refused(setAvailableNow({ hostId: hana.id, on: true, now: new Date() }))) === NOW_WORDS.notTakingCalls);
    const stranger = await person("customer");
    await pastCall(hana, stranger, { hoursAgo: 24 * 20, host: [0, 1800], customer: [0, 1800], judged: true });
    check("she cannot invite a new member", ((await refused(J.invite({ hostId: hana.id, customerId: stranger.id, now: new Date() }))) ?? "").includes("not taking calls"));

    // While she is paused nothing counts, and running the helper again changes nothing.
    await db.update(schema.calls).set({ closedAt: new Date(open.endsAt.getTime() + MIN) }).where(eq(schema.calls.id, open.id));
    await round(hana);
    await round(hana);
    check("a call judged while she is paused changes nothing", (await count(hana)) === "paused:host count:0 trial:false" && (await callNow(open)).missCheckedAt !== null, await count(hana));
    check("a second and third round send no second email", (await emails(hana.email, `You are not taking calls on ${APP_NAME} at the moment`)).length === 1);
  });

  // ========================================================================
  journey("The pause and her members: a running month, a month only held, a coming call, and the month's end", async () => {
    const hana = await newHost();
    const cory = await member(hana);
    const eve = await member(hana, { take: false });
    const dan = await person("customer");
    const coming = await memberBooks(cory);
    const before = await M(cory.monthId);
    check("before: Cory's month runs with $60.00, of which $15.00 is set aside for his call", before.status === "running" && before.totalCents === 6000 && before.setAsideCents === 1500 && before.freeCents === 4500, `${before.status} ${before.freeCents}/${before.setAsideCents}`);
    check("before: Eve's month is only held", (await M(eve.monthId)).status === "held");

    await missed(hana, dan, 30);
    // (Cory's is a member's booking: the judging reads the booking's kind from the database.)
    await pastCall(hana, cory.member, { hoursAgo: 26, customer: WAITED, source: "member" });
    await round(hana);
    check("two missed calls in a row pause her", (await count(hana)) === "paused:host count:0 trial:false", await count(hana));

    const marked = await M(cory.monthId);
    const coryNow = await MS(cory.membershipId);
    check("Cory's running month goes on and is marked; his membership stays active", marked.status === "running" && marked.hostCallsPausedAt !== null && coryNow.status === "active", `${marked.status} ${coryNow.status}`);
    check("Cory's coming call is cancelled, and its $15.00 is free again", (await callNow(coming)).cancelledAt !== null && marked.setAsideCents === 0 && marked.freeCents === 6000, `${marked.freeCents}/${marked.setAsideCents}`);
    const toCory = await emails(cory.member.email, "");
    // No email about the pause itself (plans/155, rule 6a): only the one about his cancelled call. Her page tells him what happens to his month.
    check("Cory gets no email that she is not taking calls", !toCory.some((text) => text.includes("is not taking calls on")), toCory.map((text) => text.slice(0, 80)));
    check("her page tells Cory when his unused time goes back to his card: at his month's end", (await unusedGoesBackAt(cory.member.id, hana.id, new Date()))?.getTime() === marked.endsAt?.getTime() && (await unusedGoesBackAt(dan.id, hana.id, new Date())) === null);
    check("Cory cannot book with his time while she is paused", (await B.memberBookingView(cory.member.id, hana.id, new Date())) === null || (await hostForMember(cory.member.id, hana.id))?.canBook === false);

    const eveMonth = await M(eve.monthId);
    const eveNow = await MS(eve.membershipId);
    check("Eve's held month is given up and her membership is paused, with the reason", eveMonth.endedHow !== null && eveNow.status === "paused" && eveNow.pausedReason === HOST_CALLS_PAUSE, `${eveMonth.status}/${eveMonth.endedHow} ${eveNow.status}/${eveNow.pausedReason}`);
    const eveIntent = await stripe().paymentIntents.retrieve(eveMonth.stripePaymentIntentId!);
    check("Stripe has let go of the hold on Eve's card: nothing was charged", eveIntent.status === "canceled" && eveIntent.amount_received === 0, eveIntent.status);
    const [offer] = await db.select().from(schema.membershipOffers).where(eq(schema.membershipOffers.hostId, hana.id));
    const resume = () => J.resume({ customerId: eve.member.id, membershipId: eve.membershipId, requestId: randomUUID(), agreed: true, offerVersion: offer.version, wordingVersion: WORDING, now: new Date() });
    check("Eve gets no email that her membership is paused: her pause is the reason (plans/155, rule 6a)", (await emails(eve.member.email, "is paused")).length === 0);
    check("while she is paused, no reminder of a renewal is written for Cory's month: no new month is charged", (await writeMembershipReminders(new Date(marked.endsAt!.getTime() - 24 * HOUR), { monthIds: [cory.monthId] })) === 0);
    check("Eve cannot resume while the host is paused, and is told why", (await hostForMember(eve.member.id, hana.id))?.notTakingCalls === true && ((await refused(resume())) ?? "").includes("not taking calls"));

    // The month's end, played for this one month.
    const end = marked.endsAt!;
    await closeMonth(cory.monthId, end);
    for (let tries = 0; tries < 5; tries++) {
      const owed = await db.select().from(schema.membershipRefunds).where(and(eq(schema.membershipRefunds.monthId, cory.monthId), sql`${schema.membershipRefunds.status} <> 'done'`));
      if (owed.length === 0) break;
      for (const line of owed) await sendPayBack(line.id, new Date(end.getTime() + HOUR));
    }
    const closed = await M(cory.monthId);
    check("at the month's end all of Cory's unused $60.00 is paid back, and nothing expires to the host", closed.paidBackCents === 6000 && closed.expiredCents === 0 && closed.usedCents === 0 && closed.toPayBackCents === 0, `${closed.freeCents}/${closed.setAsideCents}/${closed.usedCents}/${closed.expiredCents}/${closed.toPayBackCents}/${closed.paidBackCents}`);
    const atStripe = await stripe().refunds.list({ payment_intent: closed.stripePaymentIntentId!, limit: 100 });
    const back = atStripe.data.filter((refund) => refund.status === "succeeded").reduce((total, refund) => total + refund.amount, 0);
    check("Stripe has paid the $60.00 back to Cory's card", back === 6000, back);
    const coryAfter = await MS(cory.membershipId);
    const all = await db.select().from(months).where(eq(months.membershipId, cory.membershipId));
    check("no new month begins: Cory's membership is paused, not ended, with the reason", coryAfter.status === "paused" && coryAfter.pausedReason === HOST_CALLS_PAUSE && all.length === 1, `${coryAfter.status}/${coryAfter.pausedReason} months:${all.length}`);

    // She starts again: both members are told, and both can resume.
    const lift = await takeCallsAgain({ hostId: hana.id, by: "host", now: new Date() });
    check("she lifted the pause herself: her next booked call decides", (await count(hana)) === "taking count:0 trial:true" && lift.membersTold === 2, `${await count(hana)} told:${lift.membersTold}`);
    check("she can be booked again", (await offerOf(hana.id)) !== null);
    const again = [await emails(cory.member.email, "You can resume your membership with"), await emails(eve.member.email, "You can resume your membership with")];
    check("Cory and Eve, both paused members by now, are each told once that she takes calls again and that they can resume", again[0].length === 1 && again[1].length === 1 && again[0][0].includes(`is taking calls on ${APP_NAME} again`), again.map((list) => list.length));
    const terms = resumeTerms(await MS(eve.membershipId), offer);
    check("Eve keeps her price and her time when she resumes", terms.kept && terms.pricePer15Cents === 750 && terms.includedMinutes === 120, terms);
    const resumed = await resume();
    const eveNext = await M(resumed.monthId);
    check("Eve can resume now: a new month begins at her price, and it is not marked", (await hostForMember(eve.member.id, hana.id))?.notTakingCalls === false && eveNext.pricePer15Cents === 750 && eveNext.hostCallsPausedAt === null && eveNext.id !== eve.monthId, `${eveNext.status} ${eveNext.pricePer15Cents}`);
    await takeCallsAgain({ hostId: hana.id, by: "host", now: new Date() });
    check("pressing a second time changes nothing and writes to nobody again", (await count(hana)) === "taking count:0 trial:true" && (await emails(cory.member.email, "You can resume your membership with")).length === 1);
  });

  // ========================================================================
  journey("She starts again before the month's end: the member's unused money still goes back, and the membership goes on", async () => {
    const hana = await newHost();
    const cory = await member(hana);
    const dan = await person("customer");
    await missed(hana, dan, 30);
    await missed(hana, dan, 26);
    await round(hana);
    await takeCallsAgain({ hostId: hana.id, by: "host", now: new Date() });
    const month = await M(cory.monthId);
    check("the month stays marked after she started again", month.hostCallsPausedAt !== null && month.status === "running");
    check("Cory can book again with his time", (await B.memberBookingView(cory.member.id, hana.id, new Date())) !== null);
    const told = await emails(cory.member.email, "is taking calls");
    check("Cory, whose month still runs, gets no email about her pause or its end, and her page no longer has the line", told.length === 0 && (await unusedGoesBackAt(cory.member.id, hana.id, new Date())) === null, told.length);
    const end = month.endsAt!;
    // She is back, so the month renews like any other: its member is reminded, as the Payment Terms promise, with what is true for a marked month.
    check("Cory is reminded of the renewal once she is back", (await writeMembershipReminders(new Date(end.getTime() - 24 * HOUR), { monthIds: [cory.monthId] })) === 1);
    const [reminder] = await db.select().from(schema.emailOutbox).where(eq(schema.emailOutbox.dedupeKey, `month-reminder:${cory.monthId}`));
    check("the reminder says his unused time goes back to his card, and not that it expires", Boolean(reminder?.body.includes("Time you have not used by then goes back to your card.")) && !reminder?.body.includes("expires and is not paid back"), reminder?.body.slice(0, 200));
    check("and it is still true when its turn to be sent comes", reminder ? (await membershipReminderProblem(cory.monthId, reminder)) === null : false, reminder ? await membershipReminderProblem(cory.monthId, reminder) : "no reminder");
    await closeMonth(cory.monthId, end);
    for (let tries = 0; tries < 5; tries++) {
      const owed = await db.select().from(schema.membershipRefunds).where(and(eq(schema.membershipRefunds.monthId, cory.monthId), sql`${schema.membershipRefunds.status} <> 'done'`));
      if (owed.length === 0) break;
      for (const line of owed) await sendPayBack(line.id, new Date(end.getTime() + HOUR));
    }
    const closed = await M(cory.monthId);
    check("all of the unused $60.00 of that month is paid back to Cory", closed.paidBackCents === 6000 && closed.expiredCents === 0, `${closed.expiredCents}/${closed.paidBackCents}`);
    const after = await MS(cory.membershipId);
    const all = await db.select().from(months).where(eq(months.membershipId, cory.membershipId));
    check("the membership is renewed as usual: a second month begins, and it is not marked", after.status === "active" && all.length === 2 && all.some((one) => one.number === 2 && one.hostCallsPausedAt === null), `${after.status} months:${all.length}`);
  });

  // ========================================================================
  journey("After she started again: her next booked call decides", async () => {
    // There for it: everything is reset.
    const hana = await newHost();
    const dan = await person("customer");
    await missed(hana, dan, 30);
    await missed(hana, dan, 26);
    await round(hana);
    // (The lift is put 10 hours back, so that calls "after it" can lie in the past.)
    const lifted = new Date(Date.now() - 10 * HOUR);
    await takeCallsAgain({ hostId: hana.id, by: "host", now: lifted });
    const old = await missed(hana, dan, 12);
    await round(hana);
    check("a call that was to start before she lifted the pause does not decide", (await count(hana)) === "taking count:0 trial:true" && (await callNow(old)).hostMissed === true, await count(hana));
    await held(hana, dan, 8);
    await round(hana);
    check("she was there for her next booked call: everything is reset", (await count(hana)) === "taking count:0 trial:false", await count(hana));
    await missed(hana, dan, 6);
    await round(hana);
    check("one missed call after that is one, as for anyone", (await count(hana)) === "taking count:1 trial:false", await count(hana));
    await missed(hana, dan, 4);
    await round(hana);
    check("and a second in a row pauses her the first way again: she can lift it herself", (await count(hana)) === "paused:host count:0 trial:false", await count(hana));

    // Not there for it: paused again, and only an admin lifts it.
    const ines = await newHost();
    const cory = await member(ines);
    await missed(ines, dan, 30);
    await missed(ines, dan, 26);
    await round(ines);
    const markedFirst = (await M(cory.monthId)).hostCallsPausedAt;
    await takeCallsAgain({ hostId: ines.id, by: "host", now: lifted });
    const trial = await missed(ines, cory.member, 8);
    await round(ines);
    check("she missed her next booked call: paused again, and only an admin can lift it", (await count(ines)) === "paused:admin count:0 trial:false", await count(ines));
    const pause = await callsPauseOf(ines.id);
    check("her box names that one call and has no button", pause?.lift === "admin" && pause.missed.length === 1 && pause.missed[0].startsAt.getTime() === trial.startsAt.getTime() && pauseBox({ lift: "admin", missed: pause.missed, supportEmail: "help@example.test" }).button === null, pause);
    check("she is emailed that her hosting is paused again", (await emails(ines.email, `Your hosting on ${APP_NAME} is paused again`)).length === 1);
    const admins = await db.select({ id: schema.admins.userId }).from(schema.admins);
    check("the founder is written to, once for each admin", (await founderEmails(ines)) === admins.length && admins.length > 0, `${await founderEmails(ines)} of ${admins.length}`);
    check("the member's running month is marked once, at the first pause", markedFirst !== null && (await M(cory.monthId)).hostCallsPausedAt?.getTime() === markedFirst.getTime());
    check("the member gets no email at either of the two pauses", (await emails(cory.member.email, "is not taking calls at the moment")).length === 0, (await emails(cory.member.email, "is not taking calls at the moment")).length);
    check("she cannot lift this pause herself, and is told where to write", ((await refused(takeCallsAgain({ hostId: ines.id, by: "host", now: new Date() }))) ?? "").startsWith(`Only ${APP_NAME} can start your hosting again.`) && (await count(ines)) === "paused:admin count:0 trial:false");

    await takeCallsAgain({ hostId: ines.id, by: "admin", now: new Date(Date.now() - 3 * HOUR) });
    check("an admin lifts it: a fresh start, with no call on trial", (await count(ines)) === "taking count:0 trial:false" && (await offerOf(ines.id)) !== null, await count(ines));
    await missed(ines, dan, 2);
    await round(ines);
    check("after the admin's lift one missed call is one, and pauses nothing", (await count(ines)) === "taking count:1 trial:false", await count(ines));
  });

  // ========================================================================
  journey("Accounts that are paused or closed", async () => {
    const hana = await newHost();
    const dan = await person("customer");
    await missed(hana, dan, 30);
    await missed(hana, dan, 26);
    await round(hana);
    // Her whole account is paused by Connect meanwhile (another rule): she cannot start hosting again from under it.
    await db.update(schema.user).set({ pausedAt: new Date() }).where(eq(schema.user.id, hana.id));
    check("a host whose account is paused cannot lift the pause for missed calls", (await refused(takeCallsAgain({ hostId: hana.id, by: "host", now: new Date() }))) === MISSED_CALLS_WORDS.accountPaused && (await count(hana)) === "paused:host count:0 trial:false");
    await db.update(schema.user).set({ pausedAt: null }).where(eq(schema.user.id, hana.id));

    const gone = await newHost();
    await db.update(schema.user).set({ closedAt: new Date() }).where(eq(schema.user.id, gone.id));
    await missed(gone, dan, 30);
    await missed(gone, dan, 26);
    await round(gone);
    check("a closed account is not counted or paused, and gets no email", (await count(gone)) === "taking count:0 trial:false" && (await emails(gone.email, "")).length === 0, await count(gone));
  });

  // ========================================================================
  journey("When the helper catches up: the order of the calls holds", async () => {
    // Three missed calls are judged in one round: the second pauses her, and the box and the email name the first two.
    const hana = await newHost();
    const dan = await person("customer");
    const cory = await person("customer");
    const eve = await person("customer");
    const one = await missed(hana, dan, 30);
    const two = await missed(hana, cory, 26);
    const three = await missed(hana, eve, 22);
    await round(hana);
    const pause = await callsPauseOf(hana.id);
    check("three misses in one round: she is paused, and her box names the first two, as her email does", pause?.missed.length === 2 && pause.missed[0].startsAt.getTime() === one.startsAt.getTime() && pause.missed[1].startsAt.getTime() === two.startsAt.getTime() && (await callNow(three)).hostMissed === true, pause);
    const text = (await emails(hana.email, `You are not taking calls on ${APP_NAME} at the moment`))[0] ?? "";
    check("her email names the same two calls", text.includes(`with ${dan.name} on `) && text.includes(`with ${cory.name} on `) && !text.includes(eve.name), text.slice(0, 200));

    // A call she was there for, whose room is not written down as closed yet, stands between two misses.
    const ines = await newHost();
    await missed(ines, dan, 20);
    const between = await pastCall(ines, cory, { hoursAgo: 16, host: [0, 1800], customer: [0, 1800], closed: false });
    const later = await missed(ines, eve, 12);
    await round(ines);
    check("a call that is over but not closed yet makes her later calls wait: one miss, no pause", (await count(ines)) === "taking count:1 trial:false" && (await callNow(later)).missCheckedAt === null, await count(ines));
    await db.update(schema.calls).set({ closedAt: new Date(between.endsAt.getTime() + MIN) }).where(eq(schema.calls.id, between.id));
    await round(ines);
    check("once it is closed the calls are judged in their order: she came in between, so the two misses are not in a row", (await count(ines)) === "taking count:1 trial:false" && (await callNow(between)).hostMissed === false && (await callNow(later)).hostMissed === true, await count(ines));

    // A room written down as closed more than a day late: a later call of hers was counted meanwhile, so it says nothing any more.
    const uma = await newHost();
    const late = await pastCall(uma, dan, { hoursAgo: 60, customer: WAITED, closed: false });
    await held(uma, cory, 40);
    await round(uma);
    check("a room still not closed after a day no longer holds her later calls up", (await count(uma)) === "taking count:0 trial:false" && (await callNow(late)).missCheckedAt === null, await count(uma));
    await db.update(schema.calls).set({ closedAt: new Date(late.endsAt.getTime() + MIN) }).where(eq(schema.calls.id, late.id));
    await missed(uma, eve, 10);
    await round(uma);
    check("closed that late, the old call is looked at and counts neither way: one miss after a call she came to, no pause", (await count(uma)) === "taking count:1 trial:false" && (await callNow(late)).missCheckedAt !== null && (await callNow(late)).hostMissed === null, await count(uma));

    // A call she was there for, whose room is still not written down as closed after a day, stands between two misses.
    const ora = await newHost();
    await missed(ora, dan, 70);
    await pastCall(ora, cory, { hoursAgo: 50, host: [0, 1800], customer: [0, 1800], closed: false });
    const after = await missed(ora, eve, 10);
    await round(ora);
    check("a miss is not counted while an earlier booked call of hers is still not judged: one miss, no pause", (await count(ora)) === "taking count:1 trial:false" && (await callNow(after)).missCheckedAt !== null && (await callNow(after)).hostMissed === null, await count(ora));
    // A call from "Available now" whose room is not closed holds nothing back.
    const pia = await newHost();
    await missed(pia, dan, 20);
    await pastCall(pia, cory, { hoursAgo: 16, customer: WAITED, source: "now", closed: false });
    await missed(pia, eve, 12);
    await round(pia);
    check("an \"Available now\" call that is not closed yet does not make her booked calls wait: two misses, paused", (await count(pia)) === "paused:host count:0 trial:false", await count(pia));

    // A call a check script made ("admin") is nobody's booking.
    const ada = await newHost();
    await missed(ada, dan, 20);
    const test = await pastCall(ada, cory, { hoursAgo: 16, customer: WAITED, source: "admin" });
    await round(ada);
    check("a call that was not booked by a customer or a member counts neither way", (await count(ada)) === "taking count:1 trial:false" && (await callNow(test)).hostMissed === null, await count(ada));
  });

  // ========================================================================
  journey("A host who is away: when she is paused, and when not", async () => {
    const now = new Date();
    // Two people in 14 days do not pause her, and three requests from two people do not either.
    const hana = await newHost();
    const [tom, maya] = [await person("customer"), await person("customer")];
    await lastSeen(hana, 20);
    await ranOut(hana, tom, 10);
    await ranOut(hana, maya, 5);
    check("two people whose requests ran out do not pause her", (await awayRound(hana)) === 0 && (await away(hana)) === "taking count:0 trial:false", await away(hana));
    await ranOut(hana, tom, 2);
    check("three requests from two people do not pause her: one person cannot do it by asking again", (await awayRound(hana)) === 0 && (await P(hana)).callsPausedAt === null);
    // What does not count: a call now, a request whose time a call of hers had taken, one the customer took back, and one from before she was last there.
    const [sam, uma, vic, wes] = [await person("customer"), await person("customer"), await person("customer"), await person("customer")];
    await ranOut(hana, sam, 4, { source: "now" });
    await ranOut(hana, uma, 4, { reason: TIME_TAKEN });
    await ranOut(hana, vic, 4, { stage: "taken_back", reason: "taken back by the customer" });
    await ranOut(hana, wes, 25);
    check("a call now, a time that was taken, a request taken back and one from before she was last there do not count", (await awayRound(hana)) === 0 && (await P(hana)).callsPausedAt === null);

    // Three people, and the 14th day decides.
    const bea = await newHost();
    await threeUnanswered(bea);
    await lastSeen(bea, 13);
    check("three people in 13 days do not pause her", (await awayRound(bea)) === 0 && (await P(bea)).callsPausedAt === null);
    check("the same three on day 14 do", (await awayRound(bea, new Date(now.getTime() + DAY + MIN))) === 1 && (await away(bea)) === "paused:away:host count:0 trial:false", await away(bea));

    // A host who opened Creator Blvd on day 10 is not paused, though three people got no answer before that.
    const ina = await newHost();
    await lastSeen(ina, 20);
    for (const days of [18, 16, 14]) await ranOut(ina, await person("customer"), days);
    await lastSeen(ina, 4);
    check("a host who was there four days ago is not paused, whatever ran out before", (await awayRound(ina)) === 0 && (await P(ina)).callsPausedAt === null);

    // Who is left alone: a paused account, a page that is not open, and a host who is paused for missed calls.
    const pat = await newHost();
    await threeUnanswered(pat);
    await lastSeen(pat, 20);
    await db.update(schema.user).set({ pausedAt: now }).where(eq(schema.user.id, pat.id));
    check("a host whose account is paused is left alone", (await awayRound(pat)) === 0 && (await P(pat)).callsPausedAt === null);
    await db.update(schema.user).set({ pausedAt: null }).where(eq(schema.user.id, pat.id));
    await db.update(schema.hostProfiles).set({ status: "suspended" }).where(eq(schema.hostProfiles.userId, pat.id));
    check("a host whose page is suspended is left alone", (await awayRound(pat)) === 0 && (await P(pat)).callsPausedAt === null);
    await db.update(schema.hostProfiles).set({ status: "approved", callsPausedAt: now, callsPauseLift: "admin" }).where(eq(schema.hostProfiles.userId, pat.id));
    check("a host who is paused for missed calls stays paused that way", (await awayRound(pat)) === 0 && (await away(pat)) === "paused:missed:admin count:0 trial:false", await away(pat));

    // And a host whom nobody can book anyway (rule 3): no hours, or a price without a way to be paid.
    const nel = await newHost();
    await threeUnanswered(nel);
    await lastSeen(nel, 20);
    const hours = await db.delete(schema.weeklyHours).where(eq(schema.weeklyHours.hostId, nel.id)).returning();
    check("a host without hours, whom nobody can book anyway, is left alone", hours.length > 0 && (await awayRound(nel)) === 0 && (await P(nel)).callsPausedAt === null);
    await db.insert(schema.weeklyHours).values(hours);
    await db.update(schema.hostSettings).set({ payoutsReady: false }).where(eq(schema.hostSettings.userId, nel.id));
    // (Since plans/176, part 2, a host who cannot be paid yet can still be asked for a time. So this pause reaches her
    // like any host; before that plan she was left alone, and this check still said so.)
    check("a host who charges and cannot be paid yet can be asked for a time, so she is paused like any host", (await awayRound(nel)) === 1 && (await away(nel)) === "paused:away:host count:0 trial:false", await away(nel));
    await db.update(schema.hostProfiles).set({ callsPausedAt: null, callsPauseLift: null, callsPauseReason: null }).where(eq(schema.hostProfiles.userId, nel.id));
    await db.update(schema.hostSettings).set({ payoutsReady: true }).where(eq(schema.hostSettings.userId, nel.id));
    // A hidden page: nobody can book her unless she has members, who still can.
    await db.update(schema.hostProfiles).set({ hidden: true }).where(eq(schema.hostProfiles.userId, nel.id));
    check("a host who hid her page and has no members is left alone", (await awayRound(nel)) === 0 && (await P(nel)).callsPausedAt === null);
    const ola = await newHost();
    await member(ola);
    await threeUnanswered(ola);
    await lastSeen(ola, 20);
    await db.update(schema.hostProfiles).set({ hidden: true }).where(eq(schema.hostProfiles.userId, ola.id));
    check("a host who hid her page and has a member is paused: her member can still book her", (await awayRound(ola)) === 1 && (await away(ola)) === "paused:away:host count:0 trial:false", await away(ola));
    await db.update(schema.hostProfiles).set({ hidden: false }).where(eq(schema.hostProfiles.userId, nel.id));
    check("and once she can be booked again, she is paused", (await awayRound(nel)) === 1 && (await away(nel)) === "paused:away:host count:0 trial:false", await away(nel));

    // An admin's lift moves no sign of life: being away is counted anew from the lift, so the next look does not pause her again.
    const lifted = await takeCallsAgain({ hostId: bea.id, by: "admin", now: new Date(now.getTime() + DAY + 2 * MIN) });
    check("an admin lifts a pause for being away, and it is told as that kind", lifted.lifted && lifted.away && (await P(bea)).callsPauseReason === null);
    check("after an admin's lift the next look leaves her alone, and 14 new days with the old requests do not pause her", (await awayRound(bea, new Date(now.getTime() + DAY + 3 * MIN))) === 0 && (await awayRound(bea, new Date(now.getTime() + 20 * DAY))) === 0 && (await P(bea)).callsPausedAt === null);
  });

  // ========================================================================
  journey("The pause for being away: her booked calls stay, a waiting request ends, her members, and she lifts it herself", async () => {
    const hana = await newHost();
    const cory = await member(hana);
    const eve = await member(hana, { take: false });
    const dan = await person("customer");
    const sam = await person("customer");
    const booked = await comingCall(hana, dan, 3);
    const asked = await waiting(hana, sam);
    await threeUnanswered(hana);
    await lastSeen(hana, 15);
    // One missed call from before she went away: her count stands at one, and stays there.
    await db.update(schema.hostProfiles).set({ missedInARow: 1 }).where(eq(schema.hostProfiles.userId, hana.id));
    // (Each member has the emails of joining already: what is counted is what comes after.)
    const mailTo = async (m: Made) => (await emails(m.member.email, "")).length;
    const [coryBefore, eveBefore] = [await mailTo(cory), await mailTo(eve)];

    check("she is paused for being away, and her count of missed calls stays as it was", (await awayRound(hana)) === 1 && (await away(hana)) === "paused:away:host count:1 trial:false", await away(hana));
    check("nobody can ask her or book her", (await offerOf(hana.id)) === null);
    check("Dan's booked call stays booked", (await callNow(booked)).cancelledAt === null);
    const [ended] = await db.select().from(schema.bookings).where(eq(schema.bookings.id, asked.id));
    check("Sam's waiting request ends at once, with an ending reason of its own", ended.stage === "declined" && ended.endedReason === HOST_AWAY && ended.endedAt !== null, `${ended.stage} ${ended.endedReason}`);
    const toSam = await db.select().from(schema.messages).where(eq(schema.messages.userId, sam.id));
    check("Sam is told she is no longer available, and not that she said no", toSam.length === 1 && toSam[0].body.includes("is no longer available, so your request") && !toSam[0].body.includes("could not make"), toSam.map((row) => row.body));

    const marked = await M(cory.monthId);
    const eveNow = await MS(eve.membershipId);
    check("Cory's running month is marked and goes on; Eve's held month is let go and her membership paused", marked.status === "running" && marked.hostCallsPausedAt !== null && (await MS(cory.membershipId)).status === "active" && (await M(eve.monthId)).endedHow !== null && eveNow.status === "paused" && eveNow.pausedReason === HOST_CALLS_PAUSE, `${marked.status} ${eveNow.status}/${eveNow.pausedReason}`);
    check("her members get no email about the pause", (await mailTo(cory)) === coryBefore && (await mailTo(eve)) === eveBefore, [...(await emails(cory.member.email, "")), ...(await emails(eve.member.email, ""))].map((text) => text.slice(0, 80)));
    check("her page tells Cory when his unused time goes back to his card", (await unusedGoesBackAt(cory.member.id, hana.id, new Date()))?.getTime() === marked.endsAt?.getTime());

    const toHana = await emails(hana.email, `You are not taking calls on ${APP_NAME}`);
    check("she gets one email: 14 days, three requests, her booked calls stay, and she starts again herself", toHana.length === 1 && toHana[0].includes("for 14 days, and 3 requests for a call ran out") && toHana[0].includes("The calls you have booked stay booked") && toHana[0].includes('press "Take calls again"') && !toHana[0].includes("were cancelled"), toHana);
    check("the founder gets no email", (await founderEmails(hana)) === 0);
    const pause = await callsPauseOf(hana.id);
    const box = pause ? pauseBox({ lift: pause.lift, missed: pause.missed, supportEmail: "help@example.test", away: pause.away }) : null;
    check("her box: one sentence with the three requests, and the button", box?.paragraphs.length === 1 && box.paragraphs[0][0] === "3 requests ran out while you were away." && box.button === MISSED_CALLS_WORDS.button, box);

    // A customer who presses "End call now" before the start pays what cancelling at that moment costs (rule 9a):
    // nothing while she is paused for being away, though the time in which cancelling is free by the clock has passed.
    // Written down with the press: she may take calls again before the money is settled.
    const early = async (host: Person) => {
      const customer = await person("customer");
      const startsAt = new Date(Math.floor((Date.now() + 3 * MIN) / 1000) * 1000);
      const [call] = await db.insert(schema.calls).values({ hostId: host.id, customerId: customer.id, startsAt, endsAt: new Date(startsAt.getTime() + 30 * MIN), roomName: `missedcalls-${randomUUID()}`, pricePer15Cents: 1000, freeCancelMinutes: 1440 }).returning();
      await db.insert(schema.bookings).values({ ...request(host, customer, startsAt), stage: "accepted", source: "customer", callId: call.id, cardConsentVersion: CARD_CONSENT_VERSION });
      // (She is in the room: the button ends a call only while the other person is in it.)
      await endCallNow({ call, by: customer.id, now: new Date(), otherWasIn: true });
      const after = await callNow(call);
      return { free: after.endedNowFree, late: (await endedNowOf(after, new Date()))?.lateToCancel, money: endMoneyFor(after) };
    };
    const pressedAway = await early(hana);
    check("\"End call now\" before the start costs the customer nothing while she is paused for being away", pressedAway.free === true && pressedAway.late === false && pressedAway.money === "free_early", pressedAway);
    const pressedOpen = await early(await newHost());
    check("and the whole booking, as before, with a host who is taking calls", pressedOpen.free === null && pressedOpen.late === true && pressedOpen.money === "whole_early", pressedOpen);

    // The helper's later tries (seven days long) and a second look change nothing: no call is cancelled, no second email.
    await round(hana);
    await round(hana, new Date(Date.now() + 2 * DAY));
    check("a late try of the helper cancels no call, and a second look pauses nothing twice", (await callNow(booked)).cancelledAt === null && (await awayRound(hana)) === 0 && (await emails(hana.email, `You are not taking calls on ${APP_NAME}`)).length === 1);

    // She comes back and presses the button.
    const lifted = await takeCallsAgain({ hostId: hana.id, by: "host", now: new Date() });
    const after = await P(hana);
    const [seen] = await db.select({ at: schema.user.hostLastActiveAt }).from(schema.user).where(eq(schema.user.id, hana.id));
    check("she lifts it herself: taking calls, her count and \"next call decides\" as they were", lifted.lifted && lifted.away && (await away(hana)) === "taking count:1 trial:false" && after.callsCountFrom === null && after.callsPauseReason === null, await away(hana));
    check("her press is written down as a sign of life, and being away is counted from it", Date.now() - (seen.at?.getTime() ?? 0) < MIN && Date.now() - (after.callsAwayFrom?.getTime() ?? 0) < MIN);
    check("only Eve, whose membership was paused, is told she is back", lifted.membersTold === 1 && (await emails(eve.member.email, "You can resume your membership with")).length === 1 && (await mailTo(cory)) === coryBefore);
    check("she can be booked again, and Dan's call is still booked", (await offerOf(hana.id)) !== null && (await callNow(booked)).cancelledAt === null);

    // A new pause needs 14 new days and three new people.
    const lift = new Date();
    check("13 days later, with the old requests, she is not paused again", (await awayRound(hana, new Date(lift.getTime() + 13 * DAY))) === 0);
    check("14 days later, with only the old requests, she is not paused either", (await awayRound(hana, new Date(lift.getTime() + 14 * DAY + MIN))) === 0);
    await threeUnanswered(hana, new Date(lift.getTime() + 12 * DAY));
    check("three new people and 14 new days pause her again", (await awayRound(hana, new Date(lift.getTime() + 14 * DAY + MIN))) === 1 && (await away(hana)) === "paused:away:host count:1 trial:false", await away(hana));
    const again = await takeCallsAgain({ hostId: hana.id, by: "host", now: new Date(lift.getTime() + 14 * DAY + 2 * MIN) });
    check("and she lifts it herself a second time: there is no \"only Creator Blvd can lift it\" for this pause", again.lifted && again.away && (await P(hana)).callsPausedAt === null);
  });

  // ========================================================================
  journey("Missed calls win: while she is paused for being away her booked calls are judged, and two misses pause her the first way", async () => {
    // One missed call before she went away, and one while she is paused for being away: two in a row.
    const hana = await newHost();
    const [dan, cory, kim] = [await person("customer"), await person("customer"), await person("customer")];
    await missed(hana, dan, 20 * 24);
    await round(hana);
    check("before she went away: one missed call is counted", (await away(hana)) === "taking count:1 trial:false", await away(hana));
    await threeUnanswered(hana);
    await lastSeen(hana, 15);
    const coming = await comingCall(hana, kim, 4);
    check("paused for being away, with her count at one and her coming call booked", (await awayRound(hana)) === 1 && (await away(hana)) === "paused:away:host count:1 trial:false" && (await callNow(coming)).cancelledAt === null, await away(hana));
    const awayAt = (await P(hana)).callsPausedAt!;
    await missed(hana, cory, 2);
    await round(hana);
    const turned = await P(hana);
    check("a second missed call turns it into the pause for missed calls, which she may lift once", (await away(hana)) === "paused:missed:host count:0 trial:false" && turned.callsPausedAt!.getTime() > awayAt.getTime(), await away(hana));
    check("now her coming call is cancelled", (await callNow(coming)).cancelledAt !== null);
    const told = await emails(hana.email, `You are not taking calls on ${APP_NAME}`);
    check("she is told about the two calls she missed", told.some((text) => text.includes("You were not there for two booked calls in a row")), told.map((text) => text.slice(0, 90)));
    const box = await callsPauseOf(hana.id);
    check("her box names the two calls, not the requests", box?.away === null && box.missed.length === 2, box);
    const lifted = await takeCallsAgain({ hostId: hana.id, by: "host", now: new Date() });
    check("lifting that pause is the first pause's lift: her next booked call decides", lifted.lifted && !lifted.away && (await away(hana)) === "taking count:0 trial:true", await away(hana));

    // Two missed calls, both while she is paused for being away.
    const bea = await newHost();
    await threeUnanswered(bea);
    await lastSeen(bea, 15);
    await awayRound(bea);
    await missed(bea, dan, 30);
    await round(bea);
    check("one missed call while she is away is counted, and she stays paused for being away", (await away(bea)) === "paused:away:host count:1 trial:false", await away(bea));
    await held(bea, cory, 20);
    await round(bea);
    check("a call she came to sets the count back, and does not lift the pause", (await away(bea)) === "paused:away:host count:0 trial:false", await away(bea));
    await missed(bea, dan, 10);
    await missed(bea, cory, 5);
    await round(bea);
    check("two misses in a row while she is away pause her the first way", (await away(bea)) === "paused:missed:host count:0 trial:false", await away(bea));

    // "Her next call decides" stays as it was through a pause for being away: one miss, and only an admin lifts it.
    const ada = await newHost();
    await db.update(schema.hostProfiles).set({ callsOnTrial: true, callsCountFrom: new Date(Date.now() - 30 * DAY) }).where(eq(schema.hostProfiles.userId, ada.id));
    await threeUnanswered(ada);
    await lastSeen(ada, 15);
    await awayRound(ada);
    check("a host whose next call decides is paused for being away, and that stays so", (await away(ada)) === "paused:away:host count:0 trial:true", await away(ada));
    await missed(ada, dan, 3);
    await round(ada);
    check("she misses that call: paused for missed calls, and only an admin lifts it", (await away(ada)) === "paused:missed:admin count:0 trial:false" && (await founderEmails(ada)) === (await db.select().from(schema.admins)).length, await away(ada));
    check("her own press is refused now", ((await refused(takeCallsAgain({ hostId: ada.id, by: "host", now: new Date() }))) ?? "").includes("Only"));
  });

  // ========================================================================
  // (The founder, 29 December 2026. Before: a customer who came in at the start and pressed "End call now", or
  // blocked her, before she was in the room made her look absent; twice, and she was paused.)
  journey("A customer cannot make her look absent", async () => {
    const hana = await newHost();
    const dan = await person("customer");
    const cory = await person("customer");
    const endedBy = (call: Call, by: Person, afterSeconds: number) =>
      db.update(schema.calls).set({ safetyEndedAt: new Date(call.startsAt.getTime() + afterSeconds * 1000), safetyEndedBy: by.id, endedNowBy: by.id === hana.id ? "host" : "customer", closedAt: new Date(call.startsAt.getTime() + (afterSeconds + 5) * 1000) }).where(eq(schema.calls.id, call.id));

    // He ended the call for both 20 seconds in, and she has no time in it: the call says nothing about her.
    const shutOut = await pastCall(hana, dan, { hoursAgo: 60, customer: [0, 20] });
    await endedBy(shutOut, dan, 20);
    await round(hana);
    check('a call the customer ended with "End call now" before she was in it counts neither way', (await count(hana)) === "taking count:0 trial:false" && (await callNow(shutOut)).hostMissed === null && (await callNow(shutOut)).missCheckedAt !== null, await count(hana));
    const again = await pastCall(hana, cory, { hoursAgo: 56, customer: [0, 20] });
    await endedBy(again, cory, 20);
    await round(hana);
    check("a second such call does not pause her", (await count(hana)) === "taking count:0 trial:false" && (await offerOf(hana.id)) !== null, await count(hana));
    // She was in it when he ended it: she came. She ended it herself, with him waiting and no time of her own: a miss as always.
    const there = await pastCall(hana, dan, { hoursAgo: 52, host: [5, 20], customer: [0, 20] });
    await endedBy(there, dan, 20);
    const herOwn = await pastCall(hana, cory, { hoursAgo: 48, customer: [0, 600] });
    await endedBy(herOwn, hana, 600);
    await round(hana);
    check("a call he ended while she was in it counts as came; one she ended herself without having been in it is missed", (await callNow(there)).hostMissed === false && (await callNow(herOwn)).hostMissed === true && (await count(hana)) === "taking count:1 trial:false", await count(hana));

    // A call that is under way: he is in the room, she is not yet, and he blocks her. From then on she cannot enter.
    // `host`: when she was in the room, in seconds from the booked start (null: never).
    const underWay = async (customer: Person, host: There = null) => {
      const startsAt = new Date(Math.floor((Date.now() - 2 * MIN) / 1000) * 1000);
      const endsAt = new Date(startsAt.getTime() + 30 * MIN);
      const [call] = await db.insert(schema.calls).values({ hostId: hana.id, customerId: customer.id, startsAt, endsAt, roomName: `missedcalls-${randomUUID()}`, pricePer15Cents: 0 }).returning();
      await db.insert(schema.bookings).values({ hostId: hana.id, customerId: customer.id, startsAt, endsAt, lengthMinutes: 30, breakMinutes: 5, pricePer15Cents: 0, totalCents: 0, freeCancelMinutes: 0, stage: "accepted", source: "customer", requestKey: randomUUID(), callId: call.id });
      const there: Array<[string, [number, number]]> = host ? [[customer.id, [0, 1800]], [hana.id, host]] : [[customer.id, [0, 1800]]];
      for (const [id, [from, until]] of there) {
        const session = `PA_${id.slice(-6)}_${randomUUID().slice(0, 6)}`;
        const event = (type: string, offset: number) => ({ provider: "livekit", providerEventId: `EV_${randomUUID()}`, callId: call.id, type, roomSessionId: `RM_${call.id.slice(0, 8)}`, participantIdentity: id, participantSessionId: session, providerTime: new Date(startsAt.getTime() + offset * 1000), payload: "{}" });
        await db.insert(schema.attendanceEvents).values([event("participant_joined", from), event("participant_left", until)]);
      }
      return call;
    };
    /** The call is over: its room is closed, and the helper looks an hour after its end. */
    const over = async (call: Call) => {
      await db.update(schema.calls).set({ closedAt: new Date(call.endsAt.getTime() + 1000) }).where(eq(schema.calls.id, call.id));
      await round(hana, new Date(call.endsAt.getTime() + HOUR));
    };
    const blocked = await underWay(dan);
    await block({ blockerId: dan.id, blockedId: hana.id, now: new Date() });
    const marked = await callNow(blocked);
    check("he blocks her during a call under way: that is written on the call, and the call is not judged yet", marked.hostKeptOutAt !== null && marked.missCheckedAt === null && marked.cancelledAt === null, `${marked.hostKeptOutAt} ${marked.missCheckedAt}`);
    // He unblocks her again: what is written on the call stays (she may have tried to come in meanwhile).
    await unblock(dan.id, hana.id);
    await over(blocked);
    check("when the call is over, with his time in it and none of hers, it is no miss, also after he unblocked her", (await callNow(blocked)).hostMissed === null && (await callNow(blocked)).missCheckedAt !== null && (await count(hana)) === "taking count:1 trial:false" && (await offerOf(hana.id)) !== null, await count(hana));
    // She had looked into the room before the booked start, and left; he blocks her after it. She is kept out all the same.
    const early = await underWay(cory, [-180, -120]);
    await block({ blockerId: cory.id, blockedId: hana.id, now: new Date() });
    await unblock(cory.id, hana.id);
    await over(early);
    check("the same for a host who had only looked in before the start", (await callNow(early)).hostMissed === null && (await count(hana)) === "taking count:1 trial:false", await count(hana));
    // She was in the call, or came into it after he unblocked her: the block changes nothing, the call counts as came.
    const eve = await person("customer");
    const inIt = await underWay(eve, [300, 1800]);
    await block({ blockerId: eve.id, blockedId: hana.id, now: new Date() });
    check("a block while she has time in the call is written down too", (await callNow(inIt)).hostKeptOutAt !== null);
    await unblock(eve.id, hana.id);
    await over(inIt);
    check("and that call counts as came: the record decides, not the block", (await callNow(inIt)).hostMissed === false && (await count(hana)) === "taking count:0 trial:false", await count(hana));
    // A call that is still to come is not written on: the block cancels it, as before.
    const later = await comingCall(hana, eve, 2);
    await block({ blockerId: eve.id, blockedId: hana.id, now: new Date() });
    check("a call still to come is cancelled by the block, and nothing is written on it", (await callNow(later)).cancelledAt !== null && (await callNow(later)).hostKeptOutAt === null);
  });

  if (only && (only.length === 0 || only.some((n) => !Number.isInteger(n) || n < 1 || n > journeys.length))) throw new Error(`--only takes journey numbers from 1 to ${journeys.length}.`);
  const position = await switches();
  if (position.memberships !== "everyone" || position.requestsOff) throw new Error('This script needs memberships on for everyone and "no new requests" off. It changes no switch itself.');
  try {
    for (const [index, [title, run]] of journeys.entries()) {
      if (only && !only.includes(index + 1)) continue;
      console.log(`\n${index + 1}. ${title}`);
      try {
        await run();
      } catch (error) {
        check("the journey ran to its end", false, error instanceof Error ? `${error.message}\n${error.stack}` : String(error));
      }
      await wipe();
    }
  } finally {
    await wipe(true);
  }
  check("the script's own test data was cleaned up", cleanUpFailures === 0, `${cleanUpFailures} step(s) failed`);

  console.log(failures === 0 ? "\nAll checks passed." : `\n${failures} check(s) FAILED.`);
  process.exit(failures === 0 ? 0 : 1);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
