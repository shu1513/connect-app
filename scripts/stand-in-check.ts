/**
 * Testing tool: the report "Someone else took my call" (plans/62-stand-in-hosts.md, part 1, and
 * plans/179-someone-else-took-my-call-without-staff.md, part 1), against the local database, the
 * running app and Stripe's test area. It makes its own people, and tidies up after itself. (Paid
 * test calls stay as test data, as the payments check leaves them, and so does the test
 * membership of part 7, which the customer's report ended.)
 *
 * What it proves: who may choose the reason (only the call's customer, once, who was in the room
 * with the host, for 24 hours after the call); that the app decides the call's money by itself,
 * by the call's finished record: together for 3 minutes or less lets a real hold go, longer takes
 * it as usual, a record that never adds up lets it go at the cut-off, and a report after the
 * charge gives the money back in full for a short call; that a report let in on a guess closes by
 * itself once the record shows the two never met; that a second customer pauses the host, one
 * customer twice does not, and the host's own report changes nothing; a member's call three ways;
 * that any other reason still costs exactly what it did; and what the form, the call's page and
 * staff's pages say, with staff's one button "I compared: it is her".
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
import { APP_NAME } from "../src/lib/home/app-name";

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
  const SM = await import("../src/lib/safety/stand-in-money");
  const { STAND_IN, STAND_IN_BY_EYE, STAND_IN_CONFIRMED, STAND_IN_NEVER_TOGETHER, STAND_IN_WORDS, standInReferenceOf, standInReviewReason } = await import("../src/lib/safety/stand-in-words");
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
  const { ID_CHECK_TERMS } = await import("../src/lib/safety/identity-words");
  const { textOf } = await import("../src/legal/registry");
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
  // No hold is placed while staff have the face check switched off: on for this run, put back at the end.
  await setSwitches({ faceCheckOff: false });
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
  /**
   * The start of the next call in the past, in minutes from now: each 40 minutes before the one before it, and back
   * to the first once 20 hours are reached (a report is taken for 24 hours after a call; no two people here have that
   * many calls together).
   */
  const earlier = () => {
    nextStart = nextStart - 40 < -20 * 60 ? -240 : nextStart - 40;
    return nextStart;
  };
  const callOf = async (id: string): Promise<CallRow> => (await db.select().from(schema.calls).where(eq(schema.calls.id, id)))[0];
  const pay = async (callId: string) => (await ownPaymentOf(callId))!;
  const reportOf = async (reference: number) => (await db.select().from(schema.reports).where(eq(schema.reports.reference, reference)))[0];
  const userOf = async (id: string) => (await db.select().from(schema.user).where(eq(schema.user.id, id)))[0];
  const emailsTo = async (to: string, subject: string) => (await db.select().from(schema.emailOutbox).where(and(eq(schema.emailOutbox.to, to), like(schema.emailOutbox.subject, `%${subject}%`)))).map((row) => row.body);
  /** A booked call of 30 minutes that is over (each a little apart from the last, all some hours ago). */
  async function pastCall(host: Person, cust: Person, price = PRICE): Promise<CallRow> {
    const startsAt = new Date(Math.ceil((Date.now() + earlier() * MIN) / 1000) * 1000);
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
    const startsAt = new Date(Math.ceil((Date.now() + earlier() * MIN) / 1000) * 1000);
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
  /** The room is not written down as closed yet: the call's record is not final (its last messages may still come in). */
  const notClosedYet = (call: CallRow) => db.update(schema.calls).set({ closedAt: null }).where(eq(schema.calls.id, call.id));
  /** The room is written down as closed: from here the record is final (the call is hours old). */
  const closedNow = async (call: CallRow) => db.update(schema.calls).set({ closedAt: new Date((await callOf(call.id)).endsAt.getTime() + 5_000) }).where(eq(schema.calls.id, call.id));
  /** The helper's round that decides the money of reported calls, for one report of this run. */
  const decide = async (reference: number) => SM.settleStandInMoney((await reportOf(reference)).id, new Date());
  const moneyMail = (to: Person, reference: number) => emailsTo(to.email, `Your report R-${reference}: the charge for the call`);
  const thanksPerson = (reference: number) => `Thank you. Your report is R-${reference}. We will look at it, and you will not hear from this person through ${APP_NAME} again.`;

  try {
    // ----------------------------------------------------------------------
    console.log("\n1. Who may choose the reason, and for how long");
    {
      const host = await hostPerson("h1");
      const fan = await person("f1");
      const nosy = await person("n1");
      // (Every call of this part is made before the first report: a report blocks the two.)
      const met = await pastCall(host, fan, 0);
      const apart = await pastCall(host, fan, 0);
      const alone = await pastCall(host, fan, 0);
      const justNow = await pastCall(host, fan, 0);
      const stale = await pastCall(host, fan, 0);
      const late = await pastCall(host, fan);
      const freeLate = await pastCall(host, fan, 0);
      await pretendHeld(late);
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

      // (plans/179, decision 3.) For 24 hours after the call's booked end, and no longer.
      await bothThere(stale);
      await moveTo(stale, new Date(Date.now() - DAY - 29 * MIN));
      check("23 hours and 59 minutes after the call's end the reason is still offered", await S.mayReportStandIn(fan.id, stale.id, new Date()));
      await moveTo(stale, new Date(Date.now() - DAY - 31 * MIN));
      check("a minute past 24 hours it is not, and the server refuses it with its own sentence", !(await S.mayReportStandIn(fan.id, stale.id, new Date())) && (await refusal(report(fan, stale.id))) === "This can be reported for 24 hours after the call." && STAND_IN_WORDS.tooLate === "This can be reported for 24 hours after the call.");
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
      check("a call with no price has no money to decide: the thank-you says at once that nothing is charged, and no email follows", early.standIn === "nothing_left" && STAND_IN_WORDS.thanks(early.standIn) === "Nothing is charged for this call." && (await moneyMail(fan, early.reference)).length === 0);

      // The report that is let in on a guess: the host's "disconnected" arrives late. She had left before he came.
      // Staff used to catch it. Now the finished record does (plans/179, Astra's reading, point 1).
      const [hostSession] = await attend(late, [["host", 0, null], ["customer", 200, 600]]);
      const through = await report(fan, late.id);
      // (As if Stripe had no picture of her face any more: a new ID check is asked of her while this report is open. plans/179, part 2.)
      await db.update(schema.hostProfiles).set({ newIdAskedAt: new Date() }).where(eq(schema.hostProfiles.userId, host.id));
      check("the host's \"disconnected\" is late: a customer who never met her is let through meanwhile, and the money waits", through.standIn === "later" && (await pay(late.id)).needsReview && (await pay(late.id)).reviewReason === standInReviewReason(through.reference), `${through.standIn}`);
      // And as if the host's own passed face check had closed this report meanwhile (plans/179, part 2): the finished
      // record still has the last word, and a report it disproves does not count.
      await db.update(schema.reports).set({ status: "closed", passedCheck: "face", adminNote: "passed a face check", closedAt: new Date() }).where(eq(schema.reports.reference, through.reference));
      await db.insert(schema.attendanceEvents).values({ provider: "livekit", providerEventId: `EV_${randomUUID()}`, callId: late.id, type: "participant_left", roomSessionId: "RM_standin", participantIdentity: host.id, participantSessionId: hostSession, providerTime: new Date(late.startsAt.getTime() + 100_000), payload: "{}" });
      const card = await S.standInCard(late.id, new Date());
      check("once it is in, the record is final and shows no time together", card?.togetherSeconds === 0 && card.final && card.addsUp, JSON.stringify(card));
      const found = await decide(through.reference);
      const closed = await reportOf(through.reference);
      const unmarked = await pay(late.id);
      check("another such report about her is still open, so the new ID check stays asked", (await db.select().from(schema.hostProfiles).where(eq(schema.hostProfiles.userId, host.id)))[0].newIdAskedAt !== null);
      await db.update(schema.hostProfiles).set({ newIdAskedAt: null }).where(eq(schema.hostProfiles.userId, host.id));
      check("the app then closes the report by itself, with its reason, and nobody is named as the one who closed it", closed.status === "closed" && closed.adminNote === STAND_IN_NEVER_TOGETHER && closed.adminNote === "The call's record shows that the two were never in the call together." && closed.passedCheck === null && closed.closedBy === null && closed.closedAt !== null, `${closed.status} ${closed.adminNote}`);
      check("the call is charged as usual: the report's mark comes off the money", found === "charged" && closed.moneyOutcome === "charged" && unmarked.status === "held" && !unmarked.needsReview && unmarked.reviewReason === null, `${found} ${unmarked.needsReview}`);
      check('the customer is emailed "This call is charged as usual."', (await moneyMail(fan, through.reference)).some((body) => body.includes(`Thank you for your report R-${through.reference}. This call is charged as usual.`)));
      check("and it does not count toward the pause", (await S.standInReporters(host.id)) === 0);
      check("a closed report cannot be closed a second time", (await refusal(R.comparedByEye({ reportId: closed.id, adminId: admin.id }))) === "That report is already closed.");
      // The same for a call with no price: its record is still waited for, so a report let in on a guess closes by itself.
      const [freeHost] = await attend(freeLate, [["host", 0, null], ["customer", 200, 600]]);
      const freeThrough = await report(fan, freeLate.id);
      check("a call with no price, let in on a guess: nothing is written while its record is not final", freeThrough.standIn === "nothing_left" && (await reportOf(freeThrough.reference)).moneyOutcome === null && (await reportOf(freeThrough.reference)).status === "open");
      await db.insert(schema.attendanceEvents).values({ provider: "livekit", providerEventId: `EV_${randomUUID()}`, callId: freeLate.id, type: "participant_left", roomSessionId: "RM_standin", participantIdentity: host.id, participantSessionId: freeHost, providerTime: new Date(freeLate.startsAt.getTime() + 100_000), payload: "{}" });
      await decide(freeThrough.reference);
      const freeClosed = await reportOf(freeThrough.reference);
      check("once the record shows the two never met, that report closes by itself too, with nothing to charge and no email", freeClosed.status === "closed" && freeClosed.adminNote === STAND_IN_NEVER_TOGETHER && freeClosed.moneyOutcome === "nothing_left" && (await moneyMail(fan, freeThrough.reference)).length === 0, `${freeClosed.status} ${freeClosed.moneyOutcome}`);
      check("staff's one button is only for this reason", (await refusal(R.comparedByEye({ reportId: randomUUID(), adminId: admin.id }))) === "Report not found.");
      await closePretend();
    }

    // ----------------------------------------------------------------------
    console.log("\n2. Together for 3 minutes or less: not charged. A real hold waits until the call's record is final, and is then let go");
    {
      const host = await hostPerson("h2");
      const fan = await person("f2");
      const call = await heldCall(host, fan);
      // She was there for the first 150 seconds, he from second 20 to second 170: 130 seconds together.
      await attend(call, [["host", 0, 150], ["customer", 20, 170]]);
      await notClosedYet(call);
      check("the call has $40.00 held on the card", (await intentOf(call.id)).amount_capturable === 4000);
      const made2 = await report(fan, call.id);
      const waiting = await pay(call.id);
      check("after the report the hold waits, with a sentence that names the report", waiting.status === "held" && waiting.needsReview && waiting.reviewReason === standInReviewReason(made2.reference) && waiting.reviewReason === `A customer reported that someone else took this call (R-${made2.reference}).`, `${waiting.status} ${waiting.reviewReason}`);
      const thanks = reportNotice(made2, STAND_IN_WORDS.thanks(made2.standIn!)).notice;
      check("the record is not final yet: the thank-you promises the email, and nothing about the charge", made2.standIn === "later" && thanks === `${thanksPerson(made2.reference)} We will email you whether this call is charged.` && (await reportOf(made2.reference)).moneyDecidedAt === null, thanks);
      await dayOld(call);
      await helper();
      check("the helper does not take it at the usual moment: still on hold, at Stripe too", (await pay(call.id)).status === "held" && (await intentOf(call.id)).status === "requires_capture");
      await SM.runStandInMoney(new Date(), [(await reportOf(made2.reference)).id]);
      check("and the money round decides nothing while the room is not written down as closed", (await reportOf(made2.reference)).moneyOutcome === null && (await pay(call.id)).status === "held" && (await moneyMail(fan, made2.reference)).length === 0);
      const cardBefore = await S.standInCard(call.id, new Date());
      check("staff's card: 2 minutes 10 seconds together so far, the record not final", cardBefore?.togetherSeconds === 130 && cardBefore.final === false, JSON.stringify(cardBefore));
      // (Part 4 of plan 62: while the face check is switched on she gets its one email, which names neither the customer nor the call.)
      const toHost = await db.select().from(schema.emailOutbox).where(eq(schema.emailOutbox.to, host.email));
      check("the host is told nothing about the report itself: at most the one email that a face check is asked before her next call", toHost.every((mail) => mail.subject === "A face check before your next call" && !mail.body.includes(`R-${made2.reference}`) && !mail.body.includes(fan.name)) && toHost.length <= 1, String(toHost.length));
      check('a plain "Close" is refused for this reason, also when the server is asked directly: the report stays open', (await refusal(R.closeReport({ reportId: (await reportOf(made2.reference)).id, adminId: admin.id, note: "Looked at." }))) === 'This report is closed with "I compared: it is her", not with a note.' && (await reportOf(made2.reference)).status === "open");

      await closedNow(call);
      await SM.runStandInMoney(new Date(), [(await reportOf(made2.reference)).id]);
      const after = await pay(call.id);
      check("the record is final: 130 seconds together, so the hold is let go and nothing is charged", after.status === "closed_uncharged" && !after.needsReview && (after.chargedCents ?? 0) === 0 && after.reviewReason === STAND_IN_WORDS.letGo && after.reviewReason === "The customer reported that someone else took this call, and the two were in it together for 3 minutes or less. Nothing is charged.", `${after.status} ${after.reviewReason}`);
      check("at Stripe too: the hold is cancelled and nothing was received", (await intentOf(call.id)).status === "canceled" && (await intentOf(call.id)).amount_received === 0);
      const decided = await reportOf(made2.reference);
      check("the report says how its money was decided, by nobody, and stays open: the money is not what closes it", decided.moneyOutcome === "not_charged" && decided.moneyDecidedAt !== null && decided.status === "open" && decided.closedBy === null);
      const mail = await moneyMail(fan, made2.reference);
      check('the customer is emailed, once: "You are not charged for this call.", and nothing says that anybody looked into it', mail.length === 1 && mail[0].includes(`Thank you for your report R-${made2.reference}. You are not charged for this call.`) && !/looked/i.test(mail[0]), mail[0]);
      await SM.runStandInMoney(new Date(), [decided.id]);
      check("the same round again changes nothing and emails nothing", (await moneyMail(fan, made2.reference)).length === 1 && (await reportOf(made2.reference)).moneyDecidedAt?.getTime() === decided.moneyDecidedAt?.getTime());
      check("nothing else follows by itself: the host is not paused", (await userOf(host.id)).pausedAt === null);

      // The founder's number to the second, with holds in our own record only, and a record that is final already.
      const hostB = await hostPerson("h2b");
      const fanB = await person("f2b");
      const exact = await pastCall(hostB, fanB);
      const over = await pastCall(hostB, fanB);
      await pretendHeld(exact);
      await pretendHeld(over);
      await attend(exact, [["host", 0, 180], ["customer", 0, 180]]);
      await attend(over, [["host", 0, 181], ["customer", 0, 181]]);
      const madeExact = await report(fanB, exact.id);
      const madeOver = await report(fanB, over.id);
      check("exactly 3 minutes together, the record final: decided at once, and the thank-you says he is not charged", madeExact.standIn === "not_charged" && reportNotice(madeExact, STAND_IN_WORDS.thanks(madeExact.standIn)).notice === `${thanksPerson(madeExact.reference)} You are not charged for this call.` && (await pay(exact.id)).status === "closed_uncharged" && (await pay(exact.id)).reviewReason === STAND_IN_WORDS.letGo, `${madeExact.standIn} ${(await pay(exact.id)).status}`);
      check("3 minutes and 1 second: charged as usual, said at once, and the mark is off the money", madeOver.standIn === "charged" && STAND_IN_WORDS.thanks(madeOver.standIn) === "This call is charged as usual." && (await pay(over.id)).status === "held" && !(await pay(over.id)).needsReview, `${madeOver.standIn}`);
      check("what the thank-you said is not emailed as well", (await moneyMail(fanB, madeExact.reference)).length === 0 && (await moneyMail(fanB, madeOver.reference)).length === 0);

      // The room opens five minutes before the start, and the time together is counted from then: a customer who
      // met her before the start and then stayed away must not get the whole call free, whatever that time was.
      const hostC = await hostPerson("h2c");
      const fanC = await person("f2c");
      const early = await pastCall(hostC, fanC);
      const brief = await pastCall(hostC, fanC);
      await pretendHeld(early);
      await pretendHeld(brief);
      // Four minutes together before the start; then he left, and she waited through the booked time.
      await attend(early, [["host", -280, 1800], ["customer", -280, -40]]);
      // One minute together before the start; then he left.
      await attend(brief, [["host", -100, 1800], ["customer", -100, -40]]);
      const madeEarly = await report(fanC, early.id);
      const madeBrief = await report(fanC, brief.id);
      check("four minutes together before the start, none after it: more than 3 minutes together, so the call is charged as usual (he did not come to the booked time)", madeEarly.standIn === "charged" && (await pay(early.id)).status === "held" && !(await pay(early.id)).needsReview && (await S.standInCard(early.id, new Date()))?.togetherSeconds === 240, `${madeEarly.standIn} ${(await S.standInCard(early.id, new Date()))?.togetherSeconds}`);
      check("one minute together before the start, none after it: 3 minutes or less, so he is not charged", madeBrief.standIn === "not_charged" && (await pay(brief.id)).status === "closed_uncharged" && (await S.standInCard(brief.id, new Date()))?.togetherSeconds === 60, `${madeBrief.standIn}`);

      // It is the time TOGETHER that counts, not how long either of them was there: each for five minutes, and
      // together for exactly three, or for one second more.
      const hostD = await hostPerson("h2d");
      const fanD = await person("f2d");
      const three = await pastCall(hostD, fanD);
      const more = await pastCall(hostD, fanD);
      await pretendHeld(three);
      await pretendHeld(more);
      await attend(three, [["host", 0, 300], ["customer", 120, 420]]);
      await attend(more, [["host", 0, 300], ["customer", 119, 419]]);
      const madeThree2 = await report(fanD, three.id);
      const madeMore = await report(fanD, more.id);
      check("each was there for five minutes, together for exactly three: not charged", madeThree2.standIn === "not_charged" && (await pay(three.id)).status === "closed_uncharged");
      check("each for five minutes, together for three minutes and one second: charged as usual", madeMore.standIn === "charged" && (await pay(more.id)).status === "held" && !(await pay(more.id)).needsReview);
      await closePretend();

      // A step that never gets its answer: the app stops trying a week after the call, and staff are emailed once.
      const hostE = await hostPerson("h2e");
      const fanE = await person("f2e");
      const stuck = await pastCall(hostE, fanE);
      await pretendHeld(stuck);
      await attend(stuck, [["host", 0, 100], ["customer", 0, 100]]);
      await notClosedYet(stuck);
      const madeStuck = await report(fanE, stuck.id);
      await closedNow(stuck);
      // (A charge on its way whose answer never comes, written into our own record only.)
      const [never] = await db.insert(schema.moneyOperations).values({ paymentId: (await pay(stuck.id)).id, kind: "capture", label: `capture:standin-check:${randomUUID()}`, params: "{}" }).returning();
      await db.update(schema.payments).set({ needsReview: false, reviewReason: null }).where(eq(schema.payments.id, (await pay(stuck.id)).id));
      await moveTo(stuck, new Date(Date.now() - 7 * DAY - 29 * MIN));
      const sixDays = await decide(madeStuck.reference);
      check("a minute before a week is over the app still waits for the step", sixDays === "later" && (await reportOf(madeStuck.reference)).moneyOutcome === null, `${sixDays}`);
      await moveTo(stuck, new Date(Date.now() - 7 * DAY - 31 * MIN));
      const handed = await decide(madeStuck.reference);
      await decide(madeStuck.reference);
      const toStaff = await emailsTo(admin.email, `Report R-${madeStuck.reference}: the app could not finish the call's money`);
      check('a week after the call it stops: "by hand" is written, staff are emailed once with a link to the report, and the customer gets no email', handed === "by_hand" && (await reportOf(madeStuck.reference)).moneyOutcome === "by_hand" && toStaff.length === 1 && toStaff[0].includes(`/admin/reports#money-R-${madeStuck.reference}`) && (await moneyMail(fanE, madeStuck.reference)).length === 0, `${handed} ${toStaff.length}`);
      await db.delete(schema.moneyOperations).where(eq(schema.moneyOperations.id, never.id));
      // Staff say when they have finished it: what stands on the call's payments is written, once.
      const stuckId = (await reportOf(madeStuck.reference)).id;
      // A part with no hold that is still marked for this report (as an old report's could be): left alone while the
      // money waits for staff, and closed without a charge by the helper's hourly round once the report is decided.
      const leftover = await pastCall(hostE, fanE);
      const leftoverId = (await pay(leftover.id)).id;
      await db.update(schema.payments).set({ payAfter: true, needsReview: true, reviewReason: standInReviewReason(madeStuck.reference) }).where(eq(schema.payments.id, leftoverId));
      fakeHeld.push(leftoverId);
      await SM.runStandInMoney(new Date());
      const whileWaiting = await pay(leftover.id);
      // Staff close the report first ("I compared: it is her"): its money still waits for them, in a list of its own.
      await R.comparedByEye({ reportId: stuckId, adminId: admin.id });
      check("a report staff closed keeps its place in the list of money to finish, where staff's email points", (await SM.byHandReports()).some((row) => row.id === stuckId) && toStaff[0].includes(`/admin/reports#money-R-${madeStuck.reference}`));
      const [again] = await db.insert(schema.moneyOperations).values({ paymentId: (await pay(stuck.id)).id, kind: "capture", label: `capture:standin-check:${randomUUID()}`, params: "{}" }).returning();
      check('"I finished the money" is refused while a charge or a refund of the call is on its way', (await refusal(R.finishedByHand({ reportId: stuckId, adminId: admin.id, stands: "not_charged" }))) === "A charge or a refund of this call is still on its way. Try again when it is through.");
      await db.delete(schema.moneyOperations).where(eq(schema.moneyOperations.id, again.id));
      await R.finishedByHand({ reportId: stuckId, adminId: admin.id, stands: "not_charged" });
      check('"I finished the money" writes what stands on the payments (nothing is taken: not charged), takes it off the list, emails the customer his one email, and cannot be pressed twice or for a report the app decided', (await reportOf(madeStuck.reference)).moneyOutcome === "not_charged" && !(await SM.byHandReports()).some((row) => row.id === stuckId) && (await moneyMail(fanE, madeStuck.reference)).some((body) => body.includes("You are not charged for this call.")) && (await refusal(R.finishedByHand({ reportId: stuckId, adminId: admin.id, stands: "not_charged" }))) === "This report's money is not waiting for you." && (await refusal(R.finishedByHand({ reportId: stuckId, adminId: admin.id, stands: "charged" }))) === "This report's money is not waiting for you." && (await refusal(R.finishedByHand({ reportId: randomUUID(), adminId: admin.id, stands: "not_charged" }))) === "Report not found.", `${(await reportOf(madeStuck.reference)).moneyOutcome} ${(await moneyMail(fanE, madeStuck.reference)).length}`);
      await SM.runStandInMoney(new Date());
      const afterwards = await pay(leftover.id);
      check("a part with no hold left marked for the report: untouched while the money waits for staff, closed without a charge once it is decided", whileWaiting.status === "awaiting_payment" && whileWaiting.needsReview && afterwards.status === "closed_uncharged" && !afterwards.needsReview, `${whileWaiting.status} ${afterwards.status}`);
      await closePretend();
      await closePretend();
    }

    // ----------------------------------------------------------------------
    console.log("\n3. Together for longer than 3 minutes: charged as usual, with a real hold");
    {
      const host = await hostPerson("h3");
      const fan = await person("f3");
      const call = await heldCall(host, fan);
      await bothThere(call);
      const made3 = await report(fan, call.id);
      const unmarked = await pay(call.id);
      check("the record is final and shows 30 minutes together: decided at once, and the thank-you says so", made3.standIn === "charged" && reportNotice(made3, STAND_IN_WORDS.thanks(made3.standIn)).notice === `${thanksPerson(made3.reference)} This call is charged as usual.`);
      check("the review mark is off again, and the money is still on hold", unmarked.status === "held" && !unmarked.needsReview && unmarked.reviewReason === null);
      await dayOld(call);
      await helper();
      const taken = await pay(call.id);
      check("the helper takes the money as for every call: $40.00, by the host's time", taken.status === "charged" && taken.chargedCents === 4000 && taken.chargeReason === "attendance", `${taken.status} ${taken.chargedCents} ${taken.chargeReason}`);
      check("Stripe took the $40.00", (await intentOf(call.id)).amount_received === 4000);
      const still = await reportOf(made3.reference);
      check("the report stays open with its money decided: it still asks for the face check and still counts", still.status === "open" && still.moneyOutcome === "charged" && (await S.standInReporters(host.id)) === 1 && (await moneyMail(fan, made3.reference)).length === 0);
    }

    // ----------------------------------------------------------------------
    console.log("\n4. A record that never adds up: the hold is let go at the cut-off, and nothing is charged");
    {
      const host = await hostPerson("h4");
      const fan = await person("f4");
      const call = await heldCall(host, fan);
      // Her "disconnected" never comes.
      await attend(call, [["host", 0, null], ["customer", 0, 1800]]);
      const made4 = await report(fan, call.id);
      const id = (await reportOf(made4.reference)).id;
      check("the record does not add up: nothing is decided, the hold waits", made4.standIn === "later" && (await pay(call.id)).needsReview);
      await beforeCutOff(call);
      await helper();
      await SM.runStandInMoney(new Date(), [id]);
      check("just before the cut-off it still waits", (await pay(call.id)).status === "held" && (await pay(call.id)).needsReview && (await reportOf(made4.reference)).moneyOutcome === null);
      await pastCutOff(call);
      await helper();
      const gone = await pay(call.id);
      check("at the cut-off the helper lets the hold go: never charged", gone.status === "closed_uncharged" && (gone.chargedCents ?? 0) === 0 && /No decision was made in time/.test(gone.reviewReason ?? ""), `${gone.status} ${gone.reviewReason}`);
      check("at Stripe too", (await intentOf(call.id)).status === "canceled");
      await SM.runStandInMoney(new Date(), [id]);
      const after = await reportOf(made4.reference);
      check('the report says "not charged", stays open, and the customer is emailed "You are not charged for this call."', after.moneyOutcome === "not_charged" && after.status === "open" && (await moneyMail(fan, made4.reference)).some((body) => body.includes("You are not charged for this call.")), `${after.moneyOutcome}`);
    }

    // ----------------------------------------------------------------------
    console.log("\n5. A report after the charge: 3 minutes or less gives the money back in full; longer leaves it");
    {
      const host = await hostPerson("h5");
      const fan = await person("f5");
      const call = await heldCall(host, fan);
      // She left after 2 minutes; he stayed.
      await attend(call, [["host", 0, 120], ["customer", 0, 1800]]);
      await dayOld(call);
      await helper();
      const charged = await pay(call.id);
      check("the call was charged before anybody reported, for her 2 minutes", charged.status === "charged" && (charged.chargedCents ?? 0) > 0, `${charged.status} ${charged.chargedCents}`);
      const made5 = await report(fan, call.id);
      // (Stripe answers a test refund at once. If it ever did not, the helper's round would finish it.)
      let outcome = made5.standIn;
      for (let tries = 0; outcome === "later" && tries < 5; tries++) {
        await new Promise((done) => setTimeout(done, 2000));
        await helper();
        outcome = await decide(made5.reference);
      }
      const back = await pay(call.id);
      check("2 minutes together: refunded in full by the app, and the host gets nothing", outcome === "not_charged" && back.refundedCents === charged.chargedCents && back.transferStatus === "not_owed", `${outcome} ${back.refundedCents} ${back.transferStatus}`);
      check("the thank-you says he is not charged", made5.standIn === "later" || STAND_IN_WORDS.thanks(made5.standIn!) === "You are not charged for this call.");
      const refunds = await stripe().refunds.list({ payment_intent: back.stripePaymentIntentId! });
      check("Stripe gave all of it back: the refunds that succeeded add up to the charge, and none is still on its way or failed", refunds.data.filter((refund) => refund.status === "succeeded").reduce((sum, refund) => sum + refund.amount, 0) === charged.chargedCents && refunds.data.every((refund) => refund.status === "succeeded"), refunds.data.map((refund) => `${refund.status} ${refund.amount}`).join());
      const [line] = await db.select().from(schema.refunds).where(eq(schema.refunds.paymentId, back.id));
      check("the refund is the app's own: nobody decided it, and its reason says what happened, not that anybody found anything", line?.decidedAs === "admin" && line.decidedBy === null && (line.reason ?? "").includes(STAND_IN_WORDS.refundSentence) && (line.reason ?? "").includes("the two were in it together for 3 minutes or less") && !/found/i.test(line.reason ?? ""), line?.reason ?? "");
      check("the report says so, and stays open", (await reportOf(made5.reference)).moneyOutcome === "not_charged" && (await reportOf(made5.reference)).status === "open");
      // (The helper's round sends what the refund queued.)
      await SM.runStandInMoney(new Date(), [(await reportOf(made5.reference)).id]);
      const refundMails = await db.select().from(schema.emailOutbox).where(and(eq(schema.emailOutbox.to, fan.email), eq(schema.emailOutbox.dedupeKey, `refund:${line.id}`)));
      check("he gets ONE email about the money: the refund's own, with what happened, and no second one about the report", refundMails.length === 1 && refundMails[0].body.includes(STAND_IN_WORDS.refundSentence) && (await moneyMail(fan, made5.reference)).length === 0, `${refundMails.length} ${(await moneyMail(fan, made5.reference)).length}`);

      // While the app has not decided, the host cannot collect a charge of the reported call (in our own record only).
      const hostW = await hostPerson("h5w");
      const fanW = await person("f5w");
      const waits = await pastCall(hostW, fanW);
      await pretendHeld(waits);
      await db.update(schema.payments).set({ status: "charged", chargedCents: 4000, chargedAt: new Date(), chargeReason: "attendance", originalHostShareCents: 3800, transferDueAt: new Date(Date.now() - MIN) }).where(eq(schema.payments.id, (await pay(waits.id)).id));
      fakeCharged.push((await pay(waits.id)).id);
      await attend(waits, [["host", 0, 100], ["customer", 0, 100]]);
      const { unsentEarnings } = await import("../src/lib/payments/collect");
      const heldBackOf = async () => (await unsentEarnings(new Date(), hostW.id)).find((earning) => earning.payment.id === waitsId)?.heldBack;
      const waitsId = (await pay(waits.id)).id;
      const beforeReport = await heldBackOf();
      await notClosedYet(waits);
      const madeWaits = await report(fanW, waits.id);
      check("a charge of a reported call cannot be collected while the app has not decided its money: it waits like one whose refund is on its way", beforeReport === null && madeWaits.standIn === "later" && (await heldBackOf()) === "refund", `${beforeReport} ${madeWaits.standIn} ${await heldBackOf()}`);
      // The same while the app could not finish it and staff have not said that they did. (Written into our own record:
      // nothing of this made-up charge is at Stripe to give back.)
      await db.update(schema.reports).set({ moneyDecidedAt: new Date(), moneyOutcome: "by_hand" }).where(eq(schema.reports.reference, madeWaits.reference));
      const whileByHand = await heldBackOf();
      const waitsReport = (await reportOf(madeWaits.reference)).id;
      check('"I finished the money" is refused while the charge is still taken: a failed refund is never turned into "charged" by that button', (await refusal(R.finishedByHand({ reportId: waitsReport, adminId: admin.id, stands: "not_charged" }))) === "Money of this call is still taken. Give it back on the refund page first." && (await SM.byHandReports()).find((row) => row.id === waitsReport)?.taken === true && (await heldBackOf()) === "refund");
      await R.finishedByHand({ reportId: waitsReport, adminId: admin.id, stands: "charged" });
      check('"by hand" keeps her share held; only staff\'s own "The charge stands" writes "charged", and then she can collect', whileByHand === "refund" && (await reportOf(madeWaits.reference)).moneyOutcome === "charged" && (await heldBackOf()) === null, `${whileByHand} ${(await reportOf(madeWaits.reference)).moneyOutcome} ${await heldBackOf()}`);

      // Longer than 3 minutes, charged already (in our own record only): nothing is given back.
      const hostB = await hostPerson("h5b");
      const fanB = await person("f5b");
      const long = await pastCall(hostB, fanB);
      await pretendHeld(long);
      await db.update(schema.payments).set({ status: "charged", chargedCents: 4000, chargedAt: new Date(), chargeReason: "attendance", originalHostShareCents: 3800 }).where(eq(schema.payments.id, (await pay(long.id)).id));
      fakeCharged.push((await pay(long.id)).id);
      await bothThere(long);
      const madeLong = await report(fanB, long.id);
      const kept = await pay(long.id);
      check("30 minutes together, charged already: the charge stays, and the thank-you says the call is charged as usual", madeLong.standIn === "charged" && kept.status === "charged" && kept.refundedCents === 0 && !kept.needsReview && (await db.select().from(schema.refunds).where(eq(schema.refunds.paymentId, kept.id))).length === 0);
      await closePretend();
    }

    // ----------------------------------------------------------------------
    console.log("\n6. The second customer puts the host on hold, and nothing she has is touched");
    {
      const host = await hostPerson("h6");
      const [ann, ben, cat, dan, eve] = [await person("a6"), await person("b6"), await person("c6"), await person("d6"), await person("e6")];
      const profileOf = async (id: string) => (await db.select().from(schema.hostProfiles).where(eq(schema.hostProfiles.userId, id)))[0];
      const onHold = async (id: string) => (await profileOf(id)).onHoldAt !== null;
      /** On hold, or her account paused: neither may follow from one customer. */
      const paused = async () => (await userOf(host.id)).pausedAt !== null || (await onHold(host.id));
      const { FACE_WORDS } = await import("../src/lib/safety/face-words");
      const { liftHoldIn } = await import("../src/lib/safety/hold");
      // Two more people, and calls at times of their own (minutes ago, nearer than the row `pastCall` takes its
      // times from): so the calls further down keep the times they always had, and nobody has two calls at once.
      const [fay, gus] = [await person("f6"), await person("g6")];
      const callAt = async (h: Person, cust: Person, minutesAgo: number) => {
        const startsAt = new Date(Math.ceil((Date.now() - minutesAgo * MIN) / 1000) * 1000);
        const { callId } = await B.createTestCall({ hostId: h.id, customerId: cust.id, startsAt, endsAt: new Date(startsAt.getTime() + 30 * MIN), pricePer15Cents: PRICE, freeCancelMinutes: 0 });
        return callOf(callId);
      };
      const seenAt = async (h: Person, cust: Person, minutesAgo: number) => {
        const call = await callAt(h, cust, minutesAgo);
        await pretendHeld(call);
        await bothThere(call);
        return call;
      };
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
      check("one customer's report puts the host on no hold, and pauses nothing", (await S.standInReporters(host.id)) === 1 && !(await paused()));
      await report(ann, (await seen(ann)).id);
      check("the same customer again, from another call: still one customer, no hold", (await S.standInReporters(host.id)) === 1 && !(await paused()));
      await report(dan, (await seen(dan, { price: 0 })).id);
      check("a report from a call with no price does not count toward a hold", (await S.standInReporters(host.id)) === 1 && !(await paused()));

      // Plan 52's count of complaints, before the host reports anyone back: a report for another reason is in it,
      // a report "Someone else took my call" is not (it has the hold as its own rule).
      const other = await seen(cat, { charged: true });
      await report(cat, other.id, "other");
      const before = (await countedReporters(new Date(), host.id)).get(host.id) ?? new Set<string>();
      check("plan 52's count of complaints leaves such a report out altogether, and counts a report for any other reason", !before.has(ann.id) && before.has(cat.id), [...before].join());
      // The host reports the customer back, from the same call. And, to compare, the same with another reason.
      await report(host, first.id, "other");
      await report(host, other.id, "other");
      const counted = (await countedReporters(new Date(), host.id)).get(host.id) ?? new Set<string>();
      check("the host's report back cancels nothing here: the count is as it was", (await S.standInReporters(host.id)) === 1);
      check("a report for any other reason is left out of plan 52's count when the host reported back", !counted.has(ann.id) && !counted.has(cat.id), [...counted].join());

      // What she has before the hold: a booked call still to come, with its hold on a card.
      const booked = await B.createTestCall({ hostId: host.id, customerId: eve.id, startsAt: new Date(Date.now() + 3 * DAY), endsAt: new Date(Date.now() + 3 * DAY + 30 * MIN), pricePer15Cents: PRICE, freeCancelMinutes: 0 });
      await pretendHeld(await callOf(booked.callId));
      const second = await report(ben, (await seen(ben)).id);
      const now6 = await userOf(host.id);
      check("a second customer with such a report: the host is on hold at once, and her account is NOT paused", (await S.standInReporters(host.id)) === 2 && (await onHold(host.id)) && now6.pausedAt === null, `${now6.pausedReason}`);
      check("the report that put her on hold counts whatever became of its money: 30 minutes together, charged as usual", second.standIn === "charged");
      check("nothing she has is touched: her booked call stays, with its hold", (await callOf(booked.callId)).cancelledAt === null && (await pay(booked.callId)).status === "held");
      const told = (await emailsTo(host.email, FACE_WORDS.holdSubject)).join("\n");
      check("she is told once, in general words, never who or how many, with the way to the face check", (await emailsTo(host.email, FACE_WORDS.holdSubject)).length === 1 && told.includes("someone other than you took their calls") && told.includes("/face-check") && !/Check a6|Check b6|\b(2|two|second)\b/i.test(told), told.slice(0, 300));
      check("she gets no email about a paused account", (await emailsTo(host.email, `Your ${APP_NAME} account is paused`)).length === 0);
      const staffTold = await db.select().from(schema.emailOutbox).where(and(eq(schema.emailOutbox.to, admin.email), like(schema.emailOutbox.dedupeKey, `hold:${host.id}:%`)));
      check("staff get one email about the hold, with nothing to decide", staffTold.length === 1 && staffTold[0].subject === FACE_WORDS.holdStaffSubject(host.name) && staffTold[0].body.includes(host.email) && staffTold[0].body.includes("No call and no membership was cancelled"), staffTold[0]?.body.slice(0, 200));
      await report(fay, (await seenAt(host, fay, 190)).id);
      check("a third customer changes nothing: one hold, one email to her", (await onHold(host.id)) && (await emailsTo(host.email, FACE_WORDS.holdSubject)).length === 1);

      // The hold is lifted (here by the step a passed face check runs): what was reported before no longer counts.
      const lifted = await db.transaction((tx) => liftHoldIn(tx, host.id, new Date()));
      check("when the hold is lifted, what was reported before no longer counts", lifted && !(await onHold(host.id)) && (await S.standInReporters(host.id)) === 0);
      await report(eve, (await seen(eve)).id);
      check("after the lift one new report puts her on no hold again", (await S.standInReporters(host.id)) === 1 && !(await paused()));

      // The window (decision 12): a second customer counts only within her next 10 calls and 90 days after the first report.
      const hostW = await hostPerson("h6w");
      const firstW = await seenAt(hostW, gus, 150);
      // (Reported while the call was a day old at most, as the rule asks; then both are moved back in time.)
      const madeW = await report(gus, firstW.id);
      await moveTo(firstW, new Date(Date.now() - 20 * DAY));
      await db.update(schema.reports).set({ createdAt: new Date(Date.now() - 20 * DAY + 60 * MIN) }).where(eq(schema.reports.reference, madeW.reference));
      // Ten calls she really took, with other people, after the reported one.
      for (let i = 0; i < 10; i++) {
        await bothThere(await callAt(hostW, fay, (19 - i) * 24 * 60));
      }
      const lateW = await seenAt(hostW, fay, 110);
      await report(fay, lateW.id);
      check("a second customer whose call was her 11th after the first report is outside the window: no hold, and his report is a new first one", (await S.standInReporters(hostW.id)) === 1 && !(await onHold(hostW.id)));
      const soonW = await seenAt(hostW, gus, 70);
      await report(gus, soonW.id);
      check("the next customer, within the window of that new first report: on hold", (await S.standInReporters(hostW.id)) === 2 && (await onHold(hostW.id)));

      // The record disproves the report that made the hold: the hold is taken back by itself.
      const hostN = await hostPerson("h6n");
      const realN = await seenAt(hostN, fay, 150);
      await report(fay, realN.id);
      // (Let in on a guess, as in part 1 above: her "disconnected" arrives late. She had left before he came.)
      const emptyN = await callAt(hostN, gus, 110);
      await pretendHeld(emptyN);
      const [sessionN] = await attend(emptyN, [["host", 0, null], ["customer", 200, 600]]);
      const guessN = await report(gus, emptyN.id);
      const heldN = await onHold(hostN.id);
      await db.insert(schema.attendanceEvents).values({ provider: "livekit", providerEventId: `EV_${randomUUID()}`, callId: emptyN.id, type: "participant_left", roomSessionId: "RM_standin", participantIdentity: hostN.id, participantSessionId: sessionN, providerTime: new Date(emptyN.startsAt.getTime() + 100_000), payload: "{}" });
      await decide(guessN.reference);
      check("a second report whose call's record then shows the two never met: the hold it made is taken back", heldN && (await reportOf(guessN.reference)).adminNote === STAND_IN_NEVER_TOGETHER && !(await onHold(hostN.id)) && (await S.standInReporters(hostN.id)) === 1, `${heldN} ${(await reportOf(guessN.reference)).adminNote}`);

      // A report staff confirmed before plan 179 still counts; one staff closed with "I compared: it is her" does not.
      const hostB = await hostPerson("h6b");
      const hostC = await hostPerson("h6c");
      const callWith = async (h: Person, cust: Person) => {
        const call = await pastCall(h, cust);
        await pretendHeld(call);
        await bothThere(call);
        return call;
      };
      const confirmed = await report(ann, (await callWith(hostB, ann)).id);
      await db.update(schema.reports).set({ status: "closed", adminNote: STAND_IN_CONFIRMED, closedBy: admin.id, closedAt: new Date() }).where(eq(schema.reports.reference, confirmed.reference));
      check("a report staff confirmed the earlier way alone does nothing by itself (Pause and Suspend stay staff's own buttons)", (await userOf(hostB.id)).pausedAt === null && !(await onHold(hostB.id)) && (await S.standInReporters(hostB.id)) === 1);
      await report(ben, (await callWith(hostB, ben)).id);
      check("such a first report, then a second customer: on hold", (await onHold(hostB.id)) && (await userOf(hostB.id)).pausedAt === null);
      const notHer = await report(ann, (await callWith(hostC, ann)).id);
      await R.comparedByEye({ reportId: (await reportOf(notHer.reference)).id, adminId: admin.id });
      const byEye = await reportOf(notHer.reference);
      check('"I compared: it is her" closes the report with that reason; the customer gets no email about it, and the call\'s money is not touched', byEye.status === "closed" && byEye.adminNote === STAND_IN_BY_EYE && byEye.closedBy === admin.id && byEye.moneyOutcome === "charged" && (await db.select().from(schema.emailOutbox).where(and(eq(schema.emailOutbox.to, ann.email), like(schema.emailOutbox.subject, `%R-${notHer.reference}%`)))).length === 0);
      await report(ben, (await callWith(hostC, ben)).id);
      check('a first report closed with "I compared: it is her", then a second customer: no hold', !(await onHold(hostC.id)) && (await userOf(hostC.id)).pausedAt === null && (await S.standInReporters(hostC.id)) === 1);
      // plans/179, decision 9: a report the host's own passed check closed still counts. A pass says nothing about the earlier call.
      const hostD = await hostPerson("h6p");
      const passedOne = await report(ann, (await callWith(hostD, ann)).id);
      const { closeStandInsForPass } = await import("../src/lib/safety/new-id");
      await db.transaction((tx) => closeStandInsForPass(tx, hostD.id, "face", new Date()));
      const byPass = await reportOf(passedOne.reference);
      check("a report closed by the host's own passed face check still counts, and its money is not touched", byPass.status === "closed" && byPass.passedCheck === "face" && byPass.closedBy === null && byPass.moneyOutcome === "charged" && (await S.standInReporters(hostD.id)) === 1 && (await userOf(hostD.id)).pausedAt === null, `${byPass.status} ${byPass.moneyOutcome}`);
      const secondOne = await report(ben, (await callWith(hostD, ben)).id);
      check("then a second customer: that makes two, and the host is on hold", (await S.standInReporters(hostD.id)) === 2 && (await onHold(hostD.id)) && (await userOf(hostD.id)).pausedAt === null);
      // Staff compared by eye, "it is her", on the open report: that lifts the hold too (decision 18).
      await R.comparedByEye({ reportId: (await reportOf(secondOne.reference)).id, adminId: admin.id, seenNewId: "" });
      check('"I compared: it is her" lifts the hold', !(await onHold(hostD.id)) && (await S.standInReporters(hostD.id)) === 0);
      // A new ID check that was asked of her is asked for as long as such a report is open, and no longer.
      const { dropNewIdAskIfSettled } = await import("../src/lib/safety/new-id");
      const askedOf = async () => (await db.select().from(schema.hostProfiles).where(eq(schema.hostProfiles.userId, hostD.id)))[0].newIdAskedAt;
      const thirdOne = await report(gus, (await seenAt(hostD, gus, 190)).id);
      await db.update(schema.hostProfiles).set({ newIdAskedAt: new Date() }).where(eq(schema.hostProfiles.userId, hostD.id));
      const whileOpen = await askedOf();
      await db.update(schema.reports).set({ status: "closed", closedAt: new Date() }).where(eq(schema.reports.reference, thirdOne.reference));
      await db.transaction((tx) => dropNewIdAskIfSettled(tx, hostD.id));
      check("a new ID check stays asked of her while such a report is open, and is no longer asked once none is", whileOpen !== null && (await askedOf()) === null);
      await closePretend();
    }

    // ----------------------------------------------------------------------
    console.log("\n6b. A record that is final only after the cut-off, and a payment that was under review already");
    {
      const host = await hostPerson("h6d");
      const [ann, ben] = [await person("a6d"), await person("b6d")];
      // The room is written down as closed only after the cut-off has passed, and the helper has not come round yet.
      const late = await pastCall(host, ann);
      await pretendHeld(late);
      await bothThere(late);
      await notClosedYet(late);
      const madeLate = await report(ann, late.id);
      await pastCutOff(late);
      await closedNow(late);
      const first = await decide(madeLate.reference);
      const kept = await pay(late.id);
      check("30 minutes together, read after the cut-off: the mark stays, so the helper cannot take the money, and nothing is written yet", first === "later" && kept.status === "held" && kept.needsReview && kept.reviewReason === standInReviewReason(madeLate.reference), `${first} ${kept.status} ${kept.needsReview}`);
      await helper();
      const letGo = await pay(late.id);
      check("the helper's next round lets the hold go: undecided by the cut-off is never charged", letGo.status === "closed_uncharged" && (letGo.chargedCents ?? 0) === 0 && /No decision was made in time/.test(letGo.reviewReason ?? ""), `${letGo.status} ${letGo.reviewReason}`);
      const then = await decide(madeLate.reference);
      check("the customer is then told that nothing is charged, not that the call is charged as usual", then === "nothing_left" && (await moneyMail(ann, madeLate.reference)).some((body) => body.includes("Nothing is charged for this call.") && !body.includes("charged as usual")), `${then}`);

      // A hold that was under review already, because the call's record did not add up, when the report comes.
      const mixed = await pastCall(host, ben);
      await pretendHeld(mixed);
      await bothThere(mixed);
      await notClosedYet(mixed);
      const own = "The call's record did not add up (written by the stand-in check).";
      await db.update(schema.payments).set({ needsReview: true, reviewReason: own }).where(eq(schema.payments.id, (await pay(mixed.id)).id));
      const madeMixed = await report(ben, mixed.id);
      const both = await pay(mixed.id);
      check("the report's sentence is put before the payment's own reason, so staff's review list leaves it to the app", both.needsReview && both.reviewReason === `${standInReviewReason(madeMixed.reference)} ${own}` && standInReferenceOf(both.reviewReason) === madeMixed.reference && madeMixed.standIn === "later", `${both.reviewReason}`);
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
      await closedNow(mixed);
      const settled = await decide(madeMixed.reference);
      const again = await pay(mixed.id);
      check("30 minutes together: the report's sentence comes off, and the payment goes back to its own review, with its own reason", settled === "charged" && again.status === "held" && again.needsReview && again.reviewReason === own, `${settled} ${again.needsReview} ${again.reviewReason}`);
      await closePretend();
    }

    // ----------------------------------------------------------------------
    console.log("\n7. A member's call: short, long, and one whose record never adds up");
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
      // On hold (part 3), nothing a member has is touched: he can stop his renewal and keep his membership after all,
      // as on any day. Only what is NEW is refused: she cannot invite anyone.
      {
        const E = await import("../src/lib/membership/ending");
        const membershipOf = async () => (await db.select().from(schema.memberships).where(eq(schema.memberships.id, invitation.membershipId)))[0];
        await db.update(schema.hostProfiles).set({ onHoldAt: new Date() }).where(eq(schema.hostProfiles.userId, host.id));
        await E.stopRenewal({ membershipId: invitation.membershipId, by: "member", actorId: fan.id, now: new Date() });
        const stopped = await membershipOf();
        const kept = await E.undoStop({ membershipId: invitation.membershipId, by: "member", actorId: fan.id, now: new Date() }).then(() => "kept", (error: Error) => error.message);
        const after = await membershipOf();
        check("while his host is on hold a member can still take back his stop and keep his membership", stopped.memberStoppedAt !== null && kept === "kept" && after.memberStoppedAt === null && after.status === "active", `${kept} ${after.status}`);
        const invited = await J.invite({ hostId: host.id, customerId: (await person("g7")).id, now: new Date() }).then(() => "invited", (error: Error) => error.message);
        check("and she cannot invite a new member while on hold", invited === "You are not taking calls at the moment, so nobody can become your member.", invited);
        await db.update(schema.hostProfiles).set({ onHoldAt: null }).where(eq(schema.hostProfiles.userId, host.id));
      }
      /** A member's call of 30 minutes ($15.00 of his month), moved some hours into the past, with the room's record. */
      const memberCall = async (nth: number, hoursAgo: number, visits: Array<["host" | "customer", number, number | null]>): Promise<CallRow> => {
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
        await attend(call, visits);
        return call;
      };
      // All four are booked before the first report: a report blocks, and a block ends the membership. Three are over,
      // some hours ago (a report is taken for 24 hours); the fourth is still to come.
      const one = await memberCall(0, 5, [["host", 0, 120], ["customer", 0, 120]]);
      const two = await memberCall(1, 4, [["host", 0, 1800], ["customer", 0, 1800]]);
      const three = await memberCall(2, 3, [["host", 0, null], ["customer", 0, 1800]]);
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
      check('a report from the room before the booked start is taken, the block that follows it cancels that call, and the thank-you says at once "Nothing is charged for this call."', madeFour.standIn === "nothing_left" && STAND_IN_WORDS.thanks(madeFour.standIn) === "Nothing is charged for this call." && madeFour.block === "done" && cancelledFour.cancelledAt !== null && cancelledFour.cancelledLate === false, `${madeFour.standIn} ${madeFour.block} ${cancelledFour.cancelledAt}`);
      check("the time set aside for the cancelled call comes back at once: it is not left waiting for a record that never comes", backFour.status === "closed_uncharged" && !backFour.needsReview && (await monthOf(started.monthId)).setAsideCents === 4500, `${backFour.status} ${backFour.needsReview} ${(await monthOf(started.monthId)).setAsideCents}`);
      const cancelledMoney = await decide(madeFour.reference);
      check('"nothing left to charge" stands on the report from the first moment, and what the thank-you said is not emailed as well', cancelledMoney === "nothing_left" && (await reportOf(madeFour.reference)).moneyOutcome === "nothing_left" && (await moneyMail(fan, madeFour.reference)).length === 0, `${cancelledMoney}`);

      const madeOne = await report(fan, one.id);
      const backOne = await pay(one.id);
      check("2 minutes together: nothing is used from his month for it, and the $15.00 comes back to him at once", madeOne.standIn === "not_charged" && backOne.status === "closed_uncharged" && (backOne.chargedCents ?? 0) === 0 && (await monthOf(started.monthId)).setAsideCents === 3000, `${madeOne.standIn} ${backOne.status} ${(await monthOf(started.monthId)).setAsideCents}`);
      const madeTwo = await report(fan, two.id);
      check("30 minutes together: charged as usual, the mark is off his time", madeTwo.standIn === "charged" && (await pay(two.id)).status === "held" && !(await pay(two.id)).needsReview);
      const madeThree = await report(fan, three.id);
      const waitThree = await pay(three.id);
      check("a record that does not add up: the member's time waits, as a card hold does", madeThree.standIn === "later" && waitThree.status === "held" && waitThree.needsReview && waitThree.reviewReason === standInReviewReason(madeThree.reference));
      check("one member with four such reports is one customer: no hold", (await S.standInReporters(host.id)) === 1 && (await db.select().from(schema.hostProfiles).where(eq(schema.hostProfiles.userId, host.id)))[0].onHoldAt === null && (await userOf(host.id)).pausedAt === null);

      await dayOld(two);
      await moveTo(three, new Date(Date.now() - DAY - 45 * MIN));
      await helper();
      const usedTwo = await pay(two.id);
      check("at the usual moment the helper uses his time for the long call as for every member's call: $15.00", usedTwo.status === "charged" && usedTwo.chargedCents === 1500 && (await monthOf(started.monthId)).setAsideCents === 1500, `${usedTwo.status} ${usedTwo.chargedCents}`);
      check("the third still waits", (await pay(three.id)).status === "held" && (await pay(three.id)).needsReview);
      // A member's time has no card hold, and its cut-off is 3 days after the call.
      await pastCutOff(three);
      await helper();
      const backThree = await pay(three.id);
      check("at the cut-off the member's time comes back, and nothing is used", backThree.status === "closed_uncharged" && (backThree.chargedCents ?? 0) === 0 && /No decision was made in time/.test(backThree.reviewReason ?? "") && (await monthOf(started.monthId)).setAsideCents === 0, `${backThree.status} ${backThree.reviewReason}`);
      const lastMoney = await decide(madeThree.reference);
      check('its report then says "not charged", and stays open', lastMoney === "not_charged" && (await reportOf(madeThree.reference)).status === "open" && (await moneyMail(fan, madeThree.reference)).some((body) => body.includes("You are not charged for this call.")), `${lastMoney}`);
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
      check('a report for "Pretending to be someone else" writes nothing about money: no review, no wait', made8.standIn === null && untouched.status === "held" && !untouched.needsReview && untouched.reviewReason === null && (await reportOf(made8.reference)).moneyOutcome === null);
      check("and it is not counted as a report that someone else took a call", (await S.standInReporters(host.id)) === 0);
      await dayOld(call);
      await helper();
      await SM.runStandInMoney(new Date());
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
        check("and says the one exception as the rule itself: together for 3 minutes or less, and he is not charged", words(form).includes(END_WORDS.reportNoMoneyBut) && END_WORDS.reportNoMoneyBut.includes("you were in the call together for 3 minutes or less, you are not charged"));
        const hostForm = (await send(`/report?call=${row.id}`, { jar: hanaJar })).text;
        check("the host's form for the same call does not offer it, and says nothing about money", hostForm.includes('value="impersonation"') && !hostForm.includes(`value="${STAND_IN}"`) && !words(hostForm).includes("A report does not change"));
        // (The page of the host of part 1: the test host need not have one.)
        const fromPage = (await send(`/report?profile=si${RUN}h1`, { jar: coryJar })).text;
        check("nor does the form opened from a host's page", fromPage.includes('value="impersonation"') && !fromPage.includes(`value="${STAND_IN}"`));
        // (plans/153-after-a-call-less-to-read.md.) The call's page has "Report" with nothing said under it: the form says it.
        const ownPage = await send(`/calls/${row.id}/results`, { jar: coryJar });
        const screen = words(ownPage.text);
        check("the call's own page has \"Report\" as a link to the form and says nothing about what a report does: the form does", ownPage.status === 200 && ownPage.text.includes(`href="/report?call=${row.id}"`) && !screen.includes(END_WORDS.reportNoMoneyBut) && !screen.includes("A report does not change"), `${ownPage.status}`);
        // Once the call's money is taken the rule is the same (it is then given back), so the form says the same.
        // (The charge is written into our own record for a moment, and put back.)
        const itsPayment = await pay(row.id);
        await db.update(schema.payments).set({ status: "charged", chargedCents: 4000, chargedAt: new Date(), chargeReason: "attendance", originalHostShareCents: 3800 }).where(eq(schema.payments.id, itsPayment.id));
        const takenForm = (await send(`/report?call=${row.id}`, { jar: coryJar })).text;
        const takenScreen = words((await send(`/calls/${row.id}/results`, { jar: coryJar })).text);
        await db.update(schema.payments).set({ status: "held", chargedCents: null, chargedAt: null, chargeReason: null, originalHostShareCents: null }).where(eq(schema.payments.id, itsPayment.id));
        check("for a call that was already charged the reason is still offered, with the same rule on the form (the call's own page still says nothing)", takenForm.includes(`value="${STAND_IN}"`) && words(takenForm).includes(END_WORDS.reportNoMoneyBut) && !takenScreen.includes(END_WORDS.reportNoMoneyBut));
        const hostPage = await send(`/calls/${row.id}/results`, { jar: hanaJar });
        check("the host's page does not either", hostPage.status === 200 && hostPage.text.includes(`href="/report?call=${row.id}"`) && !words(hostPage.text).includes("A report does not change"), `${hostPage.status}`);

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
        check("the call's page, for the customer: he told us, and he will be emailed whether it is charged", his.includes("You told us that someone else took this call. We will email you whether it is charged."), his.slice(0, 200));
        // (Her page has "as reported by the video service" in it: only a report by a person is looked for.)
        check("for the host: Connect is looking into this call, and never who reported or why", hers.includes(`${APP_NAME} is looking into this call. Nothing is charged or paid until that is decided.`) && !/someone else took|told us|customer reported|your report|R-\d/i.test(hers), /someone else took|told us|customer reported|your report|R-\d/i.exec(hers)?.[0] ?? "");
        const formAfter = await send(`/report?call=${row.id}`, { jar: coryJar });
        check("once reported, the form is still there with its other reasons, and no longer offers this one for that call", formAfter.status === 200 && formAfter.text.includes('value="impersonation"') && !formAfter.text.includes(`value="${STAND_IN}"`));

        const adminHome = (await send("/admin/payments", { jar: adminJar })).text;
        const payment = await pay(row.id);
        check("staff's review list does not show the payment at all: the app decides it, not staff", !adminHome.includes(`href="/admin/reports#R-${filed.reference}"`) && !words(adminHome).includes(`report R-${filed.reference}`) && !adminHome.includes(`name="paymentId" value="${payment.id}"`));
        const reportsPage = (await send("/admin/reports", { jar: adminJar })).text;
        const cardHtml = reportsPage.slice(reportsPage.indexOf(`id="R-${filed.reference}"`)).split("</li>")[0];
        const cardWords = words(cardHtml);
        check("staff's card: the reason, marked urgent", cardWords.includes("URGENT") && cardWords.includes(`R-${filed.reference}: Someone else took my call`), cardWords.slice(0, 160));
        check("it adds how long the two were in the call together, and what the app decided about the charge (nothing yet)", cardWords.includes(`In the call together: ${formatDuration(1800)}. The charge is not decided yet.`), cardWords.slice(0, 400));
        check('it has one button, "I compared: it is her": no money buttons, no plain "Close this report", and no text that explains a decision', cardWords.includes(STAND_IN_WORDS.buttonByEye) && cardHtml.includes("data-stand-in-decision") && !cardHtml.includes('name="found"') && !cardWords.includes("Close this report") && !/Your decision|what you found|waits for your decision/.test(cardWords));
        check("Pause and Suspend stay staff's own buttons on the same card", cardWords.includes("Pause the account"));
        const pressed = await press("/admin/reports", [`value="${filed.id}"`, "data-stand-in-decision"], {}, adminJar);
        const closed9 = (await db.select().from(schema.reports).where(eq(schema.reports.id, filed.id)))[0];
        check('pressing it closes the report with the reason "Staff compared the pictures by eye: it is her.", and leaves the money to the app', noticeOf(pressed.to) === "The report is closed." && closed9.status === "closed" && closed9.adminNote === STAND_IN_BY_EYE && closed9.closedBy === admin.id && closed9.moneyOutcome === null && (await pay(row.id)).needsReview, `${noticeOf(pressed.to)} ${closed9.status}`);
        // A report staff closed still gets its money decided by the app, and its one email.
        await SM.runStandInMoney(new Date(), [filed.id]);
        await SM.runStandInMoney(new Date(), [filed.id]);
        const decided9 = (await db.select().from(schema.reports).where(eq(schema.reports.id, filed.id)))[0];
        const mail9 = await db.select().from(schema.emailOutbox).where(and(eq(schema.emailOutbox.to, cory.email), eq(schema.emailOutbox.subject, `Your report R-${filed.reference}: the charge for the call`)));
        check('the closed report still gets its money decided: 30 minutes together, "charged as usual", the mark off, and one email', decided9.moneyOutcome === "charged" && decided9.status === "closed" && !(await pay(row.id)).needsReview && mail9.length === 1 && mail9[0].body.includes("This call is charged as usual."), `${decided9.moneyOutcome} ${mail9.length}`);
        // Staff's page: a closed report whose money waits for staff stands in a list of its own, with the one button.
        await db.update(schema.reports).set({ moneyOutcome: "by_hand" }).where(eq(schema.reports.id, filed.id));
        const withList = (await send("/admin/reports", { jar: adminJar })).text;
        const rowHtml = withList.slice(withList.indexOf(`id="money-R-${filed.reference}"`)).split("</li>")[0];
        check('staff\'s page lists it under "Money the app could not finish", with the button "I finished the money", although the report is closed', words(withList).includes("Money the app could not finish (") && withList.includes(`id="money-R-${filed.reference}"`) && words(rowHtml).includes(STAND_IN_WORDS.buttonFinished) && !withList.includes(`id="R-${filed.reference}"`), words(rowHtml).slice(0, 200));
        const finished = await press("/admin/reports", [`value="${filed.id}"`, STAND_IN_WORDS.buttonFinished], {}, adminJar);
        const after9 = (await db.select().from(schema.reports).where(eq(schema.reports.id, filed.id)))[0];
        check("pressing it writes what stands (the hold is still there, nothing is taken: not charged), and the list is gone", noticeOf(finished.to) === "Saved." && after9.moneyOutcome === "not_charged" && !(await send("/admin/reports", { jar: adminJar })).text.includes(`id="money-R-${filed.reference}"`), `${noticeOf(finished.to)} ${after9.moneyOutcome}`);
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
      check("a page that shows another name than the line has now takes nothing off", /it has changed\. Nothing was changed/.test(noticeOf(stale.to)) && (await accountsOf(host.id)).length === 2 && (await emailsTo(host.email, `An account was taken off your ${APP_NAME} profile`)).length === 0, noticeOf(stale.to));
      const first = await press("/admin/people", [`value="${insta.id}"`], { sure: "on" }, staffJar);
      const afterFirst = await accountsOf(host.id);
      check("with it, the account's line is deleted, and the page stays up: one confirmed account is left", noticeOf(first.to) === `Instagram @${insta.nameKey} was taken off the profile, and the host was emailed.` && afterFirst.length === 1 && afterFirst[0].network === "youtube" && (await profileOf(host.id)).status === "approved" && (await P.publicProfile(handle)) !== null, noticeOf(first.to));
      check("the photo that was taken from that account went with it", (await db.select().from(schema.hostPhotos).where(eq(schema.hostPhotos.userId, host.id))).length === 0);
      const mail = await emailsTo(host.email, `An account was taken off your ${APP_NAME} profile`);
      check("the host is emailed which account, and that she can confirm it again", mail.length === 1 && mail[0].includes(`Instagram @${insta.nameKey}`) && mail[0].includes("you can confirm it again on your Hosting page") && !mail[0].includes("your page is not shown"));
      check("it is written in the admins' record", (await actionsOn(host.id, "social account taken off")) === 1);
      check("the same press again changes nothing", /no longer confirmed/.test((await refused(P.takeAccountOff({ id: insta.id, nameKey: insta.nameKey, by: admin.id }))) ?? "") && (await accountsOf(host.id)).length === 1);

      const last = await P.takeAccountOff({ id: tubeAgain.id, nameKey: tubeAgain.nameKey, by: admin.id });
      check('the last confirmed account: the page goes back to "pending", which hides it', last.hidden && (await accountsOf(host.id)).length === 0 && (await profileOf(host.id)).status === "pending" && (await P.publicProfile(handle)) === null);
      const lastMail = await emailsTo(host.email, `An account was taken off your ${APP_NAME} profile`);
      check("and the host is told that her page is not shown until an account is confirmed again", lastMail.length === 2 && lastMail.some((body) => body.includes("your page is not shown until such an account is confirmed again")));
      check("her line for that network is gone: the account can be connected again by whoever controls it", (await accountsOf(host.id)).length === 0);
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

      // No box above the button any more (plans/176-two-steps-to-start.md, part 4, takes decision 23's tick back): the
      // promise that the check is the person's own stands in the notice, which the press agrees to.
      const page = (await send("/identity", { jar: tomJar })).text;
      check("the identity page has no box to tick, and one small line with the link to the notice in effect", !/<input type="checkbox"/.test(page) && /By continuing you agree to the\s+Identity Check Notice\s*\./.test(words(page)) && page.includes(`/identity-notice?version=${noticeNow}`));
      check("and does not show the notice in full", !words(page).includes("our team may look at your ID picture at Stripe") && !words(page).includes(ID_CHECK_TERMS.own));
      check("the notice in effect holds the promise, word for word", (textOf("identity-check-notice", noticeNow) ?? "").replace(/\s+/g, " ").includes(ID_CHECK_TERMS.own));
      const ticked = await press("/identity", ['name="shown"'], {}, tomJar);
      const [started] = await checksOf(tom.id);
      check("the press starts the check at Stripe, and its own line holds the version of the notice that has the sentence", ticked.status === 303 && /^https:\/\/verify\.stripe\.com\//.test(ticked.to) && started?.status === "started" && started.noticeVersion === noticeNow && (await db.select().from(schema.agreementAcceptances).where(eq(schema.agreementAcceptances.userId, tom.id))).length === 1, `${ticked.status} ${ticked.to.slice(0, 40)}`);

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
      // A host who passed under the earlier notice has not agreed to this look yet: no link, until she accepts it in the box on her Hosting page (decision 19).
      await db.delete(schema.agreementAcceptances).where(and(eq(schema.agreementAcceptances.userId, tom.id), eq(schema.agreementAcceptances.document, "identity-check-notice")));
      const before = await cardOf();
      check("for a host who has not agreed to the new notice, the card says so and has no link to Stripe", !before.includes("dashboard.stripe.com") && words(before).includes("do not open the picture of the identity check at Stripe"));
      const hosting = (await send("/host", { jar: tomJar })).text;
      const hostNow = (await import("../src/legal/versions")).currentVersion("host-agreement", new Date()).version;
      // No box is ticked for an agreement (plans/181, part 2): one line above the box's button names the button and the documents.
      check("her Hosting page asks for the new notice in its box: nothing to tick, one line above \"Save\" that names it, a title that counts it, and no sentence about it (the founder, 28 December 2026)", hosting.includes("data-host-box") && hosting.includes(`data-agreement="identity-check-notice@${noticeNow}"`) && words(hosting).includes("Two things we need from you") && !words(hosting).includes("our team may look at your ID picture at Stripe") && !hosting.includes('name="hostAgreement"') && /By pressing "Save" you agree to the\s+Host Agreement\s+and the\s+Identity Check Notice\s*\./.test(words(hosting)) && hosting.includes(`data-agreement="host-agreement@${hostNow}"`) && hosting.includes(`href="/host-agreement?version=${hostNow}"`) && hosting.includes(`/identity-notice?version=${noticeNow}`));
      // The app pauses a host at the second such report. She must still be able to answer the box, or staff could never look.
      await db.update(schema.user).set({ pausedAt: new Date(), pausedReason: "a check" }).where(eq(schema.user.id, tom.id));
      const boxed = await press("/host", ["data-agreement=", 'name="sellerKind"'], { sellerKind: "private" }, tomJar);
      const stillPaused = (await userOf(tom.id)).pausedAt !== null;
      await db.update(schema.user).set({ pausedAt: null, pausedReason: null }).where(eq(schema.user.id, tom.id));
      check("a paused host can answer the box all the same, and stays paused", noticeOf(boxed.to) === "Thank you. That is saved." && stillPaused, noticeOf(boxed.to));
      check("once she has accepted it, the card has the link again", (await A.holdsIdentityNotice(tom.id, new Date())) && (await A.holdsHostAgreement(tom.id, new Date())) && (await cardOf()).includes(`href="${stripeIdentityUrl(started.stripeSessionId)}"`));

      // "The ID check was done by someone else" (decision 22).
      const people = (await send("/admin/people", { jar: staffJar })).text;
      check('staff\'s page has "The ID check was done by someone else" for this host', people.includes(`name="userId" value="${tom.id}"`) && words(people).includes("The ID check was done by someone else"));
      const unsure = await press("/admin/people", [`name="userId" value="${tom.id}"`, "The ID check was done by someone else"], {}, staffJar);
      check("without the tick nothing is changed", noticeOf(unsure.to) === "Tick the box to set an identity check aside. Nothing was changed." && (await I.identityState(tom.id)).passed && (await profileOf(tom.id)).status === "approved");
      const pressed = await press("/admin/people", [`name="userId" value="${tom.id}"`, "The ID check was done by someone else"], { sure: "on" }, staffJar);
      const state = await I.identityState(tom.id);
      check("with it, the check is set aside and the page is suspended in the same press", noticeOf(pressed.to).startsWith("The identity check is set aside and the profile is suspended.") && (await checksOf(tom.id))[0].status === I.SET_ASIDE && (await profileOf(tom.id)).status === "suspended" && (await P.publicProfile(handle)) === null, noticeOf(pressed.to));
      check("it no longer counts as passed, nor as a used try", !state.passed && state.checkId === null && state.triesLeft === I.IDENTITY_TRIES && !(await I.verifiedAmong([tom.id])).has(tom.id));
      const told = await emailsTo(tom.email, `Your ${APP_NAME} host page has been suspended`);
      check("the host is emailed why: the check was done by someone other than the person customers see", told.length === 1 && told[0].includes("The identity check for this page was done by someone other than the person customers see on its calls."));
      check("both steps are in the admins' record", (await actionsOn(tom.id, "identity check set aside")) === 1 && (await actionsOn(tom.id, "profile suspended")) === 1);
      // Stripe is asked how her checks stand: the check that was set aside is not read again.
      await I.refreshIdentity(tom.id);
      const late = await I.saveIdentityResult(db, started.id, { status: "verified", adult: true, verifiedName: "Tom Manager", checkedAt: new Date() });
      check("the old result does not come back: not when Stripe is asked again, and not from an answer that arrives late", !late && (await checksOf(tom.id))[0].status === I.SET_ASIDE && !(await I.identityState(tom.id)).passed);
      check("staff cannot approve the page while nobody has passed", /has not passed the identity check yet/.test((await refused(P.decideProfile({ userId: tom.id, decision: "approved", by: admin.id, seen: { displayName: "Mia Cooks", about: "" } }))) ?? "") && (await profileOf(tom.id)).status === "suspended");
      // The creator takes the check herself, on the same account.
      // (She agreed to the notice in effect with the box on her Hosting page above, so the form names no notice any
      // more: since 29 December 2026 the line and its field are drawn only for someone who has not agreed. Found by its button.)
      const again = await press("/identity", ["Verify who I am</button>"], {}, tomJar);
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
      check("a page left open from before her own check changes nothing: her check stays passed and her page stays up", /changed while you were looking at it\. Nothing was changed/.test(noticeOf(old.to)) && (await I.identityState(tom.id)).verifiedName === "Mia Creator" && (await profileOf(tom.id)).status === "approved" && (await emailsTo(tom.email, `Your ${APP_NAME} host page has been suspended`)).length === 1, noticeOf(old.to));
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
      check("the second press finds the page suspended already: staff are told that no second email went out", noticeOf(two.to).includes("The page was suspended already, so the host was not emailed again") && !noticeOf(two.to).includes("The host was emailed the reason.") && (await emailsTo(twice.email, `Your ${APP_NAME} host page has been suspended`)).length === 1, noticeOf(two.to).slice(0, 200));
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
      check("nothing on the card is decided, sorted or coloured by the numbers: it still has its one button, and Mia is not paused by one customer", firstCard.includes(STAND_IN_WORDS.buttonByEye) && (await userOf(mia.id)).pausedAt === null);
      // The founder's rule stays as it is: two different customers put the host on hold at once, whatever the numbers are.
      await report(cat, catWithMia.id);
      check("the second customer still puts Mia on hold at once, although three people paid her", (await S.standInReporters(mia.id)) === 2 && (await db.select().from(schema.hostProfiles).where(eq(schema.hostProfiles.userId, mia.id)))[0].onHoldAt !== null && (await userOf(mia.id)).pausedAt === null && (await recordOf(first.reference)).paidBy === 3);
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
      check("the list of profiles waiting for approval is gone, with its sentence about checking the name and its \"Decline\" button", !/waiting for approval/i.test(words(before13.html)) && !words(before13.html).includes("do the name and the handle fit") && !before13.html.includes('value="declined"') && !words(before13.html).includes("Nobody approves a host page.") && readFileSync("docs/admin-handbook.md", "utf8").includes("Nobody approves a host page."));
      check("a live page is listed with \"Suspend\", and without \"Approve\"", words(before13.row).includes("Approved") && before13.row.includes('value="suspended"') && !before13.row.includes('value="approved"'));

      // Staff take her last confirmed account off, through the page's own form.
      const off = await press("/admin/people", [`name="id" value="${tube.id}"`], { sure: "on" }, staffJar);
      check("staff are told that the page comes back by itself when such an account is confirmed, and to suspend it if it must stay down", noticeOf(off.to).includes("The page has no automatically confirmed account left, so it is hidden. It goes live again by itself as soon as an Instagram, YouTube or TikTok account is confirmed automatically: if it must stay down, suspend the page now.") && !/approval/.test(noticeOf(off.to)) && (await profileOf(host.id)).status === "pending", noticeOf(off.to));
      const waiting = await rowOf();
      check("the page that is not live says what is missing, and can be suspended", words(waiting.row).includes("Not live yet") && words(waiting.row).includes("Missing: no Instagram, YouTube or TikTok account is confirmed automatically. It goes live by itself when nothing is missing.") && waiting.row.includes('value="suspended"') && !waiting.row.includes('value="approved"'), words(waiting.row).slice(0, 300));

      // (Until plans/106-sign-in-only.md a person on staff could confirm an account by reading a code in its bio, here
      // on this page. That list and its buttons are gone.)
      const staffPage = words((await rowOf()).html);
      check("staff's page has no list of accounts to check and no button to confirm one", !staffPage.includes("Social media accounts to check") && !staffPage.includes("The code is there: confirm"));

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
    await setSwitches({ memberships: before.memberships, membershipsHosts: before.membershipsHosts, faceCheckOff: before.faceCheckOff });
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
    // (Staff's emails about a hold go to the admins: found by the host's id in their key.)
    for (const id of made) await db.delete(schema.emailOutbox).where(like(schema.emailOutbox.dedupeKey, `hold:${id}:%`));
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
