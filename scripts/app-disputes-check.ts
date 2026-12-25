/**
 * Testing tool: a host's bank disputes, from the phone app
 * (plans/45-phone-apps/16c-a-bank-disputes-page.md), through the app's addresses:
 *
 *   GET  /api/app/hosting/disputes/[id]          (one dispute)
 *   POST /api/app/hosting/disputes/[id]/choose   ("Fight it" or "Give the money back")
 *   GET  /api/app/hosting/earnings               (the short list, and the way from a held-back payment)
 *   GET  /api/app/home                           (the line while a dispute waits for her choice)
 *   GET  /api/app/hosting/owed/[id]              (a take-back's way back to its dispute)
 *
 * What is real and what is pretended:
 *   real       every reading and every press (the app's addresses, and through them the website's
 *              own functions); a choice, written by the website's own function; what a phone is
 *              told and where a touched notification leads.
 *   pretended  every call, payment, membership month and bank dispute (written straight into the
 *              database in the state that is tried, with made-up numbers of Stripe's: no money
 *              moves and no bank is asked); each take-back; a payout account under a number
 *              Stripe does not know; a pause; the founder (one of this run's people).
 *
 * Sending the answer to the bank is the website's helper, and `dispute-answers-check` tries that at
 * Stripe. The exact moment a choice ends is tried with a fixed clock in the unit test
 * (src/lib/disputes/rules.test.ts); here a choice is tried one second after it. Each reading of
 * the earnings asks Stripe about a made-up payout account, which Stripe does not know; so the app
 * needs the Stripe test key, and without it there is no earnings box at all.
 *
 * It makes its own people (email "appdisp-<run>-<name>@example.test") and removes them and what
 * they made at the end; the founder's switches are put back exactly as they were found. Like the
 * other tools of this kind it empties the count of sign-in attempts, so it only runs against a
 * database made for checking (its name must end in "_check"), with the app running on that same
 * database. Stop the always-on helper first: it would act on the made-up disputes (it would try
 * to answer a bank that does not know them).
 *
 * Usage: DATABASE_URL=…/something_check npx tsx scripts/app-disputes-check.ts [--app=http://localhost:3000]
 */
import { config } from "dotenv";
config({ path: ".env.local", quiet: true });

import { randomBytes, randomUUID } from "node:crypto";
import http from "node:http";
import { and, desc, eq, inArray, like, or, sql } from "drizzle-orm";
import { APP_ORIGIN } from "../src/lib/auth-rules";
import { APP_HEADER, SIGN_IN_HEADER } from "../src/lib/app-door/rules";
import type { AppDispute, AppEarnings, AppHome, AppOwed, AppPart, AppStart, Refusal } from "../src/lib/app-door/types";
import { TERMS_VERSION } from "../src/lib/terms";
import { requireLocalDatabase } from "./local-only";
import { phoneProbe } from "./phone-probe";
import { APP_NAME } from "../src/lib/home/app-name";

const BASE = process.argv.find((arg) => arg.startsWith("--app="))?.slice("--app=".length).replace(/\/$/, "") ?? "http://localhost:3000";
const RUN = randomUUID().slice(0, 8);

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
    // A deadline of 30 seconds: an answer that never ends, or never comes, must not hang the run, or nothing would be put back.
    const request = http.request(url, { method: payload !== undefined ? "POST" : "GET", headers, signal: AbortSignal.timeout(30_000) }, (response) => {
      const chunks: Buffer[] = [];
      // An answer that breaks off after its headers never ends: without this the run would hang, and nothing would be put back.
      response.on("error", reject);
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
/**
 * Everything this part's addresses answered in this run, a refusal too, to be read at the end for what the apps must
 * not have. Of the home screen's answer only the line about a dispute is kept: the rest of it holds other people of
 * the shared test database (suggested hosts), and is `app-home-check`'s to read.
 */
const answered: Array<{ path: string; text: string; jar?: Jar }> = [];
/** Every answer of the home screen, whole: read at the end only for what belongs to a hidden dispute of this run. */
const homeReplies: string[] = [];
/** These addresses, and no other: an address that does not exist is answered by the framework's own page, which is no answer of the app. */
const INTENDED = /^\/api\/app\/hosting\/(earnings|owed\/[^/]+|disputes\/[^/]+(\/choose)?)$/;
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
  // Kept with the sign-in it was asked with, so that the last look knows whose answer it is.
  if (INTENDED.test(path)) answered.push({ path, text: reply.text, jar: options.jar });
  return reply;
}
/** A request the way a browser on our own site sends it. */
function asBrowser(path: string, options: { body?: unknown; jar?: Jar } = {}): Promise<Reply> {
  const headers: Record<string, string> = { origin: BASE, "sec-fetch-site": "same-origin", "sec-fetch-mode": "cors", "sec-fetch-dest": "empty" };
  if (options.jar?.size) headers.cookie = asCookie(options.jar);
  return plain(path, { ...options, headers });
}
const pause = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));
/** Two answers that cannot be told apart: the same status and the same words. */
const same = (a: Reply, b: Reply) => a.status === b.status && a.text === b.text;
const refusal = (reply: Reply) => (reply.json as Refusal | null)?.error?.code ?? `no code, status ${reply.status}`;
/** What a refusal said, or what an accepted press said. */
const said = (reply: Reply) => (reply.status === 200 ? ((reply.json as { said?: string } | null)?.said ?? "no sentence") : `refused: ${(reply.json as Refusal | null)?.error?.message ?? reply.status}`);
/** A sentence that came in parts, as one line: a moment reads as "[2026-12-01T18:30:00.000Z]". */
/**
 * A sentence's parts with the plain words that stand side by side put together: since plans/171, piece 4h, a sentence
 * is one whole sentence of an area, cut at its marks, so where its plain words are cut is no longer the same. What it
 * says, what is stressed and where a moment stands are compared as before.
 */
const joined = (parts: AppPart[] | null | undefined): AppPart[] => (parts ?? []).reduce<AppPart[]>((all, part) => (typeof part === "string" && typeof all[all.length - 1] === "string" ? [...all.slice(0, -1), `${all[all.length - 1] as string}${part}`] : [...all, part]), []);
const flat = (parts: AppPart[] | null | undefined) => (parts ?? []).map((part) => (typeof part === "string" ? part : "bold" in part ? part.bold : `[${part.time}]`)).join("");

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

async function main() {
  requireLocalDatabase();
  const setting = new URL(process.env.DATABASE_URL ?? "");
  for (const override of ["database", "dbname", "host", "hostaddr", "port", "service"]) {
    if (setting.searchParams.has(override)) throw new Error(`DATABASE_URL must name its database in the address itself, not with "?${override}=".`);
  }
  const { db, schema } = await import("../src/db");
  const [{ name: database }] = (await db.execute(sql`select current_database() as name`)) as unknown as { name: string }[];
  if (!database.endsWith("_check")) throw new Error(`This script empties the attempt limits, so it only runs against a database made for checking (a name ending in "_check"), not "${database}".`);
  const up = await asBrowser("/login").catch(() => null);
  if (!up || up.status !== 200) throw new Error(`The app is not running at ${BASE}. Start it first.`);
  // One run at a time: this script moves the founder's switches and puts them back, and two runs at once could leave
  // them wrong. The lock is held by this run's connection to the database and goes when the run ends.
  const [{ alone }] = await db.execute<{ alone: boolean }>(sql`select pg_try_advisory_lock(hashtext('app-disputes-check')) as alone`);
  if (!alone) throw new Error("Another run of this script is going on. Wait for it to finish.");
  await db.delete(schema.rateLimit);
  const { setSwitches } = await import("../src/lib/safety/switches");
  const { createPaymentForCall } = await import("../src/lib/payments/hold");
  const { whenFor } = await import("../src/lib/booking/emails");
  const { countsAsAdminLogin } = await import("../src/lib/admin-gate");
  const P = await import("../src/lib/notifications/phone-notices");
  const { SUPPORT_EMAIL } = await import("../src/lib/terms");
  const D = schema.disputes;
  const debts = schema.hostDebts;
  const pays = schema.contributionPayments;

  // The switches' row exactly as it is found (or no row at all): that is what is put back.
  const [rowBefore] = await db.select().from(schema.siteSwitches).where(eq(schema.siteSwitches.id, 1));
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
    const person = { name: `Dispcheck ${name} ${RUN}`, email: `appdisp-${RUN}-${name}@example.test`, password: randomBytes(12).toString("base64url"), jar: new Map() as Jar };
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

  const DISPUTE = (id: string) => `/api/app/hosting/disputes/${id}`;
  const get = (who: Person | null, id: string) => asApp(DISPUTE(id), { jar: who?.jar });
  const one = async (who: Person, id: string): Promise<AppDispute> => {
    const reply = await get(who, id);
    if (reply.status !== 200) throw new Error(`The dispute ${id} could not be read by ${who.name}: ${reply.status} ${reply.text.slice(0, 200)}`);
    return reply.json as AppDispute;
  };
  const press = (who: Person | null, id: string, choice?: unknown) => asApp(`${DISPUTE(id)}/choose`, { jar: who?.jar, body: { choice } });
  /** Her earnings box. The list of disputes and the held-back lines live inside it, and the app draws no box without Stripe's key. */
  const earnings = async (who: Person): Promise<NonNullable<AppEarnings["box"]>> => {
    const reply = await asApp("/api/app/hosting/earnings", { jar: who.jar });
    if (reply.status !== 200) throw new Error(`The earnings of ${who.name} could not be read: ${reply.status} ${reply.text.slice(0, 200)}`);
    const { box } = reply.json as AppEarnings;
    if (!box) throw new Error(`${who.name} has no earnings box. The app at ${BASE} needs the Stripe test key (sk_test_...) in its settings.`);
    return box;
  };
  const list = async (who: Person) => (await earnings(who)).disputes;
  /** The line about a dispute on her home screen, or null. Only this part of the home screen's answer is kept for the last look. */
  const homeLine = async (who: Person): Promise<AppHome["dispute"]> => {
    const reply = await asApp("/api/app/home", { jar: who.jar });
    if (reply.status !== 200) throw new Error(`The home screen of ${who.name} could not be read: ${reply.status} ${reply.text.slice(0, 200)}`);
    const line = (reply.json as AppHome).dispute;
    answered.push({ path: "/api/app/home", text: JSON.stringify(line ?? null), jar: who.jar });
    homeReplies.push(reply.text);
    return line;
  };
  const rowOf = async (id: string) => (await db.select().from(D).where(eq(D.id, id)))[0];
  /** A dispute's whole row, to compare before and after: "nothing changed" means every field of it. */
  const snap = async (id: string) => JSON.stringify(await rowOf(id));
  /** What "Not ready yet" on her earnings screen adds up to, in cents (nothing waiting: 0). */
  const waitingCents = (box: NonNullable<AppEarnings["box"]>) => Math.round(Number(/\$([\d.]+)/.exec(flat(box.waiting?.words))?.[1] ?? 0) * 100);
  const set = (id: string, values: Partial<typeof D.$inferInsert>) => db.update(D).set(values).where(eq(D.id, id));
  const where = (page: AppDispute) => flat(page.facts[3]?.words);
  const means = (page: AppDispute) => page.means.map((line) => `${line.words}${line.earnings ? `[${line.earnings.link}]${line.earnings.after}` : ""}`).join("|");
  const answers = (page: AppDispute) => page.answered.map(flat).join("|");
  const NY = { timeZone: "America/New_York" };

  /** Pretended: the person is a host whose profile is approved, with a payout account under a number Stripe does not know (so that there is an earnings box). */
  async function asHost(person: Person, name: string) {
    await db.insert(schema.hostProfiles).values({ userId: person.id, handle: `ad${RUN}${name}`, handleKey: `ad${RUN}${name}`, displayName: `${name} Hosts ${RUN}`, pricePer15Cents: 2000, status: "approved", usConfirmedAt: now, country: "US" });
    await db.insert(schema.hostSettings).values({ userId: person.id, stripeAccountId: `acct_appdisp${RUN}${name}`, payoutsReady: true });
  }
  const transfer = () => `tr_appdisp${randomUUID().replace(/-/g, "")}`;
  let calls = 0;
  /**
   * Pretended: a call these two had some weeks ago, whose payment was charged (made-up numbers: no money moved).
   * `collected`: her share was sent to her. Otherwise it is still with Connect, and a bank dispute holds it back.
   */
  async function callShare(host: Person, customer: Person, collected = true) {
    const startsAt = new Date(Math.floor((now.getTime() - 20 * DAY) / 1000) * 1000 - ++calls * HOUR);
    const endsAt = new Date(startsAt.getTime() + 30 * MINUTE);
    const call = await db.transaction(async (tx) => {
      const [row] = await tx.insert(schema.calls).values({ hostId: host.id, customerId: customer.id, startsAt, endsAt, roomName: `appdisp-${randomUUID()}`, pricePer15Cents: 2000, closedAt: new Date(endsAt.getTime() + MINUTE) }).returning();
      await createPaymentForCall(tx, row);
      return row;
    });
    const [payment] = await db.select().from(schema.payments).where(eq(schema.payments.callId, call.id));
    const charged = { status: "charged", heldAt: startsAt, chargedCents: 1333, chargeReason: "attendance", chargedAt: new Date(endsAt.getTime() + 5 * MINUTE), originalFeeCents: 95, originalHostShareCents: 1238, stripeChargeId: `ch_appdisp${randomUUID().replace(/-/g, "")}` };
    await db
      .update(schema.payments)
      .set(collected ? { ...charged, transferStatus: "sent", transferCents: 1238, stripeTransferId: transfer(), transferredAt: new Date(now.getTime() - 10 * DAY) } : { ...charged, transferStatus: "due", transferDueAt: new Date(now.getTime() - 10 * DAY), disputeOpen: true })
      .where(eq(schema.payments.id, payment.id));
    // A payment's number is in no answer.
    hiddenMarks.push(payment.id);
    return { call, paymentId: payment.id };
  }
  /**
   * Pretended: money that the app never names: a tip for a call, or a contribution to a project with this name,
   * with its own payment. `collected`: the host's share was sent to her. Otherwise it is still with Connect, and a
   * bank dispute holds it back.
   */
  async function otherPayment(host: Person, giver: Person, what: "tip" | { project: string }, collected = true) {
    const takenAt = new Date(now.getTime() - 8 * DAY - ++calls * MINUTE);
    const ended = { hostId: host.id, contributorId: giver.id, amountCents: 546, status: "ended", endedAt: takenAt, endedHow: "paid", requestKey: randomUUID() };
    let contributionId: string;
    if (what === "tip") {
      const [call] = await db.insert(schema.calls).values({ hostId: host.id, customerId: giver.id, startsAt: new Date(takenAt.getTime() - HOUR), endsAt: new Date(takenAt.getTime() - 30 * MINUTE), roomName: `appdisp-${randomUUID()}`, pricePer15Cents: 0, closedAt: takenAt }).returning();
      [{ id: contributionId }] = await db.insert(schema.contributions).values({ ...ended, kind: "tip", callId: call.id, tipCents: 500 }).returning({ id: schema.contributions.id });
    } else {
      const [project] = await db.insert(schema.projects).values({ hostId: host.id, name: what.project, startedAt: takenAt }).returning({ id: schema.projects.id });
      [{ id: contributionId }] = await db.insert(schema.contributions).values({ ...ended, kind: "once", projectId: project.id }).returning({ id: schema.contributions.id });
    }
    const charge = `ch_appdisp${randomUUID().replace(/-/g, "")}`;
    const [payment] = await db.insert(pays).values({ contributionId, number: 1, originKey: `appdisp-${randomUUID()}`, amountCents: 546, feePercentBps: 0, feeFixedCents: 0, feeForeignCardBps: 0, stripeChargeId: charge, status: "taken", takenAt, takenCents: 546 }).returning({ id: pays.id });
    const share = { kind: "contribution", contributionPaymentId: payment.id, coversFrom: takenAt, coversUntil: takenAt, pricePer15Cents: 0, bookedCents: 546, feePercentBps: 0, feeFixedCents: 0, feeForeignCardBps: 0, status: "charged", chargedCents: 546, chargedAt: takenAt, originalFeeCents: 46, originalHostShareCents: 500, stripeChargeId: charge };
    const [written] = await db
      .insert(schema.payments)
      .values(collected ? { ...share, transferStatus: "sent", transferCents: 500, stripeTransferId: transfer(), transferredAt: now } : { ...share, transferStatus: "due", transferDueAt: new Date(now.getTime() - DAY), disputeOpen: true })
      .returning({ id: schema.payments.id });
    // Every number of it is hidden, and a project's name with it.
    hiddenMarks.push(contributionId, payment.id, written.id, ...(what === "tip" ? [] : [what.project]));
    return payment.id;
  }

  /** What only the founder may read, each with a mark of its own: none of it may be in any answer. */
  const MARKS = { proof: `PROOFMARK${RUN}`, error: `ERRORMARK${RUN}` };
  /** The bank's own deadline of every dispute of this run: a moment that is used for nothing else, so it can be looked for. */
  const DUE_BY = new Date(Math.floor((now.getTime() + 9 * DAY) / 1000) * 1000 + 123);
  /** Until when a host may choose, unless a dispute is given another moment. */
  const askUntil = new Date(Math.floor((now.getTime() + 20 * HOUR) / 1000) * 1000);
  /**
   * The numbers of this run's disputes over a call or a membership month, by their host. A host's own are the only
   * numbers of Stripe's an answer to that host may hold, and only where a dispute's address is carried.
   */
  const ownDisputes = new Map<string, string[]>();
  /**
   * What belongs to this run alone and may be in no answer: the numbers of the disputes the app does not show, of
   * every payment, and of what stands behind them. Looked for in every kept answer and in the home screen's whole answers.
   */
  const hiddenMarks: string[] = [];
  /** What else belongs to a hidden dispute: its customer, and the tip's own amount, reason and day. Looked for in every kept answer. */
  const hiddenWords: string[] = [];
  let disputesMade = 0;
  /**
   * Pretended: a bank dispute, written as the website's record would hold it. As it comes it is a dispute (not a
   * bank's mere question) of $40.00 that waits for the host's choice for another 20 hours.
   */
  async function dispute(host: Person, customer: Person, over: { paymentId: string } | { monthId: string } | { contributionPaymentId: string }, values: Partial<typeof D.$inferInsert> = {}) {
    const id = `du_appdisp${randomUUID().replace(/-/g, "")}`;
    const openedAt = new Date(Math.floor((now.getTime() - 2 * DAY) / 1000) * 1000 - ++disputesMade * MINUTE);
    await db.insert(D).values({ id, ...over, hostId: host.id, customerId: customer.id, amountCents: 4000, reason: "fraudulent", stage: "chargeback", status: "needs_response", openedAt, dueBy: DUE_BY, stageBeganAt: openedAt, askUntil, proof: JSON.stringify({ uncategorized_text: `${MARKS.proof} what was sent to the bank` }), answerError: `${MARKS.error} the last try did not go through`, ...values });
    if ("contributionPaymentId" in over) hiddenMarks.push(id);
    else ownDisputes.set(host.id, [...(ownDisputes.get(host.id) ?? []), id]);
    return id;
  }
  /** A dispute as it comes: waiting for her choice, nothing chosen, nothing sent, not over. Each state that is tried changes this. */
  const FRESH: Partial<typeof D.$inferInsert> = { stage: "chargeback", status: "needs_response", compliance: false, noAnswer: false, askUntil, choice: null, chosenAs: null, chosenAt: null, answer: "none", answeredAt: null, outcome: null, endedAt: null };
  const moment = (ago: number) => new Date(Math.floor((now.getTime() - ago) / 1000) * 1000);
  /** She chose to fight, and Connect sent its record an hour ago. */
  const FOUGHT: Partial<typeof D.$inferInsert> = { choice: "fight", chosenAs: "host", chosenAt: moment(2 * HOUR), answer: "proof", answeredAt: moment(HOUR) };
  /** A dispute that is over: how it ended, and how long ago. */
  const over = (outcome: "won" | "lost", ago: number): Partial<typeof D.$inferInsert> => ({ ...FOUGHT, status: outcome, outcome, endedAt: moment(ago), askUntil: null });
  const probes: Array<{ remove: () => Promise<void> }> = [];

  const OPEN = "While this is open, the money for this payment cannot be collected. The bank decides how it ends, and we will tell you when it has. Please do not contact the customer about it.";
  const FREE = "This dispute no longer holds the money for this payment back. Your [earnings] show when it can be collected.";
  const NOTHING = "There is nothing to choose here any more: the time to choose is over, or the bank is no longer waiting for an answer.";
  const SAVED_FIGHT = `Saved. ${APP_NAME} sends the bank its record of this payment.`;
  const SAVED_GIVE = `Saved. ${APP_NAME} tells the bank that it does not contest this dispute.`;
  const READ = "Read about this dispute";
  const ONE = JSON.stringify([`${APP_NAME} has written to you.`]);

  try {
    const hana = await newPerson("hana"); // the host whose dispute over a call goes through every state
    const tom = await newPerson("tom"); // her customer, and Mona's member
    const olga = await newPerson("olga"); // another host: tries Hana's dispute, and has the long list
    const paula = await newPerson("paula"); // a host whose account is paused
    const mona = await newPerson("mona"); // a host with a dispute over a membership's month
    const ida = await newPerson("ida"); // a host whose only disputes are over a contribution and a tip
    const gil = await newPerson("gil"); // gives the tips and the contributions: the customer of every hidden dispute, and of nothing else
    const ema = await newPerson("ema"); // a customer whose saved name holds an email address
    const boss = await newPerson("boss"); // a founder, who is not the host of any of these disputes
    for (const [person, name] of [[hana, "hana"], [olga, "olga"], [paula, "paula"], [mona, "mona"], [ida, "ida"]] as const) await asHost(person, name);
    // A founder as the website itself recognises one: on the list of admins, with the second step set up before this sign-in.
    await db.insert(schema.admins).values({ userId: boss.id, securedAt: new Date(0) });
    await db.update(schema.user).set({ twoFactorEnabled: true }).where(eq(schema.user.id, boss.id));
    const [bossNow] = await db.select({ twoFactorEnabled: schema.user.twoFactorEnabled, sessionCreatedAt: schema.session.createdAt }).from(schema.session).innerJoin(schema.user, eq(schema.user.id, schema.session.userId)).where(eq(schema.session.userId, boss.id));
    check("(the founder's sign-in is one the website itself counts as a founder's)", Boolean(bossNow) && (await countsAsAdminLogin({ id: boss.id, ...bossNow })));
    hiddenWords.push(gil.id, gil.name);

    // ----------------------------------------------------------------------
    console.log("\n1. Who may ask, and what is \"not found\"");
    const first = await callShare(hana, tom);
    const toms = await dispute(hana, tom, { paymentId: first.paymentId });
    const unknown = `du_appdisp${RUN}doesnotexist`;
    // Her dispute's row before anybody else asks or presses, the signed-out press included.
    const tomsBefore = await snap(toms);
    const signedOut = [await get(null, toms), await press(null, toms, "fight"), await asApp("/api/app/hosting/earnings"), await asApp("/api/app/home"), await asApp(`/api/app/hosting/owed/${randomUUID()}`)];
    check("nobody signed in is refused at every address, with \"Please sign in.\"", signedOut.every((reply) => refusal(reply) === "not_signed_in" && (reply.json as Refusal).error.message === "Please sign in."), signedOut.map((reply) => reply.status).join(" "));
    check("a number that is not in the form of one: not found, read and pressed", refusal(await get(hana, "not.a.number")) === "not_found" && refusal(await press(hana, "not.a.number", "fight")) === "not_found" && refusal(await get(hana, "du")) === "not_found");
    const missing = await get(hana, unknown);
    check("one that does not exist: \"Not found.\", read and pressed", refusal(missing) === "not_found" && (missing.json as Refusal).error.message === "Not found." && refusal(await press(hana, unknown, "fight")) === "not_found", missing.text);
    for (const [who, label] of [[tom, "Tom, the customer of the dispute"], [olga, "another host"], [boss, "a founder who is not this dispute's host"]] as const) {
      const read = await get(who, toms);
      const pressed = await press(who, toms, "fight");
      check(`${label}: answered exactly as for one that does not exist, read and pressed (the same status and the same words)`, same(read, await get(who, unknown)) && same(pressed, await press(who, unknown, "fight")) && refusal(read) === "not_found" && refusal(pressed) === "not_found", `${read.status} ${read.text} / ${pressed.status} ${pressed.text}`);
    }
    const untouched = await rowOf(toms);
    check("and Hana's dispute is exactly as it was: nothing chosen, and no other field changed", untouched.choice === null && (await snap(toms)) === tomsBefore, untouched.choice);

    // ----------------------------------------------------------------------
    console.log("\n2. Hana reads her dispute over a call, in each state, with the website's sentences");
    const WHAT = `the payment for your call with ${tom.name} on ${whenFor(NY, first.call.startsAt)}`;
    const waiting = await one(hana, toms);
    check("the answer has these parts and no other", Object.keys(waiting).sort().join(",") === "about,answered,choose,facts,id,means,takeBacks,title,write" && waiting.id === toms, Object.keys(waiting).sort().join(","));
    check("waiting for her choice: the title, and the opening sentence with the call's day as her email writes it, naming its time zone", waiting.title === "A bank dispute" && waiting.about === `${tom.name}'s bank has opened a dispute over ${WHAT}.` && /\b(EST|EDT)\.$/.test(waiting.about), waiting.about);
    check(
      "the four facts: the amount, the bank's reason, the moment it was opened (written out for her account's time zone, like the call's time above it) and where it stands",
      JSON.stringify(waiting.facts) ===
        JSON.stringify([
          { label: "Amount", words: ["$40.00"] },
          { label: "The bank's reason", words: ["the cardholder says they did not make this payment"] },
          { label: "Opened", words: [whenFor(NY, untouched.openedAt)] },
          { label: "Where it stands", words: ["The bank is waiting for an answer."] },
        ]),
      waiting.facts,
    );
    check(
      "the choice: its heading, \"Choose by\" with the moment written out for her account's time zone, the two buttons each with its paragraph, and \"Not now\"",
      JSON.stringify(waiting.choose) ===
        JSON.stringify({
          title: `What should ${APP_NAME} do?`,
          words: ["Choose by ", whenFor(NY, askUntil), `. If you do not choose by then, ${APP_NAME} fights it. Your first choice stands: it cannot be changed afterwards.`],
          options: [
            { choice: "fight", label: "Fight it", words: `${APP_NAME} sends the bank its record of this payment: what was paid for, and what the record shows of it. The bank then decides. If it decides for you, this dispute no longer holds the money for this payment back. If it decides for the customer, your share of it is no longer yours.` },
            { choice: "give_back", label: "Give the money back", words: `${APP_NAME} tells the bank that it does not contest the dispute. This is not a refund from you: the bank has already taken the $40.00, and it stays with the customer. Your share of it is no longer yours. If you had already collected it, ${APP_NAME} asks Stripe to take it back from your Stripe balance, after a message with the amount and 14 days.` },
          ],
          no: "Not now",
        }),
      waiting.choose,
    );
    check("nothing is answered yet; what it means for her money; the line with the support address; no take-backs", waiting.answered.length === 0 && JSON.stringify(waiting.means) === JSON.stringify([{ words: OPEN, earnings: null }]) && waiting.write === `If you think something here is wrong, write to ${SUPPORT_EMAIL}.` && waiting.takeBacks === null, waiting);

    /** Tom's dispute, put into a state, as Hana's screen is then sent it. */
    const at = async (changes: Partial<typeof D.$inferInsert>) => {
      await set(toms, { ...FRESH, ...changes });
      return one(hana, toms);
    };

    // One time zone on the screen (plans/58-one-time-zone-on-a-screen.md): the call's time, "Opened", "Choose by" and
    // "sent on" are all written by the server for the zone saved on her account. Nothing is left for the phone to
    // write in its own zone, and with another zone on her account every one of them follows.
    const zonesOf = (page: AppDispute) => JSON.stringify(page).match(/\d{1,2}:\d{2}\s[AP]M\s([A-Z]{2,5}|GMT[+-]\d+)/g)?.map((time) => time.split(/\s/).pop()) ?? [];
    const leftForPhone = (page: AppDispute) => JSON.stringify(page).includes('"time":');
    const chosenPage = await at({ ...FOUGHT, status: "under_review" });
    check(
      "one time zone on the screen: three times while she may choose (the call, opened, choose by) and three after (the call, opened, sent on), all in New York time, none left for the phone",
      !leftForPhone(waiting) && !leftForPhone(chosenPage) && zonesOf(waiting).length === 3 && zonesOf(chosenPage).length === 3 && [...zonesOf(waiting), ...zonesOf(chosenPage)].every((zone) => zone === "EST" || zone === "EDT"),
      `${zonesOf(waiting).join(" ")} / ${zonesOf(chosenPage).join(" ")}`,
    );
    await db.update(schema.user).set({ timeZone: "America/Los_Angeles" }).where(eq(schema.user.id, hana.id));
    const moved = await at({});
    await db.update(schema.user).set({ timeZone: "America/New_York" }).where(eq(schema.user.id, hana.id));
    check(
      "with Los Angeles saved on her account, all three follow: the same moments, in Pacific time",
      zonesOf(moved).length === 3 && zonesOf(moved).every((zone) => zone === "PST" || zone === "PDT") && flat(moved.choose?.words).startsWith(`Choose by ${whenFor({ timeZone: "America/Los_Angeles" }, askUntil)}.`) && flat(moved.facts[2].words) === whenFor({ timeZone: "America/Los_Angeles" }, untouched.openedAt),
      zonesOf(moved).join(" "),
    );
    const sentAt = whenFor(NY, FOUGHT.answeredAt as Date);
    const question = await at({ stage: "question", status: "warning_needs_response", askUntil: null });
    check("a bank's question: its own title and opening, where it stands, and no buttons", question.title === "A bank's question about a payment" && question.about === `${tom.name}'s bank has asked about ${WHAT}.` && where(question) === "The bank is waiting for an answer to its question." && question.choose === null && question.answered.length === 0 && means(question) === OPEN, question);
    const questionAnswered = await at({ stage: "question", status: "warning_under_review", askUntil: null, answer: "proof", answeredAt: FOUGHT.answeredAt });
    check("a question Connect has answered: what was sent and when, written out for her account's time zone; nothing about a choice", JSON.stringify(questionAnswered.answered.map(joined)) === JSON.stringify([joined([`${APP_NAME} sent the bank its record of this payment`, " on ", sentAt, "."])]) && where(questionAnswered) === "The bank is deciding. That can take up to three months.", questionAnswered.answered);
    const leftAlone = await at({ compliance: true });
    check("waiting but left alone: the sentence about the card network's own rules first, and no buttons", leftAlone.choose === null && means(leftAlone) === `This is a dispute about the card network's own rules. Fighting one costs ${APP_NAME} 500 dollars each time, so ${APP_NAME} does not fight one of this size by itself.|${OPEN}` && where(leftAlone) === "The bank is waiting for an answer.", leftAlone.means);
    const noAnswer = await at({ noAnswer: true });
    check("one the bank takes no answer to: said so, and no buttons", where(noAnswer) === "The bank is deciding by itself. It takes no answer to this one." && noAnswer.choose === null && means(noAnswer) === OPEN, noAnswer);
    const withBank = await at({ ...FOUGHT, status: "under_review" });
    check("with the bank: what she chose and what Connect sent", where(withBank) === "The bank is deciding. That can take up to three months." && answers(withBank) === `You chose: fight it.|${APP_NAME} sent the bank its record of this payment on ${sentAt}.` && withBank.choose === null && means(withBank) === OPEN, withBank.answered);
    const gaveIn = await at({ status: "under_review", choice: "give_back", chosenAs: "host", chosenAt: FOUGHT.chosenAt, answer: "given_in", answeredAt: FOUGHT.answeredAt });
    check("she chose to give the money back, and Connect told the bank so", answers(gaveIn) === `You chose: give the money back.|${APP_NAME} told the bank that it does not contest this dispute on ${sentAt}.`, gaveIn.answered);
    const silent = await at({ choice: "fight", chosenAs: "silence", chosenAt: FOUGHT.chosenAt, answer: "sending" });
    check("after the helper's \"time is up\": no choice was made in time, Connect fights, and the answer is being sent; no buttons", answers(silent) === `No choice was made in time (or there was no time to ask), so ${APP_NAME} fights it.|${APP_NAME} is sending its answer to the bank now.` && silent.choose === null, silent.answered);
    const notOurs = await at({ status: "under_review", answer: "not_ours" });
    const notKnown = await at({ status: "under_review", answer: "unknown" });
    check("an answer that was not Connect's own, and one that could not be confirmed", answers(notOurs) === `${APP_NAME}'s own answer was not sent: the bank stopped waiting before it was due.` && answers(notKnown) === `The bank has an answer or stopped waiting; whether it was ${APP_NAME}'s own could not be confirmed.`, `${answers(notOurs)} / ${answers(notKnown)}`);
    const appeal = await at({ ...FOUGHT, status: "appeal_under_review" });
    check("an appeal", where(appeal) === "The bank is looking at it once more (an appeal)." && means(appeal) === OPEN && appeal.choose === null, where(appeal));
    const won = await at(over("won", 30 * MINUTE));
    check("won: the payment stands, and the word \"earnings\" leads to her earnings", where(won) === "It has ended: the payment stands." && means(won) === FREE && JSON.stringify(won.means) === JSON.stringify([{ words: "This dispute no longer holds the money for this payment back. Your ", earnings: { link: "earnings", after: " show when it can be collected." } }]), won.means);
    const lost = await at(over("lost", 30 * MINUTE));
    check("lost: the bank decided for the customer, and what that means for her share", where(lost) === "It has ended: the bank decided for the customer." && means(lost) === `Your share of the $40.00 the bank took back is no longer yours, and the money for this payment stays held back. If you had already collected it, ${APP_NAME} asks Stripe to take it back from your Stripe balance: you get a message with the amount first, and nothing is taken for 14 days after that.` && lost.takeBacks === null, lost.means);
    const closed = await at({ status: "prevented", outcome: "closed", endedAt: moment(30 * MINUTE), askUntil: null });
    const closedQuestion = await at({ stage: "question", status: "warning_closed", outcome: "closed", endedAt: moment(30 * MINUTE), askUntil: null });
    check("closed without a decision, as a dispute and as a bank's question", where(closed) === "It was closed without a decision by the bank." && where(closedQuestion) === "The bank closed its question. It did not become a dispute." && means(closed) === FREE && means(closedQuestion) === FREE, `${where(closed)} / ${where(closedQuestion)}`);
    await set(toms, FRESH);

    // ----------------------------------------------------------------------
    console.log("\n3. \"Fight it\" and \"Give the money back\"");
    const beforeNeither = await snap(toms);
    const neither = await press(hana, toms, "refund");
    const none = await press(hana, toms);
    check("a choice that is neither of the two, or none at all: the website's refusal, and nothing changed", said(neither) === "refused: Choose one of the two." && said(none) === "refused: Choose one of the two." && refusal(neither) === "not_valid" && (await snap(toms)) === beforeNeither, `${said(neither)} / ${said(none)}`);
    const fought = await press(hana, toms, "fight");
    const afterFight = await rowOf(toms);
    check("\"Fight it\" is saved: the website's sentence, and nothing else in the answer", said(fought) === SAVED_FIGHT && Object.keys((fought.json as object | null) ?? {}).join(",") === "said" && afterFight.choice === "fight" && afterFight.chosenAs === "host" && afterFight.chosenAt !== null, fought.text);
    const chosen = await one(hana, toms);
    check("read again: the buttons are gone, and the screen says \"You chose: fight it.\"", chosen.choose === null && answers(chosen) === "You chose: fight it.", chosen.answered);
    const beforeTwice = await snap(toms);
    const twice = await press(hana, toms, "give_back");
    check("a second choice is refused in the website's words, and the first stands: nothing changed", said(twice) === "refused: This has already been chosen. The first choice stands." && (await rowOf(toms)).choice === "fight" && (await snap(toms)) === beforeTwice, said(twice));

    const second = await callShare(hana, tom);
    const other = await dispute(hana, tom, { paymentId: second.paymentId });
    const given = await press(hana, other, "give_back");
    check("\"Give the money back\" on another dispute is saved, and read again it says so", said(given) === SAVED_GIVE && (await rowOf(other)).choice === "give_back" && answers(await one(hana, other)) === "You chose: give the money back." && (await one(hana, other)).choose === null, said(given));

    const third = await callShare(hana, tom);
    const late = await dispute(hana, tom, { paymentId: third.paymentId }, { askUntil: new Date(Date.now() - 1000) });
    const lateRead = await one(hana, late);
    const beforeLate = await snap(late);
    const latePress = await press(hana, late, "fight");
    check("a second after the moment her time ended: no buttons, the press is refused in the website's words, and nothing changed", lateRead.choose === null && said(latePress) === `refused: ${NOTHING}` && (await snap(late)) === beforeLate, said(latePress));
    for (const [label, changes] of [
      ["a bank's question", { stage: "question", status: "warning_needs_response", askUntil: null }],
      ["a dispute nobody is asked about", { askUntil: null }],
      ["one the bank takes no answer to", { noAnswer: true }],
      ["one that is left alone (the card network's own rules)", { compliance: true }],
      ["one that is already with the bank", { status: "under_review" }],
    ] as Array<[string, Partial<typeof D.$inferInsert>]>) {
      await set(late, { ...FRESH, ...changes });
      const before = await snap(late);
      const pressed = await press(hana, late, "fight");
      check(`a choice on ${label}: refused in the website's words, no buttons, and nothing changed`, said(pressed) === `refused: ${NOTHING}` && refusal(pressed) === "not_valid" && (await snap(late)) === before && (await one(hana, late)).choose === null, said(pressed));
    }

    // ----------------------------------------------------------------------
    console.log("\n4. The line on her home screen, and a touched notification");
    check("while no dispute waits for her choice, her home screen has no line", (await homeLine(hana)) === null);
    const fourth = await callShare(hana, tom);
    const later = await dispute(hana, tom, { paymentId: fourth.paymentId });
    const soonUntil = new Date(Math.floor((now.getTime() + 5 * HOUR) / 1000) * 1000);
    const fifth = await callShare(hana, tom);
    const sooner = await dispute(hana, tom, { paymentId: fifth.paymentId }, { askUntil: soonUntil });
    const line = await homeLine(hana);
    check("two disputes wait: the line is about the one whose time ends first, with that moment as a moment (and the language of its sentence) and the dispute's number", JSON.stringify(line) === JSON.stringify({ id: sooner, words: ["A bank dispute waits for your answer until ", { time: soonUntil.toISOString(), written: "en" }, "."] }), line);
    check("Tom, the customer, has no such line", (await homeLine(tom)) === null);
    const olgasCall = await callShare(olga, tom);
    const olgas = await dispute(olga, tom, { paymentId: olgasCall.paymentId });
    const phone = await phoneProbe(hana.id);
    probes.push(phone);
    await P.queueConnectWrote(db, { to: hana.id, key: `appdisp-${RUN}-hers`, cause: "dispute_choice", aboutId: sooner });
    await P.queueConnectWrote(db, { to: hana.id, key: `appdisp-${RUN}-not-hers`, cause: "dispute_choice", aboutId: olgas });
    const wrote = await phone.wrote();
    const hers = wrote.find((row) => row.aboutId === sooner);
    const notHers = wrote.find((row) => row.aboutId === olgas);
    const handed = await phone.sent();
    /** What became of one row of a phone: "taken" when it was handed over, "not_wanted" when it was not worth sending. */
    const statusOf = async (probe: typeof phone, id: string | undefined) => (await probe.wrote()).find((row) => row.id === id)?.status;
    check("her phone is told \"Connect has written to you.\" once, and the row that was handed over is the one about her own dispute; touched, it leads to this screen with the dispute's number", wrote.length === 2 && JSON.stringify(handed) === ONE && (await statusOf(phone, hers?.id)) === "taken" && JSON.stringify(await phone.opened(hers?.id ?? "")) === JSON.stringify({ screen: "dispute", id: sooner }), `${handed.length} handed over; ${JSON.stringify(wrote).slice(0, 300)}`);
    check("the one that names somebody else's dispute was not handed over, and touched it leads nowhere", (await statusOf(phone, notHers?.id)) === "not_wanted" && (await phone.opened(notHers?.id ?? "")) === null, await statusOf(phone, notHers?.id));
    check("(she chooses in the dispute whose time ends first)", said(await press(hana, sooner, "fight")) === SAVED_FIGHT);
    check("touched after her choice, the notification leads nowhere", (await phone.opened(hers?.id ?? "")) === null);
    const next = await homeLine(hana);
    check("after her choice the line is about the other dispute", JSON.stringify(next) === JSON.stringify({ id: later, words: ["A bank dispute waits for your answer until ", { time: askUntil.toISOString(), written: "en" }, "."] }), next);
    await set(later, { askUntil: new Date(Date.now() - 1000) });
    check("and once that one's time is over, the line is gone", (await homeLine(hana)) === null);

    // ----------------------------------------------------------------------
    console.log("\n5. The earnings screen: the short list, and the way from a held-back payment to its dispute");
    // Olga: the one that waits (above), one that is with the bank, and eight that are over.
    const olgasSecond = await callShare(olga, tom);
    const withBankId = await dispute(olga, tom, { paymentId: olgasSecond.paymentId }, { ...FOUGHT, status: "under_review", openedAt: moment(3 * DAY) });
    // A call's share she has not collected, held back by a dispute that was lost long ago.
    const heldCall = await callShare(olga, tom, false);
    const oldLost = await dispute(olga, tom, { paymentId: heldCall.paymentId }, over("lost", 40 * DAY));
    // Six that ended on the six days before today, over a payment she had collected.
    const olgasThird = await callShare(olga, tom);
    const endedDaysAgo: string[] = [];
    for (const days of [1, 2, 3, 4, 5, 6]) endedDaysAgo.push(await dispute(olga, tom, { paymentId: olgasThird.paymentId }, over("won", days * DAY)));
    // And one that ran for months and ended an hour ago.
    const longRun = await dispute(olga, tom, { paymentId: olgasThird.paymentId }, { ...over("won", HOUR), openedAt: moment(200 * DAY) });
    const olgasBox = await earnings(olga);
    const shown = olgasBox.disputes;
    check("the list has the heading \"Bank disputes\", and these parts and no other (with the entry's whole line, plans/171): no count and no sum", shown?.title === "Bank disputes" && Object.keys(shown).sort().join(",") === "entries,title" && shown.entries.every((entry) => Object.keys(entry).sort().join(",") === "about,amount,id,line,where" && entry.line === `${entry.amount}: ${entry.where}`), shown);
    check(
      "the open ones first, then the latest five that are over, by the day they ended: the one that ran for months and ended today leads them",
      JSON.stringify(shown?.entries.map((entry) => entry.id)) === JSON.stringify([olgas, withBankId, longRun, ...endedDaysAgo.slice(0, 4)]),
      shown?.entries.map((entry) => entry.where),
    );
    check("an entry is the opening sentence, the amount and where it stands", shown?.entries[0].about === `${tom.name}'s bank has opened a dispute over the payment for your call with ${tom.name} on ${whenFor(NY, olgasCall.call.startsAt)}.` && shown.entries[0].amount === "$40.00" && shown.entries[0].where === "The bank is waiting for an answer." && shown.entries[1].where === "The bank is deciding. That can take up to three months." && shown.entries[2].where === "It has ended: the payment stands.", shown?.entries[0]);
    const heldLine = olgasBox.waiting?.lines.find((one) => one.callId === heldCall.call.id);
    check("the dispute that was lost long ago is no longer in the list, and the line of the payment it holds back still leads to it", !shown?.entries.some((entry) => entry.id === oldLost) && JSON.stringify(heldLine?.dispute) === JSON.stringify({ id: oldLost, read: READ }) && flat(heldLine?.words).endsWith(", $12.38: the customer's bank decided for the customer on this charge"), heldLine);
    check("and by that number its screen opens", where(await one(olga, oldLost)) === "It has ended: the bank decided for the customer.");
    // A dispute on her payment that is written as somebody else's (it should never be): the line says what the website says, and leads nowhere.
    const heldToo = await callShare(olga, tom, false);
    const foreign = await dispute(boss, tom, { paymentId: heldToo.paymentId });
    hiddenMarks.push(foreign);
    const foreignLine = (await earnings(olga)).waiting?.lines.find((one) => one.callId === heldToo.call.id);
    check("a held-back line whose dispute is not her own: the website's words, and no way", foreignLine !== undefined && foreignLine.dispute === null && flat(foreignLine.words).endsWith("the customer's bank is disputing this charge"), foreignLine);
    await db.delete(D).where(eq(D.id, foreign));

    // ----------------------------------------------------------------------
    console.log("\n6. A dispute over a membership's month, in each position of the apps' switch");
    const [membership] = await db.insert(schema.memberships).values({ hostId: mona.id, customerId: tom.id, status: "ended", period: 1 }).returning({ id: schema.memberships.id });
    const [agreement] = await db.insert(schema.membershipAgreements).values({ membershipId: membership.id, requestId: randomUUID(), kind: "joined", offerVersion: 1, pricePer15Cents: 750, minutes: 120, firstMonthNumber: 1, at: new Date(now.getTime() - 40 * DAY) }).returning({ id: schema.membershipAgreements.id });
    const [month] = await db
      .insert(schema.membershipMonths)
      .values({ membershipId: membership.id, period: 1, number: 2, agreementId: agreement.id, originKey: `appdisp-${RUN}-month`, pricePer15Cents: 750, includedMinutes: 120, totalCents: 6000, feePercentBps: 0, feeFixedCents: 0, feeForeignCardBps: 0, startsAt: new Date(now.getTime() - 35 * DAY), endsAt: new Date(now.getTime() - 5 * DAY) } as typeof schema.membershipMonths.$inferInsert)
      .returning({ id: schema.membershipMonths.id });
    hiddenMarks.push(month.id, membership.id);
    const monthDispute = await dispute(mona, tom, { monthId: month.id });
    const MONTH = `${tom.name}'s bank has opened a dispute over a payment for ${tom.name}'s membership with you (month 2).`;
    const monasPhone = await phoneProbe(mona.id);
    probes.push(monasPhone);
    for (const position of ["off", "use_only"] as const) {
      await setSwitches({ memberships: "everyone", appMemberships: position });
      const page = await one(mona, monthDispute);
      check(`while the apps' switch for memberships is "${position}": she reads it as a payment for the membership, with the buttons, in her list and on her home screen`, page.about === MONTH && page.choose !== null && (await homeLine(mona))?.id === monthDispute && (await list(mona))?.entries[0]?.about === MONTH, page.about);
    }
    // The notification follows part 12's narrower rule: about a month's money only while memberships are fully on for the apps.
    await P.queueConnectWrote(db, { to: mona.id, key: `appdisp-${RUN}-month`, cause: "dispute_choice", aboutId: monthDispute });
    const [aboutMonth] = await monasPhone.wrote();
    check("a notification about it, written all the same while the switch is \"use only\", is not handed to her phone and leads nowhere; her home screen still has the line", (await monasPhone.sent()).length === 0 && (await statusOf(monasPhone, aboutMonth?.id)) === "not_wanted" && (await monasPhone.opened(aboutMonth?.id ?? "")) === null && (await homeLine(mona))?.id === monthDispute);
    await setSwitches({ appMemberships: "on" });
    check("with memberships fully on for the apps, touched it leads to the dispute's screen", JSON.stringify(await monasPhone.opened(aboutMonth?.id ?? "")) === JSON.stringify({ screen: "dispute", id: monthDispute }));
    await P.queueConnectWrote(db, { to: mona.id, key: `appdisp-${RUN}-month-on`, cause: "dispute_choice", aboutId: monthDispute });
    const arrived = (await monasPhone.wrote()).find((row) => row.eventKey === `appdisp-${RUN}-month-on`);
    const handedOn = await monasPhone.sent();
    check("one written while memberships are fully on is handed to her phone, and touched it leads to the dispute's screen", JSON.stringify(handedOn) === ONE && (await statusOf(monasPhone, arrived?.id)) === "taken" && JSON.stringify(await monasPhone.opened(arrived?.id ?? "")) === JSON.stringify({ screen: "dispute", id: monthDispute }), `${handedOn.length} handed over`);
    await setSwitches({ appMemberships: "use_only" });
    check("the switch is turned down after it arrived: touched now, before she has chosen, it leads nowhere, and her home screen still has the line", (await monasPhone.opened(arrived?.id ?? "")) === null && (await homeLine(mona))?.id === monthDispute);
    check("she chooses while the switch is \"use only\": saved, and the line on her home screen is gone", said(await press(mona, monthDispute, "give_back")) === SAVED_GIVE && (await rowOf(monthDispute)).choice === "give_back" && (await homeLine(mona)) === null);
    await switchesBack();

    // ----------------------------------------------------------------------
    console.log("\n7. A paused host");
    {
      const call = await callShare(paula, tom);
      const paulas = await dispute(paula, tom, { paymentId: call.paymentId });
      await db.update(schema.user).set({ pausedAt: new Date() }).where(eq(schema.user.id, paula.id));
      const paused = await one(paula, paulas);
      const pressed = await press(paula, paulas, "fight");
      check("a paused host reads her dispute with its buttons, and her choice is saved", paused.choose !== null && said(pressed) === SAVED_FIGHT && (await rowOf(paulas)).choice === "fight" && (await one(paula, paulas)).choose === null, said(pressed));
    }

    // ----------------------------------------------------------------------
    console.log("\n8. A lost dispute with money taken back: the way there, and back");
    const sixth = await callShare(hana, tom);
    const lostId = await dispute(hana, tom, { paymentId: sixth.paymentId }, over("lost", 2 * HOUR));
    // She owed $12.38 and all of it is paid: a person at Connect took it by hand, so the row's own remainder is nothing.
    // (It had its day to be taken on, as every take-back of money she had collected has: one without it is money that
    // was still in her Stripe account and was taken at once, which reads another sentence.)
    const [debt] = await db.insert(debts).values({ disputeId: lostId, paymentId: sixth.paymentId, hostId: hana.id, stripeTransferId: transfer(), amountCents: 0, byHandCents: 1238, status: "taken", toldAt: now, dueAt: now, takenAt: now }).returning();
    hiddenMarks.push(debt.stripeTransferId);
    const lostPage = await one(hana, lostId);
    check(
      "the box \"Money Connect takes back\": the website's heading and sentence, and one entry with what was first owed, its number and \"Read about this\"",
      JSON.stringify(lostPage.takeBacks) === JSON.stringify({ title: `Money ${APP_NAME} takes back`, words: "You had collected your share of this payment before the bank decided for the customer.", entries: [{ id: debt.id, amount: "$12.38", read: "Read about this" }] }),
      lostPage.takeBacks,
    );
    const owedReply = await asApp(`/api/app/hosting/owed/${debt.id}`, { jar: hana.jar });
    check("that take-back's own screen opens, and leads back to this dispute", owedReply.status === 200 && JSON.stringify((owedReply.json as AppOwed).dispute) === JSON.stringify({ id: lostId, read: READ }), owedReply.text.slice(0, 300));
    // The bank looks again and lets the payment stand.
    await set(lostId, { status: "won", outcome: "won" });
    await db.update(debts).set({ leftoverToldAt: now }).where(eq(debts.id, debt.id));
    const overturned = await one(hana, lostId);
    check("after the bank has let the payment stand, the box is still there, with what was first owed and never \"$0.00\"", JSON.stringify(overturned.takeBacks?.entries) === JSON.stringify([{ id: debt.id, amount: "$12.38", read: "Read about this" }]) && where(overturned) === "It has ended: the payment stands." && !JSON.stringify(overturned).includes("$0.00"), overturned.takeBacks);

    // ----------------------------------------------------------------------
    console.log("\n9. A customer whose saved name holds an email address");
    await db.update(schema.user).set({ name: `Ema <${ema.email}>` }).where(eq(schema.user.id, ema.id));
    const emasCall = await callShare(hana, ema);
    const emas = await dispute(hana, ema, { paymentId: emasCall.paymentId });
    const SAFE = `the customer's bank has opened a dispute over the payment for your call with the customer on ${whenFor(NY, emasCall.call.startsAt)}.`;
    const nameless = await one(hana, emas);
    const inList = (await list(hana))?.entries.find((entry) => entry.id === emas);
    check("the opening sentence says \"the customer\" in both places, on the screen and in the list, and the address is in neither", nameless.about === SAFE && inList?.about === SAFE && !JSON.stringify([nameless, inList]).includes(ema.email), nameless.about);
    // The same through the way to a take-back: Ema's bank won another dispute after Hana had collected her share.
    const emasSecond = await callShare(hana, ema);
    const emasLost = await dispute(hana, ema, { paymentId: emasSecond.paymentId }, over("lost", 3 * HOUR));
    const [emasDebt] = await db.insert(debts).values({ disputeId: emasLost, paymentId: emasSecond.paymentId, hostId: hana.id, stripeTransferId: transfer(), amountCents: 1238, status: "told", toldAt: now }).returning();
    hiddenMarks.push(emasDebt.stripeTransferId);
    const toTakeBack = (await one(hana, emasLost)).takeBacks?.entries[0];
    const emasOwed = await asApp(`/api/app/hosting/owed/${toTakeBack?.id}`, { jar: hana.jar });
    const emasOpening = flat((emasOwed.json as AppOwed | null)?.lines?.[0]);
    check("touching \"Read about this\" on her lost dispute: the take-back's screen says \"the customer\" in both places too, and the address is nowhere in its answer", toTakeBack?.id === emasDebt.id && emasOwed.status === 200 && emasOpening.startsWith(`The dispute the customer's bank had opened over the payment for your call with the customer on ${whenFor(NY, emasSecond.call.startsAt)} is lost:`) && !emasOwed.text.includes(ema.email), emasOpening);

    // ----------------------------------------------------------------------
    console.log("\n10. What the app never shows: a dispute over a contribution, and one over a tip");
    hiddenWords.push("River Diary");
    // The tip's dispute has an amount, a reason and moments of its own, used for nothing else in this run.
    const TIP = { amountCents: 777, reason: "duplicate", openedAt: new Date("2026-10-03T07:13:11.000Z"), askUntil: new Date(Math.floor((now.getTime() + 7 * HOUR) / 1000) * 1000 + 13 * MINUTE + 17_000) };
    // Each moment both ways: as a moment, and as the server would write it out for an account of this run (all have New York).
    hiddenWords.push("$7.77", "charged twice", TIP.openedAt.toISOString(), whenFor(NY, TIP.openedAt));
    hiddenMarks.push(TIP.askUntil.toISOString(), whenFor(NY, TIP.askUntil));
    // Ida's only disputes: one over a tip, one over a contribution to her project.
    const overTip = await dispute(ida, gil, { contributionPaymentId: await otherPayment(ida, gil, "tip") }, TIP);
    const overProject = await dispute(ida, gil, { contributionPaymentId: await otherPayment(ida, gil, { project: `Ida's River Diary ${RUN}` }) });
    for (const [label, changes] of [
      ["open and waiting for a choice", {}],
      ["already chosen", { choice: "fight", chosenAs: "host", chosenAt: moment(HOUR) }],
      ["with its time over", { askUntil: moment(HOUR) }],
    ] as Array<[string, Partial<typeof D.$inferInsert>]>) {
      await set(overTip, { choice: null, chosenAs: null, chosenAt: null, askUntil: TIP.askUntil, ...changes });
      await set(overProject, { choice: null, chosenAs: null, chosenAt: null, askUntil, ...changes });
      const before = JSON.stringify([await rowOf(overTip), await rowOf(overProject)]);
      const gone = await get(ida, unknown);
      const gonePress = await press(ida, unknown, "fight");
      check(`${label}: asked for by its number, each answers exactly as one that does not exist (the same status and the same words)`, refusal(gone) === "not_found" && same(await get(ida, overTip), gone) && same(await get(ida, overProject), gone), `${gone.status} ${gone.text}`);
      check(
        `${label}: a press on either is refused exactly as on one that does not exist, also with a choice that is neither of the two, so nothing can be learnt about it`,
        refusal(gonePress) === "not_found" && same(await press(ida, overTip, "fight"), gonePress) && same(await press(ida, overProject, "give_back"), gonePress) && same(await press(ida, overTip, "refund"), gonePress),
        `${gonePress.status} ${gonePress.text}`,
      );
      check(`${label}: both rows are exactly as they were`, JSON.stringify([await rowOf(overTip), await rowOf(overProject)]) === before);
      check(`${label}: nothing in her list, and no line on her home screen`, (await list(ida)) === null && (await homeLine(ida)) === null);
    }
    // Hana: the same two beside her own disputes. The tip's time would end before that of the dispute her home screen names.
    const hanasList = JSON.stringify(await list(hana));
    const hanasLine = JSON.stringify(await homeLine(hana));
    check("(Hana's home screen names the dispute over her call with Ema, and her list has her disputes)", hanasLine === JSON.stringify({ id: emas, words: ["A bank dispute waits for your answer until ", { time: askUntil.toISOString(), written: "en" }, "."] }) && hanasList.includes(emas) && hanasList.includes(toms), hanasLine);
    const waitingBefore = waitingCents(await earnings(hana));
    const hanasTip = await otherPayment(hana, gil, "tip", false);
    const hiddenTip = await dispute(hana, gil, { contributionPaymentId: hanasTip }, TIP);
    const hiddenProject = await dispute(hana, gil, { contributionPaymentId: await otherPayment(hana, gil, { project: `Hana's River Diary ${RUN}` }) });
    check("with a dispute over a tip and one over a contribution beside them, her whole list and her home screen's line are exactly what they were: nothing counts the others", JSON.stringify(await list(hana)) === hanasList && JSON.stringify(await homeLine(hana)) === hanasLine, await list(hana));
    const goneForHana = await get(hana, unknown);
    const gonePressForHana = await press(hana, unknown, "fight");
    const hiddenBefore = [await snap(hiddenTip), await snap(hiddenProject)].join();
    check("asked for by number, each answers exactly as one that does not exist", same(await get(hana, hiddenTip), goneForHana) && same(await get(hana, hiddenProject), goneForHana));
    check("pressed, each is refused exactly as one that does not exist, and both rows are exactly as they were", same(await press(hana, hiddenTip, "fight"), gonePressForHana) && same(await press(hana, hiddenProject, "give_back"), gonePressForHana) && [await snap(hiddenTip), await snap(hiddenProject)].join() === hiddenBefore);
    const hanasBox = await earnings(hana);
    check(
      "the tip's share is still counted in her totals: \"Not ready yet\" is exactly $5.00 more, in the one line \"Other earnings, $5.00: not ready yet\", which leads nowhere",
      waitingCents(hanasBox) === waitingBefore + 500 && JSON.stringify(hanasBox.waiting?.lines.at(-1)) === JSON.stringify({ words: ["Other earnings, $5.00: not ready yet"], callId: null, dispute: null }),
      hanasBox.waiting,
    );
    // Ten newer disputes over the tip have ended: the latest five that are over would all be hidden ones.
    for (let i = 0; i < 10; i++) await dispute(hana, gil, { contributionPaymentId: hanasTip }, { ...over("lost", i * MINUTE), amountCents: 777, reason: "duplicate" });
    check("after ten newer hidden disputes have ended, her whole list is still exactly what it was", JSON.stringify(await list(hana)) === hanasList, await list(hana));

    // ----------------------------------------------------------------------
    console.log("\n11. What no answer of this run holds");
    const all = answered.map((reply) => reply.text).join("\n");
    check(`(${answered.length} answers of this part's addresses were kept, refusals included)`, answered.length > 80);
    // The founder's own label is "At Stripe:" with its colon. (A host's take-back rightly says that a reversal was made "at Stripe".)
    check("nothing of the founder's: not what was sent to the bank, not the last error, not the bank's deadline, not the founder's line \"At Stripe:\", not the word for a dispute about the card network's rules", ![MARKS.proof, MARKS.error, DUE_BY.toISOString(), whenFor(NY, DUE_BY), "At Stripe:"].some((mark) => all.includes(mark)) && !/compliance|deadline/i.test(all), all.match(/.{0,60}(PROOFMARK|ERRORMARK|At Stripe:|compliance|deadline).{0,60}/i)?.[0]);
    const hidden = [...hiddenMarks, ...hiddenWords];
    check("nothing of a hidden dispute: not its number, not the tip's own customer, amount, reason or moments, not a project's name, and no payment's number", hidden.every((mark) => !all.includes(mark)), hidden.filter((mark) => all.includes(mark)));
    const homes = homeReplies.join("\n");
    check(`the home screen's whole answers (${homeReplies.length} of them) hold none of this run's hidden numbers, moments and names either`, homeReplies.length > 10 && hiddenMarks.every((mark) => !homes.includes(mark)), hiddenMarks.filter((mark) => homes.includes(mark)));
    check("none of the words \"project\", \"contribut\", \"diary\", \"tip\"", !/project|contribut|diary|\btip(s|ped|ping)?\b/i.test(all), all.match(/.{0,60}(project|contribut|diary|\btip(s|ped|ping)?\b).{0,60}/i)?.[0]);
    // The one number of Stripe's an answer may hold is that of a dispute of the very host who asked, and only where a
    // dispute's address is carried (an "id"). Somebody else's number, or her own inside a sentence, is found like any other.
    const everyone = [hana, tom, olga, paula, mona, ida, gil, ema, boss];
    /**
     * One kept answer without the numbers its asker may be sent, each taken out only at the named place that carries
     * a dispute's address. Everything else of the answer stays as it came, to be looked through like any other: her
     * own number in another field or inside a sentence, and anybody else's number anywhere.
     */
    const withoutOwnAt = (reply: { path: string; text: string; jar?: Jar }): string => {
      const own = ownDisputes.get(everyone.find((person) => person.jar === reply.jar)?.id ?? "") ?? [];
      let body: unknown;
      try {
        body = JSON.parse(reply.text);
      } catch {
        return reply.text;
      }
      const blank = (holder: unknown) => {
        const held = holder as { id?: unknown } | null | undefined;
        if (held && typeof held === "object" && typeof held.id === "string" && own.includes(held.id)) held.id = "";
      };
      const at = body as { dispute?: unknown; box?: { disputes?: { entries?: unknown[] } | null; waiting?: { lines?: Array<{ dispute?: unknown }> } | null } | null } | null;
      // A dispute's own screen and the home screen's line carry it as their "id"; a take-back's screen as "dispute";
      // the earnings screen in its list of disputes and under a held-back line.
      if (/\/disputes\/[^/]+$/.test(reply.path) || reply.path === "/api/app/home") blank(body);
      if (/\/owed\/[^/]+$/.test(reply.path)) blank(at?.dispute);
      if (reply.path.endsWith("/earnings")) {
        for (const entry of at?.box?.disputes?.entries ?? []) blank(entry);
        for (const line of at?.box?.waiting?.lines ?? []) blank(line.dispute);
      }
      return JSON.stringify(body);
    };
    const withoutOwn = answered.map(withoutOwnAt).join("\n");
    check("no number of Stripe's but that of the asking host's own dispute, where a screen's address is carried", !/\b(acct|ch|pi|py|tr|trr|cus|evt|re|pm|du|dp)_[A-Za-z0-9]{6,}/.test(withoutOwn) && [...ownDisputes.values()].flat().some((id) => all.includes(`"id":"${id}"`)), withoutOwn.match(/.{0,40}\b(acct|ch|pi|py|tr|trr|cus|evt|re|pm|du|dp)_[A-Za-z0-9]{6,}.{0,40}/)?.[0]);
    check("no email address but Connect's support address", !/[\w.+-]+@[\w-]+\.[a-z]{2,}/i.test(all.split(SUPPORT_EMAIL).join("")) && all.includes(SUPPORT_EMAIL), all.split(SUPPORT_EMAIL).join("").match(/.{0,40}@[\w-]+\.[a-z]{2,}.{0,40}/i)?.[0]);
    check("no link to a page of the website", !/\/disputes\/|\/debts\/|\/host\b|https?:\/\//.test(all), all.match(/.{0,40}(\/disputes\/|\/debts\/|\/host\b|https?:\/\/).{0,40}/)?.[0]);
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
    for (const probe of probes) await quietly(probe.remove());
    for (const lost of await db.select({ id: schema.user.id }).from(schema.user).where(like(schema.user.email, `appdisp-${RUN}-%`))) if (!made.includes(lost.id)) made.push(lost.id);
    const ids = made.length ? made : ["-"];
    const some = (rows: string[]) => (rows.length ? rows : [randomUUID()]);
    const callIds = some((await db.select({ id: schema.calls.id }).from(schema.calls).where(or(inArray(schema.calls.hostId, ids), inArray(schema.calls.customerId, ids)))).map((row) => row.id));
    const contributionIds = some((await db.select({ id: schema.contributions.id }).from(schema.contributions).where(or(inArray(schema.contributions.hostId, ids), inArray(schema.contributions.contributorId, ids)))).map((row) => row.id));
    const cpIds = some((await db.select({ id: pays.id }).from(pays).where(inArray(pays.contributionId, contributionIds))).map((row) => row.id));
    const membershipIds = some((await db.select({ id: schema.memberships.id }).from(schema.memberships).where(inArray(schema.memberships.hostId, ids))).map((row) => row.id));
    const monthIds = some((await db.select({ id: schema.membershipMonths.id }).from(schema.membershipMonths).where(inArray(schema.membershipMonths.membershipId, membershipIds))).map((row) => row.id));
    const paymentIds = some((await db.select({ id: schema.payments.id }).from(schema.payments).where(or(inArray(schema.payments.callId, callIds), inArray(schema.payments.contributionPaymentId, cpIds), inArray(schema.payments.monthId, monthIds)))).map((row) => row.id));
    const steps: Array<() => Promise<unknown>> = [
      () => db.delete(schema.phoneNotices).where(inArray(schema.phoneNotices.userId, ids)),
      () => db.delete(debts).where(inArray(debts.hostId, ids)),
      () => db.delete(D).where(or(inArray(D.hostId, ids), inArray(D.customerId, ids))),
      () => db.delete(schema.ledgerEntries).where(inArray(schema.ledgerEntries.paymentId, paymentIds)),
      () => db.delete(schema.moneyOperations).where(inArray(schema.moneyOperations.paymentId, paymentIds)),
      () => db.delete(schema.payments).where(inArray(schema.payments.id, paymentIds)),
      () => db.delete(schema.membershipMonths).where(inArray(schema.membershipMonths.id, monthIds)),
      () => db.delete(schema.membershipAgreements).where(inArray(schema.membershipAgreements.membershipId, membershipIds)),
      () => db.delete(schema.memberships).where(inArray(schema.memberships.id, membershipIds)),
      () => db.delete(pays).where(inArray(pays.id, cpIds)),
      () => db.delete(schema.contributions).where(inArray(schema.contributions.id, contributionIds)),
      () => db.delete(schema.projects).where(inArray(schema.projects.hostId, ids)),
      () => db.delete(schema.calls).where(inArray(schema.calls.id, callIds)),
      () => db.delete(schema.messages).where(inArray(schema.messages.userId, ids)),
      () => db.delete(schema.admins).where(inArray(schema.admins.userId, ids)),
      () => db.delete(schema.hostSettings).where(inArray(schema.hostSettings.userId, ids)),
      () => db.delete(schema.hostProfiles).where(inArray(schema.hostProfiles.userId, ids)),
      () => db.delete(schema.emailOutbox).where(like(schema.emailOutbox.to, `appdisp-${RUN}-%`)),
      () => db.delete(schema.user).where(inArray(schema.user.id, ids)),
    ];
    // A step that fails is a failed check: what it should have removed may still be there.
    for (const step of steps) await quietly(step());
    await db.delete(schema.rateLimit);
  }

  console.log(failures === 0 ? "\nAll checks passed." : `\n${failures} check(s) FAILED.`);
  process.exit(failures === 0 ? 0 : 1);
}

main().catch((error) => {
  // Only the error's own words: an error can carry a whole row with it, and that must not be printed.
  console.error(error instanceof Error ? `${error.name}: ${error.message}` : "The script stopped on something that is not an error.");
  process.exit(1);
});
