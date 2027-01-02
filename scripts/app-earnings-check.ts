/**
 * Testing tool: a host's earnings and "Collect earnings" from the phone app
 * (plans/45-phone-apps/16-a-hosts-earnings.md), through the app's two addresses:
 *
 *   GET  /api/app/hosting/earnings
 *   POST /api/app/hosting/earnings/collect
 *
 * What is real and what is pretended:
 *   real       every reading and every press (the app's addresses, and through them the website's
 *              own functions); what Stripe says about a payout account; a payout account opened at
 *              Stripe for one host and left unfinished (test mode; removed at the end). With
 *              --payouts also: one call's hold and charge on a test card, one tip's payment, and
 *              the transfers of collections to the test payout account.
 *   pretended  the founder's approval; most shares (a call's payment marked as charged in our own
 *              record, a tip and a contribution written straight into the database, each with a
 *              made-up charge number); that a day has passed (a share's date is moved back); a
 *              refund request; money owed back; a collection Connect started; a waiting message
 *              from Stripe about a bank dispute; a pause.
 *
 * Collecting moves real test money, so it needs a real test payout account: with --payouts this
 * run's hosts borrow the one of host@test.local, one after the other, and give it back at the end.
 * Without --payouts those parts are skipped, and said to be.
 *
 * It makes its own people (email "appearn-<run>-<name>@example.test") and removes them and what
 * they made at the end; the founder's switches are put back exactly as they were found. What it
 * made at Stripe stays there as test history. Like the other tools of this kind it empties the
 * count of sign-in attempts, so it only runs against a database made for checking (its name must
 * end in "_check"), with the app running on that same database. Stop the always-on helper first:
 * for a few seconds this tool leaves an unhandled dispute message and a transfer with no answer
 * in the database, and the helper would act on both. It needs the Stripe test key.
 *
 * Usage: DATABASE_URL=…/something_check npx tsx scripts/app-earnings-check.ts [--payouts] [--app=http://localhost:3000]
 */
import { config } from "dotenv";
config({ path: ".env.local", quiet: true });

import { randomBytes, randomUUID } from "node:crypto";
import http from "node:http";
import { and, desc, eq, inArray, like, or, sql } from "drizzle-orm";
import { APP_ORIGIN } from "../src/lib/auth-rules";
import { APP_HEADER, SIGN_IN_HEADER } from "../src/lib/app-door/rules";
import type { AppEarnings, AppPart, AppStart, Refusal } from "../src/lib/app-door/types";
import { TERMS_VERSION } from "../src/lib/terms";
import { requireLocalDatabase } from "./local-only";
import { APP_NAME } from "../src/lib/home/app-name";

const BASE = process.argv.find((arg) => arg.startsWith("--app="))?.slice("--app=".length).replace(/\/$/, "") ?? "http://localhost:3000";
const RUN = randomUUID().slice(0, 8);
const RETURN = "https://example.com/return";

let failures = 0;
function check(label: string, ok: boolean, detail: unknown = "") {
  const shown = typeof detail === "string" ? detail : JSON.stringify(detail);
  console.log(`${ok ? "  ok  " : " FAIL "} ${label}${!ok && shown ? `  (${shown.slice(0, 500)})` : ""}`);
  if (!ok) failures++;
}

type Jar = Map<string, string>;
type Reply = { status: number; json: unknown; text: string; headers: http.IncomingHttpHeaders };

/**
 * One request sent exactly as given, with nothing added. (The usual `fetch` of this tool adds a
 * browser-like mark of its own to every request, which a phone app does not send, and which the
 * door rightly refuses.)
 */
function plain(path: string, options: { body?: unknown; headers?: Record<string, string>; jar?: Jar } = {}): Promise<Reply> {
  const url = new URL(path.startsWith("http") ? path : `${BASE}${path}`);
  const payload = options.body !== undefined ? JSON.stringify(options.body) : undefined;
  const headers: Record<string, string> = { ...options.headers };
  if (payload !== undefined) {
    headers["content-type"] = "application/json";
    headers["content-length"] = String(Buffer.byteLength(payload));
  }
  return new Promise((resolve, reject) => {
    const request = http.request(url, { method: payload !== undefined ? "POST" : "GET", headers }, (response) => {
      const chunks: Buffer[] = [];
      response.on("data", (chunk: Buffer) => chunks.push(chunk));
      response.on("end", () => {
        const text = Buffer.concat(chunks).toString("utf8");
        for (const cookie of response.headers["set-cookie"] ?? []) {
          const [pair, ...attributes] = cookie.split(";");
          const at = pair.indexOf("=");
          const name = pair.slice(0, at).trim();
          const value = pair.slice(at + 1);
          if (!value || attributes.some((a) => /^\s*max-age=0\s*$/i.test(a))) options.jar?.delete(name);
          else options.jar?.set(name, value);
        }
        let json: unknown = null;
        try {
          json = JSON.parse(text);
        } catch {
          // not JSON
        }
        resolve({ status: response.statusCode ?? 0, json, text, headers: response.headers });
      });
    });
    request.on("error", reject);
    if (payload !== undefined) request.write(payload);
    request.end();
  });
}
const asCookie = (jar: Jar) => [...jar].map(([name, value]) => `${name}=${value}`).join("; ");
/** Everything the two addresses answered in this run, a refusal too, to be read at the end for what the apps must not have. */
const answered: Array<{ path: string; text: string }> = [];
/** A request the way the phone app sends it: to the door with its sign-in in the app's own header, to the login tool as the kit does. */
async function asApp(path: string, options: { body?: unknown; jar?: Jar } = {}): Promise<Reply> {
  const kept = options.jar?.size ? asCookie(options.jar) : null;
  const headers: Record<string, string> = { [APP_HEADER]: "android 1.0.0" };
  if (path.startsWith("/api/app/")) {
    if (kept) headers[SIGN_IN_HEADER] = kept;
  } else {
    headers["expo-origin"] = APP_ORIGIN;
    if (kept) headers.cookie = kept;
  }
  const reply = await plain(path, { ...options, headers });
  if (path === "/api/app/hosting/earnings" || path === "/api/app/hosting/earnings/collect") answered.push({ path, text: reply.text });
  return reply;
}
/** A request the way a browser on our own site sends it. */
function asBrowser(path: string, options: { body?: unknown; jar?: Jar } = {}): Promise<Reply> {
  const headers: Record<string, string> = { origin: BASE, "sec-fetch-site": "same-origin", "sec-fetch-mode": "cors", "sec-fetch-dest": "empty" };
  if (options.jar?.size) headers.cookie = asCookie(options.jar);
  return plain(path, { ...options, headers });
}
const pause = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));
const refusal = (reply: Reply) => (reply.json as Refusal | null)?.error?.code ?? `no code, status ${reply.status}`;
/** A sentence that came in parts, as one line. A moment left for the phone to write would read as "[2026-12-01T18:30:00.000Z]": on these screens there is none, the server writes each time out. */
const flat = (parts: AppPart[] | null | undefined) => (parts ?? []).map((part) => (typeof part === "string" ? part : "bold" in part ? part.bold : `[${part.time}]`)).join("");
/** As the server writes an amount: with a mark at every thousand (plans/61). */
const money = (cents: number) => `$${String(Math.floor(cents / 100)).replace(/\B(?=(\d{3})+(?!\d))/g, ",")}.${String(cents % 100).padStart(2, "0")}`;

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

async function main() {
  requireLocalDatabase();
  if (!process.env.STRIPE_SECRET_KEY?.startsWith("sk_test_")) throw new Error("This script needs the Stripe test key (sk_test_...) in .env.local: without Stripe there is no earnings box at all.");
  const setting = new URL(process.env.DATABASE_URL ?? "");
  for (const override of ["database", "dbname", "host", "hostaddr", "port", "service"]) {
    if (setting.searchParams.has(override)) throw new Error(`DATABASE_URL must name its database in the address itself, not with "?${override}=".`);
  }
  const { db, schema } = await import("../src/db");
  const [{ name: database }] = (await db.execute(sql`select current_database() as name`)) as unknown as { name: string }[];
  if (!database.endsWith("_check")) throw new Error(`This script empties the attempt limits, so it only runs against a database made for checking (a name ending in "_check"), not "${database}".`);
  const up = await asBrowser("/login").catch(() => null);
  if (!up || up.status !== 200) throw new Error(`The app is not running at ${BASE}. Start it first.`);
  await db.delete(schema.rateLimit);
  const { stripe } = await import("../src/lib/payments/stripe");
  const { setSwitches, switches } = await import("../src/lib/safety/switches");
  const { createPaymentForCall, startHold, syncHold } = await import("../src/lib/payments/hold");
  const { capturePayment, currentSplit } = await import("../src/lib/payments/actions");
  const { COLLECT_REFUSALS, collectWords, earningsRuleLines, EARNINGS_WORDS, lastCollectionWords } = await import("../src/lib/payments/earnings-words");
  // The sentences of the earnings box moved into their areas (plans/171, piece 3i). This check still asks by the
  // names it always used: each is read here from where the sentence stands now, in English.
  const { EARNINGS_BOX_WORDS, EARNINGS_TERMS } = await import("../src/lib/payments/earnings-box-words");
  const { EARNINGS_REFUSALS } = await import("../src/lib/payments/collect-refusals");
  const { EARNINGS_IN_ENGLISH } = await import("../src/lib/payments/earnings-lines");
  const { HOSTING_FRAME_WORDS } = await import("../src/lib/home/hosting-frame-words");
  const { GETTING_PAID_WORDS } = await import("../src/lib/home/getting-paid-words");
  const W = {
    ...EARNINGS_WORDS,
    // The name of the fold the rules stand behind is the area "payouts"'s (plans/171, piece 3h): a sentence stands once.
    feesFold: GETTING_PAID_WORDS.feesFold,
    title: HOSTING_FRAME_WORDS.app.earnings,
    toPayouts: HOSTING_FRAME_WORDS.app.payouts,
    statement: EARNINGS_BOX_WORDS.statement,
    tooLittle: EARNINGS_TERMS.tooLittle,
    payoutNotReadyApp: EARNINGS_TERMS.payoutNotReadyApp,
    request: EARNINGS_TERMS.reasons.request,
    beingSent: EARNINGS_TERMS.reasons.beingSent,
    // How long until the money is in her bank (plans/209, part A): a host whose first payment is not 14 days old reads the sentence for a very first payment.
    afterHome: EARNINGS_TERMS.afterHome.first,
    afterAbroad: EARNINGS_TERMS.afterAbroad.first,
    acceptedApp: EARNINGS_TERMS.acceptedApp,
    notConfirmedApp: EARNINGS_TERMS.notConfirmedApp,
    notNow: EARNINGS_REFUSALS.notNow,
    // What follows a refusal's own sentence, with the space before it.
    nothingSent: EARNINGS_IN_ENGLISH.refused(""),
  };
  const { PAYOUT_WORDS } = await import("../src/lib/payments/payout-words");
  const { STARTED_BY_CONNECT } = await import("../src/lib/payments/uncollected-words");
  const { refreshPayoutsReady } = await import("../src/lib/payments/hosts");
  const { whenFor } = await import("../src/lib/booking/emails");
  /** A moment as the server writes it on these screens: for the time zone saved on the host's account (every person of this run has New York), in the emails' words (plans/58-one-time-zone-on-a-screen.md). */
  const when = (moment: Date) => whenFor({ timeZone: "America/New_York" }, moment);
  const withPayouts = process.argv.includes("--payouts");
  const debts = schema.hostDebts;
  const pays = schema.contributionPayments;

  // The switches' row exactly as it is found (or no row at all): that is what is put back.
  const [rowBefore] = await db.select().from(schema.siteSwitches).where(eq(schema.siteSwitches.id, 1));
  const before = await switches();
  const switchesBack = async () => {
    if (!rowBefore) await db.delete(schema.siteSwitches).where(eq(schema.siteSwitches.id, 1));
    else await db.insert(schema.siteSwitches).values(rowBefore).onConflictDoUpdate({ target: schema.siteSwitches.id, set: rowBefore });
  };
  // Is the app at BASE really working on this same database? A switch is turned here, the app is asked whether it
  // sees it, and the row is put back. Nobody is signed up before this has passed.
  {
    let sees = false;
    try {
      await setSwitches({ appOldestVersion: "9000.0.0" });
      const high = await asApp("/api/app/start");
      await setSwitches({ appOldestVersion: "" });
      const none = await asApp("/api/app/start");
      sees = high.status === 200 && none.status === 200 && (high.json as AppStart | null)?.updateNeeded === true && (none.json as AppStart | null)?.updateNeeded === false;
    } finally {
      await switchesBack();
    }
    if (!sees) throw new Error(`The app at ${BASE} does not see changes made in the database "${database}". It is running against another database; nothing was changed there.`);
  }

  const now = new Date();
  const made: string[] = [];
  type Person = { id: string; name: string; email: string; jar: Jar };
  /** Signs up the app's way, confirms the email in a browser, finishes "18 and terms" (pretended), and signs in the app's way. */
  async function newPerson(name: string): Promise<Person> {
    await db.delete(schema.rateLimit);
    const person = { name: `Earncheck ${name} ${RUN}`, email: `appearn-${RUN}-${name}@example.test`, password: randomBytes(12).toString("base64url"), jar: new Map() as Jar };
    await asApp("/api/auth/sign-up/email", { body: { name: person.name, email: person.email, password: person.password, callbackURL: `${BASE}/welcome` } });
    let link = "";
    for (let i = 0; i < 25 && !link; i++) {
      const found = await db.select().from(schema.emailOutbox).where(and(eq(schema.emailOutbox.to, person.email), like(schema.emailOutbox.subject, "%Confirm your email%"))).orderBy(desc(schema.emailOutbox.createdAt));
      link = found[0]?.body.match(/https?:\/\/\S+/)?.[0] ?? "";
      if (!link) await pause(200);
    }
    if (!link) throw new Error(`No confirmation email for ${person.email}`);
    await asBrowser(link, { jar: new Map() });
    const [row] = await db.select().from(schema.user).where(eq(schema.user.email, person.email));
    made.push(row.id);
    await db.update(schema.user).set({ adultConfirmedAt: now, termsAcceptedAt: now, termsVersion: TERMS_VERSION, timeZone: "America/New_York" }).where(eq(schema.user.id, row.id));
    const signIn = await asApp("/api/auth/sign-in/email", { body: { email: person.email, password: person.password }, jar: person.jar });
    if (signIn.status !== 200) throw new Error(`Could not sign in ${person.email} the app's way: ${signIn.status}`);
    return { id: row.id, name: person.name, email: person.email, jar: person.jar };
  }

  const EARN = "/api/app/hosting/earnings";
  const get = (who: Person | null) => asApp(EARN, { jar: who?.jar });
  const read = async (who: Person): Promise<AppEarnings> => {
    const reply = await get(who);
    if (reply.status !== 200) throw new Error(`The earnings of ${who.name} could not be read: ${reply.status} ${reply.text.slice(0, 200)}`);
    return reply.json as AppEarnings;
  };
  const press = (who: Person | null, collectionId: unknown) => asApp(`${EARN}/collect`, { jar: who?.jar, body: { collectionId } });
  /** What a press answered: the sentence, or "refused: " and the refusal's sentence. */
  const said = (reply: Reply) => (reply.status === 200 ? ((reply.json as { said?: string } | null)?.said ?? "no sentence") : `refused: ${(reply.json as Refusal | null)?.error?.message ?? reply.status}`);
  const lines = (page: AppEarnings) => (page.box?.waiting?.lines ?? []).map((line) => flat(line.words));
  const collectionsOf = (who: Person) => db.select().from(schema.collections).where(eq(schema.collections.hostId, who.id));
  const paymentOf = async (id: string) => (await db.select().from(schema.payments).where(eq(schema.payments.id, id)))[0];
  const settingsOf = async (who: Person) => (await db.select().from(schema.hostSettings).where(eq(schema.hostSettings.userId, who.id)))[0];

  /** Pretended: the person is a host whose profile is approved. */
  async function asHost(person: Person, name: string, country = "US") {
    await db.insert(schema.hostProfiles).values({ userId: person.id, handle: `ae${RUN}${name}`, handleKey: `ae${RUN}${name}`, displayName: `${name} Earns ${RUN}`, pricePer15Cents: 2000, status: "approved", usConfirmedAt: now, country });
    await db.insert(schema.hostSettings).values({ userId: person.id }).onConflictDoNothing();
  }
  let accounts = 0;
  /** Pretended: a payout account under a number Stripe does not know, with what Connect "last knew" about it. Stripe cannot be asked about it, so every reading says so. */
  const unknownAccount = (person: Person, ready: boolean) => db.update(schema.hostSettings).set({ stripeAccountId: `acct_appearn${RUN}${++accounts}`, payoutsReady: ready }).where(eq(schema.hostSettings.userId, person.id));

  let calls = 0;
  /**
   * Pretended: a 10-minute call these two had some days ago, with its own payment marked as charged in our record only
   * (a made-up charge number: no money moved). `share` is the host's share of it, `readyAt` when it can be collected.
   */
  async function callShare(host: Person, customer: Person, options: { share?: number; readyAt?: Date } = {}) {
    const startsAt = new Date(Math.floor((now.getTime() - 3 * DAY) / 1000) * 1000 - ++calls * HOUR);
    const endsAt = new Date(startsAt.getTime() + 10 * MINUTE);
    const call = await db.transaction(async (tx) => {
      const [row] = await tx.insert(schema.calls).values({ hostId: host.id, customerId: customer.id, startsAt, endsAt, roomName: `appearn-${randomUUID()}`, pricePer15Cents: 2000, closedAt: new Date(endsAt.getTime() + MINUTE) }).returning();
      await createPaymentForCall(tx, row);
      return row;
    });
    const [payment] = await db.select().from(schema.payments).where(eq(schema.payments.callId, call.id));
    const share = options.share ?? 1238;
    await db
      .update(schema.payments)
      .set({ status: "charged", heldAt: startsAt, chargedCents: share + 95, chargeReason: "attendance", chargedAt: new Date(endsAt.getTime() + 5 * MINUTE), originalFeeCents: 95, originalHostShareCents: share, stripeChargeId: `ch_appearn${randomUUID().replace(/-/g, "")}`, transferStatus: "due", transferDueAt: options.readyAt ?? new Date(now.getTime() - HOUR) })
      .where(eq(schema.payments.id, payment.id));
    return { call, paymentId: payment.id };
  }
  /** Pretended: a free call these two had, with nothing to pay: the call a tip is given for. */
  async function freeCall(host: Person, customer: Person): Promise<string> {
    const startsAt = new Date(Math.floor((now.getTime() - 2 * DAY) / 1000) * 1000 - ++calls * HOUR);
    const endsAt = new Date(startsAt.getTime() + 30 * MINUTE);
    const [call] = await db.insert(schema.calls).values({ hostId: host.id, customerId: customer.id, startsAt, endsAt, roomName: `appearn-${randomUUID()}`, pricePer15Cents: 0, closedAt: new Date(endsAt.getTime() + MINUTE) }).returning();
    await db.insert(schema.bookings).values({ hostId: host.id, customerId: customer.id, startsAt, endsAt, lengthMinutes: 30, breakMinutes: 5, pricePer15Cents: 0, totalCents: 0, freeCancelMinutes: 0, stage: "accepted", requestKey: randomUUID(), callId: call.id });
    for (const who of [host.id, customer.id]) {
      const event = (type: string, minutes: number) => ({ provider: "livekit", providerEventId: `EV_${randomUUID()}`, callId: call.id, type, roomSessionId: "RM_appearn", participantIdentity: who, participantSessionId: `PA_${who.slice(-6)}_${call.id.slice(0, 6)}`, providerTime: new Date(startsAt.getTime() + minutes * MINUTE), payload: "{}" });
      await db.insert(schema.attendanceEvents).values([event("participant_joined", 0), event("participant_left", 20)]);
    }
    return call.id;
  }
  /**
   * Pretended: money that the app only ever calls "other earnings", written straight into the database with a
   * made-up charge number: a tip for a call, or a contribution to a project with this name. `share` is the host's
   * share (at least $5.00), `readyAt` when it can be collected.
   */
  async function otherShare(host: Person, giver: Person, what: { tipFor: string } | { project: string }, options: { share: number; readyAt: Date }) {
    const takenAt = new Date(now.getTime() - 8 * DAY - ++calls * MINUTE);
    const amount = options.share + 46;
    const ended = { hostId: host.id, contributorId: giver.id, amountCents: amount, status: "ended", endedAt: takenAt, endedHow: "paid", requestKey: randomUUID() };
    let contributionId: string;
    if ("tipFor" in what) {
      [{ id: contributionId }] = await db.insert(schema.contributions).values({ ...ended, kind: "tip", callId: what.tipFor, tipCents: options.share }).returning({ id: schema.contributions.id });
    } else {
      const [project] = await db.insert(schema.projects).values({ hostId: host.id, name: what.project, startedAt: takenAt }).returning({ id: schema.projects.id });
      [{ id: contributionId }] = await db.insert(schema.contributions).values({ ...ended, kind: "once", projectId: project.id }).returning({ id: schema.contributions.id });
    }
    const charge = `ch_appearn${randomUUID().replace(/-/g, "")}`;
    const [payment] = await db.insert(pays).values({ contributionId, number: 1, originKey: `appearn-${randomUUID()}`, amountCents: amount, feePercentBps: 0, feeFixedCents: 0, feeForeignCardBps: 0, stripeChargeId: charge, status: "taken", takenAt, takenCents: amount }).returning({ id: pays.id });
    const [share] = await db
      .insert(schema.payments)
      .values({ kind: "contribution", contributionPaymentId: payment.id, coversFrom: takenAt, coversUntil: takenAt, pricePer15Cents: 0, bookedCents: amount, feePercentBps: 0, feeFixedCents: 0, feeForeignCardBps: 0, status: "charged", chargedCents: amount, chargedAt: takenAt, originalFeeCents: 46, originalHostShareCents: options.share, stripeChargeId: charge, transferStatus: "due", transferDueAt: options.readyAt })
      .returning({ id: schema.payments.id });
    return { paymentId: share.id, contributionPaymentId: payment.id };
  }
  /** Pretended: money owed back for this share after a refund by Connect, as it stands in `status`. */
  async function owedBack(host: Person, paymentId: string, status: "settled" | "cancelled") {
    const [refund] = await db.insert(schema.refunds).values({ paymentId, amountCents: 100, decidedBy: host.id, decidedAs: "host", status: "done", finishedAt: now, debtLookedAt: now }).returning({ id: schema.refunds.id });
    await db.insert(debts).values({ refundId: refund.id, paymentId, hostId: host.id, stripeTransferId: `tr_appearn${randomUUID().replace(/-/g, "")}`, amountCents: 100, status, toldAt: now, ...(status === "settled" ? { settledAt: now, repaidCents: 100 } : { cancelledAt: now }) });
  }
  const soon = new Date(now.getTime() + 2 * DAY);
  const earlier = new Date(now.getTime() - HOUR);

  // The seeded host's test payout account, which this run's hosts borrow for the parts that move test money.
  const [seeded] = await db.select().from(schema.user).where(eq(schema.user.email, "host@test.local"));
  /** If an earlier run stopped while one of its hosts held the test payout account, the seeded host gets it back first. */
  async function payoutAccountBack() {
    const [holder] = await db
      .select({ userId: schema.hostSettings.userId, stripeAccountId: schema.hostSettings.stripeAccountId })
      .from(schema.hostSettings)
      .innerJoin(schema.user, eq(schema.user.id, schema.hostSettings.userId))
      // (Not a made-up number of this tool's, and not an account one of its hosts opened for herself at Stripe and never finished: the lent one is ready.)
      .where(and(like(schema.user.email, "appearn-%"), like(schema.hostSettings.stripeAccountId, "acct_%"), sql`${schema.hostSettings.stripeAccountId} not like 'acct_appearn%'`, eq(schema.hostSettings.payoutsReady, true)));
    if (!holder || !seeded) return;
    const [theirs] = await db.select({ stripeAccountId: schema.hostSettings.stripeAccountId }).from(schema.hostSettings).where(eq(schema.hostSettings.userId, seeded.id));
    // Only when the seeded host has none: then the one found is the one that was lent.
    if (theirs?.stripeAccountId) return;
    await db.transaction(async (tx) => {
      await tx.update(schema.hostSettings).set({ stripeAccountId: null, payoutsReady: false }).where(eq(schema.hostSettings.userId, holder.userId));
      await tx.update(schema.hostSettings).set({ stripeAccountId: holder.stripeAccountId, payoutsReady: true }).where(eq(schema.hostSettings.userId, seeded.id));
    });
    console.log("   (the test payout account was given back to host@test.local)");
  }
  await payoutAccountBack();
  const [seededSettings] = seeded ? await db.select().from(schema.hostSettings).where(eq(schema.hostSettings.userId, seeded.id)) : [];
  const testAccount = seededSettings?.stripeAccountId ?? null;
  let holder: string | null = seeded?.id ?? null;
  /** One payout account belongs to one host at a time: the next host takes over the test account. */
  async function lend(toWhom: string) {
    if (!testAccount || !holder) throw new Error("There is no test payout account to lend.");
    const from = holder;
    await db.transaction(async (tx) => {
      await tx.update(schema.hostSettings).set({ stripeAccountId: null, payoutsReady: false }).where(eq(schema.hostSettings.userId, from));
      await tx.update(schema.hostSettings).set({ stripeAccountId: testAccount, payoutsReady: true }).where(eq(schema.hostSettings.userId, toWhom));
    });
    holder = toWhom;
  }
  /** The payout accounts this run opened at Stripe itself (test mode), to be removed there at the end. */
  const opened: string[] = [];
  const messageIds: string[] = [];
  const hidden: string[] = [];

  try {
    const maya = await newPerson("maya"); // the host with a call, a tip and a contribution
    const sam = await newPerson("sam"); // a customer, and no host
    const gil = await newPerson("gil"); // gives tips and contributions
    const nora = await newPerson("nora"); // a host with nothing, then with 25 cents
    const hana = await newPerson("hana"); // a host whose payout account Stripe has not finished
    const priya = await newPerson("priya"); // a host who presses while a dispute message waits
    const olga = await newPerson("olga"); // a host abroad; later paused
    const dana = await newPerson("dana"); // a host with money owed back
    const tia = await newPerson("tia"); // a host who earned only tips
    for (const [person, name] of [[maya, "maya"], [nora, "nora"], [hana, "hana"], [priya, "priya"], [dana, "dana"], [tia, "tia"]] as const) await asHost(person, name);
    // (Hungary: since plans/189 the one country abroad that is paid Connect's way, in US dollars.)
    await asHost(olga, "olga", "HU");
    // Nothing a giver is called may be in any answer.
    hidden.push(gil.name, sam.name);

    // ----------------------------------------------------------------------
    console.log("\n1. Who may read, and a host with no payout account");
    check("nobody signed in is refused at both addresses", refusal(await get(null)) === "not_signed_in" && refusal(await press(null, randomUUID())) === "not_signed_in");
    const first = await read(nora);
    check("a host with no payout account: no earnings box, the payout screen's own sentence, and the way to that screen", first.box === null && first.none === PAYOUT_WORDS.notStarted && first.toPayouts === W.toPayouts && first.lastKnown === null && first.title === W.title, first);
    check("the answer has these parts and no other", Object.keys(first).sort().join(",") === "box,lastKnown,none,statement,title,toPayouts");
    const noAccount = await press(nora, randomUUID());
    check("her press is refused in the website's words, and nothing was sent", said(noAccount) === `refused: ${COLLECT_REFUSALS.payout}${W.nothingSent}` && refusal(noAccount) === "not_valid" && (await collectionsOf(nora)).length === 0, said(noAccount));
    const customer = await read(sam);
    check("someone who is no host reads the sentence for that, with no way to the payout screen and no line about a statement", customer.box === null && customer.none === PAYOUT_WORDS.needsProfile && customer.toPayouts === null && customer.statement === null, customer);
    check("a number that is not one, and no number at all: the door's plain refusal", said(await press(nora, "not-a-number")) === "refused: That could not be used. Please try again." && said(await press(nora, undefined)) === "refused: That could not be used. Please try again." && said(await press(nora, { id: 1 })) === "refused: That could not be used. Please try again.");

    // ----------------------------------------------------------------------
    console.log("\n2. Reading: what is ready, what is not, and why (a payout account Stripe cannot be asked about)");
    await unknownAccount(nora, true);
    const empty = await read(nora);
    check("nothing earned: \"Ready to collect: $0.00\" with no caption, no reason, no button, nothing waiting, no last collection, nothing owed back", flat(empty.box?.ready) === "Ready to collect: $0.00" && empty.box?.why === null && empty.box.collect === null && empty.box.waiting === null && empty.box.last === null && empty.box.owed === null && empty.none === null && empty.toPayouts === W.toPayouts, empty.box);
    check("Stripe could not be asked about this account, and the screen says that it shows what was last known", empty.lastKnown === PAYOUT_WORDS.lastKnown);
    check("the box has these parts and no other; the rules are the website's short lines, and Stripe paying her bank is said under it", Object.keys(empty.box ?? {}).sort().join(",") === "after,collect,disputes,last,owed,ready,readyFrom,readyLines,rules,rulesFold,waiting,why" && empty.box?.disputes === null && empty.box?.rules.join("|") === [...earningsRuleLines(), W.afterHome].join("|") && empty.box.rulesFold === W.feesFold && empty.box.after === "");
    const quarter = await callShare(nora, sam, { share: 25 });
    const small = await read(nora);
    check("exactly 25 cents ready: said as not more than the charge, and no button", flat(small.box?.ready) === "Ready to collect: $0.25 (from 1 call)" && flat(small.box?.why) === W.tooLittle && small.box?.collect === null, small.box);

    const waitingCall = await callShare(maya, sam, { readyAt: soon });
    await unknownAccount(maya, true);
    const notYet = await read(maya);
    check("a call's share that is not ready yet: one line with its start, its amount and \"ready on\" its day, and the call's number to open its results", lines(notYet).join(" | ") === `Call on ${when(waitingCall.call.startsAt)}, $12.38: ready on ${when(soon)}` && notYet.box?.waiting?.lines[0].callId === waitingCall.call.id && flat(notYet.box.waiting.words) === "Not ready yet: $12.38" && flat(notYet.box.ready) === "Ready to collect: $0.00", lines(notYet));
    check("the amounts and times travel as the app's sentence parts: a stressed total and plain words, each time written out for her account's time zone and none left for the phone to write (plans/58-one-time-zone-on-a-screen.md)", JSON.stringify(notYet.box?.waiting?.words) === JSON.stringify([{ bold: "Not ready yet: $12.38" }]) && JSON.stringify(notYet.box?.waiting?.lines[0].words) === JSON.stringify(["Call on ", when(waitingCall.call.startsAt), ", $12.38: ", "ready on ", when(soon)]) && /\b(EST|EDT)$/.test(when(soon)) && !JSON.stringify(notYet).includes('"time":'));
    await db.insert(schema.refundRequests).values({ callId: waitingCall.call.id, customerId: sam.id, reason: "other", askedAt: now });
    check("with a refund request she has not answered: the line says so", lines(await read(maya))[0]?.endsWith(`, $12.38: ${W.request}`), lines(await read(maya)));
    await db.delete(schema.refundRequests).where(eq(schema.refundRequests.callId, waitingCall.call.id));

    const readyCall = await callShare(maya, sam);
    const readyNow = await read(maya);
    check("a share that is ready: the caption counts the call, and the two amounts beside the button are the website's", flat(readyNow.box?.ready) === "Ready to collect: $12.38 (from 1 call)" && readyNow.box?.why === null && readyNow.box.collect?.words === collectWords({ ready: "$12.38", charge: "$0.25", sent: "$12.13", abroad: false }), readyNow.box?.collect);
    check("the button comes with its number, its words, the website's question with its two answers (plans/186), and the sentence for a press with no answer", /^[0-9a-f-]{36}$/.test(readyNow.box?.collect?.id ?? "") && readyNow.box?.collect?.button === "Collect earnings" && readyNow.box.collect.sure === "Collect $12.13?" && readyNow.box.collect.yes === "Yes, collect" && readyNow.box.collect.no === "Cancel" && readyNow.box.collect.notKnown === W.notConfirmedApp, readyNow.box?.collect);
    check("each reading draws a new number", (await read(maya)).box?.collect?.id !== readyNow.box?.collect?.id);
    // For the box on her home screen (plans/186): the same sentence cut around what it is from, and the lines of what is ready.
    check("the ready sentence comes cut around \"1 call\" as well, for the link on her home screen", JSON.stringify(readyNow.box?.readyFrom) === JSON.stringify({ stressed: "Ready to collect: $12.38", before: " (from ", things: "1 call", after: ")" }), readyNow.box?.readyFrom);
    check("what is ready, line by line: the call with its start, her share, and the call's number to open its screen", readyNow.box?.readyLines?.length === 1 && flat(readyNow.box.readyLines[0].what) === `Call on ${when(readyCall.call.startsAt)}` && readyNow.box.readyLines[0].share === "$12.38" && readyNow.box.readyLines[0].callId === readyCall.call.id, readyNow.box?.readyLines);
    check("with nothing ready: the amount alone, nothing to open, and no line", JSON.stringify(empty.box?.readyFrom) === JSON.stringify({ stressed: "Ready to collect: $0.00", before: "", things: "", after: "" }) && empty.box?.readyLines?.length === 0, empty.box?.readyFrom);
    check("reading wrote nothing down: no collection, and no note about the payout account", (await collectionsOf(maya)).length === 0 && (await settingsOf(maya)).payoutsCheckedAt === null);

    {
      await unknownAccount(olga, true);
      await callShare(olga, sam);
      const abroad = await read(olga);
      check("a host abroad reads the sentences for abroad: the second paragraph of rules, the ending beside the button, and Stripe turning dollars into her own money", abroad.box?.rules.join("|") === [...earningsRuleLines(), W.rulesAbroad].join("|") && abroad.box.collect?.words === collectWords({ ready: "$12.38", charge: "$0.25", sent: "$12.13", abroad: true }) && abroad.box.after === W.afterAbroad, abroad.box);
    }

    // ----------------------------------------------------------------------
    console.log("\n3. Other earnings: counted in, and never named");
    const tipCall = await freeCall(maya, gil);
    hidden.push(tipCall, "Garden Diary");
    const tip = await otherShare(maya, gil, { tipFor: tipCall }, { share: 500, readyAt: earlier });
    const contribution = await otherShare(maya, gil, { project: `Maya's Garden Diary ${RUN}` }, { share: 1878, readyAt: soon });
    hidden.push(tip.paymentId, tip.contributionPaymentId, contribution.paymentId, contribution.contributionPaymentId, readyCall.paymentId, waitingCall.paymentId, quarter.paymentId);
    const mixed = await read(maya);
    check("a tip ready, a contribution waiting and her calls: both totals count them", flat(mixed.box?.ready) === "Ready to collect: $17.38 (from 1 call and other earnings)" && flat(mixed.box?.waiting?.words) === "Not ready yet: $31.16", `${flat(mixed.box?.ready)} / ${flat(mixed.box?.waiting?.words)}`);
    check("what waits has the call's line and then one line \"Other earnings\" with its amount, always \"not ready yet\", with no day and nothing to open", lines(mixed).length === 2 && lines(mixed)[1] === "Other earnings, $18.78: not ready yet" && mixed.box?.waiting?.lines[1].callId === null && JSON.stringify(mixed.box.waiting.lines[1].words) === JSON.stringify(["Other earnings, $18.78: not ready yet"]), lines(mixed));
    check("what is ready lists the call and then one line \"Other earnings\" with the tip's amount alone and nothing to open", mixed.box?.readyFrom?.things === "1 call and other earnings" && mixed.box.readyLines?.length === 2 && flat(mixed.box.readyLines[0].what) === `Call on ${when(readyCall.call.startsAt)}` && mixed.box.readyLines[0].share === "$12.38" && mixed.box.readyLines[0].callId === readyCall.call.id && flat(mixed.box.readyLines[1].what) === "Other earnings" && mixed.box.readyLines[1].share === "$5.00" && mixed.box.readyLines[1].callId === null, mixed.box?.readyLines);
    check("the amount beside the button counts everything that is ready: one collection sends it all", mixed.box?.collect?.words === collectWords({ ready: "$17.38", charge: "$0.25", sent: "$17.13", abroad: false }), mixed.box?.collect?.words);
    await unknownAccount(tia, true);
    const onlyTip = await otherShare(tia, gil, { tipFor: await freeCall(tia, gil) }, { share: 700, readyAt: earlier });
    hidden.push(onlyTip.paymentId, onlyTip.contributionPaymentId);
    const tips = await read(tia);
    check("a host who earned only tips: \"(from other earnings)\", the true amount, and the button", flat(tips.box?.ready) === "Ready to collect: $7.00 (from other earnings)" && tips.box?.collect?.words === collectWords({ ready: "$7.00", charge: "$0.25", sent: "$6.75", abroad: false }) && tips.box.waiting === null, tips.box);
    check("the line about the yearly statement is the same for a host with only calls and a host with only tips", tips.statement === W.statement && small.statement === W.statement && mixed.statement === W.statement);
    const statementGet = await asApp("/api/app/hosting/statement", { jar: maya.jar });
    const statementPost = await asApp("/api/app/hosting/statement", { jar: maya.jar, body: {} });
    const statementOwn = await asApp("/api/app/hosting/earnings/statement", { jar: maya.jar });
    check("no address of the app answers with a statement", [statementGet, statementPost, statementOwn].every((reply) => reply.status === 404 || reply.status === 405), `${statementGet.status} ${statementPost.status} ${statementOwn.status}`);

    // ----------------------------------------------------------------------
    console.log("\n4. Money owed back: the list of part 16b, only about a call or a member's time (its own check is app-owed-check)");
    await unknownAccount(dana, true);
    const danaCall = await callShare(dana, sam, { readyAt: soon });
    const danaTip = await otherShare(dana, gil, { tipFor: await freeCall(dana, gil) }, { share: 500, readyAt: soon });
    hidden.push(danaCall.paymentId, danaTip.paymentId, danaTip.contributionPaymentId);
    check("none: no list", (await read(dana)).box?.owed === null);
    await owedBack(dana, danaTip.paymentId, "settled");
    check("only for a tip: no list", (await read(dana)).box?.owed === null);
    await owedBack(dana, danaCall.paymentId, "cancelled");
    check("for a call, and called off before anything was taken: no list, as the website's list has no entry", (await read(dana)).box?.owed === null);
    await owedBack(dana, danaCall.paymentId, "settled");
    const owes = (await read(dana)).box?.owed;
    check("for a call: the website's heading and one entry, in the website's sentence, with the words of the way to its screen", owes?.title === "Money I owe back, or that was taken back" && owes.entries.length === 1 && flat(owes.entries[0].words) === `$1.00 was settled with ${APP_NAME} outside the app. Nothing more is owed for it.` && owes.entries[0].read === "Read about this", owes);
    check("the list has these parts and no other: no count and no sum", Object.keys(owes ?? {}).sort().join(",") === "entries,title" && Object.keys(owes?.entries[0] ?? {}).sort().join(",") === "id,read,words");
    for (let i = 0; i < 10; i++) await owedBack(dana, danaTip.paymentId, "settled");
    const still = (await read(dana)).box?.owed;
    check("ten newer entries about tips are settled after it: the call's entry is still there, alone", still?.entries.length === 1 && still.entries[0].id === owes?.entries[0].id, still);

    // ----------------------------------------------------------------------
    console.log(`\n5. A collection ${APP_NAME} started, with a share still being checked (written into the database)`);
    {
      const checking = await callShare(tia, sam);
      hidden.push(checking.paymentId);
      const collectionId = randomUUID();
      const acceptedAt = new Date(now.getTime() - 2 * HOUR);
      await db.insert(schema.collections).values({ id: collectionId, hostId: tia.id, startedBy: null, acceptedAt });
      // A transfer that was written down and has no answer: to a payout account and from a charge that do not exist, so nothing can move.
      const [operation] = await db.insert(schema.moneyOperations).values({ paymentId: checking.paymentId, kind: "transfer", label: `transfer:${checking.paymentId}:appearn-${RUN}`, params: JSON.stringify({ amountCents: 1213, payoutFeeCents: 25, destination: "acct_appearn_not_real", group: checking.call.id }), status: "started" }).returning({ id: schema.moneyOperations.id });
      await db.insert(schema.collectionItems).values({ collectionId, paymentId: checking.paymentId, operationId: operation.id, amountCents: 1213, payoutFeeCents: 25 });
      const started = await read(tia);
      const last = flat(started.box?.last);
      check("her last collection carries Connect's sentence, says what is being checked, and not \"You do not need to press again\"", last.includes("Nothing is confirmed as sent yet. $12.13 is being checked.") && last.includes(STARTED_BY_CONNECT) && !last.includes("You do not need to press again") && last.startsWith(`My last collection, on ${when(acceptedAt)}: `), last);
      check("the share reads as being checked with Stripe, and is not counted as ready", lines(started).join(" | ") === `Call on ${when(checking.call.startsAt)}, $12.38: ${W.beingSent}` && flat(started.box?.ready) === "Ready to collect: $7.00 (from other earnings)", lines(started));
      // (No 24 hours between two collections any more: the founder, 28 December 2026.)
      check("two hours after it, the money that is ready has its button and no reason, and nothing says \"collect again\"", started.box?.why === null && started.box?.collect != null && !/collect again/i.test(JSON.stringify(started.box)), flat(started.box?.why));
      // Taken away again at once, so that nothing of it is left for the helper.
      await db.delete(schema.collectionItems).where(eq(schema.collectionItems.collectionId, collectionId));
      await db.delete(schema.moneyOperations).where(eq(schema.moneyOperations.id, operation.id));
      await db.delete(schema.collections).where(eq(schema.collections.id, collectionId));
    }

    // ----------------------------------------------------------------------
    console.log("\n6. A payout account Stripe has not finished checking (opened at Stripe in test mode)");
    {
      await callShare(hana, sam);
      const start = await asApp("/api/app/hosting/payouts/start", { jar: hana.jar, body: {} });
      const account = (await settingsOf(hana)).stripeAccountId;
      if (account) opened.push(account);
      check("(the payout setup was begun for her at Stripe, and left unfinished)", start.status === 200 && Boolean(account?.startsWith("acct_")), `${start.status}`);
      const noted = (await settingsOf(hana)).payoutsCheckedAt;
      const unfinished = await read(hana);
      check("Stripe was asked and says not ready: her money is shown, the reason is the payout account, and the way to its screen is offered", unfinished.lastKnown === null && flat(unfinished.box?.ready) === "Ready to collect: $12.38 (from 1 call)" && flat(unfinished.box?.why) === W.payoutNotReadyApp && unfinished.toPayouts === W.toPayouts && unfinished.box?.collect === null && unfinished.box.rules.length === 0, unfinished);
      check("the app's sentence does not say \"(see above)\"", !flat(unfinished.box?.why).includes("see above"));
      const after = await settingsOf(hana);
      check("asking Stripe for the reading wrote nothing down", (after.payoutsCheckedAt?.getTime() ?? null) === (noted?.getTime() ?? null) && after.payoutsReady === false);
      const refused = await press(hana, randomUUID());
      check("a press is refused in the website's words, and nothing was sent", said(refused) === `refused: ${COLLECT_REFUSALS.payout}${W.nothingSent}` && (await collectionsOf(hana)).length === 0, said(refused));
    }

    // ----------------------------------------------------------------------
    if (!withPayouts) {
      console.log("\n7 to 10. SKIPPED: collecting moves real test money and needs a real test payout account. Run with --payouts.");
    } else if (!seeded || !testAccount || !(await refreshPayoutsReady(seeded.id).catch(() => false))) {
      check("the test host's payout account is ready", false, "Set up payouts for host@test.local on the Hosting page first.");
    } else {
      console.log("\n7. Refusals of a press (the test payout account, lent to each host in turn)");
      await lend(nora.id);
      const tooLittle = await press(nora, randomUUID());
      check("exactly 25 cents ready: the press is refused as not more than the charge", said(tooLittle) === `refused: ${COLLECT_REFUSALS.tooLittle}${W.nothingSent}`, said(tooLittle));
      await db.update(schema.payments).set({ transferDueAt: soon }).where(eq(schema.payments.id, quarter.paymentId));
      const nothing = await press(nora, randomUUID());
      const noraNow = await read(nora);
      check("nothing ready: the press is refused as that; Stripe was asked for the reading and the account is ready", said(nothing) === `refused: ${COLLECT_REFUSALS.nothing}${W.nothingSent}` && noraNow.lastKnown === null && noraNow.box?.rules.join("|") === [...earningsRuleLines(), W.afterHome].join("|") && noraNow.box.collect === null && noraNow.box.why === null, said(nothing));
      check("no refusal wrote anything down: she has no collection", (await collectionsOf(nora)).length === 0 && noraNow.box?.last === null);

      await lend(priya.id);
      const priyaCall = await callShare(priya, sam);
      hidden.push(priyaCall.paymentId);
      const messageId = `evt_appearn_${randomUUID()}`;
      messageIds.push(messageId);
      await db.insert(schema.stripeEvents).values({ id: messageId, type: "charge.dispute.created", payload: "{}" });
      const held = await read(priya);
      const heldPress = await press(priya, randomUUID());
      await db.delete(schema.stripeEvents).where(eq(schema.stripeEvents.id, messageId));
      check("while a message about a bank dispute waits: the neutral sentence in the reading, no button", flat(held.box?.why) === W.notNow && held.box?.collect === null && flat(held.box.ready) === "Ready to collect: $12.38 (from 1 call)", held.box);
      check("a press is refused with the neutral sentence too, and nothing was sent", said(heldPress) === `refused: ${W.notNow}${W.nothingSent}` && (await collectionsOf(priya)).length === 0, said(heldPress));
      check("neither says \"disputed\", a bank or Stripe's own sentence", !/disput|bank is|still checking which/i.test(`${JSON.stringify(held.box?.why)} ${heldPress.text}`));
      const freed = await read(priya);
      check("once the message is handled her button is back, and she has no last collection", freed.box?.collect !== null && freed.box?.why === null && freed.box.last === null, freed.box);

      // ----------------------------------------------------------------------
      console.log("\n8. Collecting: a real call and a real tip, sent together");
      await lend(maya.id);
      // Her pretended shares are put out of the way: a share with a made-up charge number cannot be sent.
      await db.update(schema.payments).set({ transferDueAt: soon }).where(inArray(schema.payments.id, [readyCall.paymentId, tip.paymentId]));
      if (before.tipsOff) await setSwitches({ ...before, tipsOff: false });
      // Real: a call paid on a test card. Its money is taken now; that a day has passed since is pretended.
      const startsAt = new Date(Math.ceil((Date.now() + 10 * MINUTE) / 1000) * 1000);
      const realCall = await db.transaction(async (tx) => {
        const [row] = await tx.insert(schema.calls).values({ hostId: maya.id, customerId: sam.id, startsAt, endsAt: new Date(startsAt.getTime() + 10 * MINUTE), roomName: `appearn-${randomUUID()}`, pricePer15Cents: 2000 }).returning();
        await createPaymentForCall(tx, row);
        return row;
      });
      const [realPayment] = await db.select().from(schema.payments).where(eq(schema.payments.callId, realCall.id));
      const [samRow] = await db.select().from(schema.user).where(eq(schema.user.id, sam.id));
      const begun = await startHold({ payment: realPayment, call: realCall, customer: samRow, now: new Date() });
      if (!("alreadyHeld" in begun)) await stripe().paymentIntents.confirm((await paymentOf(realPayment.id)).stripePaymentIntentId!, { payment_method: "pm_card_visa", return_url: RETURN });
      await syncHold(realPayment.id, new Date());
      await capturePayment({ paymentId: realPayment.id, amountCents: realPayment.bookedCents, reason: "attendance", frozen: null, callEndsAt: realCall.endsAt });
      await db.update(schema.payments).set({ transferDueAt: earlier }).where(eq(schema.payments.id, realPayment.id));
      // Real: a tip of $5.00 for a call they had, paid on a test card and taken; that its 7 days have passed is pretended.
      const T = await import("../src/lib/contributions/tip-start");
      const S = await import("../src/lib/contributions/start");
      const C = await import("../src/lib/contributions/charge");
      const { TIP_WORDING_VERSION } = await import("../src/lib/contributions/tip-rules");
      const realTipCall = await freeCall(maya, gil);
      const startedTip = await T.startTip({ customerId: gil.id, callId: realTipCall, amount: "5.00", requestKey: randomUUID(), wordingVersion: TIP_WORDING_VERSION, now: new Date() });
      await S.payNow({ paymentId: startedTip.paymentId, contributorId: gil.id });
      const tipPayment = async () => (await db.select().from(pays).where(eq(pays.id, startedTip.paymentId)))[0];
      await stripe().paymentIntents.confirm((await tipPayment()).stripePaymentIntentId!, { payment_method: "pm_card_visa", return_url: RETURN });
      await C.syncPayment(startedTip.paymentId, new Date());
      await C.takePayment(startedTip.paymentId, (await tipPayment()).takeAt!);
      const [tipShare] = await db.select().from(schema.payments).where(eq(schema.payments.contributionPaymentId, startedTip.paymentId));
      await db.update(schema.payments).set({ transferDueAt: earlier }).where(eq(schema.payments.id, tipShare.id));
      hidden.push(realTipCall, realPayment.id, tipShare.id, startedTip.paymentId, startedTip.contributionId);
      const callCents = currentSplit(await paymentOf(realPayment.id)).hostShareCents;
      const tipCents = currentSplit(await paymentOf(tipShare.id)).hostShareCents;
      const total = callCents + tipCents;
      check("(the call's share and the tip's share are charged and ready: $12.38 and, of a $5.00 tip, $4.55)", (await paymentOf(realPayment.id)).status === "charged" && callCents === 1238 && tipCents === 455, `${callCents} ${tipCents}`);

      const toCollect = await read(maya);
      const number = toCollect.box?.collect?.id ?? "";
      check("Stripe was asked and her account is ready: the rules, no \"last known\", and the button with the amounts of the call and the tip together", toCollect.lastKnown === null && toCollect.box?.rules.join("|") === [...earningsRuleLines(), W.afterHome].join("|") && flat(toCollect.box.ready) === `Ready to collect: ${money(total)} (from 1 call and other earnings)` && toCollect.box.collect?.words === collectWords({ ready: money(total), charge: "$0.25", sent: money(total - 25), abroad: false }), toCollect.box);
      // The box on her home screen (plans/186) shows no "My last collection": the press from there, with the figures that came with its button, is answered with what the collection did.
      const fromHome = await asApp(`${EARN}/collect`, { jar: maya.jar, body: { collectionId: number, from: "home", ...(toCollect.box?.collect?.seen ? { seen: toCollect.box.collect.seen } : {}) } });
      check("the press from her home screen is accepted and answered with what was sent", said(fromHome) === lastCollectionWords({ sentCents: total - 25, feeCents: 25, checkingCents: 0, checkingFeeCents: 0, unanswered: 0, refusedCents: 0, startedAs: "host" }, money), said(fromHome));
      const pressed = await press(maya, number);
      check("the same number pressed from \"Earnings\" is accepted too, with the app's sentence", said(pressed) === W.acceptedApp && W.acceptedApp === "Your collection was accepted. What was sent is shown below.", said(pressed));
      const [collection] = await collectionsOf(maya);
      const items = collection ? await db.select().from(schema.collectionItems).where(eq(schema.collectionItems.collectionId, collection.id)) : [];
      check("one collection was made under that number, by her and for her, and both shares were sent to the test payout account", (await collectionsOf(maya)).length === 1 && collection?.id === number && collection.startedBy === maya.id && collection.startedAs === "host" && items.length === 2 && (await paymentOf(realPayment.id)).transferStatus === "sent" && (await paymentOf(tipShare.id)).transferStatus === "sent", { items: items.length, call: (await paymentOf(realPayment.id)).transferStatus, tip: (await paymentOf(tipShare.id)).transferStatus });
      const again = await press(maya, number);
      check("the same number sent twice is one collection: accepted again, and nothing new was started", said(again) === W.acceptedApp && (await collectionsOf(maya)).length === 1 && (await db.select().from(schema.collectionItems).where(eq(schema.collectionItems.collectionId, number))).length === 2, said(again));
      const afterwards = await read(maya);
      const lastNow = flat(afterwards.box?.last);
      check("read again: her last collection with the amounts of both shares together, as totals", lastNow === `My last collection, on ${when(collection?.acceptedAt ?? new Date(0))}: ${lastCollectionWords({ sentCents: total - 25, feeCents: 25, checkingCents: 0, checkingFeeCents: 0, unanswered: 0, refusedCents: 0, startedAs: "host" }, money)}`, lastNow);
      // How long until the money is in her bank (plans/209, part A). Her first payment went through a moment ago: the
      // line still names the 7 to 14 days of a very first payment. Pretended 15 days old, it names the usual time alone.
      check("right after her first payment the line about her bank is the one for a very first payment", afterwards.box?.rules.at(-1) === "Stripe then pays your bank. Your very first payment typically takes 7 to 14 days. After that, 1 to 4 business days." && W.afterHome === afterwards.box.rules.at(-1), afterwards.box?.rules.at(-1));
      await db.update(schema.collections).set({ acceptedAt: new Date(collection.acceptedAt.getTime() - 13 * 86_400_000) }).where(eq(schema.collections.id, number));
      const day13 = (await read(maya)).box?.rules.at(-1);
      await db.update(schema.collections).set({ acceptedAt: new Date(collection.acceptedAt.getTime() - 15 * 86_400_000) }).where(eq(schema.collections.id, number));
      const day15 = (await read(maya)).box?.rules.at(-1);
      await db.update(schema.collections).set({ acceptedAt: collection.acceptedAt }).where(eq(schema.collections.id, number));
      check("13 days after it the same; 15 days after it the line names 1 to 4 business days alone", day13 === W.afterHome && day15 === "Stripe then pays your bank, typically in 1 to 4 business days." && day15 === EARNINGS_TERMS.afterHome.later, { day13, day15 });
      check("with nothing left to collect there is no button and no reason, and nothing says \"collect again\"", afterwards.box?.collect === null && afterwards.box.why === null && flat(afterwards.box.ready) === "Ready to collect: $0.00" && !/collect again/i.test(JSON.stringify(afterwards.box)));
      // Something becomes ready minutes after her collection (pretended: Stripe does not know its charge).
      await db.update(schema.payments).set({ transferDueAt: earlier }).where(eq(schema.payments.id, readyCall.paymentId));
      const rightAfter = await read(maya);
      check("with money ready minutes after a collection: the button is offered again, with no reason (no 24 hours between two collections)", rightAfter.box?.collect != null && rightAfter.box.why === null && flat(rightAfter.box.ready) === "Ready to collect: $12.38 (from 1 call)", rightAfter.box);
      // A share of her first collection that has no answer from Stripe yet (pretended, as in part 5: a transfer written
      // down that nothing can move) does not keep her other earnings waiting: it is held back by itself. Its day has
      // come, so only the transfer without an answer keeps it out of the next collection.
      const unanswered = await callShare(maya, sam, { readyAt: earlier });
      hidden.push(unanswered.paymentId);
      const [waiting] = await db.insert(schema.moneyOperations).values({ paymentId: unanswered.paymentId, kind: "transfer", label: `transfer:${unanswered.paymentId}:appearn-wait-${RUN}`, params: JSON.stringify({ amountCents: 1213, payoutFeeCents: 0, destination: "acct_appearn_not_real", group: unanswered.call.id }), status: "started" }).returning({ id: schema.moneyOperations.id });
      await db.insert(schema.collectionItems).values({ collectionId: number, paymentId: unanswered.paymentId, operationId: waiting.id, amountCents: 1213, payoutFeeCents: 0 });
      const second = await press(maya, rightAfter.box?.collect?.id ?? "");
      const mayas = await collectionsOf(maya);
      const secondItems = await db.select().from(schema.collectionItems).where(eq(schema.collectionItems.collectionId, rightAfter.box?.collect?.id ?? ""));
      check("a second collection minutes after the first is accepted, under its own number, also while a share of the first has no answer", said(second) === W.acceptedApp && mayas.length === 2 && mayas.some((one) => one.id === rightAfter.box?.collect?.id), said(second));
      check("it takes the share that is ready and leaves the unanswered one alone", secondItems.length === 1 && secondItems[0].paymentId === readyCall.paymentId && (await db.select().from(schema.moneyOperations).where(eq(schema.moneyOperations.id, waiting.id)))[0]?.status === "started", secondItems.map((one) => one.paymentId));
      // Taken away again at once, so that nothing of it is left for the helper.
      await db.delete(schema.collectionItems).where(eq(schema.collectionItems.operationId, waiting.id));
      await db.delete(schema.moneyOperations).where(eq(schema.moneyOperations.id, waiting.id));
      await db.update(schema.payments).set({ transferDueAt: soon }).where(eq(schema.payments.id, unanswered.paymentId));
      // (Its one share is the pretended one: Stripe refuses the transfer, so nothing is sent and no charge is taken.)
      const secondSaid = flat((await read(maya)).box?.last);
      check("Stripe refused its pretended share: nothing was sent and no second charge was taken", secondSaid.includes("Nothing was sent, and no payout fee was taken. $12.38 was not sent in this collection."), secondSaid);

      // ----------------------------------------------------------------------
      console.log("\n9. Another host's number, and a paused host");
      await lend(olga.id);
      // (Her profile says another country than the test payout account's, so for this part she is a host at home.)
      await db.update(schema.hostProfiles).set({ country: "US" }).where(eq(schema.hostProfiles.userId, olga.id));
      const others = await press(olga, number);
      check("Maya's accepted number, sent by Olga: the door's plain refusal, no collection for Olga, and Maya's is as it was", said(others) === "refused: That could not be used. Please try again." && (await collectionsOf(olga)).length === 0 && (await collectionsOf(maya)).length === 2 && (await db.select().from(schema.collectionItems).where(eq(schema.collectionItems.collectionId, number))).length === 2, said(others));
      await db.update(schema.user).set({ pausedAt: new Date() }).where(eq(schema.user.id, olga.id));
      const paused = await read(olga);
      check("a paused host reads her earnings and is offered the button: pausing does not keep back money already earned", paused.box?.collect !== null && flat(paused.box?.ready) === "Ready to collect: $12.38 (from 1 call)", paused.box);
      const pausedPress = await press(olga, paused.box?.collect?.id ?? "");
      const [olgas] = await collectionsOf(olga);
      check("and her press is accepted: a collection is written down for her", said(pausedPress) === W.acceptedApp && olgas?.startedBy === olga.id, said(pausedPress));
      // Her share is a pretended one, with a charge Stripe does not know: Stripe refuses the transfer.
      const refusedAll = flat((await read(olga)).box?.last);
      check("Stripe refused her share: the last collection says that nothing was sent, no payout fee was taken, and what was not sent", refusedAll.includes("Nothing was sent, and no payout fee was taken. $12.38 was not sent in this collection."), refusedAll);
      // A collection of which Stripe refused everything is no first payment (plans/209, part A): 15 days later she still reads the first sentence.
      await db.update(schema.collections).set({ acceptedAt: new Date(olgas.acceptedAt.getTime() - 15 * 86_400_000) }).where(eq(schema.collections.id, olgas.id));
      const olgaLater = (await read(olga)).box?.rules.at(-1);
      await db.update(schema.collections).set({ acceptedAt: olgas.acceptedAt }).where(eq(schema.collections.id, olgas.id));
      check("a collection Stripe refused whole is no first payment: 15 days after it the line is still the one for a very first payment", olgaLater === W.afterHome, olgaLater);

      // ----------------------------------------------------------------------
      console.log("\n10. The test payout account goes back");
      await lend(seeded.id);
      check("host@test.local has the test payout account again", (await db.select().from(schema.hostSettings).where(eq(schema.hostSettings.userId, seeded.id)))[0]?.stripeAccountId === testAccount);
    }

    // ----------------------------------------------------------------------
    console.log("\n11. What no answer of this run holds");
    const all = answered.map((one) => one.text).join("\n");
    check(`(${answered.length} answers of the two addresses were kept, refusals included)`, answered.length > 20);
    check("no project's name, no giver's name, not the number of a call a tip was for, and no payment's number", hidden.every((one) => !all.includes(one)), hidden.filter((one) => all.includes(one)));
    check("none of the words \"project\", \"contribut\", \"diary\", \"tip\"", !/project|contribut|diary|\btip(s|ped|ping)?\b/i.test(all), all.match(/.{0,60}(project|contribut|diary|\btip(s|ped|ping)?\b).{0,60}/i)?.[0]);
    check("no number of Stripe's and no email address", !/\b(acct|ch|pi|py|tr|cus|evt|re|pm|trr)_[A-Za-z0-9]{6,}/.test(all) && !/[\w.+-]+@[\w-]+\.[a-z]{2,}/i.test(all), all.match(/.{0,40}((acct|ch|pi|py|tr|cus|evt|re|pm|trr)_[A-Za-z0-9]{6,}|@[\w-]+\.[a-z]{2,}).{0,40}/i)?.[0]);
    check("no link to a dispute, a debt or a statement", !/\/disputes\/|\/host\/owed|\/host\/statement|\/host\/project/.test(all));
  } finally {
    await switchesBack().catch(() => {
      failures++;
      console.log(" FAIL  could not put the founder's switches back as they were");
    });
    const quietly = async (what: Promise<unknown>) =>
      what.catch((error: Error) => {
        failures++;
        console.log(` FAIL  could not remove something of this run: ${error.message.slice(0, 120)}`);
      });
    // The test payout account goes back to host@test.local, whatever happened above.
    if (testAccount && seeded && holder && holder !== seeded.id) await quietly(lend(seeded.id));
    // (`holder` only changes once the account has really moved, so after a failed return it still names the borrower.)
    const accountBack = !testAccount || !seeded || holder === seeded.id;
    for (const id of messageIds) await quietly(db.delete(schema.stripeEvents).where(eq(schema.stripeEvents.id, id)));
    for (const lost of await db.select({ id: schema.user.id }).from(schema.user).where(like(schema.user.email, `appearn-${RUN}-%`))) if (!made.includes(lost.id)) made.push(lost.id);
    const ids = made.length ? made : ["-"];
    const some = (list: string[]) => (list.length ? list : [randomUUID()]);
    // The payout accounts this run opened at Stripe itself go too (test mode only).
    for (const accountId of opened) {
      await stripe()
        .accounts.del(accountId)
        .catch(() => check(`the test payout account ${accountId} this run opened at Stripe was removed again`, false));
    }
    const callIds = some((await db.select({ id: schema.calls.id }).from(schema.calls).where(or(inArray(schema.calls.hostId, ids), inArray(schema.calls.customerId, ids)))).map((row) => row.id));
    const contributionIds = some((await db.select({ id: schema.contributions.id }).from(schema.contributions).where(or(inArray(schema.contributions.hostId, ids), inArray(schema.contributions.contributorId, ids)))).map((row) => row.id));
    const theirs = await db.select().from(pays).where(inArray(pays.contributionId, contributionIds));
    const cpIds = some(theirs.map((row) => row.id));
    // Nothing of this run stays held on a test card.
    for (const payment of theirs) if (payment.stripePaymentIntentId && (payment.status === "to_pay" || payment.status === "held")) await stripe().paymentIntents.cancel(payment.stripePaymentIntentId).catch(() => undefined);
    const shares = await db.select({ id: schema.payments.id, intent: schema.payments.stripePaymentIntentId, status: schema.payments.status }).from(schema.payments).where(or(inArray(schema.payments.callId, callIds), inArray(schema.payments.contributionPaymentId, cpIds)));
    for (const share of shares) if (share.intent && (share.status === "awaiting_payment" || share.status === "held")) await stripe().paymentIntents.cancel(share.intent).catch(() => undefined);
    const paymentIds = some(shares.map((row) => row.id));
    const bookingIds = some((await db.select({ id: schema.bookings.id }).from(schema.bookings).where(or(inArray(schema.bookings.hostId, ids), inArray(schema.bookings.customerId, ids)))).map((row) => row.id));
    const steps: Array<() => Promise<unknown>> = [
      () => db.delete(schema.collectionItems).where(inArray(schema.collectionItems.collectionId, db.select({ id: schema.collections.id }).from(schema.collections).where(inArray(schema.collections.hostId, ids)))),
      () => db.delete(schema.collections).where(inArray(schema.collections.hostId, ids)),
      async () => {
        for (const debt of await db.select({ id: debts.id }).from(debts).where(inArray(debts.hostId, ids))) await db.delete(schema.emailOutbox).where(like(schema.emailOutbox.dedupeKey, `takeback:${debt.id}:%`));
      },
      () => db.delete(debts).where(inArray(debts.hostId, ids)),
      () => db.delete(schema.refunds).where(inArray(schema.refunds.paymentId, paymentIds)),
      () => db.delete(schema.refundRequests).where(inArray(schema.refundRequests.callId, callIds)),
      () => db.delete(schema.ledgerEntries).where(or(inArray(schema.ledgerEntries.paymentId, paymentIds), inArray(schema.ledgerEntries.contributionPaymentId, cpIds))),
      () => db.delete(schema.moneyOperations).where(or(inArray(schema.moneyOperations.paymentId, paymentIds), inArray(schema.moneyOperations.contributionPaymentId, cpIds))),
      () => db.delete(schema.payments).where(inArray(schema.payments.id, paymentIds)),
      () => db.delete(schema.contributionRefunds).where(inArray(schema.contributionRefunds.contributionPaymentId, cpIds)),
      () => db.delete(pays).where(inArray(pays.id, cpIds)),
      () => db.delete(schema.contributionCards).where(inArray(schema.contributionCards.contributionId, contributionIds)),
      () => db.delete(schema.contributionAgreements).where(inArray(schema.contributionAgreements.contributionId, contributionIds)),
      () => db.delete(schema.contributions).where(inArray(schema.contributions.id, contributionIds)),
      () => db.delete(schema.projects).where(inArray(schema.projects.hostId, ids)),
      () => db.delete(schema.busyEntries).where(inArray(schema.busyEntries.bookingId, bookingIds)),
      () => db.delete(schema.bookings).where(inArray(schema.bookings.id, bookingIds)),
      () => db.delete(schema.attendanceEvents).where(inArray(schema.attendanceEvents.callId, callIds)),
      () => db.delete(schema.calls).where(inArray(schema.calls.id, callIds)),
      () => db.delete(schema.messages).where(inArray(schema.messages.userId, ids)),
      () => db.delete(schema.spentRequestKeys).where(inArray(schema.spentRequestKeys.customerId, ids)),
      async () => {
        for (const one of await db.select().from(schema.stripeCustomers).where(inArray(schema.stripeCustomers.userId, ids))) {
          const removed = await stripe()
            .customers.del(one.stripeCustomerId)
            .then(() => true)
            .catch((error: { code?: string }) => error?.code === "resource_missing");
          if (!removed) check(`the test customer ${one.stripeCustomerId} was removed at Stripe`, false, "remove it by hand in Stripe's test dashboard");
        }
      },
      () => db.delete(schema.stripeCustomers).where(inArray(schema.stripeCustomers.userId, ids)),
      () => db.delete(schema.hostSettings).where(inArray(schema.hostSettings.userId, ids)),
      () => db.delete(schema.hostProfiles).where(inArray(schema.hostProfiles.userId, ids)),
      () => db.delete(schema.emailOutbox).where(like(schema.emailOutbox.to, `appearn-${RUN}-%`)),
      () => db.delete(schema.user).where(inArray(schema.user.id, ids)),
    ];
    // Only once the test payout account is back with host@test.local. If it could not be given back, nothing of this
    // run is removed from the database: the borrower keeps the account, and the next run finds it there and gives it
    // back first (payoutAccountBack). Removing the borrower would lose the account for good.
    if (!accountBack) console.log("       The test payout account is still with one of this run's hosts, so this run's people were not removed. The next run gives it back first.");
    // A step that fails is a failed check: what it should have removed may still be there.
    for (const step of accountBack ? steps : []) await quietly(step());
    await db.delete(schema.rateLimit);
  }

  console.log(failures === 0 ? "\nAll checks passed." : `\n${failures} check(s) FAILED.`);
  process.exit(failures === 0 ? 0 : 1);
}

main().catch((error) => {
  // Only the error's own words: an error from Stripe can carry a whole payment with it, and that must not be printed.
  console.error(error instanceof Error ? `${error.name}: ${error.message}` : "The script stopped on something that is not an error.");
  process.exit(1);
});
