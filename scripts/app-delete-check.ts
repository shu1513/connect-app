/**
 * Testing tool: a person deletes their own account (plans/45-phone-apps/19-deleting-your-account.md),
 * through the app's two addresses and the website's page and press:
 *
 *   GET  /api/app/account/delete
 *   POST /api/app/account/delete    { understood: true, password, code? }
 *   /account/delete                 the website's page and its form
 *
 * What is real and what is pretended:
 *   real       every reading and every press (the app's addresses, the website's form, and through
 *              them the closing itself); signing in and being refused afterwards; a second sign-in
 *              step set up with the login tool; with the Stripe test key also: a member's first
 *              month, held on a test card, and what the deletion does to it.
 *   pretended  the founder's approval of a host; calls ahead and a call under way (rows, and for a
 *              paid one its payment before any hold); a waiting request; a host's shares that are
 *              ready or not (marked as charged in our own record, with made-up charge numbers); a
 *              tip and a project (rows only, no money); an admin (a row); an account "made with
 *              Google" (its password row renamed); out-of-date terms; a pause; that an hour has
 *              passed (the counter of wrong tries is moved back); the 14-day cases (a month's day
 *              moved back, a request written on record, a month marked as having a problem); a
 *              photo, and one Connect removed and kept (rows); a bank's dispute and its decision.
 *
 * Not tried here (said at the end too): a monthly contributor and a tip that is only held (letting
 * those go asks Stripe about real payments); and a conversation that closes. Those run on code this
 * part did not change. A bank's dispute over a member's month is played the way the other tools
 * play it: by the step Stripe's message calls (recordMonthDispute), not by a real bank.
 *
 * It makes its own people (email "appdel-<run>-<name>@example.test") and removes them and what
 * they made at the end; the founder's switches are put back exactly as they were found. Like the
 * other tools of this kind it empties the count of sign-in attempts, so it only runs against a
 * database made for checking (its name must end in "_check"), with the app running on that same
 * database, and with migrations 0078 and 0079 run there. Stop the always-on helper first: this tool leaves a
 * 14-day request on record for a few seconds, and the helper would finish it.
 *
 * Without the Stripe test key the membership part is skipped, and said to be.
 *
 * Part 19b (plans/45-phone-apps/19b-settling-money.md), settling the money afterwards, is tried here
 * too, in two sections:
 *   9.  what needs no payout account: the screen's new sentences and the email at the lock; the
 *       helper's daily try for a host who deleted her account (no payout account, a day between
 *       tries, an old collection without its answer, who is not touched); "20 cents" and "no
 *       charge" at the acceptance; her email for a transfer still being checked; an objection
 *       entered with the time it arrived; and the list "Owed by hand". The money rows are
 *       pretended; the helper's rounds are called for this run's own hosts only.
 *   10. with --payouts, on the test payout account of host@test.local (as app-earnings-check
 *       does): four real test charges for calls and one real tip; what she left is really sent
 *       to her, whole, in two rounds; 20 cents (of a real charge; that her share of it is only
 *       20 cents is pretended in our record); the founder's final collection; and an objection while Stripe's
 *       answer to a real take-back is out (real reversals of $1.00 on her real transfer).
 *       Without --payouts this section is skipped, and said to be.
 * For both, migration 0079 (the table "owed_by_hand") must be run on the check database too.
 *
 * Usage: DATABASE_URL=…/something_check npx tsx scripts/app-delete-check.ts [--payouts] [--app=http://localhost:3000]
 */
import { config } from "dotenv";
config({ path: ".env.local", quiet: true });

import { randomBytes, randomUUID } from "node:crypto";
import http from "node:http";
import { and, desc, eq, inArray, like, or, sql } from "drizzle-orm";
import { APP_ORIGIN } from "../src/lib/auth-rules";
import { APP_HEADER, SIGN_IN_HEADER } from "../src/lib/app-door/rules";
import type { AppDeleteAccount, AppDeleteDone, AppEarnings, AppMembership, AppPart, AppStart, Refusal } from "../src/lib/app-door/types";
import { CARD_CONSENT_VERSION } from "../src/lib/booking/rules";
import { SUPPORT_EMAIL, TERMS_VERSION } from "../src/lib/terms";
import { requireLocalDatabase } from "./local-only";
import { secretOf, totpCode } from "./totp";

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

/** One request sent exactly as given, with nothing added (the usual `fetch` adds a browser-like mark, which the door rightly refuses). */
function plain(path: string, options: { body?: unknown; raw?: { bytes: Buffer; kind: string }; headers?: Record<string, string>; jar?: Jar } = {}): Promise<Reply> {
  const url = new URL(path.startsWith("http") ? path : `${BASE}${path}`);
  const payload = options.raw ? options.raw.bytes : options.body !== undefined ? JSON.stringify(options.body) : undefined;
  const headers: Record<string, string> = { ...options.headers };
  if (payload !== undefined) {
    headers["content-type"] = options.raw ? options.raw.kind : "application/json";
    headers["content-length"] = String(Buffer.byteLength(payload));
  }
  return new Promise((resolve, reject) => {
    const request = http.request(url, { method: payload !== undefined ? "POST" : "GET", headers }, (response) => {
      const chunks: Buffer[] = [];
      // An answer that breaks off after its first lines fails this request: the run then stops in the usual way, and tidies up.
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
const DEL = "/api/app/account/delete";
/** Everything the two addresses answered in this run, a refusal too, to be read at the end for what the apps must not have. */
const answered: Array<{ status: number; text: string }> = [];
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
  if (path === DEL) answered.push({ status: reply.status, text: reply.text });
  return reply;
}
/** A request the way a browser on our own site sends it. */
function asBrowser(path: string, options: { body?: unknown; jar?: Jar } = {}): Promise<Reply> {
  const headers: Record<string, string> = { origin: BASE, "sec-fetch-site": "same-origin", "sec-fetch-mode": "cors", "sec-fetch-dest": "empty" };
  if (options.jar?.size) headers.cookie = asCookie(options.jar);
  return plain(path, { ...options, headers });
}
/** The hidden fields of the website form that holds a field of this name, as the page was sent. */
function formFields(html: string, holding: string): Record<string, string> | null {
  for (const form of html.match(/<form[\s\S]*?<\/form>/g) ?? []) {
    if (!form.includes(`name="${holding}"`)) continue;
    const fields: Record<string, string> = {};
    for (const input of form.match(/<input[^>]*>/g) ?? []) {
      const name = /name="([^"]*)"/.exec(input)?.[1];
      const value = /value="([^"]*)"/.exec(input)?.[1] ?? "";
      if (name && /type="hidden"/.test(input)) fields[name] = value.replace(/&amp;/g, "&").replace(/&quot;/g, '"');
    }
    return fields;
  }
  return null;
}
/** Sends a website form as a browser does when its button is pressed, and says where the website sends the person next. */
function postForm(path: string, fields: Record<string, string>, jar: Jar): Promise<{ status: number; to: string }> {
  const boundary = `----check${randomUUID()}`;
  const body = Buffer.from(Object.entries(fields).map(([name, value]) => `--${boundary}\r\nContent-Disposition: form-data; name="${name}"\r\n\r\n${value}\r\n`).join("") + `--${boundary}--\r\n`);
  const headers = { origin: BASE, "sec-fetch-site": "same-origin", "sec-fetch-mode": "navigate", "sec-fetch-dest": "document", cookie: asCookie(jar), "content-type": `multipart/form-data; boundary=${boundary}`, "content-length": String(body.length) };
  return new Promise((resolve, reject) => {
    const request = http.request(new URL(`${BASE}${path}`), { method: "POST", headers }, (response) => {
      response.on("error", reject);
      response.resume();
      response.on("end", () => resolve({ status: response.statusCode ?? 0, to: String(response.headers.location ?? "") }));
    });
    request.on("error", reject);
    request.end(body);
  });
}
const pause = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));
const refusal = (reply: Reply) => (reply.json as Refusal | null)?.error?.code ?? `no code, status ${reply.status}`;
const sentence = (reply: Reply) => (reply.json as Refusal | null)?.error?.message ?? `no sentence, status ${reply.status}`;
/** A page's words as a person reads them: no tags, no scripts, the usual marks written out. */
const words = (html: string) =>
  html
    .replace(/<script[\s\S]*?<\/script>/g, " ")
    .replace(/<!--[\s\S]*?-->/g, "")
    .replace(/<[^>]+>/g, " ")
    .replace(/&quot;/g, '"')
    .replace(/&#x27;/g, "'")
    .replace(/&amp;/g, "&")
    .replace(/\s+/g, " ");
/** A sentence in parts, written out; a moment as its ISO time in brackets. */
const flat = (parts: AppPart[] | undefined) => (parts ?? []).map((part) => (typeof part === "string" ? part : "bold" in part ? part.bold : `[${part.time}]`)).join("");
/** The sentence a website press carries back (it travels, signed, in the address the person is sent to). */
const noticeOf = (to: string) => decodeURIComponent(to.match(/[?&]notice=([^&#]*)/)?.[1] ?? "");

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
  if (!database.endsWith("_check")) throw new Error(`This script changes the founder's switches and empties the attempt limits, so it only runs against a database made for checking (a name ending in "_check"), not "${database}".`);
  const up = await asBrowser("/login").catch(() => null);
  if (!up || up.status !== 200) throw new Error(`The app is not running at ${BASE}. Start it first.`);
  const withStripe = Boolean(process.env.STRIPE_SECRET_KEY?.startsWith("sk_test_"));

  const { DELETE_WORDS: W } = await import("../src/lib/profiles/delete-words");
  // The count of wrong tries, as src/lib/profiles/deleting.ts keeps it: its key in the login tool's counter table, and
  // how many an hour allows. Written out here: that file reads pages that are for the server only, so a tool cannot load it.
  const triesKey = (userId: string) => `delete-account:${userId}`;
  const WRONG_TRIES = 5;
  const closing = await import("../src/lib/profiles/closing");
  const B = await import("../src/lib/booking/bookings");
  const { createPaymentForCall } = await import("../src/lib/payments/hold");
  const { formatMoney } = await import("../src/lib/payments/access");
  const { ACCOUNT_WORDS } = await import("../src/lib/account/account-words");
  const { MEMBER_WORDS } = await import("../src/lib/membership/member-words");
  const { setSwitches, switches } = await import("../src/lib/safety/switches");
  // The phone app's own checks of the two answers: an answer it would not take is no answer for the app.
  const { isDeleteAccount, isDeleteDone } = await import("../mobile/src/lib/delete-rules");
  const pays = schema.contributionPayments;
  const months = schema.membershipMonths;
  /** The limits of sign-in attempts are emptied; the count of wrong tries at deleting is this tool's own subject and stays. */
  const freshLimits = () => db.delete(schema.rateLimit).where(sql`${schema.rateLimit.key} not like 'delete-account:%'`);
  await freshLimits();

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
  type Person = { id: string; name: string; email: string; password: string; /** The app's sign-in. */ jar: Jar; /** A browser's login on the website. */ web: Jar };
  /** Signs up the app's way, confirms the email in a browser, finishes "18 and terms" (pretended, unless told not to), and signs in the app's way and in a browser. */
  async function newPerson(name: string, options: { welcomed?: boolean } = {}): Promise<Person> {
    await freshLimits();
    const person = { name: `Delcheck ${name} ${RUN}`, email: `appdel-${RUN}-${name}@example.test`, password: randomBytes(12).toString("base64url"), jar: new Map() as Jar, web: new Map() as Jar };
    await asApp("/api/auth/sign-up/email", { body: { name: person.name, email: person.email, password: person.password, callbackURL: `${BASE}/welcome` } });
    let link = "";
    for (let i = 0; i < 25 && !link; i++) {
      const found = await db.select().from(schema.emailOutbox).where(and(eq(schema.emailOutbox.to, person.email), like(schema.emailOutbox.subject, "%Confirm your email%"))).orderBy(desc(schema.emailOutbox.createdAt));
      link = found[0]?.body.match(/https?:\/\/\S+/)?.[0] ?? "";
      if (!link) await pause(200);
    }
    if (!link) throw new Error(`No confirmation email for ${person.email}`);
    // The link carries a secret: it is only ever opened on the app this script was pointed at.
    if (new URL(link).origin !== new URL(BASE).origin) throw new Error(`The confirmation link leads to ${new URL(link).origin}, not to ${BASE}. Start the app with its own address set to ${BASE}.`);
    await asBrowser(link, { jar: new Map() });
    const [row] = await db.select().from(schema.user).where(eq(schema.user.email, person.email));
    made.push(row.id);
    if (options.welcomed !== false) await db.update(schema.user).set({ adultConfirmedAt: now, termsAcceptedAt: now, termsVersion: TERMS_VERSION, timeZone: "America/New_York" }).where(eq(schema.user.id, row.id));
    const signIn = await asApp("/api/auth/sign-in/email", { body: { email: person.email, password: person.password }, jar: person.jar });
    if (signIn.status !== 200) throw new Error(`Could not sign in ${person.email} the app's way: ${signIn.status}`);
    const login = await asBrowser("/api/auth/sign-in/email", { body: { email: person.email, password: person.password }, jar: person.web });
    if (login.status !== 200) throw new Error(`Could not log in ${person.email} in a browser: ${login.status}`);
    return { id: row.id, ...person };
  }

  // ---- The two addresses, and the website's page and press.
  const get = (who: Person | null) => asApp(DEL, { jar: who?.jar });
  const read = async (who: Person): Promise<AppDeleteAccount> => {
    const reply = await get(who);
    if (reply.status !== 200 || !isDeleteAccount(reply.json)) throw new Error(`The screen of ${who.name} could not be read: ${reply.status} ${reply.text.slice(0, 200)}`);
    return reply.json;
  };
  const press = (who: Person | null, body: Record<string, unknown>) => asApp(DEL, { jar: who?.jar, body });
  const right = (who: Person, more: Record<string, unknown> = {}) => press(who, { understood: true, password: who.password, ...more });
  const sitePage = async (jar?: Jar) => asBrowser("/account/delete", { jar });
  /** The website's press: the form as the page drew it, with the tick, the password and (where given) a code. `drawn`: a page fetched earlier. */
  async function sitePress(who: Person, typed: { understood?: boolean; password?: string; code?: string; more?: Record<string, string> }, drawn?: string): Promise<{ status: number; to: string; found: boolean }> {
    const fields = formFields(drawn ?? (await sitePage(who.web)).text, "understood");
    if (!fields) return { status: 0, to: "", found: false };
    if (typed.understood !== false) fields.understood = "on";
    fields.password = typed.password ?? who.password;
    if (typed.code !== undefined) fields.code = typed.code;
    return { ...(await postForm("/account/delete", { ...fields, ...typed.more }, who.web)), found: true };
  }
  const userOf = async (who: { id: string }) => (await db.select().from(schema.user).where(eq(schema.user.id, who.id)))[0];
  const isOpen = async (who: { id: string }) => {
    const row = await userOf(who);
    return row.closedAt === null && row.deletedByOwnerAt === null;
  };
  const isDeleted = async (who: { id: string }) => {
    const row = await userOf(who);
    return row.closedAt !== null && row.deletedByOwnerAt !== null && row.closedReason === closing.DELETED_BY_OWNER;
  };
  const emails = async (to: string, subjectLike: string) => (await db.select({ id: schema.emailOutbox.id }).from(schema.emailOutbox).where(and(eq(schema.emailOutbox.to, to), like(schema.emailOutbox.subject, subjectLike)))).length;
  const callNow = async (callId: string) => (await db.select().from(schema.calls).where(eq(schema.calls.id, callId)))[0];
  const startOf = async (who: Person) => (await asApp("/api/app/start", { jar: who.jar })).json as AppStart;

  /** Pretended: the person is a host whose profile is approved. */
  async function asHost(person: Person, name: string) {
    const handle = `dl${RUN}${name}`;
    await db.insert(schema.hostProfiles).values({ userId: person.id, handle, handleKey: handle, displayName: `${name} Hosts ${RUN}`, pricePer15Cents: 2000, status: "approved", usConfirmedAt: now });
    await db.insert(schema.hostSettings).values({ userId: person.id }).onConflictDoNothing();
    return { handle, displayName: `${name} Hosts ${RUN}` };
  }
  let shares = 0;
  const { chargeFor } = await import("../src/lib/contributions/tip-rules");
  /** Pretended: a 10-minute call these two had some days ago, its payment marked as charged in our record only. `share` is the host's share, `readyAt` when it can be collected. */
  async function callShare(host: Person, customer: Person, options: { share: number; readyAt: Date }) {
    const startsAt = new Date(Math.floor((now.getTime() - 3 * DAY) / 1000) * 1000 - ++shares * HOUR);
    const endsAt = new Date(startsAt.getTime() + 10 * MINUTE);
    const call = await db.transaction(async (tx) => {
      const [row] = await tx.insert(schema.calls).values({ hostId: host.id, customerId: customer.id, startsAt, endsAt, roomName: `appdel-${randomUUID()}`, pricePer15Cents: 2000, closedAt: new Date(endsAt.getTime() + MINUTE) }).returning();
      await createPaymentForCall(tx, row);
      return row;
    });
    const [payment] = await db.select().from(schema.payments).where(eq(schema.payments.callId, call.id));
    await db
      .update(schema.payments)
      .set({ status: "charged", heldAt: startsAt, chargedCents: options.share + 95, chargeReason: "attendance", chargedAt: new Date(endsAt.getTime() + 5 * MINUTE), originalFeeCents: 95, originalHostShareCents: options.share, stripeChargeId: `ch_appdel${randomUUID().replace(/-/g, "")}`, transferStatus: "due", transferDueAt: options.readyAt })
      .where(eq(schema.payments.id, payment.id));
    return call.id;
  }
  /** Pretended: money the app only ever counts in, written straight into the database with a made-up charge number: a tip for a call, or a contribution to a project with this name. */
  async function otherShare(host: Person, giver: Person, what: { tipFor: string } | { project: string }, options: { share: number; readyAt: Date }) {
    const takenAt = new Date(now.getTime() - 8 * DAY - ++shares * MINUTE);
    // A tip as the real tip code writes it (tip-start.ts): the host gets the whole tip, the customer pays the tip and the
    // payment fee on top, and the database takes no tip under $2.00. A contribution's made-up fee stays 46 cents.
    const amount = "tipFor" in what ? chargeFor(options.share) : options.share + 46;
    const ended = { hostId: host.id, contributorId: giver.id, amountCents: amount, status: "ended", endedAt: takenAt, endedHow: "paid", requestKey: randomUUID() };
    let contributionId: string;
    if ("tipFor" in what) {
      [{ id: contributionId }] = await db.insert(schema.contributions).values({ ...ended, kind: "tip", callId: what.tipFor, tipCents: options.share }).returning({ id: schema.contributions.id });
    } else {
      const [project] = await db.insert(schema.projects).values({ hostId: host.id, name: what.project, startedAt: takenAt }).returning({ id: schema.projects.id });
      [{ id: contributionId }] = await db.insert(schema.contributions).values({ ...ended, kind: "once", projectId: project.id }).returning({ id: schema.contributions.id });
    }
    const charge = `ch_appdel${randomUUID().replace(/-/g, "")}`;
    const [payment] = await db.insert(pays).values({ contributionId, number: 1, originKey: `appdel-${randomUUID()}`, amountCents: amount, feePercentBps: 0, feeFixedCents: 0, feeForeignCardBps: 0, stripeChargeId: charge, status: "taken", takenAt, takenCents: amount }).returning({ id: pays.id });
    const [share] = await db
      .insert(schema.payments)
      .values({ kind: "contribution", contributionPaymentId: payment.id, coversFrom: takenAt, coversUntil: takenAt, pricePer15Cents: 0, bookedCents: amount, feePercentBps: 0, feeFixedCents: 0, feeForeignCardBps: 0, status: "charged", chargedCents: amount, chargedAt: takenAt, originalFeeCents: amount - options.share, originalHostShareCents: options.share, stripeChargeId: charge, transferStatus: "due", transferDueAt: options.readyAt })
      .returning({ id: schema.payments.id });
    return { paymentId: share.id };
  }
  const earlier = new Date(now.getTime() - HOUR);
  const later = new Date(now.getTime() + 2 * DAY);

  // ---- Part 19b's parts that move real test money (--payouts): the seeded host's test payout account, lent to one
  // of this run's hosts at a time, as scripts/app-earnings-check.ts lends it.
  const withPayouts = process.argv.includes("--payouts");
  const { refreshPayoutsReady } = await import("../src/lib/payments/hosts");
  const [seeded] = await db.select().from(schema.user).where(eq(schema.user.email, "host@test.local"));
  /** If an earlier run stopped while one of its hosts held the test payout account, the seeded host gets it back first. */
  async function payoutAccountBack() {
    const [holding] = await db
      .select({ userId: schema.hostSettings.userId, stripeAccountId: schema.hostSettings.stripeAccountId })
      .from(schema.hostSettings)
      .innerJoin(schema.user, eq(schema.user.id, schema.hostSettings.userId))
      // (Not one of this tool's made-up numbers: the lent one is a real account, and ready.)
      .where(and(like(schema.user.email, "appdel-%"), like(schema.hostSettings.stripeAccountId, "acct_%"), sql`${schema.hostSettings.stripeAccountId} not like 'acct_appdel%'`, eq(schema.hostSettings.payoutsReady, true)));
    if (!holding || !seeded) return;
    const [theirs] = await db.select({ stripeAccountId: schema.hostSettings.stripeAccountId }).from(schema.hostSettings).where(eq(schema.hostSettings.userId, seeded.id));
    if (theirs?.stripeAccountId) return;
    await db.transaction(async (tx) => {
      await tx.update(schema.hostSettings).set({ stripeAccountId: null, payoutsReady: false }).where(eq(schema.hostSettings.userId, holding.userId));
      await tx.update(schema.hostSettings).set({ stripeAccountId: holding.stripeAccountId, payoutsReady: true }).where(eq(schema.hostSettings.userId, seeded.id));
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
    if (holder === toWhom) return;
    const from = holder;
    await db.transaction(async (tx) => {
      await tx.update(schema.hostSettings).set({ stripeAccountId: null, payoutsReady: false }).where(eq(schema.hostSettings.userId, from));
      await tx.update(schema.hostSettings).set({ stripeAccountId: testAccount, payoutsReady: true }).where(eq(schema.hostSettings.userId, toWhom));
    });
    holder = toWhom;
  }

  try {
    // ----------------------------------------------------------------------
    console.log("\n1. Born off: nobody sees it, and every press is refused");
    const ben = await newPerson("ben"); // a customer with nothing
    const maya = await newPerson("maya"); // somebody else, who must never be touched
    {
      await db.delete(schema.siteSwitches).where(eq(schema.siteSwitches.id, 1));
      const none = await switches();
      await db.insert(schema.siteSwitches).values({ id: 1 });
      const [born] = await db.select().from(schema.siteSwitches).where(eq(schema.siteSwitches.id, 1));
      check("with no switch ever saved, and in a row the database makes by itself, deleting is off", none.accountDeletion === false && born.accountDeletion === false);
      await switchesBack();
      // (The oldest allowed version is cleared for the run: this tool asks as version 1.0.0, and a higher floor would refuse every address before the switch is looked at.)
      await setSwitches({ accountDeletion: false, appOldestVersion: "" });
      const start = await startOf(ben);
      const reading = await get(ben);
      const pressed = await right(ben);
      check("off: the app is told so, and both addresses refuse as switched off; nothing is deleted", start.switches.accountDeletion === false && start.deleteAccountLabel === null && refusal(reading) === "switched_off" && refusal(pressed) === "switched_off" && (await isOpen(ben)), `${refusal(reading)} / ${refusal(pressed)}`);
      const page = await sitePage(ben.web);
      const account = words((await asBrowser("/account", { jar: ben.web })).text);
      check("off: the website's page is not there, and the account page still says to contact support", page.status === 404 && account.includes(ACCOUNT_WORDS.close) && !account.includes(W.link), `${page.status}`);
    }

    // ----------------------------------------------------------------------
    console.log("\n2. On: who gets in, and each refusal");
    await setSwitches({ accountDeletion: true, appOldestVersion: "" });
    {
      const start = await startOf(ben);
      const account = (await asBrowser("/account", { jar: ben.web })).text;
      check("on: the app is told so, with the button's name, and the website's account page ends with the link", start.switches.accountDeletion === true && start.deleteAccountLabel === W.link && account.includes('href="/account/delete"') && words(account).includes(W.link) && !words(account).includes(ACCOUNT_WORDS.close));
      check("nobody signed in is refused at both addresses, and a browser is not the app", refusal(await get(null)) === "not_signed_in" && refusal(await press(null, { understood: true, password: "x" })) === "not_signed_in" && refusal(await asBrowser(DEL, { jar: ben.web })) === "not_the_app");
      const signedOut = await sitePage();
      const said = words(signedOut.text);
      check("the website's page can be read without logging in: what deleting does in general, the way in, and where to write", signedOut.status === 200 && said.includes(W.lead) && said.includes(W.logIn) && said.includes(W.cannotLogIn(SUPPORT_EMAIL)) && signedOut.text.includes("/login?next=%2Faccount%2Fdelete") && formFields(signedOut.text, "understood") === null);

      const page = await read(ben);
      check("a customer with nothing reads the lead, that they are signed out everywhere, and the sentences for everyone; no line about 14 days, no earnings, no code", page.lead === W.lead && page.now.length === 1 && flat(page.now[0]) === W.signedOut && page.fourteen.length === 0 && page.earnings === null && page.toEarnings === null && page.codeLabel === null && JSON.stringify(page.general) === JSON.stringify(W.general) && JSON.stringify(page.wiped) === JSON.stringify(W.wiped) && page.noAnswer === W.noAnswer(SUPPORT_EMAIL), page);
      const web = words((await sitePage(ben.web)).text);
      check("the website's page for the same person says the same sentences", web.includes(W.lead) && web.includes(W.signedOut) && W.general.every((one) => web.includes(one)) && W.wiped.every((one) => web.includes(one)) && web.includes(W.tick) && web.includes(W.button));

      const noTick = await press(ben, { password: ben.password });
      const tickNotTrue = await press(ben, { understood: "true", password: ben.password });
      check("without the tick nothing is deleted, and the sentence says to tick the box", refusal(noTick) === "not_valid" && sentence(noTick) === W.noTick && sentence(tickNotTrue) === W.noTick && (await isOpen(ben)));
      const wrong = await press(ben, { understood: true, password: `${ben.password}x` });
      const none = await press(ben, { understood: true });
      check("a wrong password, and none, are refused; nothing changed", refusal(wrong) === "not_valid" && sentence(wrong) === W.wrongPassword && sentence(none) === W.wrongPassword && (await isOpen(ben)) && (await startOf(ben)).me?.id === ben.id);
      const siteWrong = await sitePress(ben, { password: "not the password" });
      check("the website's press with a wrong password comes back to the page with the same sentence", siteWrong.found && siteWrong.to.includes("/account/delete") && noticeOf(siteWrong.to) === W.wrongPassword && (await isOpen(ben)), siteWrong.to);
      await db.delete(schema.rateLimit).where(eq(schema.rateLimit.key, triesKey(ben.id)));

      // Whose account: Ben presses with Maya's account number in every field a careless server might read.
      const named = { userId: maya.id, id: maya.id, user: maya.id, account: maya.id, email: maya.email };
      const pressed = await right(ben, named);
      check("Ben presses with Maya's account number added: Ben's account is deleted, Maya's is untouched", pressed.status === 200 && isDeleteDone(pressed.json) && (pressed.json as AppDeleteDone).said === W.done && (await isDeleted(ben)) && (await isOpen(maya)) && (await startOf(maya)).me?.id === maya.id, pressed.text.slice(0, 200));
      const [mail] = await db.select().from(schema.emailOutbox).where(and(eq(schema.emailOutbox.to, ben.email), eq(schema.emailOutbox.subject, "You deleted your Connect account")));
      check("one email says so, with the account's own number as the reference and where to write", (await emails(ben.email, "You deleted your Connect account")) === 1 && Boolean(mail?.body.includes(`name this reference: ${ben.id}`)) && Boolean(mail?.body.includes(SUPPORT_EMAIL)) && !/photo/i.test(mail?.body ?? "photo") && (await emails(ben.email, "%has been closed%")) === 0);

      // Afterwards.
      await freshLimits();
      const again = await asApp("/api/auth/sign-in/email", { body: { email: ben.email, password: ben.password }, jar: new Map() });
      const stranger = await asApp("/api/auth/sign-in/email", { body: { email: `appdel-${RUN}-nobody@example.test`, password: ben.password }, jar: new Map() });
      check("signing in is refused exactly like a wrong password", again.status === 401 && again.status === stranger.status && JSON.stringify(again.json) === JSON.stringify(stranger.json), `${again.status} ${again.text.slice(0, 120)}`);
      const second = await right(ben);
      check("the old sign-in is nobody at every address: the opening, the screen, and a second press", (await startOf(ben)).me === null && refusal(await get(ben)) === "not_signed_in" && refusal(second) === "not_signed_in" && refusal(await asApp("/api/app/account", { jar: ben.jar })) === "not_signed_in");
      const login = await asBrowser("/login?notice=deleted");
      check("the website's login page has the fixed notice, and the old browser login is sent to log in", words(login.text).includes(W.done) && [302, 303, 307].includes((await asBrowser("/account", { jar: ben.web })).status));
      const reopened = await closing.reopenAccount(ben.id).then(() => "opened").catch((error: Error) => error.message);
      check("the founder's \"Open again\" is refused for it, and it stays closed", reopened === "This account was deleted by its owner and cannot be opened again." && (await isDeleted(ben)), reopened);
    }

    // ----------------------------------------------------------------------
    console.log("\n3. Five wrong tries in an hour, an admin, an account made with Google, an unconfirmed address");
    {
      const tess = await newPerson("tess");
      const said: string[] = [];
      for (let i = 0; i < WRONG_TRIES; i++) said.push(sentence(await press(tess, { understood: true, password: "wrong-password-here" })));
      const sixth = await right(tess);
      check("five wrong passwords are each said to be wrong; the sixth press, with the right one, is refused for the rest of the hour", said.every((one) => one === W.wrongPassword) && refusal(sixth) === "not_valid" && sentence(sixth) === W.tooManyTries && (await isOpen(tess)), `${said.join(" | ")} // ${sentence(sixth)}`);
      const siteSixth = await sitePress(tess, {});
      check("the website's press is refused by the same count", noticeOf(siteSixth.to) === W.tooManyTries && (await isOpen(tess)), siteSixth.to);
      // Pretended: an hour has passed since the first of those tries.
      await db.update(schema.rateLimit).set({ lastRequest: Date.now() - HOUR - MINUTE }).where(eq(schema.rateLimit.key, triesKey(tess.id)));
      const later = await sitePress(tess, {});
      check("an hour later the website's press, with the right password, deletes and leads to the login page's notice", later.found && later.to.includes("/login?notice=deleted") && (await isDeleted(tess)), later.to);

      const adam = await newPerson("adam");
      await db.insert(schema.admins).values({ userId: adam.id });
      const refused = await right(adam);
      check("an admin's account is refused, with the right password too", refusal(refused) === "not_valid" && sentence(refused) === "An admin account cannot be closed here." && (await isOpen(adam)), sentence(refused));
      await db.delete(schema.admins).where(eq(schema.admins.userId, adam.id));

      // Pretended: an account made with Google has no password row of its own.
      const gina = await newPerson("gina");
      await db.update(schema.account).set({ providerId: "google" }).where(and(eq(schema.account.userId, gina.id), eq(schema.account.providerId, "credential")));
      const ginaPage = await sitePage(gina.web);
      const ginaPress = await right(gina);
      check("an account made with Google reads how to set a password, has no form, and a press is refused without counting as a wrong try", words(ginaPage.text).includes(W.noPassword) && formFields(ginaPage.text, "understood") === null && sentence(ginaPress) === W.noPassword && (await isOpen(gina)) && (await db.select().from(schema.rateLimit).where(eq(schema.rateLimit.key, triesKey(gina.id)))).length === 0);

      const uma = await newPerson("uma");
      await db.update(schema.user).set({ emailVerified: false }).where(eq(schema.user.id, uma.id));
      const unconfirmed = await right(uma);
      check("someone whose email address is not confirmed is refused at both addresses, and stays", refusal(await get(uma)) === "confirm_email" && refusal(unconfirmed) === "confirm_email" && (await isOpen(uma)));
    }

    // ----------------------------------------------------------------------
    console.log("\n4. The gate is wider than the rest of the app: old terms, an unfinished sign-up, a pause");
    {
      const olga = await newPerson("olga");
      await db.update(schema.user).set({ termsVersion: "an-old-version" }).where(eq(schema.user.id, olga.id));
      const start = await startOf(olga);
      const welcome = (await asBrowser("/welcome", { jar: olga.web })).text;
      check("a person whose terms are out of date is at the \"18 and terms\" step, which has the link, and the rest of the app is closed to them", start.me?.next === "welcome" && welcome.includes('href="/account/delete"') && words(welcome).includes(W.link) && refusal(await asApp("/api/app/account", { jar: olga.jar })) === "welcome_needed");
      const page = await get(olga);
      const pressed = await right(olga);
      check("they read the screen and delete, without accepting anything first", page.status === 200 && isDeleteAccount(page.json) && isDeleteDone(pressed.json) && (await isDeleted(olga)) && (await userOf(olga)).termsVersion === "an-old-version");

      const nell = await newPerson("nell", { welcomed: false });
      const nellPage = await sitePage(nell.web);
      const nellPress = await sitePress(nell, {}, nellPage.text);
      check("a person who never finished \"18 and terms\" reads the website's page and deletes there", nellPage.status === 200 && nellPress.found && nellPress.to.includes("/login?notice=deleted") && (await isDeleted(nell)) && (await userOf(nell)).adultConfirmedAt === null, nellPress.to);

      const paula = await newPerson("paula");
      await db.update(schema.user).set({ pausedAt: earlier, pausedReason: "Check." }).where(eq(schema.user.id, paula.id));
      const paulaPress = await right(paula);
      const row = await userOf(paula);
      check("a paused account can delete itself, and is still marked paused afterwards", isDeleteDone(paulaPress.json) && (await isDeleted(paula)) && row.pausedAt !== null, paulaPress.text.slice(0, 200));

      // Pretended: a photo of one's own, and a photo Connect removed and kept for a report (a locked one).
      const photoRow = (who: Person, locked: boolean) => db.insert(schema.hostPhotos).values({ userId: who.id, network: "upload", sha256: `appdel-${locked ? "locked" : "own"}-${RUN}`, bytes: Buffer.from([255, 216, 255]), takenAt: new Date(now.getTime() - DAY), checkedBy: "a check", rulesVersion: "a check", width: 1, height: 1, byteLength: 3, ...(locked ? { lockedAt: new Date() } : {}) });
      const photosOf = (who: Person) => db.select({ id: schema.hostPhotos.id }).from(schema.hostPhotos).where(eq(schema.hostPhotos.userId, who.id));
      const mailOf = async (who: Person) => (await db.select().from(schema.emailOutbox).where(and(eq(schema.emailOutbox.to, who.email), eq(schema.emailOutbox.subject, "You deleted your Connect account"))))[0]?.body ?? "";
      const pia = await newPerson("pia");
      const lars = await newPerson("lars");
      await photoRow(pia, false);
      await photoRow(lars, true);
      const [piaPage, larsPage] = [await read(pia), await read(lars)];
      await right(pia);
      await right(lars);
      check("a person with a photo reads that it is deleted; it is, and the email says so", piaPage.now.map(flat).includes(W.photo) && (await isDeleted(pia)) && (await photosOf(pia)).length === 0 && (await mailOf(pia)).includes("Your photo is deleted."));
      check("a photo Connect removed and kept for a report stays, and neither the screen nor the email says it was deleted", !larsPage.now.map(flat).includes(W.photo) && (await isDeleted(lars)) && (await photosOf(lars)).length === 1 && (await mailOf(lars)) !== "" && !/photo/i.test(await mailOf(lars)));
    }

    // ----------------------------------------------------------------------
    console.log("\n5. A second sign-in step");
    {
      const sam = await newPerson("sam");
      const enabled = await asBrowser("/api/auth/two-factor/enable", { body: { password: sam.password, issuer: "Connect" }, jar: sam.web });
      const secret = secretOf(String((enabled.json as { totpURI?: string } | null)?.totpURI ?? "otpauth://none"));
      const verified = await asBrowser("/api/auth/two-factor/verify-totp", { body: { code: totpCode(secret), trustDevice: false }, jar: sam.web });
      if (enabled.status !== 200 || verified.status !== 200 || !(await userOf(sam)).twoFactorEnabled) throw new Error(`The second step could not be set up for an ordinary account: ${enabled.status} / ${verified.status}`);
      const page = await read(sam);
      const web = (await sitePage(sam.web)).text;
      check("an ordinary account with a second step is asked for a code, in the app and on the website", page.codeLabel === W.codeLabel && web.includes('name="code"') && words(web).includes(W.codeLabel));
      const noCode = await right(sam);
      const wrongCode = await right(sam, { code: totpCode(secret) === "000000" ? "111111" : "000000" });
      check("no code and a wrong code are refused, with the right password", sentence(noCode) === W.wrongCode && sentence(wrongCode) === W.wrongCode && (await isOpen(sam)), `${sentence(noCode)} / ${sentence(wrongCode)}`);
      const done = await right(sam, { code: totpCode(secret) });
      check("the right code deletes", isDeleteDone(done.json) && (await isDeleted(sam)), done.text.slice(0, 200));
    }

    // ----------------------------------------------------------------------
    console.log("\n6. Calls, a request, a call under way; and the helper's tidying afterwards");
    {
      const hana = await newPerson("hana");
      const hers = await asHost(hana, "Hana");
      const carl = await newPerson("carl");
      const tomorrow = new Date(Math.floor((Date.now() + DAY) / 1000) * 1000);
      const inTen = new Date(Math.floor((Date.now() + 10 * MINUTE) / 1000) * 1000);
      // Both paid, and the near one inside the time in which the customer's own cancelling would cost the full price.
      const far = await B.createTestCall({ hostId: hana.id, customerId: carl.id, startsAt: tomorrow, endsAt: new Date(tomorrow.getTime() + 15 * MINUTE), pricePer15Cents: 2000, freeCancelMinutes: 60 });
      const near = await B.createTestCall({ hostId: hana.id, customerId: carl.id, startsAt: inTen, endsAt: new Date(inTen.getTime() + 15 * MINUTE), pricePer15Cents: 2000, freeCancelMinutes: 1440 });
      const askedFor = new Date(tomorrow.getTime() + 3 * DAY);
      const [request] = await db.insert(schema.bookings).values({ hostId: hana.id, customerId: carl.id, startsAt: askedFor, endsAt: new Date(askedFor.getTime() + 30 * MINUTE), lengthMinutes: 30, breakMinutes: 5, pricePer15Cents: 2000, totalCents: 4000, freeCancelMinutes: 0, stage: "waiting", source: "customer", requestKey: randomUUID(), requestedAt: new Date(), cardConsentVersion: CARD_CONSENT_VERSION }).returning();

      const page = await read(carl);
      const said = page.now.map(flat);
      check(
        "a customer with two calls and a waiting request reads each call with the host's name and its moment, \"nobody is charged\", and the request; no price anywhere",
        said.length === 4 && said[0] === `Your call with ${hers.displayName} on [${inTen.toISOString()}] is cancelled. Nobody is charged for it.` && said[1] === `Your call with ${hers.displayName} on [${tomorrow.toISOString()}] is cancelled. Nobody is charged for it.` && said[2] === W.requests(1) && said[3] === W.signedOut && !/\$\d/.test(JSON.stringify(page)),
        said,
      );
      const web = words((await sitePage(carl.web)).text);
      check("the website's page says the same about the calls and the request", web.includes(`Your call with ${hers.displayName} on`) && web.includes("is cancelled. Nobody is charged for it.") && web.includes(W.requests(1)));
      const hanaPage = await read(hana);
      check("the host of those calls would read them with the customer's name, her page taken down, and the same request", hanaPage.now.map(flat).filter((one) => one.startsWith(`Your call with ${carl.name} on`)).length === 2 && hanaPage.now.map(flat).includes(W.hostPage) && hanaPage.now.map(flat).includes(W.requests(1)));

      const toldBefore = (await db.select({ id: schema.emailOutbox.id }).from(schema.emailOutbox).where(eq(schema.emailOutbox.to, hana.email))).length;
      const pressed = await right(carl);
      const [farNow, nearNow] = [await callNow(far.callId), await callNow(near.callId)];
      const payments = await db.select().from(schema.payments).where(inArray(schema.payments.callId, [far.callId, near.callId]));
      const [requestNow] = await db.select().from(schema.bookings).where(eq(schema.bookings.id, request.id));
      const toldAfter = (await db.select({ id: schema.emailOutbox.id }).from(schema.emailOutbox).where(eq(schema.emailOutbox.to, hana.email))).length;
      check("deleted: both calls are cancelled free (the one ten minutes away too), nobody is charged, and the request is ended", isDeleteDone(pressed.json) && (await isDeleted(carl)) && [farNow, nearNow].every((call) => call.cancelledAt !== null && call.cancelledLate === false) && payments.length === 2 && payments.every((payment) => payment.status === "closed_uncharged") && requestNow.stage !== "waiting", `${farNow.cancelledAt} ${nearNow.cancelledLate} ${payments.map((p) => p.status)} ${requestNow.stage}`);
      check("the host is told", toldAfter > toldBefore, `${toldBefore} -> ${toldAfter}`);

      // The helper's once-a-minute tidying, for this one account, as if the deletion were some minutes old.
      await db.update(schema.user).set({ closedAt: new Date(Date.now() - 10 * MINUTE) }).where(eq(schema.user.id, carl.id));
      const stateBefore = JSON.stringify([await callNow(far.callId), await callNow(near.callId), await db.select().from(schema.payments).where(inArray(schema.payments.callId, [far.callId, near.callId]))]);
      const mailBefore = (await db.select({ id: schema.emailOutbox.id }).from(schema.emailOutbox).where(inArray(schema.emailOutbox.to, [hana.email, carl.email]))).length;
      await closing.finishPausesAndClosures(new Date(), carl.id);
      await closing.finishPausesAndClosures(new Date(), carl.id);
      const stateAfter = JSON.stringify([await callNow(far.callId), await callNow(near.callId), await db.select().from(schema.payments).where(inArray(schema.payments.callId, [far.callId, near.callId]))]);
      const mailAfter = (await db.select({ id: schema.emailOutbox.id }).from(schema.emailOutbox).where(inArray(schema.emailOutbox.to, [hana.email, carl.email]))).length;
      check("the helper's tidying afterwards changes nothing and does nothing twice", stateBefore === stateAfter && mailBefore === mailAfter);

      // A stop in the middle: the account is locked, and the server stopped before a call ahead was cancelled.
      const cut = await newPerson("cut");
      const left = await B.createTestCall({ hostId: hana.id, customerId: cut.id, startsAt: new Date(tomorrow.getTime() + HOUR), endsAt: new Date(tomorrow.getTime() + HOUR + 15 * MINUTE), pricePer15Cents: 0, freeCancelMinutes: 0 });
      const lockedAt = new Date(Date.now() - 10 * MINUTE);
      await db.update(schema.user).set({ closedAt: lockedAt, deletedByOwnerAt: lockedAt, closedReason: closing.DELETED_BY_OWNER }).where(eq(schema.user.id, cut.id));
      await closing.finishPausesAndClosures(new Date(), cut.id);
      const leftNow = await callNow(left.callId);
      await closing.finishPausesAndClosures(new Date(), cut.id);
      check("what a stop after the lock left over is finished by the helper, once: the call ahead is cancelled free", leftNow.cancelledAt !== null && leftNow.cancelledLate === false && (await callNow(left.callId)).cancelledAt?.getTime() === leftNow.cancelledAt?.getTime());

      // During a call: the person is put out of it; the call is not cancelled, and its record decides the rest.
      const dora = await newPerson("dora");
      const began = new Date(Math.floor((Date.now() - 2 * MINUTE) / 1000) * 1000);
      const under = await B.createTestCall({ hostId: hana.id, customerId: dora.id, startsAt: began, endsAt: new Date(began.getTime() + 15 * MINUTE), pricePer15Cents: 0, freeCancelMinutes: 0 });
      const doraPage = await read(dora);
      const doraPress = await right(dora);
      const underNow = await callNow(under.callId);
      check("someone in a call is told, before the press, that deleting takes them out of it; the call itself is not cancelled", flat(doraPage.now[0]) === W.inCall && isDeleteDone(doraPress.json) && (await isDeleted(dora)) && underNow.cancelledAt === null, `${flat(doraPage.now[0])} / ${underNow.cancelledAt}`);
      check("the host of that call still has it on her page, to end or report", (await asApp(`/api/app/calls/${under.callId}`, { jar: hana.jar })).status === 200);

      // The host herself deletes: her page is gone, and a customer's call with her is cancelled free.
      const erin = await newPerson("erin");
      const withHost = await B.createTestCall({ hostId: hana.id, customerId: erin.id, startsAt: new Date(tomorrow.getTime() + 2 * HOUR), endsAt: new Date(tomorrow.getTime() + 2 * HOUR + 15 * MINUTE), pricePer15Cents: 2000, freeCancelMinutes: 0 });
      const erinTold = (await db.select({ id: schema.emailOutbox.id }).from(schema.emailOutbox).where(eq(schema.emailOutbox.to, erin.email))).length;
      const hanaPress = await right(hana);
      const withHostNow = await callNow(withHost.callId);
      const [erinPayment] = await db.select().from(schema.payments).where(eq(schema.payments.callId, withHost.callId));
      const [profile] = await db.select().from(schema.hostProfiles).where(eq(schema.hostProfiles.userId, hana.id));
      check("a host deletes: her customer's call is cancelled and not charged, the customer is told, her profile is suspended and her page is gone", isDeleteDone(hanaPress.json) && (await isDeleted(hana)) && withHostNow.cancelledAt !== null && withHostNow.cancelledLate === false && erinPayment.status === "closed_uncharged" && (await db.select({ id: schema.emailOutbox.id }).from(schema.emailOutbox).where(eq(schema.emailOutbox.to, erin.email))).length > erinTold && profile.status === "suspended" && refusal(await asApp(`/api/app/hosts/${hers.handle}`, { jar: erin.jar })) === "not_found", `${withHostNow.cancelledAt} ${erinPayment.status} ${profile.status}`);
      const askedAfter = await asApp(`/api/app/hosts/${hers.handle}/book`, { jar: erin.jar, body: { start: new Date(tomorrow.getTime() + 2 * DAY).toISOString(), length: 30, requestKey: randomUUID(), seen: { price: 2000, freeCancel: 0 } } });
      const waitingNow = await db.select({ id: schema.bookings.id }).from(schema.bookings).where(and(eq(schema.bookings.hostId, hana.id), eq(schema.bookings.customerId, erin.id), eq(schema.bookings.stage, "waiting")));
      check("asking her for a call is refused, and no request is made", askedAfter.status !== 200 && waitingNow.length === 0, `${askedAfter.status} ${askedAfter.text.slice(0, 160)}`);

      // A host who typed her email address as the name on her page: her customer's screen says "your host" in its place.
      const emma = await newPerson("emma");
      const cora = await newPerson("cora");
      await asHost(emma, "Emma");
      await db.update(schema.hostProfiles).set({ displayName: emma.email }).where(eq(schema.hostProfiles.userId, emma.id));
      const withEmma = new Date(tomorrow.getTime() + 4 * HOUR);
      await B.createTestCall({ hostId: emma.id, customerId: cora.id, startsAt: withEmma, endsAt: new Date(withEmma.getTime() + 15 * MINUTE), pricePer15Cents: 0, freeCancelMinutes: 0 });
      const coraPage = await read(cora);
      check("a host's name that reads as an email address is never shown: the call is \"with your host\"", flat(coraPage.now[0]) === `Your call with your host on [${withEmma.toISOString()}] is cancelled. Nobody is charged for it.` && !JSON.stringify(coraPage).includes(emma.email) && !(await sitePage(cora.web)).text.includes(emma.email), flat(coraPage.now[0]));
    }

    // ----------------------------------------------------------------------
    console.log("\n7. A host's earnings: two true totals, and nothing about where they came from");
    {
      const giver = await newPerson("giver");
      // Two hosts with the same two totals: Ada from two calls, Bea from a call and a tip. Bea also has a project
      // with a name, and a contribution to it that is not ready yet; Ada has a call's share of the same amount.
      const ada = await newPerson("ada");
      const bea = await newPerson("bea");
      await asHost(ada, "Ada");
      await asHost(bea, "Bea");
      const project = `Garden ${RUN}`;
      await callShare(ada, giver, { share: 1238, readyAt: earlier });
      await callShare(ada, giver, { share: 500, readyAt: earlier });
      await callShare(ada, giver, { share: 1558, readyAt: later });
      const tipped = await callShare(bea, giver, { share: 1238, readyAt: earlier });
      await otherShare(bea, giver, { tipFor: tipped }, { share: 500, readyAt: earlier });
      await otherShare(bea, giver, { project }, { share: 1558, readyAt: later });
      const [adaPage, beaPage] = [await read(ada), await read(bea)];
      // (Neither has a payout account, so the sentence ends with where to finish one.)
      const expected = W.earnings(formatMoney(1738), formatMoney(1558), false);
      check("each reads one earnings sentence with the true totals (the tip counted in), and the button to her earnings", adaPage.earnings === expected && beaPage.earnings === expected && beaPage.toEarnings === W.toEarnings, `${adaPage.earnings} // ${beaPage.earnings}`);
      check("the two answers are the same, field by field: nothing tells a tip or a project from a call", JSON.stringify(adaPage) === JSON.stringify(beaPage), `${JSON.stringify(adaPage).slice(0, 240)} // ${JSON.stringify(beaPage).slice(0, 240)}`);
      const [adaWrong, beaWrong] = [await press(ada, { understood: true, password: "wrong-password-here" }), await press(bea, { understood: true, password: "wrong-password-here" })];
      check("and so are their refusals", adaWrong.status === beaWrong.status && adaWrong.text === beaWrong.text && sentence(beaWrong) === W.wrongPassword);

      // The same two totals as her earnings screen shows. (A payout account under a made-up number: Stripe cannot be asked, and the screen says so beside its box.)
      await db.update(schema.hostSettings).set({ stripeAccountId: `acct_appdel${RUN}`, payoutsReady: true }).where(eq(schema.hostSettings.userId, bea.id));
      const earnings = (await asApp("/api/app/hosting/earnings", { jar: bea.jar })).json as AppEarnings | null;
      check("the totals equal the ones on her earnings screen", Boolean(earnings?.box) && flat(earnings?.box?.ready).includes(formatMoney(1738)) && flat(earnings?.box?.waiting?.words).includes(formatMoney(1558)), `${flat(earnings?.box?.ready)} / ${flat(earnings?.box?.waiting?.words)}`);
      await db.update(schema.hostSettings).set({ stripeAccountId: null, payoutsReady: false }).where(eq(schema.hostSettings.userId, bea.id));

      const beaWeb = words((await sitePage(bea.web)).text);
      check("the website's page says the same earnings sentence, and (only there) that her project is taken down", beaWeb.includes(expected) && beaWeb.includes("Your project is taken down.") && !words((await sitePage(ada.web)).text).includes("Your project is taken down."));
      check("nothing in Bea's phone answer names her project or the giver", !JSON.stringify(beaPage).includes(project) && !JSON.stringify(beaPage).includes(giver.name));

      const none = await newPerson("none");
      await asHost(none, "None");
      const nonePage = await read(none);
      check("a host with nothing uncollected reads no earnings sentence; her page is taken down, and no members are named", nonePage.earnings === null && nonePage.toEarnings === null && nonePage.now.map(flat).includes(W.hostPage));
    }

    // ----------------------------------------------------------------------
    console.log("\n8. Memberships: the 14 days in the membership's own words, and what the deletion ends");
    if (!withStripe) {
      console.log("   (skipped: a member's month is held on a real test card, and STRIPE_SECRET_KEY is not a test key here)");
    } else {
      const { stripe } = await import("../src/lib/payments/stripe");
      const J = await import("../src/lib/membership/join");
      const C = await import("../src/lib/membership/charge");
      const S = await import("../src/lib/membership/state");
      const F = await import("../src/lib/membership/fourteen-days");
      const { MEMBERSHIP_WORDING_VERSION } = await import("../src/lib/membership/wording");
      const mona = await newPerson("mona");
      const hers = await asHost(mona, "Mona");
      await db.update(schema.hostSettings).set({ payoutsReady: true }).where(eq(schema.hostSettings.userId, mona.id));
      await db.insert(schema.hostCalendars).values({ userId: mona.id, timeZone: "America/New_York", lengths: "30", noticeHours: 24, horizonWeeks: 2, breakMinutes: 5 });
      await db.insert(schema.weeklyHours).values([1, 2, 3, 4, 5, 6, 7].map((weekday) => ({ hostId: mona.id, weekday, startMinute: 540, endMinute: 1020 })));
      await db.insert(schema.membershipOffers).values({ hostId: mona.id, on: true, pricePer15Cents: 750, includedMinutes: 120 });
      await setSwitches({ memberships: "named", membershipsHosts: [...new Set([...before.membershipsHosts, mona.id])] });
      const monthOf = async (id: string) => (await db.select().from(months).where(eq(months.id, id)))[0];
      const membershipOf = async (id: string) => (await db.select().from(schema.memberships).where(eq(schema.memberships.id, id)))[0];
      /** Pretended: the two have talked (a host invites the people she has talked to). */
      async function talked(customer: Person) {
        const startsAt = new Date(Math.floor((Date.now() - 2 * DAY) / 1000) * 1000 - ++shares * HOUR);
        const endsAt = new Date(startsAt.getTime() + 15 * MINUTE);
        const [call] = await db.insert(schema.calls).values({ hostId: mona.id, customerId: customer.id, startsAt, endsAt, roomName: `appdel-${randomUUID()}`, pricePer15Cents: 0, freeCancelMinutes: 0, closedAt: new Date(endsAt.getTime() + MINUTE) }).returning();
        await db.insert(schema.bookings).values({ hostId: mona.id, customerId: customer.id, startsAt, endsAt, lengthMinutes: 15, breakMinutes: 5, pricePer15Cents: 0, totalCents: 0, freeCancelMinutes: 0, stage: "accepted", source: "customer", requestKey: randomUUID(), requestedAt: startsAt, decidedAt: startsAt, callId: call.id });
        for (const who of [mona.id, customer.id]) {
          const session = `PA_${randomUUID().slice(0, 12)}`;
          for (const [type, at] of [["participant_joined", 0], ["participant_left", 900]] as const) {
            await db.insert(schema.attendanceEvents).values({ provider: "livekit", providerEventId: `appdel-${randomUUID()}`, callId: call.id, type, roomSessionId: "RM_appdel", participantIdentity: who, participantSessionId: session, providerTime: new Date(startsAt.getTime() + at * 1000), payload: "{}" });
          }
        }
      }
      /** A member made by this tool: invited, joined, the first month held with a test card. */
      async function member(person: Person): Promise<{ membershipId: string; monthId: string }> {
        await talked(person);
        const invitation = await J.invite({ hostId: mona.id, customerId: person.id, now: new Date() });
        const started = await J.join({ customerId: person.id, inviteId: invitation.inviteId, requestId: randomUUID(), agreed: true, wordingVersion: MEMBERSHIP_WORDING_VERSION, now: new Date() });
        await C.payNow({ monthId: started.monthId, memberId: person.id });
        await stripe().paymentIntents.confirm((await monthOf(started.monthId)).stripePaymentIntentId!, { payment_method: "pm_card_visa", return_url: "https://example.com/return" });
        const held = await C.syncMonth(started.monthId, new Date());
        if (held.status !== "held") throw new Error(`A test month could not be held at Stripe: it is "${held.status}".`);
        return started;
      }

      const dan = await newPerson("dan");
      const fay = await newPerson("fay");
      const dans = await member(dan);
      const fays = await member(fay);
      const joinedAt = (await monthOf(dans.monthId)).authorisedAt!;

      // Day 1: the button is open, nothing on record.
      const open = await read(dan);
      const own = ((await asApp(`/api/app/memberships/${dans.membershipId}`, { jar: dan.jar })).json as AppMembership | null)?.cancel?.fourteen ?? null;
      check(
        "a member in the first 14 days reads that the membership ends, then the membership's own words about \"Cancel within 14 days\", then to do that first, with the way to that membership",
        open.now.map(flat).includes(W.membership(hers.displayName)) && open.fourteen.length === 1 && own !== null && flat(open.fourteen[0].words) === flat(own.words) && flat(open.fourteen[0].words).startsWith(MEMBER_WORDS.fourteenFor(F.lastDayFor(joinedAt), null)) && open.fourteen[0].then === W.fourteenOpen && open.fourteen[0].membershipId === dans.membershipId && open.fourteen[0].open === W.toMembership,
        open.fourteen,
      );
      const openWeb = (await sitePage(dan.web)).text;
      check("the website's page says the same, with the link to the membership's page", words(openWeb).includes(W.fourteenOpen) && openWeb.includes(`href="/memberships/${dans.membershipId}"`));

      // Day 20, nothing on record: no line at all.
      await db.update(months).set({ authorisedAt: new Date(joinedAt.getTime() - 20 * DAY) }).where(eq(months.id, dans.monthId));
      const late = await read(dan);
      check("on day 20, with nothing on record, there is no line about the 14 days", late.fourteen.length === 0 && late.now.map(flat).includes(W.membership(hers.displayName)), late.fourteen);

      // Asked on day 13, opened on day 20: the request is on record and nothing stops it.
      const day13 = new Date(Date.now() - 7 * DAY);
      const asked = { day: F.dayOf(day13), inWriting: false };
      await db.update(schema.memberships).set({ fourteenAskedAt: day13, fourteenMonthId: dans.monthId }).where(eq(schema.memberships.id, dans.membershipId));
      const finishing = await read(dan);
      const finishingWords = flat(finishing.fourteen[0]?.words);
      check(
        "asked on day 13 and opened on day 20: the membership's words for a request on record, no day that is over, \"on the membership's page\" and not \"here\", and to wait until it shows finished",
        finishing.fourteen.length === 1 && finishingWords.startsWith(MEMBER_WORDS.fourteenFor("", asked, W.fourteenPlace)) && finishingWords.includes(`on ${asked.day} (UTC), in time`) && !finishingWords.includes("until the end of") && !finishingWords.includes("again here") && finishing.fourteen[0].then === W.fourteenFinishing && finishing.fourteen[0].membershipId === dans.membershipId,
        finishing.fourteen,
      );

      // That request, stopped by a payment problem, then by a bank's question (each played by the month's own mark).
      await db.update(months).set({ problem: "Stripe took $20.00 of $60.00." }).where(eq(months.id, dans.monthId));
      const byProblem = await read(dan);
      await db.update(months).set({ problem: null, dispute: "open" }).where(eq(months.id, dans.monthId));
      const byBank = await read(dan);
      await db.update(months).set({ dispute: "none" }).where(eq(months.id, dans.monthId));
      check(
        "a request that a rule stops: the membership's own sentence about what stops it, that deleting does not finish it, the address to write to, and no way on",
        byProblem.fourteen.length === 1 && flat(byProblem.fourteen[0].words) === MEMBER_WORDS.fourteenBlocked(asked, F.BLOCKED_FOR_MEMBER.problem) && byProblem.fourteen[0].then === W.fourteenStopped(SUPPORT_EMAIL) && byProblem.fourteen[0].membershipId === null && byProblem.fourteen[0].open === null && flat(byBank.fourteen[0]?.words) === MEMBER_WORDS.fourteenBlocked(asked, F.BLOCKED_FOR_MEMBER.bank),
        `${JSON.stringify(byProblem.fourteen).slice(0, 240)} // ${JSON.stringify(byBank.fourteen).slice(0, 200)}`,
      );
      // Everything moved above is put back: day 1 again, and nothing on record.
      await db.update(months).set({ authorisedAt: joinedAt }).where(eq(months.id, dans.monthId));
      await db.update(schema.memberships).set({ fourteenAskedAt: null, fourteenMonthId: null }).where(eq(schema.memberships.id, dans.membershipId));

      // Dan deletes: the membership ends the ordinary way, the hold is let go, the host is told; a second clean-up does nothing more.
      const monaPage = await read(mona);
      check("the host reads that her membership ends for her 2 members", monaPage.now.map(flat).includes(`${W.hostPage} ${W.members(2)}`), monaPage.now.map(flat));
      // The host's email about it, by its own subject line ("<member>'s membership has ended"; "with you" is only in its text).
      const toldHost = () => emails(mona.email, `${dan.name}'s membership has ended`);
      const hostTold = await toldHost();
      const danPress = await right(dan);
      const ended = await membershipOf(dans.membershipId);
      const monthAfter = await monthOf(dans.monthId);
      check("a member deletes: the membership has ended for good, the month is no longer held, and the host is told once", isDeleteDone(danPress.json) && (await isDeleted(dan)) && ended.status === "ended" && monthAfter.status !== "held" && (await toldHost()) === hostTold + 1, `${ended.status} ${monthAfter.status}, emails to the host about it: ${hostTold} before, ${await toldHost()} after`);
      await S.cleanUpEndedMemberships([dans.membershipId], new Date());
      check("a second clean-up of that membership changes nothing: nothing is let go or paid back twice", JSON.stringify(await monthOf(dans.monthId)) === JSON.stringify(monthAfter) && (await db.select().from(schema.membershipRefunds).where(eq(schema.membershipRefunds.monthId, dans.monthId))).length <= 1);
      check("nothing was asked in the other member's name: Fay's membership runs on, with no request on record", (await membershipOf(fays.membershipId)).status === "active" && (await membershipOf(fays.membershipId)).fourteenAskedAt === null);

      // A membership a bank's dispute already ended, and the bank's two decisions after the deletion. Each member's
      // month is taken (it runs), then the bank disputes it: the step Stripe's message calls, as the other tools play it.
      const E = await import("../src/lib/membership/ending");
      const refundsOf = (monthId: string) => db.select().from(schema.membershipRefunds).where(eq(schema.membershipRefunds.monthId, monthId));
      const placesOf = async (monthId: string) => {
        const month = await monthOf(monthId);
        return [month.freeCents, month.setAsideCents, month.usedCents, month.expiredCents, month.toPayBackCents, month.paidBackCents].join("/");
      };
      // A paid month that runs, with nothing used and no dispute: the deletion ends the membership the ordinary way, and
      // exactly what was not used (here the whole month) is owed back to the card, once.
      const ivy = await newPerson("ivy");
      const ivys = await member(ivy);
      await C.takeNow(ivys.monthId, new Date());
      const ivyBefore = await monthOf(ivys.monthId);
      const ivyPress = await right(ivy);
      const ivyAfter = await monthOf(ivys.monthId);
      const ivyLines = await refundsOf(ivys.monthId);
      const owed = (lines: Array<{ amountCents: number }>) => lines.reduce((sum, line) => sum + line.amountCents, 0);
      check(
        "a member with a paid month that runs deletes: the membership ends, and exactly what was not used (all of it) is owed back to the card",
        isDeleteDone(ivyPress.json) && (await isDeleted(ivy)) && (await membershipOf(ivys.membershipId)).status === "ended" && ivyBefore.status === "running" && ivyBefore.freeCents === ivyBefore.totalCents && ivyBefore.totalCents > 0 && ivyAfter.freeCents === 0 && ivyAfter.toPayBackCents + ivyAfter.paidBackCents === ivyBefore.totalCents && owed(ivyLines) === ivyBefore.totalCents,
        `${ivyBefore.status} ${ivyBefore.freeCents}/${ivyBefore.totalCents} -> ${await placesOf(ivys.monthId)}, lines: ${ivyLines.map((line) => line.amountCents).join(",")}`,
      );
      await S.cleanUpEndedMemberships([ivys.membershipId], new Date());
      const ivyAgain = await refundsOf(ivys.monthId);
      check("a second clean-up adds no pay-back", ivyAgain.length === ivyLines.length && owed(ivyAgain) === ivyBefore.totalCents && (await monthOf(ivys.monthId)).toPayBackCents + (await monthOf(ivys.monthId)).paidBackCents === ivyBefore.totalCents, await placesOf(ivys.monthId));

      async function disputed(name: string) {
        const person = await newPerson(name);
        const theirs = await member(person);
        await C.takeNow(theirs.monthId, new Date());
        await E.recordMonthDispute(theirs.monthId, "open", new Date());
        await S.cleanUpEndedMemberships([theirs.membershipId], new Date());
        return { person, ...theirs, frozen: await placesOf(theirs.monthId) };
      }
      const gus = await disputed("gus"); // the bank decides for Connect
      const hal = await disputed("hal"); // the bank decides against Connect
      const gusPage = await read(gus.person);
      check(
        "a membership a bank's dispute already ended has no sentence that it ends and no line about the 14 days; the sentences for everyone cover it",
        (await membershipOf(gus.membershipId)).status === "ended" && (await monthOf(gus.monthId)).dispute === "open" && gusPage.fourteen.length === 0 && !gusPage.now.map(flat).includes(W.membership(hers.displayName)) && gusPage.general.join(" ").includes("stops no bank dispute"),
        `${(await membershipOf(gus.membershipId)).status} ${(await monthOf(gus.monthId)).dispute} ${JSON.stringify(gusPage.fourteen).slice(0, 160)}`,
      );
      const [gusPress, halPress] = [await right(gus.person), await right(hal.person)];
      check(
        "both delete while the bank is still looking: the months stay frozen as they stood, and nothing is paid back",
        isDeleteDone(gusPress.json) && isDeleteDone(halPress.json) && (await isDeleted(gus.person)) && (await isDeleted(hal.person)) && (await placesOf(gus.monthId)) === gus.frozen && (await placesOf(hal.monthId)) === hal.frozen && (await refundsOf(gus.monthId)).length === 0 && (await refundsOf(hal.monthId)).length === 0,
        `${gus.frozen} -> ${await placesOf(gus.monthId)} // ${hal.frozen} -> ${await placesOf(hal.monthId)}`,
      );
      // Connect wins: the month goes on from where it stood, and what he had not used goes back to his card, once.
      await E.recordMonthDispute(gus.monthId, "won", new Date());
      const won = await monthOf(gus.monthId);
      const wonLines = await refundsOf(gus.monthId);
      check(
        "Connect wins: what he had not used is owed back to his card, in one line for all of it",
        won.dispute === "won" && won.freeCents === 0 && won.totalCents > 0 && won.toPayBackCents + won.paidBackCents === won.totalCents && wonLines.length === 1 && wonLines[0].amountCents === won.totalCents,
        `${won.dispute} ${await placesOf(gus.monthId)} lines: ${wonLines.map((line) => line.amountCents).join(",")}`,
      );
      await E.recordMonthDispute(gus.monthId, "won", new Date());
      await S.cleanUpEndedMemberships([gus.membershipId], new Date());
      const wonAgain = await monthOf(gus.monthId);
      check("the decision recorded a second time, and a second clean-up: nothing more is owed or paid", (await refundsOf(gus.monthId)).length === 1 && wonAgain.toPayBackCents + wonAgain.paidBackCents === won.totalCents, await placesOf(gus.monthId));
      // Connect loses: the bank has taken the payment back. Nothing is paid to him, and the month stays frozen for good.
      await E.recordMonthDispute(hal.monthId, "lost", new Date());
      await S.cleanUpEndedMemberships([hal.membershipId], new Date());
      check("Connect loses: nothing is paid to him, and the month stays frozen as it stood", (await monthOf(hal.monthId)).dispute === "lost" && (await placesOf(hal.monthId)) === hal.frozen && (await refundsOf(hal.monthId)).length === 0, `${(await monthOf(hal.monthId)).dispute} ${hal.frozen} -> ${await placesOf(hal.monthId)}`);

      // The host deletes: her other member's membership ends, and nothing is asked in that member's name.
      const fayTold = await emails(fay.email, "%has ended%");
      const monaPress = await right(mona);
      const faysNow = await membershipOf(fays.membershipId);
      check("the host deletes: her member's membership ends, the member is told, and no 14-day request was made for them", isDeleteDone(monaPress.json) && (await isDeleted(mona)) && faysNow.status === "ended" && faysNow.fourteenAskedAt === null && (await emails(fay.email, "%has ended%")) === fayTold + 1 && (await monthOf(fays.monthId)).status !== "held", `${faysNow.status} ${(await monthOf(fays.monthId)).status}`);
    }

    // ----------------------------------------------------------------------
    console.log("\n9. Part 19b: what a host leaves is sent by the helper (what needs no payout account)");
    const U = await import("../src/lib/payments/uncollected");
    const Collect = await import("../src/lib/payments/collect");
    const TB = await import("../src/lib/disputes/takeback");
    const Owed = await import("../src/lib/disputes/owed-by-hand");
    const { COLLECT_REFUSALS } = await import("../src/lib/payments/earnings-words");
    const { splitAfterRefunds } = await import("../src/lib/payments/pricing");
    const triesOf = (host: { id: string }) => db.select().from(schema.uncollectedTries).where(eq(schema.uncollectedTries.hostId, host.id)).orderBy(schema.uncollectedTries.claimedAt);
    const collectionsOf = (host: { id: string }) => db.select().from(schema.collections).where(eq(schema.collections.hostId, host.id)).orderBy(schema.collections.acceptedAt);
    const itemsOf = (collectionId: string) =>
      db
        .select({ paymentId: schema.collectionItems.paymentId, amountCents: schema.collectionItems.amountCents, payoutFeeCents: schema.collectionItems.payoutFeeCents, status: schema.moneyOperations.status })
        .from(schema.collectionItems)
        .innerJoin(schema.moneyOperations, eq(schema.moneyOperations.id, schema.collectionItems.operationId))
        .where(eq(schema.collectionItems.collectionId, collectionId));
    const paymentById = async (id: string) => (await db.select().from(schema.payments).where(eq(schema.payments.id, id)))[0];
    const paymentOfCall = async (callId: string) => (await db.select().from(schema.payments).where(eq(schema.payments.callId, callId)))[0];
    /** The deletion itself, without the screen: the closing with the owner's mark, as the press runs it. */
    const deleteAsOwner = (who: Person) => closing.closeAccount({ userId: who.id, by: who.id, byOwner: true });
    /** The helper's daily round, for this one host, as if it were this moment. */
    const round = (host: Person, at: Date) => U.collectUncollected(at, { hostIds: [host.id] });
    /** The email the helper wrote to this host about a try's collection, and whether a message under "Messages" was written with it. */
    const toldOfTry = async (host: Person, tryId: string) => {
      const key = `uncollected:${tryId}:host:${host.id}`;
      const [email] = await db.select().from(schema.emailOutbox).where(eq(schema.emailOutbox.dedupeKey, key));
      const [message] = await db.select({ id: schema.messages.id }).from(schema.messages).where(eq(schema.messages.key, key));
      return { email: email ?? null, message: Boolean(message) };
    };
    const NOT_FOR_THE_APPS = /project|contribut|diary|\btips?\b/i;
    const payer = await newPerson("payer");
    {
      // The screen before the press: what happens to what she leaves, by how her payout account stands.
      const lena = await newPerson("lena");
      await asHost(lena, "Lena");
      await callShare(lena, payer, { share: 2936, readyAt: earlier });
      await callShare(lena, payer, { share: 3116, readyAt: later });
      const notReady = await read(lena);
      check("a host whose payout account is not ready reads that nothing can be sent, and where to finish it", notReady.earnings === W.earnings("$29.36", "$31.16", false) && notReady.earnings.endsWith('Finish it first, under "Getting paid".'), notReady.earnings);
      await db.update(schema.hostSettings).set({ stripeAccountId: `acct_appdel${RUN}lena`, payoutsReady: true }).where(eq(schema.hostSettings.userId, lena.id));
      const ready = await read(lena);
      check("with a payout account that is ready: what she leaves is sent by itself, without the collection charge", ready.earnings === W.earnings("$29.36", "$31.16", true) && ready.earnings.endsWith("What you leave is sent to your payout account at Stripe by itself once it is ready, without the collection charge."), ready.earnings);
      check("every host reads how to object to a take-back afterwards; a customer does not", ready.general.join("|") === [...W.general, W.objectLater(SUPPORT_EMAIL)].join("|") && (await read(payer)).general.join("|") === W.general.join("|"), ready.general);
      check("the cards and the payout account are kept apart in the words", ready.wiped.includes("Your saved cards are removed at Stripe. A payout account at Stripe stays open, so that money can still reach you."));
      const lenaWeb = words((await sitePage(lena.web)).text);
      check("the website's page says the same three things", [W.earnings("$29.36", "$31.16", true), W.objectLater(SUPPORT_EMAIL), ...W.wiped].every((one) => lenaWeb.includes(one)));
      await db.update(schema.hostSettings).set({ stripeAccountId: null, payoutsReady: false }).where(eq(schema.hostSettings.userId, lena.id));

      // She deletes (the real press), with no payout account: nothing can be sent, the try says why, and it is tried again a day later.
      const pressed = await right(lena);
      const [goodbye] = await db.select().from(schema.emailOutbox).where(and(eq(schema.emailOutbox.to, lena.email), eq(schema.emailOutbox.subject, "You deleted your Connect account")));
      check("the email at the lock tells a host that what she left is sent by itself, how to object later, and that the payout account stays open", isDeleteDone(pressed.json) && (await isDeleted(lena)) && Boolean(goodbye?.body.includes("Earnings you had not collected are sent to your payout account at Stripe by themselves once they are ready, without the collection charge.")) && goodbye.body.includes(W.objectLater(SUPPORT_EMAIL).replace("After deleting you", "You")) && goodbye.body.includes("A payout account at Stripe stays open, so that money can still reach you."), goodbye?.body.slice(0, 900));
      const t0 = new Date();
      await round(lena, t0);
      const first = await triesOf(lena);
      check("no payout account: the helper's try sends nothing and says why; there is no collection", first.length === 1 && first[0].outcome === "nothing" && first[0].reason === COLLECT_REFUSALS.payout && (await collectionsOf(lena)).length === 0, first);
      await round(lena, new Date(t0.getTime() + 2 * HOUR));
      check("a second round two hours later writes no second try", (await triesOf(lena)).length === 1);
      await round(lena, new Date(t0.getTime() + 25 * HOUR));
      check("a day later it is tried again (a day, not a week)", (await triesOf(lena)).length === 2 && U.nextTryAt(t0, true)?.getTime() === t0.getTime() + DAY);

      // Who is not touched: an account the founder closed (no mark), and an open host whose share is new.
      const fern = await newPerson("fern");
      await asHost(fern, "Fern");
      await callShare(fern, payer, { share: 1238, readyAt: earlier });
      await closing.closeAccount({ userId: fern.id, by: payer.id });
      await round(fern, new Date());
      check("an account the founder closed is not the helper's: no try (the founder's final collection is for it)", (await triesOf(fern)).length === 0 && (await collectionsOf(fern)).length === 0);
      const fernOwn = await Collect.acceptCollection({ collectionId: randomUUID(), hostId: fern.id, startedBy: fern.id }).then(() => "accepted", (error: Error) => error.message);
      check("her own press that arrives after the founder closed her account is refused: a closed account's money goes without the charge, by the founder's final collection", fernOwn === Collect.CLOSED_ACCOUNT && (await collectionsOf(fern)).length === 0, fernOwn);
      const opal = await newPerson("opal");
      await asHost(opal, "Opal");
      await callShare(opal, payer, { share: 1238, readyAt: earlier });
      await round(opal, new Date());
      check("an open host with a share that is ready since an hour is not touched", (await triesOf(opal)).length === 0);
      // Her own press still costs 25 cents. (Accepted only: the share is a pretended one, and nothing is sent.)
      await db.update(schema.hostSettings).set({ stripeAccountId: `acct_appdel${RUN}opal`, payoutsReady: true }).where(eq(schema.hostSettings.userId, opal.id));
      const own = randomUUID();
      await Collect.acceptCollection({ collectionId: own, hostId: opal.id, startedBy: opal.id });
      const ownItems = await itemsOf(own);
      check("an open host's own collection still carries the 25-cent charge", ownItems.length === 1 && ownItems[0].payoutFeeCents === 25 && ownItems[0].amountCents === 1238 - 25, ownItems);
      // The same acceptance asked without the charge: only for a closed account, and then 20 cents count and the books show no charge.
      const tiny = await newPerson("tiny");
      await asHost(tiny, "Tiny");
      await callShare(tiny, payer, { share: 20, readyAt: earlier });
      await db.update(schema.hostSettings).set({ stripeAccountId: `acct_appdel${RUN}tiny`, payoutsReady: true }).where(eq(schema.hostSettings.userId, tiny.id));
      const said = (accepting: Promise<unknown>) => accepting.then(() => "accepted", (error: Error) => error.message);
      const freeWhileOpen = await said(Collect.acceptCollection({ collectionId: randomUUID(), hostId: tiny.id, startedBy: null, noCharge: true }));
      check("\"no charge\" is refused for an account that is open", freeWhileOpen === Collect.OPEN_ACCOUNT && (await collectionsOf(tiny)).length === 0, freeWhileOpen);
      const refusedWithCharge = await said(Collect.acceptCollection({ collectionId: randomUUID(), hostId: tiny.id, startedBy: tiny.id }));
      await deleteAsOwner(tiny);
      // After she deleted, only the helper collects for her: her own press that arrives late and the founder's button are both refused.
      const ownPressLate = await said(Collect.acceptCollection({ collectionId: randomUUID(), hostId: tiny.id, startedBy: tiny.id }));
      const foundersButton = await said(Collect.collectForClosedHost({ collectionId: randomUUID(), hostId: tiny.id, adminId: payer.id }));
      check("after she deleted: her own press that arrives late is refused, and so is the founder's final collection; nothing was accepted", ownPressLate === Collect.DELETED_ACCOUNT && foundersButton === Collect.DELETED_ACCOUNT && (await collectionsOf(tiny)).length === 0, `${ownPressLate} / ${foundersButton}`);
      const whole = randomUUID();
      await Collect.acceptCollection({ collectionId: whole, hostId: tiny.id, startedBy: null, noCharge: true });
      const wholeItems = await itemsOf(whole);
      check("20 cents: refused with the charge while her account was open (\"not more than the charge\"), accepted whole without it for the helper once she deleted", refusedWithCharge === COLLECT_REFUSALS.tooLittle && wholeItems.length === 1 && wholeItems[0].amountCents === 20 && wholeItems[0].payoutFeeCents === 0, `${refusedWithCharge} ${JSON.stringify(wholeItems)}`);

      // A collection of hers from 13 months ago without its answer stops a new one, however old it is.
      const una = await newPerson("una");
      await asHost(una, "Una");
      await callShare(una, payer, { share: 1238, readyAt: earlier });
      const old = await paymentOfCall(await callShare(una, payer, { share: 900, readyAt: earlier }));
      const longAgo = new Date(Date.now() - 400 * DAY);
      const [unanswered] = await db.insert(schema.moneyOperations).values({ paymentId: old.id, kind: "transfer", label: `transfer:${old.id}:appdel-${RUN}`, params: JSON.stringify({ amountCents: 875, payoutFeeCents: 25, destination: `acct_appdel${RUN}una`, group: old.callId }), createdAt: longAgo }).returning();
      const oldCollection = randomUUID();
      await db.insert(schema.collections).values({ id: oldCollection, hostId: una.id, startedBy: una.id, acceptedAt: longAgo });
      await db.insert(schema.collectionItems).values({ collectionId: oldCollection, paymentId: old.id, operationId: unanswered.id, amountCents: 875, payoutFeeCents: 25 });
      await deleteAsOwner(una);
      await round(una, new Date());
      check("a collection of hers from 13 months ago with no answer from Stripe: nothing new is started", U.blocksWhileUnanswered(longAgo, new Date()) === false && (await triesOf(una)).length === 0 && (await collectionsOf(una)).length === 1);
      await db.update(schema.moneyOperations).set({ status: "failed", error: "pretended: Stripe shows it did not happen", finishedAt: new Date() }).where(eq(schema.moneyOperations.id, unanswered.id));
      await round(una, new Date());
      check("once it has its answer, the helper tries", (await triesOf(una)).length === 1);

      // The email for a transfer that still has no answer after 26 hours never says "sent". By email only.
      const tova = await newPerson("tova");
      await asHost(tova, "Tova");
      const open = await paymentOfCall(await callShare(tova, payer, { share: 2936, readyAt: earlier }));
      await deleteAsOwner(tova);
      const accepted = new Date(Date.now() - 27 * HOUR);
      const tryId = randomUUID();
      const [sending] = await db.insert(schema.moneyOperations).values({ paymentId: open.id, kind: "transfer", label: `transfer:${open.id}:appdel-${RUN}`, params: JSON.stringify({ amountCents: 2936, payoutFeeCents: 0, destination: `acct_appdel${RUN}tova`, group: open.callId }), createdAt: accepted }).returning();
      await db.insert(schema.collections).values({ id: tryId, hostId: tova.id, startedBy: null, acceptedAt: accepted });
      await db.insert(schema.collectionItems).values({ collectionId: tryId, paymentId: open.id, operationId: sending.id, amountCents: 2936, payoutFeeCents: 0 });
      await db.insert(schema.uncollectedTries).values({ id: tryId, hostId: tova.id, claimedAt: accepted, uncollectedSince: accepted, outcome: "collected", endedAt: accepted });
      const toldNow = await U.tellOfTry(tryId, new Date());
      const told = await toldOfTry(tova, tryId);
      check("she is told by email only, straight to her address: no entry under \"Messages\"", toldNow === true && told.email?.to === tova.email && told.message === false);
      check("a transfer still being checked is not called \"sent\"", told.email?.subject === "We are sending you your earnings" && Boolean(told.email?.body.startsWith("You deleted your Connect account. This is about earnings you had not collected.")) && told.email!.body.includes("Nothing is confirmed as sent yet.") && told.email!.body.includes("Still being checked: $29.36.") && !told.email!.body.includes("Sent to your Stripe payout account"), told.email?.body);
      check("the email asks her to sign in nowhere, names no charge, and has none of the words project, contribution, diary or tip", !/Hosting page|Collect earnings|collection charge|12 months|Read it in the app|\/messages/.test(told.email?.body ?? "x Hosting page") && !NOT_FOR_THE_APPS.test(`${told.email?.subject} ${told.email?.body}`), told.email?.body);
      check("told once: a second look writes nothing", (await U.tellOfTry(tryId, new Date())) === false);

      // ---- An objection that came by email, entered with the time it arrived (what needs no Stripe).
      const [taken] = await db.update(schema.payments).set({ transferStatus: "sent", transferCents: 2936, payoutFeeCents: 0, stripeTransferId: `tr_appdel${RUN}tova` }).where(eq(schema.payments.id, (await paymentOfCall(await callShare(tova, payer, { share: 2936, readyAt: earlier }))).id)).returning();
      const noticed = new Date(Date.now() - 16 * DAY);
      const [refundF] = await db.insert(schema.refunds).values({ paymentId: taken.id, amountCents: 500, decidedBy: payer.id, decidedAs: "admin", status: "done", stripeRefundId: `re_appdel${randomUUID()}`, finishedAt: noticed, afterCollection: true, hostOwesCents: 464, debtLookedAt: noticed }).returning();
      const [debtF] = await db.insert(schema.hostDebts).values({ refundId: refundF.id, paymentId: taken.id, hostId: tova.id, stripeTransferId: taken.stripeTransferId!, amountCents: 464, status: "told", toldAt: noticed, dueAt: new Date(Date.now() - 2 * DAY), firstDueAt: new Date(Date.now() - 2 * DAY) }).returning();
      const debtNow = async (id: string) => (await db.select().from(schema.hostDebts).where(eq(schema.hostDebts.id, id)))[0];
      const future = await TB.holdDebt({ debtId: debtF.id, adminId: payer.id, note: "x", arrivedAt: new Date(Date.now() + HOUR) }).then(() => "entered", (error: Error) => (error instanceof TB.DebtError ? "refused" : `threw ${error.message}`));
      check("an arrival time in the future is refused, and nothing is held", future === "refused" && (await debtNow(debtF.id)).status === "told");
      const arrived = new Date(Date.now() - DAY);
      const held = await TB.holdDebt({ debtId: debtF.id, adminId: payer.id, note: "She wrote on day 15: the customer was happy.", arrivedAt: arrived });
      const heldRow = await debtNow(debtF.id);
      check("an objection entered on day 16 for a take-back that still only has its notice holds it, with the time her email arrived", held === "held" && heldRow.status === "objected" && heldRow.dueAt === null && heldRow.objectedAt?.getTime() === arrived.getTime(), `${held} ${heldRow.status} ${heldRow.objectedAt?.toISOString()}`);
      check("one that is held cannot be entered a second time", (await TB.holdDebt({ debtId: debtF.id, adminId: payer.id, note: "again", arrivedAt: arrived })) === false);
      // Being taken, and Stripe then says no: with the objection on record it goes to "objected", not back to its notice.
      const [refundG] = await db.insert(schema.refunds).values({ paymentId: taken.id, amountCents: 300, decidedBy: payer.id, decidedAs: "admin", status: "done", stripeRefundId: `re_appdel${randomUUID()}`, finishedAt: noticed, afterCollection: true, hostOwesCents: 279, debtLookedAt: noticed }).returning();
      const [debtG] = await db.insert(schema.hostDebts).values({ refundId: refundG.id, paymentId: taken.id, hostId: tova.id, stripeTransferId: taken.stripeTransferId!, amountCents: 279, status: "taking", toldAt: noticed, dueAt: new Date(Date.now() - 2 * DAY), firstDueAt: new Date(Date.now() - 2 * DAY) }).returning();
      const paramsG = { debtId: debtG.id, transferId: taken.stripeTransferId!, amountCents: 279, labelled: true };
      const [takingG] = await db.insert(schema.moneyOperations).values({ paymentId: taken.id, kind: "take_back", label: `takeback:${debtG.id}:1`, params: JSON.stringify(paramsG) }).returning();
      const recorded = await TB.holdDebt({ debtId: debtG.id, adminId: payer.id, note: "Her email of yesterday.", arrivedAt: arrived });
      check("entered while it is being taken: written down, and the taking is left alone", recorded === "recorded" && (await debtNow(debtG.id)).status === "taking" && (await debtNow(debtG.id)).objectedAt?.getTime() === arrived.getTime(), recorded);
      await TB.refuseTakeback(takingG, paramsG, "pretended: Stripe shows this take-back did not happen.");
      const afterNo = await debtNow(debtG.id);
      check("Stripe did not take it: the take-back is \"objected\" with no day, so there is no second try before the founder has decided", afterNo.status === "objected" && afterNo.dueAt === null && afterNo.refusal !== null, `${afterNo.status} ${afterNo.dueAt}`);
      // An objection that was answered holds nothing a second time: Stripe's "no" puts it back to "answered".
      const [refundH] = await db.insert(schema.refunds).values({ paymentId: taken.id, amountCents: 200, decidedBy: payer.id, decidedAs: "admin", status: "done", stripeRefundId: `re_appdel${randomUUID()}`, finishedAt: noticed, afterCollection: true, hostOwesCents: 186, debtLookedAt: noticed }).returning();
      const [debtH] = await db.insert(schema.hostDebts).values({ refundId: refundH.id, paymentId: taken.id, hostId: tova.id, stripeTransferId: taken.stripeTransferId!, amountCents: 186, status: "taking", toldAt: noticed, objectedAt: new Date(Date.now() - 10 * DAY), objection: "It is wrong.", answer: "It is taken after all.", answeredAt: new Date(Date.now() - 9 * DAY), answeredBy: payer.id }).returning();
      const paramsH = { debtId: debtH.id, transferId: taken.stripeTransferId!, amountCents: 186, labelled: true };
      const [takingH] = await db.insert(schema.moneyOperations).values({ paymentId: taken.id, kind: "take_back", label: `takeback:${debtH.id}:1`, params: JSON.stringify(paramsH) }).returning();
      check("where an objection was answered before, no second one is entered while it is being taken", (await TB.holdDebt({ debtId: debtH.id, adminId: payer.id, note: "again", arrivedAt: arrived })) === false);
      await TB.refuseTakeback(takingH, paramsH, "pretended: Stripe shows this take-back did not happen.");
      check("and Stripe's \"no\" puts it back to \"answered\", as before", (await debtNow(debtH.id)).status === "answered");

      // ---- "Owed by hand": a plain list, written by the steps that tell the founder to pay.
      const itemsFor = (person: { id: string }) => Owed.openOwedByHandOf(person.id);
      // Two admins, so that every "this one needs you" email is written twice.
      const [adminA, adminB] = [await newPerson("adma"), await newPerson("admb")];
      await db.insert(schema.admins).values([{ userId: adminA.id }, { userId: adminB.id }]);
      const ines = await newPerson("ines");
      await asHost(ines, "Ines");
      /** Pretended: a share of Ines that was sent to her (in our record only). */
      const sentShare = async (transferCents = 1238) => {
        const share = await paymentOfCall(await callShare(ines, payer, { share: 1238, readyAt: earlier }));
        const [row] = await db.update(schema.payments).set({ transferStatus: "sent", transferCents, payoutFeeCents: 0, stripeTransferId: `tr_appdel${randomUUID().replace(/-/g, "")}` }).where(eq(schema.payments.id, share.id)).returning();
        return row;
      };
      /** Pretended: a refund of that share that Stripe confirmed, given after (or before) she collected. */
      const doneRefund = async (share: { id: string }, cents: number, afterCollection: boolean, hostOwesCents = 0) => {
        await db.update(schema.payments).set({ refundedCents: sql`${schema.payments.refundedCents} + ${cents}` }).where(eq(schema.payments.id, share.id));
        const [row] = await db.insert(schema.refunds).values({ paymentId: share.id, amountCents: cents, decidedBy: adminA.id, decidedAs: "admin", status: "done", stripeRefundId: `re_appdel${randomUUID()}`, finishedAt: new Date(), afterCollection, hostOwesCents, debtLookedAt: new Date() }).returning();
        return row;
      };
      // Ines paid $2.79 back for Ben's $3.00 refund, and the refund then failed: two lines, his refund and her $2.79.
      const shareA = await sentShare();
      const refundA = await doneRefund(shareA, 300, true, 279);
      const [debtA] = await db.insert(schema.hostDebts).values({ refundId: refundA.id, paymentId: shareA.id, hostId: ines.id, stripeTransferId: shareA.stripeTransferId!, amountCents: 279, status: "taken", toldAt: noticed, takenAt: new Date(Date.now() - DAY), stripeReversalId: `trr_appdel${randomUUID()}` }).returning();
      const undone = await TB.undoFailedRefund(refundA.id, "pretended: the bank sent it back", new Date());
      const [hers, his] = [await itemsFor(ines), await itemsFor(payer)];
      check("one failed refund with two people owed: two lines, the customer's refund and what the host had paid back", undone === true && his.length === 1 && his[0].reason === "refund_failed" && his[0].amountCents === 300 && his[0].refundId === refundA.id && hers.length === 1 && hers[0].reason === "fell_away" && hers[0].amountCents === 279 && hers[0].debtId === debtA.id, { his, hers });
      const founderMails = await db.select({ id: schema.emailOutbox.id }).from(schema.emailOutbox).where(and(like(schema.emailOutbox.dedupeKey, `refund-failed-late:${refundA.id}:founder:%`), inArray(schema.emailOutbox.to, [adminA.email, adminB.email])));
      check("two admins got an email each, and there is still one line for each amount", founderMails.length === 2 && (await itemsFor(payer)).length === 1 && (await itemsFor(ines)).length === 1, founderMails.length);
      check("the step run a second time changes nothing", (await TB.undoFailedRefund(refundA.id, "again", new Date())) === false && (await itemsFor(payer)).length === 1 && (await itemsFor(ines)).length === 1);
      // Two failed refunds on one payment: two lines, closed one at a time.
      const shareB = await sentShare();
      const [refundB1, refundB2] = [await doneRefund(shareB, 200, true), await doneRefund(shareB, 200, true)];
      await TB.undoFailedRefund(refundB1.id, "pretended: failed", new Date());
      await TB.undoFailedRefund(refundB2.id, "pretended: failed", new Date());
      const twoOfHis = (await itemsFor(payer)).filter((one) => one.paymentId === shareB.id);
      check("two failed refunds on one payment are two lines", twoOfHis.length === 2 && twoOfHis.every((one) => one.reason === "refund_failed" && one.amountCents === 200) && new Set(twoOfHis.map((one) => one.refundId)).size === 2, twoOfHis);
      const tooShort = await Owed.closeOwedByHand({ itemId: twoOfHis[0].id, adminId: adminA.id, note: " " }).then(() => "closed", (error: Error) => (error instanceof Owed.OwedError ? "refused" : `threw ${error.message}`));
      const closedOne = await Owed.closeOwedByHand({ itemId: twoOfHis[0].id, adminId: adminA.id, note: "Refunded again in Stripe on 1 December." });
      const leftOfHis = (await itemsFor(payer)).filter((one) => one.paymentId === shareB.id);
      const [closedRow] = await db.select().from(schema.owedByHand).where(eq(schema.owedByHand.id, twoOfHis[0].id));
      const [actionRow] = await db.select().from(schema.adminActions).where(and(eq(schema.adminActions.adminId, adminA.id), eq(schema.adminActions.targetId, twoOfHis[0].id)));
      check("a line is closed with a note (not without one), by one button; the other line stays open", tooShort === "refused" && closedOne === true && leftOfHis.length === 1 && leftOfHis[0].id === twoOfHis[1].id && closedRow.closedBy === adminA.id && closedRow.closedNote === "Refunded again in Stripe on 1 December." && closedRow.closedAt !== null, { tooShort, closedOne, left: leftOfHis.length });
      check("closing is in the record of the founder's actions, and a closed line cannot be closed again", actionRow?.action === "owed by hand: closed" && actionRow.targetUserId === payer.id && (await Owed.closeOwedByHand({ itemId: twoOfHis[0].id, adminId: adminB.id, note: "again" })) === false, actionRow);
      // A refund given BEFORE she collected made her share smaller; she collected that smaller share; the refund then failed.
      const smaller = splitAfterRefunds({ chargeCents: 1333, refundedCents: 333, originalHostShareCents: 1238 }).hostShareCents;
      const shareC = await sentShare(smaller);
      const refundC = await doneRefund(shareC, 333, false);
      await TB.undoFailedRefund(refundC.id, "pretended: failed", new Date());
      const notSent = (await itemsFor(ines)).filter((one) => one.paymentId === shareC.id);
      check("her share that was never sent because of a refund that failed late is a line of its own", notSent.length === 1 && notSent[0].reason === "share_not_sent" && notSent[0].amountCents === 1238 - smaller && (await itemsFor(payer)).some((one) => one.refundId === refundC.id && one.amountCents === 333), notSent);
      // The one rule that hangs on the list (part 19c asks this): an open line names the person; closing lets go.
      const openOfHers = await itemsFor(ines);
      for (const one of openOfHers) await Owed.closeOwedByHand({ itemId: one.id, adminId: adminA.id, note: "Sent to her in Stripe." });
      check("while a line that names a person is open she is on the list part 19c asks; once every line is closed she is not", openOfHers.length === 2 && (await itemsFor(ines)).length === 0, openOfHers.length);
      const listed = await Owed.owedByHandForFounder(50);
      check("the founder's list shows the open lines with the person's name, and the closed ones with their note", listed.open.some((one) => one.personId === payer.id && one.personName === payer.name) && listed.closed.some((one) => one.personId === ines.id && one.closedNote === "Sent to her in Stripe."));
      check("each line about a refund carries Stripe's number of that refund, so two of the same amount can be told apart", twoOfHis.every((line) => listed.open.concat(listed.closed).some((one) => one.id === line.id && one.refundRef !== null && one.refundRef === [refundB1, refundB2].find((refund) => refund.id === line.refundId)?.stripeRefundId)) && listed.open.some((one) => one.refundId === refundC.id && one.refundRef === refundC.stripeRefundId));

      // Connect never carries a tip or a contribution: a take-back for one cannot be called off. (Pretended rows; nothing is asked of Stripe.)
      const gift = await otherShare(ines, payer, { tipFor: shareA.callId! }, { share: 500, readyAt: earlier });
      const giftTransfer = `tr_appdel${randomUUID().replace(/-/g, "")}`;
      await db.update(schema.payments).set({ transferStatus: "sent", transferCents: 500, payoutFeeCents: 0, stripeTransferId: giftTransfer }).where(eq(schema.payments.id, gift.paymentId));
      const [giftRefund] = await db.insert(schema.refunds).values({ paymentId: gift.paymentId, amountCents: 546, decidedBy: adminA.id, decidedAs: "admin", status: "done", stripeRefundId: `re_appdel${randomUUID()}`, finishedAt: noticed, afterCollection: true, hostOwesCents: 500, debtLookedAt: noticed }).returning();
      const [giftDebt] = await db.insert(schema.hostDebts).values({ refundId: giftRefund.id, paymentId: gift.paymentId, hostId: ines.id, stripeTransferId: giftTransfer, amountCents: 500, status: "told", toldAt: noticed }).returning();
      const calledOff = await TB.cancelDebt({ debtId: giftDebt.id, adminId: adminA.id }).then((done) => `answered ${done}`, (error: Error) => (error instanceof TB.DebtError ? error.message : `threw ${error.message}`));
      const carried = await db.select({ id: schema.ledgerEntries.id }).from(schema.ledgerEntries).where(and(eq(schema.ledgerEntries.paymentId, gift.paymentId), eq(schema.ledgerEntries.kind, "connect_cost")));
      check("a take-back for a tip cannot be called off: it stays as it is, and nothing is booked as Connect's cost", calledOff === TB.GIFT_NOT_CARRIED && (await debtNow(giftDebt.id)).status === "told" && carried.length === 0, calledOff);
      const settledShort = await TB.settleOutside({ debtId: giftDebt.id, adminId: adminA.id, repaidCents: 100, note: "She paid a part of it back." }).then((done) => `answered ${done}`, (error: Error) => (error instanceof TB.DebtError ? error.message : `threw ${error.message}`));
      const carriedNow = await db.select({ id: schema.ledgerEntries.id }).from(schema.ledgerEntries).where(and(eq(schema.ledgerEntries.paymentId, gift.paymentId), eq(schema.ledgerEntries.kind, "connect_cost")));
      check("nor settled for less than is owed: the rest would be Connect's cost, so nothing is recorded", settledShort.startsWith(TB.GIFT_NOT_SETTLED_SHORT) && (await debtNow(giftDebt.id)).status === "told" && carriedNow.length === 0, settledShort);
    }

    // ----------------------------------------------------------------------
    if (!withPayouts) {
      console.log("\n10. SKIPPED: sending a deleted host's earnings and taking money back move real test money, and need a real test payout account. Run with --payouts.");
    } else if (!withStripe || !seeded || !testAccount || !(await refreshPayoutsReady(seeded.id).catch(() => false))) {
      check("the test host's payout account is ready (and the Stripe test key is set)", false, "Set up payouts for host@test.local on the Hosting page first.");
    } else {
      console.log("\n10. Part 19b with real test money: sent whole, and an objection while Stripe's answer is out");
      const { stripe } = await import("../src/lib/payments/stripe");
      const { startHold, syncHold } = await import("../src/lib/payments/hold");
      const { capturePayment, currentSplit } = await import("../src/lib/payments/actions");
      /** Real: a call paid on a test card, its money taken now. That the call is over is pretended, so that deleting does not cancel it. */
      const realCharge = async (host: Person, minutesAhead: number) => {
        const startsAt = new Date(Math.ceil((Date.now() + minutesAhead * MINUTE) / 1000) * 1000);
        const call = await db.transaction(async (tx) => {
          const [row] = await tx.insert(schema.calls).values({ hostId: host.id, customerId: payer.id, startsAt, endsAt: new Date(startsAt.getTime() + 10 * MINUTE), roomName: `appdel-${randomUUID()}`, pricePer15Cents: 2000 }).returning();
          await createPaymentForCall(tx, row);
          return row;
        });
        const payment = await paymentOfCall(call.id);
        const [payerRow] = await db.select().from(schema.user).where(eq(schema.user.id, payer.id));
        const begun = await startHold({ payment, call, customer: payerRow, now: new Date() });
        if (!("alreadyHeld" in begun)) await stripe().paymentIntents.confirm((await paymentById(payment.id)).stripePaymentIntentId!, { payment_method: "pm_card_visa", return_url: "https://example.com/return" });
        await syncHold(payment.id, new Date());
        await capturePayment({ paymentId: payment.id, amountCents: payment.bookedCents, reason: "attendance", frozen: null, callEndsAt: call.endsAt });
        await db.update(schema.calls).set({ closedAt: new Date() }).where(eq(schema.calls.id, call.id));
        const charged = await paymentById(payment.id);
        return { callId: call.id, paymentId: payment.id, chargeId: charged.stripeChargeId!, shareCents: currentSplit(charged).hostShareCents };
      };
      // Every share that is really sent here has a real charge of its own: Stripe sends a share only out of the charge it
      // was paid with, under that charge's own group (the call's number, or the tip payment's). A pretended share that
      // borrowed another call's charge was refused by Stripe.
      /** Pretended, in our record only: of a real charge, the host's share is 20 cents and the rest is Connect's fee. The 20 cents are then really sent out of that charge. */
      const shareOfTwentyCents = async (paymentId: string) => {
        const charged = await paymentById(paymentId);
        await db.update(schema.payments).set({ originalHostShareCents: 20, originalFeeCents: charged.chargedCents! - 20, transferDueAt: earlier }).where(eq(schema.payments.id, paymentId));
      };
      /** Pretended: a free call these two had two days ago, both in it for 20 minutes. A tip can be given for it. */
      const hadACall = async (host: Person, customer: Person) => {
        const startsAt = new Date(Math.floor((now.getTime() - 2 * DAY) / 1000) * 1000 - ++shares * HOUR);
        const endsAt = new Date(startsAt.getTime() + 30 * MINUTE);
        const [call] = await db.insert(schema.calls).values({ hostId: host.id, customerId: customer.id, startsAt, endsAt, roomName: `appdel-${randomUUID()}`, pricePer15Cents: 0, closedAt: new Date(endsAt.getTime() + MINUTE) }).returning();
        await db.insert(schema.bookings).values({ hostId: host.id, customerId: customer.id, startsAt, endsAt, lengthMinutes: 30, breakMinutes: 5, pricePer15Cents: 0, totalCents: 0, freeCancelMinutes: 0, stage: "accepted", requestKey: randomUUID(), callId: call.id });
        for (const who of [host.id, customer.id]) {
          const event = (type: string, minutes: number) => ({ provider: "livekit", providerEventId: `EV_${randomUUID()}`, callId: call.id, type, roomSessionId: "RM_appdel", participantIdentity: who, participantSessionId: `PA_${who.slice(-6)}_${call.id.slice(0, 6)}`, providerTime: new Date(startsAt.getTime() + minutes * MINUTE), payload: "{}" });
          await db.insert(schema.attendanceEvents).values([event("participant_joined", 0), event("participant_left", 20)]);
        }
        return call.id;
      };

      const sol = await newPerson("sol");
      await asHost(sol, "Sol");
      await lend(sol.id);
      const one = await realCharge(sol, 10);
      const two = await realCharge(sol, 40);
      // One call's share and a tip are ready; the second call's share is not ready for two more days.
      await db.update(schema.payments).set({ transferDueAt: earlier }).where(eq(schema.payments.id, one.paymentId));
      await db.update(schema.payments).set({ transferDueAt: later }).where(eq(schema.payments.id, two.paymentId));
      // Real: a tip of $5.00 for a call they had, paid on a test card and taken, as scripts/app-earnings-check.ts makes
      // one; that its 7 days have passed is pretended.
      await setSwitches({ tipsOff: false });
      const T = await import("../src/lib/contributions/tip-start");
      const S = await import("../src/lib/contributions/start");
      const C = await import("../src/lib/contributions/charge");
      const { TIP_WORDING_VERSION } = await import("../src/lib/contributions/tip-rules");
      const startedTip = await T.startTip({ customerId: payer.id, callId: await hadACall(sol, payer), amount: "5.00", requestKey: randomUUID(), wordingVersion: TIP_WORDING_VERSION, now: new Date() });
      await S.payNow({ paymentId: startedTip.paymentId, contributorId: payer.id });
      const tipPayment = async () => (await db.select().from(pays).where(eq(pays.id, startedTip.paymentId)))[0];
      await stripe().paymentIntents.confirm((await tipPayment()).stripePaymentIntentId!, { payment_method: "pm_card_visa", return_url: "https://example.com/return" });
      await C.syncPayment(startedTip.paymentId, new Date());
      await C.takePayment(startedTip.paymentId, (await tipPayment()).takeAt!);
      const [tipShare] = await db.select().from(schema.payments).where(eq(schema.payments.contributionPaymentId, startedTip.paymentId));
      await db.update(schema.payments).set({ transferDueAt: earlier }).where(eq(schema.payments.id, tipShare.id));
      const tip = { paymentId: tipShare.id };
      const TIP = currentSplit(await paymentById(tipShare.id)).hostShareCents;
      const readyCents = one.shareCents + TIP;
      const solPage = await read(sol);
      check("(two real charges of $12.38 for the host and a real tip of $5.00; one call's share and the tip are ready, the other share is not)", one.shareCents === 1238 && two.shareCents === 1238 && TIP === 500 && solPage.earnings === W.earnings(formatMoney(readyCents), formatMoney(two.shareCents), true), solPage.earnings);
      const solPress = await right(sol);
      check("she deletes her account", isDeleteDone(solPress.json) && (await isDeleted(sol)));

      const t0 = new Date();
      await round(sol, t0);
      const [firstTry] = await triesOf(sol);
      const [firstCollection] = await collectionsOf(sol);
      const firstItems = firstCollection ? await itemsOf(firstCollection.id) : [];
      const [callNowSent, tipNowSent] = [await paymentById(one.paymentId), await paymentById(tip.paymentId)];
      check("the helper's round sends the call's share and the tip in one collection, written down as started by the helper", firstTry?.outcome === "collected" && firstCollection?.id === firstTry.id && firstCollection.startedBy === null && firstCollection.startedAs === "helper" && firstItems.length === 2 && firstItems.every((item) => item.status === "succeeded"), { firstTry, firstItems });
      check("every cent is sent and the books show no charge: $12.38 arrives as $12.38", firstItems.every((item) => item.payoutFeeCents === 0) && callNowSent.transferStatus === "sent" && callNowSent.transferCents === 1238 && callNowSent.payoutFeeCents === 0 && tipNowSent.transferStatus === "sent" && tipNowSent.transferCents === TIP && (await db.select({ id: schema.ledgerEntries.id }).from(schema.ledgerEntries).where(and(inArray(schema.ledgerEntries.paymentId, [one.paymentId, tip.paymentId]), eq(schema.ledgerEntries.kind, "payout_fee")))).length === 0, `${callNowSent.transferCents} ${callNowSent.payoutFeeCents} ${tipNowSent.transferCents}`);
      const atStripe = await stripe().transfers.retrieve(callNowSent.stripeTransferId!);
      check("at Stripe: a transfer of $12.38 to her own payout account", atStripe.amount === 1238 && atStripe.destination === testAccount, `${atStripe.amount} ${atStripe.destination}`);
      await U.followUpUncollected(t0, { hostIds: [sol.id] });
      const solTold = await toldOfTry(sol, firstTry.id);
      check("she is emailed what was sent, as one total, with the deletion's opening, and nothing is written under \"Messages\"", solTold.email?.subject === `We sent you your earnings: ${formatMoney(readyCents)}` && Boolean(solTold.email?.body.startsWith("You deleted your Connect account. This is about earnings you had not collected.")) && solTold.email!.body.includes(`Sent to your Stripe payout account: ${formatMoney(readyCents)}, in US dollars.`) && solTold.message === false, solTold.email?.body);
      check("the email has none of the words project, contribution, diary or tip, and names no charge", !NOT_FOR_THE_APPS.test(`${solTold.email?.subject} ${solTold.email?.body}`) && !/collection charge|Hosting page/.test(solTold.email?.body ?? "x Hosting page"), solTold.email?.body);
      await round(sol, new Date(t0.getTime() + 2 * HOUR));
      check("a second round within 24 hours does nothing", (await triesOf(sol)).length === 1 && (await collectionsOf(sol)).length === 1);
      await U.runTry(firstTry, t0);
      check("the same try run twice is one collection", (await collectionsOf(sol)).length === 1 && (await itemsOf(firstTry.id)).length === 2);
      // Two days later the second share is ready: a later round sends it, whole.
      const t2 = new Date(later.getTime() + HOUR);
      await round(sol, t2);
      const laterShare = await paymentById(two.paymentId);
      check("the share that was not ready is sent by a later round, whole, with nobody signing in", (await collectionsOf(sol)).length === 2 && laterShare.transferStatus === "sent" && laterShare.transferCents === 1238 && laterShare.payoutFeeCents === 0, `${laterShare.transferStatus} ${laterShare.transferCents}`);

      // 20 cents, for a host who deleted her account.
      const nora = await newPerson("nora");
      await asHost(nora, "Nora");
      await lend(nora.id);
      const small = await paymentById((await realCharge(nora, 10)).paymentId);
      await shareOfTwentyCents(small.id);
      await deleteAsOwner(nora);
      await round(nora, new Date());
      const smallNow = await paymentById(small.id);
      check("20 cents are sent (her own press would have been refused as not more than the charge)", smallNow.transferStatus === "sent" && smallNow.transferCents === 20 && smallNow.payoutFeeCents === 0, `${smallNow.transferStatus} ${smallNow.transferCents}`);

      // The founder's own final collection for an account the founder closed: whole too, 20 cents included.
      const fran = await newPerson("fran");
      await asHost(fran, "Fran");
      await lend(fran.id);
      const frans = await paymentById((await realCharge(fran, 10)).paymentId);
      await shareOfTwentyCents(frans.id);
      await closing.closeAccount({ userId: fran.id, by: payer.id });
      await round(fran, new Date());
      const finalId = randomUUID();
      await Collect.collectForClosedHost({ collectionId: finalId, hostId: fran.id, adminId: payer.id });
      const fransNow = await paymentById(frans.id);
      const [finalRow] = await db.select().from(schema.collections).where(eq(schema.collections.id, finalId));
      check("an account the founder closed: the helper does not touch it, and the founder's final collection sends its 20 cents whole", (await triesOf(fran)).length === 0 && finalRow?.startedAs === "founder" && fransNow.transferStatus === "sent" && fransNow.transferCents === 20 && fransNow.payoutFeeCents === 0, `${fransNow.transferStatus} ${fransNow.transferCents}`);

      // ---- An objection by email while Stripe's answer to a taking is out. Sol's real transfer of $12.38 is what is taken from.
      const transferId = callNowSent.stripeTransferId!;
      const reversedSoFar = async () => (await stripe().transfers.retrieve(transferId)).amount_reversed;
      const debtNow = async (id: string) => (await db.select().from(schema.hostDebts).where(eq(schema.hostDebts.id, id)))[0];
      const itemsOfDebt = async (debtId: string) => db.select().from(schema.owedByHand).where(eq(schema.owedByHand.debtId, debtId));
      /** Pretended: a take-back of $1.00 from that transfer whose request to Stripe was written down and has no answer. */
      const beingTaken = async (requestedAt: Date) => {
        const [refund] = await db.insert(schema.refunds).values({ paymentId: one.paymentId, amountCents: 108, decidedBy: payer.id, decidedAs: "admin", status: "done", stripeRefundId: `re_appdel${randomUUID()}`, finishedAt: requestedAt, afterCollection: true, hostOwesCents: 100, debtLookedAt: requestedAt }).returning();
        const [debt] = await db.insert(schema.hostDebts).values({ refundId: refund.id, paymentId: one.paymentId, hostId: sol.id, stripeTransferId: transferId, amountCents: 100, status: "taking", toldAt: new Date(requestedAt.getTime() - 15 * DAY) }).returning();
        const params = { debtId: debt.id, transferId, amountCents: 100, labelled: true };
        const [operation] = await db.insert(schema.moneyOperations).values({ paymentId: one.paymentId, kind: "take_back", label: `takeback:${debt.id}:1`, params: JSON.stringify(params), createdAt: requestedAt }).returning();
        return { debt, params, operation };
      };
      const anHourAgo = () => new Date(Date.now() - HOUR);
      const twoHoursAgo = () => new Date(Date.now() - 2 * HOUR);

      // (a) No reversal ever happens.
      const a = await beingTaken(anHourAgo());
      const aEntered = await TB.holdDebt({ debtId: a.debt.id, adminId: payer.id, note: "Her email of this morning.", arrivedAt: twoHoursAgo() });
      await TB.recoverTakeback(a.operation, a.params, true);
      check("an objection an hour after a request with no answer: nothing is sent to Stripe again, and the take-back is not yet \"objected\"", aEntered === "recorded" && (await debtNow(a.debt.id)).status === "taking" && (await reversedSoFar()) === 0, `${aEntered} ${(await debtNow(a.debt.id)).status} ${await reversedSoFar()}`);
      const dayOld = new Date(Date.now() - 25 * HOUR);
      await db.update(schema.moneyOperations).set({ createdAt: dayOld }).where(eq(schema.moneyOperations.id, a.operation.id));
      await TB.recoverTakeback({ ...a.operation, createdAt: dayOld }, a.params, true);
      check("after the 24 hours, with no reversal in Stripe's list: it is \"objected\", nothing was taken, and no line was written", (await debtNow(a.debt.id)).status === "objected" && (await debtNow(a.debt.id)).dueAt === null && (await reversedSoFar()) === 0 && (await itemsOfDebt(a.debt.id)).length === 0, (await debtNow(a.debt.id)).status);

      // (b) The first request went through after all, after her email had arrived: taken, and a line "an objection made in time".
      const b = await beingTaken(anHourAgo());
      const bEntered = await TB.holdDebt({ debtId: b.debt.id, adminId: payer.id, note: "Her email of this morning.", arrivedAt: twoHoursAgo() });
      await TB.reverseAtStripe(b.params, b.operation.label);
      await TB.recoverTakeback(b.operation, b.params, true);
      const bItems = await itemsOfDebt(b.debt.id);
      check("with a reversal in Stripe's list: it is booked as taken, once, and a line \"an objection made in time\" is written for her", bEntered === "recorded" && (await debtNow(b.debt.id)).status === "taken" && (await reversedSoFar()) === 100 && bItems.length === 1 && bItems[0].reason === "objection_in_time" && bItems[0].personId === sol.id && bItems[0].amountCents === 100 && bItems[0].closedAt === null, { status: (await debtNow(b.debt.id)).status, bItems });
      await TB.recoverTakeback(b.operation, b.params, true);
      check("looked at again: still one reversal and one line; and a second objection cannot be entered", (await reversedSoFar()) === 100 && (await itemsOfDebt(b.debt.id)).length === 1 && (await TB.holdDebt({ debtId: b.debt.id, adminId: payer.id, note: "again", arrivedAt: twoHoursAgo() })) === false);
      check("\"nothing is owed\" closes that line, with the founder's reason", (await Owed.closeOwedByHand({ itemId: bItems[0].id, adminId: payer.id, note: "Nothing is owed: the refund was right." })) === true && (await Owed.openOwedByHandOf(sol.id)).every((item) => item.debtId !== b.debt.id));

      // (c) Her email arrived after Stripe's own time on the reversal, and before Connect learned of it: not in time.
      const c = await beingTaken(anHourAgo());
      await TB.reverseAtStripe(c.params, c.operation.label);
      await pause(5000);
      const cEntered = await TB.holdDebt({ debtId: c.debt.id, adminId: payer.id, note: "Her email of just now.", arrivedAt: new Date() });
      await TB.recoverTakeback(c.operation, c.params, true);
      check("an email that arrived after Stripe's time on the reversal, before Connect learned of it: taken, and no line", cEntered === "recorded" && (await debtNow(c.debt.id)).status === "taken" && (await itemsOfDebt(c.debt.id)).length === 0 && (await reversedSoFar()) === 200, `${cEntered} ${(await debtNow(c.debt.id)).status}`);

      // (d) Already taken when the founder reads her email: Stripe's time is fetched with the reversal's number on the take-back.
      const d = await beingTaken(anHourAgo());
      await TB.reverseAtStripe(d.params, d.operation.label);
      await TB.recoverTakeback(d.operation, d.params, true);
      const dEntered = await TB.holdDebt({ debtId: d.debt.id, adminId: payer.id, note: "Her email of day 13.", arrivedAt: twoHoursAgo() });
      const dItems = await itemsOfDebt(d.debt.id);
      check("taken on day 14, her email of day 13 read on day 15: entered all the same, shown as taken after an objection made in time, and open until closed", (await debtNow(d.debt.id)).status === "taken" && dEntered === "in_time" && dItems.length === 1 && dItems[0].reason === "objection_in_time" && (await Owed.openOwedByHandOf(sol.id)).some((item) => item.id === dItems[0].id), `${dEntered} ${dItems.length}`);
      const e = await beingTaken(anHourAgo());
      await TB.reverseAtStripe(e.params, e.operation.label);
      await TB.recoverTakeback(e.operation, e.params, true);
      await pause(5000);
      const eEntered = await TB.holdDebt({ debtId: e.debt.id, adminId: payer.id, note: "Her email of today.", arrivedAt: new Date() });
      check("an objection that arrived after the money was taken is written down, and gives no line", eEntered === "late" && (await debtNow(e.debt.id)).objection === "Her email of today." && (await itemsOfDebt(e.debt.id)).length === 0, eEntered);

      // (f) Each taking is judged by Stripe's own time of it. $1.00 is taken by hand BEFORE her email arrives, and the
      // founder counts it only afterwards; then the app takes the other $1.50 AFTER her email. One line, for that $1.50.
      // (Two different amounts: a line for the wrong taking could not pass.)
      const [refundF] = await db.insert(schema.refunds).values({ paymentId: one.paymentId, amountCents: 270, decidedBy: payer.id, decidedAs: "admin", status: "done", stripeRefundId: `re_appdel${randomUUID()}`, finishedAt: anHourAgo(), afterCollection: true, hostOwesCents: 250, debtLookedAt: anHourAgo() }).returning();
      const [debtF] = await db.insert(schema.hostDebts).values({ refundId: refundF.id, paymentId: one.paymentId, hostId: sol.id, stripeTransferId: transferId, amountCents: 250, status: "told", toldAt: new Date(Date.now() - 15 * DAY) }).returning();
      const byHand = await stripe().transfers.createReversal(transferId, { amount: 100 });
      await pause(5000);
      const herEmail = new Date();
      await pause(5000);
      const counted = await TB.countHandReversal({ debtId: debtF.id, adminId: payer.id, reversalId: byHand.id, as: "paid", cents: 100 });
      const paramsF = { debtId: debtF.id, transferId, amountCents: 150, labelled: true };
      await db.update(schema.hostDebts).set({ status: "taking" }).where(eq(schema.hostDebts.id, debtF.id));
      const [operationF] = await db.insert(schema.moneyOperations).values({ paymentId: one.paymentId, kind: "take_back", label: `takeback:${debtF.id}:1`, params: JSON.stringify(paramsF), createdAt: anHourAgo() }).returning();
      await TB.reverseAtStripe(paramsF, operationF.label);
      await TB.recoverTakeback(operationF, paramsF, true);
      const fEntered = await TB.holdDebt({ debtId: debtF.id, adminId: payer.id, note: "Her email, after the first dollar and before the second.", arrivedAt: herEmail });
      const fItems = await itemsOfDebt(debtF.id);
      const fNow = await debtNow(debtF.id);
      check("$1.00 taken by hand before her email (counted after it) and $1.50 taken by the app after it: one line, for the $1.50 taken after", counted === true && fNow.status === "taken" && fNow.byHandCents === 100 && fNow.amountCents === 150 && fEntered === "in_time" && fItems.length === 1 && fItems[0].amountCents === 150, `${counted} ${fNow.status} ${fNow.byHandCents} ${fEntered} ${JSON.stringify(fItems.map((item) => item.amountCents))}`);

      await lend(seeded.id);
      check("host@test.local has the test payout account again", (await db.select().from(schema.hostSettings).where(eq(schema.hostSettings.userId, seeded.id)))[0]?.stripeAccountId === testAccount);
    }

    // ----------------------------------------------------------------------
    console.log("\n11. What no answer of this run holds");
    {
      const ids = made;
      const all = answered.map((one) => one.text).join("\n");
      const addresses = [...new Set(all.match(/[^\s"\\<>]+@[^\s"\\<>]+\.[a-z]+/gi) ?? [])];
      check("no answer of the two addresses, a refusal included, has the words project, contribution, diary or tip", !/project|contribut|diary|\btips?\b/i.test(all), all.match(/.{0,40}(project|contribut|diary|\btips?\b).{0,40}/i)?.[0]);
      check("the only email address in any answer is Connect's own support address", addresses.every((one) => one === SUPPORT_EMAIL), addresses);
      check("no answer holds an account number of anybody, or a payment's number", !ids.some((id) => all.includes(id)) && !/ch_appdel|acct_|pi_|cus_/.test(all));
      check(`every answer that was not a refusal passes the app's own check (${answered.filter((one) => one.status === 200).length} of ${answered.length} answers)`, answered.filter((one) => one.status === 200).every((one) => isDeleteAccount(JSON.parse(one.text)) || isDeleteDone(JSON.parse(one.text))));
      console.log(`   Not tried by this tool: a monthly contributor and a tip that is only held; a conversation that closes.${withStripe ? "" : " Skipped without the Stripe test key: memberships, and a membership a bank's dispute ended."}`);
      console.log("   Part 19b, not tried by this tool: a reversal made by hand counted as taken on top; a bank decision turned round after she paid back; a tip's or a contribution's refund that failed late (each writes its line in the same way as the cases above, in takeback.ts); an objection that was answered, and a later missing answer from Stripe (the helper's repeat as it was before); and what part 19b builds nothing for (a hold let go, a refund on its way, a take-back reaching its day), which the website's own tools try.");
    }
  } finally {
    // ---- Everything this run made is removed, and the switches are put back as they were found.
    await switchesBack().catch(() => check("the founder's switches were put back", false));
    for (const lost of await db.select({ id: schema.user.id }).from(schema.user).where(like(schema.user.email, `appdel-${RUN}-%`))) if (!made.includes(lost.id)) made.push(lost.id);
    const ids = made.length ? made : ["-"];
    const quietly = async (what: Promise<unknown>) =>
      what.catch((error: Error) => {
        failures++;
        console.log(` FAIL  could not remove something of this run: ${error.message.slice(0, 160)}`);
      });
    const orNone = (found: string[]) => (found.length ? found : [randomUUID()]);
    const callIds = orNone((await db.select({ id: schema.calls.id }).from(schema.calls).where(or(inArray(schema.calls.hostId, ids), inArray(schema.calls.customerId, ids)))).map((row) => row.id));
    const membershipIds = orNone((await db.select({ id: schema.memberships.id }).from(schema.memberships).where(or(inArray(schema.memberships.hostId, ids), inArray(schema.memberships.customerId, ids)))).map((row) => row.id));
    const theirMonths = await db.select().from(months).where(inArray(months.membershipId, membershipIds));
    const monthIds = orNone(theirMonths.map((month) => month.id));
    const contributionIds = orNone((await db.select({ id: schema.contributions.id }).from(schema.contributions).where(or(inArray(schema.contributions.hostId, ids), inArray(schema.contributions.contributorId, ids)))).map((row) => row.id));
    const cpIds = orNone((await db.select({ id: pays.id }).from(pays).where(inArray(pays.contributionId, contributionIds))).map((row) => row.id));
    const payments = await db.select({ id: schema.payments.id, intent: schema.payments.stripePaymentIntentId }).from(schema.payments).where(or(inArray(schema.payments.callId, callIds), inArray(schema.payments.monthId, monthIds), inArray(schema.payments.contributionPaymentId, cpIds)));
    const paymentIds = orNone(payments.map((payment) => payment.id));
    const bookingIds = orNone((await db.select({ id: schema.bookings.id }).from(schema.bookings).where(or(inArray(schema.bookings.hostId, ids), inArray(schema.bookings.customerId, ids)))).map((row) => row.id));
    if (withStripe) {
      // Nothing of this run stays open at Stripe: a hold that is still there is let go, and its test customers are removed.
      const { stripe } = await import("../src/lib/payments/stripe");
      // What this run really sent to the test payout account is taken back, before the payments that carry the transfers'
      // numbers are removed: whatever is left on each real transfer. (A made-up number of this tool's is no transfer.)
      const sentTo = await db.select({ transferId: schema.payments.stripeTransferId }).from(schema.payments).where(inArray(schema.payments.id, paymentIds));
      for (const transferId of new Set(sentTo.flatMap((row) => (row.transferId && !row.transferId.startsWith("tr_appdel") ? [row.transferId] : [])))) {
        const takenBack = await stripe()
          .transfers.retrieve(transferId)
          .then(async (transfer) => {
            const left = transfer.amount - transfer.amount_reversed;
            if (left > 0) await stripe().transfers.createReversal(transferId, { amount: left });
            return null;
          })
          .catch((error: Error) => error.message.slice(0, 160));
        if (takenBack !== null) check(`what was left on the test transfer ${transferId} was taken back`, false, `reverse it by hand in Stripe's test dashboard (${takenBack})`);
      }
      for (const month of theirMonths) {
        const intent = month.stripePaymentIntentId;
        if (!intent || (month.status !== "to_pay" && month.status !== "held")) continue;
        const noHoldLeft = await stripe()
          .paymentIntents.cancel(intent)
          .then(() => true)
          // Refused: the app's own steps may have let it go already. Stripe is asked how it stands, and only a hold that is really gone counts.
          .catch(() => stripe().paymentIntents.retrieve(intent).then((asItStands) => asItStands.status === "canceled" || asItStands.status === "succeeded", () => false));
        if (!noHoldLeft) check(`the hold ${intent} of a test month was let go at Stripe`, false, "look at it in Stripe's test dashboard; a hold that is not taken ends by itself after seven days");
      }
      for (const one of await db.select().from(schema.stripeCustomers).where(inArray(schema.stripeCustomers.userId, ids))) {
        const removed = await stripe()
          .customers.del(one.stripeCustomerId)
          .then(() => true)
          .catch((error: { code?: string }) => error?.code === "resource_missing");
        if (!removed) check(`the test customer ${one.stripeCustomerId} was removed at Stripe`, false, "remove it by hand in Stripe's test dashboard");
      }
    }
    // The test payout account goes back to host@test.local before any of this run's hosts is removed. If it cannot be
    // given back, the host who holds it is kept, with her payout settings: the account's number is only there, and the
    // next run finds her by them and gives it back (payoutAccountBack).
    const kept: string[] = [];
    if (seeded && holder && holder !== seeded.id) {
      const stuck = holder;
      await lend(seeded.id).catch((error: Error) => {
        failures++;
        kept.push(stuck);
        console.log(` FAIL  the test payout account ${testAccount} could not be given back to host@test.local (${error.message.slice(0, 160)}). The person who holds it (${stuck}) and their payout settings are kept; give it back by hand, or run this tool again.`);
      });
    }
    const gone = orNone(ids.filter((id) => !kept.includes(id)));
    // What part 19b's cases wrote. First the emails to the admins about this run's take-backs and refunds (they carry those numbers in their keys).
    const aboutIds = [...(await db.select({ id: schema.hostDebts.id }).from(schema.hostDebts).where(inArray(schema.hostDebts.hostId, ids))), ...(await db.select({ id: schema.refunds.id }).from(schema.refunds).where(inArray(schema.refunds.paymentId, paymentIds)))].map((row) => row.id);
    for (const id of aboutIds) await quietly(db.delete(schema.emailOutbox).where(like(schema.emailOutbox.dedupeKey, `%:${id}:%`)));
    await quietly(db.delete(schema.owedByHand).where(inArray(schema.owedByHand.personId, ids)));
    await quietly(db.delete(schema.adminActions).where(or(inArray(schema.adminActions.adminId, ids), inArray(schema.adminActions.targetUserId, ids))));
    await quietly(db.delete(schema.hostDebts).where(inArray(schema.hostDebts.hostId, ids)));
    await quietly(db.delete(schema.refunds).where(inArray(schema.refunds.paymentId, paymentIds)));
    await quietly(db.delete(schema.collectionItems).where(inArray(schema.collectionItems.paymentId, paymentIds)));
    await quietly(db.delete(schema.collections).where(inArray(schema.collections.hostId, ids)));
    await quietly(db.delete(schema.uncollectedTries).where(inArray(schema.uncollectedTries.hostId, ids)));
    await quietly(db.delete(schema.admins).where(inArray(schema.admins.userId, ids)));
    await quietly(db.delete(schema.disputes).where(or(inArray(schema.disputes.hostId, ids), inArray(schema.disputes.customerId, ids))));
    await quietly(db.delete(schema.membershipRefunds).where(inArray(schema.membershipRefunds.monthId, monthIds)));
    await quietly(db.delete(schema.ledgerEntries).where(or(inArray(schema.ledgerEntries.paymentId, paymentIds), inArray(schema.ledgerEntries.monthId, monthIds), inArray(schema.ledgerEntries.contributionPaymentId, cpIds))));
    await quietly(db.delete(schema.moneyOperations).where(or(inArray(schema.moneyOperations.paymentId, paymentIds), inArray(schema.moneyOperations.monthId, monthIds), inArray(schema.moneyOperations.contributionPaymentId, cpIds))));
    await quietly(db.delete(schema.payments).where(inArray(schema.payments.id, paymentIds)));
    await quietly(db.delete(schema.contributionRefunds).where(inArray(schema.contributionRefunds.contributionPaymentId, cpIds)));
    await quietly(db.delete(pays).where(inArray(pays.id, cpIds)));
    await quietly(db.delete(schema.contributionCards).where(inArray(schema.contributionCards.contributionId, contributionIds)));
    await quietly(db.delete(schema.contributionAgreements).where(inArray(schema.contributionAgreements.contributionId, contributionIds)));
    await quietly(db.delete(schema.contributions).where(inArray(schema.contributions.id, contributionIds)));
    await quietly(db.delete(schema.projects).where(inArray(schema.projects.hostId, ids)));
    await quietly(db.delete(schema.busyEntries).where(inArray(schema.busyEntries.bookingId, bookingIds)));
    await quietly(db.delete(schema.bookingCards).where(inArray(schema.bookingCards.bookingId, bookingIds)));
    await quietly(db.delete(schema.bookings).where(inArray(schema.bookings.id, bookingIds)));
    await quietly(db.delete(schema.attendanceEvents).where(inArray(schema.attendanceEvents.callId, callIds)));
    await quietly(db.delete(schema.calls).where(inArray(schema.calls.id, callIds)));
    await quietly(db.update(schema.memberships).set({ currentMonthId: null, agreementId: null, offerMonthId: null, fourteenAskedAt: null, fourteenMonthId: null }).where(inArray(schema.memberships.id, membershipIds)));
    await quietly(db.delete(months).where(inArray(months.id, monthIds)));
    await quietly(db.delete(schema.membershipCards).where(inArray(schema.membershipCards.membershipId, membershipIds)));
    await quietly(db.delete(schema.membershipAgreements).where(inArray(schema.membershipAgreements.membershipId, membershipIds)));
    await quietly(db.delete(schema.membershipInvitations).where(inArray(schema.membershipInvitations.membershipId, membershipIds)));
    await quietly(db.delete(schema.memberships).where(inArray(schema.memberships.id, membershipIds)));
    await quietly(db.delete(schema.messages).where(inArray(schema.messages.userId, ids)));
    await quietly(db.delete(schema.spentRequestKeys).where(inArray(schema.spentRequestKeys.customerId, ids)));
    await quietly(db.delete(schema.stripeCustomers).where(inArray(schema.stripeCustomers.userId, ids)));
    await quietly(db.delete(schema.membershipOffers).where(inArray(schema.membershipOffers.hostId, ids)));
    await quietly(db.delete(schema.weeklyHours).where(inArray(schema.weeklyHours.hostId, ids)));
    await quietly(db.delete(schema.hostCalendars).where(inArray(schema.hostCalendars.userId, ids)));
    await quietly(db.delete(schema.hostPhotoTries).where(inArray(schema.hostPhotoTries.userId, ids)));
    await quietly(db.delete(schema.hostPhotos).where(inArray(schema.hostPhotos.userId, ids)));
    await quietly(db.delete(schema.hostSettings).where(inArray(schema.hostSettings.userId, gone)));
    await quietly(db.delete(schema.hostProfiles).where(inArray(schema.hostProfiles.userId, ids)));
    await quietly(db.delete(schema.emailOutbox).where(like(schema.emailOutbox.to, `appdel-${RUN}-%`)));
    await quietly(db.delete(schema.rateLimit).where(inArray(schema.rateLimit.key, ids.map(triesKey))));
    await quietly(db.delete(schema.user).where(inArray(schema.user.id, gone)));
    await freshLimits();
  }

  console.log(failures === 0 ? "\nAll checks passed." : `\n${failures} check(s) FAILED.`);
  process.exit(failures === 0 ? 0 : 1);
}

main().catch((error) => {
  // Only the error's own words: an error from Stripe can carry a whole payment with it, and that must not be printed.
  console.error(error instanceof Error ? `${error.name}: ${error.message}` : "The script stopped on something that is not an error.");
  process.exit(1);
});
