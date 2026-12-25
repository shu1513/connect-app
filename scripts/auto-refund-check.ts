/**
 * Testing tool: a bad connection on the host's side refunds itself (plans/77-bad-connection-refund.md,
 * part 2), against the Stripe sandbox and a database made for checking. No real money moves.
 *
 * Tom is the host and Maria the customer. Each case is a paid call of 30 minutes with a real hold
 * on a test card. The script pretends the call happened (attendance messages, and the grades the
 * hidden member would have saved), lets Maria ask for a refund because of the connection, and
 * checks what the app did:
 *
 *   - a clear case: the app answers "charge nothing" by itself, both are told at once with the
 *     record, Tom is not asked and cannot undo it, and the hold is let go at Stripe;
 *   - Maria ended a bad call after 5 minutes with "End call now" and asks at once: she is not
 *     charged for the booked time either;
 *   - a call with time added: every charge is answered, or none;
 *   - in every other case nothing new happens and Tom decides as always: too little bad time,
 *     under 2 minutes, both bad at once, holes in the record, a charge under review, a block
 *     during the call, somebody still connected, the other reason, the switch on "record only"
 *     or "off".
 *
 * It moves the hidden member's switch, which is one switch for the whole database, so it only
 * runs against a database made for checking (its name must end in "_check"), and puts the switch
 * back. It makes two people and their calls and removes them.
 *
 * Not covered here: a call booked with a membership, and a membership month frozen by a bank
 * dispute. Those go through the same "charge nothing" as a host's own answer, which
 * scripts/member-calls-check.ts plays through.
 *
 * Usage: DATABASE_URL=…/something_check npx tsx scripts/auto-refund-check.ts
 */
import { config } from "dotenv";
config({ path: ".env.local", quiet: true });

import { randomUUID } from "node:crypto";
import { eq, inArray, like, or, sql } from "drizzle-orm";
import { requireLocalDatabase } from "./local-only";
import { phoneProbe } from "./phone-probe";
import { APP_NAME } from "../src/lib/home/app-name";

const RUN = randomUUID().slice(0, 8);

let failures = 0;
function check(label: string, ok: boolean, detail = "") {
  console.log(`${ok ? "  ok  " : " FAIL "} ${label}${detail ? `  (${detail})` : ""}`);
  if (!ok) failures++;
}

async function main() {
  if (!process.env.STRIPE_SECRET_KEY?.startsWith("sk_test_")) throw new Error("This script only runs with a Stripe test key.");
  requireLocalDatabase();
  const { db, schema } = await import("../src/db");
  const [{ name: database }] = (await db.execute(sql`select current_database() as name`)) as unknown as { name: string }[];
  if (!database.endsWith("_check")) throw new Error(`This script moves the hidden member's switch, so it only runs against a database made for checking (a name ending in "_check"), not "${database}".`);

  const { stripe } = await import("../src/lib/payments/stripe");
  const { createPaymentForCall, startHold, syncHold } = await import("../src/lib/payments/hold");
  const { settleOrdinaryCharges } = await import("../src/lib/payments/take");
  const R = await import("../src/lib/refunds/requests");
  const { qualityMemberSwitch, setQualityMember } = await import("../src/lib/quality-member/switch");
  const { latestAutoAnswers } = await import("../src/lib/quality-member/auto-answer");
  const { readAutoAnswer } = await import("../src/lib/quality-member/words");
  const { requestWords } = await import("../src/lib/call-page/refund-words");

  const before = await qualityMemberSwitch();
  const stamp = new Date();
  const person = (id: string, name: string) => ({ id, name, email: `${id}@example.test`, emailVerified: true, adultConfirmedAt: stamp, termsAcceptedAt: stamp, termsVersion: "check", timeZone: "America/New_York" });
  const [host, customer] = await db
    .insert(schema.user)
    .values([person(`ar-${RUN}-host`, "Tom Check"), person(`ar-${RUN}-customer`, "Maria Check")])
    .returning();
  const ids = [host.id, customer.id];

  const PRICE = 2000; // $20 for 15 minutes
  const MINUTES = 30; // booked: $40
  type Grade = "excellent" | "good" | "poor" | "lost" | null;
  type GradeAt = (second: number) => Grade;
  const fine: GradeAt = () => "excellent";
  const poorBetween =
    (from: number, until: number): GradeAt =>
    (second) =>
      second >= from && second < until ? "poor" : "good";

  /** A paid call starting in 10 minutes, with a real hold on one of Stripe's test cards. */
  async function newCall() {
    const startsAt = new Date(Math.ceil((Date.now() + 600_000) / 1000) * 1000);
    const made = await db.transaction(async (tx) => {
      const [call] = await tx
        .insert(schema.calls)
        .values({ hostId: host.id, customerId: customer.id, startsAt, endsAt: new Date(startsAt.getTime() + MINUTES * 60_000), roomName: `ar-${RUN}-${randomUUID()}`, pricePer15Cents: PRICE })
        .returning();
      await createPaymentForCall(tx, call);
      const [payment] = await tx.select().from(schema.payments).where(eq(schema.payments.callId, call.id));
      return { call, payment };
    });
    await hold(made.call, made.payment.id);
    return made;
  }
  async function hold(call: typeof schema.calls.$inferSelect, paymentId: string) {
    const [payment] = await db.select().from(schema.payments).where(eq(schema.payments.id, paymentId));
    const started = await startHold({ payment, call, customer, now: new Date() });
    if (!("alreadyHeld" in started)) {
      const [withIntent] = await db.select().from(schema.payments).where(eq(schema.payments.id, paymentId));
      await stripe().paymentIntents.confirm(withIntent.stripePaymentIntentId!, { payment_method: "pm_card_visa", return_url: "https://example.com/return" });
    }
    return syncHold(paymentId, new Date());
  }

  const reloadCall = async (id: string) => (await db.select().from(schema.calls).where(eq(schema.calls.id, id)))[0];
  const reload = async (id: string) => (await db.select().from(schema.payments).where(eq(schema.payments.id, id)))[0];
  const atStripe = async (id: string) => (await stripe().paymentIntents.retrieve((await reload(id)).stripePaymentIntentId!)).status;
  const mail = async (key: string) => (await db.select().from(schema.emailOutbox).where(eq(schema.emailOutbox.dedupeKey, key)))[0];

  let line = 0;
  /**
   * Pretends the call happened. Both people are in it for the first `together` seconds (the host stays
   * connected with `stillIn`), and the hidden member saved a line every 30 seconds for each of them.
   * With `endedNow`, that person pressed "End call now" at that moment.
   */
  async function played(opts: { together?: number; host: GradeAt; customer?: GradeAt; endedNow?: "host" | "customer"; stillIn?: boolean; made?: { call: typeof schema.calls.$inferSelect; payment: typeof schema.payments.$inferSelect } }) {
    const made = opts.made ?? (await newCall());
    const call = made.call;
    const together = opts.together ?? Math.round((call.endsAt.getTime() - call.startsAt.getTime()) / 1000);
    const at = (second: number) => new Date(call.startsAt.getTime() + second * 1000);
    for (const [who, identity] of [["host", host.id], ["customer", customer.id]] as const) {
      const row = (type: string, time: Date) => ({ provider: "livekit", providerEventId: `EV_${randomUUID()}`, callId: call.id, type, roomSessionId: "RM_autorefundcheck", participantIdentity: identity, participantSessionId: `PA_${who}_${RUN}`, providerTime: time, payload: "{}" });
      await db.insert(schema.attendanceEvents).values(row("participant_joined", at(0)));
      if (!(who === "host" && opts.stillIn)) await db.insert(schema.attendanceEvents).values(row("participant_left", at(together)));
      const gradeAt = who === "host" ? opts.host : (opts.customer ?? fine);
      const rows = [];
      for (let second = 0; second < together; second += 30) {
        const grade = gradeAt(second);
        if (grade) rows.push({ callId: call.id, about: who, grade, score: 3, memberSession: `check${RUN}aaaa`, seq: ++line, seenAt: at(second) });
      }
      if (rows.length > 0) await db.insert(schema.qualityMemberGrades).values(rows);
    }
    await db
      .update(schema.calls)
      .set(opts.endedNow ? { safetyEndedAt: at(together), safetyEndedBy: opts.endedNow === "host" ? host.id : customer.id, endedNowBy: opts.endedNow, closedAt: at(together) } : { closedAt: new Date(call.endsAt.getTime() + 60_000) })
      .where(eq(schema.calls.id, call.id));
    return { call: await reloadCall(call.id), payment: made.payment };
  }
  type Played = Awaited<ReturnType<typeof played>>;

  const afterEnd = (c: Played, minutes: number) => new Date(c.call.endsAt.getTime() + minutes * 60_000);
  /** Maria asks. For "connection issue" with the mark of the record she was shown, as her page sends it. */
  const ask = async (c: Played, now: Date, reason = "connection") =>
    R.askForRefund({ callId: c.call.id, customerId: customer.id, reason, note: reason === "other" ? "The picture kept freezing." : "", seen: reason === "connection" ? (await R.loadSummary(c.call)).seen : null, now });
  const problem = <T,>(work: Promise<T>) => work.then(() => null, (error: unknown) => error as Error);
  async function outcome(c: Played) {
    const [request] = await db.select().from(schema.refundRequests).where(eq(schema.refundRequests.callId, c.call.id));
    const answers = request ? await db.select().from(schema.refundRequestAnswers).where(eq(schema.refundRequestAnswers.requestId, request.id)) : [];
    return { request, answers, saved: readAutoAnswer(request?.autoRecord) };
  }
  /** Nothing new happened: the request waits for Tom, he was invited to answer, and nobody was told of a decision. */
  async function leftToTheHost(label: string, c: Played) {
    const { request, answers, saved } = await outcome(c);
    const invitation = request ? await mail(`refund-request:${request.id}:host`) : null;
    check(label, request?.status === "asked" && request.decidedAs === null && request.autoNoticeShown === null && saved === null && answers.length === 0 && Boolean(invitation?.body.includes("You can collect this call's money once you have answered.")) && !(await mail(`refund-request:${request.id}:answer`)), `status ${request?.status}`);
    check("  and the hold is still in place", (await reload(c.payment.id)).status === "held");
  }

  const tomsPhone = await phoneProbe(host.id);
  const mariasPhone = await phoneProbe(customer.id);

  try {
    await setQualityMember("on");

    console.log('\n1. A clear case: Tom\'s connection was poor for 8 of 30 minutes, Maria\'s was fine');
    {
      const c = await played({ host: poorBetween(600, 1080) });
      check("Maria's request is taken, and she is told that it was answered at once", (await ask(c, afterEnd(c, 2))) === "answered");
      const { request, answers, saved } = await outcome(c);
      check('the request is saved as answered by Connect, with no person named, and marked for the row on her home page (plans/177)', request?.status === "answered" && request.decidedAs === "admin" && request.decidedBy === null && request.decidedAt !== null && request.autoNoticeShown === 0 && request.autoNoticePutAwayAt === null, `${request?.status} ${request?.decidedAs} ${request?.decidedBy}`);
      check('with "charge nothing" for the call\'s one charge', answers.length === 1 && answers[0].paymentId === c.payment.id && answers[0].choice === "nothing");
      check("the record it decided by is saved with it: 30 minutes together, 8 of them bad, from minute 10 to minute 18", saved?.record.togetherSeconds === 1800 && saved.record.badSeconds === 480 && saved.record.periods.length === 1 && saved.record.periods[0].from === 600 && saved.record.periods[0].until === 1080 && saved.endedNow === null, JSON.stringify(saved?.record));

      const toMaria = await mail(`refund-request:${request.id}:answer`);
      const toTom = await mail(`refund-request:${request.id}:host`);
      check("Maria is told at once: not charged, decided by the app itself, the reason, the record, where it comes from, how to have a person look", Boolean(toMaria) && toMaria.to === customer.email && ["You will not be charged for this call.", `${APP_NAME}'s app decided this by itself`, "Reason: Tom Check's connection was bad", "together for 30 minutes", "For 8 minutes of that, from minute 10 to minute 18, Tom Check's connection was poor while yours was excellent", "given by the video service itself", `A person at ${APP_NAME} will look at it.`].every((words) => toMaria.body.includes(words)), toMaria?.body.slice(0, 200));
      check("Tom is told at once, in his own words, with 14 days to write to Connect and the way to the connection test", Boolean(toTom) && toTom.to === host.email && [`${APP_NAME}'s app has decided by itself`, "Reason: your connection was bad", "your connection was poor while Maria Check's was excellent", "within 14 days", `A person at ${APP_NAME} will look at the record and answer you.`, "/connection-test"].every((words) => toTom.body.includes(words)), toTom?.body.slice(0, 200));
      check("Tom is not asked to answer: no invitation and no reminder was written", !toTom.body.includes("once you have answered") && !toTom.body.includes("Answer here"));
      check("on their phones: Maria's \"your request has an answer\", and for Tom the notice that the app decided, not \"a refund was asked for\"", (await mariasPhone.rows("refund_answered")).length === 1 && (await tomsPhone.rows("refund_decided")).length === 1 && (await tomsPhone.rows("refund_asked")).length === 0);
      const sent = await tomsPhone.sent();
      check("Tom's phone is handed that notice", sent.includes(`A refund request on one of your calls was decided by ${APP_NAME}'s app.`), sent.join(" | "));

      const words = (role: "host" | "customer" | "admin") =>
        requestWords({ role, names: { host: "Tom Check", customer: "Maria Check" }, request, answers, answered: true, nothingAtStake: false, beingDecided: false, answerBy: null, charges: [], callAt: request.askedAt, fromMembership: false, monthFrozen: false, deciding: role !== "customer", writeTo: "help@example.test" });
      check("the call's page says the same to Maria", words("customer").decided?.lines[0].startsWith("You will not be charged for this call.") === true && words("customer").decided?.lines.some((one) => one.includes("write to help@example.test")) === true);
      check("and to Tom, and offers him no form to answer", words("host").decided?.lines[0].startsWith("Maria Check asked for a refund because of the connection") === true && words("host").answer === null && words("host").decline === null);
      check("the founder reads the facts with nobody addressed", words("admin").decided?.lines.length === 1 && words("admin").decided?.lines[0].startsWith("Together for 30 minutes") === true, words("admin").decided?.lines[0]);
      check("the founder's list of requests the app answered names this call", (await latestAutoAnswers(50)).some((one) => one.callId === c.call.id));

      check("Tom cannot undo it: an answer of his own is refused", (await problem(R.answerRequest({ callId: c.call.id, by: host.id, as: "host", answers: [{ paymentId: c.payment.id, choice: "full" }], message: null, now: afterEnd(c, 3) }))) instanceof R.RequestError);
      check("the money is still on hold a moment after the call (the record is not final yet), with the answer saved", (await reload(c.payment.id)).status === "held");
      await settleOrdinaryCharges(c.call.id, afterEnd(c, 10));
      const paid = await reload(c.payment.id);
      check("once the record is final the hold is let go, and nothing is charged", paid.status !== "held" && paid.status !== "charged" && (await atStripe(c.payment.id)) === "canceled", `${paid.status}, at Stripe: ${await atStripe(c.payment.id)}`);
      check("what is written on the payment says that Connect answered, not the host", JSON.stringify(paid).includes(`${APP_NAME} answered the refund request`) && !JSON.stringify(paid).includes("the host answered"));
      await settleOrdinaryCharges(c.call.id, afterEnd(c, 60));
      check("asking the money step again changes nothing", (await reload(c.payment.id)).status === paid.status);
    }

    console.log("\n2. Maria ended a bad call after 5 minutes and asks at once");
    {
      const c = await played({ together: 300, host: poorBetween(120, 240), customer: () => "good", endedNow: "customer" });
      const now = new Date(c.call.startsAt.getTime() + 330_000);
      check("she can ask 30 seconds after ending the call, 25 minutes before its booked end", (await R.askBy(c.call, now)) !== null);
      check("her request is taken and answered at once", (await ask(c, now)) === "answered");
      const { request, saved } = await outcome(c);
      check("2 bad minutes of 5 are enough: the app answered by itself", request?.status === "answered" && saved?.record.togetherSeconds === 300 && saved.record.badSeconds === 120, JSON.stringify(saved?.record));
      check('it is saved that she ended the call after 5 of the booked 30 minutes', saved?.endedNow?.by === "customer" && saved.endedNow.afterSeconds === 300 && saved.bookedSeconds === 1800);
      const toMaria = await mail(`refund-request:${request.id}:answer`);
      const toTom = await mail(`refund-request:${request.id}:host`);
      check("she is told that she is not charged for the rest either", toMaria.body.includes("You ended the call before the booked 30 minutes were over. Because of Tom Check's connection you are not charged for the rest either."));
      check("Tom is told that she ended the call after 5 of the booked 30 minutes", toTom.body.includes("Maria Check ended the call after 5 minutes. It was booked for 30 minutes."));
      await settleOrdinaryCharges(c.call.id, afterEnd(c, 10));
      const paid = await reload(c.payment.id);
      check("after the booked end the hold is let go: she pays nothing, not even for the time she booked", paid.status !== "held" && paid.status !== "charged" && (await atStripe(c.payment.id)) === "canceled", `${paid.status}, at Stripe: ${await atStripe(c.payment.id)}`);

      const short = await played({ together: 300, host: poorBetween(120, 180), customer: () => "good", endedNow: "customer" });
      await ask(short, new Date(short.call.startsAt.getTime() + 330_000));
      await leftToTheHost("with 1 bad minute of 5 the app does nothing: Tom decides (and she could still ask at once)", short);

      const running = await played({ host: poorBetween(600, 1080) });
      check("a call that was not ended with the button opens for asking at its booked end, as before", (await problem(ask(running, new Date(running.call.startsAt.getTime() + 330_000)))) instanceof R.RequestError);
    }

    console.log("\n3. A call with time added: every charge, or none");
    {
      const made = await newCall();
      const oldEnd = made.call.endsAt;
      const newEnd = new Date(oldEnd.getTime() + 10 * 60_000);
      const [extension] = await db.insert(schema.callExtensions).values({ callId: made.call.id, minutes: 10, oldEndsAt: oldEnd, newEndsAt: newEnd, priceCents: 1333 }).returning();
      const [extra] = await db
        .insert(schema.payments)
        .values({ callId: made.call.id, extensionId: extension.id, coversFrom: oldEnd, coversUntil: newEnd, pricePer15Cents: PRICE, bookedCents: 1333, feePercentBps: made.payment.feePercentBps, feeFixedCents: made.payment.feeFixedCents, feeForeignCardBps: made.payment.feeForeignCardBps })
        .returning();
      await hold(made.call, extra.id);
      await db.update(schema.callExtensions).set({ status: "accepted", decidedAt: new Date() }).where(eq(schema.callExtensions.id, extension.id));
      await db.update(schema.calls).set({ endsAt: newEnd }).where(eq(schema.calls.id, made.call.id));
      const c = await played({ host: poorBetween(600, 1500), made: { call: await reloadCall(made.call.id), payment: made.payment } });
      await ask(c, afterEnd(c, 2));
      const { request, answers } = await outcome(c);
      check('both charges are answered "charge nothing"', request?.status === "answered" && answers.length === 2 && answers.every((one) => one.choice === "nothing") && answers.some((one) => one.paymentId === extra.id));
      await settleOrdinaryCharges(c.call.id, afterEnd(c, 10));
      check("and both holds are let go", (await atStripe(c.payment.id)) === "canceled" && (await atStripe(extra.id)) === "canceled", `${await atStripe(c.payment.id)} ${await atStripe(extra.id)}`);
    }
    {
      const c = await played({ host: poorBetween(600, 1080) });
      await db.update(schema.payments).set({ needsReview: true, reviewReason: "check" }).where(eq(schema.payments.id, c.payment.id));
      await ask(c, afterEnd(c, 2));
      const { request, answers, saved } = await outcome(c);
      check("a charge that is under the founder's review: the app decides nothing, although the record is clear", request?.status === "asked" && saved === null && answers.length === 0);
      await db.update(schema.payments).set({ needsReview: false, reviewReason: null }).where(eq(schema.payments.id, c.payment.id));
    }

    console.log("\n4. Not a clear case: nothing new happens, and Tom decides as always");
    {
      const little = await played({ host: poorBetween(600, 900) });
      check("  (the request itself is sent as always)", (await ask(little, afterEnd(little, 2))) === "sent");
      await leftToTheHost("5 bad minutes of 30 are not a quarter", little);

      const both = await played({ together: 600, host: poorBetween(120, 420), customer: poorBetween(120, 330) });
      await ask(both, afterEnd(both, 2));
      await leftToTheHost("both connections were bad at the same time: only 90 seconds count against Tom", both);

      const holes = await played({ together: 600, host: () => "poor", customer: (second) => (second >= 300 && second < 420 ? null : "good") });
      await ask(holes, afterEnd(holes, 2));
      await leftToTheHost("the record has a hole of 2 minutes in 10", holes);

      const none = await played({ host: () => null, customer: () => null });
      await ask(none, afterEnd(none, 2));
      await leftToTheHost("the hidden member saved nothing for the call", none);

      const blocked = await played({ host: poorBetween(600, 1080) });
      await db.insert(schema.blocks).values({ blockerId: host.id, blockedId: customer.id, createdAt: new Date(blocked.call.startsAt.getTime() + 300_000) });
      await ask(blocked, afterEnd(blocked, 2));
      await leftToTheHost("one of them blocked the other during the call", blocked);
      await db.delete(schema.blocks).where(eq(schema.blocks.blockerId, host.id));

      const stillIn = await played({ host: poorBetween(600, 1080), stillIn: true });
      await ask(stillIn, afterEnd(stillIn, 2));
      await leftToTheHost("Tom is still connected, so the time together is not known yet", stillIn);

      const other = await played({ host: poorBetween(600, 1080) });
      await ask(other, afterEnd(other, 2), "other");
      await leftToTheHost('Maria chose "something else", not the connection', other);
    }

    console.log("\n5. A block placed after the call does not stop it");
    {
      const c = await played({ host: poorBetween(600, 1080) });
      await db.insert(schema.blocks).values({ blockerId: host.id, blockedId: customer.id, createdAt: afterEnd(c, 1) });
      await ask(c, afterEnd(c, 2));
      check("Tom blocked Maria a minute after the call: the app still answers by itself", (await outcome(c)).request?.status === "answered");
      await db.delete(schema.blocks).where(eq(schema.blocks.blockerId, host.id));
    }

    console.log('\n6. The switch: only "on" decides');
    {
      await setQualityMember("record");
      const recorded = await played({ host: poorBetween(600, 1080) });
      await ask(recorded, afterEnd(recorded, 2));
      await leftToTheHost('on "record only" a clear case goes to Tom', recorded);
      await setQualityMember("off");
      const off = await played({ host: poorBetween(600, 1080) });
      await ask(off, afterEnd(off, 2));
      await leftToTheHost('and with the switch "off" too', off);
      check('"off" leaves the grades saved earlier alone', (await db.select({ id: schema.qualityMemberGrades.id }).from(schema.qualityMemberGrades).where(eq(schema.qualityMemberGrades.callId, off.call.id))).length > 0);
    }
  } finally {
    // Whatever happened: the switch goes back to where it stood, and everything this run made is removed.
    await setQualityMember(before);
    const quietly = (work: Promise<unknown>) => work.catch((error) => console.error("clean-up:", error instanceof Error ? error.message : error));
    const callIds = (await db.select({ id: schema.calls.id }).from(schema.calls).where(like(schema.calls.roomName, `ar-${RUN}-%`))).map((row) => row.id);
    if (callIds.length > 0) {
      const payments = await db.select({ id: schema.payments.id, intent: schema.payments.stripePaymentIntentId }).from(schema.payments).where(inArray(schema.payments.callId, callIds));
      // Nothing of this run stays open at Stripe: a hold that is still there is let go.
      for (const payment of payments) if (payment.intent) await stripe().paymentIntents.cancel(payment.intent).catch(() => undefined);
      const paymentIds = payments.map((payment) => payment.id);
      const requestIds = (await db.select({ id: schema.refundRequests.id }).from(schema.refundRequests).where(inArray(schema.refundRequests.callId, callIds))).map((row) => row.id);
      for (const id of requestIds) await quietly(db.delete(schema.emailOutbox).where(like(schema.emailOutbox.dedupeKey, `refund-request:${id}:%`)));
      if (requestIds.length > 0) {
        await quietly(db.delete(schema.refundRequestAnswers).where(inArray(schema.refundRequestAnswers.requestId, requestIds)));
        await quietly(db.delete(schema.refundRequests).where(inArray(schema.refundRequests.id, requestIds)));
      }
      if (paymentIds.length > 0) {
        await quietly(db.delete(schema.ledgerEntries).where(inArray(schema.ledgerEntries.paymentId, paymentIds)));
        await quietly(db.delete(schema.moneyOperations).where(inArray(schema.moneyOperations.paymentId, paymentIds)));
        await quietly(db.delete(schema.payments).where(inArray(schema.payments.id, paymentIds)));
      }
      await quietly(db.delete(schema.callExtensions).where(inArray(schema.callExtensions.callId, callIds)));
      await quietly(db.delete(schema.attendanceEvents).where(inArray(schema.attendanceEvents.callId, callIds)));
      await quietly(db.delete(schema.qualityMemberGrades).where(inArray(schema.qualityMemberGrades.callId, callIds)));
      await quietly(db.delete(schema.calls).where(inArray(schema.calls.id, callIds)));
    }
    await quietly(db.delete(schema.blocks).where(or(inArray(schema.blocks.blockerId, ids), inArray(schema.blocks.blockedId, ids))));
    await quietly(db.delete(schema.phoneNotices).where(inArray(schema.phoneNotices.userId, ids)));
    await quietly(db.delete(schema.appPhones).where(inArray(schema.appPhones.userId, ids)));
    await quietly(db.delete(schema.session).where(inArray(schema.session.userId, ids)));
    // The card holds made each of them known to Stripe's sandbox under a customer number.
    await quietly(db.delete(schema.stripeCustomers).where(inArray(schema.stripeCustomers.userId, ids)));
    await quietly(db.delete(schema.emailOutbox).where(inArray(schema.emailOutbox.to, [host.email, customer.email])));
    await quietly(db.delete(schema.user).where(inArray(schema.user.id, ids)));
  }

  console.log("\nNot covered here: a call booked with a membership and a month frozen by a bank dispute (see the top of this file), and the real grades of a real call (scripts/quality-member-real-check.ts).");
  console.log(failures === 0 ? "\nAll checks passed." : `\n${failures} check(s) FAILED.`);
  process.exit(failures === 0 ? 0 : 1);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
