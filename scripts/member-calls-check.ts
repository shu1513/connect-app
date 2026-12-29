/**
 * Testing tool: plays members and hosts through calls that are booked from a membership, against
 * the Stripe sandbox and the local database, and checks every result. No real money moves.
 *
 * Members are made the real way (the host invites, the person joins and pays), for which the
 * script turns the founder's switch on in the local database, and off again at the end. Calls are
 * "attended" by writing the attendance record. A pretend "now" is used so nothing has to wait.
 *
 * Usage: npx tsx --conditions=react-server scripts/member-calls-check.ts            (everything)
 *        npx tsx --conditions=react-server scripts/member-calls-check.ts --only=3   (one journey)
 *        npx tsx --conditions=react-server scripts/member-calls-check.ts --payouts  (also collecting; needs the test host's payout account)
 * (`--conditions=react-server`: journey 1 reads a post's results, and that file is the website's own.)
 *
 * Never run two check scripts at the same time: their jobs act on every row in the local database.
 */
import { config } from "dotenv";
config({ path: ".env.local", quiet: true });

import { randomUUID } from "node:crypto";
import { and, eq, inArray, like, or, sql } from "drizzle-orm";
import { CARD_CONSENT_VERSION } from "../src/lib/booking/rules";
import { sendingMailbox } from "../src/lib/notifications/amazon-send";
import { isOwnFile, readCalendarFile } from "./calendar-file-facts";
import { cameEarly } from "./came-early";
import { requireLocalDatabase } from "./local-only";
import { staleMembershipsSwitch } from "./stale-switch";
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
  const { MoneyError } = await import("../src/lib/payments/operations");
  const { reconcileOperations, settleFinishedCalls, settleCancelledCalls, runPaymentJobs } = await import("../src/lib/payments/jobs");
  const { cancelCall } = await import("../src/lib/payments/cancel");
  const { ownPaymentOf } = await import("../src/lib/payments/own");
  const { createPaymentForCall, startHold, syncHold } = await import("../src/lib/payments/hold");
  const { moneyPlan } = await import("../src/lib/payments/take");
  const { unsentEarnings, collectEarnings, acceptCollection } = await import("../src/lib/payments/collect");
  const { setSwitches, switches } = await import("../src/lib/safety/switches");
  const { callOverdue } = await import("../src/lib/health");
  const C = await import("../src/lib/membership/charge");
  const { closeMonth } = await import("../src/lib/membership/close");
  const { runMembershipJobs } = await import("../src/lib/membership/jobs");
  const E = await import("../src/lib/membership/ending");
  const J = await import("../src/lib/membership/join");
  const B = await import("../src/lib/membership/book");
  const { decideMemberReview } = await import("../src/lib/membership/calls");
  const { giveTimeBack } = await import("../src/lib/membership/give-back");
  const { MembershipError } = await import("../src/lib/membership/rules");
  const { MEMBERSHIP_WORDING_VERSION: WORDING } = await import("../src/lib/membership/wording");
  const { askForCall, finishCardStep, offerFor, offerOf, openTimes, instantOffer, BookingError, requestsOfCustomer } = await import("../src/lib/booking/bookings");
  const { mayKeepMemberHours, addWeeklyHours } = await import("../src/lib/booking/calendar");
  const { block } = await import("../src/lib/safety/blocks");
  const { closeAccount } = await import("../src/lib/profiles/closing");
  const { endCallNow } = await import("../src/lib/safety/calls");
  const { askForRefund, answerRequest, askBy, requestViewOf, RequestError } = await import("../src/lib/refunds/requests");
  const { rateCall } = await import("../src/lib/ratings/ratings");
  const { addTimeChoices, askForMoreTime, answerExtension, closeFinishedExtensions, extensionView: extensionViewOf, WayChanged, ExtendError } = await import("../src/lib/extend/extend");
  const { refundPayment } = await import("../src/lib/payments/actions");
  type Booking = import("../src/db/schema").Booking;
  type Call = import("../src/db/schema").Call;

  const MIN = 60_000;
  const HOUR = 60 * MIN;
  const DAY = 24 * HOUR;
  const RUN = randomUUID().slice(0, 8);
  const months = schema.membershipMonths;
  if (process.argv.includes("--only")) throw new Error("--only needs journey numbers, for example --only=3 or --only=1,4.");
  const only = process.argv.find((arg) => arg.startsWith("--only="))?.slice(7).split(",").map(Number);
  type Person = { id: string; name: string; email: string };
  let made = 0;
  const named: string[] = [];

  // ------------------------------------------------------------------------
  // Making people, hosts and members
  // ------------------------------------------------------------------------
  async function person(kind: string): Promise<Person> {
    const id = `mk-${RUN}-${++made}-${kind}`;
    const stamp = new Date();
    const row = { id, name: `Calls check ${kind} ${made}`, email: `membercalls-${RUN}-${made}@example.test` };
    await db.insert(schema.user).values({ ...row, emailVerified: true, adultConfirmedAt: stamp, termsAcceptedAt: stamp, termsVersion: "check", timeZone: "America/New_York" });
    return row;
  }
  /**
   * A host with a regular price of $10.00 and a membership of 2 hours at $7.50 ($60.00 a month).
   * Every day: general hours from 9 to 12, and member-only hours from 13 to 15 (New York time).
   */
  async function newHost(opts: { lengths?: string; price?: number; minutes?: number; freeCancelMinutes?: number; onlyMemberHours?: boolean } = {}): Promise<Person> {
    const p = await person("host");
    const stamp = new Date();
    await db.insert(schema.hostProfiles).values({ userId: p.id, handle: `mk${RUN}${made}`, handleKey: `mk${RUN}${made}`, displayName: `Host ${made}`, pricePer15Cents: 1000, status: "approved", usConfirmedAt: stamp });
    // A host needs a passed ID check to accept a call, offer a membership or start a project (plans/82): pretended here.
    await db.insert(schema.identityChecks).values({ userId: p.id, stripeSessionId: `vs_mk_${p.id}`, status: "verified", adult: true, verifiedName: "Check Host", checkedAt: new Date() });
    // (Marked as able to be paid: a payout account cannot be made ready from a script.)
    await db.insert(schema.hostSettings).values({ userId: p.id, payoutsReady: true, freeCancelMinutes: opts.freeCancelMinutes ?? 0 }).onConflictDoNothing();
    await db.insert(schema.hostCalendars).values({ userId: p.id, timeZone: "America/New_York", lengths: opts.lengths ?? "30", noticeHours: 24, noticeMinutes: 1440, horizonWeeks: 2, breakMinutes: 5 });
    for (let weekday = 1; weekday <= 7; weekday++) {
      if (!opts.onlyMemberHours) await db.insert(schema.weeklyHours).values({ hostId: p.id, weekday, startMinute: 540, endMinute: 720 });
      await db.insert(schema.weeklyHours).values({ hostId: p.id, weekday, startMinute: 780, endMinute: 900, membersOnly: true });
    }
    await db.insert(schema.membershipOffers).values({ hostId: p.id, on: true, pricePer15Cents: opts.price ?? 750, includedMinutes: opts.minutes ?? 120 });
    named.push(p.id);
    await setSwitches({ memberships: "named", membershipsHosts: named });
    return p;
  }
  type Made = { host: Person; member: Person; membershipId: string; monthId: string };
  /** The two have had a call, with this host as the host, so she can invite the person. */
  async function talked(host: Person, member: Person) {
    const startsAt = new Date(Date.now() - 2 * DAY);
    const [call] = await db.insert(schema.calls).values({ hostId: host.id, customerId: member.id, startsAt, endsAt: new Date(startsAt.getTime() + 30 * MIN), roomName: `membercalls-${randomUUID()}`, pricePer15Cents: 1000, closedAt: new Date(startsAt.getTime() + 31 * MIN) }).returning();
    await db.insert(schema.bookings).values({ hostId: host.id, customerId: member.id, startsAt, endsAt: call.endsAt, lengthMinutes: 30, breakMinutes: 5, pricePer15Cents: 1000, totalCents: 2000, freeCancelMinutes: 0, stage: "accepted", requestKey: randomUUID(), callId: call.id });
    for (const who of [host.id, member.id]) {
      await db.insert(schema.attendanceEvents).values({ provider: "livekit", providerEventId: `EV_${randomUUID()}`, callId: call.id, type: "participant_joined", roomSessionId: "RM_membercalls", participantIdentity: who, participantSessionId: `PA_${randomUUID().slice(0, 8)}`, providerTime: startsAt, payload: "{}" });
    }
  }
  /** A member the real way: invited, joined with the box ticked, paid (the month is held), and, unless told otherwise, the money taken (the month runs). */
  async function member(host: Person, opts: { take?: boolean; card?: string } = {}): Promise<Made> {
    const who = await person("member");
    await talked(host, who);
    const invitation = await J.invite({ hostId: host.id, customerId: who.id, now: new Date() });
    const started = await J.join({ customerId: who.id, inviteId: invitation.inviteId, requestId: randomUUID(), agreed: true, wordingVersion: WORDING, now: new Date() });
    await C.payNow({ monthId: started.monthId, memberId: who.id });
    await stripe().paymentIntents.confirm((await M(started.monthId)).stripePaymentIntentId!, { payment_method: opts.card ?? "pm_card_visa", return_url: "https://example.com/return" });
    await C.syncMonth(started.monthId, new Date());
    if (opts.take !== false) await C.takeNow(started.monthId, new Date());
    return { host, member: who, ...started };
  }

  // ------------------------------------------------------------------------
  // Reading
  // ------------------------------------------------------------------------
  const M = async (id: string) => (await db.select().from(months).where(eq(months.id, id)))[0];
  const MS = async (id: string) => (await db.select().from(schema.memberships).where(eq(schema.memberships.id, id)))[0];
  const placesOf = (m: Awaited<ReturnType<typeof M>>) => [m.freeCents, m.setAsideCents, m.usedCents, m.expiredCents, m.toPayBackCents, m.paidBackCents];
  const places = async (monthId: string) => placesOf(await M(monthId)).join("/");
  const sum = (numbers: number[]) => numbers.reduce((a, b) => a + b, 0);
  const callOf = async (booking: Booking): Promise<Call> => (await db.select().from(schema.calls).where(eq(schema.calls.id, booking.callId!)))[0];
  const bookingById = async (id: string) => (await db.select().from(schema.bookings).where(eq(schema.bookings.id, id)))[0];
  const pay = async (call: Call) => (await ownPaymentOf(call.id))!;
  const refundsOf = (monthId: string) => db.select().from(schema.membershipRefunds).where(eq(schema.membershipRefunds.monthId, monthId));
  const emailText = async (to: string, subject: string) => (await db.select().from(schema.emailOutbox).where(and(eq(schema.emailOutbox.to, to), like(schema.emailOutbox.subject, `%${subject}%`)))).map((row) => row.body).join("\n");
  // Calls in your own calendar (plans/145, part 1): the email written under one key, and the calendar file it carries.
  const emailRow = async (key: string) => (await db.select().from(schema.emailOutbox).where(eq(schema.emailOutbox.dedupeKey, key)))[0];
  const fileOf = async (key: string) => readCalendarFile((await emailRow(key))?.calendarFile);
  /** What each of a member call's two people must find in their own calendar file: `his` for the member, `hers` for the host. */
  const entriesOf = async (m: Made, made: { booking: Booking; call: Call }) => {
    const [shown] = await db.select({ name: schema.hostProfiles.displayName }).from(schema.hostProfiles).where(eq(schema.hostProfiles.userId, m.host.id));
    const entry = { callId: made.call.id, startsAt: made.booking.startsAt, minutes: made.booking.lengthMinutes, sender: sendingMailbox() };
    return { his: { ...entry, role: "customer" as const, otherName: shown.name, to: m.member.email }, hers: { ...entry, role: "host" as const, otherName: m.member.name, to: m.host.email } };
  };
  const ledger = async (owner: { monthId: string } | { paymentId: string }, kind: string) =>
    (
      await db
        .select({ total: sql<number>`coalesce(sum(${schema.ledgerEntries.amountCents}), 0)::int`, lines: sql<number>`count(*)::int` })
        .from(schema.ledgerEntries)
        .where(and("monthId" in owner ? eq(schema.ledgerEntries.monthId, owner.monthId) : eq(schema.ledgerEntries.paymentId, owner.paymentId), eq(schema.ledgerEntries.kind, kind)))
    )[0];
  const refused = (work: Promise<unknown>) =>
    work.then(
      () => null,
      (error: unknown) => (error instanceof BookingError || error instanceof MoneyError || error instanceof MembershipError || error instanceof RequestError || error instanceof ExtendError ? error.message || "refused" : Promise.reject(error)),
    );
  /** For races: a result that was refused must have been refused by a rule (in words for a person), never by a database error or a deadlock. */
  const byARule = (result: PromiseSettledResult<unknown>) => result.status === "fulfilled" || result.reason instanceof BookingError || result.reason instanceof MoneyError || result.reason instanceof MembershipError;
  const whyNot = (result: PromiseSettledResult<unknown>) => (result.status === "rejected" ? (result.reason instanceof Error ? result.reason.message : String(result.reason)) : "");
  /** The hour of the day in New York, to tell general hours (9 to 12) from member-only hours (13 to 15). */
  const hourInNewYork = (at: Date) => Number(new Intl.DateTimeFormat("en-US", { timeZone: "America/New_York", hour: "numeric", hourCycle: "h23" }).format(at));

  // ------------------------------------------------------------------------
  // Booking, attending, settling
  // ------------------------------------------------------------------------
  /** The member's open times for one length, as their page would show them now. */
  async function times(m: Made, length = 30, now = new Date()): Promise<Date[]> {
    const view = await B.memberBookingView(m.member.id, m.host.id, now);
    return view ? (await B.memberOpenTimes(view, length, now)).map((time) => time.startsAt) : [];
  }
  /** Books as the member's page would: the price and cancelling rule it shows are the ones sent. */
  async function book(m: Made, startsAt: Date, opts: { length?: number; key?: string; now?: Date } = {}) {
    const now = opts.now ?? new Date();
    const view = await B.memberBookingView(m.member.id, m.host.id, now);
    const month = await M(m.monthId);
    return B.bookAsMember({ customer: m.member, hostId: m.host.id, startsAt, lengthMinutes: opts.length ?? 30, requestKey: opts.key ?? randomUUID(), seen: { pricePer15Cents: month.pricePer15Cents, freeCancelMinutes: view?.offer.freeCancelMinutes ?? 0, wordsVersion: CARD_CONSENT_VERSION }, now });
  }
  /** A booked member call at the member's n-th open time (general hours unless `memberOnly`). */
  async function booked(m: Made, opts: { nth?: number; length?: number; memberOnly?: boolean } = {}): Promise<{ booking: Booking; call: Call }> {
    const open = (await times(m, opts.length ?? 30)).filter((at) => (opts.memberOnly ? hourInNewYork(at) >= 13 : hourInNewYork(at) < 13));
    const result = await book(m, open[opts.nth ?? 0], { length: opts.length });
    if (result.outcome !== "booked") throw new Error(`could not book: ${result.outcome} ${result.message}`);
    return { booking: result.booking, call: await callOf(result.booking) };
  }
  /** Moves a booked call to another time (into the past, to play a call that took place or is under way), with its payment's stretch. */
  async function moveCall(call: Call, startsAt: Date): Promise<Call> {
    const endsAt = new Date(startsAt.getTime() + (call.endsAt.getTime() - call.startsAt.getTime()));
    await db.update(schema.calls).set({ startsAt, endsAt }).where(eq(schema.calls.id, call.id));
    await db.update(schema.payments).set({ coversFrom: startsAt, coversUntil: endsAt }).where(eq(schema.payments.callId, call.id));
    return (await db.select().from(schema.calls).where(eq(schema.calls.id, call.id)))[0];
  }
  /** Writes the call's record: who was in the room from which second to which, and that the room is closed. */
  async function attend(call: Call, who: Array<[string, number, number]>) {
    for (const [id, from, until] of who) {
      const event = (type: string, offset: number) => ({ provider: "livekit", providerEventId: `EV_${randomUUID()}`, callId: call.id, type, roomSessionId: `RM_${call.id.slice(0, 8)}`, participantIdentity: id, participantSessionId: `PA_${id.slice(-6)}_${randomUUID().slice(0, 6)}`, providerTime: new Date(call.startsAt.getTime() + offset * 1000), payload: "{}" });
      const joined = event("participant_joined", from);
      await db.insert(schema.attendanceEvents).values([joined, { ...event("participant_left", until), participantSessionId: joined.participantSessionId }]);
    }
    await db.update(schema.calls).set({ closedAt: new Date(call.endsAt.getTime() + MIN) }).where(eq(schema.calls.id, call.id));
  }
  const bothThere = (m: Made, call: Call, seconds = Math.round((call.endsAt.getTime() - call.startsAt.getTime()) / 1000)) => attend(call, [[m.host.id, 0, seconds], [m.member.id, 0, seconds]]);
  /** The moment the call's money is used by itself: 24 hours and 3 minutes after its start (a little later, to be past it). */
  const callsMoment = (call: Call) => new Date(call.startsAt.getTime() + DAY + 4 * MIN);
  const settle = (call: Call, at = callsMoment(call)) => settleFinishedCalls(at);
  /** The membership helper and the payment helper, until nothing is left to do. */
  async function helper(now: Date, rounds = 2) {
    for (let i = 0; i < rounds; i++) {
      await reconcileOperations(now);
      await runMembershipJobs(now);
    }
  }

  /**
   * Compared after every journey: the month's six places against what was paid; what is set aside
   * and used against the member's call payments, one by one; Stripe asked afresh; the money record;
   * and no work left owed.
   */
  async function audit(label: string, m: Made, opts: { owed?: boolean; frozen?: boolean } = {}) {
    const problems: string[] = [];
    const all = await db.select().from(months).where(eq(months.membershipId, m.membershipId));
    for (const month of all) {
      if (!["running", "closed", "finished"].includes(month.status)) continue;
      const total = sum(placesOf(month));
      if (total !== month.totalCents) problems.push(`month ${month.number}: the six places add up to ${total}, not ${month.totalCents}`);
      const callPayments = await db.select().from(schema.payments).where(and(eq(schema.payments.monthId, month.id), eq(schema.payments.kind, "member_call")));
      const aside = sum(callPayments.filter((p) => p.status === "held").map((p) => p.bookedCents));
      const used = sum(callPayments.filter((p) => p.status === "charged").map((p) => (p.chargedCents ?? 0) - p.refundedCents));
      if (aside !== month.setAsideCents) problems.push(`month ${month.number}: ${month.setAsideCents} set aside, but its calls still hold ${aside}`);
      if (used !== month.usedCents) problems.push(`month ${month.number}: ${month.usedCents} used, but its calls used ${used}`);
      if (month.hostCausedCents > month.freeCents) problems.push(`month ${month.number}: more marked "because of the host" (${month.hostCausedCents}) than is free (${month.freeCents})`);
      for (const p of callPayments) {
        if (p.stripePaymentIntentId) problems.push(`member payment ${p.id} has a PaymentIntent of its own`);
        if ((await ledger({ paymentId: p.id }, "customer_charge")).lines !== 0) problems.push(`member payment ${p.id} has a "charged to the customer" line`);
        if (p.status === "charged") {
          const fee = await ledger({ paymentId: p.id }, "platform_fee");
          const share = await ledger({ paymentId: p.id }, "host_share");
          if (fee.total + share.total !== (p.chargedCents ?? 0) - p.refundedCents) problems.push(`member payment ${p.id}: fee ${fee.total} and share ${share.total} do not add up to what was used`);
          if (p.stripeChargeId !== month.stripeChargeId) problems.push(`member payment ${p.id} does not name the month's charge`);
        }
        const operations = await db.select().from(schema.moneyOperations).where(and(eq(schema.moneyOperations.paymentId, p.id), inArray(schema.moneyOperations.kind, ["capture", "release", "refund", "hold"])));
        if (operations.length > 0) problems.push(`member payment ${p.id} was sent to the card code (${operations.map((o) => o.kind).join(", ")})`);
      }
      const intent = month.stripePaymentIntentId ? await stripe().paymentIntents.retrieve(month.stripePaymentIntentId) : null;
      if (!intent || intent.status !== "succeeded" || intent.amount_received !== month.totalCents) problems.push(`month ${month.number}: Stripe took ${intent?.amount_received}, state ${intent?.status}`);
      const charged = await ledger({ monthId: month.id }, "customer_charge");
      if (charged.lines !== 1 || charged.total !== month.totalCents) problems.push(`month ${month.number}: ${charged.lines} "charged" lines for ${charged.total}`);
      const atStripe = intent ? await stripe().refunds.list({ payment_intent: intent.id, limit: 100 }).autoPagingToArray({ limit: 1000 }) : [];
      const back = sum(atStripe.filter((refund) => refund.status === "succeeded").map((refund) => refund.amount));
      if (back !== month.paidBackCents) problems.push(`month ${month.number}: Stripe paid back ${back}, the month says ${month.paidBackCents}`);
      const owed = (await refundsOf(month.id)).filter((line) => line.status !== "done");
      if (sum(owed.map((line) => line.amountCents)) !== month.toPayBackCents) problems.push(`month ${month.number}: ${month.toPayBackCents} is to be paid back, but the pay-backs still open add up to ${sum(owed.map((line) => line.amountCents))}`);
      if (owed.length > 0 && !opts.owed && !opts.frozen) problems.push(`month ${month.number} has a pay-back that is not done`);
      const started = await db.select().from(schema.moneyOperations).where(and(eq(schema.moneyOperations.monthId, month.id), eq(schema.moneyOperations.status, "started")));
      if (started.length > 0) problems.push(`month ${month.number} has an action without an answer`);
    }
    check(`${label}: the month's places, its calls, Stripe and the money record agree`, problems.length === 0, problems.join("; "));
  }

  // ------------------------------------------------------------------------
  // Cleaning up: only this script's own people (ids starting "mk-")
  // ------------------------------------------------------------------------
  /** If an earlier run stopped while one of its hosts held the test payout account, the seeded host gets it back before anything is deleted. */
  async function payoutAccountBack() {
    const [holder] = await db.select().from(schema.hostSettings).where(and(like(schema.hostSettings.userId, "mk-%"), sql`${schema.hostSettings.stripeAccountId} is not null`));
    const [seeded] = await db.select({ id: schema.user.id }).from(schema.user).where(eq(schema.user.email, "host@test.local"));
    if (!holder || !seeded) return;
    await db.transaction(async (tx) => {
      await tx.update(schema.hostSettings).set({ stripeAccountId: null, payoutsReady: false }).where(eq(schema.hostSettings.userId, holder.userId));
      await tx.update(schema.hostSettings).set({ stripeAccountId: holder.stripeAccountId }).where(eq(schema.hostSettings.userId, seeded.id));
    });
    const { refreshPayoutsReady } = await import("../src/lib/payments/hosts");
    await refreshPayoutsReady(seeded.id).catch(() => undefined);
    console.log("   (the test payout account was given back to host@test.local)");
  }

  /** Clean-up steps that failed. The run does not count as passed while its own test data is left behind. */
  let cleanUpFailures = 0;
  /** Lets go of a hold at Stripe and waits for the answer. A payment that is already cancelled or taken is fine. */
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
  /** `demo`: instead of this script's own people, exactly the one membership `--demo` made between the two seeded test accounts, and its calls. */
  async function wipe(everything = false, demo?: { membershipId: string }) {
    const quiet = async (step: () => Promise<unknown>) =>
      step().catch((error) => {
        cleanUpFailures++;
        console.log(`   (clean-up: ${error instanceof Error ? error.message.split("\n")[0] : error})`);
      });
    await payoutAccountBack();
    const all = await db
      .select({ id: schema.memberships.id })
      .from(schema.memberships)
      .where(demo ? eq(schema.memberships.id, demo.membershipId) : or(like(schema.memberships.hostId, "mk-%"), like(schema.memberships.customerId, "mk-%")));
    const ids = all.map((row) => row.id);
    const theirMonths = ids.length > 0 ? await db.select().from(months).where(inArray(months.membershipId, ids)) : [];
    const monthIds = theirMonths.map((month) => month.id);
    const theirCalls = demo
      ? [
          // The calls booked from those months, and the one call the demo wrote so that the host could invite.
          ...(monthIds.length > 0 ? (await db.select({ id: schema.payments.callId }).from(schema.payments).where(inArray(schema.payments.monthId, monthIds))).flatMap((row) => (row.id ? [row.id] : [])) : []),
          ...(await db.select({ id: schema.calls.id }).from(schema.calls).where(like(schema.calls.roomName, "membercalls-demo-%"))).map((row) => row.id),
        ]
      : (await db.select({ id: schema.calls.id }).from(schema.calls).where(or(like(schema.calls.hostId, "mk-%"), like(schema.calls.customerId, "mk-%")))).map((row) => row.id);
    // Nothing stays held on a test card.
    for (const month of theirMonths) {
      if (month.stripePaymentIntentId && (month.status === "to_pay" || month.status === "held")) await letGoAtStripe(month.stripePaymentIntentId);
    }
    const theirPayments = await db
      .select({ id: schema.payments.id, intent: schema.payments.stripePaymentIntentId, status: schema.payments.status })
      .from(schema.payments)
      .where(or(theirCalls.length > 0 ? inArray(schema.payments.callId, theirCalls) : undefined, monthIds.length > 0 ? inArray(schema.payments.monthId, monthIds) : undefined, sql`false`));
    for (const row of theirPayments) if (row.intent && (row.status === "held" || row.status === "awaiting_payment")) await letGoAtStripe(row.intent);
    const paymentIds = theirPayments.map((row) => row.id);
    if (theirCalls.length > 0) {
      const requests = (await db.select({ id: schema.refundRequests.id }).from(schema.refundRequests).where(inArray(schema.refundRequests.callId, theirCalls))).map((row) => row.id);
      if (requests.length > 0) await quiet(() => db.delete(schema.refundRequestAnswers).where(inArray(schema.refundRequestAnswers.requestId, requests)));
      await quiet(() => db.delete(schema.refundRequests).where(inArray(schema.refundRequests.callId, theirCalls)));
      await quiet(() => db.delete(schema.ratings).where(inArray(schema.ratings.callId, theirCalls)));
      await quiet(() => db.delete(schema.qualityNotes).where(inArray(schema.qualityNotes.callId, theirCalls)));
    }
    if (monthIds.length > 0) await quiet(() => db.delete(schema.membershipRefunds).where(inArray(schema.membershipRefunds.monthId, monthIds)));
    if (paymentIds.length > 0) {
      // (The founders' emails about a take-back are addressed to the founders: found by the take-back, before it goes with its refund.)
      for (const debt of await db.select({ id: schema.hostDebts.id }).from(schema.hostDebts).where(inArray(schema.hostDebts.paymentId, paymentIds))) await quiet(() => db.delete(schema.emailOutbox).where(like(schema.emailOutbox.dedupeKey, `takeback:${debt.id}:%`)));
      await quiet(() => db.delete(schema.refunds).where(inArray(schema.refunds.paymentId, paymentIds)));
      await quiet(() => db.delete(schema.collectionItems).where(inArray(schema.collectionItems.paymentId, paymentIds)));
      await quiet(() => db.delete(schema.payoutFees).where(inArray(schema.payoutFees.paymentId, paymentIds)));
      await quiet(() => db.delete(schema.ledgerEntries).where(inArray(schema.ledgerEntries.paymentId, paymentIds)));
      await quiet(() => db.delete(schema.moneyOperations).where(inArray(schema.moneyOperations.paymentId, paymentIds)));
      await quiet(() => db.delete(schema.payments).where(inArray(schema.payments.id, paymentIds)));
    }
    const theirBookings = (
      await db
        .select({ id: schema.bookings.id })
        .from(schema.bookings)
        .where(
          demo
            ? or(theirCalls.length > 0 ? inArray(schema.bookings.callId, theirCalls) : undefined, monthIds.length > 0 ? inArray(schema.bookings.monthId, monthIds) : undefined, sql`false`)
            : or(like(schema.bookings.hostId, "mk-%"), like(schema.bookings.customerId, "mk-%")),
        )
    ).map((row) => row.id);
    if (theirBookings.length > 0) {
      await quiet(() => db.delete(schema.busyEntries).where(inArray(schema.busyEntries.bookingId, theirBookings)));
      await quiet(() => db.delete(schema.bookingCards).where(inArray(schema.bookingCards.bookingId, theirBookings)));
      await quiet(() => db.delete(schema.bookings).where(inArray(schema.bookings.id, theirBookings)));
    }
    if (theirCalls.length > 0) {
      await quiet(() => db.delete(schema.attendanceEvents).where(inArray(schema.attendanceEvents.callId, theirCalls)));
      await quiet(() => db.delete(schema.callExtensions).where(inArray(schema.callExtensions.callId, theirCalls)));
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
    if (!everything || demo) return;
    const steps: Array<() => Promise<unknown>> = [
      () => db.delete(schema.collections).where(like(schema.collections.hostId, "mk-%")),
      () => db.delete(schema.blocks).where(or(like(schema.blocks.blockerId, "mk-%"), like(schema.blocks.blockedId, "mk-%"))),
      () => db.delete(schema.adminActions).where(like(schema.adminActions.targetUserId, "mk-%")),
      () => db.delete(schema.weeklyHours).where(like(schema.weeklyHours.hostId, "mk-%")),
      () => db.delete(schema.hostCalendars).where(like(schema.hostCalendars.userId, "mk-%")),
      () => db.delete(schema.membershipOffers).where(like(schema.membershipOffers.hostId, "mk-%")),
      () => db.delete(schema.hostSettings).where(like(schema.hostSettings.userId, "mk-%")),
      // (The post a member pressed in the check of part 5, if a run stopped before it removed it itself.)
      () => db.delete(schema.postPresses).where(like(schema.postPresses.hostId, "mk-%")),
      () => db.delete(schema.textPosts).where(like(schema.textPosts.userId, "mk-%")),
      () => db.delete(schema.hostProfiles).where(like(schema.hostProfiles.userId, "mk-%")),
      () => db.delete(schema.stripeCustomers).where(like(schema.stripeCustomers.userId, "mk-%")),
      () => db.delete(schema.emailOutbox).where(like(schema.emailOutbox.to, "membercalls-%")),
      // (A journey that reports: the report, and the block that follows it.)
      () => db.delete(schema.reports).where(or(like(schema.reports.reporterId, "mk-%"), like(schema.reports.reportedId, "mk-%"))),
      () => db.delete(schema.blocks).where(or(like(schema.blocks.blockerId, "mk-%"), like(schema.blocks.blockedId, "mk-%"))),
      () => db.delete(schema.session).where(like(schema.session.userId, "mk-%")),
      () => db.delete(schema.identityChecks).where(like(schema.identityChecks.userId, "mk-%")),
      () => db.delete(schema.user).where(like(schema.user.id, "mk-%")),
    ];
    for (const step of steps) await quiet(step);
  }

  const journeys: Array<[string, () => Promise<void>]> = [];
  const journey = (title: string, run: () => Promise<void>) => journeys.push([title, run]);

  // ========================================================================
  journey("Booking as a member: general and member-only times, and everything that refuses a booking", async () => {
    const host = await newHost();
    const m = await member(host);
    const view = await B.memberBookingView(m.member.id, host.id, new Date());
    check("the member sees their time: 2 hours left, and the host's length", view?.minutesLeft === 120 && view.lengths.join() === "30", `${view?.minutesLeft} ${view?.lengths}`);
    const open = await times(m);
    const general = open.filter((at) => hourInNewYork(at) < 13);
    const membersOnly = open.filter((at) => hourInNewYork(at) >= 13);
    check("the member's times include general hours and member-only hours", general.length > 0 && membersOnly.length > 0, `${general.length} ${membersOnly.length}`);
    const marked = await B.memberOpenTimes(view!, 30, new Date());
    check("each time says whether it is for members only", marked.every((time) => time.membersOnly === hourInNewYork(time.startsAt) >= 13));
    check("every time shown starts after the host's 24 hours' notice", open.every((at) => at.getTime() >= Date.now() + DAY - MIN));
    const offer = (await offerOf(host.id))!;
    const forPublic = await openTimes(offer, 30, new Date());
    check("someone who is not a member is shown no member-only time", forPublic.length > 0 && forPublic.every((at) => hourInNewYork(at) < 13));
    const stranger = await person("stranger");
    const asStranger = await refused(askForCall({ customer: stranger, hostId: host.id, startsAt: membersOnly[0], lengthMinutes: 30, note: "", requestKey: randomUUID(), agreedToCardTerms: true, seen: { pricePer15Cents: 1000, freeCancelMinutes: 0 }, now: new Date() }));
    check("and asking for one the ordinary way is refused", Boolean(asStranger), asStranger);
    check("someone who is not a member has no member's view of this host", (await B.memberBookingView(stranger.id, host.id, new Date())) === null);

    // Someone else is waiting for a general time; the member books it.
    const waiting = await askForCall({ customer: stranger, hostId: host.id, startsAt: forPublic[0], lengthMinutes: 30, note: "", requestKey: randomUUID(), agreedToCardTerms: true, seen: { pricePer15Cents: 1000, freeCancelMinutes: 0 }, now: new Date() });
    // (The stranger's request counts as sent once their card step is finished; here it is marked as waiting directly.)
    await db.update(schema.bookings).set({ stage: "waiting", requestedAt: new Date(), respondBy: new Date(Date.now() + DAY) }).where(eq(schema.bookings.id, waiting.booking.id));
    // The member is asked for a call herself, as a host, at that same time (plans/42): booked by hand, as a request that waits.
    const asker = await person("asker");
    const [toTheMember] = await db
      .insert(schema.bookings)
      .values({ hostId: m.member.id, customerId: asker.id, startsAt: forPublic[0], endsAt: new Date(forPublic[0].getTime() + 15 * MIN), lengthMinutes: 15, breakMinutes: 5, pricePer15Cents: 0, totalCents: 0, freeCancelMinutes: 0, stage: "waiting", requestKey: randomUUID(), requestedAt: new Date(), respondBy: new Date(Date.now() + DAY) })
      .returning();
    await db.insert(schema.busyEntries).values({ bookingId: toTheMember.id, userId: asker.id, startsAt: toTheMember.startsAt, endsAt: toTheMember.endsAt });
    // The member pressed the host's name on a post a moment ago (plans/161-post-results.md): a note that a request at her ordinary price would count for.
    const { postResultsFor } = await import("../src/lib/posts/results");
    const [pressedPost] = await db.insert(schema.textPosts).values({ userId: host.id, words: "A post the member pressed" }).returning({ id: schema.textPosts.id });
    await db.insert(schema.postPresses).values({ customerId: m.member.id, hostId: host.id, postId: pressedPost.id, text: true, pressedAt: new Date() });
    const requestsShown = async () => (await postResultsFor(host.id, "America/New_York", new Date())).days.reduce((sum, day) => sum + day.requests, 0);
    const shownBefore = await requestsShown();
    const key = randomUUID();
    // (The counting is switched on for this booking, whatever the database had, and put back right after it.)
    const countingWas = (await switches()).postResults;
    await setSwitches({ postResults: true });
    const first = await book(m, forPublic[0], { key }).finally(() => setSwitches({ postResults: countingWas }));
    const call = await callOf(first.booking);
    const payment = await pay(call);
    // Part 5, F19: a booking with membership time is not a request in her numbers.
    const [afterPress] = await db.select({ requests: schema.textPosts.resultRequests }).from(schema.textPosts).where(eq(schema.textPosts.id, pressedPost.id));
    const dayRows = await db.select().from(schema.postRequestDays).where(eq(schema.postRequestDays.hostId, host.id));
    check("a booking with membership time counts for no post, for no day, and is no request on her graph", first.outcome === "booked" && afterPress?.requests === 0 && dayRows.length === 0 && shownBefore === 1 && (await requestsShown()) === 1, `${afterPress?.requests} / ${dayRows.length} day rows / ${shownBefore} then ${await requestsShown()} on the graph`);
    await db.delete(schema.postPresses).where(eq(schema.postPresses.hostId, host.id));
    await db.delete(schema.textPosts).where(eq(schema.textPosts.id, pressedPost.id));
    check("a general time is booked at once: accepted, with the member price, no request and no card step", first.outcome === "booked" && first.booking.stage === "accepted" && first.booking.source === "member" && first.booking.pricePer15Cents === 750 && first.booking.totalCents === 1500 && Boolean(first.booking.decidedAt), `${first.outcome} ${first.booking.stage}`);
    check("its payment is money set aside in the month: held, $15.00, no hold end, no PaymentIntent", payment.kind === "member_call" && payment.status === "held" && payment.bookedCents === 1500 && payment.holdExpiresAt === null && payment.stripePaymentIntentId === null && payment.monthId === m.monthId && payment.feeFixedCents === 0);
    check("the call counts the host's time, at the member price", call.billing === "host" && call.pricePer15Cents === 750);
    check("$15.00 went from free to set aside", (await places(m.monthId)) === "4500/1500/0/0/0/0", await places(m.monthId));
    // Nothing ends by itself (plans/135-a-clashing-request-stays.md): the request stays on her list, without Accept.
    const { requestsWithTimeTaken } = await import("../src/lib/booking/bookings");
    check("the other person's waiting request for that time stays, without Accept, and nothing is sent about it", (await bookingById(waiting.booking.id)).stage === "waiting" && (await requestsWithTimeTaken([waiting.booking.id])).has(waiting.booking.id) && (await db.select().from(schema.emailOutbox).where(and(eq(schema.emailOutbox.to, stranger.email), like(schema.emailOutbox.subject, "%another request%")))).length === 0, (await bookingById(waiting.booking.id)).stage);
    check("both people are told it is booked", /uses 30 minutes of your membership/.test(await emailText(m.member.email, "is booked")) && /confirmed at once/.test(await emailText(host.email, "booked a call with you")));
    // Calls in your own calendar (plans/145, part 1): a member's booking emails both people already, so each of those
    // two emails carries the receiver's own entry, and the host gets no further email for it.
    const mine = await entriesOf(m, { booking: first.booking, call });
    check("the member's email carries an invitation: his own entry, which names the host and no address but his own", isOwnFile(await fileOf(`member_booked:${first.booking.id}:customer`), { ...mine.his, kind: "invitation", count: 0 }), (await emailRow(`member_booked:${first.booking.id}:customer`))?.calendarFile ?? "no file");
    check("the host's email carries hers, which names the member and no address but her own; there is no short email besides", isOwnFile(await fileOf(`member_booked:${first.booking.id}:host`), { ...mine.hers, kind: "invitation", count: 0 }) && !(await emailRow(`accepted:${first.booking.id}:host`)));
    check("an entry says nothing of the membership", !/membership/i.test((await fileOf(`member_booked:${first.booking.id}:customer`))?.text ?? "membership") && !/membership/i.test((await fileOf(`member_booked:${first.booking.id}:host`))?.text ?? "membership"));
    const ownEnded = await bookingById(toTheMember.id);
    check(
      "a request to the member herself, as a host, for that time stays too, without Accept, and its customer is told nothing",
      ownEnded.stage === "waiting" && (await requestsWithTimeTaken([toTheMember.id])).has(toTheMember.id) && (await db.select().from(schema.emailOutbox).where(and(eq(schema.emailOutbox.to, asker.email), like(schema.emailOutbox.subject, "%no longer%")))).length === 0,
      `${ownEnded.stage} ${ownEnded.endedReason}`,
    );
    const again = await book(m, forPublic[0], { key });
    check("the same press twice books once and sets nothing aside again", again.booking.id === first.booking.id && (await places(m.monthId)) === "4500/1500/0/0/0/0");
    const hostBusy = (await db.select().from(schema.busyEntries).where(and(eq(schema.busyEntries.bookingId, first.booking.id), eq(schema.busyEntries.userId, host.id))))[0];
    check("the host is taken for the call and the 5-minute break after it; the member for the call and the 2 minutes after it", hostBusy.endsAt.getTime() === call.endsAt.getTime() + 5 * MIN && (await db.select().from(schema.busyEntries).where(and(eq(schema.busyEntries.bookingId, first.booking.id), eq(schema.busyEntries.userId, m.member.id))))[0].endsAt.getTime() === call.endsAt.getTime() + 2 * MIN);
    check("that time is no longer open to the member, and a call that would start inside the break is refused", !(await times(m)).some((at) => at.getTime() === forPublic[0].getTime()) && /no longer open/.test((await refused(book(m, new Date(call.endsAt.getTime())))) ?? ""));
    check("a booked member call is a call, not an open request, on the member's list", !(await requestsOfCustomer(m.member.id, new Date())).some((row) => row.booking.id === first.booking.id));

    const second = await book(m, membersOnly[0]);
    check("a member-only time is booked the same way", second.outcome === "booked" && (await places(m.monthId)) === "3000/3000/0/0/0/0", await places(m.monthId));

    // A time that is open today, asked for when it is only 2 hours away: only the host's 24 hours' notice stands in the way.
    // (Not the time the member booked above. For about half an hour each night, around 2:30 AM in New York, the first time
    // open to the public can be the fourth general one.)
    const spare = general[3].getTime() === forPublic[0].getTime() ? general[2] : general[3];
    check("the same time is still open one hour before the notice begins", (await times(m, 30, new Date(spare.getTime() - 25 * HOUR))).some((at) => at.getTime() === spare.getTime()));
    check("inside the host's notice it is refused, and the member is told that it is only too close (plan 101, rule 9)", /^This time starts too soon\. .+ takes requests until 1 day before a time\./.test((await refused(book(m, spare, { now: new Date(spare.getTime() - 2 * HOUR) }))) ?? "") && !(await times(m, 30, new Date(spare.getTime() - 2 * HOUR))).some((at) => at.getTime() === spare.getTime()));
    check("a length the host does not offer is refused", Boolean(await refused(book(m, spare, { length: 45 }))));
    // The month is made to end before a time that is otherwise open: a member's call must end before the month ends.
    const realEnd = (await M(m.monthId)).endsAt!;
    await db.update(months).set({ endsAt: new Date(general[4].getTime() + 20 * MIN) }).where(eq(months.id, m.monthId));
    check("a call that would run past the month's end is not shown", !(await times(m)).some((at) => at.getTime() === general[4].getTime()));
    check("and is refused", /before your paid month ends/.test((await refused(book(m, general[4]))) ?? ""));
    await db.update(months).set({ endsAt: realEnd }).where(eq(months.id, m.monthId));

    // Not enough time left: only $5.00 of the month is free.
    await db.update(months).set({ freeCents: 500, expiredCents: 2500 }).where(eq(months.id, m.monthId));
    check("with $5.00 left, the 30-minute length is no longer offered", (await B.memberBookingView(m.member.id, host.id, new Date()))?.lengths.length === 0);
    check("and booking it is refused, pointing to the ordinary way", /ordinary way/.test((await refused(book(m, general[5]))) ?? ""));
    await db.update(months).set({ freeCents: 3000, expiredCents: 0 }).where(eq(months.id, m.monthId));

    // The price the page showed is no longer the month's.
    const stale = await refused(B.bookAsMember({ customer: m.member, hostId: host.id, startsAt: general[5], lengthMinutes: 30, requestKey: randomUUID(), seen: { pricePer15Cents: 700, freeCancelMinutes: 0 }, now: new Date() }));
    check("a form that shows another price is refused", /changed while you were looking/.test(stale ?? ""), stale);

    await db.update(schema.hostProfiles).set({ status: "pending" }).where(eq(schema.hostProfiles.userId, host.id));
    check("a host who is waiting to be approved again cannot be booked", Boolean(await refused(book(m, general[5]))) && (await times(m)).length === 0);
    await db.update(schema.hostProfiles).set({ status: "approved", hidden: true }).where(eq(schema.hostProfiles.userId, host.id));
    const hidden = await times(m);
    const whileHidden = hidden.length > 0 ? await book(m, hidden.filter((at) => hourInNewYork(at) < 13)[6]) : null;
    check("a member can still book with a host whose page is hidden, from the times shown to the booking", whileHidden?.outcome === "booked", whileHidden?.outcome);
    check("someone who is not a member cannot (as today)", (await offerOf(host.id)) === null);
    // The ordinary way too, at her regular price (the founder, 28 December 2026: a member may pay for more time than
    // his member time while her page is hidden). Only someone her hidden page opens for: a stranger is still refused.
    const outsider = await person("outsider");
    const toMember = await offerFor(m.member.id, host.id);
    check("while her page is hidden her member is still offered the ordinary way; a stranger and a visitor are not", toMember !== null && (await offerFor(outsider.id, host.id)) === null && (await offerFor(null, host.id)) === null);
    const hiddenTime = toMember ? (await openTimes(toMember, 30, new Date())).at(-2)! : new Date();
    const askHidden = (customer: Person) => askForCall({ customer, hostId: host.id, startsAt: hiddenTime, lengthMinutes: 30, note: "", requestKey: randomUUID(), agreedToCardTerms: true, seen: { pricePer15Cents: 1000, freeCancelMinutes: 0 }, now: new Date() });
    check("a stranger's ordinary request to a hidden host is refused", (await refused(askHidden(outsider))) !== null);
    const paidWhileHidden = await askHidden(m.member).then((made) => made.booking, (error: Error) => error.message);
    check("her member's ordinary request is made, and stands at its card step", typeof paidWhileHidden !== "string" && paidWhileHidden.stage === "card", typeof paidWhileHidden === "string" ? paidWhileHidden : paidWhileHidden.stage);
    if (typeof paidWhileHidden !== "string") {
      await stripe().setupIntents.confirm(paidWhileHidden.stripeSetupIntentId!, { payment_method: "pm_card_visa", return_url: "https://example.com/return" });
      const sentWhileHidden = await finishCardStep({ bookingId: paidWhileHidden.id, customerId: m.member.id, now: new Date() });
      check("and with its card saved it reaches her, while her page is still hidden", sentWhileHidden.stage === "waiting", `${sentWhileHidden.stage} ${sentWhileHidden.endedReason ?? ""}`);
      // Taken away again: the checks below count this member's requests and times.
      await db.delete(schema.busyEntries).where(eq(schema.busyEntries.bookingId, paidWhileHidden.id));
      await db.delete(schema.bookings).where(eq(schema.bookings.id, paidWhileHidden.id));
    }
    await db.update(schema.hostProfiles).set({ hidden: false }).where(eq(schema.hostProfiles.userId, host.id));

    await db.update(schema.user).set({ pausedAt: new Date() }).where(eq(schema.user.id, m.member.id));
    check("a paused account cannot book", /cannot make bookings/.test((await refused(book(m, general[7]))) ?? ""));
    await db.update(schema.user).set({ pausedAt: null }).where(eq(schema.user.id, m.member.id));
    await db.update(schema.hostSettings).set({ verifiedOnly: true }).where(eq(schema.hostSettings.userId, host.id));
    check("the host's \"confirmed ID only\" rule applies to a member too", /confirmed their ID/.test((await refused(book(m, general[7]))) ?? ""));
    await db.update(schema.hostSettings).set({ verifiedOnly: false }).where(eq(schema.hostSettings.userId, host.id));
    await setSwitches({ requestsOff: true });
    check("with the founder's \"no new requests\" switch on, nothing is booked", /not taking new requests/.test((await refused(book(m, general[7]))) ?? ""));
    await setSwitches({ requestsOff: false });
    // Three bookings with this host today, and seven more requests of this person on record: ten in 24 hours.
    // No daily limit holds a member's booking back: nothing keeps a host from being booked by her own member.
    const fillers = await db
      .insert(schema.bookings)
      .values(Array.from({ length: 7 }, () => ({ hostId: host.id, customerId: m.member.id, startsAt: general[9], endsAt: new Date(general[9].getTime() + 30 * MIN), lengthMinutes: 30, breakMinutes: 5, pricePer15Cents: 1000, totalCents: 2000, freeCancelMinutes: 0, stage: "taken_back", requestKey: randomUUID(), requestedAt: new Date() })))
      .returning({ id: schema.bookings.id });
    const fourth = await book(m, general[10]);
    check("a fourth booking with the same host on one day, and an eleventh request in all, is still made: the time a member paid for is their only limit", fourth.outcome === "booked" && (await places(m.monthId)) === "0/6000/0/0/0/0", `${fourth.outcome} ${await places(m.monthId)}`);
    await db.delete(schema.bookings).where(inArray(schema.bookings.id, fillers.map((row) => row.id)));
    // And the other way round: four bookings as a member today do not use up the member's ordinary requests with this host.
    const ordinaryToo = await askForCall({ customer: m.member, hostId: host.id, startsAt: (await openTimes((await offerOf(host.id))!, 30, new Date())).at(-1)!, lengthMinutes: 30, note: "", requestKey: randomUUID(), agreedToCardTerms: true, seen: { pricePer15Cents: 1000, freeCancelMinutes: 0 }, now: new Date() }).then((made) => made.booking.stage, (error: Error) => error.message);
    check("bookings made as a member are not counted against the limits on ordinary requests", ordinaryToo === "card", ordinaryToo);
    check("the card form is refused for a member's call", (await refused(startHold({ payment, call, customer: m.member, now: new Date() }))) !== null);
    check("the choices for more time on a member's call say what the membership covers", (await addTimeChoices(call)).membershipCovers !== undefined);
    await audit("after booking", m);
  });

  // ========================================================================
  journey("The first booking of a month whose money is only held: the money first, then the call", async () => {
    const host = await newHost();
    const m = await member(host, { take: false });
    check("(the month is held, and the member sees all of its time)", (await M(m.monthId)).status === "held" && (await B.memberBookingView(m.member.id, host.id, new Date()))?.minutesLeft === 120);
    const open = (await times(m)).filter((at) => hourInNewYork(at) < 13);
    const first = await book(m, open[0]);
    const month = await M(m.monthId);
    check("the first booking takes the month's money, and only then books", first.outcome === "booked" && month.status === "running" && (await places(m.monthId)) === "4500/1500/0/0/0/0" && (await stripe().paymentIntents.retrieve(month.stripePaymentIntentId!)).status === "succeeded", `${first.outcome} ${month.status} ${await places(m.monthId)}`);
    await audit("after the first booking", m);

    // The taking is refused: the bank let the hold go.
    const n = await member(host, { take: false });
    await stripe().paymentIntents.cancel((await M(n.monthId)).stripePaymentIntentId!);
    const open2 = (await times(n)).filter((at) => hourInNewYork(at) < 13);
    const key = randomUUID();
    const notTaken = await book(n, open2[1], { key });
    check("when the taking is refused, nothing is booked and nothing is reserved", notTaken.outcome === "paying" && notTaken.booking.stage === "paying" && notTaken.booking.callId === null && (await db.select().from(schema.busyEntries).where(eq(schema.busyEntries.bookingId, notTaken.booking.id))).length === 0, `${notTaken.outcome} ${notTaken.booking.stage}`);
    check("the member's list shows the unfinished booking", (await requestsOfCustomer(n.member.id, new Date())).length > 0);
    const pressedAgain = await book(n, open2[1], { key });
    const ended = await bookingById(notTaken.booking.id);
    check("the same press again finds the month can no longer be booked from, and the request ends with words of its own", pressedAgain.outcome === "not_booked" && ended.stage === "ran_out" && /could no longer be booked from/.test(ended.endedReason ?? "") && /No membership time was used/.test(await emailText(n.member.email, "was not booked")), `${pressedAgain.outcome} ${ended.stage} ${ended.endedReason}`);
    const laterPress = await book(n, open2[1], { key });
    check("an ended request is never brought back, and is never called booked", laterPress.outcome === "not_booked" && Boolean(laterPress.message) && laterPress.booking.stage === "ran_out", laterPress.outcome);

    // The request was saved and the app stopped before the money was taken: the 30 minutes run out.
    const o = await member(host, { take: false });
    const open3 = (await times(o)).filter((at) => hourInNewYork(at) < 13);
    const [month3, membership3] = [await M(o.monthId), await MS(o.membershipId)];
    void membership3;
    const [stuck] = await db
      .insert(schema.bookings)
      .values({ hostId: host.id, customerId: o.member.id, startsAt: open3[2], endsAt: new Date(open3[2].getTime() + 30 * MIN), lengthMinutes: 30, breakMinutes: 5, pricePer15Cents: 750, totalCents: 1500, freeCancelMinutes: 0, stage: "paying", source: "member", requestKey: randomUUID(), monthId: month3.id, requestedAt: new Date() })
      .returning();
    await helper(new Date(Date.now() + 29 * MIN), 1);
    check("a booking waiting for its month's payment is left for 30 minutes", (await bookingById(stuck.id)).stage === "paying");
    const continued = await B.bookAsMember({ customer: o.member, hostId: host.id, startsAt: open3[2], lengthMinutes: 30, requestKey: stuck.requestKey, seen: { pricePer15Cents: 750, freeCancelMinutes: 0 }, now: new Date() });
    check("the same press continues it: the money is taken and the call booked, on the same booking", continued.outcome === "booked" && continued.booking.id === stuck.id && (await M(o.monthId)).status === "running" && (await places(o.monthId)) === "4500/1500/0/0/0/0", `${continued.outcome} ${await places(o.monthId)}`);
    await audit("after continuing", o);
    // A request that was written down for another month is never continued with this month's money.
    const [otherMonth] = await db
      .insert(schema.bookings)
      .values({ hostId: host.id, customerId: o.member.id, startsAt: open3[4], endsAt: new Date(open3[4].getTime() + 30 * MIN), lengthMinutes: 30, breakMinutes: 5, pricePer15Cents: 750, totalCents: 1500, freeCancelMinutes: 0, stage: "paying", source: "member", requestKey: randomUUID(), monthId: m.monthId, requestedAt: new Date() })
      .returning();
    const wrongMonth = await B.bookAsMember({ customer: o.member, hostId: host.id, startsAt: open3[4], lengthMinutes: 30, requestKey: otherMonth.requestKey, seen: { pricePer15Cents: 750, freeCancelMinutes: 0 }, now: new Date() });
    check("a request written down for another month ends instead of being booked from this one", wrongMonth.outcome === "not_booked" && (await bookingById(otherMonth.id)).stage === "ran_out" && (await places(o.monthId)) === "4500/1500/0/0/0/0", `${wrongMonth.outcome} ${await places(o.monthId)}`);
    const [sameKey] = await db
      .insert(schema.bookings)
      .values({ hostId: host.id, customerId: o.member.id, startsAt: open3[5], endsAt: new Date(open3[5].getTime() + 30 * MIN), lengthMinutes: 30, breakMinutes: 5, pricePer15Cents: 750, totalCents: 1500, freeCancelMinutes: 0, stage: "paying", source: "member", requestKey: randomUUID(), monthId: o.monthId, requestedAt: new Date() })
      .returning();
    const otherTime = await refused(B.bookAsMember({ customer: o.member, hostId: host.id, startsAt: open3[6], lengthMinutes: 30, requestKey: sameKey.requestKey, seen: { pricePer15Cents: 750, freeCancelMinutes: 0 }, now: new Date() }));
    check("a request is only continued for the time it was written down for", /out of date/.test(otherTime ?? "") && (await bookingById(sameKey.id)).stage === "paying", otherTime);
    const otherHost = await person("host");
    const wrongHost = await refused(B.bookAsMember({ customer: o.member, hostId: otherHost.id, startsAt: open3[5], lengthMinutes: 30, requestKey: sameKey.requestKey, seen: { pricePer15Cents: 750, freeCancelMinutes: 0 }, now: new Date() }));
    check("and for the host it was written down for: a press that names another host is refused and leaves the request as it is", /out of date/.test(wrongHost ?? "") && (await bookingById(sameKey.id)).stage === "paying", wrongHost);
    await db.update(schema.bookings).set({ createdAt: new Date(Date.now() - 31 * MIN) }).where(eq(schema.bookings.id, sameKey.id));
    await runMembershipJobs(new Date());
    check("when it runs out and the month's money was taken meanwhile, it says the payment went through", /payment went through/.test((await bookingById(sameKey.id)).endedReason ?? ""), (await bookingById(sameKey.id)).endedReason);

    // The member is already taken at that time (a call with someone else): said before the month's money is taken.
    const busy = await member(host, { take: false });
    const open7 = (await times(busy)).filter((at) => hourInNewYork(at) < 13);
    const elsewhere = await person("host");
    const [theirs] = await db
      .insert(schema.bookings)
      .values({ hostId: elsewhere.id, customerId: busy.member.id, startsAt: open7[7], endsAt: new Date(open7[7].getTime() + 30 * MIN), lengthMinutes: 30, breakMinutes: 5, pricePer15Cents: 1000, totalCents: 2000, freeCancelMinutes: 0, stage: "accepted", requestKey: randomUUID(), requestedAt: new Date(Date.now() - 2 * DAY) })
      .returning();
    await db.insert(schema.busyEntries).values({ bookingId: theirs.id, userId: busy.member.id, startsAt: theirs.startsAt, endsAt: theirs.endsAt });
    const taken = await refused(book(busy, open7[7]));
    check("a first booking at a time the member is already taken is refused before the month's money is taken", /already have a request or a call/.test(taken ?? "") && (await M(busy.monthId)).status === "held" && (await db.select().from(schema.bookings).where(and(eq(schema.bookings.customerId, busy.member.id), eq(schema.bookings.stage, "paying")))).length === 0, `${taken} ${(await M(busy.monthId)).status}`);

    const p = await member(host, { take: false });
    const open4 = (await times(p)).filter((at) => hourInNewYork(at) < 13);
    const [old] = await db
      .insert(schema.bookings)
      .values({ hostId: host.id, customerId: p.member.id, startsAt: open4[3], endsAt: new Date(open4[3].getTime() + 30 * MIN), lengthMinutes: 30, breakMinutes: 5, pricePer15Cents: 750, totalCents: 1500, freeCancelMinutes: 0, stage: "paying", source: "member", requestKey: randomUUID(), monthId: p.monthId, requestedAt: new Date() })
      .returning();
    await db.update(schema.bookings).set({ createdAt: new Date(Date.now() - 31 * MIN) }).where(eq(schema.bookings.id, old.id));
    await runMembershipJobs(new Date());
    const ranOut = await bookingById(old.id);
    check("after 30 minutes it ends by itself, and the month is still only held", ranOut.stage === "ran_out" && /not finished in time/.test(ranOut.endedReason ?? "") && (await M(p.monthId)).status === "held", `${ranOut.stage} ${ranOut.endedReason}`);

    // The time is gone before the money is taken (the app had stopped after writing the request down): the money is NOT taken.
    const taker = await member(host);
    const open5 = (await times(p)).filter((at) => hourInNewYork(at) < 13);
    const payingRow = async (who: Made, startsAt: Date) =>
      (
        await db
          .insert(schema.bookings)
          .values({ hostId: host.id, customerId: who.member.id, startsAt, endsAt: new Date(startsAt.getTime() + 30 * MIN), lengthMinutes: 30, breakMinutes: 5, pricePer15Cents: 750, totalCents: 1500, freeCancelMinutes: 0, stage: "paying", source: "member", requestKey: randomUUID(), monthId: who.monthId, requestedAt: new Date() })
          .returning()
      )[0];
    const press = (who: Made, row: Booking) => B.bookAsMember({ customer: who.member, hostId: host.id, startsAt: row.startsAt, lengthMinutes: 30, requestKey: row.requestKey, seen: { pricePer15Cents: 750, freeCancelMinutes: 0 }, now: new Date() });
    const before = await payingRow(p, open5[4]);
    await book(taker, open5[4]);
    const lostBefore = await press(p, before);
    check(
      "a request that was written down is checked again before the money is taken: the time is gone, so it ends and the month stays only held",
      lostBefore.outcome === "not_booked" && /no longer open/.test(lostBefore.message ?? "") && (await bookingById(before.id)).stage === "ran_out" && (await M(p.monthId)).status === "held",
      `${lostBefore.outcome} ${lostBefore.message} ${(await M(p.monthId)).status}`,
    );
    // The time is lost after the money was taken (Stripe took it, the app stopped, someone else booked the time meanwhile).
    const late = await member(host, { take: false });
    const after = await payingRow(late, open5[6]);
    await C.takeNow(late.monthId, new Date());
    await book(taker, open5[6]);
    const lostAfter = await press(late, after);
    const afterRow = await bookingById(after.id);
    check(
      "if the time was lost after the month's money was taken, the month stays paid, nothing is booked or reserved, and the member is told plainly",
      lostAfter.outcome === "not_booked" && lostAfter.message === B.PAID_BUT_TIME_GONE && afterRow.stage === "ran_out" && afterRow.callId === null && afterRow.endedReason === B.PAID_BUT_TIME_GONE &&
        (await db.select().from(schema.busyEntries).where(eq(schema.busyEntries.bookingId, after.id))).length === 0 && (await M(late.monthId)).status === "running" && (await places(late.monthId)) === "6000/0/0/0/0/0",
      `${lostAfter.outcome} ${lostAfter.message} ${afterRow.stage} ${await places(late.monthId)}`,
    );
    // The member became busy elsewhere after the request was written down: also found before the money is taken.
    const elsewhere2 = await person("host");
    const wait = await payingRow(busy, open7[9]);
    const [other2] = await db
      .insert(schema.bookings)
      .values({ hostId: elsewhere2.id, customerId: busy.member.id, startsAt: open7[9], endsAt: new Date(open7[9].getTime() + 30 * MIN), lengthMinutes: 30, breakMinutes: 5, pricePer15Cents: 1000, totalCents: 2000, freeCancelMinutes: 0, stage: "accepted", requestKey: randomUUID(), requestedAt: new Date(Date.now() - 2 * DAY) })
      .returning();
    await db.insert(schema.busyEntries).values({ bookingId: other2.id, userId: busy.member.id, startsAt: other2.startsAt, endsAt: other2.endsAt });
    const nowBusy = await press(busy, wait);
    check("continuing a request for a time the member is now taken at ends it, and the month's money is not taken", nowBusy.outcome === "not_booked" && /already have a request or a call/.test(nowBusy.message ?? "") && (await M(busy.monthId)).status === "held", `${nowBusy.outcome} ${nowBusy.message} ${(await M(busy.monthId)).status}`);

    // The membership ends while a booking waits for its payment.
    const q = await member(host, { take: false });
    const open6 = (await times(q)).filter((at) => hourInNewYork(at) < 13);
    const [waits] = await db
      .insert(schema.bookings)
      .values({ hostId: host.id, customerId: q.member.id, startsAt: open6[5], endsAt: new Date(open6[5].getTime() + 30 * MIN), lengthMinutes: 30, breakMinutes: 5, pricePer15Cents: 750, totalCents: 1500, freeCancelMinutes: 0, stage: "paying", source: "member", requestKey: randomUUID(), monthId: q.monthId, requestedAt: new Date() })
      .returning();
    await E.endByHost({ membershipId: q.membershipId, hostId: host.id, now: new Date() });
    await helper(new Date());
    check("when the membership ends meanwhile, the waiting booking ends at once", (await bookingById(waits.id)).stage === "ran_out" && /could no longer be booked from/.test((await bookingById(waits.id)).endedReason ?? ""), (await bookingById(waits.id)).stage);
  });

  // ========================================================================
  journey("Calls: the host there for all of it, for part of it, not at all; the member not there", async () => {
    const host = await newHost();
    const m = await member(host);
    const a = await booked(m, { nth: 0 });
    const b = await booked(m, { nth: 1 });
    const c = await booked(m, { nth: 2 });
    const d = await booked(m, { nth: 3 });
    check("(four calls booked: all of the month's 2 hours are set aside)", (await places(m.monthId)) === "0/6000/0/0/0/0", await places(m.monthId));
    check("with nothing left, no length is offered any more", (await B.memberBookingView(m.member.id, host.id, new Date()))?.lengths.length === 0);

    await bothThere(m, a.call);
    await settleFinishedCalls(new Date(a.call.endsAt.getTime() + 10 * MIN));
    check("nothing is used right after the call: the member has 24 hours to ask for a refund", (await pay(a.call)).status === "held");
    const plan = await moneyPlan(a.call);
    check("the call's moments come from its start alone: ask for 24 hours, used 3 minutes later", plan.timing?.askBy.getTime() === a.call.startsAt.getTime() + DAY && plan.timing?.takeAt.getTime() === a.call.startsAt.getTime() + DAY + 3 * MIN);
    check("the member can ask for a refund until then", (await askBy(a.call, new Date(a.call.endsAt.getTime() + HOUR)))?.getTime() === a.call.startsAt.getTime() + DAY);
    await settle(a.call);
    const used = await pay(a.call);
    // $15.00: 4.9% is 74 cents, plus the month's 30 cents on the first amount of the month.
    check("the host was there for all of it: the $15.00 is used, with the month's 30 cents on this first amount", used.status === "charged" && used.chargedCents === 1500 && used.chargeReason === "attendance" && used.originalFeeCents === 104 && used.originalHostShareCents === 1396 && used.feeFixedCents === 30, `${used.status} ${used.chargedCents} ${used.originalFeeCents}`);
    check("its share can be collected 24 hours after the call", used.transferStatus === "not_due" && used.transferDueAt?.getTime() === Math.max(a.call.endsAt.getTime() + DAY, used.chargedAt!.getTime()) && used.stripeChargeId === (await M(m.monthId)).stripeChargeId);
    check("set aside became used", (await places(m.monthId)) === "0/4500/1500/0/0/0" && (await M(m.monthId)).fixedFeePlaced, await places(m.monthId));

    // The host was there for 20 of the 30 minutes.
    await attend(b.call, [[host.id, 0, 1200], [m.member.id, 0, 1800]]);
    await settle(b.call);
    const part = await pay(b.call);
    check("the host was there for 20 of 30 minutes: $10.00 is used, with no second 30 cents, and $5.00 comes back", part.chargedCents === 1000 && part.originalFeeCents === 49 && part.originalHostShareCents === 951 && part.feeFixedCents === 0, `${part.chargedCents} ${part.originalFeeCents}`);
    const afterPart = await M(m.monthId);
    check("the $5.00 is free again, marked as back because of the host", (await places(m.monthId)) === "500/3000/2500/0/0/0" && afterPart.hostCausedCents === 500, `${await places(m.monthId)} ${afterPart.hostCausedCents}`);

    // The host was not there at all.
    await attend(c.call, [[m.member.id, 0, 1800]]);
    await settleFinishedCalls(new Date(c.call.endsAt.getTime() + 10 * MIN));
    const none = await pay(c.call);
    check("the host was not there: nothing is used, all of it comes back at once, because of the host", none.status === "closed_uncharged" && (await places(m.monthId)) === "2000/1500/2500/0/0/0" && (await M(m.monthId)).hostCausedCents === 2000, `${none.status} ${await places(m.monthId)}`);

    // The member was not there; the host was.
    await attend(d.call, [[host.id, 0, 1800]]);
    await settle(d.call);
    check("the member was not there and the host was: all of it is used, as for any booked call", (await pay(d.call)).chargedCents === 1500 && (await places(m.monthId)) === "2000/0/4000/0/0/0", await places(m.monthId));

    // Money that came back because of the host is used last, and remembered on the booking.
    const e = await booked(m, { nth: 0 });
    check("a new booking from money that all came back because of the host remembers that", (await pay(e.call)).hostCausedCents === 1500 && (await M(m.monthId)).hostCausedCents === 500);
    await rateCall({ callId: a.call.id, raterId: m.member.id, stars: 5, now: new Date(a.call.endsAt.getTime() + HOUR) });
    await rateCall({ callId: a.call.id, raterId: host.id, stars: 4, now: new Date(a.call.endsAt.getTime() + HOUR) });
    check("each side can rate a member's call", (await db.select().from(schema.ratings).where(eq(schema.ratings.callId, a.call.id))).length === 2);
    await audit("after four calls", m);
  });

  // ========================================================================
  journey("Cancelling: by the member in time, by the host, and late", async () => {
    const host = await newHost({ freeCancelMinutes: 60 });
    const m = await member(host);
    // Make part of the month's free money "because of the host": a call the host cancels.
    const x = await booked(m, { nth: 0 });
    const outcome = await cancelCall({ call: x.call, payment: await pay(x.call), by: "host", now: new Date() });
    check("the host cancels: all of it comes back at once, marked because of the host", outcome === "free" && (await places(m.monthId)) === "6000/0/0/0/0/0" && (await M(m.monthId)).hostCausedCents === 1500 && (await pay(x.call)).status === "closed_uncharged", `${await places(m.monthId)} ${(await M(m.monthId)).hostCausedCents}`);
    check("the member's email says the time is back in the membership", /back in your membership/.test(await emailText(m.member.email, "cancelled your call")));
    // The call goes out of both calendars (plans/145, part 1).
    const ofX = await entriesOf(m, x);
    const toHer = await emailRow(`cancelled_by_host:${x.booking.id}:host`);
    check("that email takes the call out of the member's calendar, and the host, who cancelled, gets one short email that takes it out of hers", isOwnFile(await fileOf(`cancelled_by_host:${x.booking.id}:customer`), { ...ofX.his, kind: "cancellation", count: 1 }) && toHer?.to === host.email && toHer.subject.startsWith(`Cancelled: your call with ${m.member.name}, `) && toHer.body.includes("You cancelled this call. This email takes it out of your calendar.") && isOwnFile(readCalendarFile(toHer.calendarFile), { ...ofX.hers, kind: "cancellation", count: 1 }), toHer?.body);
    check("the booking has ended and both people's time is free again", (await bookingById(x.booking.id)).stage === "cancelled" && (await db.select().from(schema.busyEntries).where(eq(schema.busyEntries.bookingId, x.booking.id))).length === 0);

    // Three more bookings use the plain money first ($45.00), so the fourth is made from host-caused money.
    await booked(m, { nth: 0 });
    await booked(m, { nth: 1 });
    await booked(m, { nth: 2 });
    const y = await booked(m, { nth: 3 });
    check("money that would expire is booked first: the last booking is the one made from host-caused money", (await pay(y.call)).hostCausedCents === 1500 && (await M(m.monthId)).hostCausedCents === 0, (await pay(y.call)).hostCausedCents);
    await cancelCall({ call: y.call, payment: await pay(y.call), by: "customer", now: new Date() });
    check("the member cancels in time: each part goes back where it came from", (await places(m.monthId)) === "1500/4500/0/0/0/0" && (await M(m.monthId)).hostCausedCents === 1500, `${await places(m.monthId)} ${(await M(m.monthId)).hostCausedCents}`);
    const ofY = await entriesOf(m, y);
    const toHim = await emailRow(`cancelled_by_customer:${y.booking.id}:customer`);
    check("the host's email takes the call out of her calendar, and the member, who cancelled, gets one short email that takes it out of his", isOwnFile(await fileOf(`cancelled_by_customer:${y.booking.id}:host`), { ...ofY.hers, kind: "cancellation", count: 1 }) && toHim?.to === m.member.email && toHim.body.includes("You cancelled this call. This email takes it out of your calendar.") && isOwnFile(readCalendarFile(toHim.calendarFile), { ...ofY.his, kind: "cancellation", count: 1 }), toHim?.body);

    // A late cancellation: inside the host's last free hour before the call.
    const z = (await db.select().from(schema.bookings).where(and(eq(schema.bookings.customerId, m.member.id), eq(schema.bookings.stage, "accepted"), eq(schema.bookings.source, "member"))))[0];
    const zCall = await callOf(z);
    const late = await cancelCall({ call: zCall, payment: await pay(zCall), by: "customer", now: new Date(zCall.startsAt.getTime() - 30 * MIN) });
    const latePayment = await pay(zCall);
    check("a late cancellation uses everything that was set aside", late === "late_charge" && latePayment.status === "charged" && latePayment.chargedCents === 1500 && latePayment.chargeReason === "late_cancel" && (await M(m.monthId)).usedCents === 1500, `${late} ${latePayment.status}`);
    await settleCancelledCalls(new Date());
    check("the helper finds nothing left to settle for the cancelled calls", (await M(m.monthId)).setAsideCents === 3000);
    // Booking and cancelling over and over: the member has cancelled two bookings themselves today; three more make five.
    let unfinishedCounted = 0;
    for (let i = 0; i < 3; i++) {
      if (i === 2) {
        // Four cancelled so far. A first booking that ended without being finished (here: paid, but the time was gone) is on record too.
        const [one] = await db.select().from(schema.bookings).where(and(eq(schema.bookings.customerId, m.member.id), eq(schema.bookings.stage, "cancelled"))).limit(1);
        unfinishedCounted = (await db.insert(schema.bookings).values({ ...one, id: randomUUID(), requestKey: randomUUID(), callId: null, stage: "ran_out", endedReason: B.PAID_BUT_TIME_GONE, endedAt: new Date() }).returning()).length;
      }
      const again = await booked(m, { nth: 6 + i });
      await cancelCall({ call: again.call, payment: await pay(again.call), by: "customer", now: new Date() });
    }
    const loop = await refused(book(m, (await times(m)).filter((at) => hourInNewYork(at) < 13)[9]));
    check("a first booking that was not finished is not counted: with four cancelled and one unfinished, the fifth booking was still made", unfinishedCounted === 1);
    check("after five bookings a member cancelled themselves in one day, booking as a member waits until tomorrow", /cancelled several bookings today/.test(loop ?? "") && (await M(m.monthId)).setAsideCents === 3000, loop);
    check("the booking the host cancelled is not counted against the member", (await db.select().from(schema.bookings).where(and(eq(schema.bookings.customerId, m.member.id), eq(schema.bookings.stage, "cancelled")))).length === 6);
    await audit("after cancelling", m);

    // The month ends with the $15.00 that came back because of the host still free. All of that kind in this month
    // came from the call she cancelled herself, so the member reads exactly that
    // (plans/130-host-warned-before-cancelling-a-members-call.md).
    const end = (await M(m.monthId)).endsAt!;
    await closeMonth(m.monthId, end);
    const [shown] = await db.select({ name: schema.hostProfiles.displayName }).from(schema.hostProfiles).where(eq(schema.hostProfiles.userId, host.id));
    const [line] = await db.select().from(schema.membershipRefunds).where(eq(schema.membershipRefunds.sourceKey, `monthend:${m.monthId}`));
    check("at the month's end the $15.00 goes back to the card, and the line says the host cancelled the booking, without her name", line?.amountCents === 1500 && line.reason === "The host cancelled the booking.", line?.reason);
    await helper(new Date(end.getTime() + HOUR));
    const mail = await emailText(m.member.email, "paid back to your card");
    check("once it is paid back, the member's email says so with her name", mail.includes(`$15.00 of your membership with ${shown.name} has been paid back to your card. ${shown.name} cancelled the booking.`), mail.slice(0, 300));
  });

  // ========================================================================
  journey("Awkward prices: $5.00 per 15 minutes and 5-minute calls", async () => {
    const host = await newHost({ lengths: "5", price: 500, minutes: 30 });
    const m = await member(host);
    check("(a month of 30 minutes at $5.00: $10.00)", (await M(m.monthId)).totalCents === 1000);
    const calls: Call[] = [];
    for (let i = 0; i < 6; i++) calls.push((await booked(m, { nth: i * 3, length: 5 })).call);
    // The same rounding for time added to a call: with exactly $1.66 free, 5 more minutes are covered (they cost $1.666…, rounded down).
    await db.update(months).set({ freeCents: 166, expiredCents: 0, setAsideCents: 834 }).where(eq(months.id, m.monthId));
    check("with exactly $1.66 free, 5 more minutes are paid from the membership, not by card", (await addTimeChoices(calls[0], nearEnd(calls[0]))).membershipCovers === 5);
    await db.update(months).set({ freeCents: 4, expiredCents: 0, setAsideCents: 996 }).where(eq(months.id, m.monthId));
    check("a 5-minute call sets aside $1.66 (rounded down); six of them leave 4 cents", (await pay(calls[0])).bookedCents === 166 && (await places(m.monthId)) === "4/996/0/0/0/0", await places(m.monthId));
    check("with 4 cents left, nothing more is offered", (await B.memberBookingView(m.member.id, host.id, new Date()))?.lengths.length === 0);
    await bothThere(m, calls[0]);
    await settle(calls[0]);
    check("a full call uses exactly the $1.66 that was set aside, never the $1.67 the usual rounding gives", (await pay(calls[0])).chargedCents === 166 && (await M(m.monthId)).usedCents === 166, (await pay(calls[0])).chargedCents);
    // The host was there for 1 minute of 5: 33 cents, under the 50-cent minimum.
    await attend(calls[1], [[host.id, 0, 60], [m.member.id, 0, 300]]);
    await settleFinishedCalls(new Date(calls[1].endsAt.getTime() + 10 * MIN));
    check("under 50 cents nothing is used: all of it comes back", (await pay(calls[1])).status === "closed_uncharged" && (await M(m.monthId)).freeCents === 170, await places(m.monthId));
    for (const call of calls.slice(2)) await cancelCall({ call, payment: await pay(call), by: "customer", now: new Date() });
    await db.update(schema.memberships).set({ memberStoppedAt: new Date() }).where(eq(schema.memberships.id, m.membershipId));
    const end = (await M(m.monthId)).endsAt!;
    await closeMonth(m.monthId, end);
    await helper(new Date(end.getTime() + HOUR));
    const closed = await M(m.monthId);
    // Free at the end: 4 + 166 (host-caused) + 4 × 166 = 834; the host-caused 166 is paid back, 668 expires.
    check("at the month's end the small leftovers expire with the rest, and the host-caused part is paid back", closed.expiredCents === 668 && closed.paidBackCents === 166 && closed.usedCents === 166 && closed.status === "finished", `${placesOf(closed).join("/")} ${closed.status}`);
    // Here the host-caused part came from a call she was not there for, not from one she cancelled: the older sentence stays (plans/130).
    const [line] = await db.select().from(schema.membershipRefunds).where(eq(schema.membershipRefunds.sourceKey, `monthend:${m.monthId}`));
    check("and its line does not say she cancelled a booking", line?.reason === "Time the host cancelled or was not there for, and that was not used again by the end of the month.", line?.reason);
    await audit("after the month", m);
  });

  // ========================================================================
  journey("Across the month's end: a call just before it, settled afterwards", async () => {
    const host = await newHost();
    const m = await member(host);
    const a = await booked(m, { nth: 0 });
    const b = await booked(m, { nth: 1 });
    const c = await booked(m, { nth: 2 });
    await db.update(schema.memberships).set({ memberStoppedAt: new Date() }).where(eq(schema.memberships.id, m.membershipId));
    // The month is made to end an hour after the last of the three calls.
    const end = new Date(c.call.endsAt.getTime() + HOUR);
    await db.update(months).set({ endsAt: end }).where(eq(months.id, m.monthId));
    await attend(a.call, [[host.id, 0, 1200], [m.member.id, 0, 1800]]);
    await bothThere(m, b.call);
    await bothThere(m, c.call);
    await closeMonth(m.monthId, end);
    const closed = await M(m.monthId);
    check("the month closes with the three calls' money still set aside: the free $15.00 expires, the rest waits", closed.status === "closed" && placesOf(closed).join("/") === "0/4500/0/1500/0/0", placesOf(closed).join("/"));
    await helper(new Date(end.getTime() + HOUR));
    check("the month is not finished while money is set aside", (await M(m.monthId)).status === "closed");

    // The first call settles the next day: $10.00 used, $5.00 back, which now goes to the card.
    await settle(a.call, new Date(Math.max(callsMoment(a.call).getTime(), end.getTime() + MIN)));
    const lines = await refundsOf(m.monthId);
    check("what comes back after the month's end is owed to the member's card, once", (await places(m.monthId)) === "0/3000/1000/1500/500/0" && lines.length === 1 && lines[0].sourceKey === `callreturn:${(await pay(a.call)).id}:settled` && lines[0].amountCents === 500, `${await places(m.monthId)} ${lines.map((l) => l.sourceKey)}`);
    // The expired money carried the month's 30 cents, so this first used amount does not.
    check("the month's 30 cents were placed on the expired money, so not on this call", (await pay(a.call)).feeFixedCents === 0 && (await pay(a.call)).originalFeeCents === 49);

    // The second: a refund request, answered "less" two days later.
    const afterEnd = new Date(Math.max(b.call.endsAt.getTime() + HOUR, end.getTime() + MIN));
    await askForRefund({ callId: b.call.id, customerId: m.member.id, reason: "other", note: "It was shorter than I hoped.", seen: null, now: afterEnd });
    await settle(b.call);
    check("with a request open, nothing is used at the usual moment", (await pay(b.call)).status === "held");
    const view = await requestViewOf(b.call);
    check("the host's time to answer is 24 hours from the request, with no hold to cut it short", view?.answerBy?.getTime() === afterEnd.getTime() + DAY, view?.answerBy);
    await answerRequest({ callId: b.call.id, by: host.id, as: "host", answers: [{ paymentId: (await pay(b.call)).id, choice: "less", refundCents: 900 }], message: null, now: new Date(afterEnd.getTime() + 2 * HOUR) });
    const less = await pay(b.call);
    check("answered with a partial refund of $9.00: $6.00 is used and $9.00 goes to the card", less.chargedCents === 600 && less.recordCents === 1500 && less.loweredBy === "host" && (await places(m.monthId)) === "0/1500/1600/1500/1400/0", `${less.chargedCents} ${await places(m.monthId)}`);
    check("its share waits the 2 days of a call with a request", less.transferDueAt?.getTime() === Math.max(b.call.endsAt.getTime() + 2 * DAY, less.chargedAt!.getTime()));

    // The third comes under review, and nobody decides.
    await db.update(schema.payments).set({ needsReview: true, reviewReason: "check" }).where(eq(schema.payments.id, (await pay(c.call)).id));
    await settle(c.call);
    check("under review, the money stays set aside", (await pay(c.call)).status === "held");
    await settleFinishedCalls(new Date(c.call.endsAt.getTime() + 3 * DAY + MIN));
    check("not decided within 3 days of the call: all of it comes back, to the card", (await pay(c.call)).status === "closed_uncharged" && (await places(m.monthId)) === "0/0/1600/1500/2900/0", await places(m.monthId));
    await helper(new Date(end.getTime() + 5 * DAY));
    const done = await M(m.monthId);
    check("the pay-backs go through and the month is finished", done.status === "finished" && placesOf(done).join("/") === "0/0/1600/1500/0/2900", `${done.status} ${placesOf(done).join("/")}`);
    // The host has not collected yet, and gives $4.00 of the first call back after the month is finished.
    const lateGift = await giveTimeBack({ paymentId: (await pay(a.call)).id, amountCents: 400, decidedBy: host.id, decidedAs: "host", reason: null, requestId: randomUUID(), now: new Date(end.getTime() + 6 * DAY) });
    const reopened = await M(m.monthId);
    check("time given back after the month was finished is owed to the card, and the month is open for that again", lateGift === "card" && reopened.status === "closed" && placesOf(reopened).join("/") === "0/0/1200/1500/400/2900", `${lateGift} ${reopened.status} ${placesOf(reopened).join("/")}`);
    await helper(new Date(end.getTime() + 6 * DAY + HOUR));
    const again = await M(m.monthId);
    check("that pay-back is sent too, and the month is finished again", again.status === "finished" && placesOf(again).join("/") === "0/0/1200/1500/0/3300", `${again.status} ${placesOf(again).join("/")}`);
    await audit("after the month's end", m);
  });

  // ========================================================================
  journey("Refund requests on a member's call, and giving time back", async () => {
    const host = await newHost();
    const m = await member(host);
    const a = await booked(m, { nth: 0 });
    const b = await booked(m, { nth: 1 });
    const c = await booked(m, { nth: 2 });
    const d = await booked(m, { nth: 3 });
    for (const { call } of [a, b, c, d]) await bothThere(m, call);
    const ask = (call: Call) => askForRefund({ callId: call.id, customerId: m.member.id, reason: "other", note: "Please look at this.", seen: null, now: new Date(call.endsAt.getTime() + HOUR) });
    const answer = async (call: Call, choice: string, refundCents?: number) => answerRequest({ callId: call.id, by: host.id, as: "host", answers: [{ paymentId: (await pay(call)).id, choice, refundCents }], message: null, now: new Date(call.endsAt.getTime() + 2 * HOUR) });

    await ask(a.call);
    await answer(a.call, "full");
    check("answered \"in full\" before the money is used: all of it is used at once", (await pay(a.call)).chargedCents === 1500 && (await pay(a.call)).loweredBy === null);
    await ask(b.call);
    const tooLittle = await refused(answer(b.call, "less", 1460));
    check("a partial refund that would leave under 50 cents to use is refused, with the most it can be", tooLittle === 'A partial refund can be $14.50 at most. For more, choose "Full refund".', tooLittle);
    await answer(b.call, "nothing");
    check("answered \"nothing\": nothing is used and all of it is free again, because of the host", (await pay(b.call)).status === "closed_uncharged" && (await pay(b.call)).loweredBy === "host" && (await M(m.monthId)).freeCents === 1500 && (await M(m.monthId)).hostCausedCents === 1500, await places(m.monthId));
    await ask(c.call);
    await settle(c.call);
    check("not answered: nothing is used at the usual moment", (await pay(c.call)).status === "held");
    await settleFinishedCalls(new Date(c.call.endsAt.getTime() + HOUR + DAY + 4 * MIN));
    check("when the host's 24 hours are over, it is used in full", (await pay(c.call)).chargedCents === 1500);

    // The form after the money was used, while the month runs: time back.
    await settle(d.call);
    const dPay = await pay(d.call);
    check("(the fourth call was used with nobody asking)", dPay.chargedCents === 1500);
    const formId = randomUUID();
    const give = (amountCents: number, requestId: string, now = new Date(d.call.startsAt.getTime() + DAY + HOUR)) => giveTimeBack({ paymentId: dPay.id, amountCents, decidedBy: host.id, decidedAs: "host", reason: "Sorry about the sound.", requestId, now });
    const before = await M(m.monthId);
    const to = await give(500, formId);
    const afterGive = await pay(d.call);
    check("the host gives $5.00 back while the month runs: it is time in the membership again", to === "free" && (await M(m.monthId)).freeCents === before.freeCents + 500 && (await M(m.monthId)).usedCents === before.usedCents - 500 && afterGive.refundedCents === 500, `${to} ${await places(m.monthId)}`);
    check("the member's email says time, not money to the card", /back in your membership/.test(await emailText(m.member.email, "membership time is back")));
    await give(500, formId);
    check("the same press twice gives back once", (await pay(d.call)).refundedCents === 500 && (await M(m.monthId)).freeCents === before.freeCents + 500);
    await give(300, randomUUID());
    check("a second, different amount is a second giving back", (await pay(d.call)).refundedCents === 800);
    check("more than is left is refused", /more than what is left/.test((await refused(give(800, randomUUID()))) ?? ""));
    const [line] = await db.select().from(schema.refunds).where(eq(schema.refunds.id, formId));
    const givenLines = await db.select().from(schema.refunds).where(eq(schema.refunds.paymentId, dPay.id));
    check("each of the two is a line among the refunds that is done at once, with no Stripe refund", Boolean(line) && givenLines.length === 2 && givenLines.every((row) => row.status === "done" && row.stripeRefundId === null && row.decidedAs === "host" && Boolean(row.finishedAt)) && sum(givenLines.map((row) => row.amountCents)) === 800, givenLines.length);

    // An open request answered by time given back.
    const e = await booked(m, { nth: 0 });
    await bothThere(m, e.call);
    // Its money is used by the founder's decision a few minutes after the call, so the member can still ask afterwards.
    await db.update(schema.payments).set({ needsReview: true, reviewReason: "check" }).where(eq(schema.payments.id, (await pay(e.call)).id));
    await decideMemberReview({ paymentId: (await pay(e.call)).id, amountCents: 1500, frozen: null, now: new Date(e.call.endsAt.getTime() + 10 * MIN) });
    await ask(e.call);
    const openRequest = await requestViewOf(e.call);
    check("(the member asked after the money was used: the request is open, with nothing left that an answer could lower)", openRequest?.answered === false && openRequest.open.length === 0, openRequest?.answered);
    await giveTimeBack({ paymentId: (await pay(e.call)).id, amountCents: 200, decidedBy: host.id, decidedAs: "host", reason: null, requestId: randomUUID(), now: new Date(e.call.endsAt.getTime() + 2 * HOUR) });
    check("an open request counts as answered once time was given back", (await requestViewOf(e.call))?.answered === true);

    // While the share is written down for collecting, and once it is sent: refused.
    const cPay = await pay(c.call);
    const [operation] = await db.insert(schema.moneyOperations).values({ paymentId: cPay.id, kind: "transfer", label: `check:${randomUUID()}`, params: "{}", status: "started" }).returning();
    const whileSending = await refused(giveTimeBack({ paymentId: cPay.id, amountCents: 100, decidedBy: host.id, decidedAs: "host", reason: null, requestId: randomUUID() }));
    check("while the share is written down for collecting, nothing can be given back", /being sent right now/.test(whileSending ?? ""), whileSending);
    await db.delete(schema.moneyOperations).where(eq(schema.moneyOperations.id, operation.id));
    await db.update(schema.payments).set({ transferStatus: "sent" }).where(eq(schema.payments.id, cPay.id));
    const afterSent = await refused(giveTimeBack({ paymentId: cPay.id, amountCents: 100, decidedBy: host.id, decidedAs: "host", reason: null, requestId: randomUUID() }));
    check("and not once the host has collected it", /already been paid/.test(afterSent ?? ""), afterSent);
    await db.update(schema.payments).set({ transferStatus: "not_due" }).where(eq(schema.payments.id, cPay.id));

    // After the month's end the same form pays back to the card. The first amount of the month carried the fixed fee.
    await db.update(schema.memberships).set({ memberStoppedAt: new Date() }).where(eq(schema.memberships.id, m.membershipId));
    for (const row of await db.select().from(schema.bookings).where(and(eq(schema.bookings.customerId, m.member.id), eq(schema.bookings.stage, "accepted"), eq(schema.bookings.source, "member")))) {
      const call = await callOf(row);
      if ((await pay(call)).status === "held") await cancelCall({ call, payment: await pay(call), by: "customer", now: new Date() }).catch(() => undefined);
    }
    const end = (await M(m.monthId)).endsAt!;
    await closeMonth(m.monthId, end);
    const first = await pay(a.call);
    check("(the first amount of the month carried the 30 cents: fee $1.04)", first.originalFeeCents === 104 && first.feeFixedCents === 30);
    const toCard = await giveTimeBack({ paymentId: first.id, amountCents: 1500, decidedBy: host.id, decidedAs: "admin", reason: null, requestId: randomUUID(), now: new Date(end.getTime() + HOUR) });
    const given = await pay(a.call);
    check("after the month's end the time given back is owed to the card, and the whole fee goes back with it", toCard === "card" && given.refundedCents === 1500 && given.transferStatus === "not_owed" && (await ledger({ paymentId: given.id }, "platform_fee")).total === 0 && (await ledger({ paymentId: given.id }, "host_share")).total === 0, `${toCard} ${given.transferStatus}`);
    check("the member's email says money to the card", /paid back to your card/.test(await emailText(m.member.email, "will be paid back to your card")));
    await helper(new Date(end.getTime() + 2 * HOUR));
    check("the pay-back goes through at Stripe", (await M(m.monthId)).toPayBackCents === 0 && (await M(m.monthId)).paidBackCents >= 1500, await places(m.monthId));
    await audit("after refund requests and giving back", m);
  });

  // ========================================================================
  journey('"End call now" on a member\'s call', async () => {
    // plans/51-end-call-now.md, decision 10: the member ends the call, and his whole booked time is used from his
    // month; the host ends it, and only her minutes are used and the rest comes back. Nobody decides anything.
    const host = await newHost();
    const m = await member(host);
    const a = await booked(m, { nth: 0 });
    const b = await booked(m, { nth: 1 });
    const c = await booked(m, { nth: 2 });
    const start = await places(m.monthId);
    const end = async (call: Call, by: string) => {
      await cameEarly(call);
      await endCallNow({ call, by, now: new Date(call.startsAt.getTime() + 10 * MIN) }).catch((error: unknown) => console.log(`   (the room could not be closed from a script: ${error instanceof Error ? error.message.split("\n")[0] : error})`));
      const ended = (await db.select().from(schema.calls).where(eq(schema.calls.id, call.id)))[0];
      await attend(ended, [[host.id, 0, 600], [m.member.id, 0, 600]]);
      return ended;
    };
    // The member ends the first call 10 minutes into its 30.
    const byMember = await end(a.call, m.member.id);
    check("the press puts nothing under review", byMember.endedNowBy === "customer" && !(await pay(a.call)).needsReview && (await pay(a.call)).status === "held" && (await places(m.monthId)) === start);
    await settle(byMember);
    const used = await pay(a.call);
    check("the member ended it: his whole booked time is used from his month, $15.00, and nothing comes back", used.status === "charged" && used.chargedCents === 1500 && used.chargeReason === "customer_ended" && !used.needsReview && (await places(m.monthId)) === "1500/3000/1500/0/0/0", `${used.status} ${used.chargedCents} ${used.chargeReason} ${await places(m.monthId)}`);
    // The host ends the second call 10 minutes into its 30.
    const byHost = await end(b.call, host.id);
    await settle(byHost);
    const partly = await pay(b.call);
    check("the host ended it: only her 10 minutes are used, $5.00, and $10.00 comes back to his month because of the host", partly.status === "charged" && partly.chargedCents === 500 && partly.chargeReason === "attendance" && (await places(m.monthId)) === "2500/1500/2000/0/0/0" && (await M(m.monthId)).hostCausedCents === 1000, `${partly.chargedCents} ${await places(m.monthId)} ${(await M(m.monthId)).hostCausedCents}`);
    // The member ends another before its start, while cancelling is still free: nothing is used, and the time
    // comes back as it was booked (like a cancellation in time), not as time returned because of the host.
    const d = await booked(m, { nth: 3 });
    const soon = await moveCall(d.call, new Date(Date.now() + 3 * MIN));
    const beforeEarly = await M(m.monthId);
    await cameEarly(soon);
    await endCallNow({ call: soon, by: m.member.id, now: new Date() }).catch((error: unknown) => console.log(`   (the room could not be closed from a script: ${error instanceof Error ? error.message.split("\n")[0] : error})`));
    await db.update(schema.calls).set({ closedAt: new Date() }).where(eq(schema.calls.id, soon.id));
    await settleFinishedCalls(new Date(soon.endsAt.getTime() + 10 * MIN));
    const afterEarly = await M(m.monthId);
    check("the member ended it before its start, while cancelling was free: nothing is used, and the time comes back as it was booked", (await pay(soon)).status === "closed_uncharged" && afterEarly.freeCents === beforeEarly.freeCents + 1500 && afterEarly.hostCausedCents === beforeEarly.hostCausedCents, `${(await pay(soon)).status} ${afterEarly.freeCents - beforeEarly.freeCents} ${afterEarly.hostCausedCents - beforeEarly.hostCausedCents}`);
    // Last, because a report blocks, and a block ends the membership: the member ends the third and then reports the
    // host. A report is about safety, not about money (plans/57-a-report-is-not-about-money.md): his whole booked
    // time is used, as without a report. (Until 28 November 2026 such a report lowered it to the 10 minutes.)
    const reportedCall = await end(c.call, m.member.id);
    const { createReport } = await import("../src/lib/safety/reports");
    await createReport({ reporterId: m.member.id, context: "call", contextId: c.call.id, reason: "other", text: "Check.", now: new Date() });
    await settle(reportedCall);
    const afterReport = await pay(c.call);
    const markOnCall = (await db.select().from(schema.calls).where(eq(schema.calls.id, c.call.id)))[0].endReportEffect;
    check("the member ended it and reported the host: his whole booked time is still used, $15.00, and nothing about money is written on the call", markOnCall === null && afterReport.status === "charged" && afterReport.chargedCents === 1500 && afterReport.chargeReason === "customer_ended" && !afterReport.needsReview, `${markOnCall} ${afterReport.chargedCents} ${afterReport.chargeReason}`);
    // (The report blocked the host, and a block ends the membership: what was free is on its way back to the card.)
    await audit("after End call now", m, { owed: true });
  });

  // ========================================================================
  journey("The founder's review of a member's call", async () => {
    const host = await newHost();
    const m = await member(host);
    const a = await booked(m, { nth: 0 });
    const b = await booked(m, { nth: 1 });
    const c = await booked(m, { nth: 2 });
    // A call ended with the earlier button, "End call and report", 10 minutes in: the mark without `endedNowBy`, and
    // its payment under the founder's review (plans/51-end-call-now.md, decision 21). The button of today, "End call
    // now", writes no such call: it has its own journey below.
    const during = new Date(a.call.startsAt.getTime() + 10 * MIN);
    await db.update(schema.calls).set({ safetyEndedAt: during, safetyEndedBy: m.member.id }).where(eq(schema.calls.id, a.call.id));
    await db.update(schema.payments).set({ needsReview: true, reviewReason: 'The call was ended with "End call and report". Decide the amount after reading the report.' }).where(eq(schema.payments.id, (await pay(a.call)).id));
    const stopped = (await db.select().from(schema.calls).where(eq(schema.calls.id, a.call.id)))[0];
    const aPay = await pay(a.call);
    check("a call ended with the earlier \"End call and report\" has the member's payment under the founder's review", Boolean(stopped.safetyEndedAt) && stopped.endedNowBy === null && aPay.needsReview && aPay.status === "held");
    await attend(stopped, [[host.id, 0, 600], [m.member.id, 0, 600]]);
    await settle(stopped);
    check("it is not used by itself", (await pay(a.call)).status === "held");
    const decide = (paymentId: string, amountCents: number | null, call: Call, maxCents?: number) => decideMemberReview({ paymentId, amountCents, maxCents, frozen: null, now: new Date(call.endsAt.getTime() + DAY) });
    // 10 of 30 minutes at $7.50 per 15: at most $5.00.
    check("more than the time before the stop allows is refused", /before the call was stopped/.test((await refused(decide(aPay.id, 600, a.call, 500))) ?? ""));
    check("more than was set aside is refused", /more than was set aside/.test((await refused(decide(aPay.id, 1600, a.call))) ?? ""));
    check("under 50 cents is refused", Boolean(await refused(decide(aPay.id, 40, a.call, 500))));
    await decide(aPay.id, 500, a.call, 500);
    const decided = await pay(a.call);
    check("within the ceilings: $5.00 is used as the founder's decision, and $10.00 comes back because of the host", decided.status === "charged" && decided.chargedCents === 500 && decided.chargeReason === "admin" && !decided.needsReview && (await places(m.monthId)) === "2500/3000/500/0/0/0" && (await M(m.monthId)).hostCausedCents === 1000, `${decided.status} ${await places(m.monthId)}`);
    check("a second decision is refused", Boolean(await refused(decide(aPay.id, 500, a.call, 500))));

    // A record that does not add up: the helper sends it to review; the founder releases it.
    await attend(b.call, [[host.id, 0, 1800]]);
    await db.insert(schema.attendanceEvents).values({ provider: "livekit", providerEventId: `EV_${randomUUID()}`, callId: b.call.id, type: "participant_left", roomSessionId: "RM_odd", participantIdentity: m.member.id, participantSessionId: "PA_never_joined", providerTime: new Date(b.call.startsAt.getTime() + 60_000), payload: "{}" });
    await settle(b.call);
    const bPay = await pay(b.call);
    check("a record that does not add up goes to the founder's review, not to a guess", bPay.needsReview && bPay.status === "held", `${bPay.status} ${bPay.needsReview}`);
    const beforeRelease = await M(m.monthId);
    const released = await refused(decide(bPay.id, null, b.call));
    check("the founder releases it: nothing is used, all of it comes back, because of the host", released === null && (await pay(b.call)).status === "closed_uncharged" && (await M(m.monthId)).freeCents === beforeRelease.freeCents + 1500 && (await M(m.monthId)).hostCausedCents === beforeRelease.hostCausedCents + 1500, released);

    // An answer accepted before the review stays the most the member pays.
    await bothThere(m, c.call);
    await askForRefund({ callId: c.call.id, customerId: m.member.id, reason: "other", note: "Too short.", seen: null, now: new Date(c.call.endsAt.getTime() + HOUR) });
    const cPay = await pay(c.call);
    await db.transaction(async (tx) => {
      const [request] = await tx.select().from(schema.refundRequests).where(eq(schema.refundRequests.callId, c.call.id));
      await tx.insert(schema.refundRequestAnswers).values({ requestId: request.id, paymentId: cPay.id, choice: "less", maxCents: 700 });
      await tx.update(schema.refundRequests).set({ status: "answered", decidedBy: host.id, decidedAs: "host", decidedAt: new Date() }).where(eq(schema.refundRequests.id, request.id));
      await tx.update(schema.payments).set({ needsReview: true, reviewReason: "check" }).where(eq(schema.payments.id, cPay.id));
    });
    check("an answer accepted before the review is the ceiling for the founder", /no more than \$7\.00/.test((await refused(decide(cPay.id, 800, c.call))) ?? ""));
    check("past 3 days after the call the founder can no longer decide", /deadline/.test((await refused(decideMemberReview({ paymentId: cPay.id, amountCents: 700, frozen: null, now: new Date(c.call.endsAt.getTime() + 3 * DAY + MIN) }))) ?? ""));
    await decide(cPay.id, 700, c.call);
    check("at the ceiling it is used", (await pay(c.call)).chargedCents === 700);
    // "End call now" by the host in the 5 minutes before the start, and then a cancellation from a page that was still open.
    const d = await booked(m, { nth: 3 });
    const soon = await moveCall(d.call, new Date(Date.now() + 3 * MIN));
    await cameEarly(soon);
    await endCallNow({ call: soon, by: host.id, now: new Date() }).catch((error: unknown) => console.log(`   (the room could not be closed from a script: ${error instanceof Error ? error.message.split("\n")[0] : error})`));
    const beforeCancel = await places(m.monthId);
    check("(the call was ended before its start; its money is not under review)", !(await pay(soon)).needsReview && (await db.select().from(schema.calls).where(eq(schema.calls.id, soon.id)))[0].endedNowBy === "host");
    const sneaky = await refused(cancelCall({ call: soon, payment: await pay(soon), by: "customer", now: new Date() }));
    const still = await pay(soon);
    check("a call that was ended with \"End call now\" cannot be cancelled: its money follows that button's rule", /no longer be cancelled/.test(sneaky ?? "") && still.status === "held" && !still.needsReview && (await places(m.monthId)) === beforeCancel && !(await db.select().from(schema.calls).where(eq(schema.calls.id, soon.id)))[0].cancelledAt);
    // The host ended it before it began: nothing is used, and all of it comes back.
    await db.update(schema.calls).set({ closedAt: new Date() }).where(eq(schema.calls.id, soon.id));
    await settleFinishedCalls(new Date(soon.endsAt.getTime() + 10 * MIN));
    check("ended by the host before its start: nothing is used, and the time set aside comes back", (await pay(soon)).status === "closed_uncharged" && (await places(m.monthId)) !== beforeCancel, await places(m.monthId));
    await audit("after the reviews", m);
  });

  // ========================================================================
  journey("A frozen month: nothing of it moves while the bank's dispute is open", async () => {
    const host = await newHost();
    const m = await member(host);
    const first = await booked(m, { nth: 0 });
    const b = await booked(m, { nth: 1 });
    // The first call took place two hours ago and is not settled yet; the second is still to come.
    const a = { booking: first.booking, call: await moveCall(first.call, new Date(Date.now() - 2 * HOUR)) };
    await bothThere(m, a.call);
    await E.recordMonthDispute(m.monthId, "open", new Date());
    await helper(new Date());
    const membership = await MS(m.membershipId);
    check("a dispute ends the membership and cancels the upcoming member call", membership.status === "ended" && Boolean((await callOf(b.booking)).cancelledAt));
    check("the cancelled call's money stays set aside: only the disputed month is frozen, and all of it", (await pay(b.call)).status === "held" && (await places(m.monthId)) === "3000/3000/0/0/0/0", await places(m.monthId));
    check("the member's email says the time stays where it is while the month is frozen", /stays where it is while that lasts/.test(await emailText(m.member.email, "Your call was cancelled")));
    await settle(a.call);
    await settleCancelledCalls(new Date());
    check("the call that took place is not settled either", (await pay(a.call)).status === "held" && (await places(m.monthId)) === "3000/3000/0/0/0/0");
    const finished = (await db.select().from(schema.calls).where(eq(schema.calls.id, a.call.id)))[0];
    check("and nothing of it counts as late for the health check", (await callOverdue(finished, new Date(callsMoment(a.call).getTime() + HOUR))) === false);
    check("a frozen month gives the member no view to book from", (await B.memberBookingView(m.member.id, host.id, new Date())) === null);
    await db.update(schema.payments).set({ needsReview: true, reviewReason: "check" }).where(eq(schema.payments.id, (await pay(a.call)).id));
    check("the founder cannot decide a payment of it", /disputed/.test((await refused(decideMemberReview({ paymentId: (await pay(a.call)).id, amountCents: 1500, frozen: null, now: new Date() }))) ?? "") && (await pay(a.call)).status === "held");
    await db.update(schema.payments).set({ needsReview: false, reviewReason: null }).where(eq(schema.payments.id, (await pay(a.call)).id));

    await E.recordMonthDispute(m.monthId, "lost", new Date());
    await settle(a.call);
    await settleCancelledCalls(new Date());
    check("lost: still nothing moves", (await places(m.monthId)) === "3000/3000/0/0/0/0");

    // A second member whose dispute is won.
    const n = await member(host);
    const third = await booked(n, { nth: 2 });
    const d = await booked(n, { nth: 3 });
    const c = { booking: third.booking, call: await moveCall(third.call, new Date(Date.now() - 2 * HOUR)) };
    await bothThere(n, c.call);
    await E.recordMonthDispute(n.monthId, "open", new Date());
    await helper(new Date());
    await E.recordMonthDispute(n.monthId, "won", new Date());
    await settleCancelledCalls(new Date());
    await settle(c.call);
    const won = await M(n.monthId);
    // $30.00 was free: paid back because the membership ended. $15.00 of the cancelled call: to the card. $15.00 used.
    check("won: the month goes on from where it stood: the call is used, the cancelled call's money and the free money go to the card", (await pay(c.call)).chargedCents === 1500 && (await pay(d.call)).status === "closed_uncharged" && won.usedCents === 1500 && won.toPayBackCents + won.paidBackCents === 4500 && won.setAsideCents === 0 && won.freeCents === 0, placesOf(won).join("/"));
    await audit("the frozen month", m, { frozen: true });
  });

  // ========================================================================
  journey("Endings: the host ends the membership, a block, a closed account", async () => {
    const host = await newHost();
    const m = await member(host);
    const upcoming = await booked(m, { nth: 0 });
    const underWay = await booked(m, { nth: 1 });
    // The second call is under way when the membership ends.
    const live = await moveCall(underWay.call, new Date(Date.now() - 10 * MIN));
    await E.endByHost({ membershipId: m.membershipId, hostId: host.id, now: new Date() });
    await helper(new Date());
    check("the host ends the membership: the upcoming call is cancelled and its money goes to the card", Boolean((await callOf(upcoming.booking)).cancelledAt) && (await pay(upcoming.call)).status === "closed_uncharged" && /paid back to your card/.test(await emailText(m.member.email, "Your call was cancelled")));
    check("the call under way is left alone, with its money still set aside", !(await callOf(underWay.booking)).cancelledAt && (await pay(live)).status === "held" && (await M(m.monthId)).setAsideCents === 1500, await places(m.monthId));
    // Cancelled by Creator Blvd: both get an email anyway, and each carries the cancellation of the receiver's own entry (plans/145, part 1).
    const ofUpcoming = await entriesOf(m, upcoming);
    check("both people's \"Your call was cancelled\" emails take the call out of their own calendar, and nobody gets a short email besides", isOwnFile(await fileOf(`cancelled_by_connect:${upcoming.booking.id}:customer`), { ...ofUpcoming.his, kind: "cancellation", count: 1 }) && isOwnFile(await fileOf(`cancelled_by_connect:${upcoming.booking.id}:host`), { ...ofUpcoming.hers, kind: "cancellation", count: 1 }) && (await db.select().from(schema.emailOutbox).where(like(schema.emailOutbox.dedupeKey, `cancelled_%:${upcoming.booking.id}:%`))).length === 2);
    check("the call under way keeps its entry: nothing was written about it", (await db.select().from(schema.emailOutbox).where(like(schema.emailOutbox.dedupeKey, `cancelled_%:${underWay.booking.id}:%`))).length === 0);
    check("the clean-up is done, and the free money is owed back", Boolean((await MS(m.membershipId)).cleanupDoneAt) && (await M(m.monthId)).freeCents === 0);
    await attend(live, [[host.id, 0, 900], [m.member.id, 0, 1800]]);
    await settleFinishedCalls(new Date(live.startsAt.getTime() + DAY + 4 * MIN));
    await helper(new Date(live.startsAt.getTime() + DAY + HOUR));
    const after = await M(m.monthId);
    // 15 of 30 minutes: $7.50 used, $7.50 to the card; with $30.00 free and $15.00 cancelled: $52.50 paid back.
    check("when it is settled, what it used goes to the host and the rest to the card", after.usedCents === 750 && after.paidBackCents === 5250 && after.setAsideCents === 0, placesOf(after).join("/"));
    await audit("after the host's ending", m);

    const n = await member(host);
    const blockedCall = await booked(n, { nth: 2 });
    await block({ blockerId: host.id, blockedId: n.member.id, now: new Date() });
    await helper(new Date());
    check("a block ends the membership and cancels the member's call, with the money to the card", (await MS(n.membershipId)).status === "ended" && Boolean((await callOf(blockedCall.booking)).cancelledAt) && (await M(n.monthId)).paidBackCents === 6000, await places(n.monthId));
    check("after the block the member has no view to book from", (await B.memberBookingView(n.member.id, host.id, new Date())) === null);
    await audit("after the block", n);

    // The member blocks the host himself (plans/143-a-block-follows-the-cancelling-rule.md): his calls are his own
    // cancellations. The one inside the host's last free hour uses all the time booked for it; the one in time comes
    // back and, the membership having ended, goes to the card with the rest.
    // (A host of her own, whose rule is "free until 1 hour before".)
    const strict = await newHost({ freeCancelMinutes: 60 });
    const q = await member(strict);
    const lateForBlock = await booked(q, { nth: 0 });
    const inTimeForBlock = await booked(q, { nth: 3 });
    const blockedAt = new Date(lateForBlock.call.startsAt.getTime() - 30 * MIN);
    const didBlock = await block({ blockerId: q.member.id, blockedId: strict.id, now: blockedAt });
    await helper(blockedAt);
    const [lateRow, inTimeRow] = [await callOf(lateForBlock.booking), await callOf(inTimeForBlock.booking)];
    check(
      "a member who blocks the host: the call past its free time uses its $15.00, the call in time and the unused time go to the card",
      didBlock.callsChargedLate === 1 && didBlock.callsNotCancelled === 0 && (await MS(q.membershipId)).status === "ended" && lateRow.cancelledBy === "customer" && lateRow.cancelledLate === true && inTimeRow.cancelledBy === "customer" && inTimeRow.cancelledLate === false && (await places(q.monthId)) === "0/0/1500/0/0/4500",
      `${JSON.stringify(didBlock)} ${lateRow.cancelledBy}/${lateRow.cancelledLate} ${inTimeRow.cancelledBy}/${inTimeRow.cancelledLate} ${await places(q.monthId)}`,
    );
    // His block is his own cancellation, so his calendar is put right like after any cancellation of his own (plans/145, part 1).
    const ofLate = await entriesOf(q, lateForBlock);
    const ofInTime = await entriesOf(q, inTimeForBlock);
    check("each call he blocked his way out of goes out of his calendar by the one short email, and out of the host's by the email she gets anyway", isOwnFile(await fileOf(`cancelled_by_customer:${lateForBlock.booking.id}:customer`), { ...ofLate.his, kind: "cancellation", count: 1 }) && isOwnFile(await fileOf(`cancelled_by_customer:${inTimeForBlock.booking.id}:customer`), { ...ofInTime.his, kind: "cancellation", count: 1 }) && isOwnFile(await fileOf(`cancelled_by_customer:${lateForBlock.booking.id}:host`), { ...ofLate.hers, kind: "cancellation", count: 1 }) && isOwnFile(await fileOf(`cancelled_by_customer:${inTimeForBlock.booking.id}:host`), { ...ofInTime.hers, kind: "cancellation", count: 1 }));
    await audit("after the member's own block", q);

    // The same when the clean-up of the ended membership gets to the call before the block's own step does (the
    // helper can run in between): it asks the same rule, so the late call is still the member's own cancellation.
    const r = await member(strict);
    const raced = await booked(r, { nth: 0 });
    const racedAt = new Date(raced.call.startsAt.getTime() - 30 * MIN);
    await db.insert(schema.blocks).values({ blockerId: r.member.id, blockedId: strict.id });
    await E.cancelUpcomingMemberCalls(r.membershipId, racedAt);
    const racedRow = await callOf(raced.booking);
    check("the membership's clean-up, getting to that call first, cancels it by the same rule: late, and its $15.00 used", racedRow.cancelledBy === "customer" && racedRow.cancelledLate === true && (await pay(raced.call)).chargedCents === 1500, `${racedRow.cancelledBy}/${racedRow.cancelledLate} ${(await pay(raced.call)).chargedCents}`);
    await block({ blockerId: r.member.id, blockedId: strict.id, now: racedAt });
    await helper(racedAt);
    await audit("after the clean-up came first", r);

    const o = await member(host);
    const closing = await booked(o, { nth: 3 });
    await closeAccount({ userId: o.member.id, by: o.member.id });
    await helper(new Date());
    const [closedUser] = await db.select({ closedAt: schema.user.closedAt }).from(schema.user).where(eq(schema.user.id, o.member.id));
    check("a closed account: the account is closed, the membership has ended, the call is cancelled and everything goes back to the card", Boolean(closedUser.closedAt) && (await MS(o.membershipId)).status === "ended" && Boolean((await callOf(closing.booking)).cancelledAt) && (await M(o.monthId)).paidBackCents === 6000, `${closedUser.closedAt} ${(await MS(o.membershipId)).status} ${await places(o.monthId)}`);
    await audit("after the closed account", o);
  });

  // ========================================================================
  journey("A new membership cancelled within 14 days of joining: the member's own button, and the founder's (plans/46, part 3c)", async () => {
    const F = await import("../src/lib/membership/fourteen-days");
    const W = await import("../src/lib/membership/wording");
    const [founder] = await db.select().from(schema.user).where(eq(schema.user.email, "admin@test.local"));
    if (!founder) throw new Error("This journey needs the test admin (admin@test.local).");
    const today = () => F.dayOf(new Date());
    const byFounder: string[] = [];
    /** The member presses their own button. Gives back the refusal in words, or null when the membership was cancelled. */
    const own = (m: { membershipId: string; member: Person }, opts: { now?: Date; as?: Person; shown?: string } = {}) => refused(F.cancelWithin14Days({ membershipId: m.membershipId, by: { as: "member", memberId: (opts.as ?? m.member).id }, shownMonthId: opts.shown, now: opts.now }));
    /** The founder presses, for a request that came in writing. */
    const press = (membershipId: string, opts: { day?: string; now?: Date; shown?: string } = {}) => {
      byFounder.push(membershipId);
      return refused(F.cancelWithin14Days({ membershipId, by: { as: "founder", adminId: founder.id, requestDay: opts.day ?? today() }, shownMonthId: opts.shown, now: opts.now }));
    };
    const intentOf = async (monthId: string) => stripe().paymentIntents.retrieve((await M(monthId)).stripePaymentIntentId!);
    const host = await newHost({ freeCancelMinutes: 60 });
    /**
     * Runs the work while the database refuses to cancel this one call ("refuse"), or takes two seconds over it
     * ("slow"): a trigger of this journey's own on the calls table, for this call alone, taken away again whatever
     * happens. "refuse" stands in for the database failing for one call in the middle of a cancellation; "slow"
     * holds one press between its two looks while another one starts.
     */
    const whileCallCannotBeCancelled = async <T>(callId: string, work: () => Promise<T>, how: "refuse" | "slow" = "refuse"): Promise<T> => {
      if (!/^[0-9a-f-]{36}$/i.test(callId)) throw new Error("not a call's id");
      const does = how === "refuse" ? `raise exception 'member-calls-check: this call cannot be cancelled just now'` : `perform pg_sleep(2); return new`;
      await db.execute(sql.raw(`create or replace function fourteen_check_refuse() returns trigger language plpgsql as $$ begin ${does}; end $$`));
      await db.execute(sql.raw(`create or replace trigger fourteen_check_refuse before update on calls for each row when (new.id = '${callId}' and new.cancelled_at is not null) execute function fourteen_check_refuse()`));
      try {
        return await work();
      } finally {
        await db.execute(sql.raw(`drop trigger if exists fourteen_check_refuse on calls`));
        await db.execute(sql.raw(`drop function if exists fourteen_check_refuse()`));
      }
    };
    /**
     * The helper's job for requests that are not finished, with the clock moved, and kept to these memberships of
     * this journey: in a database that other work shares, a moved clock must never finish anybody else's request.
     */
    const finishFor = (now: Date, ids: string[], batch?: number) => F.runFourteenDayRequests(now, { only: ids, batch });
    const endedEmails = async (to: string) => (await db.select({ id: schema.emailOutbox.id }).from(schema.emailOutbox).where(and(eq(schema.emailOutbox.to, to), like(schema.emailOutbox.subject, "%has ended%")))).length;
    const founderRecords = (membershipId: string) => db.select().from(schema.adminActions).where(and(eq(schema.adminActions.targetId, membershipId), eq(schema.adminActions.action, "membership cancelled within 14 days")));

    console.log("   …the sentence before joining");
    const sentences = W.agreementSentences({ hostName: "Host", monthlyCents: 6000, includedMinutes: 120 });
    check("the sentence people tick is the new one, for everyone, with a new version", sentences.some((line) => line.includes('You can cancel your first membership with Host within 14 days of joining: with "Cancel within 14 days" on your membership\'s page, or by writing to us') && line.includes("Time you used before it ends, and a call you cancelled late or missed if it was charged under your booking's terms, is paid for at the member price; the rest of what you paid is given back.") && line.includes("By joining you ask for your membership to start today.")) && WORDING === "2026-12-24" && !sentences.some((line) => line.includes("in the United Kingdom and Europe")));
    const reader = await person("member");
    await talked(host, reader);
    const shown = await J.invite({ hostId: host.id, customerId: reader.id, now: new Date() });
    const stale = await refused(J.join({ customerId: reader.id, inviteId: shown.inviteId, requestId: randomUUID(), agreed: true, wordingVersion: "2026-11-20", now: new Date() }));
    check("a page that still showed the old sentence cannot be agreed to", /wording of this page has changed/.test(stale ?? ""), stale);

    console.log("   …at the card step: not a member yet, nothing was paid, so there is nothing to cancel");
    const atCard = await J.join({ customerId: reader.id, inviteId: shown.inviteId, requestId: randomUUID(), agreed: true, wordingVersion: WORDING, now: new Date() });
    const toPay = await press(atCard.membershipId);
    const toPayOwn = await own({ membershipId: atCard.membershipId, member: reader });
    check("both buttons refuse, each with its own sentence, and nothing changes; the page offers no button", /Nobody has joined this membership yet/.test(toPay ?? "") && /has not started yet: nothing was held on your card or charged/.test(toPayOwn ?? "") && (await MS(atCard.membershipId)).status === "joining" && (await M(atCard.monthId)).status === "to_pay" && (await F.ownFourteenDays(await MS(atCard.membershipId), new Date())) === null, `${toPay} | ${toPayOwn}`);

    console.log("   …the member's own button: the money only held");
    const h = await member(host, { take: false });
    const stranger = await person("member");
    const notTheirs = await own(h, { as: stranger });
    check("somebody else's membership: not found, nothing changed", /Membership not found/.test(notTheirs ?? "") && (await MS(h.membershipId)).status === "active", notTheirs);
    check("the member's page offers the button, and says until which day", (await F.ownFourteenDays(await MS(h.membershipId), new Date()))?.lastDay === F.lastDayFor((await M(h.monthId)).authorisedAt!));
    const otherMonth = await own(h, { shown: randomUUID() });
    check("a form drawn for another month cancels nothing", /has moved on since this page was opened/.test(otherMonth ?? "") && (await MS(h.membershipId)).status === "active", otherMonth);
    const heldOnly = await own(h, { shown: h.monthId });
    await helper(new Date());
    const heldIntent = await intentOf(h.monthId);
    check("the hold is let go, nothing is charged, and the membership is ended (not paused), by the member", heldOnly === null && (await MS(h.membershipId)).status === "ended" && (await MS(h.membershipId)).endedBy === h.member.id && (await MS(h.membershipId)).endedReason === F.FOURTEEN_DAYS_REASON && (await M(h.monthId)).status === "given_up" && heldIntent.status === "canceled" && heldIntent.amount_received === 0, `${heldOnly} ${(await MS(h.membershipId)).status} ${(await M(h.monthId)).status} ${heldIntent.status}`);
    check("the member is told they cancelled within the 14 days and that nothing was charged; the host is told why it ended", /You cancelled your new membership within 14 days of joining\./.test(await emailText(h.member.email, "has ended")) && /Nothing was charged for it: the amount that was only held on your card is let go/.test(await emailText(h.member.email, "has ended")) && !/paid back to your card; you get an email/.test(await emailText(h.member.email, "has ended")) && /cancelled within 14 days of joining, as the member asked/.test(await emailText(host.email, `${h.member.name}'s membership has ended`)));
    check("after it has ended, the page offers the button no more", (await F.ownFourteenDays(await MS(h.membershipId), new Date())) === null);

    console.log("   …the member's own button: taken, nothing used");
    const n = await member(host);
    const nothingUsed = await own(n);
    await helper(new Date());
    check("the whole month goes back to the card, and nothing renews", nothingUsed === null && (await places(n.monthId)) === "0/0/0/0/0/6000" && (await MS(n.membershipId)).status === "ended" && (await MS(n.membershipId)).currentMonthId === null, `${nothingUsed} ${await places(n.monthId)}`);
    check("the email says the month is given back, with no list", /What you paid for this month is given back to your card\. Each amount/.test(await emailText(n.member.email, "has ended")) && !/listed below/.test(await emailText(n.member.email, "has ended")));
    await audit("after a 14-day cancellation with nothing used", n);

    console.log("   …the member's own button: one call used, one cancelled late, one still to come");
    const m = await member(host);
    const usedCall = await booked(m, { nth: 0 });
    const lateCall = await booked(m, { nth: 1 });
    const coming = await booked(m, { nth: 2 });
    // The first call took place: both were there for all 30 minutes, and it is worked out.
    const took = await moveCall(usedCall.call, new Date(Date.now() - 40 * MIN));
    await bothThere(m, took);
    await settle(took);
    // The second was cancelled by the member inside the host's last free hour: charged under the booking's terms.
    await cancelCall({ call: lateCall.call, payment: await pay(lateCall.call), by: "customer", now: new Date(lateCall.call.startsAt.getTime() - 30 * MIN) });
    const before = { used: await pay(took), late: await pay(lateCall.call) };
    check("(before the button: $15.00 used, $15.00 charged for the late cancellation, $15.00 set aside, $15.00 free)", (await places(m.monthId)) === "1500/1500/3000/0/0/0" && before.used.status === "charged" && before.late.chargeReason === "late_cancel", await places(m.monthId));
    const pressed = await own(m);
    await helper(new Date());
    const after = { used: await pay(took), late: await pay(lateCall.call), coming: await pay(coming.call) };
    check("the call that took place stays paid at the member price, and the host's share of it is untouched", pressed === null && after.used.status === "charged" && after.used.chargedCents === 1500 && after.used.originalHostShareCents === before.used.originalHostShareCents && after.used.refundedCents === 0 && after.used.transferStatus === before.used.transferStatus, `${pressed} ${after.used.status} ${after.used.chargedCents}`);
    check("the late cancellation that was charged stays charged", after.late.status === "charged" && after.late.chargedCents === 1500 && after.late.refundedCents === 0);
    // The coming call is cancelled BEFORE the membership ends. The proof is where its money went: back into the month
    // first (a call cancelled after the ending would go straight to the card, in a line of its own), and from there to
    // the card in the one line of the month's free money.
    const backLines = await refundsOf(m.monthId);
    check("the call still to come is cancelled before the membership ends, and its money goes back once, with the rest of the month's free money", Boolean((await callOf(coming.booking)).cancelledAt) && after.coming.status === "closed_uncharged" && backLines.length === 1 && backLines[0].sourceKey === `ending:${m.monthId}` && backLines[0].amountCents === 3000, JSON.stringify(backLines.map((line) => [line.sourceKey, line.amountCents])));
    check("the rest goes back to the card: $30.00 used stays, $30.00 is paid back, nothing expires to the host", (await places(m.monthId)) === "0/0/3000/0/0/3000", await places(m.monthId));
    const told = await emailText(m.member.email, "has ended");
    check("the email that confirms it names the calls that stayed paid for", /These stay paid for, at the member price, under your booking's terms:/.test(told) && /\$15\.00 \(charged for the call\)/.test(told) && /\$15\.00 \(charged because it was cancelled late\)/.test(told) && /What you paid for this month is given back to your card, except for what is listed below/.test(told), told);
    const linesBefore = (await refundsOf(m.monthId)).length;
    const again = await own(m);
    const againByFounder = await press(m.membershipId);
    await helper(new Date());
    check("pressed again, by the member and by the founder: refused, and nothing is paid back twice", /already ended/.test(again ?? "") && /already ended/.test(againByFounder ?? "") && (await refundsOf(m.monthId)).length === linesBefore && (await places(m.monthId)) === "0/0/3000/0/0/3000", `${again} | ${againByFounder}`);
    await audit("after a 14-day cancellation with time used", m);

    console.log("   …a call that starts in five minutes, and one that is under way");
    const near = await member(host);
    const nearly = await booked(near, { nth: 0 });
    const underWay = await booked(near, { nth: 1 });
    await moveCall(nearly.call, new Date(Date.now() + 5 * MIN));
    const live = await moveCall(underWay.call, new Date(Date.now() - 10 * MIN));
    const withCalls = await own(near);
    await helper(new Date());
    const nearLines = await refundsOf(near.monthId);
    check("the call in five minutes is cancelled before the membership ends (its money went into the month, then to the card with the rest), so it can never be charged afterwards", withCalls === null && (await MS(near.membershipId)).status === "ended" && Boolean((await callOf(nearly.booking)).cancelledAt) && (await pay(nearly.call)).status === "closed_uncharged" && nearLines.length === 1 && nearLines[0].sourceKey === `ending:${near.monthId}` && nearLines[0].amountCents === 4500, `${withCalls} ${JSON.stringify(nearLines.map((line) => [line.sourceKey, line.amountCents]))}`);
    check("the call under way is left alone, with its money still set aside, and the email says it is worked out as usual", !(await callOf(underWay.booking)).cancelledAt && (await pay(live)).status === "held" && (await places(near.monthId)) === "0/1500/0/0/0/4500" && /One call that had already begun or taken place is not worked out yet/.test(await emailText(near.member.email, "has ended")), await places(near.monthId));
    await attend(live, [[host.id, 0, 1800], [near.member.id, 0, 1800]]);
    await settleFinishedCalls(new Date(live.startsAt.getTime() + DAY + 4 * MIN));
    await helper(new Date(live.startsAt.getTime() + DAY + HOUR));
    check("when that call is worked out, what it used stays paid and nothing more goes back", (await places(near.monthId)) === "0/0/1500/0/0/4500", await places(near.monthId));

    console.log("   …the 14 days: the member's button, and the day the founder enters");
    const d = await member(host);
    const joinedAt = (await M(d.monthId)).authorisedAt!;
    const lastDay = F.lastDayFor(joinedAt);
    const day15 = F.dayOf(new Date(Date.parse(`${lastDay}T00:00:00Z`) + DAY));
    const onDay20 = new Date(Date.now() + 20 * DAY);
    const ownTooLate = await own(d, { now: onDay20 });
    check("the member's own button on day 20: refused, with the normal way named, and nothing changed", /The 14 days after joining are over/.test(ownTooLate ?? "") && /normal way of cancelling is still there/.test(ownTooLate ?? "") && (await MS(d.membershipId)).status === "active" && (await F.ownFourteenDays(await MS(d.membershipId), onDay20)) === null, ownTooLate);
    const tooLate = await press(d.membershipId, { day: day15, now: onDay20 });
    check("a written request that reached Connect on day 15: refused", /more than 14 days after joining/.test(tooLate ?? "") && (await MS(d.membershipId)).status === "active", tooLate);
    const madeUp = await refused(F.cancelWithin14Days({ membershipId: d.membershipId, by: { as: "helper" }, now: onDay20 }));
    await finishFor(onDay20, [d.membershipId]);
    check("a press that was not in time leaves nothing on record, and the helper can make nothing up: it finishes only what is on record", (await MS(d.membershipId)).fourteenAskedAt === null && (await MS(d.membershipId)).fourteenMonthId === null && /No request to cancel this membership within 14 days is on record/.test(madeUp ?? "") && (await MS(d.membershipId)).status === "active", madeUp);
    const future = await press(d.membershipId, { day: F.dayOf(new Date(Date.now() + DAY)) });
    check("a day in the future: refused", /cannot be later than today/.test(future ?? ""), future);
    const early = await press(d.membershipId, { day: F.dayOf(new Date(joinedAt.getTime() - DAY)) });
    check("a day before joining: refused", /before the day of joining/.test(early ?? ""), early);
    const notADay = await press(d.membershipId, { day: "soon" });
    check("something that is not a day: refused", /Enter the day/.test(notADay ?? "") && (await MS(d.membershipId)).status === "active", notADay);
    const onTime = await press(d.membershipId, { day: lastDay, now: onDay20 });
    await helper(new Date());
    check("a written request of day 14 that the founder handles on day 20: done, and the month goes back", onTime === null && (await MS(d.membershipId)).status === "ended" && (await MS(d.membershipId)).endedBy === "admin" && (await places(d.monthId)) === "0/0/0/0/0/6000", `${onTime} ${await places(d.monthId)}`);
    check("the member is told the day their request arrived", new RegExp(`your request reached us on ${lastDay}`).test(await emailText(d.member.email, "has ended")));
    const [record] = await db.select().from(schema.adminActions).where(and(eq(schema.adminActions.targetId, d.membershipId), eq(schema.adminActions.action, "membership cancelled within 14 days")));
    check("the founder's action is on record, with the day", Boolean(record) && record.adminId === founder.id && record.detail.includes(`The request reached ${APP_NAME} on ${lastDay}`), record?.detail);

    console.log("   …pressed on the last day, and it could not be finished then: a call the database would not cancel");
    const g = await member(host);
    const stuck = await booked(g, { nth: 0 });
    const fine = await booked(g, { nth: 1 });
    const gLast = F.lastDayFor((await M(g.monthId)).authorisedAt!);
    const onLastDay = new Date(Date.parse(`${gLast}T12:00:00Z`));
    const onDay15 = new Date(onLastDay.getTime() + DAY);
    // Both calls are still to come on day 15 (and at an hour of the night, where nothing else is booked).
    const stuckCall = await moveCall(stuck.call, new Date(Date.parse(`${gLast}T03:00:00Z`) + 3 * DAY));
    await moveCall(fine.call, new Date(Date.parse(`${gLast}T04:00:00Z`) + 3 * DAY));
    const firstPress = await whileCallCannotBeCancelled(stuckCall.id, () => own(g, { now: onLastDay, shown: g.monthId }));
    const half = await MS(g.membershipId);
    check("the press is not finished, and says so: the membership runs on, and the request is on record with its moment and its month", /could not be cancelled just now, so the membership was not cancelled yet/.test(firstPress ?? "") && /on record with the moment it was first made/.test(firstPress ?? "") && half.status === "active" && half.fourteenAskedAt?.getTime() === onLastDay.getTime() && half.fourteenMonthId === g.monthId && half.fourteenAdminId === null && half.fourteenRequestDay === null, `${firstPress} ${half.status} ${half.fourteenAskedAt?.toISOString()}`);
    check("the call that could be cancelled is cancelled, the other is not, and nothing went to the card yet", Boolean((await callOf(fine.booking)).cancelledAt) && !(await callOf(stuck.booking)).cancelledAt && (await refundsOf(g.monthId)).length === 0 && (await places(g.monthId)) === "4500/1500/0/0/0/0", await places(g.monthId));
    const stillOffered = await F.ownFourteenDays(half, onDay15);
    const listed = await F.openFourteenDayRequests([half], onDay15);
    const form = (await F.fourteenDayCases([half], onDay15)).get(g.membershipId);
    check("on day 15 the member's page still offers the button, and names the day it was asked", stillOffered?.lastDay === gLast && stillOffered?.asked?.day === gLast && stillOffered?.asked?.inWriting === false, JSON.stringify(stillOffered));
    check("the founder's page lists it as not finished, with nothing that stops it, and the form on the membership has the day filled in", listed.length === 1 && listed[0].membershipId === g.membershipId && listed[0].askedDay === gLast && listed[0].by.as === "member" && listed[0].stoppedBy === null && form?.onRecordDay === gLast, JSON.stringify([listed, form]));
    const byStranger = await own(g, { as: stranger, now: onDay15 });
    check("somebody else cannot use it: not found", /Membership not found/.test(byStranger ?? "") && (await MS(g.membershipId)).status === "active", byStranger);
    // Every other rule is asked again at the later press. A bank's question (played by the month's own mark):
    await db.update(months).set({ dispute: "open" }).where(eq(months.id, g.monthId));
    const withBankLater = await own(g, { now: onDay15 });
    await finishFor(new Date(onDay15.getTime() + HOUR), [g.membershipId]);
    const stoppedByBank = await F.openFourteenDayRequests([await MS(g.membershipId)], onDay15);
    check("a bank's question that came meanwhile still refuses, the helper leaves it alone, and the founder's page says what stops it", /Your bank is looking at this month's payment/.test(withBankLater ?? "") && (await MS(g.membershipId)).status === "active" && /bank has a question or a dispute/.test(stoppedByBank[0]?.stoppedBy ?? "") && stoppedByBank[0]?.byHand === false, `${withBankLater} | ${stoppedByBank[0]?.stoppedBy}`);
    const pageWithBank = await F.ownFourteenDays(await MS(g.membershipId), onDay15);
    check("the member's page then has no button, but still says that the request of that day is on record and what stops it", pageWithBank !== null && pageWithBank.lastDay === null && pageWithBank.asked?.day === gLast && /cannot be finished while your bank is looking/.test(pageWithBank.blockedBy ?? ""), JSON.stringify(pageWithBank));
    await db.update(months).set({ dispute: "none" }).where(eq(months.id, g.monthId));
    // A payment with a problem:
    await db.update(months).set({ problem: "Stripe took $20.00 of $60.00." }).where(eq(months.id, g.monthId));
    const withProblemLater = await own(g, { now: onDay15 });
    const pageWithProblem = await F.ownFourteenDays(await MS(g.membershipId), onDay15);
    check("a payment with a problem that came meanwhile still refuses, and the page says the request stays on record", /please write to us/.test(withProblemLater ?? "") && (await MS(g.membershipId)).status === "active" && pageWithProblem?.lastDay === null && /problem with this month's payment/.test(pageWithProblem?.blockedBy ?? "") && /stays on record/.test(pageWithProblem?.blockedBy ?? ""), `${withProblemLater} | ${JSON.stringify(pageWithProblem)}`);
    await db.update(months).set({ problem: null }).where(eq(months.id, g.monthId));
    // And a first month that has ended:
    const afterItsMonth = new Date((await M(g.monthId)).endsAt!.getTime() + HOUR);
    const monthOverLater = await own(g, { now: afterItsMonth });
    const stoppedByMonth = await F.openFourteenDayRequests([await MS(g.membershipId)], afterItsMonth);
    check("after the first month has ended, a request on record is refused like any other, and the founder's page says to settle it by hand", /first 14 days of a new membership/.test(monthOverLater ?? "") && (await MS(g.membershipId)).status === "active" && /settle this case by hand/.test(stoppedByMonth[0]?.stoppedBy ?? ""), `${monthOverLater} | ${stoppedByMonth[0]?.stoppedBy}`);
    // The member presses again on day 15, after the last day: it counts from the first press.
    const secondPress = await own(g, { now: onDay15, shown: g.monthId });
    await helper(new Date());
    const done = await MS(g.membershipId);
    const gLines = await refundsOf(g.monthId);
    check("the press on day 15 is not too late: the membership is ended, by the member, with the reason of the 14 days", secondPress === null && done.status === "ended" && done.endedBy === g.member.id && done.endedReason === F.FOURTEEN_DAYS_REASON && done.endedAt?.getTime() === onDay15.getTime() && done.fourteenAskedAt?.getTime() === onLastDay.getTime(), `${secondPress} ${done.status} ${done.endedBy}`);
    check("the call that was left is cancelled now, and the whole month goes back to the card once, in one line", Boolean((await callOf(stuck.booking)).cancelledAt) && gLines.length === 1 && gLines[0].sourceKey === `ending:${g.monthId}` && gLines[0].amountCents === 6000 && (await places(g.monthId)) === "0/0/0/0/0/6000", `${JSON.stringify(gLines.map((line) => [line.sourceKey, line.amountCents]))} ${await places(g.monthId)}`);
    const thirdPress = await own(g, { now: onDay15 });
    const thirdByFounder = await press(g.membershipId, { day: gLast, now: onDay15 });
    await finishFor(new Date(onDay15.getTime() + HOUR), [g.membershipId]);
    await helper(new Date());
    check("pressed again, by the member, by the founder and by the helper: nothing more, and nothing is paid back twice", /already ended/.test(thirdPress ?? "") && /already ended/.test(thirdByFounder ?? "") && (await refundsOf(g.monthId)).length === 1 && (await places(g.monthId)) === "0/0/0/0/0/6000" && (await F.openFourteenDayRequests([await MS(g.membershipId)], onDay15)).length === 0, `${thirdPress} | ${thirdByFounder}`);
    check("after all of that the member has one email that the membership ended, and it says they cancelled within the 14 days", (await endedEmails(g.member.email)) === 1 && (await emailText(g.member.email, "has ended")).split("You cancelled your new membership within 14 days of joining.").length === 2 && (await founderRecords(g.membershipId)).length === 0, `${await endedEmails(g.member.email)}`);
    await audit("after a 14-day cancellation that a later press finished", g);

    console.log("   …the same, and nobody presses again: the helper finishes it by itself, also behind one that a rule stops");
    // An older request that a rule stops (a payment with a problem), and a newer one that can be finished.
    const q = await member(host);
    const qBooked = await booked(q, { nth: 0 });
    const qCall = await moveCall(qBooked.call, new Date(Date.now() + 22 * DAY + 2 * HOUR));
    const qPress = await whileCallCannotBeCancelled(qCall.id, () => own(q));
    await db.update(months).set({ problem: "Stripe took $20.00 of $60.00." }).where(eq(months.id, q.monthId));
    const a = await member(host);
    const aBooked = await booked(a, { nth: 0 });
    // Still to come on day 20, when the helper gets to it.
    const aCall = await moveCall(aBooked.call, new Date(Date.now() + 22 * DAY));
    const aPress = await whileCallCannotBeCancelled(aCall.id, () => own(a));
    const aAsked = (await MS(a.membershipId)).fourteenAskedAt;
    const qAsked = (await MS(q.membershipId)).fourteenAskedAt;
    await finishFor(new Date(), [q.membershipId, a.membershipId]);
    check("neither is finished; and the helper leaves a press a minute to finish by itself", /was not cancelled yet/.test(qPress ?? "") && /was not cancelled yet/.test(aPress ?? "") && aAsked !== null && qAsked !== null && qAsked < aAsked && (await MS(a.membershipId)).status === "active", `${qPress} | ${aPress}`);
    const aLater = new Date(Date.now() + 20 * DAY);
    // One at a time, the oldest first: the one that a rule stops comes first and must not keep the other waiting.
    await finishFor(aLater, [q.membershipId, a.membershipId], 1);
    await helper(new Date());
    const aDone = await MS(a.membershipId);
    check("on day 20 the helper finishes it, as the member who asked: ended, the call cancelled, the month back to the card once", aDone.status === "ended" && aDone.endedBy === a.member.id && aDone.endedReason === F.FOURTEEN_DAYS_REASON && aDone.fourteenAskedAt?.getTime() === aAsked?.getTime() && Boolean((await callOf(aBooked.booking)).cancelledAt) && (await refundsOf(a.monthId)).length === 1 && (await places(a.monthId)) === "0/0/0/0/0/6000" && /You cancelled your new membership within 14 days of joining\./.test(await emailText(a.member.email, "has ended")) && (await endedEmails(a.member.email)) === 1 && aDone.cleanupDoneAt !== null && aDone.cleanupDoneAt >= aDone.endedAt!, `${aDone.status} ${aDone.endedBy} ${await places(a.monthId)}`);
    const qStopped = await F.openFourteenDayRequests([await MS(q.membershipId)], aLater);
    check("the older one, which a payment with a problem stops, is left alone, did not keep the other waiting, and is on the founder's list with that reason", (await MS(q.membershipId)).status === "active" && !(await callOf(qBooked.booking)).cancelledAt && qStopped.length === 1 && /settle the payment by hand/.test(qStopped[0].stoppedBy ?? ""), qStopped[0]?.stoppedBy);
    await audit("after a 14-day cancellation that the helper finished", a);

    console.log("   …the founder finishes a member's own request with the form: it stays the member's, on the day they pressed");
    await db.update(months).set({ problem: null }).where(eq(months.id, q.monthId));
    // The form is posted with another day that would count (day 5): with a request on record, that day changes nothing.
    const qByFounder = await press(q.membershipId, { day: F.dayOf(new Date(Date.now() + 5 * DAY)), now: aLater });
    await helper(new Date());
    const qDone = await MS(q.membershipId);
    const qRecords = await founderRecords(q.membershipId);
    const qTold = await emailText(q.member.email, "has ended");
    check("ended as the member's own cancellation: by their account, their email says they cancelled and names no other day, the month goes back once", qByFounder === null && qDone.status === "ended" && qDone.endedBy === q.member.id && qDone.fourteenAdminId === null && qDone.fourteenAskedAt?.getTime() === qAsked?.getTime() && /You cancelled your new membership within 14 days of joining\./.test(qTold) && !/your request reached us on/.test(qTold) && (await endedEmails(q.member.email)) === 1 && (await refundsOf(q.monthId)).length === 1 && (await places(q.monthId)) === "0/0/0/0/0/6000", `${qByFounder} ${qDone.status} ${qDone.endedBy}`);
    check("the founder's part is on record once, as finishing the member's own request of that day", qRecords.length === 1 && qRecords[0].adminId === founder.id && qRecords[0].detail.includes(`The member pressed their own button on ${F.dayOf(qAsked!)}`) && qRecords[0].detail.includes("finished with the founder's form"), JSON.stringify(qRecords.map((row) => row.detail)));
    await audit("after a member's 14-day cancellation that the founder's form finished", q);

    console.log("   …the founder's form, not finished: on record with its day; the member's own press finishes it, and it stays the request in writing");
    const w = await member(host);
    const wBooked = await booked(w, { nth: 0 });
    const wCall = await moveCall(wBooked.call, new Date(Date.now() + 22 * DAY + HOUR));
    const wDay = today();
    const wPress = await whileCallCannotBeCancelled(wCall.id, () => press(w.membershipId, { day: wDay }));
    const wHalf = await MS(w.membershipId);
    check("the founder is told it is not finished and on record; the record has who entered it and the day", /was not cancelled yet/.test(wPress ?? "") && /on record/.test(wPress ?? "") && wHalf.status === "active" && wHalf.fourteenAdminId === founder.id && wHalf.fourteenRequestDay === wDay && wHalf.fourteenMonthId === w.monthId && (await founderRecords(w.membershipId)).length === 0, wPress);
    const wOffered = await F.ownFourteenDays(wHalf, aLater);
    check("the member's own button counts from it too, also on day 20, and their page says when the request arrived", wOffered?.asked?.inWriting === true && wOffered.asked.day === wDay, JSON.stringify(wOffered));
    const wByMember = await own(w, { now: aLater });
    await helper(new Date());
    const wDone = await MS(w.membershipId);
    const wRecords = await founderRecords(w.membershipId);
    check("the member's press on day 20 finishes it as the request in writing: ended by \"admin\", the member told the day it arrived, once", wByMember === null && wDone.status === "ended" && wDone.endedBy === "admin" && new RegExp(`your request reached us on ${wDay}`).test(await emailText(w.member.email, "has ended")) && (await endedEmails(w.member.email)) === 1 && (await places(w.monthId)) === "0/0/0/0/0/6000" && (await refundsOf(w.monthId)).length === 1, `${wByMember} ${wDone.status} ${wDone.endedBy}`);
    check("the founder's action is on record exactly once, under who entered it, with the day and how it was finished", wRecords.length === 1 && wRecords[0].adminId === founder.id && wRecords[0].detail.includes(`The request reached ${APP_NAME} on ${wDay}`) && wRecords[0].detail.includes("Finished by the member's own press"), JSON.stringify(wRecords.map((row) => row.detail)));
    await audit("after a founder's 14-day cancellation that the member's press finished", w);

    console.log("   …two presses of one request at the same moment: the founder's form and the helper");
    const x = await member(host);
    const xBooked = await booked(x, { nth: 0 });
    const xCall = await moveCall(xBooked.call, new Date(Date.now() + 22 * DAY + 3 * HOUR));
    const xDay = today();
    // The form's press is held for two seconds while it cancels the call, between its two looks. The helper starts
    // meanwhile, finds the request on record, and takes its own first look before either has ended anything.
    // (The helper starts as soon as the form's request is on record, however long that took. Its first look then
    // waits for the month's lock, which the slow cancelling holds, and is in the queue for the host's calendar
    // before the form's second look asks for it.)
    const onceOnRecord = async () => {
      for (let i = 0; i < 400 && !(await MS(x.membershipId)).fourteenAskedAt; i++) await new Promise((resolve) => setTimeout(resolve, 25));
      if (!(await MS(x.membershipId)).fourteenAskedAt) throw new Error("the form's request was never on record");
    };
    const both = await whileCallCannotBeCancelled(xCall.id, () => Promise.all([press(x.membershipId, { day: xDay }), onceOnRecord().then(() => refused(F.cancelWithin14Days({ membershipId: x.membershipId, by: { as: "helper" } })))]), "slow");
    await helper(new Date());
    const xDone = await MS(x.membershipId);
    const xRecords = await founderRecords(x.membershipId);
    check("both come back without a refusal, and the membership is ended once, as the request in writing", both[0] === null && both[1] === null && xDone.status === "ended" && xDone.endedBy === "admin" && xDone.fourteenAdminId === founder.id && Boolean((await callOf(xBooked.booking)).cancelledAt), JSON.stringify(both));
    check("one email that it ended, one line on the founder's record, one pay-back of the whole month", (await endedEmails(x.member.email)) === 1 && xRecords.length === 1 && xRecords[0].detail.includes(`The request reached ${APP_NAME} on ${xDay}`) && (await refundsOf(x.monthId)).length === 1 && (await places(x.monthId)) === "0/0/0/0/0/6000", `${await endedEmails(x.member.email)} emails, ${xRecords.length} records, ${await places(x.monthId)}`);
    await audit("after two presses of one 14-day request at the same moment", x);

    console.log("   …a request on record, and the first month ends before it is finished: the founder's list keeps it");
    const r = await member(host);
    const [rOnItsWay] = await db.insert(schema.moneyOperations).values({ monthId: r.monthId, kind: "capture", label: `monthcapture:${r.monthId}:9`, params: JSON.stringify({ intentId: (await M(r.monthId)).stripePaymentIntentId, amountCents: 6000 }) }).returning();
    const rPress = await own(r);
    await db.delete(schema.moneyOperations).where(eq(schema.moneyOperations.id, rOnItsWay.id));
    // The member had also stopped the renewal, and the month ends with the request still not finished. (Here the
    // helper is simply not run in between; in life it would take something that stops it for the rest of the month.)
    await E.stopRenewal({ membershipId: r.membershipId, by: "member", actorId: r.member.id, now: new Date() });
    const rEnd = (await M(r.monthId)).endsAt!;
    await closeMonth(r.monthId, rEnd);
    const rAfter = new Date(rEnd.getTime() + HOUR);
    await finishFor(rAfter, [r.membershipId]);
    const rPaused = await MS(r.membershipId);
    const rListed = await F.openFourteenDayRequests([rPaused], rAfter);
    check("the membership is paused with its month closed, the helper does nothing more, and the member's page has no button", /on record/.test(rPress ?? "") && rPaused.status === "paused" && (await M(r.monthId)).status !== "running" && rPaused.fourteenAskedAt !== null && (await F.ownFourteenDays(rPaused, rAfter)) === null, `${rPress} ${rPaused.status} ${(await M(r.monthId)).status}`);
    check("the founder's list still has it, and says to settle it by hand", rListed.length === 1 && rListed[0].membershipId === r.membershipId && rListed[0].byHand && /first month ended before this could be finished/.test(rListed[0].stoppedBy ?? "") && /settle this case by hand/.test(rListed[0].stoppedBy ?? ""), JSON.stringify(rListed));
    // The host ends the membership some time later. That does nothing for the first month, so the list keeps it.
    await E.endByHost({ membershipId: r.membershipId, hostId: host.id, now: rAfter });
    const rEnded = await MS(r.membershipId);
    const rStill = await F.openFourteenDayRequests([rEnded], rAfter);
    check("when the membership ends some other way after that month, the request stays on the founder's list", rEnded.status === "ended" && rEnded.endedReason !== F.FOURTEEN_DAYS_REASON && rStill.length === 1 && rStill[0].byHand, `${rEnded.status} ${JSON.stringify(rStill)}`);
    const settledRows = () => db.select().from(schema.adminActions).where(and(eq(schema.adminActions.targetId, r.membershipId), eq(schema.adminActions.action, F.SETTLED_BY_HAND)));
    const tooEarly = await refused(F.settleFourteenDayRequestByHand({ membershipId: w.membershipId, adminId: founder.id }));
    const stillOpenOne = await member(host);
    const [soOnItsWay] = await db.insert(schema.moneyOperations).values({ monthId: stillOpenOne.monthId, kind: "capture", label: `monthcapture:${stillOpenOne.monthId}:9`, params: JSON.stringify({ intentId: (await M(stillOpenOne.monthId)).stripePaymentIntentId, amountCents: 6000 }) }).returning();
    await own(stillOpenOne);
    await db.delete(schema.moneyOperations).where(eq(schema.moneyOperations.id, soOnItsWay.id));
    const notYet = await refused(F.settleFourteenDayRequestByHand({ membershipId: stillOpenOne.membershipId, adminId: founder.id }));
    check("\"Settled by hand\" is refused where there is nothing to settle, and for a request the button can still finish", /no request to cancel this membership within 14 days that is waiting/.test(tooEarly ?? "") && /can still be finished/.test(notYet ?? "") && (await MS(stillOpenOne.membershipId)).status === "active", `${tooEarly} | ${notYet}`);
    const stillOpenDone = await own(stillOpenOne);
    await helper(new Date());
    check("(and that request is then finished by the member's next press)", stillOpenDone === null && (await MS(stillOpenOne.membershipId)).status === "ended" && (await places(stillOpenOne.monthId)) === "0/0/0/0/0/6000", `${stillOpenDone} ${await places(stillOpenOne.monthId)}`);
    await F.settleFourteenDayRequestByHand({ membershipId: r.membershipId, adminId: founder.id });
    await F.settleFourteenDayRequestByHand({ membershipId: r.membershipId, adminId: founder.id });
    const rRows = await settledRows();
    check("the founder notes it as settled by hand: on record once, also when pressed twice, and off the list; no money moves", rRows.length === 1 && rRows[0].adminId === founder.id && rRows[0].detail.includes("the first month ended before it could be finished") && (await F.openFourteenDayRequests([await MS(r.membershipId)], rAfter)).length === 0 && (await refundsOf(r.monthId)).length === 0, JSON.stringify(rRows.map((row) => row.detail)));
    await db.delete(schema.adminActions).where(and(eq(schema.adminActions.targetId, r.membershipId), eq(schema.adminActions.action, F.SETTLED_BY_HAND)));

    console.log("   …pressed on the last day while the month's money is being taken at that very moment");
    const t = await member(host, { take: false });
    const tLast = F.lastDayFor((await M(t.monthId)).authorisedAt!);
    const tOnLastDay = new Date(Date.parse(`${tLast}T23:59:00Z`));
    const [onItsWay] = await db.insert(schema.moneyOperations).values({ monthId: t.monthId, kind: "capture", label: `monthcapture:${t.monthId}:1`, params: JSON.stringify({ intentId: (await M(t.monthId)).stripePaymentIntentId, amountCents: 6000 }) }).returning();
    const whileTaking = await own(t, { now: tOnLastDay });
    check("nothing is promised while the outcome is not known, but the request is on record", /being taken at this moment, so the membership was not cancelled yet/.test(whileTaking ?? "") && /on record/.test(whileTaking ?? "") && (await MS(t.membershipId)).status === "active" && (await MS(t.membershipId)).fourteenAskedAt?.getTime() === tOnLastDay.getTime() && (await M(t.monthId)).endedHow === null, whileTaking);
    // (The taking that was only played is taken away again: the month is still only held.)
    await db.delete(schema.moneyOperations).where(eq(schema.moneyOperations.id, onItsWay.id));
    const afterTaking = await own(t, { now: new Date(tOnLastDay.getTime() + 2 * MIN) });
    await helper(new Date());
    const tIntent = await intentOf(t.monthId);
    check("a month that was given up with nothing taken is not on the founder's list, whatever became of the membership", (await F.openFourteenDayRequests([{ ...(await MS(t.membershipId)), status: "paused" }], new Date())).length === 0 && (await M(t.monthId)).status === "given_up");
    check("two minutes later it is day 15, and the press still counts: ended, the hold let go, nothing charged", afterTaking === null && (await MS(t.membershipId)).status === "ended" && (await MS(t.membershipId)).endedBy === t.member.id && (await M(t.monthId)).status === "given_up" && tIntent.status === "canceled" && tIntent.amount_received === 0, `${afterTaking} ${(await MS(t.membershipId)).status} ${tIntent.status}`);

    console.log("   …what it is not for");
    const over = await member(host);
    const afterEnd = new Date((await M(over.monthId)).endsAt!.getTime() + HOUR);
    const founderAfterEnd = await press(over.membershipId, { now: afterEnd });
    const memberAfterEnd = await own(over, { now: afterEnd });
    check("the first month has already ended: both refused, each with its own sentence", /first month has already ended/.test(founderAfterEnd ?? "") && /settle this case by hand/.test(founderAfterEnd ?? "") && /first 14 days of a new membership/.test(memberAfterEnd ?? "") && !/by hand/.test(memberAfterEnd ?? "") && (await MS(over.membershipId)).status === "active", `${founderAfterEnd} | ${memberAfterEnd}`);

    const banked = await member(host);
    // A month whose payment has a problem the founder must look at (Stripe took a part of it, say).
    await db.update(months).set({ problem: "Stripe took $20.00 of $60.00." }).where(eq(months.id, banked.monthId));
    const odd = await own(banked);
    const oddFounder = await press(banked.membershipId);
    check("a month whose payment has a problem: the member is sent to us, the founder told to settle it by hand, and the page offers no button", /please write to us/.test(odd ?? "") && /settle the payment by hand/.test(oddFounder ?? "") && (await MS(banked.membershipId)).status === "active" && (await F.ownFourteenDays(await MS(banked.membershipId), new Date())) === null, `${odd} | ${oddFounder}`);
    await db.update(months).set({ problem: null }).where(eq(months.id, banked.monthId));
    await db.update(months).set({ dispute: "open" }).where(eq(months.id, banked.monthId)); // stands in for a bank's dispute
    const withBank = await own(banked);
    check("anything about a bank on the month: refused, and the page offers no button", /Your bank is looking at this month's payment/.test(withBank ?? "") && (await MS(banked.membershipId)).status === "active" && (await F.ownFourteenDays(await MS(banked.membershipId), new Date())) === null, withBank);
    await db.update(months).set({ dispute: "none" }).where(eq(months.id, banked.monthId));

    const back = await member(host, { take: false });
    await E.cancelNow({ membershipId: back.membershipId, memberId: back.member.id, now: new Date() });
    await helper(new Date());
    const resumed = await refused(J.resume({ customerId: back.member.id, membershipId: back.membershipId, requestId: randomUUID(), agreed: true, wordingVersion: WORDING, offerVersion: (await db.select().from(schema.membershipOffers).where(eq(schema.membershipOffers.hostId, host.id)))[0].version, now: new Date() }));
    const onResumed = await own(back);
    check("a membership that was resumed: refused", resumed === null && /this one was resumed/.test(onResumed ?? "") && (await MS(back.membershipId)).status !== "ended", `${resumed} | ${onResumed}`);

    const first = await member(host);
    await E.endByHost({ membershipId: first.membershipId, hostId: host.id, now: new Date() });
    await helper(new Date());
    const secondInvite = await J.invite({ hostId: host.id, customerId: first.member.id, now: new Date() });
    const second = await J.join({ customerId: first.member.id, inviteId: secondInvite.inviteId, requestId: randomUUID(), agreed: true, wordingVersion: WORDING, now: new Date() });
    // (Paid, so that it is a membership: its month is held on the card.)
    await C.payNow({ monthId: second.monthId, memberId: first.member.id });
    await stripe().paymentIntents.confirm((await M(second.monthId)).stripePaymentIntentId!, { payment_method: "pm_card_visa", return_url: "https://example.com/return" });
    await C.syncMonth(second.monthId, new Date());
    const onSecond = await own({ membershipId: second.membershipId, member: first.member });
    check("a second membership of the same two people: refused", second.membershipId !== first.membershipId && /your first membership with this host/.test(onSecond ?? "") && (await MS(second.membershipId)).status !== "ended", onSecond);

    // What this journey itself wrote to the founder's record goes with it.
    await db.delete(schema.adminActions).where(and(eq(schema.adminActions.action, "membership cancelled within 14 days"), inArray(schema.adminActions.targetId, [...new Set(byFounder)])));
  });

  // ========================================================================
  journey("At the same moment: two bookings, a booking and \"Cancel now\", a booking and the timed taking", async () => {
    const host = await newHost();
    const m = await member(host);
    await db.update(months).set({ freeCents: 1500, expiredCents: 4500 }).where(eq(months.id, m.monthId));
    const open = (await times(m)).filter((at) => hourInNewYork(at) < 13);
    const both = await Promise.allSettled([book(m, open[0]), book(m, open[2])]);
    const bookedNow = both.filter((r) => r.status === "fulfilled" && r.value.outcome === "booked").length;
    const refusedOne = both.find((r) => r.status === "rejected");
    check("two bookings for the last free money at the same moment: one is booked, and the other is refused for lack of time left", bookedNow === 1 && Boolean(refusedOne) && byARule(refusedOne!) && /enough membership time/.test(whyNot(refusedOne!)) && (await M(m.monthId)).freeCents === 0 && (await M(m.monthId)).setAsideCents === 1500, `${bookedNow} ${both.map(whyNot)} ${await places(m.monthId)}`);
    await db.update(months).set({ expiredCents: 0, freeCents: 4500 }).where(eq(months.id, m.monthId));
    const same = await Promise.allSettled([book(m, open[4]), book(m, open[4])]);
    const refusedSame = same.find((r) => r.status === "rejected");
    check("two different presses for the same time: one is booked, and the other is told the time is gone", same.filter((r) => r.status === "fulfilled" && r.value.outcome === "booked").length === 1 && Boolean(refusedSame) && byARule(refusedSame!) && /no longer open|already have a request or a call/.test(whyNot(refusedSame!)) && (await M(m.monthId)).setAsideCents === 3000, `${same.map(whyNot)} ${await places(m.monthId)}`);
    await audit("after the races", m);

    // A booking and "Cancel now" on a month that is only held.
    const n = await member(host, { take: false });
    const open2 = (await times(n)).filter((at) => hourInNewYork(at) < 13);
    const race = await Promise.allSettled([book(n, open2[6]), E.cancelNow({ membershipId: n.membershipId, memberId: n.member.id, now: new Date() })]);
    await helper(new Date());
    const month = await M(n.monthId);
    const membership = await MS(n.membershipId);
    const wasBooked = race[0].status === "fulfilled" && race[0].value.outcome === "booked";
    const consistent = wasBooked ? month.status === "running" && month.setAsideCents === 1500 && membership.status === "active" : month.setAsideCents === 0 && (month.status !== "running" || membership.status === "active");
    check("a booking and \"Cancel now\" at the same moment: each is carried out or refused by a rule, never by a database error", race.every(byARule), race.map(whyNot));
    const cancelled = race[1].status === "fulfilled" && membership.status === "paused" && month.status === "given_up";
    check("one of the two took effect: the call is booked from a paid month, or the membership is paused with the hold let go", wasBooked !== cancelled, `booked=${wasBooked} cancelled=${cancelled} ${month.status} ${membership.status}`);
    check("and either the call is booked from a paid month, or nothing is booked; never a call without its money", consistent, `${race.map((r) => r.status)} booked=${wasBooked} ${month.status} ${membership.status} ${await places(n.monthId)}`);
    const intent = await stripe().paymentIntents.retrieve(month.stripePaymentIntentId!);
    check("and Stripe agrees with the month", month.status === "running" ? intent.status === "succeeded" : intent.status === "canceled" || intent.status === "requires_capture", intent.status);

    // A booking and the timed taking.
    const o = await member(host, { take: false });
    const open3 = (await times(o)).filter((at) => hourInNewYork(at) < 13);
    const race2 = await Promise.allSettled([book(o, open3[8]), C.takeMonth(o.monthId, new Date())]);
    const again = race2[0].status === "fulfilled" && race2[0].value.outcome !== "booked" ? await book(o, open3[8], { key: race2[0].value.booking.requestKey }) : null;
    const month2 = await M(o.monthId);
    check("a booking and the timed taking at the same moment: the money is taken once, and the call is booked (at once or on the next press)", race2.every(byARule) && month2.status === "running" && month2.setAsideCents === 1500 && (await ledger({ monthId: o.monthId }, "customer_charge")).lines === 1, `${race2.map((r) => r.status)} ${again?.outcome} ${await places(o.monthId)}`);
    await audit("after the taking race", o);

    // A booking and the month's end.
    const p = await member(host);
    await db.update(schema.memberships).set({ memberStoppedAt: new Date() }).where(eq(schema.memberships.id, p.membershipId));
    const open4 = (await times(p)).filter((at) => hourInNewYork(at) < 13);
    const end = (await M(p.monthId)).endsAt!;
    const race3 = await Promise.allSettled([book(p, open4[10]), closeMonth(p.monthId, end)]);
    const month3 = await M(p.monthId);
    const booked3 = race3[0].status === "fulfilled" && race3[0].value.outcome === "booked";
    check(
      "a booking and the closing of the month at the same moment: the booking is made or refused by a rule; the month is closed with the call's money set aside, or finished with none",
      race3[1].status === "fulfilled" && month3.status === (booked3 ? "closed" : "finished") && byARule(race3[0]) && sum(placesOf(month3)) === 6000 && month3.setAsideCents === (booked3 ? 1500 : 0) && month3.freeCents === 0,
      `${race3.map(whyNot)} ${booked3} ${month3.status} ${placesOf(month3).join("/")}`,
    );
  });

  // ========================================================================
  journey("The switch off with a month running; \"call now\"; the ordinary way; a card call beside a member call", async () => {
    const host = await newHost({ onlyMemberHours: true });
    const m = await member(host);
    const a = await booked(m, { nth: 0, memberOnly: true });
    await setSwitches({ memberships: "off", membershipsHosts: [] });
    try {
      const b = await booked(m, { nth: 1, memberOnly: true });
      check("with the founder's switch off, a month already paid for can still be booked from", Boolean(b.call.id) && (await places(m.monthId)) === "3000/3000/0/0/0/0");
      await bothThere(m, a.call);
      await settle(a.call);
      check("and its call is settled", (await pay(a.call)).chargedCents === 1500);
      const someone = await person("member");
      await talked(host, someone);
      check("nobody can be invited", (await refused(J.invite({ hostId: host.id, customerId: someone.id, now: new Date() }))) !== null);
      check("with the switch off, a host who already has hours for members may still keep such hours; someone with none may not", (await mayKeepMemberHours(host.id)) === true && (await mayKeepMemberHours(someone.id)) === false);
      await addWeeklyHours(host.id, { weekday: 3, from: "16:00", to: "17:00", membersOnly: true });
      const [added] = await db.select().from(schema.weeklyHours).where(and(eq(schema.weeklyHours.hostId, host.id), eq(schema.weeklyHours.weekday, 3), eq(schema.weeklyHours.startMinute, 16 * 60)));
      check("hours added with the tick are saved as hours for members only", added?.membersOnly === true && added.endMinute === 17 * 60);
    } finally {
      await setSwitches({ memberships: "named", membershipsHosts: named });
    }
    const offer = (await offerOf(host.id))!;
    check("a host whose weekly hours are all for members has no times for a call later for the public", (await openTimes(offer, 30, new Date())).length === 0);
    // The host switches "available now" on (her page is open and was seen a moment ago).
    await db.update(schema.hostCalendars).set({ availableUntil: new Date(Date.now() + 2 * HOUR), availableSeenAt: new Date() }).where(eq(schema.hostCalendars.userId, host.id));
    const now = await instantOffer(host.id, new Date());
    check("such a host can still be called now: \"call now\" is not narrowed by member-only hours", now !== null && now.offer.hostId === host.id && now.payAfter, JSON.stringify(now?.lengths));

    // A member with too little time left asks the ordinary way.
    const general = await newHost();
    const n = await member(general);
    await db.update(months).set({ freeCents: 500, expiredCents: 5500 }).where(eq(months.id, n.monthId));
    const publicTimes = await openTimes((await offerOf(general.id))!, 30, new Date());
    const ordinary = await askForCall({ customer: n.member, hostId: general.id, startsAt: publicTimes[0], lengthMinutes: 30, note: "", requestKey: randomUUID(), agreedToCardTerms: true, seen: { pricePer15Cents: 1000, freeCancelMinutes: 0 }, now: new Date() });
    check("a member whose time does not cover a call can still ask the ordinary way, at the regular price", ordinary.booking.source === "customer" && ordinary.booking.pricePer15Cents === 1000 && ordinary.booking.stage === "card");
    await db.update(months).set({ freeCents: 6000, expiredCents: 0 }).where(eq(months.id, n.monthId));

    // A card call through every job, with a member's payment beside it on the same host.
    const memberCall = await booked(n, { nth: 2 });
    const caller = await person("caller");
    const startsAt = new Date(Math.ceil((Date.now() + 600_000) / 1000) * 1000);
    const paid = await db.transaction(async (tx) => {
      const [call] = await tx.insert(schema.calls).values({ hostId: general.id, customerId: caller.id, startsAt, endsAt: new Date(startsAt.getTime() + 15 * MIN), roomName: `membercalls-${randomUUID()}`, pricePer15Cents: 1000 }).returning();
      await createPaymentForCall(tx, call);
      const [payment] = await tx.select().from(schema.payments).where(eq(schema.payments.callId, call.id));
      return { call, payment };
    });
    await startHold({ payment: paid.payment, call: paid.call, customer: caller, now: new Date() });
    const [withIntent] = await db.select().from(schema.payments).where(eq(schema.payments.id, paid.payment.id));
    await stripe().paymentIntents.confirm(withIntent.stripePaymentIntentId!, { payment_method: "pm_card_visa", return_url: "https://example.com/return" });
    await syncHold(paid.payment.id, new Date());
    await attend(paid.call, [[general.id, 0, 900], [caller.id, 0, 900]]);
    await bothThere(n, memberCall.call);
    const later = new Date(Math.max(callsMoment(memberCall.call).getTime(), startsAt.getTime() + DAY + 4 * MIN));
    await runPaymentJobs(later);
    const cardPaid = (await db.select().from(schema.payments).where(eq(schema.payments.id, paid.payment.id)))[0];
    const cardIntent = await stripe().paymentIntents.retrieve(cardPaid.stripePaymentIntentId!);
    check("a card call goes through the same jobs exactly as before: $10.00 charged at Stripe, with its own fee", cardIntent.status === "succeeded" && cardIntent.amount_received === 1000 && cardPaid.status === "charged" && cardPaid.chargedCents === 1000 && cardPaid.originalFeeCents === 79 && (await ledger({ paymentId: cardPaid.id }, "customer_charge")).total === 1000, `${cardPaid.status} ${cardPaid.chargedCents} ${cardPaid.originalFeeCents}`);
    check("and the member's call beside it is used from the month", (await pay(memberCall.call)).chargedCents === 1500);
    const earnings = await unsentEarnings(new Date(later.getTime() + 2 * DAY), general.id);
    const sharesOf = (paymentId: string) => earnings.filter((row) => row.payment?.id === paymentId && !row.heldBack).length;
    check("both shares are the host's to collect, neither held back: the card call's and the member call's", earnings.length === 2 && sharesOf(cardPaid.id) === 1 && sharesOf((await pay(memberCall.call)).id) === 1, earnings.map((row) => row.heldBack));
    void acceptCollection;
    await audit("at the end", n);
  });

  // ========================================================================
  journey("The health check, and collecting held back by a request", async () => {
    const host = await newHost();
    const m = await member(host);
    const a = await booked(m, { nth: 0 });
    const b = await booked(m, { nth: 1 });
    await bothThere(m, a.call);
    await bothThere(m, b.call);
    const finished = async (call: Call) => (await db.select().from(schema.calls).where(eq(schema.calls.id, call.id)))[0];
    check("a member's money is not late before the call's moment", (await callOverdue(await finished(a.call), new Date(a.call.startsAt.getTime() + DAY))) === false);
    check("5 minutes past the call's moment and still set aside: reported as late", (await callOverdue(await finished(a.call), new Date(a.call.startsAt.getTime() + DAY + 3 * MIN + 6 * MIN))) === true);
    await settle(a.call);
    check("once it is used, nothing is late", (await callOverdue(await finished(a.call), new Date(a.call.startsAt.getTime() + DAY + HOUR))) === false);
    await settle(b.call);
    const second = await pay(b.call);
    check("the second amount of the month carries no fixed fee: $14.26 for the host", second.originalHostShareCents === 1426 && (await pay(a.call)).originalHostShareCents === 1396);
    const at = new Date(b.call.endsAt.getTime() + DAY + HOUR);
    const ready = await unsentEarnings(at, host.id);
    check("both shares are ready a day after their calls", ready.filter((row) => !row.heldBack).length === 2, ready.map((row) => row.heldBack));
    // The member asks about a third call after it was used by the founder's decision: its share is held back.
    const c = await booked(m, { nth: 2 });
    await bothThere(m, c.call);
    await db.update(schema.payments).set({ needsReview: true, reviewReason: "check" }).where(eq(schema.payments.id, (await pay(c.call)).id));
    await decideMemberReview({ paymentId: (await pay(c.call)).id, amountCents: 1500, frozen: null, now: new Date(c.call.endsAt.getTime() + 10 * MIN) });
    const beforeAsk = (await pay(c.call)).transferDueAt!;
    await askForRefund({ callId: c.call.id, customerId: m.member.id, reason: "other", note: "Please look.", seen: null, now: new Date(c.call.endsAt.getTime() + HOUR) });
    const afterAsk = await pay(c.call);
    check("asking for a refund moves the day of a member payment that was already used, as for a card payment", afterAsk.transferDueAt!.getTime() === c.call.endsAt.getTime() + 2 * DAY && afterAsk.transferDueAt! > beforeAsk);
    const held = (await unsentEarnings(new Date(c.call.endsAt.getTime() + 3 * DAY), host.id)).find((row) => row.payment?.id === afterAsk.id);
    check("and its share is held back until the host has answered", held?.heldBack === "request", held?.heldBack);
    await audit("at the end", m);
  });

  // ========================================================================
  // Part 2b: time added during a member's call
  // ========================================================================
  /** A minute before the call's end: asking for more time is open. */
  const nearEnd = (call: Call) => new Date(call.endsAt.getTime() - MIN);
  const callNow = async (call: Call) => (await db.select().from(schema.calls).where(eq(schema.calls.id, call.id)))[0];
  const askMore = (m: Made, call: Call, minutes: number, shown: { paidFrom: "membership" } | { paidFrom: "card"; priceCents: number } | undefined, now = nearEnd(call)) => askForMoreTime({ callId: call.id, customerId: m.member.id, minutes, shown, now });
  // ========================================================================
  // A call paid partly with member time (plans/169-member-time-and-card-for-one-call.md)
  // ========================================================================
  /** Everything the journeys below share: a member with 10 minutes left, and the request as his page would send it. */
  async function partTools() {
    const P = await import("../src/lib/membership/part-call");
    const BK = await import("../src/lib/booking/bookings");
    const { tryHoldOnce, cancelUnpaidAtCutoff } = await import("../src/lib/booking/jobs");
    /** A member whose month has 10 minutes left: $5.00 at the member price of $7.50 for 15 minutes. */
    const tenLeft = async (host: Person): Promise<Made> => {
      const m = await member(host);
      await db.update(months).set({ freeCents: 500, expiredCents: 5500 }).where(eq(months.id, m.monthId));
      return m;
    };
    const ask = async (m: Made, startsAt: Date, over: { shown?: { memberMinutes: number; cardCents: number }; length?: number } = {}) => {
      const offer = (await offerOf(m.host.id))!;
      return askForCall({ customer: m.member, hostId: m.host.id, startsAt, lengthMinutes: over.length ?? 15, note: "", requestKey: randomUUID(), agreedToCardTerms: true, seen: { pricePer15Cents: offer.pricePer15Cents, freeCancelMinutes: offer.freeCancelMinutes, cardTermsVersion: CARD_CONSENT_VERSION }, withMemberTime: over.shown ?? { memberMinutes: 10, cardCents: 333 }, now: new Date() });
    };
    /** The request, with its card saved, waiting for her answer. */
    const send = async (m: Made, startsAt: Date): Promise<Booking> => {
      const asked = await ask(m, startsAt);
      if (asked.booking.stage !== "card") return asked.booking;
      await stripe().setupIntents.confirm(asked.booking.stripeSetupIntentId!, { payment_method: "pm_card_visa", return_url: "https://example.com/return" });
      return BK.finishCardStep({ bookingId: asked.booking.id, customerId: m.member.id, now: new Date() });
    };
    /** Her yes. Gives the call and its two payments. */
    const yes = async (m: Made, booking: Booking) => {
      const { callId } = await BK.accept({ bookingId: booking.id, hostId: m.host.id, now: new Date() });
      return parts(callId);
    };
    const parts = async (callId: string) => {
      const [call] = await db.select().from(schema.calls).where(eq(schema.calls.id, callId));
      const own = (await ownPaymentOf(callId))!;
      const part = (await P.memberPartOf(db, callId))!;
      return { call, own, member: part.payment, part, booking: (await db.select().from(schema.bookings).where(eq(schema.bookings.callId, callId)))[0] };
    };
    const hold = async (callId: string) => {
      const now = await parts(callId);
      return tryHoldOnce({ booking: now.booking, call: now.call, payment: now.own }, new Date());
    };
    /** Moves such a call to another time (into the past, to play it), each payment with its own minutes. */
    const movePart = async (callId: string, startsAt: Date) => {
      const now = await parts(callId);
      const endsAt = new Date(startsAt.getTime() + (now.call.endsAt.getTime() - now.call.startsAt.getTime()));
      const cardUntil = new Date(startsAt.getTime() + (now.part.from.getTime() - now.call.startsAt.getTime()));
      await db.update(schema.calls).set({ startsAt, endsAt }).where(eq(schema.calls.id, callId));
      await db.update(schema.payments).set({ coversFrom: startsAt, coversUntil: cardUntil }).where(eq(schema.payments.id, now.own.id));
      await db.update(schema.payments).set({ coversFrom: cardUntil, coversUntil: endsAt }).where(eq(schema.payments.id, now.member.id));
      await db.update(schema.callExtensions).set({ oldEndsAt: cardUntil, newEndsAt: endsAt }).where(eq(schema.callExtensions.id, now.member.extensionId!));
      return (await parts(callId)).call;
    };
    const anHourAgo = () => new Date(Math.floor((Date.now() - 2 * HOUR) / 1000) * 1000);
    const starts = async (m: Made) => openTimes((await offerOf(m.host.id))!, 15, new Date());
    const hostCaused = async (monthId: string) => (await M(monthId)).hostCausedCents;
    const said = (work: Promise<unknown>) => work.then(() => null, (error: unknown) => (error instanceof Error ? error.message : String(error)));
    return { P, BK, cancelUnpaidAtCutoff, tenLeft, ask, send, yes, parts, hold, movePart, anHourAgo, starts, hostCaused, said };
  }

  journey("Plan 169, the request: the two parts, what refuses it, her no, her yes, and the call she is there for", async () => {
    const T = await partTools();
    const host = await newHost({ lengths: "15,30" });
    const whole = await member(host);
    const offer = (await offerOf(host.id))!;
    check("a member whose time covers a call is offered no call in two parts", (await T.P.partOfferFor(db, { customerId: whole.member.id, hostId: host.id, offer, now: new Date() })) === null);
    const stranger = await person("stranger");
    check("someone who is not a member is offered none", (await T.P.partOfferFor(db, { customerId: stranger.id, hostId: host.id, offer, now: new Date() })) === null);
    const heldOnly = await member(host, { take: false });
    check("a month whose money is still only held gives none (rule 14)", (await T.P.partOfferFor(db, { customerId: heldOnly.member.id, hostId: host.id, offer, now: new Date() })) === null);

    const m = await T.tenLeft(host);
    const shown = await T.P.partOfferFor(db, { customerId: m.member.id, hostId: host.id, offer, now: new Date() });
    check("10 minutes left and a shortest call of 15: his 10 minutes ($5.00) and 5 minutes by card at the regular price ($3.33)", JSON.stringify(shown?.parts) === JSON.stringify({ lengthMinutes: 15, memberMinutes: 10, memberCents: 500, cardMinutes: 5, cardCents: 333 }) && shown?.monthId === m.monthId, shown?.parts);
    const open = await T.starts(m);
    const wrongCents = await refused(T.ask(m, open[0], { shown: { memberMinutes: 10, cardCents: 300 } }));
    const wrongMinutes = await refused(T.ask(m, open[0], { shown: { memberMinutes: 9, cardCents: 333 } }));
    const longer = await refused(T.ask(m, open[0], { length: 30 }));
    check("parts other than the ones that stand now make nothing: another amount, other minutes, a longer call", [wrongCents, wrongMinutes, longer].every((why) => /changed while you were looking/.test(why ?? "")), [wrongCents, wrongMinutes, longer]);
    // The pages (piece 3): her page offers it, the box under a chosen time shows both parts, his home page has the line.
    const HP = await import("../src/lib/profiles/host-page");
    const BP = await import("../src/lib/booking/book-page");
    const HG = await import("../src/lib/home/gather");
    const [{ handle }] = await db.select({ handle: schema.hostProfiles.handle }).from(schema.hostProfiles).where(eq(schema.hostProfiles.userId, host.id));
    const pageOf = async (viewer: Person) => {
      const profile = await HP.hostProfileFor(viewer, handle);
      return profile ? HP.gatherHostPage(viewer, profile, {}, { project: false }) : null;
    };
    // (The paid month is made to end in the middle of an open time's call, for this look only.)
    const monthEnds = (await M(m.monthId)).endsAt!;
    await db.update(months).set({ endsAt: new Date(open[3].getTime() + 10 * MIN) }).where(eq(months.id, m.monthId));
    const pastMonth = await refused(T.ask(m, open[3]));
    const inMonth = await T.P.partOfferFor(db, { customerId: m.member.id, hostId: host.id, offer, now: new Date() });
    const shortMonth = (await pageOf(m.member))?.part?.starts.map((start) => start.getTime()) ?? [];
    await db.update(months).set({ endsAt: monthEnds }).where(eq(months.id, m.monthId));
    check("her page leaves out the times that would end after his paid month", shortMonth.length > 0 && shortMonth.includes(open[2].getTime()) && !shortMonth.includes(open[3].getTime()) && shortMonth.every((start) => start < open[3].getTime()), `${shortMonth.length} times`);
    check("a time that ends after the paid month is refused, with its own sentence", pastMonth === T.P.PART_WORDS.pastMonth && inMonth !== null, pastMonth);
    const notMember = await refused(askForCall({ customer: stranger, hostId: host.id, startsAt: open[0], lengthMinutes: 15, note: "", requestKey: randomUUID(), agreedToCardTerms: true, seen: { pricePer15Cents: 1000, freeCancelMinutes: 0, cardTermsVersion: CARD_CONSENT_VERSION }, withMemberTime: { memberMinutes: 10, cardCents: 333 }, now: new Date() }));
    check("someone who is not a member cannot send such a request", /changed while you were looking/.test(notMember ?? ""), notMember);

    const boxFor = (start: Date) => BP.gatherBookPage(m.member, { userId: host.id }, { start: start.toISOString(), length: undefined, part: "1" }, new Date());
    const homeLine = async () => (await HG.gatherHome({ id: m.member.id, name: "Member", paused: false }, undefined, { diary: false, language: "en" })).memberTime.find((line) => line.handle === handle);
    const onPage = await pageOf(m.member);
    check(
      "her page offers him the call in two parts, at her general times that end inside his month",
      onPage?.memberChosen === null && onPage.part?.memberMinutes === 10 && onPage.part.cardCents === 333 && onPage.part.starts.length > 0 && onPage.part.starts.every((start) => hourInNewYork(start) < 13 && start.getTime() + 15 * MIN <= monthEnds.getTime()),
      onPage?.part ? `${onPage.part.memberMinutes} ${onPage.part.cardCents} ${onPage.part.starts.length}` : "no offer",
    );
    check("a member whose time covers a call gets no such offer on her page", (await pageOf(whole.member))?.part === null);
    const box = await boxFor(open[0]);
    check("the box under the chosen time: 15 minutes, $3.33 for the card, his 10 minutes", box.kind === "ok" && box.minutes === 15 && box.totalCents === 333 && box.paid && box.part?.memberMinutes === 10, box.kind);
    check("his home page has his line, with 10 minutes left", (await homeLine())?.minutesLeft === 10);
    // The phone apps (piece 4): the same offer on her screen, the same box, by the same rules.
    const { hostPageFor } = await import("../src/lib/app-door/host-page");
    const { switchesForApps } = await import("../src/lib/app-door/start");
    const forApps = switchesForApps(await switches());
    const screenOf = async (viewer: Person, memberships: "on" | "off" = "on") => (await hostPageFor({ id: viewer.id }, handle, {}, { ...forApps, memberships }, { counted: false, signedInId: viewer.id }))?.membership?.member ?? null;
    const screen = await screenOf(m.member);
    check(
      "the app's screen of her page: the offer's line, her shortest length, and the times of the website's page",
      screen?.tooLittle === true && screen.part?.words === "15 minutes: your 10 member minutes + $3.33" && screen.part.minutes === 15 && screen.part.starts.join() === (onPage?.part?.starts ?? []).map((start) => start.toISOString()).join(),
      screen?.part?.words,
    );
    check("the app: none for a member whose time covers a call, and none where memberships are off for the apps", (await screenOf(whole.member))?.part === null && (await screenOf(m.member, "off")) === null);
    // (The app's box under a chosen time is checked through the app's own address: scripts/app-booking-check.ts, journey 11.)

    const first = await T.send(m, open[0]);
    check("the request is an ordinary one for the card's part, with the member's part written on it", first.stage === "waiting" && first.source === "customer" && first.lengthMinutes === 15 && first.totalCents === 333 && first.partMonthId === m.monthId && first.memberMinutes === 10 && first.memberCents === 500, first);
    check("nothing is set aside while it waits", (await places(m.monthId)) === "500/0/0/5500/0/0", await places(m.monthId));
    const second = await refused(T.ask(m, open[1]));
    check("one such request at a time", /already have a request that uses your member time/.test(second ?? ""), second);
    check("while it waits, the offer is gone from her page, from the box and from his home page", (await pageOf(m.member))?.part === null && (await boxFor(open[1])).kind === "gone" && (await homeLine()) === undefined);
    const { requestPrice } = await import("../src/lib/booking/request-words");
    check("the request's price says both parts", requestPrice(first, "host").words === "10 min member time + $3.33", requestPrice(first, "host").words);
    const { answerFor, requestPriceShort } = await import("../src/lib/app-door/requests");
    const sure = answerFor(first, "Sam", null, null).sure.map((piece) => (typeof piece === "string" ? piece : "…")).join("");
    check("the app: the host's list and her question before accepting say both parts", requestPriceShort(first) === "10 min member time + $3.33" && /for 10 min member time \+ \$3\.33\?$/.test(sure), sure);
    check("the app: while it waits, the offer is gone from her screen", (await screenOf(m.member))?.part === null);
    await T.BK.decline({ bookingId: first.id, hostId: host.id, now: new Date() });
    check("her no leaves the month as it was", (await places(m.monthId)) === "500/0/0/5500/0/0", await places(m.monthId));

    // The minutes are gone at her yes: the request ends, and she reads only that it can no longer be accepted.
    const gone = await T.send(m, open[1]);
    await db.update(months).set({ freeCents: 0, expiredCents: 6000 }).where(eq(months.id, m.monthId));
    const noMore = await refused(T.BK.accept({ bookingId: gone.id, hostId: host.id, now: new Date() }));
    const ended = await bookingById(gone.id);
    check("with his minutes gone at her yes, the request ends and nothing is made", noMore === T.P.PART_NO_LONGER && ended.stage === "passed_over" && ended.endedReason === T.P.MEMBER_TIME_GONE && ended.callId === null, `${noMore} ${ended.stage} ${ended.endedReason}`);
    check("his time is free again", (await db.select().from(schema.busyEntries).where(eq(schema.busyEntries.bookingId, gone.id))).length === 0);
    await db.update(months).set({ freeCents: 500, expiredCents: 5500 }).where(eq(months.id, m.monthId));

    // Her yes.
    const made = await T.yes(m, await T.send(m, open[2]));
    const fiveIn = made.call.startsAt.getTime() + 5 * MIN;
    check("her yes makes one call of 15 minutes", made.call.endsAt.getTime() - made.call.startsAt.getTime() === 15 * MIN && made.call.pricePer15Cents === 1000 && made.booking.stage === "accepted" && made.booking.payBy !== null);
    check("the call's own payment is the card's: the first 5 minutes, $3.33, waiting for its hold", made.own.kind === "card" && made.own.extensionId === null && made.own.bookedCents === 333 && made.own.coversFrom.getTime() === made.call.startsAt.getTime() && made.own.coversUntil.getTime() === fiveIn && made.own.status === "awaiting_payment", made.own);
    check("the member's part: the last 10 minutes, $5.00, set aside", made.member.kind === "member_call" && made.member.monthId === m.monthId && made.member.bookedCents === 500 && made.member.status === "held" && made.member.coversFrom.getTime() === fiveIn && made.member.coversUntil.getTime() === made.call.endsAt.getTime() && made.member.stripePaymentIntentId === null, made.member);
    const [row] = await db.select().from(schema.callExtensions).where(eq(schema.callExtensions.id, made.member.extensionId!));
    check("it hangs on a row of added time of its own kind, written as accepted", row.kind === "member_part" && row.status === "accepted" && row.paidFrom === "membership" && row.minutes === 10 && row.priceCents === 500);
    check("the month: nothing free, $5.00 set aside", (await places(m.monthId)) === "0/500/0/5500/0/0", await places(m.monthId));
    check("the hold must outlast the whole call, not only the card's minutes", (await T.P.ownHoldMustReach(db, made.call, made.own)).getTime() === made.call.endsAt.getTime());
    const MV = await import("../src/lib/booking/move-call");
    const { MOVE_WORDS } = await import("../src/lib/booking/proposal-words");
    const movable = () => MV.moveFormFor(made.call.id, m.member.id, new Date());
    const withPart = await movable();
    await db.update(schema.bookings).set({ partMonthId: null }).where(eq(schema.bookings.id, made.booking.id));
    const without = await movable();
    await db.update(schema.bookings).set({ partMonthId: m.monthId }).where(eq(schema.bookings.id, made.booking.id));
    check("such a call cannot be moved (rule 12): it is the member's part that refuses it", withPart?.refused?.message === MOVE_WORDS.notMovable && without !== null && !without.refused, `${withPart?.refused?.message} / ${without?.refused?.message}`);
    check("more time during it is an ordinary card's: nothing is offered from the membership", (await addTimeChoices(made.call, new Date())).membershipCovers === undefined);
    check("no request for more time is on record for it", (await extensionViewOf(made.call.id)).open === null && (await extensionViewOf(made.call.id)).last === null);

    check("the card is held with the saved card", (await T.hold(made.call.id)) === "held");
    const call = await T.movePart(made.call.id, T.anHourAgo());
    await attend(call, [[host.id, 0, 900], [m.member.id, 0, 900]]);
    // The card's hold is made to end 20 hours after the call's start, so the money is taken 12 hours before that:
    // 8 hours after the start, long before a member call's own moment (24 hours). The member's part follows the card.
    const { TAKE_BEFORE_EXPIRY_MS } = await import("../src/lib/payments/rules");
    const holdEnds = new Date(call.startsAt.getTime() + 20 * HOUR);
    await db.update(schema.payments).set({ holdExpiresAt: holdEnds }).where(eq(schema.payments.id, made.own.id));
    const cardsMoment = new Date(holdEnds.getTime() - TAKE_BEFORE_EXPIRY_MS + MIN);
    await settleFinishedCalls(new Date(call.startsAt.getTime() + 3 * HOUR));
    const early = await T.parts(call.id);
    check("before the card's moment neither part is taken", early.own.status === "held" && early.member.status === "held", `${early.own.status} ${early.member.status}`);
    await settleFinishedCalls(cardsMoment);
    await reconcileOperations(cardsMoment);
    const done = await T.parts(call.id);
    const intent = await stripe().paymentIntents.retrieve(done.own.stripePaymentIntentId!);
    check("at the card's moment (8 hours after the start here) both parts are decided together: $3.33 charged to the card", done.own.status === "charged" && done.own.chargedCents === 333 && intent.status === "succeeded" && intent.amount_received === 333, `${done.own.status} ${done.own.chargedCents} ${intent.status}`);
    check("and his 10 minutes are used", done.member.status === "charged" && done.member.chargedCents === 500 && (await places(m.monthId)) === "0/0/500/5500/0/0", `${done.member.status} ${await places(m.monthId)}`);
    await audit("after a call in two parts", m);
  });

  journey("Plan 169, cancelling: in time, unpaid, by the host, late; a late host, an absent host, a call never paid for, the membership ending", async () => {
    const T = await partTools();
    const host = await newHost({ lengths: "15,30" });
    const m = await T.tenLeft(host);
    const open = await T.starts(m);

    // He cancels in time.
    const a = await T.yes(m, await T.send(m, open[0]));
    await cancelCall({ call: a.call, payment: a.own, by: "customer", now: new Date() });
    const afterA = await T.parts(a.call.id);
    check("he cancels in time: his minutes come back as his own, and nothing is charged", (await places(m.monthId)) === "500/0/0/5500/0/0" && (await T.hostCaused(m.monthId)) === 0 && afterA.member.status === "closed_uncharged" && afterA.booking.stage === "cancelled", `${await places(m.monthId)} ${await T.hostCaused(m.monthId)} ${afterA.member.status}`);
    await settleCancelledCalls(new Date());
    check("its card payment is closed without a charge", (await T.parts(a.call.id)).own.status === "closed_uncharged", (await T.parts(a.call.id)).own.status);

    // The card is never held: cancelled at the time to pay by, and the minutes come back as his own (rule 9).
    const b = await T.yes(m, await T.send(m, open[1]));
    await T.cancelUnpaidAtCutoff(new Date(b.booking.payBy!.getTime() + MIN));
    const afterB = await T.parts(b.call.id);
    check("a call whose card was not held in time is cancelled as unpaid", afterB.call.cancelledAt !== null && afterB.call.cancelledBy === "admin" && afterB.booking.endedReason === "unpaid", `${afterB.call.cancelledBy} ${afterB.booking.endedReason}`);
    check("his minutes come back as his own, not \"because of the host\"", (await places(m.monthId)) === "500/0/0/5500/0/0" && (await T.hostCaused(m.monthId)) === 0, `${await places(m.monthId)} ${await T.hostCaused(m.monthId)}`);

    // The host cancels, with the card held.
    const c = await T.yes(m, await T.send(m, open[2]));
    check("(held)", (await T.hold(c.call.id)) === "held");
    await cancelCall({ call: c.call, payment: (await T.parts(c.call.id)).own, by: "host", now: new Date() });
    await settleCancelledCalls(new Date());
    await reconcileOperations(new Date());
    const afterC = await T.parts(c.call.id);
    const letGo = await stripe().paymentIntents.retrieve(afterC.own.stripePaymentIntentId!);
    check("she cancels: the hold is let go", afterC.own.status === "closed_uncharged" && letGo.status === "canceled", `${afterC.own.status} ${letGo.status}`);
    check("and his minutes come back \"because of the host\"", (await places(m.monthId)) === "500/0/0/5500/0/0" && (await T.hostCaused(m.monthId)) === 500, `${await places(m.monthId)} ${await T.hostCaused(m.monthId)}`);
    await audit("after three cancellations", m);

    // Late, by him: free while his card is not held, the booked price of both parts once it is.
    const strict = await newHost({ lengths: "15,30", freeCancelMinutes: 1440 });
    const n = await T.tenLeft(strict);
    const later = await T.starts(n);
    const d = await T.yes(n, await T.send(n, later[0]));
    const lateAt = (call: Call) => new Date(call.startsAt.getTime() - HOUR);
    const notHeld = await cancelCall({ call: d.call, payment: d.own, by: "customer", now: lateAt(d.call) });
    check("late, with his card not held yet: free, as for every card booking, and his minutes come back", notHeld === "free" && (await places(n.monthId)) === "500/0/0/5500/0/0", `${notHeld} ${await places(n.monthId)}`);
    const e = await T.yes(n, await T.send(n, later[1]));
    check("(held)", (await T.hold(e.call.id)) === "held");
    const late = await cancelCall({ call: e.call, payment: (await T.parts(e.call.id)).own, by: "customer", now: lateAt(e.call) });
    await settleCancelledCalls(new Date());
    await reconcileOperations(new Date());
    const afterE = await T.parts(e.call.id);
    check("late, with his card held: the card's part is charged and his minutes are used", late === "late_charge" && afterE.own.status === "charged" && afterE.own.chargedCents === 333 && afterE.member.status === "charged" && afterE.member.chargedCents === 500 && (await places(n.monthId)) === "0/0/500/5500/0/0", `${late} ${afterE.own.status} ${afterE.member.status} ${await places(n.monthId)}`);
    await audit("after a late cancellation", n);

    // She comes 5 minutes late: the card's minutes are the first five.
    const q = await T.tenLeft(host);
    const f = await T.yes(q, await T.send(q, (await T.starts(q))[0]));
    check("(held)", (await T.hold(f.call.id)) === "held");
    const lateCall = await T.movePart(f.call.id, T.anHourAgo());
    await attend(lateCall, [[host.id, 300, 900], [q.member.id, 0, 900]]);
    await settle(lateCall);
    await reconcileOperations(callsMoment(lateCall));
    await settle(lateCall);
    const afterF = await T.parts(lateCall.id);
    check("she is 5 minutes late: his card is charged nothing, and his 10 minutes are used", afterF.own.status === "closed_uncharged" && afterF.member.status === "charged" && afterF.member.chargedCents === 500 && (await places(q.monthId)) === "0/0/500/5500/0/0", `${afterF.own.status} ${afterF.member.status} ${afterF.member.chargedCents} ${await places(q.monthId)}`);
    await audit("after a late host", q);

    // A call that was never paid for and ended all the same: it costs nothing, and the minutes are his own again.
    // (On the host with 24 hours' notice: he ended it late, so without "never held" his minutes would count as used.)
    const s = await T.tenLeft(strict);
    const g = await T.yes(s, await T.send(s, (await T.starts(s))[0]));
    const unpaidCall = await T.movePart(g.call.id, T.anHourAgo());
    // (He pressed "End call now" before its start: such a call is not cancelled as unpaid, and its payments are closed when it is over.)
    await db.update(schema.calls).set({ safetyEndedAt: new Date(unpaidCall.startsAt.getTime() - MIN), safetyEndedBy: s.member.id, endedNowBy: "customer", closedAt: new Date(unpaidCall.endsAt.getTime() + MIN) }).where(eq(schema.calls.id, unpaidCall.id));
    await settle(unpaidCall);
    const between = await T.parts(unpaidCall.id);
    await settle(unpaidCall);
    const afterG = await T.parts(unpaidCall.id);
    check("a call that was never paid for by card: the card payment is closed, and the minutes come back as his own", afterG.own.status === "closed_uncharged" && afterG.own.heldAt === null && afterG.member.status === "closed_uncharged" && (await places(s.monthId)) === "500/0/0/5500/0/0" && (await T.hostCaused(s.monthId)) === 0, `${between.own.status}/${between.member.status} then ${afterG.own.status}/${afterG.member.status} ${await places(s.monthId)} ${await T.hostCaused(s.monthId)}`);

    // She does not come at all.
    const r = await T.tenLeft(host);
    const h = await T.yes(r, await T.send(r, (await T.starts(r))[0]));
    check("(held)", (await T.hold(h.call.id)) === "held");
    const missed = await T.movePart(h.call.id, T.anHourAgo());
    await attend(missed, [[r.member.id, 0, 900]]);
    await settle(missed);
    await reconcileOperations(callsMoment(missed));
    await settle(missed);
    const afterH = await T.parts(missed.id);
    check("she does not come: nothing is charged, and his minutes come back \"because of the host\"", afterH.own.status === "closed_uncharged" && afterH.member.status === "closed_uncharged" && (await places(r.monthId)) === "500/0/0/5500/0/0" && (await T.hostCaused(r.monthId)) === 500, `${afterH.own.status} ${afterH.member.status} ${await places(r.monthId)} ${await T.hostCaused(r.monthId)}`);
    await audit("after an unpaid call and a missed one", r);

    // The membership ends before such a call (rule 18).
    const i = await T.yes(r, await T.send(r, (await T.starts(r))[0]));
    check("(held)", (await T.hold(i.call.id)) === "held");
    await E.endByHost({ membershipId: r.membershipId, hostId: host.id, now: new Date() });
    await helper(new Date());
    await settleCancelledCalls(new Date());
    await reconcileOperations(new Date());
    const afterI = await T.parts(i.call.id);
    check("the membership ends: the call is cancelled with his other member calls, and the hold is let go", afterI.call.cancelledAt !== null && afterI.own.status === "closed_uncharged" && afterI.member.status === "closed_uncharged" && afterI.booking.stage === "cancelled", `${afterI.call.cancelledAt} ${afterI.own.status} ${afterI.member.status}`);
    check("nothing of the month stays set aside", (await M(r.monthId)).setAsideCents === 0, await places(r.monthId));
  });

  const requestsOf = (call: Call) => db.select().from(schema.callExtensions).where(eq(schema.callExtensions.callId, call.id)).orderBy(schema.callExtensions.createdAt);
  const requestById = async (id: string) => (await db.select().from(schema.callExtensions).where(eq(schema.callExtensions.id, id)))[0];
  const paymentOfRequest = async (extensionId: string) => (await db.select().from(schema.payments).where(eq(schema.payments.extensionId, extensionId)))[0];
  /** What the screen would be told, or the changed way a press was answered with. */
  const changedTo = (work: Promise<unknown>) => work.then(() => null, (error: unknown) => (error instanceof WayChanged ? error.way : Promise.reject(error)));

  journey("Extra time from the membership: asked, accepted, used in part, declined, not answered", async () => {
    const host = await newHost();
    const m = await member(host);
    const a = await booked(m, { nth: 0 });
    const choices = await addTimeChoices(a.call, nearEnd(a.call));
    // $45.00 free at $7.50 per 15 minutes: 90 minutes of money, but one request is 60 minutes at most.
    check("the choices say what the membership covers", choices.fits >= 15 && choices.membershipCovers === 90, `${choices.fits} ${choices.membershipCovers}`);
    const notShown = await changedTo(askMore(m, a.call, 10, undefined));
    const shownCard = await changedTo(askMore(m, a.call, 10, { paidFrom: "card", priceCents: 500 }));
    check("a press that does not say what was shown, or says \"by card\" when the membership covers it, asks nothing and is told the way as it is", notShown?.paidFrom === "membership" && shownCard?.paidFrom === "membership" && shownCard.priceCents === 500 && (await requestsOf(a.call)).length === 0 && (await places(m.monthId)) === "4500/1500/0/0/0/0", `${JSON.stringify(notShown)} ${JSON.stringify(shownCard)}`);

    const asked = await askMore(m, a.call, 10, { paidFrom: "membership" });
    const request = await requestById(asked.extensionId);
    const itsPayment = await paymentOfRequest(asked.extensionId);
    check("10 more minutes from the membership: the host is asked at once, and $5.00 is set aside as a payment of its own for exactly those minutes", asked.state === "waiting" && request.paidFrom === "membership" && request.priceCents === 500 && itsPayment.kind === "member_call" && itsPayment.status === "held" && itsPayment.bookedCents === 500 && itsPayment.monthId === m.monthId && itsPayment.stripePaymentIntentId === null && itsPayment.feeFixedCents === 0 && itsPayment.coversFrom.getTime() === a.call.endsAt.getTime() && itsPayment.coversUntil.getTime() === a.call.endsAt.getTime() + 10 * MIN && (await places(m.monthId)) === "4000/2000/0/0/0/0", `${asked.state} ${await places(m.monthId)}`);
    check("a second request while one is open is refused", /already asked/.test((await refused(askMore(m, a.call, 5, { paidFrom: "membership" }))) ?? ""));
    await answerExtension({ extensionId: asked.extensionId, hostId: host.id, accept: true, now: new Date(a.call.endsAt.getTime() - 30_000) });
    const longer = await callNow(a.call);
    check("the host says yes: the same call runs 10 minutes longer", longer.endsAt.getTime() === a.call.endsAt.getTime() + 10 * MIN && (await requestById(asked.extensionId)).status === "accepted" && (await bookingById(a.booking.id)).totalCents === 2000);
    // The host stays for the 30 minutes and 5 of the 10 added ones.
    await attend(longer, [[host.id, 0, 2100], [m.member.id, 0, 2400]]);
    await settle(longer);
    const [own, extra] = [await pay(longer), await paymentOfRequest(asked.extensionId)];
    check("each payment is used for its own stretch: $15.00 for the call, $2.50 for the 5 added minutes the host was there", own.chargedCents === 1500 && extra.status === "charged" && extra.chargedCents === 250, `${own.chargedCents} ${extra.status} ${extra.chargedCents}`);
    // 4.9% of $15.00 is 74 cents, of $2.50 is 12 cents; the month's 30 cents once, on whichever was used first.
    check("the month's 30 cents are placed once, with no extra 30 cents for the added time", (own.originalFeeCents ?? 0) + (extra.originalFeeCents ?? 0) === 116 && [own.feeFixedCents, extra.feeFixedCents].sort().join() === "0,30", `${own.originalFeeCents} ${extra.originalFeeCents}`);
    check("what the added time did not use comes back, because of the host", (await places(m.monthId)) === "4250/0/1750/0/0/0" && (await M(m.monthId)).hostCausedCents === 250, `${await places(m.monthId)} ${(await M(m.monthId)).hostCausedCents}`);

    const b = await booked(m, { nth: 3 });
    const second = await askMore(m, b.call, 5, { paidFrom: "membership" });
    check("(5 more minutes asked on another call: $2.50 set aside)", (await places(m.monthId)) === "2500/1750/1750/0/0/0", await places(m.monthId));
    await answerExtension({ extensionId: second.extensionId, hostId: host.id, accept: false, now: nearEnd(b.call) });
    const declined = await paymentOfRequest(second.extensionId);
    check("declined: the money is back where it came from, once, and not as \"because of the host\"", (await requestById(second.extensionId)).status === "declined" && declined.status === "closed_uncharged" && (await places(m.monthId)) === "2750/1500/1750/0/0/0" && (await M(m.monthId)).hostCausedCents === 250, `${declined.status} ${await places(m.monthId)}`);
    const third = await askMore(m, b.call, 5, { paidFrom: "membership" });
    await closeFinishedExtensions(new Date(b.call.endsAt.getTime() + MIN));
    check("not answered before the call ends: it runs out and the money is back", (await requestById(third.extensionId)).status === "ran_out" && (await paymentOfRequest(third.extensionId)).status === "closed_uncharged" && (await places(m.monthId)) === "2750/1500/1750/0/0/0", await places(m.monthId));
    // The app stops after a request was marked as ended and before its money was back: the helper's scan finishes it.
    const fourth = await askMore(m, b.call, 5, { paidFrom: "membership" });
    await db.update(schema.callExtensions).set({ status: "declined", endedReason: "check", decidedAt: new Date() }).where(eq(schema.callExtensions.id, fourth.extensionId));
    check("(a request marked as ended, its money still set aside)", (await paymentOfRequest(fourth.extensionId)).status === "held" && (await places(m.monthId)) === "2500/1750/1750/0/0/0");
    await closeFinishedExtensions(nearEnd(b.call));
    await closeFinishedExtensions(nearEnd(b.call));
    check("the helper gives it back, once", (await paymentOfRequest(fourth.extensionId)).status === "closed_uncharged" && (await places(m.monthId)) === "2750/1500/1750/0/0/0", await places(m.monthId));
    // An accepted request is never given back that way.
    const fifth = await askMore(m, b.call, 5, { paidFrom: "membership" });
    await answerExtension({ extensionId: fifth.extensionId, hostId: host.id, accept: true, now: new Date(b.call.endsAt.getTime() - 30_000) });
    await closeFinishedExtensions(new Date(b.call.endsAt.getTime() + HOUR));
    check("an accepted request keeps its money set aside until the call is settled", (await paymentOfRequest(fifth.extensionId)).status === "held" && (await places(m.monthId)) === "2500/1750/1750/0/0/0", await places(m.monthId));
    const bLonger = await callNow(b.call);
    const sixth = await askMore(m, bLonger, 5, { paidFrom: "membership" });
    await answerExtension({ extensionId: sixth.extensionId, hostId: host.id, accept: false, now: nearEnd(bLonger) });
    check("after five requests on one call, a sixth is refused", /as often as one call allows/.test((await refused(askMore(m, bLonger, 5, { paidFrom: "membership" }))) ?? "") && (await requestsOf(b.call)).length === 5);
    await bothThere(m, bLonger);
    await settle(bLonger);
    check("the longer call is settled: the call and its accepted 5 minutes are used", (await pay(bLonger)).chargedCents === 1500 && (await paymentOfRequest(fifth.extensionId)).chargedCents === 250 && (await places(m.monthId)) === "2500/0/3500/0/0/0", await places(m.monthId));
    await audit("after extra time from the membership", m);
  });

  // ========================================================================
  journey("Extra time by card, and a way to pay that changes between the screen and the press", async () => {
    const host = await newHost();
    const m = await member(host);
    const a = await booked(m, { nth: 0 });
    // The rest of the month's money is gone (booked elsewhere, say): $1.00 is left.
    await db.update(months).set({ freeCents: 100, expiredCents: 4400 }).where(eq(months.id, m.monthId));
    const choices = await addTimeChoices(a.call, nearEnd(a.call));
    // $1.00 at $7.50 per 15 minutes is 2 minutes: less than the 5 minutes a request must have, so every request is paid by card.
    check("when the membership does not cover a request, the choices say so", choices.membershipCovers === 2, choices.membershipCovers);
    const stale = await changedTo(askMore(m, a.call, 5, { paidFrom: "membership" }));
    check("shown as \"from your membership\" when the money has just gone: nothing is asked or charged, and the card price comes back", stale?.paidFrom === "card" && stale.priceCents === 250 && (await requestsOf(a.call)).length === 0, JSON.stringify(stale));
    const wrongPrice = await changedTo(askMore(m, a.call, 5, { paidFrom: "card", priceCents: 200 }));
    check("a card price that is not the one in force is not charged either", wrongPrice?.paidFrom === "card" && wrongPrice.priceCents === 250 && (await requestsOf(a.call)).length === 0);

    const asked = await askMore(m, a.call, 5, { paidFrom: "card", priceCents: 250 });
    const request = await requestById(asked.extensionId);
    const itsPayment = await paymentOfRequest(asked.extensionId);
    const card = (await db.select().from(schema.membershipCards).where(and(eq(schema.membershipCards.membershipId, m.membershipId), sql`${schema.membershipCards.retiredAt} is null`)))[0];
    const intent = await stripe().paymentIntents.retrieve(itsPayment.stripePaymentIntentId!);
    check("5 more minutes by card: an ordinary card payment of its own, held on the membership's card, with the usual fee terms", asked.state === "waiting" && request.paidFrom === "card" && request.priceCents === 250 && itsPayment.kind === "card" && itsPayment.status === "held" && itsPayment.monthId === null && itsPayment.feeFixedCents === 30 && itsPayment.feePercentBps === 490 && itsPayment.feeForeignCardBps === 150 && intent.status === "requires_capture" && intent.amount === 250 && intent.payment_method === card.stripePaymentMethodId, `${asked.state} ${itsPayment.kind} ${itsPayment.status} ${intent.status}`);
    check("nothing of the month moved for it", (await places(m.monthId)) === "100/1500/0/4400/0/0", await places(m.monthId));
    await answerExtension({ extensionId: asked.extensionId, hostId: host.id, accept: true, now: new Date(a.call.endsAt.getTime() - 30_000) });
    const longer = await callNow(a.call);
    await bothThere(m, longer);

    // One refund request for the whole call, answered for each charge.
    await askForRefund({ callId: longer.id, customerId: m.member.id, reason: "other", note: "Please look.", seen: null, now: new Date(longer.endsAt.getTime() + HOUR) });
    const view = await requestViewOf(longer);
    check("one refund request covers both charges of the call, each to be answered", view?.open.length === 2 && view.open.some((p) => p.kind === "member_call") && view.open.some((p) => p.kind === "card"));
    await answerRequest({ callId: longer.id, by: host.id, as: "host", answers: [{ paymentId: (await pay(longer)).id, choice: "less", refundCents: 500 }, { paymentId: itsPayment.id, choice: "full" }], message: null, now: new Date(longer.endsAt.getTime() + 2 * HOUR) });
    const [own, extra] = [await pay(longer), await paymentOfRequest(asked.extensionId)];
    const charged = await stripe().paymentIntents.retrieve(extra.stripePaymentIntentId!);
    // $2.50 by card: 4.9% is 12 cents, plus the usual 30 cents of a card payment.
    check("the answer is applied to each: $10.00 used from the membership and $5.00 back; $2.50 charged to the card with its own fee", own.chargedCents === 1000 && own.loweredBy === "host" && extra.status === "charged" && extra.chargedCents === 250 && extra.originalFeeCents === 42 && charged.status === "succeeded" && charged.amount_received === 250 && (await ledger({ paymentId: extra.id }, "customer_charge")).total === 250, `${own.chargedCents} ${extra.status} ${extra.chargedCents} ${extra.originalFeeCents} ${charged.status}`);
    check("the card charge is no part of the month: its places only show the call's own money", (await places(m.monthId)) === "600/0/1000/4400/0/0" && (await M(m.monthId)).hostCausedCents === 500, await places(m.monthId));

    // Shown as "by card" when membership money has just come back: nothing is charged, and the membership's way is shown.
    const b = await booked(m, { nth: 3 }).catch(() => null);
    check("(with $6.00 left a 30-minute call cannot be booked; the month gets its money back for the next checks)", b === null);
    await db.update(months).set({ freeCents: 4500, expiredCents: 500 }).where(eq(months.id, m.monthId));
    const c = await booked(m, { nth: 3 });
    const back = await changedTo(askMore(m, c.call, 5, { paidFrom: "card", priceCents: 250 }));
    check("shown as \"by card\" when the membership covers it now: nothing is charged, and \"from your membership\" comes back for another press", back?.paidFrom === "membership" && (await requestsOf(c.call)).length === 0, JSON.stringify(back));

    // Across the month's end: the longer call would end after the month, so it is paid by card.
    await db.update(months).set({ endsAt: new Date(c.call.endsAt.getTime() + 7 * MIN) }).where(eq(months.id, m.monthId));
    const atEnd = await addTimeChoices(c.call, nearEnd(c.call));
    check("only as many minutes as end before the month ends are paid from the membership", atEnd.membershipCovers === 7, atEnd.membershipCovers);
    const five = await askMore(m, c.call, 5, { paidFrom: "membership" });
    await answerExtension({ extensionId: five.extensionId, hostId: host.id, accept: false, now: nearEnd(c.call) });
    const pastEnd = await changedTo(askMore(m, c.call, 10, { paidFrom: "membership" }));
    const tenByCard = await askMore(m, c.call, 10, { paidFrom: "card", priceCents: 500 });
    check("10 minutes that would run past the month's end are paid by card, in full: one request is never split", pastEnd?.paidFrom === "card" && pastEnd.priceCents === 500 && (await requestById(tenByCard.extensionId)).paidFrom === "card" && (await paymentOfRequest(tenByCard.extensionId)).kind === "card" && (await paymentOfRequest(tenByCard.extensionId)).bookedCents === 500);
    await answerExtension({ extensionId: tenByCard.extensionId, hostId: host.id, accept: false, now: nearEnd(c.call) });
    const letGo = await stripe().paymentIntents.retrieve((await paymentOfRequest(tenByCard.extensionId)).stripePaymentIntentId!);
    check("declined: the card's hold is let go", (await paymentOfRequest(tenByCard.extensionId)).status === "closed_uncharged" && letGo.status === "canceled", letGo.status);

    // A booking and added time for the last free money at the same moment.
    const racer = await member(host);
    const d = await booked(racer, { nth: 6 });
    await db.update(months).set({ freeCents: 1500, expiredCents: 3000 }).where(eq(months.id, racer.monthId));
    const open = (await times(racer)).filter((at) => hourInNewYork(at) < 13);
    const race = await Promise.allSettled([book(racer, open[9]), askMore(racer, d.call, 30, { paidFrom: "membership" })]);
    const month = await M(racer.monthId);
    const bookedIt = race[0].status === "fulfilled" && race[0].value.outcome === "booked";
    const askedIt = race[1].status === "fulfilled";
    check("a booking and added time for the last $15.00 at the same moment: exactly one gets it, and the other is refused by a rule", bookedIt !== askedIt && month.freeCents === 0 && month.setAsideCents === 3000 && race.every((r) => r.status === "fulfilled" || r.reason instanceof BookingError || r.reason instanceof WayChanged), `${race.map(whyNot)} ${placesOf(month).join("/")}`);

    // The membership ends while a request is open, on a call that is under way.
    const e = await member(host);
    const live = await moveCall((await booked(e, { nth: 8 })).call, new Date(Date.now() - 29 * MIN));
    const openOne = await askForMoreTime({ callId: live.id, customerId: e.member.id, minutes: 5, shown: { paidFrom: "membership" } });
    await E.endByHost({ membershipId: e.membershipId, hostId: host.id, now: new Date() });
    await helper(new Date());
    check("the membership ends while a request is open: the call under way and the request are left alone", !(await callNow(live)).cancelledAt && (await requestById(openOne.extensionId)).status === "open" && (await paymentOfRequest(openOne.extensionId)).status === "held");
    await closeFinishedExtensions(new Date(live.endsAt.getTime() + MIN));
    const ended = await M(e.monthId);
    const endedKey = ["callreturn", (await paymentOfRequest(openOne.extensionId)).id, "request_ended"].join(":");
    const owedForIt = (await refundsOf(e.monthId)).filter((line) => line.sourceKey === endedKey);
    // $60.00 paid: $15.00 still set aside for the call under way, and all the rest owed back ($42.50 free at the ending, and this request's $2.50).
    check("when the request runs out, exactly its $2.50 is owed to the card, once, because the membership has ended", (await paymentOfRequest(openOne.extensionId)).status === "closed_uncharged" && owedForIt.length === 1 && owedForIt[0].amountCents === 250 && ended.setAsideCents === 1500 && ended.freeCents === 0 && ended.toPayBackCents + ended.paidBackCents === 4500, `${owedForIt.map((line) => line.amountCents)} ${placesOf(ended).join("/")}`);
    const noCard = await refused(askForMoreTime({ callId: live.id, customerId: e.member.id, minutes: 5, shown: { paidFrom: "card", priceCents: 250 }, now: new Date(live.endsAt.getTime() - 30_000) }));
    check("after the ending, more time on that call cannot be paid by card either: the membership's card is no longer saved", /no saved card/.test(noCard ?? ""), noCard);
    await audit("the ended membership", e, { owed: true });
    await audit("after extra time by card", m);
  });

  // ========================================================================
  journey("A member's call with time added by card: each payment's own moment, one request, and the health check", async () => {
    const host = await newHost();
    const m = await member(host);
    const a = await booked(m, { nth: 0 });
    await db.update(months).set({ freeCents: 0, expiredCents: 4500 }).where(eq(months.id, m.monthId));
    const asked = await askMore(m, a.call, 10, { paidFrom: "card", priceCents: 500 });
    await answerExtension({ extensionId: asked.extensionId, hostId: host.id, accept: true, now: new Date(a.call.endsAt.getTime() - 30_000) });
    const call = await callNow(a.call);
    await bothThere(m, call);
    // The card's hold is short: it ends 20 hours after the call's start, so its money must be taken 12 hours before that.
    const extra = await paymentOfRequest(asked.extensionId);
    await db.update(schema.payments).set({ holdExpiresAt: new Date(call.startsAt.getTime() + 20 * HOUR) }).where(eq(schema.payments.id, extra.id));
    const plan = await moneyPlan(call);
    check("the call's own moments do not move: the member can ask for the full 24 hours, whatever the card's hold", plan.timing?.askBy.getTime() === call.startsAt.getTime() + DAY && (await askBy(call, new Date(call.startsAt.getTime() + 23 * HOUR)))?.getTime() === call.startsAt.getTime() + DAY);
    const finished = await callNow(call);
    check("before the card payment's own moment, nothing is late", (await callOverdue(finished, new Date(call.startsAt.getTime() + 8 * HOUR))) === false);
    check("5 minutes past the card payment's own moment (8 hours after the start), it is reported late, though the member's part is not due yet", (await callOverdue(finished, new Date(call.startsAt.getTime() + 8 * HOUR + 6 * MIN))) === true);
    await settleFinishedCalls(new Date(call.startsAt.getTime() + 7 * HOUR));
    check("before its own moment the card charge is not taken", (await paymentOfRequest(asked.extensionId)).status === "held");
    await settleFinishedCalls(new Date(call.startsAt.getTime() + 8 * HOUR + MIN));
    const takenEarly = await paymentOfRequest(asked.extensionId);
    check("the card charge is taken at its own moment, early; the member's part waits for the call's moment", takenEarly.status === "charged" && takenEarly.chargedCents === 500 && (await pay(call)).status === "held", `${takenEarly.status} ${(await pay(call)).status}`);
    check("after that nothing is late until the call's moment", (await callOverdue(finished, new Date(call.startsAt.getTime() + 12 * HOUR))) === false);

    // The member asks at hour 10: one request. The member's part can still be lowered; the card's part was taken, so it is refunded.
    await askForRefund({ callId: call.id, customerId: m.member.id, reason: "other", note: "Please look.", seen: null, now: new Date(call.startsAt.getTime() + 10 * HOUR) });
    const view = await requestViewOf(call);
    check("the one request lists what can still be lowered: the member's part", view?.open.length === 1 && view.open[0].kind === "member_call");
    await answerRequest({ callId: call.id, by: host.id, as: "host", answers: [{ paymentId: (await pay(call)).id, choice: "less", refundCents: 600 }], message: null, now: new Date(call.startsAt.getTime() + 11 * HOUR) });
    check("answered for the member's part: $9.00 used, $6.00 back", (await pay(call)).chargedCents === 900 && (await M(m.monthId)).freeCents === 600, await places(m.monthId));
    await refundPayment({ paymentId: takenEarly.id, amountCents: 200, decidedBy: host.id, decidedAs: "host", reason: null, requestId: randomUUID() });
    const refunded = await paymentOfRequest(asked.extensionId);
    check("and refunded for the card's part: $2.00 back to the card at Stripe", refunded.refundedCents === 200 && (await stripe().refunds.list({ payment_intent: refunded.stripePaymentIntentId!, limit: 5 })).data.some((r) => r.amount === 200 && r.status === "succeeded"), refunded.refundedCents);

    // A frozen month beside a card payment: the member's part is not reported, the card's part still is.
    const n = await member(host);
    const b = await booked(n, { nth: 3 });
    await db.update(months).set({ freeCents: 0, expiredCents: 4500 }).where(eq(months.id, n.monthId));
    const more = await askMore(n, b.call, 10, { paidFrom: "card", priceCents: 500 });
    await answerExtension({ extensionId: more.extensionId, hostId: host.id, accept: true, now: new Date(b.call.endsAt.getTime() - 30_000) });
    const second = await moveCall(await callNow(b.call), new Date(Date.now() - 2 * HOUR));
    await db.update(schema.payments).set({ coversFrom: new Date(second.startsAt.getTime() + 30 * MIN), coversUntil: second.endsAt }).where(eq(schema.payments.extensionId, more.extensionId));
    await db.update(schema.payments).set({ coversFrom: second.startsAt, coversUntil: new Date(second.startsAt.getTime() + 30 * MIN) }).where(and(eq(schema.payments.callId, second.id), sql`${schema.payments.extensionId} is null`));
    await bothThere(n, second);
    await E.recordMonthDispute(n.monthId, "open", new Date());
    const late = new Date(second.startsAt.getTime() + DAY + HOUR);
    check("beside a frozen month the card's part is still reported when it is late", (await callOverdue(await callNow(second), late)) === true);
    await settleFinishedCalls(late);
    check("it is taken as usual, and the member's part of the frozen month stays set aside and is not reported", (await paymentOfRequest(more.extensionId)).status === "charged" && (await pay(second)).status === "held" && (await callOverdue(await callNow(second), new Date(late.getTime() + HOUR))) === false, `${(await paymentOfRequest(more.extensionId)).status} ${(await pay(second)).status}`);
    check("the frozen month's places did not move", (await places(n.monthId)) === "0/1500/0/4500/0/0", await places(n.monthId));
    await audit("the frozen month beside a card payment", n, { frozen: true });
    await audit("after the mixed call", m);
  });

  // ========================================================================
  if (process.argv.includes("--payouts")) {
    journey("Collecting: a member call's share reaches the host through \"Collect earnings\", from the month's own charge", async () => {
      const { refreshPayoutsReady, getHostSettings } = await import("../src/lib/payments/hosts");
      const [seeded] = await db.select().from(schema.user).where(eq(schema.user.email, "host@test.local"));
      const settings = seeded ? await getHostSettings(seeded.id) : null;
      const ready = seeded && settings?.stripeAccountId ? await refreshPayoutsReady(seeded.id) : false;
      check("the test host's payout account is ready", Boolean(ready));
      if (!seeded || !settings?.stripeAccountId || !ready) return console.log("   Set up payouts for host@test.local on the Hosting page first.");
      const account = settings.stripeAccountId;
      const host = await newHost();
      // One payout account belongs to one host at a time, so the new host takes over the test account for this journey.
      const give = (from: string, to: string) =>
        db.transaction(async (tx) => {
          await tx.update(schema.hostSettings).set({ stripeAccountId: null, payoutsReady: false }).where(eq(schema.hostSettings.userId, from));
          await tx.update(schema.hostSettings).set({ stripeAccountId: account, payoutsReady: true }).where(eq(schema.hostSettings.userId, to));
        });
      await give(seeded.id, host.id);
      try {
        const press = (now: Date) => collectEarnings({ collectionId: randomUUID(), hostId: host.id, startedBy: host.id, now }).then(() => null, (error: unknown) => error as Error);
        const m = await member(host);
        const a = await booked(m, { nth: 0 });
        const b = await booked(m, { nth: 1 });
        await bothThere(m, a.call);
        await bothThere(m, b.call);
        check("nothing of a member's call can be collected while its money is only set aside", (await press(new Date(b.call.endsAt.getTime() + 3 * DAY))) instanceof MoneyError);
        await settle(a.call);
        await settle(b.call);
        const early = await press(new Date(a.call.endsAt.getTime() + DAY - MIN));
        check("a member call's share cannot be collected before 24 hours after the call", early instanceof MoneyError && (await pay(a.call)).transferStatus === "not_due", early?.message);
        // A card call with the same host, charged the ordinary way.
        const caller = await person("caller");
        const startsAt = new Date(Math.ceil((Date.now() + 600_000) / 1000) * 1000);
        const paid = await db.transaction(async (tx) => {
          const [call] = await tx.insert(schema.calls).values({ hostId: host.id, customerId: caller.id, startsAt, endsAt: new Date(startsAt.getTime() + 15 * MIN), roomName: `membercalls-${randomUUID()}`, pricePer15Cents: 1000 }).returning();
          await createPaymentForCall(tx, call);
          const [payment] = await tx.select().from(schema.payments).where(eq(schema.payments.callId, call.id));
          return { call, payment };
        });
        await startHold({ payment: paid.payment, call: paid.call, customer: caller, now: new Date() });
        const [withIntent] = await db.select().from(schema.payments).where(eq(schema.payments.id, paid.payment.id));
        await stripe().paymentIntents.confirm(withIntent.stripePaymentIntentId!, { payment_method: "pm_card_visa", return_url: "https://example.com/return" });
        await syncHold(paid.payment.id, new Date());
        await attend(paid.call, [[host.id, 0, 900], [caller.id, 0, 900]]);
        await settleFinishedCalls(new Date(startsAt.getTime() + DAY + 4 * MIN));
        const cardShare = async () => (await db.select().from(schema.payments).where(eq(schema.payments.id, paid.payment.id)))[0];
        check("(the card call was charged $10.00: the host's share is $9.21)", (await cardShare()).originalHostShareCents === 921, (await cardShare()).status);

        const pressed = await press(new Date(b.call.endsAt.getTime() + 3 * DAY));
        const [pa, pb, pc] = [await pay(a.call), await pay(b.call), await cardShare()];
        // $13.96 (with the month's 30 cents) + $14.26 + $9.21 = $37.43; one 25-cent payout fee: $37.18 sent.
        const sent = (pa.transferCents ?? 0) + (pb.transferCents ?? 0) + (pc.transferCents ?? 0);
        const fees = (pa.payoutFeeCents ?? 0) + (pb.payoutFeeCents ?? 0) + (pc.payoutFeeCents ?? 0);
        check("one press sends two member calls' shares and a card call's share together, with one payout fee", pressed === null && [pa, pb, pc].every((p) => p.transferStatus === "sent") && sent === 3718 && fees === 25, `${pressed?.message} ${pa.transferStatus} ${pb.transferStatus} ${pc.transferStatus} ${sent} ${fees}`);
        const month = await M(m.monthId);
        const inMonthsGroup = (await stripe().transfers.list({ transfer_group: m.monthId, limit: 10 })).data;
        const inCallsGroup = (await stripe().transfers.list({ transfer_group: paid.call.id, limit: 10 })).data;
        check(
          "at Stripe: the member calls' transfers name the month's charge and group, the card call's its own",
          inMonthsGroup.length === 2 && inMonthsGroup.every((t) => t.source_transaction === month.stripeChargeId && t.destination === account) && inCallsGroup.length === 1 && inCallsGroup[0].source_transaction === pc.stripeChargeId && sum([...inMonthsGroup, ...inCallsGroup].map((t) => t.amount)) === 3718,
          `${inMonthsGroup.length} ${inCallsGroup.length}`,
        );
        check("what went to the host from the month is never more than what was used", sum(inMonthsGroup.map((t) => t.amount)) <= month.usedCents);
        const tooLate = await refused(giveTimeBack({ paymentId: pa.id, amountCents: 100, decidedBy: host.id, decidedAs: "host", reason: null, requestId: randomUUID() }));
        check("once the share is collected, the host can no longer give time back", /already been paid/.test(tooLate ?? ""), tooLate);
        await audit("after collecting", m);

        // ---- Plan 50, part 2: the founder gives time back after she collected, and she owes her share of it back. ----
        // (A founder of this run's own, so that this part is never skipped; taken away again below.)
        const boss = await person("founder");
        await db.insert(schema.admins).values({ userId: boss.id });
        {
          const TB = await import("../src/lib/disputes/takeback");
          const FR = await import("../src/lib/payments/founder-refund");
          const { DOCUMENTS } = await import("../src/legal/versions");
          const { currentSplit } = await import("../src/lib/payments/actions");
          const { sendPayBack, payBackFailedLate } = await import("../src/lib/membership/payback");
          // A published Host Agreement, made up for this run and known to this process only (as owed-check does).
          const today = new Date().toISOString().slice(0, 10);
          const published = { version: `check-${randomUUID().slice(0, 8)}`, effectiveFrom: today, addedOn: today, draft: false, summary: "" };
          DOCUMENTS["host-agreement"].versions.push(published);
          let debtId: string | null = null;
          try {
            await db.insert(schema.agreementAcceptances).values({ userId: host.id, document: "host-agreement", version: published.version, occasion: "host_application", acceptedAt: new Date(Date.now() - DAY) });
            const why = "The call was cut short by a fault of ours.";
            const asFounder = (over: Partial<Parameters<typeof giveTimeBack>[0]> = {}) => giveTimeBack({ paymentId: pa.id, amountCents: 300, decidedBy: boss.id, decidedAs: "admin", reason: why, requestId: randomUUID(), ...over });
            const noMark = await refused(asFounder());
            const noReason = await refused(asFounder({ afterCollection: true, reason: null }));
            const stale = await refused(asFounder({ afterCollection: true, shownCollected: false }));
            check("after collection the founder too is refused without the refund page's mark, without a reason, and from a form drawn before she collected", /already been paid/.test(noMark ?? "") && /Say why/.test(noReason ?? "") && /since this page was drawn/.test(stale ?? ""), `${noMark} | ${noReason} | ${stale}`);
            const monthWas = await M(m.monthId);
            const rid = randomUUID();
            const to = await asFounder({ afterCollection: true, shownCollected: true, requestId: rid });
            const again = await asFounder({ afterCollection: true, shownCollected: true, requestId: rid });
            const [paNow, monthNow] = [await pay(a.call), await M(m.monthId)];
            const [line] = await db.select().from(schema.refunds).where(eq(schema.refunds.id, rid));
            const lost = currentSplit(pa).hostShareCents - currentSplit(paNow).hostShareCents;
            check("from the founder's refund page it is given back: its money is owed to the member's card although the member could still book from the month (never free again), and once however often it is pressed", to === "card" && again === "card" && monthNow.status === "running" && monthNow.usedCents === monthWas.usedCents - 300 && monthNow.toPayBackCents === monthWas.toPayBackCents + 300 && monthNow.freeCents === monthWas.freeCents && (await db.select().from(schema.refunds).where(eq(schema.refunds.paymentId, pa.id))).length === 1, { to, again, was: monthWas.usedCents, now: monthNow.usedCents, status: monthNow.status });
            check("her share stays \"sent\" and is smaller; the line says what her share lost and its place, and has no refund at Stripe", paNow.transferStatus === "sent" && paNow.transferCents === pa.transferCents && paNow.refundedCents === pa.refundedCents + 300 && lost > 0 && line?.status === "done" && line.afterCollection && line.stripeRefundId === null && line.shareBeforeCents === currentSplit(pa).hostShareCents && line.shareAfterCents === currentSplit(paNow).hostShareCents && line.hostOwesCents === lost && line.afterCollectionNo === 1 && line.reason === why, line);
            const mine = { disputeIds: [], refundIds: [rid] };
            const debtNow = async () => (await db.select().from(schema.hostDebts).where(eq(schema.hostDebts.refundId, rid)))[0];
            const owedLine = async () => (await db.select().from(schema.membershipRefunds).where(eq(schema.membershipRefunds.sourceKey, `giveback:${rid}`)));
            // While the month only OWES the member that money, nothing is asked of the host.
            await TB.takeBackPass(new Date(), mine);
            const tooEarly = FR.refundAnswer(await FR.refundOutcome(rid), "founder");
            check("nothing is asked of the host while the member's money is only owed: no take-back is written, and the founder's answer says so", (await debtNow()) === undefined && (await db.select().from(schema.refunds).where(eq(schema.refunds.id, rid)))[0].debtLookedAt === null && (await owedLine()).length === 1 && (await owedLine())[0].status === "owed" && /worked out once that money has really reached the member's card/.test(tooEarly), tooEarly);
            // The month's own job pays it back: one refund of $3.00 on the month's charge at Stripe.
            await sendPayBack((await owedLine())[0].id, new Date());
            const [paid] = await owedLine();
            const monthPaid = await M(m.monthId);
            const atStripe = monthPaid.stripeChargeId ? await stripe().charges.retrieve(monthPaid.stripeChargeId) : null;
            check("the month pays it back to the member's card, once: $3.00 more is refunded on the month's charge at Stripe, and the month's places say paid back", paid?.status === "done" && paid.amountCents === 300 && paid.stripeRefundId !== null && (await owedLine()).length === 1 && monthPaid.paidBackCents === monthWas.paidBackCents + 300 && monthPaid.toPayBackCents === monthWas.toPayBackCents && atStripe?.amount_refunded === monthPaid.paidBackCents, { status: paid?.status, paidBack: monthPaid.paidBackCents, atStripe: atStripe?.amount_refunded });
            // (The month, its calls, Stripe and the money record are compared here, while they are all true: further down
            // this script only SAYS that the pay-back failed.)
            await audit("after giving time back after collection, and paying it back", m);
            await TB.takeBackPass(new Date(), mine);
            let debt = await debtNow();
            debtId = debt?.id ?? null;
            check("the helper writes her take-back from that line: what her share lost, told, under the agreement she had accepted before the month was paid", debt?.status === "told" && debt.amountCents === lost && debt.hostId === host.id && debt.paymentId === pa.id && debt.agreementVersion === published.version && debt.noticeEmailId !== null, debt);
            // In the place of the sending service: her notice is sent and reported delivered.
            await db.update(schema.emailOutbox).set({ status: "sent", sentAt: debt.toldAt, deliveredAt: debt.toldAt }).where(eq(schema.emailOutbox.id, debt.noticeEmailId!));
            await TB.takeBackPass(new Date(0), mine);
            debt = await debtNow();
            await TB.takeBackPass(new Date(debt.dueAt!.getTime() - 1000), mine);
            const early = (await debtNow()).status;
            // Stripe says the pay-back failed after all, because of a bank dispute (the script says so in its place): it
            // is owed again, as its next try, and her take-back is not taken while the member is without the money,
            // although its day has come. With this reason it is not stopped and nobody is told to pay by hand: the
            // dispute decides who gets the money. (For every other reason it is stopped for good and paid by hand:
            // membership-check.ts and host-way-member-check.ts play that.)
            const byDispute = "charge_for_pending_refund_disputed";
            const wrongOne = await payBackFailedLate(paid.id, "re_not_this_one", byDispute);
            const reopened = await payBackFailedLate(paid.id, paid.stripeRefundId!, byDispute);
            const twice = await payBackFailedLate(paid.id, paid.stripeRefundId!, byDispute);
            const [again2] = await owedLine();
            const monthOpen = await M(m.monthId);
            await TB.takeBackPass(new Date(debt.dueAt!.getTime() + 1000), mine);
            const onList = await db.select({ id: schema.owedByHand.id }).from(schema.owedByHand).where(like(schema.owedByHand.key, `%:pay-back:${paid.id}:%`));
            const toldToPay = await db.select({ id: schema.emailOutbox.id }).from(schema.emailOutbox).where(like(schema.emailOutbox.dedupeKey, `refund-stopped:pay-back:${paid.id}:%`));
            check("a pay-back that fails after it was confirmed is owed again, once and only for that very refund; when Stripe's reason is a bank dispute it is not stopped, the member is not on the list \"Owed by hand\" and the founders get no email to pay by hand; and the host's share is not taken while the member is without the money", !wrongOne && reopened && !twice && again2.status === "owed" && again2.attempt === paid.attempt + 1 && again2.stripeRefundId === null && again2.stoppedAt === null && onList.length === 0 && toldToPay.length === 0 && monthOpen.toPayBackCents === monthWas.toPayBackCents + 300 && monthOpen.paidBackCents === monthWas.paidBackCents && (await debtNow()).status === "told" && (await stripe().transfers.retrieve(pa.stripeTransferId!)).amount_reversed === 0, { wrongOne, reopened, twice, status: again2.status, stoppedAt: again2.stoppedAt, onList: onList.length, toldToPay: toldToPay.length });
            // Its next try, an hour later at the earliest, pays it; then the take-back is taken. (Here Stripe really paid
            // the first one and only this script said it failed, so the next try finds it alive on Stripe's list and books
            // it instead of paying a second time: plans/20-memberships-part-1-the-money.md, "The pay-back's follow-up,
            // hardened". In real life a month under a bank dispute sends nothing until the dispute is over.)
            await sendPayBack(again2.id, new Date(Date.now() + 2 * HOUR));
            const paidAgain = (await owedLine())[0];
            const chargeNow = monthPaid.stripeChargeId ? await stripe().charges.retrieve(monthPaid.stripeChargeId) : null;
            check("(the pay-back's next try is done: it found the refund Stripe had really made and booked it, so the member was not paid twice)", paidAgain.status === "done" && paidAgain.attempt === paid.attempt + 1 && paidAgain.stripeRefundId === paid.stripeRefundId && (await M(m.monthId)).paidBackCents === monthWas.paidBackCents + 300 && chargeNow?.amount_refunded === atStripe?.amount_refunded, { status: paidAgain.status, refund: paidAgain.stripeRefundId, atStripe: chargeNow?.amount_refunded });
            await TB.takeBackPass(new Date(debt.dueAt!.getTime() + 1000), mine);
            debt = await debtNow();
            const reversed = await stripe().transfers.retrieve(pa.stripeTransferId!);
            check("it gets its day 14 days after her notice arrived; a second before it nothing is taken; after it the app takes it back out of that call's transfer at Stripe", debt.dueAt?.getTime() === debt.toldAt.getTime() + 14 * DAY && early === "told" && debt.status === "taken" && reversed.amount_reversed === lost, { early, status: debt.status, refusal: debt.refusal, reversed: reversed.amount_reversed });
            const onPage = (await FR.paymentsForRefund({ callId: a.call.id })).find((one) => one.payment.id === pa.id);
            const answer = FR.refundAnswer(await FR.refundOutcome(rid), "founder");
            check("the founder's refund page finds the member's call, and its answer says time, the member's card, and that her share of it was taken back", onPage?.memberCall === true && onPage.collected && !onPage.frozen && /of the member's time was given back: its money was paid back to the member's card/.test(answer) && /has been taken back/.test(answer), answer);
          } finally {
            DOCUMENTS["host-agreement"].versions.splice(DOCUMENTS["host-agreement"].versions.indexOf(published), 1);
            await db.delete(schema.agreementAcceptances).where(eq(schema.agreementAcceptances.version, published.version));
            // (The founders' emails about it are addressed to the founders, so the clean-up of this run's people does not find them.)
            if (debtId) await db.delete(schema.emailOutbox).where(like(schema.emailOutbox.dedupeKey, `takeback:${debtId}:%`));
            await db.delete(schema.admins).where(eq(schema.admins.userId, boss.id));
          }
        }
      } finally {
        await give(host.id, seeded.id);
        await refreshPayoutsReady(seeded.id).catch(() => undefined);
      }
    });
  }

  // ------------------------------------------------------------------------
  // For looking at the pages by hand: a real member between the two seeded test accounts.
  //   --demo      makes it (a membership whose first month is held, on a host with member-only hours) and leaves it there
  //   --demo-off  takes it away again and turns the founder's switch off
  // ------------------------------------------------------------------------
  if (process.argv.includes("--demo") || process.argv.includes("--demo-off")) {
    // What the demo made is written down in a small local file, so that taking it away removes exactly that and nothing
    // the two test accounts had before or got since (a membership made by hand in the browser, the host's own hours).
    const { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } = await import("node:fs");
    const NOTE = "node_modules/.cache/member-calls-demo.json";
    type Position = { memberships: "off" | "named" | "everyone"; membershipsHosts: string[] };
    type Note = { membershipId: string; hostId: string; hours: string[]; offerMade: boolean; switchBefore?: Position; switchSet?: Position };
    if (process.argv.includes("--demo-off")) {
      if (!existsSync(NOTE)) {
        console.log("No demo membership is written down, so nothing was taken away.");
        process.exit(0);
      }
      const note = JSON.parse(readFileSync(NOTE, "utf8")) as Note;
      await wipe(false, { membershipId: note.membershipId });
      if (note.hours.length > 0) await db.delete(schema.weeklyHours).where(inArray(schema.weeklyHours.id, note.hours));
      if (note.offerMade) await db.delete(schema.membershipOffers).where(eq(schema.membershipOffers.hostId, note.hostId));
      // The switch goes back only if the demo changed it, and only if it is still as the demo set it: a position the
      // founder chose in the meantime (off, say, while looking at the demo) is theirs and stays.
      const now = await switches();
      const stillTheDemos = note.switchSet !== undefined && now.memberships === note.switchSet.memberships && now.membershipsHosts.join(",") === note.switchSet.membershipsHosts.join(",");
      if (note.switchBefore && stillTheDemos) await setSwitches(note.switchBefore);
      rmSync(NOTE);
      console.log(`The demo membership is gone. The founder's memberships switch is "${(await switches()).memberships}"${note.switchBefore && !stillTheDemos ? " (it was changed after the demo was set up, and is left as it is)" : ""}.`);
      process.exit(0);
    }
    if (existsSync(NOTE)) throw new Error("A demo membership is already there. Take it away first: npx tsx scripts/member-calls-check.ts --demo-off");
    const account = async (email: string) => (await db.select({ id: schema.user.id, name: schema.user.name, email: schema.user.email }).from(schema.user).where(eq(schema.user.email, email)))[0];
    const [host, customer] = [await account("host@test.local"), await account("customer@test.local")];
    if (!host || !customer) throw new Error("The seeded test accounts are missing. Run scripts/seed.ts first.");
    const [theirs] = await db.select({ id: schema.memberships.id }).from(schema.memberships).where(and(eq(schema.memberships.hostId, host.id), eq(schema.memberships.customerId, customer.id), sql`${schema.memberships.status} <> 'ended'`));
    if (theirs) throw new Error("The two test accounts already have a membership that this demo did not make. It is left alone, and no demo was set up.");
    // The demo needs memberships to be on for the seeded host. "On for everyone" already is; otherwise she is named, and the switch is put back by --demo-off.
    const before = await switches();
    const switchBefore = { memberships: before.memberships, membershipsHosts: before.membershipsHosts };
    const [profile] = await db.select().from(schema.hostProfiles).where(eq(schema.hostProfiles.userId, host.id));
    if (!profile || !(await offerOf(host.id))) throw new Error("The seeded host has no approved page with a calendar and weekly hours. Set those up in the app first.");
    // From changing the switch until the note is written, --demo-off has nothing to go by: a set-up that fails anywhere
    // in between puts the switch back itself, and says so.
    let started: { membershipId: string; monthId: string };
    try {
      // What the demo sets, if it has to: only then is there anything for --demo-off to put back.
      const switchSet: Position | undefined = before.memberships === "everyone" ? undefined : { memberships: "named", membershipsHosts: [...new Set([...before.membershipsHosts, host.id])] };
      if (switchSet) await setSwitches(switchSet);
      const offerMade = (await db.insert(schema.membershipOffers).values({ hostId: host.id, on: true, pricePer15Cents: Math.max(500, profile.pricePer15Cents - 250), includedMinutes: 120 }).onConflictDoNothing().returning({ hostId: schema.membershipOffers.hostId })).length > 0;
      const hours: string[] = [];
      for (const weekday of [1, 2, 3, 4, 5, 6, 7]) hours.push((await db.insert(schema.weeklyHours).values({ hostId: host.id, weekday, startMinute: 20 * 60, endMinute: 22 * 60, membersOnly: true }).returning({ id: schema.weeklyHours.id }))[0].id);
      const startsAt = new Date(Date.now() - 2 * DAY);
      const [call] = await db.insert(schema.calls).values({ hostId: host.id, customerId: customer.id, startsAt, endsAt: new Date(startsAt.getTime() + 30 * MIN), roomName: `membercalls-demo-${randomUUID()}`, pricePer15Cents: 1000, closedAt: new Date(startsAt.getTime() + 31 * MIN) }).returning();
      // (The request that call came from: "she has had a call with him" is asked of a call with its request, join.ts, `hadACall`. --demo-off takes it away with the call.)
      await db.insert(schema.bookings).values({ hostId: host.id, customerId: customer.id, startsAt, endsAt: call.endsAt, lengthMinutes: 30, breakMinutes: 5, pricePer15Cents: 1000, totalCents: 2000, freeCancelMinutes: 0, stage: "accepted", requestKey: randomUUID(), callId: call.id });
      for (const who of [host.id, customer.id]) {
        await db.insert(schema.attendanceEvents).values({ provider: "livekit", providerEventId: `EV_${randomUUID()}`, callId: call.id, type: "participant_joined", roomSessionId: "RM_membercalls_demo", participantIdentity: who, participantSessionId: `PA_${randomUUID().slice(0, 8)}`, providerTime: startsAt, payload: "{}" });
      }
      const invitation = await J.invite({ hostId: host.id, customerId: customer.id, now: new Date() });
      started = await J.join({ customerId: customer.id, inviteId: invitation.inviteId, requestId: randomUUID(), agreed: true, wordingVersion: WORDING, now: new Date() });
      mkdirSync("node_modules/.cache", { recursive: true });
      writeFileSync(NOTE, JSON.stringify({ membershipId: started.membershipId, hostId: host.id, hours, offerMade, ...(switchSet ? { switchBefore, switchSet } : {}) } satisfies Note));
    } catch (error) {
      await setSwitches(switchBefore);
      console.log("The demo could not be set up. The founder's memberships switch was put back as it was.");
      throw error;
    }
    await C.payNow({ monthId: started.monthId, memberId: customer.id });
    await stripe().paymentIntents.confirm((await M(started.monthId)).stripePaymentIntentId!, { payment_method: "pm_card_visa", return_url: "https://example.com/return" });
    await C.syncMonth(started.monthId, new Date());
    console.log(`The demo membership is ready: customer@test.local is a member of @${profile.handle}, with this month's money held (the first booking takes it).`);
    console.log(`Open /@${profile.handle} as the customer. Take it away again with: npx tsx scripts/member-calls-check.ts --demo-off`);
    process.exit(0);
  }

  // ------------------------------------------------------------------------
  // Running
  // ------------------------------------------------------------------------
  if (only && (only.length === 0 || only.some((n) => !Number.isInteger(n) || n < 1 || n > journeys.length))) throw new Error(`--only takes journey numbers from 1 to ${journeys.length}.`);
  // This script sets the founder's memberships switch and its list for its own hosts. Whatever position it finds (on for
  // everyone is the default) is remembered here and put back at the end; its journeys start from "off", with nobody named.
  const before = await switches();
  console.log(`(The founder's memberships switch is "${before.memberships}"${before.membershipsHosts.length > 0 ? ` with ${before.membershipsHosts.length} named` : ""}; it is put back at the end.)`);
  try {
    // (Inside the step that puts the switch back: if even the first clean-up fails, the position found is restored.)
    await setSwitches({ memberships: "off", membershipsHosts: [] });
    await wipe();
    // The journeys book: "no new requests" is off for them, and put back as it was at the end.
    await setSwitches({ requestsOff: false });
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
    await setSwitches({ memberships: before.memberships, membershipsHosts: before.membershipsHosts, requestsOff: before.requestsOff });
    await wipe(true);
  }
  const afterwards = await switches();
  // (Looked at here, after the clean-up: a stopped run's own hosts are gone by now, so its leftover list shows at once.)
  const stale = await staleMembershipsSwitch(afterwards);
  check("afterwards: the memberships switch does not name only hosts that no longer exist (what a stopped check run leaves behind)", stale === "", stale);
  check("afterwards: the founder's memberships switch is as it was before the script, with the same hosts named", afterwards.memberships === before.memberships && afterwards.membershipsHosts.join(",") === before.membershipsHosts.join(","), `${afterwards.memberships} ${afterwards.membershipsHosts.length}`);
  check("the script's own test data was cleaned up", cleanUpFailures === 0, `${cleanUpFailures} step(s) failed`);

  console.log(failures === 0 ? "\nAll checks passed." : `\n${failures} check(s) FAILED.`);
  process.exit(failures === 0 ? 0 : 1);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
