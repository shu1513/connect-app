/**
 * Testing tool: the report "Someone else took my call" (plans/62-stand-in-hosts.md, part 1),
 * against the local database, the running app and Stripe's test area. It makes its own people,
 * and tidies up after itself. (Paid test calls stay as test data, as the payments check leaves
 * them, and so does the test membership of part 7, which the customer's report ended.)
 *
 * What it proves: who may choose the reason (only the call's customer, once, who was in the room
 * with the host); that the call's money waits, with a real hold; that "Someone else took this
 * call" lets it go, "The host took this call" takes it as usual, and nobody deciding lets it go at
 * the cut-off; that a report after the charge, then "someone else", gives the money back; that a
 * second customer pauses the host, one customer twice does not, and the host's own report changes
 * nothing; a member's call both ways; that any other reason still costs exactly what it did; and
 * what the form, the call's page and staff's pages say.
 *
 * Part 2 of the plan: staff's card with the three things to compare; "Take this account off this
 * profile" (the last one hides the page); "The ID check was done by someone else" (the page is
 * suspended, the check can be taken again, and the old result does not come back from Stripe);
 * and the box that must be ticked before an identity check.
 *
 * Needs: the app running, the test accounts (npm run seed, then scripts/secure-test-admin.ts), and
 * test-accounts.local.md in this folder.
 * Usage: npx tsx scripts/stand-in-check.ts [--app=http://localhost:3000]
 */
import { config } from "dotenv";
config({ path: ".env.local", quiet: true });

import { randomBytes, randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";
import { and, eq, inArray, like, or, sql, type SQLWrapper } from "drizzle-orm";
import { CARD_CONSENT_VERSION } from "../src/lib/booking/rules";
import { TERMS_VERSION } from "../src/lib/terms";
import { requireLocalDatabase } from "./local-only";
import { totpCode } from "./totp";

const BASE = process.argv.find((arg) => arg.startsWith("--app="))?.slice("--app=".length).replace(/\/$/, "") ?? "http://localhost:3000";
const RUN = randomUUID().slice(0, 8);
const MIN = 60_000;
const DAY = 24 * 60 * MIN;

let failures = 0;
function check(label: string, ok: boolean, detail = "") {
  console.log(`${ok ? "  ok  " : " FAIL "} ${label}${detail ? `  (${detail})` : ""}`);
  if (!ok) failures++;
}

type Jar = Map<string, string>;
async function send(path: string, options: { method?: string; body?: unknown; form?: FormData; jar?: Jar } = {}) {
  const headers: Record<string, string> = { origin: BASE };
  if (options.body !== undefined) headers["content-type"] = "application/json";
  if (options.jar?.size) headers.cookie = [...options.jar].map(([k, v]) => `${k}=${v}`).join("; ");
  const response = await fetch(`${BASE}${path}`, { method: options.method ?? (options.body !== undefined || options.form ? "POST" : "GET"), headers, body: options.form ?? (options.body !== undefined ? JSON.stringify(options.body) : undefined), redirect: "manual" });
  for (const cookie of response.headers.getSetCookie()) {
    const [pair, ...attrs] = cookie.split(";");
    const at = pair.indexOf("=");
    const name = pair.slice(0, at).trim();
    const value = pair.slice(at + 1);
    if (!value || attrs.some((a) => /max-age=0/i.test(a))) options.jar?.delete(name);
    else options.jar?.set(name, value);
  }
  return { status: response.status, text: await response.text(), to: response.headers.get("location") ?? "" };
}
/** The sentence a redirect carries to its page. */
const noticeOf = (to: string) => new URL(to, BASE).searchParams.get("notice") ?? "";
/**
 * Presses a form of one of our pages the way a browser without scripts does: the page is read, the form that holds
 * every one of `marks` is found, and its hidden fields (among them the one that names the form's step) are sent back
 * with `fields`. A field given here replaces the page's hidden one of the same name: what a page left open would send.
 * A field given as null is left out altogether.
 */
async function press(path: string, marks: string[], fields: Record<string, string | null>, jar: Jar) {
  const page = await send(path, { jar });
  const form = (page.text.match(/<form[\s\S]*?<\/form>/g) ?? []).find((one) => marks.every((mark) => one.includes(mark)));
  if (!form) throw new Error(`No form with ${marks.join(" and ")} on ${path} (status ${page.status}).`);
  const data = new FormData();
  for (const [, name, , value] of form.matchAll(/<input type="hidden" name="([^"]+)"( value="([^"]*)")?\/>/g)) if (!(name in fields)) data.append(name, (value ?? "").replace(/&amp;/g, "&"));
  for (const [name, value] of Object.entries(fields)) if (value !== null) data.append(name, value);
  return send(path, { form: data, jar });
}
/** A page's words as a person reads them: no tags, the few marks React writes for quotes put back. */
const words = (html: string) => html.replace(/<!--.*?-->/g, "").replace(/<[^>]+>/g, " ").replace(/&quot;/g, '"').replace(/&#x27;/g, "'").replace(/&amp;/g, "&").replace(/\s+/g, " ");

async function main() {
  if (!process.env.STRIPE_SECRET_KEY?.startsWith("sk_test_")) throw new Error("This script only runs with a Stripe test key.");
  requireLocalDatabase();
  if ((await fetch(`${BASE}/login`).catch(() => null))?.status !== 200) throw new Error(`The app is not running at ${BASE}.`);
  const { db, schema } = await import("../src/db");
  const B = await import("../src/lib/booking/bookings");
  const R = await import("../src/lib/safety/reports");
  const S = await import("../src/lib/safety/stand-in");
  const { STAND_IN, STAND_IN_CONFIRMED, STAND_IN_NOT_CONFIRMED, STAND_IN_WORDS, standInReferenceOf, standInReviewReason } = await import("../src/lib/safety/stand-in-words");
  const { AUTO_PAUSE_WORDS } = await import("../src/lib/safety/auto-pause-rules");
  const { countedReporters } = await import("../src/lib/safety/auto-pause");
  const { END_WORDS } = await import("../src/lib/call-page/end-words");
  const { reportNotice } = await import("../src/lib/safety/report-words");
  const { settleFinishedCalls } = await import("../src/lib/payments/jobs");
  const { createPaymentForCall, startHold, syncHold } = await import("../src/lib/payments/hold");
  const { releasePayment } = await import("../src/lib/payments/actions");
  const { ownPaymentOf } = await import("../src/lib/payments/own");
  const { stripe } = await import("../src/lib/payments/stripe");
  const { formatDuration } = await import("../src/lib/format");
  const { setSwitches, switches } = await import("../src/lib/safety/switches");
  const P = await import("../src/lib/profiles/profiles");
  const I = await import("../src/lib/safety/identity");
  const A = await import("../src/legal/accept");
  const { currentVersion } = await import("../src/legal/versions");
  const { IDENTITY_WORDS } = await import("../src/lib/safety/identity-words");
  const { stripeIdentityUrl } = await import("../src/lib/safety/stand-in-words");
  type CallRow = typeof schema.calls.$inferSelect;
  type Person = { id: string; name: string; email: string };

  const lines = readFileSync("test-accounts.local.md", "utf8").split("\n");
  const passwordOf = (email: string) => lines.find((l) => l.includes(email))?.split("|").map((c) => c.trim())[3] ?? "";
  const adminSecret = lines.find((l) => l.startsWith("admin TOTP secret:"))?.replace("admin TOTP secret:", "").trim();
  const [admin] = await db.select().from(schema.user).where(eq(schema.user.email, "admin@test.local"));
  const [hana] = await db.select().from(schema.user).where(eq(schema.user.email, "host@test.local"));
  const [cory] = await db.select().from(schema.user).where(eq(schema.user.email, "customer@test.local"));
  if (!admin || !hana || !cory || !adminSecret) throw new Error("Run `npm run seed` and `npx tsx scripts/secure-test-admin.ts` first.");

  const now = new Date();
  const made: string[] = [];
  /** People of part 11 who signed up through the website, so that they can log in. */
  const signedUp: string[] = [];
  const fakeHeld: string[] = [];
  /** Payments written down as charged in our own record only (part 6). Closed again at the end, also when a part stops half way. */
  const fakeCharged: string[] = [];
  const direct: string[] = [];
  const before = await switches();
  async function person(name: string): Promise<Person> {
    const id = `si-${RUN}-${name}`;
    const email = `standincheck-${RUN}-${name}@example.test`;
    await db.insert(schema.user).values({ id, name: `Check ${name}`, email, emailVerified: true, adultConfirmedAt: now, termsAcceptedAt: now, termsVersion: TERMS_VERSION, timeZone: "America/New_York" });
    made.push(id);
    return { id, name: `Check ${name}`, email };
  }
  async function hostPerson(name: string): Promise<Person> {
    const p = await person(name);
    await db.insert(schema.hostProfiles).values({ userId: p.id, handle: `si${RUN}${name}`, handleKey: `si${RUN}${name}`, displayName: `Host ${name}`, pricePer15Cents: 2000, status: "approved", usConfirmedAt: now });
    return p;
  }

  const PRICE = 2000; // $20 per 15 minutes: a 30-minute call is $40.00
  let nextStart = -200;
  const callOf = async (id: string): Promise<CallRow> => (await db.select().from(schema.calls).where(eq(schema.calls.id, id)))[0];
  const pay = async (callId: string) => (await ownPaymentOf(callId))!;
  const reportOf = async (reference: number) => (await db.select().from(schema.reports).where(eq(schema.reports.reference, reference)))[0];
  const userOf = async (id: string) => (await db.select().from(schema.user).where(eq(schema.user.id, id)))[0];
  const emailsTo = async (to: string, subject: string) => (await db.select().from(schema.emailOutbox).where(and(eq(schema.emailOutbox.to, to), like(schema.emailOutbox.subject, `%${subject}%`)))).map((row) => row.body);
  /** A booked call of 30 minutes that is over (each a little apart from the last, all some hours ago). */
  async function pastCall(host: Person, cust: Person, price = PRICE): Promise<CallRow> {
    nextStart -= 40;
    const startsAt = new Date(Math.ceil((Date.now() + nextStart * MIN) / 1000) * 1000);
    const { callId } = await B.createTestCall({ hostId: host.id, customerId: cust.id, startsAt, endsAt: new Date(startsAt.getTime() + 30 * MIN), pricePer15Cents: price, freeCancelMinutes: 0 });
    return callOf(callId);
  }
  /**
   * A call of 30 minutes with a real hold of $40.00 in Stripe's test area, that is over. The hold is placed the way the
   * customer's browser would, with one of Stripe's test cards, while the call is still to come (a hold cannot be
   * started for a call that is over); the call is then moved into the past, with its payment's stretch.
   */
  async function heldCall(host: Person, cust: Person): Promise<CallRow> {
    const soon = new Date(Math.ceil((Date.now() + 10 * MIN) / 1000) * 1000);
    const { callId } = await B.createTestCall({ hostId: host.id, customerId: cust.id, startsAt: soon, endsAt: new Date(soon.getTime() + 30 * MIN), pricePer15Cents: PRICE, freeCancelMinutes: 0 });
    await startHold({ payment: await pay(callId), call: await callOf(callId), customer: cust, now: new Date() });
    await stripe().paymentIntents.confirm((await pay(callId)).stripePaymentIntentId!, { payment_method: "pm_card_visa", return_url: "https://example.com/return" });
    await syncHold((await pay(callId)).id, new Date());
    if ((await pay(callId)).status !== "held") throw new Error("The hold could not be placed in Stripe's test area.");
    nextStart -= 40;
    const startsAt = new Date(Math.ceil((Date.now() + nextStart * MIN) / 1000) * 1000);
    const endsAt = new Date(startsAt.getTime() + 30 * MIN);
    await db.update(schema.calls).set({ startsAt, endsAt }).where(eq(schema.calls.id, callId));
    await db.update(schema.payments).set({ coversFrom: startsAt, coversUntil: endsAt }).where(eq(schema.payments.callId, callId));
    return callOf(callId);
  }
  /** A hold only in our own record, where no money has to move: nothing is asked of Stripe, and it is closed again at the section's end. */
  async function pretendHeld(call: CallRow) {
    const payment = await pay(call.id);
    await db.update(schema.payments).set({ status: "held", heldAt: new Date(), holdExpiresAt: new Date(call.endsAt.getTime() + 5 * DAY) }).where(eq(schema.payments.id, payment.id));
    fakeHeld.push(payment.id);
  }
  const closePretend = async () => {
    // (The charges that only ever stood in our own record are closed too, so no helper takes them for money a host earned.)
    if (fakeCharged.length > 0) await db.update(schema.payments).set({ status: "closed_uncharged", chargedCents: null, chargedAt: null, chargeReason: null, originalHostShareCents: null, transferStatus: "not_owed", reviewReason: "Closed by the stand-in check." }).where(and(inArray(schema.payments.id, fakeCharged), eq(schema.payments.status, "charged")));
    if (fakeHeld.length > 0) await db.update(schema.payments).set({ status: "closed_uncharged", needsReview: false, transferStatus: "not_owed", reviewReason: "Closed by the stand-in check." }).where(and(inArray(schema.payments.id, fakeHeld), inArray(schema.payments.status, ["held", "awaiting_payment"])));
  };
  /**
   * The room's record, as if the video service had sent it. Offsets are seconds from the call's start; `null` as the
   * end: no "disconnected" has come (yet). The room is then written down as closed.
   */
  async function attend(call: CallRow, visits: Array<["host" | "customer", number, number | null]>): Promise<string[]> {
    const sessions: string[] = [];
    for (const [who, from, to] of visits) {
      const identity = who === "host" ? call.hostId : call.customerId;
      const session = `PA_${who}_${randomUUID().slice(0, 8)}`;
      sessions.push(session);
      const row = (type: string, offset: number) => ({ provider: "livekit", providerEventId: `EV_${randomUUID()}`, callId: call.id, type, roomSessionId: "RM_standin", participantIdentity: identity, participantSessionId: session, providerTime: new Date(call.startsAt.getTime() + offset * 1000), payload: "{}" });
      await db.insert(schema.attendanceEvents).values(to === null ? [row("participant_joined", from)] : [row("participant_joined", from), row("participant_left", to)]);
    }
    await db.update(schema.calls).set({ closedAt: new Date(call.endsAt.getTime() + 5_000) }).where(eq(schema.calls.id, call.id));
    return sessions;
  }
  const bothThere = (call: CallRow) => attend(call, [["host", 0, 1800], ["customer", 0, 1800]]);
  /**
   * Time passes for ONE call of this run: the call is moved further into the past, with its payments' stretches and
   * the room's record, and the helper is then run by the clock as it really is. (The helper looks at every payment
   * in the database. Run with a clock set days ahead, it would settle other people's test calls before their time.)
   */
  async function moveTo(call: CallRow, startsAt: Date): Promise<CallRow> {
    const seconds = Math.floor(startsAt.getTime() / 1000) - Math.floor((await callOf(call.id)).startsAt.getTime() / 1000);
    const moved = (column: SQLWrapper) => sql`${column} + make_interval(secs => ${seconds}::double precision)`;
    await db.update(schema.calls).set({ startsAt: moved(schema.calls.startsAt), endsAt: moved(schema.calls.endsAt), closedAt: moved(schema.calls.closedAt) }).where(eq(schema.calls.id, call.id));
    await db.update(schema.payments).set({ coversFrom: moved(schema.payments.coversFrom), coversUntil: moved(schema.payments.coversUntil) }).where(eq(schema.payments.callId, call.id));
    await db.update(schema.attendanceEvents).set({ providerTime: moved(schema.attendanceEvents.providerTime) }).where(eq(schema.attendanceEvents.callId, call.id));
    return callOf(call.id);
  }
  /** Past the moment a call's money is taken when nobody asked for a refund: 24 hours and 3 minutes after its start. */
  const dayOld = (call: CallRow) => moveTo(call, new Date(Date.now() - DAY - 5 * MIN));
  /** Two minutes before, and a minute past, the cut-off for money that waits for staff: 3 days after the call's end. (Every call here lasts 30 minutes.) */
  const beforeCutOff = (call: CallRow) => moveTo(call, new Date(Date.now() - 3 * DAY - 30 * MIN + 2 * MIN));
  const pastCutOff = (call: CallRow) => moveTo(call, new Date(Date.now() - 3 * DAY - 30 * MIN - MIN));
  /** One round of the helper's work on calls that are over, by the real clock. */
  const helper = () => settleFinishedCalls(new Date());
  const report = (reporter: Person, callId: string, reason: string = STAND_IN) => R.createReport({ reporterId: reporter.id, context: "call", contextId: callId, reason, text: "Check.", now: new Date() });
  const refusal = (work: Promise<unknown>) => work.then(() => "taken", (error: unknown) => (error instanceof R.ReportError ? error.message : Promise.reject(error)));
  const intentOf = async (callId: string) => stripe().paymentIntents.retrieve((await pay(callId)).stripePaymentIntentId!);
  const decided = { adminId: admin.id };

  try {
    // ----------------------------------------------------------------------
    console.log("\n1. Who may choose the reason");
    {
      const host = await hostPerson("h1");
      const fan = await person("f1");
      const nosy = await person("n1");
      // (Every call of this part is made before the first report: a report blocks the two.)
      const met = await pastCall(host, fan, 0);
      const apart = await pastCall(host, fan, 0);
      const alone = await pastCall(host, fan, 0);
      const justNow = await pastCall(host, fan, 0);
      const late = await pastCall(host, fan, 0);
      await bothThere(met);
      check("the customer of a call he was in together with the host is offered the reason", await S.mayReportStandIn(fan.id, met.id, new Date()));
      check("the host of that call is not, and neither is someone who was not on it", !(await S.mayReportStandIn(host.id, met.id, new Date())) && !(await S.mayReportStandIn(nosy.id, met.id, new Date())));
      check("the server refuses it from the host, in the reason's own sentence", (await refusal(report(host, met.id))) === STAND_IN_WORDS.notForYou);
      check("somebody else's call cannot be reported at all", (await refusal(report(nosy, met.id))) === "Call not found.");
      check("it is a reason for a call only: refused from a host's page", (await refusal(R.createReport({ reporterId: fan.id, context: "profile", contextId: `si${RUN}h1`, reason: STAND_IN, text: "", now: new Date() }))) === STAND_IN_WORDS.notForYou);

      await attend(apart, [["customer", 0, 300], ["host", 400, 900]]);
      check("a customer who was never in the room at the same time as the host is not offered it, and is refused", !(await S.mayReportStandIn(fan.id, apart.id, new Date())) && (await refusal(report(fan, apart.id))) === STAND_IN_WORDS.notForYou);
      await attend(alone, [["customer", 0, 900]]);
      check("nor one whose host never came", (await refusal(report(fan, alone.id))) === STAND_IN_WORDS.notForYou);
      check("a refused report is not saved", (await db.select().from(schema.reports).where(eq(schema.reports.reporterId, fan.id))).length === 0);

      // Seconds after the call: the room's last messages are not in, both are still written down as connected.
      await attend(justNow, [["host", 0, null], ["customer", 30, null]]);
      const early = await report(fan, justNow.id.toUpperCase());
      const saved = await reportOf(early.reference);
      check("a report made before the room's last messages are in is taken: an open connection counts as lasting until now", saved.reason === STAND_IN && saved.reportedId === host.id && saved.urgent === true);
      check("the report names its call by the call's own id, however it was spelled when it was sent", saved.contextId === justNow.id);
      check("it is urgent: staff are emailed in the report's own step", (await emailsTo(admin.email, `Urgent report R-${early.reference}`)).some((body) => body.includes("someone else took my call")));
      check("it blocks the host for the customer, like every report about a person", early.block === "done");
      check("one such report for each customer and call: a second is refused, and the reason is no longer offered", (await refusal(report(fan, justNow.id))) === STAND_IN_WORDS.already(early.reference) && !(await S.mayReportStandIn(fan.id, justNow.id, new Date())));
      check("a call with no price has no money to wait: the thank-you promises nothing about money", early.standIn?.waits === false && early.standIn.taken === false && STAND_IN_WORDS.thanks(early.standIn) === "We will email you what we found.");

      // The accepted weak spot: the host's "disconnected" arrives late. She had left before he came.
      const [hostSession] = await attend(late, [["host", 0, null], ["customer", 200, 600]]);
      const through = await report(fan, late.id);
      check("the host's \"disconnected\" is late: a customer who never met her is let through meanwhile", through.standIn !== null);
      await db.insert(schema.attendanceEvents).values({ provider: "livekit", providerEventId: `EV_${randomUUID()}`, callId: late.id, type: "participant_left", roomSessionId: "RM_standin", participantIdentity: host.id, participantSessionId: hostSession, providerTime: new Date(late.startsAt.getTime() + 100_000), payload: "{}" });
      const card = await S.standInCard(late.id, new Date());
      check("once it is in, staff's card shows no time together", card?.togetherSeconds === 0 && card.final && card.addsUp, JSON.stringify(card));
      await R.hostTookCall({ reportId: (await reportOf(through.reference)).id, ...decided });
      const closed = await reportOf(through.reference);
      check('staff close it as "The host took this call"', closed.status === "closed" && closed.adminNote === STAND_IN_NOT_CONFIRMED && closed.closedBy === admin.id);
      check("a closed report cannot be decided a second time", (await refusal(R.someoneElseTookCall({ reportId: closed.id, ...decided }))) === "That report is already closed.");
      check("the two buttons are only for this reason", (await refusal(R.hostTookCall({ reportId: randomUUID(), ...decided }))) === "Report not found.");
    }

    // ----------------------------------------------------------------------
    console.log('\n2. The money waits, with a real hold; "Someone else took this call" lets it go');
    {
      const host = await hostPerson("h2");
      const fan = await person("f2");
      const call = await heldCall(host, fan);
      await bothThere(call);
      check("the call has $40.00 held on the card", (await intentOf(call.id)).amount_capturable === 4000);
      const made2 = await report(fan, call.id);
      const waiting = await pay(call.id);
      check("after the report the hold waits for staff, with a sentence that names the report", waiting.status === "held" && waiting.needsReview && waiting.reviewReason === standInReviewReason(made2.reference) && waiting.reviewReason === `A customer reported that someone else took this call (R-${made2.reference}).`, `${waiting.status} ${waiting.reviewReason}`);
      const thanks = reportNotice(made2, STAND_IN_WORDS.thanks(made2.standIn!)).notice;
      check("the thank-you says he is not charged while Connect looks into it", made2.standIn?.waits === true && !made2.standIn.taken && thanks === `Thank you. Your report is R-${made2.reference}. We will look at it, and you will not hear from this person through Connect again. You are not charged for this call while we look into it. We will email you what we found.`, thanks);
      const old = await dayOld(call);
      await helper();
      check("the helper does not take it at the usual moment: still on hold, at Stripe too", (await pay(call.id)).status === "held" && (await intentOf(call.id)).status === "requires_capture");
      const card = await S.standInCard(call.id, new Date());
      check("staff's card: 30 minutes together, and the cut-off for the money (3 days after the call's end)", card?.togetherSeconds === 1800 && card.decideBy?.getTime() === old.endsAt.getTime() + 3 * DAY && card.letGoOn === null && card.takenCents === 0, JSON.stringify(card));
      // (Part 4: while the face check is switched on she gets its one email, which names neither the customer nor the call.)
      const toHost = await db.select().from(schema.emailOutbox).where(eq(schema.emailOutbox.to, host.email));
      check("the host is told nothing about the report itself: at most the one email that a face check is asked before her calls", toHost.every((mail) => mail.subject === "A face check before your calls" && !mail.body.includes(`R-${made2.reference}`) && !mail.body.includes(fan.name)) && toHost.length <= 1, String(toHost.length));
      check('a plain "Close" is refused for this reason, also when the server is asked directly: the report stays open', (await refusal(R.closeReport({ reportId: (await reportOf(made2.reference)).id, adminId: admin.id, note: "Looked at." }))) === "This report is closed with one of its two decisions, not with a note." && (await reportOf(made2.reference)).status === "open");

      await R.someoneElseTookCall({ reportId: (await reportOf(made2.reference)).id, ...decided });
      const after = await pay(call.id);
      check('"Someone else took this call": the hold is let go, nothing is charged', after.status === "closed_uncharged" && !after.needsReview && (after.chargedCents ?? 0) === 0 && after.reviewReason === STAND_IN_WORDS.letGo, `${after.status} ${after.reviewReason}`);
      check("at Stripe too: the hold is cancelled and nothing was received", (await intentOf(call.id)).status === "canceled" && (await intentOf(call.id)).amount_received === 0);
      const closed = await reportOf(made2.reference);
      check("the report is closed with that decision", closed.status === "closed" && closed.adminNote === STAND_IN_CONFIRMED && closed.closedBy === admin.id);
      check('the customer is emailed "You are not charged for this call."', (await emailsTo(fan.email, `Your report R-${made2.reference}`)).some((body) => body.includes("You are not charged for this call.")));
      check("nothing else follows by itself: the host is not paused", (await userOf(host.id)).pausedAt === null);
    }

    // ----------------------------------------------------------------------
    console.log('\n3. "The host took this call": charged as usual');
    {
      const host = await hostPerson("h3");
      const fan = await person("f3");
      const call = await heldCall(host, fan);
      await bothThere(call);
      const made3 = await report(fan, call.id);
      check("the hold waits", (await pay(call.id)).needsReview && (await pay(call.id)).status === "held");
      await R.hostTookCall({ reportId: (await reportOf(made3.reference)).id, ...decided });
      const unmarked = await pay(call.id);
      check("the review mark comes off, and the money is still on hold", unmarked.status === "held" && !unmarked.needsReview && unmarked.reviewReason === null);
      await dayOld(call);
      await helper();
      const taken = await pay(call.id);
      check("the helper takes the money as for every call: $40.00, by the host's time", taken.status === "charged" && taken.chargedCents === 4000 && taken.chargeReason === "attendance", `${taken.status} ${taken.chargedCents} ${taken.chargeReason}`);
      check("Stripe took the $40.00", (await intentOf(call.id)).amount_received === 4000);
      const closed = await reportOf(made3.reference);
      check('the report is closed with that decision, and the customer is emailed "This call is charged as usual."', closed.status === "closed" && closed.adminNote === STAND_IN_NOT_CONFIRMED && (await emailsTo(fan.email, `Your report R-${made3.reference}`)).some((body) => body.includes("We looked into it. This call is charged as usual.")));
    }

    // ----------------------------------------------------------------------
    console.log("\n4. Nobody decides: the hold is let go at the cut-off, and nothing is charged");
    {
      const host = await hostPerson("h4");
      const fan = await person("f4");
      const call = await heldCall(host, fan);
      await bothThere(call);
      const made4 = await report(fan, call.id);
      await beforeCutOff(call);
      await helper();
      check("just before the cut-off it still waits", (await pay(call.id)).status === "held" && (await pay(call.id)).needsReview);
      await pastCutOff(call);
      await helper();
      const gone = await pay(call.id);
      check("at the cut-off the helper lets the hold go: never charged", gone.status === "closed_uncharged" && (gone.chargedCents ?? 0) === 0 && /No decision was made in time/.test(gone.reviewReason ?? ""), `${gone.status} ${gone.reviewReason}`);
      check("at Stripe too", (await intentOf(call.id)).status === "canceled");
      const card = await S.standInCard(call.id, new Date());
      check("the report stays open, and its card says the money was let go", (await reportOf(made4.reference)).status === "open" && card?.decideBy === null && card.letGoOn !== null && card.takenCents === 0, JSON.stringify(card));
      await R.hostTookCall({ reportId: (await reportOf(made4.reference)).id, ...decided });
      check("a decision now only closes the report, and the customer is not told that anything is charged", (await reportOf(made4.reference)).status === "closed" && (await pay(call.id)).status === "closed_uncharged" && (await emailsTo(fan.email, `Your report R-${made4.reference}`)).some((body) => body.includes("Nothing is charged for this call.") && !body.includes("charged as usual")));
    }

    // ----------------------------------------------------------------------
    console.log('\n5. A report after the charge: the money stays taken until staff decide; "someone else" gives it back');
    {
      const host = await hostPerson("h5");
      const fan = await person("f5");
      const call = await heldCall(host, fan);
      await bothThere(call);
      await dayOld(call);
      await helper();
      check("the call was charged $40.00 before anybody reported", (await pay(call.id)).status === "charged" && (await pay(call.id)).chargedCents === 4000);
      const made5 = await report(fan, call.id);
      const still = await pay(call.id);
      check("the report leaves the charge as it is", still.status === "charged" && still.refundedCents === 0 && !still.needsReview);
      check("the thank-you says the call was already charged, and that he gets the money back if someone else took it", made5.standIn?.taken === true && STAND_IN_WORDS.thanks(made5.standIn) === "This call was already charged. If we find that someone else took it, you get the money back. We will email you what we found.");
      const card = await S.standInCard(call.id, new Date());
      check("staff's card says what was taken, and names no cut-off: taken money waits for the decision", card?.takenCents === 4000 && card.decideBy === null && card.letGoOn === null);
      await pastCutOff(call);
      await helper();
      check("no cut-off gives it back by itself", (await pay(call.id)).refundedCents === 0 && (await reportOf(made5.reference)).status === "open");
      await R.someoneElseTookCall({ reportId: (await reportOf(made5.reference)).id, ...decided });
      const back = await pay(call.id);
      check('"Someone else took this call": refunded in full, and the host gets nothing', back.refundedCents === 4000 && back.transferStatus === "not_owed", `${back.refundedCents} ${back.transferStatus}`);
      const refunds = await stripe().refunds.list({ payment_intent: back.stripePaymentIntentId! });
      check("Stripe gave the $40.00 back", refunds.data.reduce((sum, refund) => sum + refund.amount, 0) === 4000);
      const [line] = await db.select().from(schema.refunds).where(eq(schema.refunds.paymentId, back.id));
      check("the refund is Connect's, with its reason", line?.decidedAs === "admin" && line.decidedBy === admin.id && (line.reason ?? "").includes(STAND_IN_WORDS.refundSentence));
      check("the report is closed with that decision", (await reportOf(made5.reference)).adminNote === STAND_IN_CONFIRMED);
    }

    // ----------------------------------------------------------------------
    console.log("\n6. The second customer pauses the host");
    {
      const host = await hostPerson("h6");
      const [ann, ben, cat, dan, eve] = [await person("a6"), await person("b6"), await person("c6"), await person("d6"), await person("e6")];
      const paused = async () => (await userOf(host.id)).pausedAt !== null;
      /** A paid call the two were in, with a hold in our own record only. `charged`: written down as really paid for (what plan 52's count asks for). */
      const seen = async (cust: Person, options: { price?: number; charged?: boolean } = {}) => {
        const call = await pastCall(host, cust, options.price ?? PRICE);
        if ((options.price ?? PRICE) > 0) await pretendHeld(call);
        if (options.charged) {
          await db.update(schema.payments).set({ status: "charged", chargedCents: 4000, chargedAt: new Date(), chargeReason: "attendance", originalHostShareCents: 3800 }).where(eq(schema.payments.id, (await pay(call.id)).id));
          fakeCharged.push((await pay(call.id)).id);
        }
        await bothThere(call);
        return call;
      };
      const first = await seen(ann, { charged: true });
      await report(ann, first.id);
      check("one customer's report does not pause the host", (await S.standInReporters(host.id)) === 1 && !(await paused()));
      await report(ann, (await seen(ann)).id);
      check("the same customer again, from another call: still one customer, no pause", (await S.standInReporters(host.id)) === 1 && !(await paused()));
      await report(dan, (await seen(dan, { price: 0 })).id);
      check("a report from a call with no price does not count toward this pause", (await S.standInReporters(host.id)) === 1 && !(await paused()));

      // The host reports the customer back, from the same call. And, to compare, the same with another reason.
      await report(host, first.id, "other");
      const other = await seen(cat, { charged: true });
      await report(cat, other.id, "other");
      await report(host, other.id, "other");
      const counted = (await countedReporters(new Date(), host.id)).get(host.id) ?? new Set<string>();
      check("the host's report back cancels nothing here: the count is as it was", (await S.standInReporters(host.id)) === 1);
      check("and in plan 52's count such a report stays in, where a report for any other reason is left out when the host reported back", counted.has(ann.id) && !counted.has(cat.id), [...counted].join());

      const second = await report(ben, (await seen(ben)).id);
      const now6 = await userOf(host.id);
      check("a second customer with such a report: the host is paused at once", (await S.standInReporters(host.id)) === 2 && now6.pausedAt !== null && now6.pausedReason === AUTO_PAUSE_WORDS.standIn.reason, `${now6.pausedReason}`);
      check("the report that paused her is saved like the others, with its money waiting", second.standIn?.waits === true);
      const told = (await emailsTo(host.email, "Your Connect account is paused")).join("\n");
      check("she is told in general words, never who or how many", told.includes("customers told us that someone other than you took their calls") && !/Check a6|Check b6|\b(2|two|second)\b/i.test(told), told.slice(0, 200));
      check("staff get the email about the pause", (await emailsTo(admin.email, AUTO_PAUSE_WORDS.standIn.founderSubject)).some((body) => body.includes(host.email)));

      const lifted = await R.liftPause({ adminId: admin.id, userId: host.id });
      check("staff can lift it, and what was reported before no longer counts", lifted && !(await paused()) && (await S.standInReporters(host.id)) === 0);
      await report(eve, (await seen(eve)).id);
      check("after the lift one new report does not pause her again", (await S.standInReporters(host.id)) === 1 && !(await paused()));

      // A report staff confirmed still counts; one staff closed as "The host took this call" does not.
      const hostB = await hostPerson("h6b");
      const hostC = await hostPerson("h6c");
      const callWith = async (h: Person, cust: Person) => {
        const call = await pastCall(h, cust);
        await pretendHeld(call);
        await bothThere(call);
        return call;
      };
      const confirmed = await report(ann, (await callWith(hostB, ann)).id);
      await R.someoneElseTookCall({ reportId: (await reportOf(confirmed.reference)).id, ...decided });
      check("a confirmed report alone pauses nobody (Pause and Suspend stay staff's own buttons)", (await userOf(hostB.id)).pausedAt === null && (await S.standInReporters(hostB.id)) === 1);
      await report(ben, (await callWith(hostB, ben)).id);
      check("a first report staff confirmed, then a second customer: paused", (await userOf(hostB.id)).pausedAt !== null);
      const notHer = await report(ann, (await callWith(hostC, ann)).id);
      await R.hostTookCall({ reportId: (await reportOf(notHer.reference)).id, ...decided });
      await report(ben, (await callWith(hostC, ben)).id);
      check('a first report staff closed as "The host took this call", then a second customer: not paused', (await userOf(hostC.id)).pausedAt === null && (await S.standInReporters(hostC.id)) === 1);
      await closePretend();
    }

    // ----------------------------------------------------------------------
    console.log("\n6b. A decision that comes a minute late, and a payment that was under review already");
    {
      const host = await hostPerson("h6d");
      const [ann, ben] = [await person("a6d"), await person("b6d")];
      // The cut-off has passed and the helper has not come round yet. Staff press "The host took this call".
      const late = await pastCall(host, ann);
      await pretendHeld(late);
      await bothThere(late);
      const madeLate = await report(ann, late.id);
      await pastCutOff(late);
      await R.hostTookCall({ reportId: (await reportOf(madeLate.reference)).id, ...decided });
      const kept = await pay(late.id);
      check('"The host took this call", pressed after the cut-off: the mark stays, so the helper cannot take the money', kept.status === "held" && kept.needsReview && kept.reviewReason === standInReviewReason(madeLate.reference), `${kept.status} ${kept.needsReview}`);
      check("the customer is not told that the call is charged", (await reportOf(madeLate.reference)).status === "closed" && (await emailsTo(ann.email, `Your report R-${madeLate.reference}`)).some((body) => body.includes("Nothing is charged for this call.") && !body.includes("charged as usual")));
      await helper();
      const letGo = await pay(late.id);
      check("the helper's next round lets the hold go: undecided by the cut-off is never charged", letGo.status === "closed_uncharged" && (letGo.chargedCents ?? 0) === 0 && /No decision was made in time/.test(letGo.reviewReason ?? ""), `${letGo.status} ${letGo.reviewReason}`);

      // A hold that was under review already, because the call's record did not add up, when the report comes.
      const mixed = await pastCall(host, ben);
      await pretendHeld(mixed);
      await bothThere(mixed);
      const own = "The call's record did not add up (written by the stand-in check).";
      await db.update(schema.payments).set({ needsReview: true, reviewReason: own }).where(eq(schema.payments.id, (await pay(mixed.id)).id));
      const madeMixed = await report(ben, mixed.id);
      const both = await pay(mixed.id);
      check("the report's sentence is put before the payment's own reason, so the review list leads to the report and offers no \"Charge\"", both.needsReview && both.reviewReason === `${standInReviewReason(madeMixed.reference)} ${own}` && standInReferenceOf(both.reviewReason) === madeMixed.reference && madeMixed.standIn?.waits === true, `${both.reviewReason}`);
      // More time added in a call can be accepted while the recording of its hold is not finished (the bank's answer was
      // lost; Stripe's own message said "held"). Such a hold is a hold, and waits like any other.
      const half = await pastCall(host, ben);
      await pretendHeld(half);
      await bothThere(half);
      const [unfinished] = await db.insert(schema.moneyOperations).values({ paymentId: (await pay(half.id)).id, kind: "hold", label: `hold:standin-check:${randomUUID()}`, params: "{}" }).returning();
      // (Staged without a report of its own: ben has reported this host from another call, and the block stands.)
      const marked = await db.transaction((tx) => S.holdMoneyForStandIn(tx, half.id, madeMixed.reference));
      await db.delete(schema.moneyOperations).where(eq(schema.moneyOperations.id, unfinished.id));
      check("a hold whose own recording is not finished yet is marked too: only a charge on its way is left alone", marked.waits && !marked.taken && (await pay(half.id)).needsReview && (await pay(half.id)).reviewReason === standInReviewReason(madeMixed.reference));
      await R.hostTookCall({ reportId: (await reportOf(madeMixed.reference)).id, ...decided });
      const again = await pay(mixed.id);
      check('"The host took this call": it goes back to its own review, with its own reason', again.status === "held" && again.needsReview && again.reviewReason === own, `${again.needsReview} ${again.reviewReason}`);
      await closePretend();
    }

    // ----------------------------------------------------------------------
    console.log("\n7. A member's call, both ways");
    {
      const J = await import("../src/lib/membership/join");
      const C = await import("../src/lib/membership/charge");
      const M = await import("../src/lib/membership/book");
      const { MEMBERSHIP_WORDING_VERSION } = await import("../src/lib/membership/wording");
      const months = schema.membershipMonths;
      const monthOf = async (id: string) => (await db.select().from(months).where(eq(months.id, id)))[0];
      // A host with a membership of 2 hours at $7.50 per 15 minutes ($60.00 a month), and hours every day.
      const host = await hostPerson("h7");
      await db.insert(schema.hostSettings).values({ userId: host.id, payoutsReady: true, freeCancelMinutes: 0 }).onConflictDoNothing();
      await db.insert(schema.hostCalendars).values({ userId: host.id, timeZone: "America/New_York", lengths: "30", noticeHours: 24, noticeMinutes: 1440, horizonWeeks: 2, breakMinutes: 5 });
      for (let weekday = 1; weekday <= 7; weekday++) await db.insert(schema.weeklyHours).values({ hostId: host.id, weekday, startMinute: 540, endMinute: 720 });
      await db.insert(schema.membershipOffers).values({ hostId: host.id, on: true, pricePer15Cents: 750, includedMinutes: 120 });
      // (Memberships are switched on for this host, unless they are on for everyone; put back at the end.)
      if (before.memberships !== "everyone") await setSwitches({ memberships: "named", membershipsHosts: [...(before.memberships === "named" ? before.membershipsHosts : []), host.id] });
      const fan = await person("f7");
      // The two have had a call (one he asked for himself, as her page would book it), so she can invite him; then he
      // joins and pays the month, the real way.
      const earlier = new Date(Date.now() - 2 * DAY);
      const [had] = await db.insert(schema.calls).values({ hostId: host.id, customerId: fan.id, startsAt: earlier, endsAt: new Date(earlier.getTime() + 30 * MIN), roomName: `standin-${randomUUID()}`, pricePer15Cents: 0, closedAt: new Date(earlier.getTime() + 31 * MIN) }).returning();
      await db.insert(schema.bookings).values({ hostId: host.id, customerId: fan.id, startsAt: earlier, endsAt: had.endsAt, lengthMinutes: 30, breakMinutes: 5, pricePer15Cents: 0, totalCents: 0, freeCancelMinutes: 0, stage: "accepted", requestKey: randomUUID(), callId: had.id });
      await bothThere(had);
      const invitation = await J.invite({ hostId: host.id, customerId: fan.id, now: new Date() });
      const started = await J.join({ customerId: fan.id, inviteId: invitation.inviteId, requestId: randomUUID(), agreed: true, wordingVersion: MEMBERSHIP_WORDING_VERSION, now: new Date() });
      await C.payNow({ monthId: started.monthId, memberId: fan.id });
      await stripe().paymentIntents.confirm((await monthOf(started.monthId)).stripePaymentIntentId!, { payment_method: "pm_card_visa", return_url: "https://example.com/return" });
      await C.syncMonth(started.monthId, new Date());
      await C.takeMonth(started.monthId, new Date());
      /** A member's call of 30 minutes ($15.00 of his month), moved into the past and attended by both. */
      const memberCall = async (nth: number, hoursAgo: number): Promise<CallRow> => {
        const view = await M.memberBookingView(fan.id, host.id, new Date());
        const open = await M.memberOpenTimes(view!, 30, new Date());
        const month = await monthOf(started.monthId);
        const result = await M.bookAsMember({ customer: fan, hostId: host.id, startsAt: open[nth].startsAt, lengthMinutes: 30, requestKey: randomUUID(), seen: { pricePer15Cents: month.pricePer15Cents, freeCancelMinutes: view?.offer.freeCancelMinutes ?? 0, wordsVersion: CARD_CONSENT_VERSION }, now: new Date() });
        if (result.outcome !== "booked") throw new Error(`could not book as a member: ${result.outcome}`);
        const startsAt = new Date(Math.ceil((Date.now() - hoursAgo * 60 * MIN) / 1000) * 1000);
        const endsAt = new Date(startsAt.getTime() + 30 * MIN);
        await db.update(schema.calls).set({ startsAt, endsAt }).where(eq(schema.calls.id, result.booking.callId!));
        await db.update(schema.payments).set({ coversFrom: startsAt, coversUntil: endsAt }).where(eq(schema.payments.callId, result.booking.callId!));
        const call = await callOf(result.booking.callId!);
        await bothThere(call);
        return call;
      };
      // All four are booked before the first report: a report blocks, and a block ends the membership. Three are over
      // (each past the usual moment for using its time); the fourth is still to come.
      const one = await memberCall(0, 30);
      const two = await memberCall(1, 28);
      const three = await memberCall(2, 26);
      const openNow = await M.memberOpenTimes((await M.memberBookingView(fan.id, host.id, new Date()))!, 30, new Date());
      const fourth = await M.bookAsMember({ customer: fan, hostId: host.id, startsAt: openNow[3].startsAt, lengthMinutes: 30, requestKey: randomUUID(), seen: { pricePer15Cents: 750, freeCancelMinutes: 0, wordsVersion: CARD_CONSENT_VERSION }, now: new Date() });
      if (fourth.outcome !== "booked") throw new Error(`could not book as a member: ${fourth.outcome}`);
      check("each call has $15.00 of the member's month set aside", (await pay(one.id)).kind === "member_call" && (await pay(one.id)).bookedCents === 1500 && (await monthOf(started.monthId)).setAsideCents === 6000);

      // The fourth starts in four minutes, and the two are in its room already (it opens five minutes early). He
      // reports from there. The block that follows a report cancels a call that has not started.
      const soon = new Date(Math.ceil((Date.now() + 4 * MIN) / 1000) * 1000);
      await db.update(schema.calls).set({ startsAt: soon, endsAt: new Date(soon.getTime() + 30 * MIN) }).where(eq(schema.calls.id, fourth.booking.callId!));
      await db.update(schema.payments).set({ coversFrom: soon, coversUntil: new Date(soon.getTime() + 30 * MIN) }).where(eq(schema.payments.callId, fourth.booking.callId!));
      const four = await callOf(fourth.booking.callId!);
      for (const [who, secondsAgo] of [[host.id, 30], [fan.id, 20]] as const) {
        await db.insert(schema.attendanceEvents).values({ provider: "livekit", providerEventId: `EV_${randomUUID()}`, callId: four.id, type: "participant_joined", roomSessionId: "RM_standin", participantIdentity: who, participantSessionId: `PA_${randomUUID().slice(0, 8)}`, providerTime: new Date(Date.now() - secondsAgo * 1000), payload: "{}" });
      }
      const madeFour = await report(fan, four.id);
      const [cancelledFour, backFour] = [await callOf(four.id), await pay(four.id)];
      check("a report from the room before the booked start is taken, and the block that follows it cancels that call", madeFour.standIn !== null && madeFour.block === "done" && cancelledFour.cancelledAt !== null && cancelledFour.cancelledLate === false, `${madeFour.block} ${cancelledFour.cancelledAt}`);
      check("the time set aside for the cancelled call comes back at once: it is not left waiting for a review that never ends", backFour.status === "closed_uncharged" && !backFour.needsReview && (await monthOf(started.monthId)).setAsideCents === 4500, `${backFour.status} ${backFour.needsReview} ${(await monthOf(started.monthId)).setAsideCents}`);

      const madeOne = await report(fan, one.id);
      const madeTwo = await report(fan, two.id);
      const madeThree = await report(fan, three.id);
      const [waitOne, waitTwo, waitThree] = [await pay(one.id), await pay(two.id), await pay(three.id)];
      check("after the reports the member's time waits for staff, as a card hold does", waitOne.status === "held" && waitOne.needsReview && waitOne.reviewReason === standInReviewReason(madeOne.reference) && waitTwo.needsReview && waitThree.needsReview && madeOne.standIn?.waits === true && madeTwo.standIn?.waits === true && madeThree.standIn?.waits === true);
      await helper();
      check("the helper does not use it at the usual moment", (await pay(one.id)).status === "held" && (await pay(two.id)).status === "held" && (await pay(three.id)).status === "held");
      check("one member with four such reports is one customer: no pause", (await S.standInReporters(host.id)) === 1 && (await userOf(host.id)).pausedAt === null);

      await R.someoneElseTookCall({ reportId: (await reportOf(madeOne.reference)).id, ...decided });
      const backOne = await pay(one.id);
      check('"Someone else took this call": nothing is used from his month for it, and the $15.00 comes back to him', backOne.status === "closed_uncharged" && (backOne.chargedCents ?? 0) === 0 && (await monthOf(started.monthId)).setAsideCents === 3000, `${backOne.status} ${(await monthOf(started.monthId)).setAsideCents}`);
      await R.hostTookCall({ reportId: (await reportOf(madeTwo.reference)).id, ...decided });
      check('"The host took this call": the mark comes off', (await pay(two.id)).status === "held" && !(await pay(two.id)).needsReview);
      await helper();
      const usedTwo = await pay(two.id);
      check("and the helper uses his time as for every member's call: $15.00", usedTwo.status === "charged" && usedTwo.chargedCents === 1500 && (await monthOf(started.monthId)).setAsideCents === 1500, `${usedTwo.status} ${usedTwo.chargedCents}`);
      check("the third still waits", (await pay(three.id)).status === "held" && (await pay(three.id)).needsReview);
      // Nobody decides the third: a member's time has no card hold, and its cut-off is 3 days after the call.
      await pastCutOff(three);
      await helper();
      const backThree = await pay(three.id);
      check("nobody decides: at the cut-off the member's time comes back, and nothing is used", backThree.status === "closed_uncharged" && (backThree.chargedCents ?? 0) === 0 && /No decision was made in time/.test(backThree.reviewReason ?? "") && (await monthOf(started.monthId)).setAsideCents === 0, `${backThree.status} ${backThree.reviewReason}`);
      const cardThree = await S.standInCard(three.id, new Date());
      check("its report stays open until staff decide, and its card says the time was let go", (await reportOf(madeThree.reference)).status === "open" && cardThree !== null && cardThree.letGoOn !== null);
    }

    // ----------------------------------------------------------------------
    console.log("\n8. Any other reason still costs exactly what it did");
    {
      const host = await hostPerson("h8");
      const fan = await person("f8");
      const call = await heldCall(host, fan);
      await bothThere(call);
      const made8 = await report(fan, call.id, "impersonation");
      const untouched = await pay(call.id);
      check('a report for "Pretending to be someone else" writes nothing about money: no review, no wait', made8.standIn === null && untouched.status === "held" && !untouched.needsReview && untouched.reviewReason === null);
      check("and it is not counted as a report that someone else took a call", (await S.standInReporters(host.id)) === 0);
      await dayOld(call);
      await helper();
      const taken = await pay(call.id);
      check("the call is charged at the usual moment, in full: $40.00", taken.status === "charged" && taken.chargedCents === 4000 && (await intentOf(call.id)).amount_received === 4000, `${taken.status} ${taken.chargedCents}`);
    }

    // ----------------------------------------------------------------------
    console.log("\n9. The form, the call's page and staff's pages, as the test customer, the test host and the test admin");
    {
      const login = async (email: string) => {
        const jar: Jar = new Map();
        const answer = await send("/api/auth/sign-in/email", { body: { email, password: passwordOf(email) }, jar });
        if (answer.status !== 200) throw new Error(`Could not log in as ${email}: ${answer.status}`);
        return jar;
      };
      // Several runs in a row must not run into the limit on logins: only that one count is emptied, on this computer's database.
      await db.delete(schema.rateLimit).where(like(schema.rateLimit.key, "%/sign-in/email"));
      const coryJar = await login("customer@test.local");
      const hanaJar = await login("host@test.local");
      const adminJar = await login("admin@test.local");
      const second = await send("/api/auth/two-factor/verify-totp", { body: { code: totpCode(adminSecret), trustDevice: false }, jar: adminJar });
      if (second.status !== 200) throw new Error(`The admin's second login step was refused: ${second.status}`);
      const reportsHere: string[] = [];
      try {
        // A paid call between the two test accounts that ran to its end 90 minutes ago, put straight into the database.
        const startsAt = new Date(Math.ceil((Date.now() - 120 * MIN) / 1000) * 1000);
        const [row] = await db.insert(schema.calls).values({ hostId: hana.id, customerId: cory.id, startsAt, endsAt: new Date(startsAt.getTime() + 30 * MIN), roomName: `standin-${randomUUID()}`, pricePer15Cents: PRICE }).returning();
        direct.push(row.id);
        await db.insert(schema.bookings).values({ hostId: hana.id, customerId: cory.id, startsAt, endsAt: row.endsAt, lengthMinutes: 30, breakMinutes: 5, pricePer15Cents: PRICE, totalCents: PRICE * 2, freeCancelMinutes: 0, note: "", stage: "accepted", source: "admin", requestKey: randomUUID(), requestedAt: new Date(), decidedAt: new Date(), callId: row.id, cardConsentVersion: CARD_CONSENT_VERSION });
        await db.transaction((tx) => createPaymentForCall(tx, row));
        await pretendHeld(row);
        await bothThere(row);

        const form = (await send(`/report?call=${row.id}`, { jar: coryJar })).text;
        check("the customer's report form offers \"Someone else took my call\"", new RegExp(`<option value="${STAND_IN}"[^>]*>Someone else took my call</option>`).test(form));
        check("and says the one exception: this report makes the money wait", words(form).includes(END_WORDS.reportNoMoneyBut));
        const hostForm = (await send(`/report?call=${row.id}`, { jar: hanaJar })).text;
        check("the host's form for the same call does not offer it, and says nothing about money", hostForm.includes('value="impersonation"') && !hostForm.includes(`value="${STAND_IN}"`) && !words(hostForm).includes("A report does not change"));
        // (The page of the host of part 1: the test host need not have one.)
        const fromPage = (await send(`/report?profile=si${RUN}h1`, { jar: coryJar })).text;
        check("nor does the form opened from a host's page", fromPage.includes('value="impersonation"') && !fromPage.includes(`value="${STAND_IN}"`));
        const screen = words((await send(`/calls/${row.id}/ended`, { jar: coryJar })).text);
        check('the screen with "Report", "Block" and "Neither" says the same exception under "Report"', screen.includes(END_WORDS.reportNoMoneyBut));
        // Once the call's money is taken, "you are not charged while Connect looks into it" would not be true any more:
        // the sentence goes, and the reason stays. (The charge is written into our own record for a moment, and put back.)
        const itsPayment = await pay(row.id);
        await db.update(schema.payments).set({ status: "charged", chargedCents: 4000, chargedAt: new Date(), chargeReason: "attendance", originalHostShareCents: 3800 }).where(eq(schema.payments.id, itsPayment.id));
        const takenForm = (await send(`/report?call=${row.id}`, { jar: coryJar })).text;
        const takenScreen = words((await send(`/calls/${row.id}/ended`, { jar: coryJar })).text);
        await db.update(schema.payments).set({ status: "held", chargedCents: null, chargedAt: null, chargeReason: null, originalHostShareCents: null }).where(eq(schema.payments.id, itsPayment.id));
        check("for a call that was already charged the reason is still offered, and nothing says that he is not charged meanwhile", takenForm.includes(`value="${STAND_IN}"`) && !words(takenForm).includes(END_WORDS.reportNoMoneyBut) && !takenScreen.includes(END_WORDS.reportNoMoneyBut));
        check("the host's screen does not", !words((await send(`/calls/${row.id}/ended`, { jar: hanaJar })).text).includes("A report does not change"));

        // The report is written straight into the database, with its mark on the money, and WITHOUT the block that
        // follows a real report: the two test accounts are shared, and a block would cancel every call still to come
        // between them, and end a membership, that somebody else's check may have made.
        const filed = await db.transaction(async (tx) => {
          const [made9] = await tx.insert(schema.reports).values({ reporterId: cory.id, reportedId: hana.id, context: "call", contextId: row.id, reason: STAND_IN, text: "It was not her.", urgent: true, snapshot: JSON.stringify({ call: { id: row.id, startsAt: row.startsAt, endsAt: row.endsAt, safetyEndedAt: null, safetyEndedBy: null, endedNowBy: null } }) }).returning();
          await S.holdMoneyForStandIn(tx, row.id, made9.reference);
          return made9;
        });
        reportsHere.push(filed.id);
        const his = words((await send(`/calls/${row.id}/results`, { jar: coryJar })).text);
        const hers = words((await send(`/calls/${row.id}/results`, { jar: hanaJar })).text);
        check("the call's page, for the customer: he told us, and nothing is charged while Connect looks into it", his.includes("You told us that someone else took this call. Nothing is charged while Connect looks into it."), his.slice(0, 200));
        // (Her page has "as reported by the video service" in it: only a report by a person is looked for.)
        check("for the host: Connect is looking into this call, and never who reported or why", hers.includes("Connect is looking into this call. Nothing is charged or paid until that is decided.") && !/someone else took|told us|customer reported|your report|R-\d/i.test(hers), /someone else took|told us|customer reported|your report|R-\d/i.exec(hers)?.[0] ?? "");
        const formAfter = await send(`/report?call=${row.id}`, { jar: coryJar });
        check("once reported, the form is still there with its other reasons, and no longer offers this one for that call", formAfter.status === 200 && formAfter.text.includes('value="impersonation"') && !formAfter.text.includes(`value="${STAND_IN}"`));

        const adminHome = (await send("/admin", { jar: adminJar })).text;
        const payment = await pay(row.id);
        check('the review list shows "Decide on report R-…" with a link, in place of the amount and release forms', adminHome.includes(`href="/admin/reports#R-${filed.reference}"`) && words(adminHome).includes(`Decide on report R-${filed.reference}`) && !adminHome.includes(`name="paymentId" value="${payment.id}"`));
        const reportsPage = (await send("/admin/reports", { jar: adminJar })).text;
        const cardHtml = reportsPage.slice(reportsPage.indexOf(`id="R-${filed.reference}"`)).split("</li>")[0];
        const cardWords = words(cardHtml);
        check("staff's card: the reason, marked urgent", cardWords.includes("URGENT") && cardWords.includes(`R-${filed.reference}: Someone else took my call`), cardWords.slice(0, 160));
        check("it adds how long the two were in the call together, and the cut-off for the money", cardWords.includes(`In the call together, in its booked time: ${formatDuration(1800)}.`) && cardWords.includes("The customer's money waits for your decision until") && cardWords.includes("After that it is let go and nothing is charged."), cardWords.slice(0, 400));
        check('it has the two buttons, and no plain "Close this report"', cardWords.includes(STAND_IN_WORDS.buttonConfirmed) && cardWords.includes(STAND_IN_WORDS.buttonNotConfirmed) && cardHtml.includes('name="found" value="someone_else"') && cardHtml.includes('name="found" value="the_host"') && !cardWords.includes("Close this report"));
        check("Pause and Suspend stay staff's own buttons on the same card", cardWords.includes("Pause the account"));
      } finally {
        // Only what this part made between the two test accounts is taken away again, so that they can go on being used.
        if (reportsHere.length > 0) await db.delete(schema.reports).where(inArray(schema.reports.id, reportsHere));
        await closePretend();
      }
    }

    // ======================================================================
    // Part 2 of the plan: staff's tools
    // ======================================================================
    const login = async (email: string, password: string) => {
      const jar: Jar = new Map();
      const answer = await send("/api/auth/sign-in/email", { body: { email, password }, jar });
      if (answer.status !== 200) throw new Error(`Could not log in as ${email}: ${answer.status}`);
      return jar;
    };
    await db.delete(schema.rateLimit).where(or(like(schema.rateLimit.key, "%/sign-in/email"), like(schema.rateLimit.key, "%/sign-up/email")));
    const staffJar = await login("admin@test.local", passwordOf("admin@test.local"));
    if ((await send("/api/auth/two-factor/verify-totp", { body: { code: totpCode(adminSecret), trustDevice: false }, jar: staffJar })).status !== 200) throw new Error("The admin's second login step was refused.");
    const confirmedAccount = async (userId: string, network: string, nameKey: string, providerAccountId: string | null = null) =>
      (await db.insert(schema.socialAccounts).values({ userId, network, nameTyped: nameKey, nameKey, url: `https://example.test/${network}/${nameKey}`, code: `connect-${randomUUID().slice(0, 10)}`, codeExpiresAt: new Date(Date.now() + DAY), claimedAt: new Date(), confirmedAt: new Date(), providerAccountId }).returning())[0];
    const profileOf = async (id: string) => (await db.select().from(schema.hostProfiles).where(eq(schema.hostProfiles.userId, id)))[0];
    const accountsOf = (id: string) => db.select().from(schema.socialAccounts).where(eq(schema.socialAccounts.userId, id));
    const checksOf = (id: string) => db.select().from(schema.identityChecks).where(eq(schema.identityChecks.userId, id)).orderBy(schema.identityChecks.createdAt);
    const actionsOn = async (id: string, action: string) => (await db.select().from(schema.adminActions).where(and(eq(schema.adminActions.targetUserId, id), eq(schema.adminActions.action, action)))).length;
    const refused = async (attempt: Promise<unknown>) => {
      try {
        await attempt;
        return null;
      } catch (error) {
        return error instanceof Error ? error.message : String(error);
      }
    };
    const noticeNow = currentVersion("identity-check-notice", new Date()).version;

    // ----------------------------------------------------------------------
    console.log("\n10. Take this account off this profile");
    {
      const host = await hostPerson("h10");
      const handle = `si${RUN}h10`;
      const insta = await confirmedAccount(host.id, "instagram", `si${RUN}insta`, `ig-${RUN}`);
      const tube = await confirmedAccount(host.id, "youtube", `si${RUN}tube`);
      // Her photo was taken from the Instagram account.
      await db.insert(schema.hostPhotos).values({ userId: host.id, network: "instagram", sourceNameKey: insta.nameKey, sourceAccountId: `ig-${RUN}`, sha256: `standin-${RUN}`, bytes: Buffer.from([255, 216, 255]), takenAt: new Date(), checkedBy: "a check", rulesVersion: "a check", width: 1, height: 1, byteLength: 3 });
      check("the host herself cannot remove her last confirmed account (the rule that exists)", (await P.removeSocialName(host.id, tube.id).then(() => P.removeSocialName(host.id, insta.id)).then(() => null, (error: Error) => error.message)) === P.LAST_CONFIRMED_ACCOUNT && (await accountsOf(host.id)).length === 1);
      // (That took the YouTube account away, as she may. It is confirmed again for what follows.)
      const tubeAgain = await confirmedAccount(host.id, "youtube", `si${RUN}tube`);
      const people = (await send("/admin/people", { jar: staffJar })).text;
      check('staff\'s page lists each confirmed account of the host with "Take this account off this profile"', people.includes(`name="id" value="${insta.id}"`) && people.includes(`name="id" value="${tubeAgain.id}"`) && words(people).includes("Take this account off this profile"));
      const unsure = await press("/admin/people", [`value="${insta.id}"`], {}, staffJar);
      check("without the tick nothing is taken off", noticeOf(unsure.to) === "Tick the box to take an account off a profile. Nothing was changed." && (await accountsOf(host.id)).length === 2);
      // A page left open: the host has connected another account on the same line since (the line keeps its number).
      const stale = await press("/admin/people", [`value="${insta.id}"`], { sure: "on", nameKey: `si${RUN}before` }, staffJar);
      check("a page that shows another name than the line has now takes nothing off", /it has changed\. Nothing was changed/.test(noticeOf(stale.to)) && (await accountsOf(host.id)).length === 2 && (await emailsTo(host.email, "An account was taken off your Connect profile")).length === 0, noticeOf(stale.to));
      const first = await press("/admin/people", [`value="${insta.id}"`], { sure: "on" }, staffJar);
      const afterFirst = await accountsOf(host.id);
      check("with it, the account's line is deleted, and the page stays up: one confirmed account is left", noticeOf(first.to) === `Instagram @${insta.nameKey} was taken off the profile, and the host was emailed.` && afterFirst.length === 1 && afterFirst[0].network === "youtube" && (await profileOf(host.id)).status === "approved" && (await P.publicProfile(handle)) !== null, noticeOf(first.to));
      check("the photo that was taken from that account went with it", (await db.select().from(schema.hostPhotos).where(eq(schema.hostPhotos.userId, host.id))).length === 0);
      const mail = await emailsTo(host.email, "An account was taken off your Connect profile");
      check("the host is emailed which account, and that she can confirm it again", mail.length === 1 && mail[0].includes(`Instagram @${insta.nameKey}`) && mail[0].includes("you can confirm it again on your Hosting page") && !mail[0].includes("your page is not shown"));
      check("it is written in the admins' record", (await actionsOn(host.id, "social account taken off")) === 1);
      check("the same press again changes nothing", /no longer confirmed/.test((await refused(P.takeAccountOff({ id: insta.id, nameKey: insta.nameKey, by: admin.id }))) ?? "") && (await accountsOf(host.id)).length === 1);

      const last = await P.takeAccountOff({ id: tubeAgain.id, nameKey: tubeAgain.nameKey, by: admin.id });
      check('the last confirmed account: the page goes back to "pending", which hides it', last.hidden && (await accountsOf(host.id)).length === 0 && (await profileOf(host.id)).status === "pending" && (await P.publicProfile(handle)) === null);
      const lastMail = await emailsTo(host.email, "An account was taken off your Connect profile");
      check("and the host is told that her page is not shown until an account is confirmed again", lastMail.length === 2 && lastMail.some((body) => body.includes("your page is not shown until such an account is confirmed again")));
      // An account that was only typed, never confirmed, is not staff's to take off.
      await P.addSocialName(host.id, "youtube", `si${RUN}tube`);
      const [typed] = await accountsOf(host.id);
      check("the account can be added again by whoever controls it, and an account that is not confirmed cannot be taken off", typed?.confirmedAt === null && /no longer confirmed/.test((await refused(P.takeAccountOff({ id: typed.id, nameKey: typed.nameKey, by: admin.id }))) ?? "") && (await accountsOf(host.id)).length === 1);
      // Nothing moves by itself: the account that was taken off belongs to nobody until someone proves it.
      const other = await hostPerson("o10");
      check("nothing moved to anyone else by itself", (await accountsOf(other.id)).length === 0 && (await db.select().from(schema.socialAccounts).where(and(eq(schema.socialAccounts.nameKey, insta.nameKey), eq(schema.socialAccounts.network, "instagram")))).length === 0);
    }

    // ----------------------------------------------------------------------
    console.log("\n11. The box before the identity check, and \"The ID check was done by someone else\"");
    {
      // A person who can log in: signed up through the website, then confirmed and welcomed straight in the database.
      const email = `standincheck-${RUN}-tom@example.test`;
      const password = randomBytes(12).toString("base64url");
      await send("/api/auth/sign-up/email", { body: { name: "Check tom", email, password, callbackURL: "/welcome" } });
      const [row] = await db.select().from(schema.user).where(eq(schema.user.email, email));
      if (!row) throw new Error(`Could not sign up ${email}.`);
      made.push(row.id);
      signedUp.push(row.id);
      await db.update(schema.user).set({ emailVerified: true, adultConfirmedAt: now, termsAcceptedAt: now, termsVersion: TERMS_VERSION, timeZone: "America/New_York" }).where(eq(schema.user.id, row.id));
      const tom: Person = { id: row.id, name: "Check tom", email };
      const tomJar = await login(email, password);
      const handle = `si${RUN}tom`;
      await db.insert(schema.hostProfiles).values({ userId: tom.id, handle, handleKey: handle, displayName: "Mia Cooks", pricePer15Cents: 2000, status: "pending", usConfirmedAt: now, sellerKind: "private" });
      await confirmedAccount(tom.id, "youtube", `si${RUN}mia`);

      // The box above the button (decision 23).
      const page = (await send("/identity", { jar: tomJar })).text;
      check("the identity page has the unticked box with its sentence, above the button", /<input type="checkbox"[^>]*name="own"/.test(page) && !/<input type="checkbox"[^>]*checked[^>]*name="own"/.test(page) && words(page).includes(IDENTITY_WORDS.own));
      check("and no longer says that Connect never sees the photos", !words(page).includes("We never see or keep the photos") && words(page).includes("our team may look at your ID picture at Stripe"));
      const unticked = await press("/identity", ['name="own"'], {}, tomJar);
      check("without the tick no check is started, and nothing is written down", noticeOf(unticked.to) === IDENTITY_WORDS.ownNeeded && (await checksOf(tom.id)).length === 0 && (await db.select().from(schema.agreementAcceptances).where(eq(schema.agreementAcceptances.userId, tom.id))).length === 0, noticeOf(unticked.to));
      const ticked = await press("/identity", ['name="own"'], { own: "on" }, tomJar);
      const [started] = await checksOf(tom.id);
      check("with it, the check starts at Stripe, and its own line holds the version of the notice that has the sentence", ticked.status === 303 && /^https:\/\/verify\.stripe\.com\//.test(ticked.to) && started?.status === "started" && started.noticeVersion === noticeNow, `${ticked.status} ${ticked.to.slice(0, 40)}`);

      // Tom's check passes (written into our own record, as the other checks do it), and staff approve the page.
      await db.update(schema.identityChecks).set({ status: "verified", adult: true, verifiedName: "Tom Manager", checkedAt: new Date() }).where(eq(schema.identityChecks.id, started.id));
      await P.decideProfile({ userId: tom.id, decision: "approved", by: admin.id, seen: { displayName: "Mia Cooks", about: "" } });
      check("with the check passed and an account confirmed, the page is up", (await I.identityState(tom.id)).passed && (await P.publicProfile(handle)) !== null);

      // Staff's card of a report "Someone else took my call" about this host: the three things to compare (decision 20).
      const lena = await person("lena");
      const [filed] = await db.insert(schema.reports).values({ reporterId: lena.id, reportedId: tom.id, context: "call", contextId: randomUUID(), reason: STAND_IN, text: "That was not Mia.", urgent: true, snapshot: "{}" }).returning();
      await db.insert(schema.reportPictures).values({ reportId: filed.id, uploadedBy: lena.id, bytes: Buffer.from([255, 216, 255]) });
      const cardOf = async () => {
        const list = (await send("/admin/reports", { jar: staffJar })).text;
        return list.slice(list.indexOf(`id="R-${filed.reference}"`)).split("</li>")[0];
      };
      const card = await cardOf();
      check("staff's card shows the reporter's picture and links to the host's confirmed accounts", card.includes(`src="/api/report/${filed.reference}/picture"`) && card.includes(`href="https://example.test/youtube/si${RUN}mia"`) && words(card).includes(`YouTube @si${RUN}mia`));
      check('it has "Open this host\'s ID check in Stripe", a plain link built from the check\'s Stripe number', card.includes(`href="${stripeIdentityUrl(started.stripeSessionId)}"`) && words(card).includes("Open this host's ID check in Stripe") && words(card).includes("The host has agreed to the Identity Check Notice that allows this look."));
      // A host who passed under the earlier notice has not agreed to this look yet: no link, until she ticks the box on her Hosting page (decision 19).
      await db.delete(schema.agreementAcceptances).where(and(eq(schema.agreementAcceptances.userId, tom.id), eq(schema.agreementAcceptances.document, "identity-check-notice")));
      const before = await cardOf();
      check("for a host who has not agreed to the new notice, the card says so and has no link to Stripe", !before.includes("dashboard.stripe.com") && words(before).includes("do not open the picture of the identity check at Stripe"));
      const hosting = (await send("/host", { jar: tomJar })).text;
      check("her Hosting page asks for the new notice in its box, with the one tick", hosting.includes("data-host-box") && hosting.includes(`data-agreement="identity-check-notice@${noticeNow}"`) && words(hosting).includes("our team may look at your ID picture at Stripe"));
      // The app pauses a host at the second such report. She must still be able to tick the box, or staff could never look.
      await db.update(schema.user).set({ pausedAt: new Date(), pausedReason: "a check" }).where(eq(schema.user.id, tom.id));
      const boxed = await press("/host", ["data-agreement=", 'name="sellerKind"'], { sellerKind: "private", hostAgreement: "on" }, tomJar);
      const stillPaused = (await userOf(tom.id)).pausedAt !== null;
      await db.update(schema.user).set({ pausedAt: null, pausedReason: null }).where(eq(schema.user.id, tom.id));
      check("a paused host can tick the box all the same, and stays paused", noticeOf(boxed.to) === "Thank you. That is saved." && stillPaused, noticeOf(boxed.to));
      check("once she has ticked it, the card has the link again", (await A.holdsIdentityNotice(tom.id, new Date())) && (await cardOf()).includes(`href="${stripeIdentityUrl(started.stripeSessionId)}"`));

      // "The ID check was done by someone else" (decision 22).
      const people = (await send("/admin/people", { jar: staffJar })).text;
      check('staff\'s page has "The ID check was done by someone else" for this host', people.includes(`name="userId" value="${tom.id}"`) && words(people).includes("The ID check was done by someone else"));
      const unsure = await press("/admin/people", [`name="userId" value="${tom.id}"`, "The ID check was done by someone else"], {}, staffJar);
      check("without the tick nothing is changed", noticeOf(unsure.to) === "Tick the box to set an identity check aside. Nothing was changed." && (await I.identityState(tom.id)).passed && (await profileOf(tom.id)).status === "approved");
      const pressed = await press("/admin/people", [`name="userId" value="${tom.id}"`, "The ID check was done by someone else"], { sure: "on" }, staffJar);
      const state = await I.identityState(tom.id);
      check("with it, the check is set aside and the page is suspended in the same press", noticeOf(pressed.to).startsWith("The identity check is set aside and the profile is suspended.") && (await checksOf(tom.id))[0].status === I.SET_ASIDE && (await profileOf(tom.id)).status === "suspended" && (await P.publicProfile(handle)) === null, noticeOf(pressed.to));
      check("it no longer counts as passed, nor as a used try", !state.passed && state.checkId === null && state.triesLeft === I.IDENTITY_TRIES && !(await I.verifiedAmong([tom.id])).has(tom.id));
      const told = await emailsTo(tom.email, "Your Connect host page has been suspended");
      check("the host is emailed why: the check was done by someone other than the person customers see", told.length === 1 && told[0].includes("The identity check for this page was done by someone other than the person customers see on its calls."));
      check("both steps are in the admins' record", (await actionsOn(tom.id, "identity check set aside")) === 1 && (await actionsOn(tom.id, "profile suspended")) === 1);
      // Stripe is asked how her checks stand: the check that was set aside is not read again.
      await I.refreshIdentity(tom.id);
      const late = await I.saveIdentityResult(db, started.id, { status: "verified", adult: true, verifiedName: "Tom Manager", checkedAt: new Date() });
      check("the old result does not come back: not when Stripe is asked again, and not from an answer that arrives late", !late && (await checksOf(tom.id))[0].status === I.SET_ASIDE && !(await I.identityState(tom.id)).passed);
      check("staff cannot approve the page while nobody has passed", /has not passed the identity check yet/.test((await refused(P.decideProfile({ userId: tom.id, decision: "approved", by: admin.id, seen: { displayName: "Mia Cooks", about: "" } }))) ?? "") && (await profileOf(tom.id)).status === "suspended");
      // The creator takes the check herself, on the same account.
      const again = await press("/identity", ['name="own"'], { own: "on" }, tomJar);
      const checks = await checksOf(tom.id);
      check("the check can be taken again", /^https:\/\/verify\.stripe\.com\//.test(again.to) && checks.length === 2 && checks[1].status === "started" && checks[0].status === I.SET_ASIDE);
      // A page of staff's that was opened before she passed shows no ID result beside "Approve".
      const approveRow = [`name="userId" value="${tom.id}"`, 'value="approved"'];
      const rowBefore = (await send("/admin/people", { jar: staffJar })).text;
      await db.update(schema.identityChecks).set({ status: "verified", adult: true, verifiedName: "Mia Creator", checkedAt: new Date() }).where(eq(schema.identityChecks.id, checks[1].id));
      const unseen = await press("/admin/people", approveRow, { decision: "approved", seenIdentity: "" }, staffJar);
      check("staff cannot approve on an ID result their page never showed", words(rowBefore).includes("Identity not confirmed: this profile cannot be approved until it is.") && /identity result changed while you were looking at it/.test(noticeOf(unseen.to)) && (await profileOf(tom.id)).status === "suspended", noticeOf(unseen.to));
      const silent = await press("/admin/people", approveRow, { decision: "approved", seenIdentity: null }, staffJar);
      check("nor from a form that does not say which result it showed", /identity result changed while you were looking at it/.test(noticeOf(silent.to)) && (await profileOf(tom.id)).status === "suspended", noticeOf(silent.to));
      const rowNow = (await send("/admin/people", { jar: staffJar })).text;
      const approved = await press("/admin/people", approveRow, { decision: "approved" }, staffJar);
      check('the page then shows whose ID passed, beside "Approve", and the approval goes through', words(rowNow).includes("Identity confirmed. Name on the ID: Mia Creator.") && noticeOf(approved.to) === "The profile is approved and public.", noticeOf(approved.to));
      check("once she has passed herself, staff approve the page by hand, and it is up again", (await I.identityState(tom.id)).verifiedName === "Mia Creator" && (await profileOf(tom.id)).status === "approved" && (await P.publicProfile(handle)) !== null);
      // A page left open from before: it still names the check that was set aside. It must not touch her own check or her page.
      const old = await press("/admin/people", [`name="userId" value="${tom.id}"`, "The ID check was done by someone else"], { sure: "on", seenIdentity: started.id }, staffJar);
      check("a page left open from before her own check changes nothing: her check stays passed and her page stays up", /changed while you were looking at it\. Nothing was changed/.test(noticeOf(old.to)) && (await I.identityState(tom.id)).verifiedName === "Mia Creator" && (await profileOf(tom.id)).status === "approved" && (await emailsTo(tom.email, "Your Connect host page has been suspended")).length === 1, noticeOf(old.to));
      // Someone who started a second check while the first was still being looked at can have passed twice.
      const twice = await hostPerson("t11");
      await db.insert(schema.identityChecks).values([
        { userId: twice.id, stripeSessionId: `vs_standincheck_${RUN}_a`, status: "verified", adult: true, verifiedName: "Tom First", checkedAt: new Date(), createdAt: new Date(Date.now() - DAY) },
        { userId: twice.id, stripeSessionId: `vs_standincheck_${RUN}_b`, status: "verified", adult: true, verifiedName: "Tom Second", checkedAt: new Date() },
      ]);
      const asideForm = [`name="userId" value="${twice.id}"`, "The ID check was done by someone else"];
      const one = await press("/admin/people", asideForm, { sure: "on" }, staffJar);
      const left = await I.identityState(twice.id);
      check("with two passed checks, staff are told that another one remains, and not that the check can be taken again", noticeOf(one.to).includes("The host was emailed the reason.") && noticeOf(one.to).includes("This person has another passed check") && !noticeOf(one.to).includes("The check can be taken again") && left.passed && left.verifiedName === "Tom First" && (await profileOf(twice.id)).status === "suspended", noticeOf(one.to).slice(0, 200));
      const two = await press("/admin/people", asideForm, { sure: "on" }, staffJar);
      check("the second press finds the page suspended already: staff are told that no second email went out", noticeOf(two.to).includes("The page was suspended already, so the host was not emailed again") && !noticeOf(two.to).includes("The host was emailed the reason.") && (await emailsTo(twice.email, "Your Connect host page has been suspended")).length === 1, noticeOf(two.to).slice(0, 200));
      check("the same button, pressed again from the page as it is now, sets that one aside too", noticeOf(two.to).includes("The check can be taken again") && !(await I.identityState(twice.id)).passed && (await actionsOn(twice.id, "identity check set aside")) === 2, noticeOf(two.to).slice(0, 120));
      const none = await hostPerson("n11");
      check("for a host with no passed check, nothing is set aside", (await I.setIdentityAside({ userId: none.id, adminId: admin.id, checkId: randomUUID() })) === 0 && (await I.setIdentityAside({ userId: none.id, adminId: admin.id, checkId: checks[1].id })) === 0 && (await actionsOn(none.id, "identity check set aside")) === 0);
    }

    // ======================================================================
    // Part 3 of the plan: staff's card shows the record, and no person approves a host page
    // ======================================================================
    // ----------------------------------------------------------------------
    console.log("\n12. Staff's card: who paid the host, the customer's earlier reports, and only paid calls together");
    {
      const mia = await hostPerson("h12");
      const otherHost = await hostPerson("o12");
      const [lena, ben, cat, late, unpaid, longAgo] = [await person("a12"), await person("b12"), await person("c12"), await person("d12"), await person("e12"), await person("f12")];
      /** A call the two were in. `charged`: written down as really paid for in our own record; otherwise its money is only on hold. */
      const callWith = async (host: Person, cust: Person, charged: boolean) => {
        const call = await pastCall(host, cust);
        await pretendHeld(call);
        if (charged) {
          await db.update(schema.payments).set({ status: "charged", chargedCents: 4000, chargedAt: new Date(), chargeReason: "attendance", originalHostShareCents: 3800 }).where(eq(schema.payments.id, (await pay(call.id)).id));
          fakeCharged.push((await pay(call.id)).id);
        }
        await bothThere(call);
        return call;
      };
      // Mia was really paid by three people: Lena (twice), Ben and Cat.
      await callWith(mia, lena, true);
      await callWith(mia, lena, true);
      const benPaid = await callWith(mia, ben, true);
      await callWith(mia, cat, true);
      // What does not count: a call cancelled late that was charged all the same (twice: by a fourth person, and by Lena),
      // a call nobody paid for, and a paid call from more than 90 days ago.
      for (const cust of [late, lena]) {
        const cancelled = await callWith(mia, cust, true);
        await db.update(schema.calls).set({ cancelledAt: new Date(cancelled.startsAt.getTime() - 5 * MIN), cancelledBy: "customer", cancelledLate: true }).where(eq(schema.calls.id, cancelled.id));
      }
      await pastCall(mia, unpaid);
      await moveTo(await callWith(mia, longAgo, true), new Date(Date.now() - 100 * DAY));
      // The calls the reports are made from: their money is only on hold, as a reported call's mostly is.
      const lenaWithMia = await callWith(mia, lena, false);
      const lenaWithOther = await callWith(otherHost, lena, false);
      const catWithMia = await callWith(mia, cat, false);

      const first = await report(lena, lenaWithMia.id);
      const second = await report(lena, lenaWithOther.id);
      const plain = await report(ben, benPaid.id, "other");
      const recordOf = async (reference: number) => S.standInRecord(await reportOf(reference), new Date());
      const one = await recordOf(first.reference);
      const two = await recordOf(second.reference);
      check("Mia was paid by three different people in the last 90 days: not by the one who cancelled late and was charged, not by the one who never paid, not by one from 100 days ago", one.paidBy === 3, String(one.paidBy));
      check("Lena's first report of this kind has none before it; her second, about another host, has one before it, about one host", one.earlierReports === 0 && one.earlierHosts === 0 && two.earlierReports === 1 && two.earlierHosts === 1 && two.paidBy === 0, JSON.stringify([one, two]));

      const reportsPage = (await send("/admin/reports", { jar: staffJar })).text;
      const cardOf = (reference: number) => reportsPage.slice(reportsPage.indexOf(`id="R-${reference}"`)).split("</li>")[0];
      const firstCard = words(cardOf(first.reference));
      const secondCard = words(cardOf(second.reference));
      check('staff\'s card of her report about Mia says "paid by 3 different people" and that she made no earlier report of this kind', firstCard.includes("Check h12 was paid by 3 different people in the last 90 days. This customer has made no earlier report of this kind."), firstCard.slice(0, 400));
      check('the card of her second report, about another host, says "1 earlier report of this kind, about 1 host"', secondCard.includes("Check o12 was paid by 0 different people in the last 90 days. This customer has made 1 earlier report of this kind, about 1 host."), secondCard.slice(0, 400));
      check("\"calls together\" counts only the paid ones: two for Lena and Mia (not the reported call, whose money waits, and not the one cancelled late), none for Lena and the other host", firstCard.includes("They have had 2 paid calls together.") && secondCard.includes("They have had 0 paid calls together."));
      // The count beside it is of every other report about the host, whenever it was made: Ben's came after Lena's, so it is not called "earlier".
      check('the card counts Ben\'s later report about Mia as "1 other report about this person", not as an earlier one', firstCard.includes("1 other report about this person.") && !/earlier reports? about this person/.test(words(reportsPage)));
      const plainCard = cardOf(plain.reference);
      check("a report with another reason shows neither sentence, and counts its paid calls together the same way", !plainCard.includes("data-stand-in-record") && !words(plainCard).includes("different people in the last 90 days") && !words(plainCard).includes("of this kind") && words(plainCard).includes("They have had 1 paid call together."), words(plainCard).slice(0, 300));
      check("nothing on the card is decided, sorted or coloured by the numbers: it still has its two buttons, and Mia is not paused by one customer", firstCard.includes(STAND_IN_WORDS.buttonConfirmed) && firstCard.includes(STAND_IN_WORDS.buttonNotConfirmed) && (await userOf(mia.id)).pausedAt === null);
      // The founder's rule stays as it is: two different customers pause the host at once, whatever the numbers are.
      await report(cat, catWithMia.id);
      check("the second customer still pauses Mia at once, although three people paid her", (await S.standInReporters(mia.id)) === 2 && (await userOf(mia.id)).pausedAt !== null && (await recordOf(first.reference)).paidBy === 3);
      await closePretend();
    }

    // ----------------------------------------------------------------------
    console.log("\n13. Staff's hosts page: no waiting list, what is missing, and \"Suspend\" for a page that is not live");
    {
      const host = await hostPerson("h13");
      const handle = `si${RUN}h13`;
      await db.insert(schema.identityChecks).values({ userId: host.id, stripeSessionId: `vs_standincheck_${RUN}_13`, status: "verified", adult: true, verifiedName: "Host Thirteen", checkedAt: new Date() });
      const tube = await confirmedAccount(host.id, "youtube", `si${RUN}t13`);
      const rowOf = async () => {
        const html = (await send("/admin/people", { jar: staffJar })).text;
        return { html, row: html.slice(html.indexOf(`data-host-row="${handle}"`)).split("</tr>")[0] };
      };
      const before13 = await rowOf();
      check("the list of profiles waiting for approval is gone, with its sentence about checking the name and its \"Decline\" button", !/waiting for approval/i.test(words(before13.html)) && !words(before13.html).includes("do the name and the handle fit") && !before13.html.includes('value="declined"') && words(before13.html).includes("Nobody approves a host page."));
      check("a live page is listed with \"Suspend\", and without \"Approve\"", words(before13.row).includes("Approved") && before13.row.includes('value="suspended"') && !before13.row.includes('value="approved"'));

      // Staff take her last confirmed account off, through the page's own form.
      const off = await press("/admin/people", [`name="id" value="${tube.id}"`], { sure: "on" }, staffJar);
      check("staff are told that the page comes back by itself when such an account is confirmed, and to suspend it if it must stay down", noticeOf(off.to).includes("The page has no automatically confirmed account left, so it is hidden. It goes live again by itself as soon as an Instagram, YouTube or TikTok account is confirmed automatically: if it must stay down, suspend the page now.") && !/approval/.test(noticeOf(off.to)) && (await profileOf(host.id)).status === "pending", noticeOf(off.to));
      const waiting = await rowOf();
      check("the page that is not live says what is missing, and can be suspended", words(waiting.row).includes("Not live yet") && words(waiting.row).includes("Missing: no Instagram, YouTube or TikTok account is confirmed automatically. It goes live by itself when nothing is missing.") && waiting.row.includes('value="suspended"') && !waiting.row.includes('value="approved"'), words(waiting.row).slice(0, 300));

      // An account a person on staff confirms by reading its bio (X always) is an extra: it is shown, and never makes a page
      // go live (the founder, 30 November 2026). Pressed through staff's own form.
      await P.addSocialName(host.id, "x", `s13${RUN}`);
      const extra = (await accountsOf(host.id)).find((account) => account.network === "x")!;
      await P.markSocialNameReady(host.id, extra.id);
      const byHand = await press("/admin/people", [`name="id" value="${extra.id}"`, "The code is there: confirm"], { found: "yes" }, staffJar);
      const withExtra = await rowOf();
      check("an X account that staff confirm is confirmed and changes nothing else: the page stays hidden, and still says that an automatically confirmed account is missing", noticeOf(byHand.to) === "The account is confirmed. It is shown on the host's page whenever that page is public." && (await accountsOf(host.id)).some((account) => account.id === extra.id && account.confirmedAt !== null) && (await profileOf(host.id)).status === "pending" && words(withExtra.row).includes("Missing: no Instagram, YouTube or TikTok account is confirmed automatically."), noticeOf(byHand.to));
      check("staff's page says so above the accounts to check", words(withExtra.html).includes("It never makes a page go live: for that the host needs an Instagram, YouTube or TikTok account that Connect confirmed by itself."));

      // Whoever holds an account proves it again automatically (here: she signs in at TikTok), and the page is back with nobody approving it.
      const proveAgain = async (name: string) => {
        await P.confirmSocialByLogin({ userId: host.id, network: "tiktok", accountId: `open-${name}`, username: name });
        return (await accountsOf(host.id)).find((account) => account.network === "tiktok")!;
      };
      const back = await proveAgain(`s13.${RUN}`);
      check("a newly, automatically confirmed account brings the page back by itself", back.confirmedBy === null && (await profileOf(host.id)).status === "approved" && (await profileOf(host.id)).decidedBy === null && (await P.publicProfile(handle)) !== null, (await profileOf(host.id)).status);

      // The same again, but this time staff suspend the page while it is not live: it stays down.
      await press("/admin/people", [`name="id" value="${back.id}"`], { sure: "on" }, staffJar);
      const suspended = await press("/admin/people", [`name="userId" value="${host.id}"`, 'value="suspended"'], { decision: "suspended", ruleKey: "impersonation", reasonNote: "Made up for this check." }, staffJar);
      check("staff can suspend a page that is not live", noticeOf(suspended.to).startsWith("The profile is suspended and no longer public.") && (await profileOf(host.id)).status === "suspended", noticeOf(suspended.to));
      const kept = await proveAgain(`s13b.${RUN}`);
      const after13 = await rowOf();
      check("then a newly confirmed account changes nothing: the page stays suspended, and only staff's \"Approve\" brings it back", kept.confirmedAt !== null && (await profileOf(host.id)).status === "suspended" && (await P.publicProfile(handle)) === null && after13.row.includes('value="approved"') && words(after13.row).includes("Identity confirmed. Name on the ID: Host Thirteen."), (await profileOf(host.id)).status);

      // A page whose two steps are done on a paused account: the list says that the pause is what it waits for.
      const pausedHost = await hostPerson("p13");
      await db.insert(schema.identityChecks).values({ userId: pausedHost.id, stripeSessionId: `vs_standincheck_${RUN}_13p`, status: "verified", adult: true, verifiedName: "Host Paused", checkedAt: new Date() });
      await confirmedAccount(pausedHost.id, "youtube", `si${RUN}p13`);
      await db.update(schema.hostProfiles).set({ status: "pending" }).where(eq(schema.hostProfiles.userId, pausedHost.id));
      await db.update(schema.user).set({ pausedAt: new Date(), pausedReason: "Made up for this check." }).where(eq(schema.user.id, pausedHost.id));
      // A page with nothing missing that is still not live cannot come about through the app; staged here, to show that it would not be stuck.
      const stuckHost = await hostPerson("s13");
      await db.insert(schema.identityChecks).values({ userId: stuckHost.id, stripeSessionId: `vs_standincheck_${RUN}_13s`, status: "verified", adult: true, verifiedName: "Host Stuck", checkedAt: new Date() });
      await confirmedAccount(stuckHost.id, "youtube", `si${RUN}s13`);
      await db.update(schema.hostProfiles).set({ status: "pending" }).where(eq(schema.hostProfiles.userId, stuckHost.id));
      const stuckPage = (await send("/admin/people", { jar: staffJar })).text;
      const stuckRow = stuckPage.slice(stuckPage.indexOf(`data-host-row="si${RUN}s13"`)).split("</tr>")[0];
      const unstuck = await press("/admin/people", [`name="userId" value="${stuckHost.id}"`, 'value="approved"'], { decision: "approved" }, staffJar);
      check("a page with nothing missing that is still not live would not be stuck: staff are told, and \"Approve\" makes it live", words(stuckRow).includes('Nothing is missing, and it is still not live. Press "Approve" to make it live.') && words(stuckRow).includes("Identity confirmed. Name on the ID: Host Stuck.") && noticeOf(unstuck.to) === "The profile is approved and public." && (await profileOf(stuckHost.id)).status === "approved", noticeOf(unstuck.to));
      const pausedPage = (await send("/admin/people", { jar: staffJar })).text;
      const pausedRow = words(pausedPage.slice(pausedPage.indexOf(`data-host-row="si${RUN}p13"`)).split("</tr>")[0]);
      const lifted = await R.liftPause({ adminId: admin.id, userId: pausedHost.id });
      check("for a paused account with both steps done, the page says that the pause is what is missing, and lifting it makes the page live", pausedRow.includes("Missing: the account is paused. It goes live by itself when nothing is missing.") && lifted && (await profileOf(pausedHost.id)).status === "approved", pausedRow.slice(0, 300));
    }
  } catch (error) {
    // Said here, before the clean-up: an error of the clean-up must not hide what went wrong.
    console.error(error);
    failures++;
  } finally {
    await closePretend();
    await setSwitches({ memberships: before.memberships, membershipsHosts: before.membershipsHosts });
    const ids = made.length ? made : ["-"];
    // A real hold that a failed check left behind is let go at Stripe.
    const left = await db.select({ id: schema.payments.id }).from(schema.payments).innerJoin(schema.calls, eq(schema.calls.id, schema.payments.callId)).where(and(inArray(schema.calls.customerId, ids), eq(schema.payments.status, "held"), eq(schema.payments.kind, "card")));
    for (const { id } of left) await releasePayment({ paymentId: id, note: "Released by the stand-in check." }).catch(() => null);
    await db.delete(schema.messages).where(inArray(schema.messages.userId, ids));
    await db.delete(schema.emailOutbox).where(like(schema.emailOutbox.to, `standincheck-${RUN}-%`));
    // Part 2: the checks begun at Stripe are cancelled there; the accounts, photos, checks and agreement lines of this run go.
    for (const one of await db.select({ stripeSessionId: schema.identityChecks.stripeSessionId }).from(schema.identityChecks).where(inArray(schema.identityChecks.userId, ids))) {
      if (one.stripeSessionId.startsWith("vs_1")) await stripe().identity.verificationSessions.cancel(one.stripeSessionId).catch(() => null);
    }
    await db.delete(schema.identityChecks).where(inArray(schema.identityChecks.userId, ids));
    await db.delete(schema.agreementAcceptances).where(inArray(schema.agreementAcceptances.userId, ids));
    await db.delete(schema.socialAccounts).where(inArray(schema.socialAccounts.userId, ids));
    await db.delete(schema.hostPhotos).where(inArray(schema.hostPhotos.userId, ids));
    if (signedUp.length > 0) {
      await db.delete(schema.session).where(inArray(schema.session.userId, signedUp));
      await db.delete(schema.verification).where(like(schema.verification.identifier, `%standincheck-${RUN}-%`));
    }
    // The emails to the test admin about this run's reports and pauses.
    const mine = await db.select({ id: schema.reports.id, reference: schema.reports.reference }).from(schema.reports).where(or(inArray(schema.reports.reporterId, ids), inArray(schema.reports.reportedId, ids)));
    for (const one of mine) await db.delete(schema.emailOutbox).where(like(schema.emailOutbox.dedupeKey, `report:${one.id}:%`));
    for (const id of made) await db.delete(schema.emailOutbox).where(like(schema.emailOutbox.dedupeKey, `paused:${id}:%`));
    if (mine.length > 0) await db.delete(schema.adminActions).where(inArray(schema.adminActions.targetId, mine.map((one) => one.id)));
    await db.delete(schema.adminActions).where(inArray(schema.adminActions.targetUserId, ids));
    await db.delete(schema.reports).where(or(inArray(schema.reports.reporterId, ids), inArray(schema.reports.reportedId, ids)));
    await db.delete(schema.blocks).where(or(inArray(schema.blocks.blockerId, ids), inArray(schema.blocks.blockedId, ids)));
    // The call between the two test accounts, with all that hangs on it.
    if (direct.length > 0) {
      await db.delete(schema.emailOutbox).where(or(...direct.map((id) => like(schema.emailOutbox.dedupeKey, `%${id}%`))));
      await db.delete(schema.messages).where(or(...direct.map((id) => like(schema.messages.key, `%${id}%`))));
      const payments = await db.select({ id: schema.payments.id }).from(schema.payments).where(inArray(schema.payments.callId, direct));
      if (payments.length > 0) {
        await db.delete(schema.ledgerEntries).where(inArray(schema.ledgerEntries.paymentId, payments.map((p) => p.id)));
        await db.delete(schema.payments).where(inArray(schema.payments.id, payments.map((p) => p.id)));
      }
      await db.delete(schema.attendanceEvents).where(inArray(schema.attendanceEvents.callId, direct));
      await db.delete(schema.bookings).where(inArray(schema.bookings.callId, direct));
      await db.delete(schema.calls).where(inArray(schema.calls.id, direct));
    }
    const bookings = await db.select({ id: schema.bookings.id }).from(schema.bookings).where(or(inArray(schema.bookings.customerId, ids), inArray(schema.bookings.hostId, ids)));
    if (bookings.length > 0) {
      await db.delete(schema.busyEntries).where(inArray(schema.busyEntries.bookingId, bookings.map((b) => b.id)));
      await db.delete(schema.bookings).where(inArray(schema.bookings.id, bookings.map((b) => b.id)));
    }
    // Calls with no payment go; paid test calls stay as test data, like the payments check leaves them: each is over, with its payment settled or closed.
    const calls = await db.select({ id: schema.calls.id }).from(schema.calls).where(or(inArray(schema.calls.hostId, ids), inArray(schema.calls.customerId, ids)));
    for (const call of calls) {
      const [payment] = await db.select({ id: schema.payments.id }).from(schema.payments).where(eq(schema.payments.callId, call.id)).limit(1);
      if (payment) continue;
      await db.delete(schema.attendanceEvents).where(eq(schema.attendanceEvents.callId, call.id));
      await db.delete(schema.calls).where(eq(schema.calls.id, call.id));
    }
    for (const id of made) await db.update(schema.hostProfiles).set({ status: "suspended", hidden: true }).where(eq(schema.hostProfiles.userId, id));
  }

  console.log(failures === 0 ? "\nAll checks passed." : `\n${failures} check(s) FAILED.`);
  process.exit(failures === 0 ? 0 : 1);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
