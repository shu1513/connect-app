/**
 * Testing tool: money a host owes back, from the phone app
 * (plans/45-phone-apps/16b-money-owed-back.md), through the app's addresses:
 *
 *   GET  /api/app/hosting/earnings            (the list, under her last collection)
 *   GET  /api/app/hosting/owed/[id]           (one take-back)
 *   POST /api/app/hosting/owed/[id]/object    ("I think this is wrong")
 *
 * What is real and what is pretended:
 *   real       every reading and every press (the app's addresses, and through them the website's
 *              own functions); an objection, with its message to the host and its email to each
 *              admin; a founder's answer to an objection; what a phone is told and where a touched
 *              notification leads.
 *   pretended  the founder's approval; every call, payment, refund, bank dispute and membership
 *              month (written straight into the database, with made-up numbers of Stripe's: no
 *              money moves); each take-back and the state it is in; a payout account under a
 *              number Stripe does not know; a pause; the founder (one of this run's people).
 *
 * The taking itself is the website's, and `owed-check` tries it at Stripe. No money moves here.
 * Each reading of the earnings asks Stripe about a made-up payout account, which Stripe does not
 * know; so the app needs the Stripe test key, and without it there is no earnings box at all.
 *
 * It makes its own people (email "appowed-<run>-<name>@example.test") and removes them and what
 * they made at the end; the founder's switches are put back exactly as they were found. Like the
 * other tools of this kind it empties the count of sign-in attempts, so it only runs against a
 * database made for checking (its name must end in "_check"), with the app running on that same
 * database. Stop the always-on helper first: it would act on the made-up take-backs and disputes.
 *
 * Usage: DATABASE_URL=…/something_check npx tsx scripts/app-owed-check.ts [--app=http://localhost:3000]
 */
import { config } from "dotenv";
config({ path: ".env.local", quiet: true });

import { randomBytes, randomUUID } from "node:crypto";
import http from "node:http";
import { and, desc, eq, inArray, like, or, sql } from "drizzle-orm";
import { APP_ORIGIN } from "../src/lib/auth-rules";
import { APP_HEADER, SIGN_IN_HEADER } from "../src/lib/app-door/rules";
import type { AppEarnings, AppOwed, AppOwedList, AppPart, AppStart, Refusal } from "../src/lib/app-door/types";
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
    const request = http.request(url, { method: payload !== undefined ? "POST" : "GET", headers }, (response) => {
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
/** Everything the three addresses answered in this run, a refusal too, to be read at the end for what the apps must not have. */
const answered: Array<{ path: string; text: string; jar?: Jar }> = [];
/** The three addresses, and no other: an address that does not exist is answered by the framework's own page, which is no answer of the app. */
const INTENDED = /^\/api\/app\/hosting\/(earnings|owed\/[^/]+(\/object)?)$/;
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
/** A sentence that came in parts, as one line. A moment left for the phone to write would read as "[2026-12-01T18:30:00.000Z]": on these screens there is none, the server writes each time out. */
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
  await db.delete(schema.rateLimit);
  const { setSwitches } = await import("../src/lib/safety/switches");
  const { createPaymentForCall } = await import("../src/lib/payments/hold");
  // The sentences about money owed back, filled in, in English (plans/171, piece 4h: they are whole sentences of the areas "owed" and "owed-terms" now).
  const { owedLines, OWED_TOLD_ENGLISH } = await import("../src/lib/disputes/owed-lines");
  const W = owedLines(OWED_TOLD_ENGLISH);
  const { answerObjection } = await import("../src/lib/disputes/takeback");
  const P = await import("../src/lib/notifications/phone-notices");
  const { SUPPORT_EMAIL } = await import("../src/lib/terms");
  const { whenFor } = await import("../src/lib/booking/emails");
  /** A moment as the server writes it on these screens: for the time zone saved on the host's account (every person of this run has New York), in the emails' words (plans/58-one-time-zone-on-a-screen.md). */
  const when = (moment: Date) => whenFor({ timeZone: "America/New_York" }, moment);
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
    const person = { name: `Owedcheck ${name} ${RUN}`, email: `appowed-${RUN}-${name}@example.test`, password: randomBytes(12).toString("base64url"), jar: new Map() as Jar };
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

  const OWED = (id: string) => `/api/app/hosting/owed/${id}`;
  const get = (who: Person | null, id: string) => asApp(OWED(id), { jar: who?.jar });
  const one = async (who: Person, id: string): Promise<AppOwed> => {
    const reply = await get(who, id);
    if (reply.status !== 200) throw new Error(`The take-back ${id} could not be read by ${who.name}: ${reply.status} ${reply.text.slice(0, 200)}`);
    return reply.json as AppOwed;
  };
  const object = (who: Person | null, id: string, objection?: unknown) => asApp(`${OWED(id)}/object`, { jar: who?.jar, body: { objection } });
  /** The list on her earnings screen, or null when there is none. */
  const list = async (who: Person): Promise<AppOwedList | null> => {
    const reply = await asApp("/api/app/hosting/earnings", { jar: who.jar });
    if (reply.status !== 200) throw new Error(`The earnings of ${who.name} could not be read: ${reply.status} ${reply.text.slice(0, 200)}`);
    const { box } = reply.json as AppEarnings;
    // The list lives inside the earnings box, and the app draws no box without Stripe's key.
    if (!box) throw new Error(`${who.name} has no earnings box. The app at ${BASE} needs the Stripe test key (sk_test_...) in its settings.`);
    return box.owed;
  };
  const entryOf = async (who: Person, id: string) => flat((await list(who))?.entries.find((entry) => entry.id === id)?.words);
  const lines = (page: AppOwed) => page.lines.map(flat);
  const rowOf = async (id: string) => (await db.select().from(debts).where(eq(debts.id, id)))[0];
  const set = (id: string, values: Partial<typeof debts.$inferInsert>) => db.update(debts).set(values).where(eq(debts.id, id));

  /** Pretended: the person is a host whose profile is approved, with a payout account under a number Stripe does not know (so that there is an earnings box). */
  async function asHost(person: Person, name: string) {
    await db.insert(schema.hostProfiles).values({ userId: person.id, handle: `ao${RUN}${name}`, handleKey: `ao${RUN}${name}`, displayName: `${name} Owes ${RUN}`, pricePer15Cents: 2000, status: "approved", usConfirmedAt: now, country: "US" });
    await db.insert(schema.hostSettings).values({ userId: person.id, stripeAccountId: `acct_appowed${RUN}${name}`, payoutsReady: true });
  }
  const transfer = () => `tr_appowed${randomUUID().replace(/-/g, "")}`;
  let calls = 0;
  /** Pretended: a call these two had some days ago, whose payment was charged and whose share was sent to the host (made-up numbers: no money moved). */
  async function callShare(host: Person, customer: Person) {
    const startsAt = new Date(Math.floor((now.getTime() - 5 * DAY) / 1000) * 1000 - ++calls * HOUR);
    const endsAt = new Date(startsAt.getTime() + 30 * MINUTE);
    const call = await db.transaction(async (tx) => {
      const [row] = await tx.insert(schema.calls).values({ hostId: host.id, customerId: customer.id, startsAt, endsAt, roomName: `appowed-${randomUUID()}`, pricePer15Cents: 2000, closedAt: new Date(endsAt.getTime() + MINUTE) }).returning();
      await createPaymentForCall(tx, row);
      return row;
    });
    const [payment] = await db.select().from(schema.payments).where(eq(schema.payments.callId, call.id));
    await db
      .update(schema.payments)
      .set({ status: "charged", heldAt: startsAt, chargedCents: 2571, chargeReason: "attendance", chargedAt: new Date(endsAt.getTime() + 5 * MINUTE), originalFeeCents: 95, originalHostShareCents: 2476, stripeChargeId: `ch_appowed${randomUUID().replace(/-/g, "")}`, transferStatus: "sent", transferCents: 2476, stripeTransferId: transfer(), transferredAt: new Date(now.getTime() - 3 * DAY) })
      .where(eq(schema.payments.id, payment.id));
    return { call, paymentId: payment.id };
  }
  /** Pretended: money that the app never names: the share of a tip for a call, or of a contribution to a project with this name. */
  async function otherShare(host: Person, giver: Person, what: "tip" | { project: string }) {
    const takenAt = new Date(now.getTime() - 8 * DAY - ++calls * MINUTE);
    const ended = { hostId: host.id, contributorId: giver.id, amountCents: 546, status: "ended", endedAt: takenAt, endedHow: "paid", requestKey: randomUUID() };
    let contributionId: string;
    if (what === "tip") {
      const [call] = await db.insert(schema.calls).values({ hostId: host.id, customerId: giver.id, startsAt: new Date(takenAt.getTime() - HOUR), endsAt: new Date(takenAt.getTime() - 30 * MINUTE), roomName: `appowed-${randomUUID()}`, pricePer15Cents: 0, closedAt: takenAt }).returning();
      [{ id: contributionId }] = await db.insert(schema.contributions).values({ ...ended, kind: "tip", callId: call.id, tipCents: 500 }).returning({ id: schema.contributions.id });
    } else {
      const [project] = await db.insert(schema.projects).values({ hostId: host.id, name: what.project, startedAt: takenAt }).returning({ id: schema.projects.id });
      [{ id: contributionId }] = await db.insert(schema.contributions).values({ ...ended, kind: "once", projectId: project.id }).returning({ id: schema.contributions.id });
    }
    const charge = `ch_appowed${randomUUID().replace(/-/g, "")}`;
    const [payment] = await db.insert(pays).values({ contributionId, number: 1, originKey: `appowed-${randomUUID()}`, amountCents: 546, feePercentBps: 0, feeFixedCents: 0, feeForeignCardBps: 0, stripeChargeId: charge, status: "taken", takenAt, takenCents: 546 }).returning({ id: pays.id });
    const [share] = await db
      .insert(schema.payments)
      .values({ kind: "contribution", contributionPaymentId: payment.id, coversFrom: takenAt, coversUntil: takenAt, pricePer15Cents: 0, bookedCents: 546, feePercentBps: 0, feeFixedCents: 0, feeForeignCardBps: 0, status: "charged", chargedCents: 546, chargedAt: takenAt, originalFeeCents: 46, originalHostShareCents: 500, stripeChargeId: charge, transferStatus: "sent", transferCents: 500, stripeTransferId: transfer(), transferredAt: now })
      .returning({ id: schema.payments.id });
    return share.id;
  }
  /** What a person at Connect typed in this run, each with a mark of its own: none of it may be in any answer. */
  const TYPED = { reason: `REASONMARK${RUN}: Ben's $5 tip was for the River diary project`, answer: `ANSWERMARK${RUN}: the contribution to her project stands`, note: `NOTEMARK${RUN}`, refusal: `REFUSALMARK${RUN} tr_notreal123456` };
  const hidden: string[] = Object.values(TYPED).map((typed) => typed.split(/[ :]/)[0]);
  /**
   * The numbers of this run's bank disputes, by their host. A host's own are the only numbers of Stripe's an answer to
   * that host may hold, and only where a dispute's address is carried: the way from a take-back to its dispute, and
   * her list of disputes.
   */
  const ownDisputes = new Map<string, string[]>();
  let refundNo = 0;
  /**
   * Pretended: Connect refunded $20.00 of this payment after the host had collected, her share went from $24.76 to
   * $12.38, and the take-back for it stands as given. `founder` is the admin of this run, who "decided" the refund.
   */
  async function refundDebt(host: Person, paymentId: string, founder: Person, values: Partial<typeof debts.$inferInsert> = {}) {
    const [refund] = await db
      .insert(schema.refunds)
      .values({ paymentId, amountCents: 2000, decidedBy: founder.id, decidedAs: "admin", reason: TYPED.reason, status: "done", finishedAt: now, afterCollection: true, shareBeforeCents: 2476, shareAfterCents: 1238, hostOwesCents: 1238, afterCollectionNo: ++refundNo, debtLookedAt: now })
      .returning({ id: schema.refunds.id });
    const [debt] = await db.insert(debts).values({ refundId: refund.id, paymentId, hostId: host.id, stripeTransferId: transfer(), amountCents: 1238, status: "told", toldAt: now, ...values }).returning();
    hidden.push(refund.id, paymentId, debt.stripeTransferId);
    return { id: debt.id, refundId: refund.id };
  }
  /** Pretended: a bank dispute over this payment, or over this membership month, that was lost. */
  async function lostDispute(host: Person, customer: Person, over: { paymentId: string } | { monthId: string }) {
    const id = `du_appowed${randomUUID().replace(/-/g, "")}`;
    await db.insert(schema.disputes).values({ id, ...over, hostId: host.id, customerId: customer.id, amountCents: 2571, reason: "fraudulent", stage: "chargeback", status: "lost", openedAt: new Date(now.getTime() - 2 * DAY), outcome: "lost", endedAt: now });
    // (The dispute's own number is not hidden: a take-back's screen carries it as the way to the dispute's screen, part 16c.)
    ownDisputes.set(host.id, [...(ownDisputes.get(host.id) ?? []), id]);
    return id;
  }
  const disputeDebt = async (host: Person, disputeId: string, paymentId: string, values: Partial<typeof debts.$inferInsert> = {}) => {
    const [debt] = await db.insert(debts).values({ disputeId, paymentId, hostId: host.id, stripeTransferId: transfer(), amountCents: 1238, status: "told", toldAt: now, ...values }).returning();
    hidden.push(paymentId, debt.stripeTransferId);
    return debt.id;
  };
  const due = new Date(Math.floor((now.getTime() + 10 * DAY) / 1000) * 1000);
  const takenAt = new Date(Math.floor((now.getTime() - HOUR) / 1000) * 1000);
  const probes: Array<{ remove: () => Promise<void> }> = [];

  try {
    const maya = await newPerson("maya"); // the host whose take-backs go through every state
    const ben = await newPerson("ben"); // her customer, and Mona's member
    const gil = await newPerson("gil"); // gives tips and contributions
    const olga = await newPerson("olga"); // another host, who tries Maya's take-back
    const paula = await newPerson("paula"); // a host whose account is paused
    const mona = await newPerson("mona"); // a host with a lost dispute over a membership month
    const tia = await newPerson("tia"); // a host who owes back only for a tip and a contribution
    const boss = await newPerson("boss"); // a founder: gets the emails, and answers an objection
    for (const [person, name] of [[maya, "maya"], [olga, "olga"], [paula, "paula"], [mona, "mona"], [tia, "tia"]] as const) await asHost(person, name);
    await db.insert(schema.admins).values({ userId: boss.id });
    hidden.push(ben.id, gil.id, boss.id, boss.name, gil.name);

    // ----------------------------------------------------------------------
    console.log("\n1. Who may ask, and what is \"not found\"");
    const first = await callShare(maya, ben);
    const told = await refundDebt(maya, first.paymentId, boss);
    const nothing = await refundDebt(maya, first.paymentId, boss, { status: "nothing", amountCents: 0 });
    const unknown = randomUUID();
    check("nobody signed in is refused at all three addresses", refusal(await asApp("/api/app/hosting/earnings")) === "not_signed_in" && refusal(await get(null, told.id)) === "not_signed_in" && refusal(await object(null, told.id, "This is wrong, I think.")) === "not_signed_in");
    check("a number that is not one: not found, read and objected to", refusal(await get(maya, "not-a-number")) === "not_found" && refusal(await object(maya, "not-a-number", "This is wrong, I think.")) === "not_found");
    check("one that does not exist: not found, read and objected to", refusal(await get(maya, unknown)) === "not_found" && refusal(await object(maya, unknown, "This is wrong, I think.")) === "not_found");
    const HIS = "This one is not mine, but I object to it anyway.";
    const others = await get(olga, told.id);
    const othersPress = await object(olga, told.id, HIS);
    check("somebody else's take-back answers exactly as one that does not exist, read and objected to: the same status and the same words", same(others, await get(olga, unknown)) && same(othersPress, await object(olga, unknown, HIS)) && refusal(others) === "not_found" && refusal(othersPress) === "not_found", `${others.status} ${others.text} / ${othersPress.status} ${othersPress.text}`);
    const untouched = await rowOf(told.id);
    check("and Maya's take-back is as it was: no objection, still told, no day", untouched.objection === null && untouched.objectedAt === null && untouched.status === "told" && untouched.dueAt === null, untouched);
    check("one that was written as \"nothing owed\": not found, read and objected to", refusal(await get(maya, nothing.id)) === "not_found" && refusal(await object(maya, nothing.id, "This is wrong, I think.")) === "not_found" && (await rowOf(nothing.id)).status === "nothing");
    check("another address under it does not exist", [404, 405].includes((await asApp(`${OWED(told.id)}/cancel`, { jar: maya.jar, body: {} })).status));

    // ----------------------------------------------------------------------
    console.log("\n2. After a refund: the list and the screen, told without a day and with one");
    const TOLD = `$12.38 is owed back: you had collected your share of a payment that ${APP_NAME} then refunded. ${APP_NAME} asks Stripe to take it from your Stripe balance `;
    const SAY_SO = " If you think this is wrong, you can say so on its page; nothing is taken then until we have answered you.";
    const noDay = await list(maya);
    check("the list: the website's heading, and one entry with its number, its sentence and \"Read about this\"", noDay?.title === W.listTitle && noDay.entries.length === 1 && noDay.entries[0].id === told.id && noDay.entries[0].read === "Read about this" && flat(noDay.entries[0].words) === `${TOLD}not before 14 days after our email about it reached you.${SAY_SO}`, noDay);
    check("the list has these parts and no other: no count and no sum", Object.keys(noDay ?? {}).sort().join(",") === "entries,title" && Object.keys(noDay?.entries[0] ?? {}).sort().join(",") === "id,read,words");
    const page = await one(maya, told.id);
    const WHAT = `the payment for your call with ${ben.name} on `;
    check("the screen has these parts and no other", Object.keys(page).sort().join(",") === "dispute,id,lines,object,title,write" && page.id === told.id && page.title === "Money owed back after a refund");
    check("one after a refund has no way to a bank dispute", page.dispute === null);
    check("what was refunded: the amount stressed, and the call's time written out for her account's time zone, as in her email", JSON.stringify(joined(page.lines[0])) === JSON.stringify(joined([`${APP_NAME} has given ${ben.name} `, { bold: "$20.00" }, ` back for ${WHAT}${when(first.call.startsAt)}. You had already collected your share of that payment, so the money came from ${APP_NAME}.`])) && /\b(EST|EDT)\. You had/.test(flat(page.lines[0])), page.lines[0]);
    check("the reason a person at Connect typed is not sent: the fixed sentence stands in its place", lines(page)[1] === `Why ${APP_NAME} decided this refund: The reason is in the email we sent you, and on the website.`, lines(page)[1]);
    check("her share before and after, and what she owes", lines(page)[2] === "Your share of that payment was $24.76 before this refund and is $12.38 after it. What I owe back: $12.38.", lines(page)[2]);
    check("where it stands, with no day yet; and nothing after it", lines(page)[3] === `${APP_NAME} asks Stripe to take it back from your Stripe balance, not before 14 days after our email about it reached you. Until then nothing is taken.` && page.lines.length === 4, lines(page));
    check("the box is offered with the website's label and button and the two lengths; no line about writing to Connect", JSON.stringify(page.object) === JSON.stringify({ label: W.objectLabel, button: "I think this is wrong", min: 10, max: 2000 }) && page.write === null, page.object);

    await set(told.id, { dueAt: due, firstDueAt: due });
    check("with its day: the list names it, written out for her account's time zone", (await entryOf(maya, told.id)) === `${TOLD}from ${when(due)}.${SAY_SO}`, await entryOf(maya, told.id));
    const withDay = await one(maya, told.id);
    check("and so does the screen", JSON.stringify(joined(withDay.lines[3])) === JSON.stringify(joined(["From ", when(due), `, ${APP_NAME} asks Stripe to take it back from your Stripe balance. Until then nothing is taken.`])) && withDay.object !== null, withDay.lines[3]);
    // One time zone on the screen (plans/58-one-time-zone-on-a-screen.md): the call's time and the day it is taken from are both
    // written by the server for her account's zone, and nothing is left for the phone to write in its own.
    const zones = JSON.stringify(withDay).match(/\d{1,2}:\d{2}\s[AP]M\s([A-Z]{2,5}|GMT[+-]\d+)/g)?.map((time) => time.split(/\s/).pop()) ?? [];
    check("one time zone on the screen: both of its times are in New York time, and none is left for the phone", zones.length === 2 && zones.every((zone) => zone === "EST" || zone === "EDT") && !JSON.stringify(withDay).includes('"time":') && !JSON.stringify(await list(maya)).includes('"time":'), zones.join(" "));
    await set(told.id, { dueAt: null, noticeProblemToldAt: now });
    check("the email not confirmed as delivered: both say so", (await entryOf(maya, told.id)).includes("We could not reach you by email about this, so nothing is taken for now; please check the email address of your account.") && lines(await one(maya, told.id))[3] === "We could not confirm that our email about this reached you, so nothing is taken for now. Please check the email address of your account, or write to us.");
    // A day that has come, and Stripe refused within the last day (so nothing tries it again meanwhile); a person at Connect is checking something.
    await set(told.id, { noticeProblemToldAt: null, dueAt: new Date(now.getTime() - MINUTE), refusedAt: new Date(), firstRefusedAt: new Date(), refusal: TYPED.refusal, handToldAt: now });
    const refused = lines(await one(maya, told.id));
    check("Stripe could not take it yet, and a person at Connect is checking something: the website's two sentences, without what Stripe said", refused.includes(W.refused) && refused.includes(W.handHold) && refused.length === 6, refused);
    await set(told.id, { dueAt: due, refusedAt: null, firstRefusedAt: null, refusal: null, handToldAt: null, amountCents: 738, byHandCents: 500 });
    const byHand = lines(await one(maya, told.id));
    check("a part a person at Connect took by hand: what is still owed, and the website's paragraph about that part", byHand[2].endsWith("What I still owe back: $7.38.") && byHand[3] === `$5.00 more was owed and has been taken already, by a reversal a person at ${APP_NAME} made at Stripe.`, byHand);
    await set(told.id, { amountCents: 1238, byHandCents: 0 });

    // ----------------------------------------------------------------------
    console.log("\n3. \"I think this is wrong\"");
    const short = await object(maya, told.id, "Too short");
    const long = await object(maya, told.id, "x".repeat(2001));
    const none = await object(maya, told.id);
    check("too short, too long, or no text at all: the website's refusals, and nothing changed", said(short) === "refused: Please say in a sentence or two why you think this is wrong." && said(long) === "refused: Please keep it under 2,000 characters." && said(none) === "refused: Please say in a sentence or two why you think this is wrong." && refusal(short) === "not_valid" && (await rowOf(told.id)).status === "told", `${said(short)} / ${said(long)} / ${said(none)}`);
    // What she writes is hers, and can be about anything: it is saved for the website and never sent back to the app.
    const HERS = `HERSMARK${RUN}: Ben's $5 tip was for my River diary project.`;
    hidden.push(`HERSMARK${RUN}`);
    const pressed = await object(maya, told.id, HERS);
    const held = await rowOf(told.id);
    check("the objection is taken: the website's sentence, and nothing else in the answer", said(pressed) === `We have your objection. Nothing is taken until a person at ${APP_NAME} has answered you.` && Object.keys((pressed.json as object | null) ?? {}).join(",") === "said", pressed.text);
    check("it is held: no day any more, and her words are saved for the website", held.status === "objected" && held.dueAt === null && held.objection === HERS && held.objectedAt !== null);
    const hostTold = await db.select().from(schema.messages).where(and(eq(schema.messages.userId, maya.id), like(schema.messages.key, `takeback:${told.id}:objected:host:%`)));
    const foundersTold = await db.select().from(schema.emailOutbox).where(like(schema.emailOutbox.dedupeKey, `takeback:${told.id}:objected:founder:%`));
    const admins = await db.select({ email: schema.user.email }).from(schema.admins).innerJoin(schema.user, eq(schema.user.id, schema.admins.userId));
    check("she is told once, and every admin gets one email with her words (this run's founder among them), and nobody else does", hostTold.length === 1 && foundersTold.length === admins.length && admins.some((admin) => admin.email === boss.email) && admins.every((admin) => foundersTold.filter((mail) => mail.to === admin.email && mail.body.includes(HERS)).length === 1), `${hostTold.length} message(s), ${foundersTold.length} email(s), ${admins.length} admin(s)`);
    const twice = await object(maya, told.id, "I object once more, with other words this time.");
    const after = await rowOf(told.id);
    check("sent twice: one objection, and the second press is told so", said(twice) === "refused: We already have your objection. Nothing is taken until we have answered you." && after.objection === HERS && after.objectedAt?.getTime() === held.objectedAt?.getTime(), said(twice));
    const objected = await one(maya, told.id);
    check("the list and the screen say where it stands; the box is gone", (await entryOf(maya, told.id)) === "$12.38 is owed back, and you told us this is wrong. Nothing is taken until we have answered you." && lines(objected)[3] === "You told us this is wrong. Nothing is taken until we have answered you." && objected.object === null && objected.write === null && objected.lines.length === 4, lines(objected));

    check("(a founder answers her objection in writing)", (await answerObjection({ debtId: told.id, adminId: boss.id, answer: TYPED.answer })) === true);
    const answeredPage = await one(maya, told.id);
    check("answered: the fixed sentence in the place of our answer, where it stands, the line with the support address, and no box", lines(answeredPage)[3] === `We have answered your objection. ${APP_NAME} asks Stripe to take it back, not before 3 days after our answer reached you by email.` && lines(answeredPage)[4] === "Our answer: The reason is in the email we sent you, and on the website." && answeredPage.write === `If you think this is wrong, write to ${SUPPORT_EMAIL}.` && answeredPage.object === null, answeredPage);
    check("an objection after our answer is refused in the website's words", said(await object(maya, told.id, "I still think that this is wrong.")) === "refused: We have answered your objection. If you still think this is wrong, please write to us.");
    check("the list after our answer", (await entryOf(maya, told.id)) === `${TOLD}not before 3 days after our answer to your objection reached you by email.`, await entryOf(maya, told.id));

    await set(told.id, { status: "taking" });
    check("being taken: both say so", (await entryOf(maya, told.id)) === "$12.38 is being taken back now." && lines(await one(maya, told.id))[3] === "Stripe is being asked to take it back now.");
    await set(told.id, { status: "taken", takenAt, stripeReversalId: `trr_appowed${RUN}`, overpaidCents: 100 });
    hidden.push(`trr_appowed${RUN}`);
    const taken = await one(maya, told.id);
    check("taken: the day it was taken, in the list and on the screen", (await entryOf(maya, told.id)) === `$12.38 was taken back from your Stripe balance on ${when(takenAt)}. Another $1.00 was taken on top of it: a person at ${APP_NAME} gives that back to you.` && lines(taken).includes(`Taken back from your Stripe balance on ${when(takenAt)}. Nothing more is owed for it.`) && lines(taken)[2].endsWith("What I owed back: $12.38."), lines(taken));
    check("money that was taken on top is hers: the website's sentence", lines(taken).includes(`$1.00 was taken from your Stripe balance on top of what you owed. That money is yours: a person at ${APP_NAME} gives it back to you.`) && taken.object === null && taken.write === null);
    check("an objection after the money was taken is refused in the website's words", said(await object(maya, told.id, "This was taken, and I think it is wrong.")) === "refused: This can no longer be objected to here. Please write to us.");
    // The refund failed at Stripe after all: nothing was owed.
    await db.update(schema.refunds).set({ failedLateAt: now, failure: TYPED.refusal }).where(eq(schema.refunds.id, told.refundId));
    const fell = await one(maya, told.id);
    check("the refund that did not go through after all: said first, with what she had paid; \"had wanted to give\"; and what had been written as owed", lines(fell)[0] === `This refund did not go through after all. Stripe first confirmed it and then reported that it failed: the customer's bank sent the money back. So nothing is owed for it. You had already paid $12.38 back for it. That money is yours: a person at ${APP_NAME} gives it back to you.` && lines(fell)[1].startsWith(`${APP_NAME} had wanted to give ${ben.name} $20.00 back for `) && lines(fell)[3].endsWith("What had been written as owed back: $12.38."), lines(fell));
    await db.update(schema.refunds).set({ failedLateAt: null, failure: null }).where(eq(schema.refunds.id, told.refundId));
    await set(told.id, { status: "settled", takenAt: null, stripeReversalId: null, overpaidCents: 0, settledAt: now, repaidCents: 1000, costBookedCents: 238, settledNote: TYPED.note });
    check("settled outside the app: both say so, without the founder's note", (await entryOf(maya, told.id)) === `$12.38 was settled with ${APP_NAME} outside the app. Nothing more is owed for it.` && lines(await one(maya, told.id)).includes(`Settled outside the app: $10.00 was paid back, and ${APP_NAME} carries the remaining $2.38. Nothing more is owed for it.`));
    await set(told.id, { status: "cancelled", cancelledAt: now, settledAt: null, repaidCents: null, costBookedCents: 0 });
    const off = await one(maya, told.id);
    check("called off: it still opens by its number and says so, and it is not in the list", lines(off).includes("Called off. Nothing is taken, and nothing is owed for it.") && off.object === null && (await list(maya)) === null, lines(off));

    const second = await callShare(maya, ben);
    const waiting = await refundDebt(maya, second.paymentId, boss, { status: "waiting" });
    const waits = await one(maya, waiting.id);
    check("one that waits for a person at Connect: its sentence, no day, no box, the line with the support address", lines(waits)[3] === `${APP_NAME} does not take this amount by itself. A person at ${APP_NAME} will write to you about how it is settled. Until then nothing is taken.` && waits.object === null && waits.write === `If you think this is wrong, write to ${SUPPORT_EMAIL}.` && !JSON.stringify(waits.lines.slice(1)).includes('"time"'), waits);
    check("its entry in the list", (await entryOf(maya, waiting.id)) === `$12.38 is owed back: ${APP_NAME} refunded a payment you had already collected. ${APP_NAME} does not take it by itself; a person at ${APP_NAME} will write to you about it.`);
    check("an objection to it is refused in the website's words, and nothing changed", said(await object(maya, waiting.id, "I think that this one is wrong.")) === "refused: This can no longer be objected to here. Please write to us." && (await rowOf(waiting.id)).status === "waiting");

    {
      const hers = await callShare(paula, ben);
      const debt = await refundDebt(paula, hers.paymentId, boss, { dueAt: due });
      await db.update(schema.user).set({ pausedAt: new Date() }).where(eq(schema.user.id, paula.id));
      const paused = await one(paula, debt.id);
      const press = await object(paula, debt.id, "My account is paused, and I still think this is wrong.");
      check("a paused host reads her take-back with its box, and her objection is taken", paused.object !== null && (await list(paula))?.entries.length === 1 && said(press) === W.objectionTaken && (await rowOf(debt.id)).status === "objected", said(press));
    }

    // ----------------------------------------------------------------------
    console.log("\n4. After a lost bank dispute");
    const third = await callShare(maya, ben);
    const disputeId = await lostDispute(maya, ben, { paymentId: third.paymentId });
    // $12.00 was owed; a person at Connect took $5.00 by hand, so $7.00 is left.
    const lost = await disputeDebt(maya, disputeId, third.paymentId, { amountCents: 700, byHandCents: 500, dueAt: due });
    const lostEntry = (await list(maya))?.entries.find((entry) => entry.id === lost);
    check("the list: \"the customer's bank then took back\", and the app's link says \"Read about this\"", flat(lostEntry?.words) === `$7.00 is owed back: you had collected your share of a payment the customer's bank then took back. ${APP_NAME} asks Stripe to take it from your Stripe balance from ${when(due)}.${SAY_SO}` && lostEntry?.read === "Read about this", lostEntry);
    const lostPage = await one(maya, lost);
    check("its own opening sentence, with the call's time written out for her account's time zone", lostPage.title === "Money owed back after a lost bank dispute" && JSON.stringify(joined(lostPage.lines[0])) === JSON.stringify(joined([`The dispute ${ben.name}'s bank had opened over ${WHAT}${when(third.call.startsAt)} is lost: the bank decided for the customer and took the money back from ${APP_NAME}. You had already collected your share of that payment.`])), lostPage.lines[0]);
    check("it carries the way to the dispute's own screen: the dispute's number and the website's words", JSON.stringify(lostPage.dispute) === JSON.stringify({ id: disputeId, read: "Read about this dispute" }), lostPage.dispute);
    check("the three amounts, as on the dispute's page: what was first owed, what was taken by hand, what is still owed; and its day", JSON.stringify(joined(lostPage.lines[1])) === JSON.stringify(joined([{ bold: "$12.00" }, ` (of which $5.00 was already taken by a person at ${APP_NAME}, and $7.00 is still owed)`, ": from ", when(due), `, ${APP_NAME} asks Stripe to take it back from your Stripe balance. Until then nothing is taken.`])) && lostPage.lines.length === 2 && lostPage.object !== null && lostPage.write === null, lostPage.lines);
    check("her objection to it is taken, and the screen says so", said(await object(maya, lost, "The call took place in full, as it was booked.")) === W.objectionTaken && lines(await one(maya, lost))[1] === `$12.00 (of which $5.00 was already taken by a person at ${APP_NAME}, and $7.00 is still owed): you told us this is wrong. Nothing is taken until we have answered you.`);
    await set(lost, { status: "answered", answer: TYPED.answer, answeredAt: now });
    const lostAnswered = await one(maya, lost);
    check("answered: the fixed sentence in the place of our answer, and \"If you still think this is wrong, write to\" the support address", lines(lostAnswered).includes("Our answer: The reason is in the email we sent you, and on the website.") && lostAnswered.write === `If you still think this is wrong, write to ${SUPPORT_EMAIL}.` && lostAnswered.object === null, lostAnswered);
    // It is taken; then the bank looks again and lets the payment stand.
    await set(lost, { status: "taken", takenAt, leftoverToldAt: now });
    await db.update(schema.disputes).set({ outcome: "won", status: "won" }).where(eq(schema.disputes.id, disputeId));
    const back = lines(await one(maya, lost));
    check("the bank lets the payment stand: the loss is told in the past", back[0].startsWith(`The dispute ${ben.name}'s bank had opened over ${WHAT}${when(third.call.startsAt)} was lost at first: the bank had decided for the customer and taken the money back from ${APP_NAME}.`), back[0]);
    check("what was taken, and what comes back to her: all she paid, whichever way", back[1] === `$12.00 (of which $5.00 was taken by a reversal a person at ${APP_NAME} made at Stripe): taken back, the last $7.00 on ${when(takenAt)}.` && back.includes(`The bank has since let the payment stand. A person at ${APP_NAME} gives the $12.00 you paid back to you again.`), back);
    check("the list says that it comes back", (await entryOf(maya, lost)).endsWith(`It has since turned out not to be owed: a person at ${APP_NAME} gives it back to you.`), await entryOf(maya, lost));

    // ----------------------------------------------------------------------
    console.log("\n5. A membership month with two shares, a member's call, and what her phone is told");
    await setSwitches({ memberships: "everyone", appMemberships: "use_only" });
    // Ben's month two with Mona: one call paid with his member time, and his time that expired.
    const memberCallAt = new Date(Math.floor((now.getTime() - 6 * DAY) / 1000) * 1000);
    const [membership] = await db.insert(schema.memberships).values({ hostId: mona.id, customerId: ben.id, status: "ended", period: 1 }).returning({ id: schema.memberships.id });
    const [agreement] = await db.insert(schema.membershipAgreements).values({ membershipId: membership.id, requestId: randomUUID(), kind: "joined", offerVersion: 1, pricePer15Cents: 750, minutes: 120, firstMonthNumber: 1, at: new Date(now.getTime() - 40 * DAY) }).returning({ id: schema.membershipAgreements.id });
    const FEES = { feePercentBps: 0, feeFixedCents: 0, feeForeignCardBps: 0 };
    const [month] = await db
      .insert(schema.membershipMonths)
      .values({ membershipId: membership.id, period: 1, number: 2, agreementId: agreement.id, originKey: `appowed-${RUN}-month`, pricePer15Cents: 750, includedMinutes: 120, totalCents: 6000, ...FEES, startsAt: new Date(now.getTime() - 35 * DAY), endsAt: new Date(now.getTime() - 5 * DAY) } as typeof schema.membershipMonths.$inferInsert)
      .returning({ id: schema.membershipMonths.id });
    const [memberCall] = await db.insert(schema.calls).values({ hostId: mona.id, customerId: ben.id, startsAt: memberCallAt, endsAt: new Date(memberCallAt.getTime() + 30 * MINUTE), roomName: `appowed-${randomUUID()}`, pricePer15Cents: 750, closedAt: new Date(memberCallAt.getTime() + 31 * MINUTE) }).returning();
    const [callShareOfMonth] = await db.insert(schema.payments).values({ kind: "member_call", callId: memberCall.id, monthId: month.id, coversFrom: memberCallAt, coversUntil: new Date(memberCallAt.getTime() + 30 * MINUTE), pricePer15Cents: 750, bookedCents: 1500, ...FEES }).returning({ id: schema.payments.id });
    const [expiredShare] = await db.insert(schema.payments).values({ kind: "member_expired", monthId: month.id, coversFrom: now, coversUntil: now, pricePer15Cents: 750, bookedCents: 4500, ...FEES }).returning({ id: schema.payments.id });
    hidden.push(month.id, membership.id);
    const monthDispute = await lostDispute(mona, ben, { monthId: month.id });
    const forCall = await disputeDebt(mona, monthDispute, callShareOfMonth.id, { dueAt: due });
    const forExpired = await disputeDebt(mona, monthDispute, expiredShare.id, { amountCents: 4000, dueAt: due });
    const monas = await list(mona);
    check("a lost dispute over a membership month, while the apps' switch is \"use only\": both its shares are in the list", monas?.entries.length === 2 && [forCall, forExpired].every((id) => monas.entries.some((entry) => entry.id === id)), monas);
    const MONTH = `a payment for ${ben.name}'s membership with you (month 2)`;
    const [callPage, expiredPage] = [await one(mona, forCall), await one(mona, forExpired)];
    check("both are named as the membership month, the share of the member's call too, and neither as a call", [callPage, expiredPage].every((shown) => lines(shown)[0] === `The dispute ${ben.name}'s bank had opened over ${MONTH} is lost: the bank decided for the customer and took the money back from ${APP_NAME}. You had already collected your share of that payment.` && !lines(shown).join(" ").includes("your call")) && lines(expiredPage)[1].startsWith(`$40.00: from ${when(due)}, ${APP_NAME} asks Stripe`), `${lines(callPage)[0]} / ${lines(expiredPage)[0]}`);
    check("the test for showing says yes for both shares, and no for money the apps never name", (await P.debtMayReachApps(db, { paymentId: callShareOfMonth.id })) && (await P.debtMayReachApps(db, { paymentId: expiredShare.id })) && !(await P.debtMayReachApps(db, { paymentId: await otherShare(mona, gil, "tip") })));

    // A member's call that Connect refunded is a call: it is named as one.
    const memberRefund = await refundDebt(mona, callShareOfMonth.id, boss, { dueAt: due });
    const asCall = await one(mona, memberRefund.id);
    check("a member's call that Connect refunded: named as a call, with its time, and never as a membership", JSON.stringify(joined(asCall.lines[0])) === JSON.stringify(joined([`${APP_NAME} has given ${ben.name} `, { bold: "$20.00" }, ` back for ${WHAT}${when(memberCallAt)}. You had already collected your share of that payment, so the money came from ${APP_NAME}.`])) && !lines(asCall).join(" ").includes("membership") && asCall.object !== null, asCall.lines[0]);

    // Her phone. A notification about a membership month's money is made, handed over and opened only while
    // memberships are fully on for the apps (part 12), for both shares of the disputed month alike.
    const phone = await phoneProbe(mona.id);
    probes.push(phone);
    const ofMonth = { call: { paymentId: callShareOfMonth.id, disputeId: monthDispute }, expired: { paymentId: expiredShare.id, disputeId: monthDispute } };
    /** She objects in the app, and a founder answers: the answer is one of the two messages that can reach her phone. */
    const objectedAndAnswered = async (id: string, words: string) => said(await object(mona, id, words)) === W.objectionTaken && (await answerObjection({ debtId: id, adminId: boss.id, answer: TYPED.answer })) === true;
    const leadsTo = async (noticeId: string) => JSON.stringify(await phone.opened(noticeId));
    const ONE = JSON.stringify([`${APP_NAME} has written to you.`]);

    check("while the switch is \"use only\": the rule for a notification says no for both shares of the month, and yes for the member's call that Connect refunded", !(await P.debtMayNotify(db, ofMonth.call)) && !(await P.debtMayNotify(db, ofMonth.expired)) && (await P.debtMayNotify(db, { paymentId: callShareOfMonth.id, disputeId: null })));
    check("(she objects to the take-back for the member's call of that month, and a founder answers)", await objectedAndAnswered(forCall, "Ben had his call, and the month was real."));
    check("no notification is written for it: it is the month's money, the share of a call too", (await phone.wrote()).length === 0);
    // One written for each share all the same (as if the switch had been turned down since it was written).
    await P.queueConnectWrote(db, { to: mona.id, key: `appowed-${RUN}-down-call`, cause: "debt", aboutId: forCall });
    await P.queueConnectWrote(db, { to: mona.id, key: `appowed-${RUN}-down-expired`, cause: "debt", aboutId: forExpired });
    const down = await phone.wrote();
    check("one that was written for each share all the same is not handed to her phone, and touched it leads nowhere", down.length === 2 && [forCall, forExpired].every((id) => down.some((row) => row.aboutId === id)) && (await phone.sent()).length === 0 && (await phone.opened(down[0].id)) === null && (await phone.opened(down[1].id)) === null);
    check("(she objects to the take-back for the refunded member's call, and a founder answers)", await objectedAndAnswered(memberRefund.id, "That call took place in full, as it was booked."));
    const aboutRefund = (await phone.wrote()).filter((row) => row.aboutId === memberRefund.id);
    check("the refunded member's call is a call: her phone is told once, also while the switch is \"use only\", and touched it leads to its screen", aboutRefund.length === 1 && aboutRefund[0].variant === "debt" && JSON.stringify(await phone.sent()) === ONE && (await leadsTo(aboutRefund[0].id)) === JSON.stringify({ screen: "owed", id: memberRefund.id }), JSON.stringify(aboutRefund).slice(0, 300));

    await setSwitches({ appMemberships: "on" });
    check("with memberships fully on for the apps: the rule says yes for both shares of the month", (await P.debtMayNotify(db, ofMonth.call)) && (await P.debtMayNotify(db, ofMonth.expired)));
    check("the two notifications from before, touched now, lead to the screens of their take-backs", (await leadsTo(down[0].id)) === JSON.stringify({ screen: "owed", id: down[0].aboutId }) && (await leadsTo(down[1].id)) === JSON.stringify({ screen: "owed", id: down[1].aboutId }));
    check("(she objects to the take-back for the expired time, and a founder answers)", await objectedAndAnswered(forExpired, "Ben used his membership, and the month was real."));
    const aboutExpired = (await phone.wrote()).filter((row) => row.aboutId === forExpired && row.eventKey.includes(":answered:host:"));
    await P.queueConnectWrote(db, { to: mona.id, key: `appowed-${RUN}-up-call`, cause: "debt", aboutId: forCall });
    const handedUp = await phone.sent();
    // The two rows that are new here, each by its own key: the answer about the expired time, and the one about the member's call.
    const afterUp = await phone.wrote();
    const newRows = [afterUp.find((row) => row.id === aboutExpired[0]?.id), afterUp.find((row) => row.eventKey === `appowed-${RUN}-up-call`)];
    check("now the answer about the expired time makes a notification, and one about each share is handed to her phone: each of the two new rows was taken, and touched it leads to its own take-back's screen", aboutExpired.length === 1 && JSON.stringify(handedUp) === JSON.stringify([`${APP_NAME} has written to you.`, `${APP_NAME} has written to you.`]) && newRows.length === 2 && newRows.every((row) => row?.status === "taken") && (await leadsTo(newRows[0]?.id ?? "")) === JSON.stringify({ screen: "owed", id: forExpired }) && (await leadsTo(newRows[1]?.id ?? "")) === JSON.stringify({ screen: "owed", id: forCall }), `${handedUp.length} handed over; ${JSON.stringify(newRows.map((row) => [row?.eventKey, row?.status])).slice(0, 300)}`);
    // A notification that names somebody else's take-back, and one about a tip, are never sent and lead nowhere, whatever the switch.
    await P.queueConnectWrote(db, { to: mona.id, key: `appowed-${RUN}-not-hers`, cause: "debt", aboutId: lost });
    const tipOfMona = await refundDebt(mona, (await db.select({ id: schema.payments.id }).from(schema.payments).innerJoin(pays, eq(pays.id, schema.payments.contributionPaymentId)).innerJoin(schema.contributions, eq(schema.contributions.id, pays.contributionId)).where(eq(schema.contributions.hostId, mona.id)))[0].id, boss);
    await P.queueConnectWrote(db, { to: mona.id, key: `appowed-${RUN}-a-tip`, cause: "debt", aboutId: tipOfMona.id });
    const more = (await phone.wrote()).filter((row) => row.eventKey === `appowed-${RUN}-not-hers` || row.eventKey === `appowed-${RUN}-a-tip`);
    const handedMore = await phone.sent();
    check("one that names somebody else's take-back, and one about a tip: neither is sent, and touched they lead nowhere", more.length === 2 && handedMore.length === 0 && (await phone.opened(more[0].id)) === null && (await phone.opened(more[1].id)) === null, `${more.length} written, ${handedMore.length} handed over`);
    await db.delete(debts).where(eq(debts.id, tipOfMona.id));
    await switchesBack();

    // ----------------------------------------------------------------------
    console.log("\n6. What no answer holds: a tip, a contribution, and a list with both mixed in");
    hidden.push("River Diary");
    // Olga owes back only for a tip and for a contribution.
    await refundDebt(olga, await otherShare(olga, gil, "tip"), boss, { dueAt: due });
    await refundDebt(olga, await otherShare(olga, gil, { project: `Olga's River Diary ${RUN}` }), boss, { dueAt: due });
    check("a host who owes back only for a tip and for a contribution: no list at all", (await list(olga)) === null);
    // Tia owes back for a call. Then, beside it, for a tip and for a contribution.
    const tiasCall = await callShare(tia, ben);
    const aboutCall = await refundDebt(tia, tiasCall.paymentId, boss, { status: "settled", settledAt: new Date(now.getTime() - DAY), repaidCents: 1238 });
    const alone = await list(tia);
    check("(Tia's list has one entry, about her call)", alone?.entries.length === 1 && alone.entries[0].id === aboutCall.id, alone);
    const tipShare = await otherShare(tia, gil, "tip");
    const aboutTip = await refundDebt(tia, tipShare, boss, { dueAt: due });
    const aboutProject = await refundDebt(tia, await otherShare(tia, gil, { project: `Tia's River Diary ${RUN}` }), boss, { dueAt: due });
    check("with one about a tip and one about a contribution beside it, her whole list is exactly what it was: nothing counts the others", JSON.stringify(await list(tia)) === JSON.stringify(alone), await list(tia));
    const MINE = "This money was mine to keep, I think.";
    const missing = await get(tia, unknown);
    check("asked for by number, each answers exactly as one that does not exist: the same status and the same words", refusal(missing) === "not_found" && same(await get(tia, aboutTip.id), missing) && same(await get(tia, aboutProject.id), missing), `${missing.status} ${missing.text}`);
    const missingPress = await object(tia, unknown, MINE);
    check("an objection to either answers exactly as one to a take-back that does not exist, also when its text is too short: the text is not looked at", refusal(missingPress) === "not_found" && same(await object(tia, aboutTip.id, MINE), missingPress) && same(await object(tia, aboutProject.id, MINE), missingPress) && same(await object(tia, aboutProject.id, "x"), await object(tia, unknown, "x")), `${missingPress.status} ${missingPress.text}`);
    const kept = [await rowOf(aboutTip.id), await rowOf(aboutProject.id)];
    check("and both rows are as they were: no objection, still told, the same day", kept.every((row) => row.objection === null && row.objectedAt === null && row.status === "told" && row.dueAt?.getTime() === due.getTime()), kept.map((row) => `${row.status} ${row.objection} ${row.dueAt?.toISOString()}`).join(" / "));
    // Ten newer ones about tips are settled after the call's: the latest ten that are over would all be tips.
    for (let i = 0; i < 10; i++) await refundDebt(tia, tipShare, boss, { status: "settled", settledAt: now, repaidCents: 1238 });
    check("after ten newer settled ones about tips, her whole list is still exactly what it was", JSON.stringify(await list(tia)) === JSON.stringify(alone), await list(tia));

    // ----------------------------------------------------------------------
    console.log("\n7. What no answer of this run holds");
    const all = answered.map((reply) => reply.text).join("\n");
    check(`(${answered.length} answers of the three addresses were kept, refusals included)`, answered.length > 50);
    check("nothing a person at Connect typed (the refund's reason, our answer, the founder's note, what Stripe said), and nothing she wrote herself", hidden.every((mark) => !all.includes(mark)), hidden.filter((mark) => all.includes(mark)));
    check("none of the words \"project\", \"contribut\", \"diary\", \"tip\"", !/project|contribut|diary|\btip(s|ped|ping)?\b/i.test(all), all.match(/.{0,60}(project|contribut|diary|\btip(s|ped|ping)?\b).{0,60}/i)?.[0]);
    // The one number of Stripe's an answer may hold is that of her own bank dispute, on the screen of a take-back that came from it.
    // Only for the very host who asked, and only where a dispute's address is carried (an "id"): somebody else's
    // number, or her own inside a sentence, is found like any other.
    const everyone = [maya, ben, gil, olga, paula, mona, tia, boss];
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
      // A take-back's screen carries it as "dispute"; the earnings screen in its list of disputes and under a held-back line.
      if (/\/owed\/[^/]+$/.test(reply.path)) blank(at?.dispute);
      if (reply.path.endsWith("/earnings")) {
        for (const entry of at?.box?.disputes?.entries ?? []) blank(entry);
        for (const line of at?.box?.waiting?.lines ?? []) blank(line.dispute);
      }
      return JSON.stringify(body);
    };
    const withoutOwn = answered.map(withoutOwnAt).join("\n");
    check("no number of Stripe's but that of the asking host's own bank dispute, where a screen's address is carried", !/\b(acct|ch|pi|py|tr|trr|cus|evt|re|pm|du|dp)_[A-Za-z0-9]{6,}/.test(withoutOwn) && [...ownDisputes.values()].flat().some((id) => all.includes(`"id":"${id}"`)), withoutOwn.match(/.{0,40}\b(acct|ch|pi|py|tr|trr|cus|evt|re|pm|du|dp)_[A-Za-z0-9]{6,}.{0,40}/)?.[0]);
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
    for (const lost of await db.select({ id: schema.user.id }).from(schema.user).where(like(schema.user.email, `appowed-${RUN}-%`))) if (!made.includes(lost.id)) made.push(lost.id);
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
      async () => {
        for (const debt of await db.select({ id: debts.id }).from(debts).where(inArray(debts.hostId, ids))) await db.delete(schema.emailOutbox).where(like(schema.emailOutbox.dedupeKey, `takeback:${debt.id}:%`));
      },
      () => db.delete(schema.adminActions).where(or(inArray(schema.adminActions.adminId, ids), inArray(schema.adminActions.targetUserId, ids))),
      () => db.delete(debts).where(inArray(debts.hostId, ids)),
      () => db.delete(schema.disputes).where(inArray(schema.disputes.hostId, ids)),
      () => db.delete(schema.refunds).where(inArray(schema.refunds.paymentId, paymentIds)),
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
      () => db.delete(schema.emailOutbox).where(like(schema.emailOutbox.to, `appowed-${RUN}-%`)),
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
