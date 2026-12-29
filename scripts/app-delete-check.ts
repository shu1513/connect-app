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
 * database, and with migrations 0078, 0079 and 0080 run there. Stop the always-on helper first: this tool leaves a
 * 14-day request on record for a few seconds, and the helper would finish it (and part 19c's cases pretend that
 * emails were sent, which the helper would really try to do).
 *
 * Without the Stripe test key the membership part is skipped, and said to be.
 *
 * "Do not delete yet" (plans/81-do-not-delete-yet.md, part 3) is tried among the things that hold a wipe: a report
 * about a call that staff have not closed, a bank dispute about the membership month a call was paid from, and a
 * refund request staff keep for a case (which keeps its own texts and email, and holds nothing else).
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
 *       to her, less the usual charge, in two rounds; 20 cents, sent whole (of a real charge; that her share of it is only
 *       20 cents is pretended in our record); the founder's final collection; and an objection while Stripe's
 *       answer to a real take-back is out (real reversals of $1.00 on her real transfer).
 *       Without --payouts this section is skipped, and said to be.
 * For both, migration 0079 (the table "owed_by_hand") must be run on the check database too.
 *
 * Part 19c (plans/45-phone-apps/19c-wiping-an-account.md), removing a deleted person's details, is
 * tried in section 11, on the database and the helper's daily round (`wipeDeletedAccounts`), called
 * for this run's own people only and as if it were 29 days later and more. It needs migration 0080
 * (the two marks on an account). What is real and what is pretended there:
 *   real       the round itself and everything it removes; the search through every column of the
 *              database that holds words; the proof for a bank as it would be written; the app's
 *              answers for the other person; signing up again with the old address. With the Stripe
 *              test key also: a customer record really deleted at Stripe (and asked about twice), an
 *              ID check really asked to be removed (one that was started, one that was cancelled),
 *              and, with STRIPE_WEBHOOK_SECRET set as the app has it, a message from Stripe that
 *              loses its text once it is handled.
 *   pretended  every row the person has before (their groups are written straight into the
 *              database, with made-up Stripe numbers); that emails were sent (their rows are marked
 *              "sent"); Stripe, for most cases (answering, not answering, or having accepted a
 *              removal without completing it); each open thing that holds a wipe (a refund on its
 *              way, a bank dispute, a take-back, a 14-day request, a month, a line "Owed by hand")
 *              and its closing.
 * It needs no payout account: --payouts changes nothing in section 11.
 *
 * Usage: DATABASE_URL=…/something_check npx tsx scripts/app-delete-check.ts [--payouts] [--app=http://localhost:3000]
 */
import { config } from "dotenv";
config({ path: ".env.local", quiet: true });

import { randomBytes, randomUUID } from "node:crypto";
import http from "node:http";
import { and, count, desc, eq, inArray, like, or, sql, type SQL } from "drizzle-orm";
import type { PgTable } from "drizzle-orm/pg-core";
import { APP_ORIGIN } from "../src/lib/auth-rules";
import { APP_HEADER, SIGN_IN_HEADER } from "../src/lib/app-door/rules";
import type { AppDeleteAccount, AppDeleteDone, AppEarnings, AppMembership, AppPart, AppStart, Refusal } from "../src/lib/app-door/types";
import { CARD_CONSENT_VERSION } from "../src/lib/booking/rules";
import { SUPPORT_EMAIL, TERMS_VERSION } from "../src/lib/terms";
import { requireLocalDatabase } from "./local-only";
import { secretOf, totpCode } from "./totp";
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
/**
 * The paragraphs of a page in which an address is a link that opens the email app, each as a person reads it: the
 * link's words in their place, every space as it is (plans/75-easier-to-use.md, choice M).
 */
const linesWithEmailLink = (html: string, address: string) =>
  [...html.matchAll(/<p[^>]*>((?:(?!<\/p>)[\s\S])*)<\/p>/g)]
    .map((found) => found[1])
    .filter((inner) => inner.includes(`href="mailto:${address}"`))
    .map((inner) => inner.replace(/<!--[\s\S]*?-->/g, "").replace(/<[^>]+>/g, ""));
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
  const CLOSE_LINE = ACCOUNT_WORDS.close.replace("{supportEmail}", SUPPORT_EMAIL);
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
  /** Part 19c: the emails of this run, by their numbers. An emptied email no longer says whom it was to, so the tidying at the end finds it by this. */
  const wipedMailIds = new Set<string>();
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
    // A tip's two numbers as the tip code writes them (tip-start.ts): what the customer pays, and what of it reaches
    // the host once the payment fee has come out. Here the fee is made up, 46 cents, for a tip as for a contribution.
    const amount = options.share + 46;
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
      check("and both say so in the deletion's own sentence, that nothing was deleted (plans/61)", [reading, pressed].every((reply) => (reply.json as Refusal | null)?.error?.message === W.off) && /Nothing was deleted/.test(W.off));
      const page = await sitePage(ben.web);
      const account = (await asBrowser("/account", { jar: ben.web })).text;
      const closeLines = linesWithEmailLink(account, SUPPORT_EMAIL);
      check("off: the website's page is not there, and the account page still says to contact support, word for word, with the address as a link that opens the email app", page.status === 404 && closeLines.includes(CLOSE_LINE) && !words(account).includes(W.link), `${page.status}: ${closeLines.join(" | ")}`);
    }

    // ----------------------------------------------------------------------
    console.log("\n2. On: who gets in, and each refusal");
    await setSwitches({ accountDeletion: true, appOldestVersion: "" });
    {
      const start = await startOf(ben);
      const account = (await asBrowser("/account", { jar: ben.web })).text;
      check("on: the app is told so, with the button's name, and the website's account page ends with the link", start.switches.accountDeletion === true && start.deleteAccountLabel === W.link && account.includes('href="/account/delete"') && words(account).includes(W.link) && !linesWithEmailLink(account, SUPPORT_EMAIL).includes(CLOSE_LINE) && !words(account).includes(CLOSE_LINE.split(SUPPORT_EMAIL)[0].trim()));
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
      const [mail] = await db.select().from(schema.emailOutbox).where(and(eq(schema.emailOutbox.to, ben.email), eq(schema.emailOutbox.subject, `You deleted your ${APP_NAME} account`)));
      check("one email says so, with the account's own number as the reference and where to write", (await emails(ben.email, `You deleted your ${APP_NAME} account`)) === 1 && Boolean(mail?.body.includes(`name this reference: ${ben.id}`)) && Boolean(mail?.body.includes(SUPPORT_EMAIL)) && !/photo/i.test(mail?.body ?? "photo") && (await emails(ben.email, "%has been closed%")) === 0);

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
      const mailOf = async (who: Person) => (await db.select().from(schema.emailOutbox).where(and(eq(schema.emailOutbox.to, who.email), eq(schema.emailOutbox.subject, `You deleted your ${APP_NAME} account`))))[0]?.body ?? "";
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
      const enabled = await asBrowser("/api/auth/two-factor/enable", { body: { password: sam.password, issuer: APP_NAME }, jar: sam.web });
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
      await db.insert(schema.hostCalendars).values({ userId: mona.id, timeZone: "America/New_York", lengths: "30", noticeHours: 24, noticeMinutes: 1440, horizonWeeks: 2, breakMinutes: 5 });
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
        finishing.fourteen.length === 1 && finishingWords.startsWith(W.fourteenAsked(asked)) && finishingWords.includes(`on ${asked.day} (UTC), in time`) && !finishingWords.includes("until the end of") && !finishingWords.includes("again here") && finishing.fourteen[0].then === W.fourteenFinishing && finishing.fourteen[0].membershipId === dans.membershipId,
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
      check("with a payout account that is ready: what she leaves is sent by itself, less the usual payout fee", ready.earnings === W.earnings("$29.36", "$31.16", true) && ready.earnings.endsWith("What you leave is sent to your payout account at Stripe by itself once it is ready, less the usual payout fee of 25 cents for each send. 25 cents or less is sent whole."), ready.earnings);
      check("every host reads how to object to a take-back afterwards; a customer does not", ready.general.join("|") === [...W.general, W.objectLater(SUPPORT_EMAIL)].join("|") && (await read(payer)).general.join("|") === W.general.join("|"), ready.general);
      check("the cards and the payout account are kept apart in the words", ready.wiped.includes("Your saved cards are removed at Stripe. A payout account at Stripe stays open, so that money can still reach you."));
      const lenaWeb = words((await sitePage(lena.web)).text);
      check("the website's page says the same three things", [W.earnings("$29.36", "$31.16", true), W.objectLater(SUPPORT_EMAIL), ...W.wiped].every((one) => lenaWeb.includes(one)));
      await db.update(schema.hostSettings).set({ stripeAccountId: null, payoutsReady: false }).where(eq(schema.hostSettings.userId, lena.id));

      // She deletes (the real press), with no payout account: nothing can be sent, the try says why, and it is tried again a day later.
      const pressed = await right(lena);
      const [goodbye] = await db.select().from(schema.emailOutbox).where(and(eq(schema.emailOutbox.to, lena.email), eq(schema.emailOutbox.subject, `You deleted your ${APP_NAME} account`)));
      check("the email at the lock tells a host that what she left is sent by itself, how to object later, and that the payout account stays open", isDeleteDone(pressed.json) && (await isDeleted(lena)) && Boolean(goodbye?.body.includes("Earnings you had not collected are sent to your payout account at Stripe by themselves once they are ready, less the usual payout fee of 25 cents for each send. 25 cents or less is sent whole.")) && goodbye.body.includes(W.objectLater(SUPPORT_EMAIL).replace("After deleting you", "You")) && goodbye.body.includes("A payout account at Stripe stays open, so that money can still reach you."), goodbye?.body.slice(0, 900));
      const t0 = new Date();
      await round(lena, t0);
      const first = await triesOf(lena);
      check("no payout account: the helper's try sends nothing and says why; there is no collection", first.length === 1 && first[0].outcome === "nothing" && first[0].reason === COLLECT_REFUSALS.payout && (await collectionsOf(lena)).length === 0, first);
      await round(lena, new Date(t0.getTime() + 2 * HOUR));
      check("a second round two hours later writes no second try", (await triesOf(lena)).length === 1);
      await round(lena, new Date(t0.getTime() + 25 * HOUR));
      check("a day later it is tried again", (await triesOf(lena)).length === 2 && U.nextTryAt(t0)?.getTime() === t0.getTime() + DAY);

      // Who is not touched: an account the founder closed (no mark), and an open host whose share is new.
      const fern = await newPerson("fern");
      await asHost(fern, "Fern");
      await callShare(fern, payer, { share: 1238, readyAt: earlier });
      await closing.closeAccount({ userId: fern.id, by: payer.id });
      await round(fern, new Date());
      check("an account the founder closed is not the helper's: no try (the founder's final collection is for it)", (await triesOf(fern)).length === 0 && (await collectionsOf(fern)).length === 0);
      const fernOwn = await Collect.acceptCollection({ collectionId: randomUUID(), hostId: fern.id, startedBy: fern.id }).then(() => "accepted", (error: Error) => error.message);
      check("her own press that arrives after the founder closed her account is refused: a closed account's money goes by the founder's final collection", fernOwn === Collect.CLOSED_ACCOUNT && (await collectionsOf(fern)).length === 0, fernOwn);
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
      check("an open host's own collection still carries the 25-cent payout fee", ownItems.length === 1 && ownItems[0].payoutFeeCents === 25 && ownItems[0].amountCents === 1238 - 25, ownItems);
      // The same acceptance asked without the charge is refused for every account here. And 20 cents: not collected while her
      // account is open, sent whole once it is closed (nothing would ever join them, and the wipe waits for every cent).
      const tiny = await newPerson("tiny");
      await asHost(tiny, "Tiny");
      await callShare(tiny, payer, { share: 20, readyAt: earlier });
      await db.update(schema.hostSettings).set({ stripeAccountId: `acct_appdel${RUN}tiny`, payoutsReady: true }).where(eq(schema.hostSettings.userId, tiny.id));
      const said = (accepting: Promise<unknown>) => accepting.then(() => "accepted", (error: Error) => error.message);
      // The sentence has a blank for the app's name since plans/171, piece 4h: a refusal's message is that sentence filled in.
      const deletedSaid = Collect.DELETED_ACCOUNT.replace("{app}", APP_NAME);
      const refusedWithCharge = await said(Collect.acceptCollection({ collectionId: randomUUID(), hostId: tiny.id, startedBy: tiny.id }));
      await deleteAsOwner(tiny);
      // After she deleted, only the helper collects for her: her own press that arrives late and the founder's button are both refused.
      const ownPressLate = await said(Collect.acceptCollection({ collectionId: randomUUID(), hostId: tiny.id, startedBy: tiny.id }));
      const foundersButton = await said(Collect.collectForClosedHost({ collectionId: randomUUID(), hostId: tiny.id, adminId: payer.id }));
      check("after she deleted: her own press that arrives late is refused, and so is the founder's final collection; nothing was accepted", ownPressLate === deletedSaid && foundersButton === deletedSaid && (await collectionsOf(tiny)).length === 0, `${ownPressLate} / ${foundersButton}`);
      const whole = randomUUID();
      await Collect.acceptCollection({ collectionId: whole, hostId: tiny.id, startedBy: null });
      const wholeItems = await itemsOf(whole);
      check("20 cents: refused with the charge while her account was open (\"not more than the charge\"), accepted whole, with a charge of zero, for the helper once she deleted", refusedWithCharge === COLLECT_REFUSALS.tooLittle && wholeItems.length === 1 && wholeItems[0].amountCents === 20 && wholeItems[0].payoutFeeCents === 0, `${refusedWithCharge} ${JSON.stringify(wholeItems)}`);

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
      check("a collection of hers from 13 months ago with no answer from Stripe: nothing new is started", (await triesOf(una)).length === 0 && (await collectionsOf(una)).length === 1);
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
      check("a transfer still being checked is not called \"sent\"", told.email?.subject === "We are sending you your earnings" && Boolean(told.email?.body.startsWith(`You deleted your ${APP_NAME} account. This is about earnings you had not collected.`)) && told.email!.body.includes("Nothing is confirmed as sent yet.") && told.email!.body.includes("Still being checked: $29.36.") && !told.email!.body.includes("Sent to your Stripe payout account"), told.email?.body);
      check("the email asks her to sign in nowhere, names no charge, and has none of the words project, contribution, diary or tip", !/Hosting page|Collect earnings|payout fee|12 months|Read it in the app|\/messages/.test(told.email?.body ?? "x Hosting page") && !NOT_FOR_THE_APPS.test(`${told.email?.subject} ${told.email?.body}`), told.email?.body);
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
      console.log("\n10. Part 19b with real test money: sent less the usual charge, and an objection while Stripe's answer is out");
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
      check("(two real charges of $12.38 for the host and a real tip of $5.00, $4.55 of it hers; one call's share and the tip are ready, the other share is not)", one.shareCents === 1238 && two.shareCents === 1238 && TIP === 455 && solPage.earnings === W.earnings(formatMoney(readyCents), formatMoney(two.shareCents), true), solPage.earnings);
      const solPress = await right(sol);
      check("she deletes her account", isDeleteDone(solPress.json) && (await isDeleted(sol)));

      const t0 = new Date();
      await round(sol, t0);
      const [firstTry] = await triesOf(sol);
      const [firstCollection] = await collectionsOf(sol);
      const firstItems = firstCollection ? await itemsOf(firstCollection.id) : [];
      const [callNowSent, tipNowSent] = [await paymentById(one.paymentId), await paymentById(tip.paymentId)];
      check("the helper's round sends the call's share and the tip in one collection, written down as started by the helper", firstTry?.outcome === "collected" && firstCollection?.id === firstTry.id && firstCollection.startedBy === null && firstCollection.startedAs === "helper" && firstItems.length === 2 && firstItems.every((item) => item.status === "succeeded"), { firstTry, firstItems });
      check("the usual charge is taken once, from the larger share: $12.38 arrives as $12.13, and the other share whole", firstItems.reduce((sum, item) => sum + item.payoutFeeCents, 0) === 25 && callNowSent.transferStatus === "sent" && callNowSent.transferCents === 1238 - 25 && callNowSent.payoutFeeCents === 25 && tipNowSent.transferStatus === "sent" && tipNowSent.transferCents === TIP && tipNowSent.payoutFeeCents === 0 && (await db.select({ id: schema.ledgerEntries.id }).from(schema.ledgerEntries).where(and(inArray(schema.ledgerEntries.paymentId, [one.paymentId, tip.paymentId]), eq(schema.ledgerEntries.kind, "payout_fee")))).length === 1, `${callNowSent.transferCents} ${callNowSent.payoutFeeCents} ${tipNowSent.transferCents}`);
      const atStripe = await stripe().transfers.retrieve(callNowSent.stripeTransferId!);
      check("at Stripe: a transfer of $12.13 to her own payout account", atStripe.amount === 1238 - 25 && atStripe.destination === testAccount, `${atStripe.amount} ${atStripe.destination}`);
      await U.followUpUncollected(t0, { hostIds: [sol.id] });
      const solTold = await toldOfTry(sol, firstTry.id);
      check("she is emailed what was sent, as one total, with the deletion's opening, and nothing is written under \"Messages\"", solTold.email?.subject === `We sent you your earnings: ${formatMoney(readyCents - 25)}` && Boolean(solTold.email?.body.startsWith(`You deleted your ${APP_NAME} account. This is about earnings you had not collected.`)) && solTold.email!.body.includes(`Sent to your Stripe payout account: ${formatMoney(readyCents - 25)}, in US dollars.\nThe payout fee that was taken: $0.25. The amount above is what was sent after it.`) && solTold.message === false, solTold.email?.body);
      check("the email has none of the words project, contribution, diary or tip, and sends her to no page", !NOT_FOR_THE_APPS.test(`${solTold.email?.subject} ${solTold.email?.body}`) && !/Hosting page/.test(solTold.email?.body ?? "x Hosting page"), solTold.email?.body);
      await round(sol, new Date(t0.getTime() + 2 * HOUR));
      check("a second round within 24 hours does nothing", (await triesOf(sol)).length === 1 && (await collectionsOf(sol)).length === 1);
      await U.runTry(firstTry, t0);
      check("the same try run twice is one collection", (await collectionsOf(sol)).length === 1 && (await itemsOf(firstTry.id)).length === 2);
      // Two days later the second share is ready: a later round sends it, less the charge of that send.
      const t2 = new Date(later.getTime() + HOUR);
      await round(sol, t2);
      const laterShare = await paymentById(two.paymentId);
      check("the share that was not ready is sent by a later round, less its own 25 cents, with nobody signing in", (await collectionsOf(sol)).length === 2 && laterShare.transferStatus === "sent" && laterShare.transferCents === 1238 - 25 && laterShare.payoutFeeCents === 25, `${laterShare.transferStatus} ${laterShare.transferCents}`);

      // 20 cents, for a host who deleted her account.
      const nora = await newPerson("nora");
      await asHost(nora, "Nora");
      await lend(nora.id);
      const small = await paymentById((await realCharge(nora, 10)).paymentId);
      await shareOfTwentyCents(small.id);
      await deleteAsOwner(nora);
      await round(nora, new Date());
      const smallNow = await paymentById(small.id);
      check("20 cents are sent whole, with a charge of zero (her own press would have been refused as not more than the charge)", smallNow.transferStatus === "sent" && smallNow.transferCents === 20 && smallNow.payoutFeeCents === 0, `${smallNow.transferStatus} ${smallNow.transferCents}`);

      // The founder's own final collection for an account the founder closed: its 20 cents are sent whole too.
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
    console.log("\n11. Part 19c: the details of a deleted person are removed");
    const Wiping = await import("../src/lib/profiles/wiping");
    const { DELETED_NAME, DELETED_PROJECT } = await import("../src/lib/profiles/wiped-names");
    const { removedEmail, WIPE_FROM_DAYS, WIPE_WITHIN_DAYS } = await import("../src/lib/profiles/delete-words");
    const { gatherFacts } = await import("../src/lib/disputes/evidence");
    const { proofFrom } = await import("../src/lib/disputes/proof");
    const Retention = await import("../src/lib/retention");
    const Ratings = await import("../src/lib/ratings/ratings");
    const Fourteen = await import("../src/lib/membership/fourteen-days");
    const { refreshIdentity } = await import("../src/lib/safety/identity");
    const { tell } = await import("../src/lib/messages/messages");
    const { queueEmail } = await import("../src/lib/email");
    const mail = schema.emailOutbox;
    /** Pretended: every email of this run that is waiting has been sent. (The helper is stopped for this tool.) */
    const sendAll = () => db.update(mail).set({ status: "sent", sentAt: new Date() }).where(and(inArray(mail.status, ["queued", "sending"]), like(mail.to, `appdel-${RUN}-%`)));
    /** An emptied email no longer says whom it was to, so this run's emails are noted by their numbers while they still do. */
    const noteMails = async () => {
      for (const row of await db.select({ id: mail.id }).from(mail).where(like(mail.to, `appdel-${RUN}-%`))) wipedMailIds.add(row.id);
    };
    /** Pretended: Stripe, as it answers the two things the round asks of it. What it was asked is written down. */
    type StripeSays = { idCheck?: "done" | "accepted" | "down"; customer?: "done" | "down" };
    const stripeAsked: string[] = [];
    const pretendStripe = (says: StripeSays = {}) => ({
      idCheckRemoved: async (sessionId: string) => {
        stripeAsked.push(sessionId);
        if (says.idCheck === "down") throw new Error("pretended: Stripe does not answer");
        return says.idCheck === "accepted" ? ("asked" as const) : ("removed" as const);
      },
      customerRemoved: async (customerId: string) => {
        stripeAsked.push(customerId);
        if (says.customer === "down") throw new Error("pretended: Stripe does not answer");
        return true;
      },
    });
    /** The moment so many days after this person deleted their account. */
    const dayOf = async (who: { id: string }, days: number) => new Date((await userOf(who)).deletedByOwnerAt!.getTime() + days * DAY);
    /** The helper's daily round, for these people only, as if it were so many days after the deletion. */
    const wipeRound = async (who: Person, days: number, says: StripeSays = {}) => {
      await noteMails();
      await Wiping.wipeDeletedAccounts(await dayOf(who, days), { userIds: [who.id], outside: pretendStripe(says) });
      await noteMails();
    };
    // What staff wrote down about a person (plans/178, part 4). (Written "by" themselves here: the row then goes with their own when this check tidies up.)
    const staffNotesOn = async (who: { id: string }) => (await db.select({ id: schema.adminNotes.id }).from(schema.adminNotes).where(eq(schema.adminNotes.userId, who.id))).length;
    const staffNoteOn = (who: { id: string }) => db.insert(schema.adminNotes).values({ id: randomUUID(), userId: who.id, adminId: who.id, text: "They wrote to us about a refund." });
    const lastEmailsOf = (who: { id: string }) => db.select().from(mail).where(eq(mail.dedupeKey, `${Wiping.LAST_EMAIL_KEY}${who.id}`));
    const passwordsOf = async (who: { id: string }) => (await db.select({ id: schema.account.id }).from(schema.account).where(eq(schema.account.userId, who.id))).length;
    /** How many rows of a table fit. */
    const rowsOf = async (table: PgTable, where: SQL | undefined): Promise<number> => (await db.select({ rows: count() }).from(table).where(where))[0].rows;
    /** Pretended: a call these two had, with its request (and the note the customer typed), and its payment charged in our record only. */
    async function heldCall(host: Person, customer: Person, options: { share: number; note?: string; sent?: boolean }) {
      const callId = await callShare(host, customer, { share: options.share, readyAt: earlier });
      const [call] = await db.select().from(schema.calls).where(eq(schema.calls.id, callId));
      const [booking] = await db
        .insert(schema.bookings)
        .values({ hostId: host.id, customerId: customer.id, startsAt: call.startsAt, endsAt: call.endsAt, lengthMinutes: 10, breakMinutes: 5, pricePer15Cents: 2000, totalCents: 1333, freeCancelMinutes: 0, stage: "accepted", source: "customer", requestKey: randomUUID(), callId, note: options.note ?? "" })
        .returning();
      let payment = await paymentOfCall(callId);
      if (options.sent) [payment] = await db.update(schema.payments).set({ transferStatus: "sent", transferCents: options.share, payoutFeeCents: 0, stripeTransferId: `tr_appdel${randomUUID().replace(/-/g, "")}`, transferredAt: new Date() }).where(eq(schema.payments.id, payment.id)).returning();
      return { callId, bookingId: booking.id, payment };
    }
    const noteOf = async (bookingId: string) => (await db.select({ note: schema.bookings.note }).from(schema.bookings).where(eq(schema.bookings.id, bookingId)))[0]?.note;
    /** Pretended: a bank dispute over a call's payment, as the app's own row of it. */
    const openDispute = async (payment: { id: string }, host: Person, customer: Person) => {
      const [row] = await db.insert(schema.disputes).values({ id: `du_appdel${randomUUID().replace(/-/g, "")}`, paymentId: payment.id, hostId: host.id, customerId: customer.id, amountCents: 1333, reason: "fraudulent", stage: "chargeback", status: "needs_response", openedAt: new Date(), proof: `{"uncategorized_text":"proof that names ${host.name} and ${customer.name}"}` }).returning();
      await db.update(schema.payments).set({ disputeOpen: true }).where(eq(schema.payments.id, payment.id));
      return row;
    };
    const closeDispute = async (dispute: { id: string; paymentId: string | null }, outcome: "won" | "lost") => {
      await db.update(schema.disputes).set({ outcome, endedAt: new Date(), status: outcome }).where(eq(schema.disputes.id, dispute.id));
      if (dispute.paymentId) await db.update(schema.payments).set({ disputeOpen: false }).where(eq(schema.payments.id, dispute.paymentId));
    };
    const whyOpen = async (who: { id: string }) => (await Wiping.stillOpenFor(who.id, new Date())).map((one) => one.why);
    /** An active host and an active customer for the cases below: neither is ever deleted. */
    const zoe = await newPerson("zoe");
    const zoePage = await asHost(zoe, "Zoe");
    check(`(the promise is ${WIPE_WITHIN_DAYS} days; the daily round takes an account from ${WIPE_FROM_DAYS} days)`, WIPE_WITHIN_DAYS === 30 && WIPE_FROM_DAYS === 29);

    {
      // ---- Rex: a customer and a host, with something in every group. Nothing of his is open.
      const TYPED = `typed-${RUN}-by-rex`;
      const rex = await newPerson("rex");
      const rexPage = await asHost(rex, "Rex");
      await db.update(schema.hostProfiles).set({ about: `About me, ${TYPED}` }).where(eq(schema.hostProfiles.userId, rex.id));
      await db.update(schema.user).set({ pausedAt: now, pausedReason: `Paused: ${TYPED}`, image: `https://example.test/${TYPED}.jpg`, unsubscribeToken: `appdel-${RUN}-rex-token` }).where(eq(schema.user.id, rex.id));
      await db.insert(schema.socialAccounts).values({ userId: rex.id, network: "instagram", nameTyped: `@rex${RUN}`, nameKey: `rex${RUN}`, url: `https://www.instagram.com/rex${RUN}/`, code: "CONNECT-1", codeExpiresAt: later });
      await db.insert(schema.bioChecks).values({ userId: rex.id, network: "instagram", result: "not_found" });
      await db.insert(schema.hostPhotoTries).values({ userId: rex.id, network: "upload", startedAt: now, result: "unusable", endedAt: now });
      const [lockedPhoto] = await db.insert(schema.hostPhotos).values({ userId: rex.id, network: "upload", width: 10, height: 10, byteLength: 3, sha256: `appdel-${RUN}`, bytes: Buffer.from("abc"), takenAt: now, checkedBy: "own", rulesVersion: "1", lockedAt: now, lockedBy: payer.id, lockedContext: `{"name":"${rex.name}"}` }).returning({ id: schema.hostPhotos.id });
      await db.insert(schema.hostCalendars).values({ userId: rex.id, timeZone: "America/New_York", lengths: "30", noticeHours: 24, noticeMinutes: 1440, horizonWeeks: 2, breakMinutes: 5 });
      await db.insert(schema.weeklyHours).values({ hostId: rex.id, weekday: 1, startMinute: 540, endMinute: 1020 });
      // A date he took off: that date's own hours, which are none (plans/190).
      await db.insert(schema.dayHours).values({ hostId: rex.id, day: later.toISOString().slice(0, 10), hours: [] });
      await db.insert(schema.membershipOffers).values({ hostId: rex.id, on: false, pricePer15Cents: 750, includedMinutes: 120 });
      // The totals of visits to his page (plans/72-page-visits.md, choice T).
      await db.insert(schema.pageVisitDays).values([{ hostId: rex.id, day: "2026-11-29", visits: 12 }, { hostId: rex.id, day: "2026-11-30", visits: 7 }]);
      await db.insert(schema.hostNotes).values([{ hostId: rex.id, customerId: zoe.id, text: `A note he wrote, ${TYPED}` }, { hostId: zoe.id, customerId: rex.id, text: `A note about ${rex.name}` }]);
      await db.insert(schema.follows).values([{ followerId: rex.id, hostId: zoe.id, how: "self" }, { followerId: zoe.id, hostId: rex.id, how: "self" }]);
      await db.insert(schema.blocks).values([{ blockerId: rex.id, blockedId: payer.id }, { blockerId: payer.id, blockedId: rex.id }]);
      await db.insert(schema.suggestionHides).values({ viewerId: rex.id, hostId: zoe.id });
      await db.insert(schema.spentRequestKeys).values({ customerId: rex.id, requestKey: randomUUID() });
      await db.insert(schema.appPhones).values({ userId: rex.id, sessionId: "appdel", address: `ExponentPushToken[appdel-${RUN}-rex]`, platform: "ios" });
      await db.insert(schema.keptTimes).values({ hostId: zoe.id, customerId: rex.id, startsAt: later, lengthMinutes: 30 });
      await db.insert(schema.rateLimit).values({ id: randomUUID(), key: triesKey(rex.id), count: 1, lastRequest: Date.now() });
      await db.insert(schema.verification).values({ id: randomUUID(), identifier: `reset-password:appdel-${RUN}`, value: rex.id, expiresAt: later });
      await db.insert(schema.agreementAcceptances).values({ userId: rex.id, document: "terms-of-service", version: `appdel-${RUN}`, occasion: "sign_up", acceptedAt: now });
      await db.insert(schema.identityChecks).values({ userId: rex.id, stripeSessionId: `vs_appdel${RUN}rex`, status: "verified", adult: true, verifiedName: `Rex ${TYPED}` });
      await db.insert(schema.stripeCustomers).values({ userId: rex.id, stripeCustomerId: `cus_appdel${RUN}rex` });
      // A request that never became a call, with the note he typed.
      const [declined] = await db.insert(schema.bookings).values({ hostId: zoe.id, customerId: rex.id, startsAt: later, endsAt: new Date(later.getTime() + 30 * MINUTE), lengthMinutes: 30, breakMinutes: 5, pricePer15Cents: 2000, totalCents: 4000, freeCancelMinutes: 0, stage: "declined", source: "customer", requestKey: randomUUID(), note: `A request, ${TYPED}`, endedAt: now }).returning();
      // A call he had as a customer with Zoe. She has not collected her share: that is hers, and must hold nothing of his.
      const asCustomer = await heldCall(zoe, rex, { share: 1238, note: `About the call, ${TYPED}` });
      await db.insert(schema.refundRequests).values({ callId: asCustomer.callId, customerId: rex.id, reason: "other", note: `It went wrong, ${TYPED}`, summary: `{"by":"${rex.name}"}`, askedAt: now, status: "declined", decidedBy: zoe.id, decidedAs: "host", decidedAt: now, message: `Sorry ${rex.name}` });
      // A refund given BEFORE she collected: the helper never looks at one, so it holds nothing back.
      const [refund] = await db.insert(schema.refunds).values({ paymentId: asCustomer.payment.id, amountCents: 100, decidedBy: zoe.id, decidedAs: "host", status: "done", reason: `Sorry ${rex.name}`, stripeRefundId: `re_appdel${randomUUID()}`, finishedAt: now, afterCollection: false }).returning();
      for (const who of [rex, zoe]) {
        for (const [type, at] of [["participant_joined", 0], ["participant_left", 600]] as const) {
          await db.insert(schema.attendanceEvents).values({ provider: "livekit", providerEventId: `appdel-${randomUUID()}`, callId: asCustomer.callId, type, roomSessionId: "RM_appdel", participantIdentity: who.id, participantSessionId: `PA_${who.id.slice(0, 8)}`, providerTime: new Date(now.getTime() - 3 * DAY + at * 1000), payload: JSON.stringify({ event: type, participant: { identity: who.id, name: who.name } }) });
        }
      }
      await db.insert(schema.ratings).values([{ callId: asCustomer.callId, raterId: rex.id, ratedId: zoe.id, ratedAs: "host", stars: 4 }, { callId: asCustomer.callId, raterId: zoe.id, ratedId: rex.id, ratedAs: "customer", stars: 5 }]);
      // A call he held as a host, his share sent long ago.
      const asHostOf = await heldCall(rex, payer, { share: 1238, sent: true });
      // A conversation with Zoe: one message of his, one of hers; and a report of hers that keeps his message.
      const [talk] = await db.insert(schema.conversations).values({ hostId: zoe.id, customerId: rex.id, lastNumber: 2, lastMessageAt: now }).returning();
      await db.insert(schema.conversationMessages).values([{ conversationId: talk.id, number: 1, senderId: rex.id, body: `Hello, ${TYPED}`, sendKey: "a", createdAt: now }, { conversationId: talk.id, number: 2, senderId: zoe.id, body: "Zoe's own words", sendKey: "b", createdAt: now }]);
      const [report] = await db.insert(schema.reports).values({ reporterId: zoe.id, reportedId: rex.id, context: "call", contextId: asCustomer.callId, reason: "other", text: `He wrote: ${TYPED}`, snapshot: `{"name":"${rex.name}"}`, status: "closed", closedBy: payer.id, closedAt: now }).returning();
      // (Closed: a report about a call that staff have not closed holds that call's records and his name, plans/81-do-not-delete-yet.md. That is tried further down.)
      await db.insert(schema.reportConversations).values({ reportId: report.id, conversationId: talk.id, reportedNumber: 1, keptCount: 1, messages: JSON.stringify([{ number: 1, by: rex.id, body: `Hello, ${TYPED}` }]) });
      // His project: somebody paid into it once. One post with a picture, one post with a picture that was removed and reported.
      const gift = await otherShare(rex, payer, { project: `Project ${TYPED}` }, { share: 500, readyAt: earlier });
      await db.update(schema.payments).set({ transferStatus: "sent", transferCents: 500, payoutFeeCents: 0, stripeTransferId: `tr_appdel${randomUUID().replace(/-/g, "")}` }).where(eq(schema.payments.id, gift.paymentId));
      const [paidInto] = await db.select().from(schema.projects).where(eq(schema.projects.hostId, rex.id));
      await db.update(schema.projects).set({ description: `What it is, ${TYPED}`, suggestedOnce: "500" }).where(eq(schema.projects.id, paidInto.id));
      const [plainPost, reportedPost] = await db.insert(schema.projectPosts).values([{ projectId: paidInto.id, text: `A diary post, ${TYPED}` }, { projectId: paidInto.id, text: `Another post, ${TYPED}` }]).returning();
      const picture = { hostId: rex.id, width: 10, height: 10, byteLength: 3, sha256: `appdel-${RUN}`, uploadedAt: now };
      const [shown] = await db.insert(schema.projectPictures).values({ ...picture, postId: plainPost.id, state: "shown", level: "full" }).returning();
      const [lockedPicture] = await db.insert(schema.projectPictures).values({ ...picture, postId: reportedPost.id, state: "locked", lockedAt: now, lockedBy: payer.id, lockedPost: `The post as it was: ${TYPED}` }).returning();
      await db.insert(schema.projectPictureFiles).values([{ pictureId: shown.id, bytes: Buffer.from("abc") }, { pictureId: lockedPicture.id, bytes: Buffer.from("xyz") }]);
      // He gave a part of that contribution back, with a reason he typed: the words are on the refund's line and in the books.
      const [giftPayment] = await db.select({ id: pays.id }).from(pays).innerJoin(schema.contributions, eq(schema.contributions.id, pays.contributionId)).where(and(eq(schema.contributions.hostId, rex.id), eq(schema.contributions.contributorId, payer.id)));
      const gaveBack = { stripeRefundId: `re_appdel${randomUUID()}`, reason: `Sorry, ${TYPED}` };
      await db.insert(schema.contributionRefunds).values({ contributionPaymentId: giftPayment.id, sourceKey: `appdel-${randomUUID()}`, amountCents: 100, decidedBy: "host", deciderId: rex.id, status: "done", finishedAt: now, ...gaveBack });
      await db.insert(schema.ledgerEntries).values({ contributionPaymentId: giftPayment.id, kind: "customer_refund", amountCents: -100, stripeRef: gaveBack.stripeRefundId, note: gaveBack.reason });
      // An older project of his that nobody ever paid into.
      const [unpaid] = await db.insert(schema.projects).values({ hostId: rex.id, name: `Old project ${TYPED}`, status: "ended", startedAt: new Date(now.getTime() - 90 * DAY), endedAt: new Date(now.getTime() - 60 * DAY), endedBy: "host" }).returning();
      await db.insert(schema.projectPosts).values({ projectId: unpaid.id, text: `An old post, ${TYPED}` });
      // Messages "From Connect": one to him; one to Zoe that is filed under his refund and whose email was emptied by
      // age long ago; and one to Zoe about somebody else's refund.
      const otherRefund = randomUUID();
      await db.transaction(async (tx) => {
        await tell(tx, { to: { id: rex.id, email: rex.email }, key: `appdel-note:${rex.id}`, subject: "A note for you", text: `Hello ${rex.name}.` });
        await tell(tx, { to: { id: zoe.id, email: zoe.email }, key: `refund:${refund.id}:host`, subject: `A refund for ${rex.name}`, text: `${rex.name} got $1.00 back.` });
        await tell(tx, { to: { id: zoe.id, email: zoe.email }, key: `refund:${otherRefund}:host`, subject: "A refund for somebody else", text: `Delcheck rex-other ${RUN} got $1.00 back.` });
        // Emails to Zoe: one filed under his request, and one about another customer with the same first name.
        await queueEmail(tx, { to: zoe.email, subject: `${rex.name} took back a request`, text: `${rex.name} took back their request.`, key: `taken_back:${declined.id}:host` });
        await queueEmail(tx, { to: zoe.email, subject: "Somebody else took back a request", text: `Delcheck rex-other ${RUN} took back their request.`, key: `taken_back:${randomUUID()}:host` });
      });
      await db.update(mail).set({ ...Retention.emptiedEmail(), status: "sent", sentAt: new Date(now.getTime() - 800 * DAY) }).where(eq(mail.dedupeKey, `refund:${refund.id}:host`));
      await noteMails();

      const averageBefore = JSON.stringify(await Ratings.averageFor(zoe.id, "host", new Date()));
      await deleteAsOwner(rex);
      await sendAll();
      const averageDeleted = JSON.stringify(await Ratings.averageFor(zoe.id, "host", new Date()));
      const ratingRows = async () => JSON.stringify(await db.select().from(schema.ratings).where(eq(schema.ratings.callId, asCustomer.callId)).orderBy(schema.ratings.raterId));
      const ratingsBefore = await ratingRows();
      const timesBefore = JSON.stringify(await db.select({ type: schema.attendanceEvents.type, who: schema.attendanceEvents.participantIdentity, at: schema.attendanceEvents.providerTime, session: schema.attendanceEvents.participantSessionId }).from(schema.attendanceEvents).where(eq(schema.attendanceEvents.callId, asCustomer.callId)).orderBy(schema.attendanceEvents.id));

      await staffNoteOn(rex);
      await wipeRound(rex, WIPE_FROM_DAYS - 1);
      check("a day before the round takes him, nothing happens", (await userOf(rex)).wipedAt === null && (await passwordsOf(rex)) === 1 && (await noteOf(asCustomer.bookingId)) === `About the call, ${TYPED}`);
      check("(Zoe has not collected her share of his call: that is open for her, and not for him)", (await whyOpen(rex)).length === 0, await whyOpen(rex));

      stripeAsked.length = 0;
      await wipeRound(rex, WIPE_FROM_DAYS);
      const row = await userOf(rex);
      check("29 days after the deletion, with nothing open: his name is \"A deleted account\" and his address a made-up one that no email can reach", row.name === DELETED_NAME && /^deleted-[0-9a-f-]{36}@deleted\.invalid$/.test(row.email) && row.wipedAt !== null && row.wipeFinishedAt !== null, `${row.name} ${row.email}`);
      check("staff's note about him is gone with his name", (await staffNotesOn(rex)) === 0);
      check("his picture, time zone, the pause's typed reason and the unsubscribe secret are emptied", row.image === null && row.timeZone === null && row.pausedReason === null && row.unsubscribeToken === null);
      check("he is still closed, still marked as deleted by its owner, still paused, and when he accepted the terms is still there", row.closedAt !== null && row.deletedByOwnerAt !== null && row.pausedAt !== null && row.termsAcceptedAt !== null && row.closedReason === closing.DELETED_BY_OWNER);
      const reopened = await closing.reopenAccount(rex.id).then(() => "opened", (error: Error) => error.message);
      check("\"Open again\" is still refused", reopened === "This account was deleted by its owner and cannot be opened again." && (await userOf(rex)).closedAt !== null, reopened);
      check("Stripe was asked for both: the ID check's pictures and the customer record with its cards; both of our rows are gone", stripeAsked.includes(`vs_appdel${RUN}rex`) && stripeAsked.includes(`cus_appdel${RUN}rex`) && (await rowsOf(schema.identityChecks, eq(schema.identityChecks.userId, rex.id))) === 0 && (await rowsOf(schema.stripeCustomers, eq(schema.stripeCustomers.userId, rex.id))) === 0, stripeAsked);

      // Group by group: what is gone.
      const gone: Array<[string, number]> = [
        ["the password", await passwordsOf(rex)],
        ["sign-ins", await rowsOf(schema.session, eq(schema.session.userId, rex.id))],
        ["one-time links", await rowsOf(schema.verification, eq(schema.verification.value, rex.id))],
        ["the count of wrong tries", await rowsOf(schema.rateLimit, eq(schema.rateLimit.key, triesKey(rex.id)))],
        ["phones", await rowsOf(schema.appPhones, eq(schema.appPhones.userId, rex.id))],
        ["social accounts", await rowsOf(schema.socialAccounts, eq(schema.socialAccounts.userId, rex.id))],
        ["bio checks", await rowsOf(schema.bioChecks, eq(schema.bioChecks.userId, rex.id))],
        ["photo tries", await rowsOf(schema.hostPhotoTries, eq(schema.hostPhotoTries.userId, rex.id))],
        ["weekly hours", await rowsOf(schema.weeklyHours, eq(schema.weeklyHours.hostId, rex.id))],
        ["a date's own hours", await rowsOf(schema.dayHours, eq(schema.dayHours.hostId, rex.id))],
        ["the calendar", await rowsOf(schema.hostCalendars, eq(schema.hostCalendars.userId, rex.id))],
        ["the membership offer", await rowsOf(schema.membershipOffers, eq(schema.membershipOffers.hostId, rex.id))],
        ["the totals of visits to his page", await rowsOf(schema.pageVisitDays, eq(schema.pageVisitDays.hostId, rex.id))],
        ["notes, both ways", await rowsOf(schema.hostNotes, or(eq(schema.hostNotes.hostId, rex.id), eq(schema.hostNotes.customerId, rex.id)))],
        ["follows, both ways", await rowsOf(schema.follows, or(eq(schema.follows.followerId, rex.id), eq(schema.follows.hostId, rex.id)))],
        ["hidden suggestions", await rowsOf(schema.suggestionHides, eq(schema.suggestionHides.viewerId, rex.id))],
        ["a block he made", await rowsOf(schema.blocks, eq(schema.blocks.blockerId, rex.id))],
        ["request keys", await rowsOf(schema.spentRequestKeys, eq(schema.spentRequestKeys.customerId, rex.id))],
        ["kept times", await rowsOf(schema.keptTimes, eq(schema.keptTimes.customerId, rex.id))],
        ["the messages he wrote", await rowsOf(schema.conversationMessages, eq(schema.conversationMessages.senderId, rex.id))],
        [`messages "From ${APP_NAME}" to him`, await rowsOf(schema.messages, eq(schema.messages.userId, rex.id))],
        ["the request that never became a call", await rowsOf(schema.bookings, eq(schema.bookings.id, declined.id))],
        ["the project nobody paid into", await rowsOf(schema.projects, eq(schema.projects.id, unpaid.id))],
        ["a diary post and its picture, with the stored file", (await rowsOf(schema.projectPosts, eq(schema.projectPosts.id, plainPost.id))) + (await rowsOf(schema.projectPictures, eq(schema.projectPictures.id, shown.id))) + (await rowsOf(schema.projectPictureFiles, eq(schema.projectPictureFiles.pictureId, shown.id)))],
      ];
      check("rows that are deleted: every group is empty", gone.every(([, left]) => left === 0), gone.filter(([, left]) => left !== 0));
      // Fields that are emptied, the row stays.
      const [profile] = await db.select().from(schema.hostProfiles).where(eq(schema.hostProfiles.userId, rex.id));
      check("his host page stays as an empty row: \"A deleted account\", a made-up handle, nothing about him", profile.displayName === DELETED_NAME && profile.handle.startsWith("deleted_") && profile.handle !== rexPage.handle && profile.about === "" && profile.pricePer15Cents === 0 && profile.status === "suspended", profile);
      const [request] = await db.select().from(schema.refundRequests).where(eq(schema.refundRequests.callId, asCustomer.callId));
      const [refundNow] = await db.select().from(schema.refunds).where(eq(schema.refunds.id, refund.id));
      check("the note on the call he held is emptied; the refund request keeps that it was asked and answered, and none of its texts; the refund keeps its amount", (await noteOf(asCustomer.bookingId)) === "" && request.note === "" && request.summary === null && request.message === null && request.status === "declined" && refundNow.reason === null && refundNow.amountCents === 100, request);
      const events = await db.select().from(schema.attendanceEvents).where(eq(schema.attendanceEvents.callId, asCustomer.callId)).orderBy(schema.attendanceEvents.id);
      const timesAfter = JSON.stringify(events.map((event) => ({ type: event.type, who: event.participantIdentity, at: event.providerTime, session: event.participantSessionId })));
      check("the video service's raw messages about him have no text, Zoe's have theirs, and the times a call is counted from are unchanged", events.filter((event) => event.participantIdentity === rex.id).every((event) => event.payload === "") && events.filter((event) => event.participantIdentity === zoe.id).every((event) => event.payload.includes(zoe.name)) && timesAfter === timesBefore);
      const [shell] = await db.select().from(schema.projects).where(eq(schema.projects.id, paidInto.id));
      const [pointsTo] = await db.select({ projectId: schema.contributions.projectId }).from(schema.contributions).where(and(eq(schema.contributions.hostId, rex.id), eq(schema.contributions.contributorId, payer.id)));
      check("the project somebody paid into stays as an empty shell, and the paid contribution still points to it", shell?.name === DELETED_PROJECT && shell.description === "" && shell.suggestedOnce === "" && pointsTo?.projectId === paidInto.id, shell);
      const [lineNow] = await db.select().from(schema.contributionRefunds).where(eq(schema.contributionRefunds.stripeRefundId, gaveBack.stripeRefundId));
      const [bookedNow] = await db.select().from(schema.ledgerEntries).where(eq(schema.ledgerEntries.stripeRef, gaveBack.stripeRefundId));
      check("the reason he typed when he gave a contribution back is gone from the refund's line and from the books; both keep their amount", lineNow?.reason === "" && lineNow.amountCents === 100 && bookedNow?.note === null && bookedNow.amountCents === -100, { line: lineNow?.reason, books: bookedNow?.note });
      // What is kept whatever is open.
      const [pictureNow] = await db.select().from(schema.projectPictures).where(eq(schema.projectPictures.id, lockedPicture.id));
      const [fileNow] = await db.select().from(schema.projectPictureFiles).where(eq(schema.projectPictureFiles.pictureId, lockedPicture.id));
      const [postNow] = await db.select().from(schema.projectPosts).where(eq(schema.projectPosts.id, reportedPost.id));
      const [photoNow] = await db.select().from(schema.hostPhotos).where(eq(schema.hostPhotos.id, lockedPhoto.id));
      check("a diary picture that was removed and reported is whole: its bytes, and the post as it was when it was locked; the live post has no words left", pictureNow?.state === "locked" && pictureNow.lockedPost === `The post as it was: ${TYPED}` && fileNow?.bytes.toString() === "xyz" && postNow?.text === "");
      check("a host photo that was removed and reported is whole, bytes included", photoNow?.lockedAt !== null && photoNow?.bytes.toString() === "abc" && photoNow.lockedContext === `{"name":"${rex.name}"}`);
      const [reportNow] = await db.select().from(schema.reports).where(eq(schema.reports.id, report.id));
      const [keptNow] = await db.select().from(schema.reportConversations).where(eq(schema.reportConversations.reportId, report.id));
      check("a report about him is kept with what it captured, and so is his message that was kept with it", reportNow?.text === `He wrote: ${TYPED}` && reportNow.snapshot.includes(rex.name) && Boolean(keptNow?.messages.includes(TYPED)));
      check("a block somebody made against him, his acceptance of the terms, and the ratings of his call are untouched", (await rowsOf(schema.blocks, eq(schema.blocks.blockedId, rex.id))) === 1 && (await rowsOf(schema.agreementAcceptances, eq(schema.agreementAcceptances.userId, rex.id))) >= 1 && (await ratingRows()) === ratingsBefore);
      check("what Zoe wrote to him is still hers", (await rowsOf(schema.conversationMessages, eq(schema.conversationMessages.conversationId, talk.id))) === 1);
      const averageWiped = JSON.stringify(await Ratings.averageFor(zoe.id, "host", new Date()));
      check("Zoe's shown average does not move a second time: the same after his deletion and after his details are removed", averageWiped === averageDeleted, `${averageBefore} -> ${averageDeleted} -> ${averageWiped}`);

      // Emails and messages.
      const toHim = await db.select().from(mail).where(and(inArray(mail.id, [...wipedMailIds]), sql`${mail.dedupeKey} like 'emptied:%'`));
      // (Found by his own subject and by its key: the other email's subject ends in the same words.)
      const [aboutHim] = await db.select().from(mail).where(or(eq(mail.subject, `${rex.name} took back a request`), eq(mail.dedupeKey, `taken_back:${declined.id}:host`)));
      const [aboutOther] = await db.select().from(mail).where(and(eq(mail.to, zoe.email), eq(mail.subject, "Somebody else took back a request")));
      check("the emails to his address are emptied (that each was sent, its kind and its date stay)", (await rowsOf(mail, eq(mail.to, rex.email))) === 1 && toHim.length > 0 && toHim.every((one) => one.to === "" && one.body === "" && one.subject === "" && one.sentAt !== null));
      check("Zoe's email that was filed under his request is emptied; her email about another customer with the same first name is untouched", aboutHim === undefined && aboutOther?.body === `Delcheck rex-other ${RUN} took back their request.`);
      const [oldMessage] = await db.select().from(schema.messages).where(eq(schema.messages.key, `refund:${refund.id}:host`));
      const [otherMessage] = await db.select().from(schema.messages).where(eq(schema.messages.key, `refund:${otherRefund}:host`));
      check("Zoe's old message that names him, whose email was emptied by age long ago, reads \"This message was removed.\"; her message about somebody else is untouched", oldMessage?.subject === Wiping.MESSAGE_REMOVED && oldMessage.body === Wiping.MESSAGE_REMOVED && otherMessage?.body === `Delcheck rex-other ${RUN} got $1.00 back.`, oldMessage);
      const last = await lastEmailsOf(rex);
      const lastWords = removedEmail({ reference: rex.id, supportEmail: SUPPORT_EMAIL });
      check("the last email is written once, whole, to his real address: \"Your details have been removed from Connect\", with the reference", last.length === 1 && last[0].to === rex.email && last[0].subject === lastWords.subject && last[0].body === lastWords.text && last[0].body.includes(rex.id) && last[0].status === "queued", last[0]);

      // The other person's screens, and his own old sign-in.
      const zoePast = await asApp("/api/app/calls?kind=past&page=1", { jar: zoe.jar });
      const zoeCall = await asApp(`/api/app/calls/${asCustomer.callId}`, { jar: zoe.jar });
      check("Zoe's calls list and that call's page say \"A deleted account\", and hold neither his name nor an email address of his", zoePast.status === 200 && zoeCall.status === 200 && zoePast.text.includes(DELETED_NAME) && zoeCall.text.includes(DELETED_NAME) && ![zoePast.text, zoeCall.text].some((text) => text.includes(rex.name) || text.includes(rex.email) || text.includes("@deleted.invalid")), zoeCall.text.slice(0, 300));
      const zoeResults = (await asApp(`/api/app/calls/${asCustomer.callId}/results`, { jar: zoe.jar })).json as { afterEnd: unknown; report: unknown; block: unknown; write: unknown } | null;
      check("and neither offers \"Report or block A deleted account\", nor to write to it (plans/61)", (zoeCall.json as { afterEnd: unknown } | null)?.afterEnd === null && zoeResults !== null && zoeResults.afterEnd === null && zoeResults.report === null && zoeResults.block === null && zoeResults.write === null && !zoeCall.text.includes("Report or block"));
      check("no app address answers anything of his old sign-in", (await startOf(rex)).me === null && refusal(await get(rex)) === "not_signed_in" && refusal(await asApp("/api/app/calls?kind=past&page=1", { jar: rex.jar })) === "not_signed_in");

      // A bank dispute that only arrives now: as a customer of Zoe's, and as the host of somebody else.
      const lateAsCustomer = await gatherFacts(db, { stage: "chargeback", reason: "fraudulent", amountCents: 1333, hostId: zoe.id, customerId: rex.id }, { kind: "payment", id: asCustomer.payment.id });
      const proofA = lateAsCustomer ? proofFrom(lateAsCustomer) : null;
      const sentA = JSON.stringify(proofA);
      check("the proof for a dispute that arrives after his details are removed: no name, no address, neither of the two named fields, and the sentence about the deleted account", proofA !== null && !("customer_name" in proofA) && !("customer_email_address" in proofA) && proofA.uncategorized_text.includes(`The customer deleted their ${APP_NAME} account on`) && proofA.uncategorized_text.includes(`${APP_NAME} no longer holds their name or email address.`) && !sentA.includes(DELETED_NAME) && !sentA.includes("deleted.invalid") && sentA.includes(zoePage.displayName), sentA.slice(0, 400));
      const lateAsHost = await gatherFacts(db, { stage: "chargeback", reason: "fraudulent", amountCents: 1333, hostId: rex.id, customerId: payer.id }, { kind: "payment", id: asHostOf.payment.id });
      const proofB = lateAsHost ? proofFrom(lateAsHost) : null;
      const sentB = JSON.stringify(proofB);
      check("only the host's details are removed: she is \"the host\", and the customer's real name and address are in the proof", proofB !== null && proofB.customer_name === payer.name && proofB.customer_email_address === payer.email && proofB.product_description.includes("video call with the host,") && !sentB.includes(DELETED_NAME), sentB.slice(0, 400));

      // The round after: the last email is emptied once it is sent, and nothing else happens.
      const finishedAt = (await userOf(rex)).wipeFinishedAt?.getTime();
      await sendAll();
      await wipeRound(rex, WIPE_FROM_DAYS + 1);
      const lastNow = await db.select().from(mail).where(inArray(mail.id, last.map((one) => one.id)));
      check("the round after empties the last email once it is sent, writes no second one, and changes nothing else", lastNow.length === 1 && lastNow[0].to === "" && lastNow[0].body === "" && lastNow[0].sentAt !== null && (await lastEmailsOf(rex)).length === 0 && (await userOf(rex)).wipeFinishedAt?.getTime() === finishedAt && (await userOf(rex)).email === row.email);

      // The search: his name, his address, his handle and what he typed, in every column of every table that holds words.
      const columns = (await db.execute(sql`select table_name, column_name from information_schema.columns where table_schema = 'public' and data_type in ('text', 'character varying', 'jsonb', 'json', 'ARRAY')`)) as unknown as Array<{ table_name: string; column_name: string }>;
      const found = new Set<string>();
      for (const needle of [rex.name, rex.email, rexPage.handle, TYPED]) {
        for (const { table_name, column_name } of columns) {
          const [hit] = (await db.execute(sql`select 1 as hit from ${sql.identifier(table_name)} where position(${needle} in ${sql.identifier(column_name)}::text) > 0 limit 1`)) as unknown as unknown[];
          if (hit) found.add(table_name);
        }
      }
      // (His own number is not searched for: the rows that stay point to his emptied account by it.)
      const kept = ["reports", "report_conversations", "host_photos", "project_pictures"];
      check(`the search finds his name, address, handle and typed words nowhere but with a report and with the two pictures that were removed and reported (${columns.length} columns read)`, [...found].every((table) => kept.includes(table)) && kept.every((table) => found.has(table)), [...found]);

      // The clean-ups by age, run afterwards for his rows only, trip over nothing.
      const muchLater = new Date(Date.now() + 3 * 365 * DAY);
      const only = { emailKeyLike: "emptied:%", userIds: [rex.id], codeLike: `%appdel-${RUN}%`, counterKeyLike: triesKey(rex.id) };
      const tripped = await Promise.all([Retention.emptyOldEmails(muchLater, only), Retention.deleteOldLogins(muchLater, only), Retention.deleteOldAttemptCounters(muchLater, only)]).then(() => "", (error: Error) => error.message);
      const zoesGone = await Retention.deleteOldConversationMessages(muchLater, { conversationIds: [talk.id] });
      check("the clean-ups by age run afterwards without a fault, and Zoe's own message goes when its twelve months are over", tripped === "" && zoesGone === 1, tripped);

      // His old address signs up again, and gets a new, empty account.
      const again = await newPerson("rex");
      const [againRow] = await db.select().from(schema.user).where(eq(schema.user.id, again.id));
      check("his old address signs up again as a new, empty account", again.id !== rex.id && again.email === rex.email && againRow.deletedByOwnerAt === null && againRow.wipedAt === null && (await rowsOf(schema.hostProfiles, eq(schema.hostProfiles.userId, again.id))) === 0 && (await startOf(again)).me?.id === again.id);
      const state = await Wiping.removalState({ id: rex.id, deletedByOwnerAt: row.deletedByOwnerAt!, wipedAt: row.wipedAt, wipeFinishedAt: row.wipeFinishedAt }, new Date());
      check("the founder's list says when his details were removed, with no reason left", state.finishedAt !== null && state.reasons.length === 0);
    }

    {
      // ---- Who is never wiped, and each thing that holds a wipe, one at a time. For each: on day 29 the sign-ins are
      // gone, the name and the address are kept, nothing says "finished" and no last email is written; once the thing
      // is closed, the next round finishes, with one last email to the real address.
      const founderClosed = await newPerson("shut");
      await closing.closeAccount({ userId: founderClosed.id, by: payer.id });
      await noteMails();
      await Wiping.wipeDeletedAccounts(new Date(Date.now() + 90 * DAY), { userIds: [founderClosed.id], outside: pretendStripe() });
      check("an account the founder closed is never wiped", (await userOf(founderClosed)).wipedAt === null && (await userOf(founderClosed)).name === founderClosed.name && (await passwordsOf(founderClosed)) === 1);

      const madeUp: string[] = [];
      async function holds(label: string, who: Person, reason: RegExp, close: () => Promise<unknown>, more?: { kept?: () => Promise<boolean>; keptWords?: string }) {
        await sendAll();
        stripeAsked.length = 0;
        await staffNoteOn(who);
        await wipeRound(who, WIPE_FROM_DAYS);
        const mid = await userOf(who);
        const why = await whyOpen(who);
        check(`${label}: it holds. The sign-ins are gone; the name and the address are kept; nothing says "finished" and no last email is written`, mid.wipedAt !== null && mid.wipeFinishedAt === null && mid.name === who.name && mid.email === who.email && (await passwordsOf(who)) === 0 && (await lastEmailsOf(who)).length === 0 && why.some((one) => reason.test(one)), why);
        check(`${label}: staff's note about them is kept with the name`, (await staffNotesOn(who)) === 1);
        if (more?.kept) check(`${label}: ${more.keptWords}`, await more.kept());
        await close();
        await sendAll();
        await wipeRound(who, WIPE_FROM_DAYS + 1);
        const end = await userOf(who);
        const last = await lastEmailsOf(who);
        check(`${label}: once it is closed, the next round finishes, with one last email to the real address`, end.wipeFinishedAt !== null && end.name === DELETED_NAME && last.length === 1 && last[0].to === who.email, `${end.name} ${last.length} ${(await whyOpen(who)).join("; ")}`);
        check(`${label}: and staff's note about them is gone with the name`, (await staffNotesOn(who)) === 0);
        madeUp.push(end.email);
      }

      // A refund on its way, for a customer: his customer record at Stripe is kept for it, and removed when it has arrived.
      const cal = await newPerson("cal");
      const calCall = await heldCall(zoe, cal, { share: 1238, note: "cal's note" });
      const [onItsWay] = await db.insert(schema.refunds).values({ paymentId: calCall.payment.id, amountCents: 200, decidedBy: zoe.id, decidedAs: "host", status: "in_progress", afterCollection: false }).returning();
      await db.insert(schema.stripeCustomers).values({ userId: cal.id, stripeCustomerId: `cus_appdel${RUN}cal` });
      await deleteAsOwner(cal);
      await holds("a refund on its way", cal, /refund is on its way/, () => db.update(schema.refunds).set({ status: "done", finishedAt: new Date(), stripeRefundId: `re_appdel${randomUUID()}` }).where(eq(schema.refunds.id, onItsWay.id)), {
        keptWords: "his customer record at Stripe is not asked to be deleted, and that call's note is kept",
        kept: async () => !stripeAsked.includes(`cus_appdel${RUN}cal`) && (await rowsOf(schema.stripeCustomers, eq(schema.stripeCustomers.userId, cal.id))) === 1 && (await noteOf(calCall.bookingId)) === "cal's note",
      });
      check("when the refund has arrived his customer record is deleted at Stripe too, and the call's note is emptied", stripeAsked.includes(`cus_appdel${RUN}cal`) && (await rowsOf(schema.stripeCustomers, eq(schema.stripeCustomers.userId, cal.id))) === 0 && (await noteOf(calCall.bookingId)) === "");

      // An open bank dispute, for the customer of the payment.
      const dan = await newPerson("dov"); // (section 8 has a "dan" already, and an address signs up once in a run)
      const danCall = await heldCall(zoe, dan, { share: 1238, note: "dan's note" });
      const danDispute = await openDispute(danCall.payment, zoe, dan);
      await db.insert(schema.stripeCustomers).values({ userId: dan.id, stripeCustomerId: `cus_appdel${RUN}dov` });
      await deleteAsOwner(dan);
      await holds("an open bank dispute", dan, /bank dispute is not closed/, () => closeDispute(danDispute, "won"), {
        keptWords: "the proof that was sent is kept with it; a bank dispute does not keep his cards at Stripe",
        kept: async () => (await db.select().from(schema.disputes).where(eq(schema.disputes.id, danDispute.id)))[0].proof !== null && (await rowsOf(schema.stripeCustomers, eq(schema.stripeCustomers.userId, dan.id))) === 0,
      });
      check("when the dispute is closed, the stored words of its proof are removed", (await db.select().from(schema.disputes).where(eq(schema.disputes.id, danDispute.id)))[0].proof === null);

      // Money a host owes back that only has its notice ("told"): it holds her, and its notice email keeps its text.
      const eve = await newPerson("eve");
      await asHost(eve, "Eve");
      const eveCall = await heldCall(eve, payer, { share: 1238, sent: true });
      const [eveRefund] = await db.insert(schema.refunds).values({ paymentId: eveCall.payment.id, amountCents: 500, decidedBy: payer.id, decidedAs: "admin", status: "done", stripeRefundId: `re_appdel${randomUUID()}`, finishedAt: now, afterCollection: true, hostOwesCents: 464, debtLookedAt: now }).returning();
      const [eveDebt] = await db.insert(schema.hostDebts).values({ refundId: eveRefund.id, paymentId: eveCall.payment.id, hostId: eve.id, stripeTransferId: eveCall.payment.stripeTransferId!, amountCents: 464, status: "told", toldAt: now }).returning();
      await db.transaction((tx) => queueEmail(tx, { to: eve.email, subject: "You owe $4.64 back", text: "The notice.", key: `takeback:${eveDebt.id}:owed:host` }));
      await deleteAsOwner(eve);
      await holds('money she owes back that is "told"', eve, /owes back for a payment is not settled/, () => db.update(schema.hostDebts).set({ status: "cancelled", cancelledAt: new Date() }).where(eq(schema.hostDebts.id, eveDebt.id)), {
        keptWords: "its notice email, which was sent, keeps its text and its key (a delivery report can still find it)",
        kept: async () => (await db.select().from(mail).where(eq(mail.dedupeKey, `takeback:${eveDebt.id}:owed:host`)))[0]?.body === "The notice.",
      });
      check("when the take-back is over, its notice email is emptied", (await rowsOf(mail, eq(mail.dedupeKey, `takeback:${eveDebt.id}:owed:host`))) === 0);

      // The same kind of take-back also holds the customer of that payment, whose refund it came from.
      const gus = await newPerson("gil"); // (section 8 has a "gus" already, made by `disputed`; an address signs up once in a run)
      const gusCall = await heldCall(zoe, gus, { share: 1238, sent: true });
      const [gusRefund] = await db.insert(schema.refunds).values({ paymentId: gusCall.payment.id, amountCents: 500, decidedBy: payer.id, decidedAs: "admin", status: "done", stripeRefundId: `re_appdel${randomUUID()}`, finishedAt: now, afterCollection: true, hostOwesCents: 464 }).returning();
      await deleteAsOwner(gus);
      await holds("a refund given after the host collected, which the helper has not looked at yet", gus, /what she owes back for it is not worked out yet/, () => db.update(schema.refunds).set({ debtLookedAt: new Date() }).where(eq(schema.refunds.id, gusRefund.id)));

      // A refund that failed at Stripe and is marked to be undone.
      const hal2 = await newPerson("halt");
      const halCall = await heldCall(zoe, hal2, { share: 1238 });
      const [toUndo] = await db.insert(schema.refunds).values({ paymentId: halCall.payment.id, amountCents: 300, decidedBy: zoe.id, decidedAs: "host", status: "done", stripeRefundId: `re_appdel${randomUUID()}`, finishedAt: now, undoPendingAt: now, failure: "pretended" }).returning();
      await deleteAsOwner(hal2);
      await holds("a refund marked to be undone", hal2, /failed at Stripe after all and is not undone/, () => db.update(schema.refunds).set({ undoPendingAt: null, status: "failed", failedLateAt: new Date() }).where(eq(schema.refunds.id, toUndo.id)));

      // A bank decision that changed after she had paid back, which the helper has not settled yet.
      const ida = await newPerson("ida");
      await asHost(ida, "Ida");
      const idaCall = await heldCall(ida, payer, { share: 1238, sent: true });
      const idaDispute = await openDispute(idaCall.payment, ida, payer);
      await closeDispute(idaDispute, "won");
      const [idaDebt] = await db.insert(schema.hostDebts).values({ disputeId: idaDispute.id, paymentId: idaCall.payment.id, hostId: ida.id, stripeTransferId: idaCall.payment.stripeTransferId!, amountCents: 1238, status: "taken", toldAt: now, takenAt: now, stripeReversalId: `trr_appdel${randomUUID()}` }).returning();
      await deleteAsOwner(ida);
      await holds("a bank decision that changed, not settled by the helper yet", ida, /bank changed its decision/, () => db.update(schema.hostDebts).set({ leftoverToldAt: new Date() }).where(eq(schema.hostDebts.id, idaDebt.id)));

      // A refund request that has no answer.
      const jon = await newPerson("jon");
      const jonCall = await heldCall(zoe, jon, { share: 1238 });
      const [asked] = await db.insert(schema.refundRequests).values({ callId: jonCall.callId, customerId: jon.id, reason: "other", note: "jon's words", askedAt: new Date() }).returning();
      await deleteAsOwner(jon);
      await holds("a refund request with no answer", jon, /refund request has no answer/, () => db.update(schema.refundRequests).set({ status: "closed", decidedBy: payer.id, decidedAs: "admin", decidedAt: new Date() }).where(eq(schema.refundRequests.id, asked.id)), {
        keptWords: "its words are kept while it is open",
        kept: async () => (await db.select().from(schema.refundRequests).where(eq(schema.refundRequests.id, asked.id)))[0].note === "jon's words",
      });

      // An email to the person that is still waiting to be sent: never emptied before it is sent.
      const kim = await newPerson("kim");
      await deleteAsOwner(kim);
      await sendAll();
      await db.transaction((tx) => queueEmail(tx, { to: kim.email, subject: "Still waiting", text: "Whole.", key: `appdel-waiting:${kim.id}` }));
      await noteMails();
      await wipeRound(kim, WIPE_FROM_DAYS);
      const [waitingMail] = await db.select().from(mail).where(eq(mail.dedupeKey, `appdel-waiting:${kim.id}`));
      check("an email to the person that is still waiting holds the end, and is never emptied before it is sent", (await userOf(kim)).wipedAt !== null && (await userOf(kim)).wipeFinishedAt === null && waitingMail?.body === "Whole." && waitingMail.status === "queued" && (await lastEmailsOf(kim)).length === 0);
      const kimNow = await userOf(kim);
      const kimState = await Wiping.removalState({ id: kim.id, deletedByOwnerAt: kimNow.deletedByOwnerAt!, wipedAt: kimNow.wipedAt, wipeFinishedAt: kimNow.wipeFinishedAt }, new Date());
      check("the founder's list gives the waiting email as the reason", kimState.reasons.some((reason) => /still waiting to be sent/.test(reason)), kimState.reasons);
      await sendAll();
      await wipeRound(kim, WIPE_FROM_DAYS + 1);
      check("once it is sent, the next round empties it and finishes", (await userOf(kim)).wipeFinishedAt !== null && (await rowsOf(mail, eq(mail.dedupeKey, `appdel-waiting:${kim.id}`))) === 0);
      madeUp.push((await userOf(kim)).email);

      // A refund request on a call for which nothing was charged in the end (its hold was let go): it needs no answer,
      // is not on the founder's list, and holds nothing.
      const quin = await newPerson("quin");
      const quinCall = await heldCall(zoe, quin, { share: 1238 });
      await db.update(schema.payments).set({ status: "closed_uncharged", chargedCents: null, chargedAt: null, chargeReason: null, originalFeeCents: null, originalHostShareCents: null, stripeChargeId: null, transferStatus: "not_owed", transferDueAt: null }).where(eq(schema.payments.id, quinCall.payment.id));
      await db.insert(schema.refundRequests).values({ callId: quinCall.callId, customerId: quin.id, reason: "other", note: "quin's words", askedAt: new Date() });
      await deleteAsOwner(quin);
      await sendAll();
      await wipeRound(quin, WIPE_FROM_DAYS);
      check("a refund request on a call whose hold was let go without a charge holds nothing: his details are removed on the first round", (await userOf(quin)).wipeFinishedAt !== null && (await userOf(quin)).name === DELETED_NAME && (await whyOpen(quin)).length === 0, await whyOpen(quin));
      madeUp.push((await userOf(quin)).email);

      // A tip's payment that Stripe took with another amount than agreed: marked "taken", and for a person to settle.
      const pat = await newPerson("pat");
      const patCall = await heldCall(zoe, pat, { share: 1238, sent: true });
      await otherShare(zoe, pat, { tipFor: patCall.callId }, { share: 200, readyAt: earlier });
      const patsTips = db.select({ id: schema.contributions.id }).from(schema.contributions).where(eq(schema.contributions.contributorId, pat.id));
      await db.update(pays).set({ problem: "pretended: Stripe took another amount than agreed. Please settle it by hand." }).where(inArray(pays.contributionId, patsTips));
      await deleteAsOwner(pat);
      await holds("a payment taken with a wrong amount, for a person to settle", pat, new RegExp(`has a problem that ${APP_NAME} has to settle by hand`), () => db.update(pays).set({ problem: null }).where(inArray(pays.contributionId, patsTips)));

      // Earnings the helper sent a host and has not told her about yet: the email it promises goes to her address.
      const ria = await newPerson("ria");
      await asHost(ria, "Ria");
      const [riasTry] = await db.insert(schema.uncollectedTries).values({ hostId: ria.id, claimedAt: now, uncollectedSince: now, outcome: "collected", endedAt: now }).returning();
      await deleteAsOwner(ria);
      await holds("earnings sent to her that she has not been told about yet", ria, /the email that tells her so is not written yet/, () => db.update(schema.uncollectedTries).set({ toldAt: new Date() }).where(eq(schema.uncollectedTries.id, riasTry.id)));

      // An email to somebody else that holds the link to her page and still waits to be sent: it can only be found by
      // her handle, so the handle is not replaced before that email is out.
      const uli = await newPerson("uli");
      const uliPage = await asHost(uli, "Uli");
      await deleteAsOwner(uli);
      await sendAll();
      const linkKey = `appdel-link:${randomUUID()}`;
      await db.transaction((tx) => queueEmail(tx, { to: payer.email, subject: "A host you follow", text: `Her page: ${BASE}/@${uliPage.handle}\n`, key: linkKey }));
      await noteMails();
      await wipeRound(uli, WIPE_FROM_DAYS);
      const handleOf = async (who: { id: string }) => (await db.select({ handle: schema.hostProfiles.handle }).from(schema.hostProfiles).where(eq(schema.hostProfiles.userId, who.id)))[0].handle;
      check("an email to somebody else with the link to her page is still waiting: it is left whole, her handle is kept for it, and nothing says \"finished\"", (await db.select().from(mail).where(eq(mail.dedupeKey, linkKey)))[0]?.body.includes(uliPage.handle) === true && (await handleOf(uli)) === uliPage.handle && (await userOf(uli)).wipedAt !== null && (await userOf(uli)).wipeFinishedAt === null);
      await sendAll();
      await wipeRound(uli, WIPE_FROM_DAYS + 1);
      check("once it is sent, the next round finds it by the link, empties it, replaces her handle, and finishes", (await rowsOf(mail, eq(mail.dedupeKey, linkKey))) === 0 && (await handleOf(uli)).startsWith("deleted_") && (await userOf(uli)).wipeFinishedAt !== null);
      madeUp.push((await userOf(uli)).email);

      // A line on the founder's list "Owed by hand" that names the person.
      const lou = await newPerson("lou");
      await db.transaction((tx) => Owed.writeOwedByHand(tx, { personId: lou.id, reason: "refund_failed", amountCents: 300, currency: "usd", event: `appdel-${RUN}-lou` }));
      await deleteAsOwner(lou);
      await holds('an open line on "Owed by hand"', lou, /Owed by hand/, async () => {
        for (const line of await Owed.openOwedByHandOf(lou.id)) await Owed.closeOwedByHand({ itemId: line.id, adminId: payer.id, note: "Paid by hand." });
      });

      // A request to cancel a membership within 14 days that is on record and can no longer be finished by the button.
      const max = await newPerson("max");
      /** Pretended: a membership of this member with Zoe, ended, with one month as given. */
      const oldMembership = async (member: Person, month: { status: string; dispute?: string; problem?: string | null }) => {
        const [membership] = await db.insert(schema.memberships).values({ hostId: zoe.id, customerId: member.id, status: "ended", period: 1, endedAt: new Date(), endedBy: "admin", endedReason: "pretended" }).returning();
        const [agreement] = await db.insert(schema.membershipAgreements).values({ membershipId: membership.id, requestId: randomUUID(), kind: "joined", offerVersion: 1, pricePer15Cents: 750, minutes: 120, firstMonthNumber: 1, at: new Date(Date.now() - 40 * DAY) }).returning();
        const [row] = await db
          .insert(months)
          .values({ membershipId: membership.id, period: 1, number: 1, agreementId: agreement.id, originKey: `appdel-${randomUUID()}`, pricePer15Cents: 750, includedMinutes: 120, totalCents: 6000, feePercentBps: 0, feeFixedCents: 0, feeForeignCardBps: 0, status: month.status, usedCents: 6000, takenAt: new Date(Date.now() - 40 * DAY), takenCents: 6000, startsAt: new Date(Date.now() - 40 * DAY), endsAt: new Date(Date.now() - 10 * DAY), dispute: month.dispute ?? "none", problem: month.problem ?? null })
          .returning();
        return { membershipId: membership.id, monthId: row.id };
      };
      const maxs = await oldMembership(max, { status: "finished" });
      await db.update(schema.memberships).set({ fourteenAskedAt: new Date(Date.now() - 35 * DAY), fourteenMonthId: maxs.monthId }).where(eq(schema.memberships.id, maxs.membershipId));
      await deleteAsOwner(max);
      await holds("a 14-day request on record and not settled", max, /cancel a membership within 14 days/, () => Fourteen.settleFourteenDayRequestByHand({ membershipId: maxs.membershipId, adminId: payer.id }));

      // A membership month: one with a wrong amount taken holds until it is settled; one lost to the bank does not.
      const ned = await newPerson("ned");
      const neds = await oldMembership(ned, { status: "closed", problem: "pretended: Stripe took a wrong amount" });
      await deleteAsOwner(ned);
      await holds("a membership month the founder has to settle", ned, /membership month is not finished/, () => db.update(months).set({ status: "finished", problem: null }).where(eq(months.id, neds.monthId)));
      const oto = await newPerson("oto");
      const otos = await oldMembership(oto, { status: "closed", dispute: "lost" });
      await db.insert(schema.stripeCustomers).values({ userId: oto.id, stripeCustomerId: `cus_appdel${RUN}oto` });
      await deleteAsOwner(oto);
      await sendAll();
      stripeAsked.length = 0;
      await wipeRound(oto, WIPE_FROM_DAYS);
      check("a month lost to the bank holds nothing: his cards are asked to be removed, his name goes, and the month is still frozen", (await userOf(oto)).wipeFinishedAt !== null && (await userOf(oto)).name === DELETED_NAME && stripeAsked.includes(`cus_appdel${RUN}oto`) && (await db.select().from(months).where(eq(months.id, otos.monthId)))[0].status === "closed");
      madeUp.push((await userOf(oto)).email);
      // ---- "Do not delete yet" in the wipe (plans/81-do-not-delete-yet.md, part 3).
      const Kept = await import("../src/lib/kept-for-case");
      const Requests = await import("../src/lib/refunds/requests");
      const { stillNeeded } = await import("../src/lib/still-needed");
      /** Pretended: a refund request that was answered long ago, with its texts, and the email that told the customer. */
      const answeredRequest = async (call: { callId: string }, customer: Person, words: string) => {
        const [request] = await db.insert(schema.refundRequests).values({ callId: call.callId, customerId: customer.id, reason: "other", note: words, summary: `{"by":"${words}"}`, askedAt: earlier, status: "declined", decidedBy: zoe.id, decidedAs: "host", decidedAt: earlier, message: `Sorry: ${words}` }).returning();
        const [email] = await db.insert(mail).values({ to: customer.email, kind: "booking", subject: `Decided: ${words}`, body: `The email says: ${words}`, dedupeKey: `refund-request:${request.id}:declined`, status: "sent", sentAt: earlier, createdAt: earlier }).returning();
        return { id: request.id, emailId: email.id };
      };
      const textsOf = async (requestId: string) => (await db.select().from(schema.refundRequests).where(eq(schema.refundRequests.id, requestId)))[0];
      const wholeTexts = async (requestId: string, words: string) => {
        const row = await textsOf(requestId);
        return row.note === words && row.summary === `{"by":"${words}"}` && row.message === `Sorry: ${words}`;
      };
      const noTexts = async (requestId: string) => {
        const row = await textsOf(requestId);
        return row.note === "" && row.summary === null && row.message === null;
      };
      const emailOf = async (emailId: string) => (await db.select().from(mail).where(eq(mail.id, emailId)))[0];
      const wholeEmail = async (emailId: string, to: string, words: string) => {
        const row = await emailOf(emailId);
        return row.to === to && row.subject === `Decided: ${words}` && row.body === `The email says: ${words}`;
      };
      /** Emptied the way the clean-up by age empties one: no address, no subject, no text. */
      const emptiedEmail = async (emailId: string) => {
        const row = await emailOf(emailId);
        return row.to === "" && row.subject === "" && row.body === "";
      };

      // Rule 1. A report about a call that staff have not closed (its call's number written in capital letters, as an
      // app may send it): the call's records stay whole, also the texts of a request answered long ago and its email.
      const yara = await newPerson("yara");
      const yaraCall = await heldCall(zoe, yara, { share: 1238, note: "yara's note" });
      const yaraRequest = await answeredRequest(yaraCall, yara, "yara's words");
      const [yaraReport] = await db.insert(schema.reports).values({ reporterId: yara.id, reportedId: zoe.id, context: "call", contextId: yaraCall.callId.toUpperCase(), reason: "other", text: "yara's report" }).returning();
      // An earlier report of hers about the same call, closed long ago, and the email that told her so. Nothing files
      // that email under the call; it is kept only because the timers' own question says its report is still needed.
      const [yaraOld] = await db.insert(schema.reports).values({ reporterId: yara.id, reportedId: zoe.id, context: "call", contextId: yaraCall.callId, reason: "other", text: "yara's earlier report", status: "closed", closedBy: payer.id, closedAt: earlier }).returning();
      const [yaraOldMail] = await db.insert(mail).values({ to: yara.email, kind: "booking", subject: "We closed your report", body: "what we did about yara's earlier report", dedupeKey: `report-closed:${yaraOld.id}`, status: "sent", sentAt: earlier, createdAt: earlier }).returning();
      const wholeOldMail = async () => {
        const row = await emailOf(yaraOldMail.id);
        return row.to === yara.email && row.subject === "We closed your report" && row.body === "what we did about yara's earlier report";
      };
      await deleteAsOwner(yara);
      await holds("a report about a call that staff have not closed", yara, /report about the call is not closed/, () => db.update(schema.reports).set({ status: "closed", closedBy: payer.id, closedAt: new Date() }).where(eq(schema.reports.id, yaraReport.id)), {
        keptWords: "the call's note, the texts of its refund request, the email that belongs to it, and the email of an earlier, closed report about the same call are kept",
        kept: async () => (await noteOf(yaraCall.bookingId)) === "yara's note" && (await wholeTexts(yaraRequest.id, "yara's words")) && (await wholeEmail(yaraRequest.emailId, yara.email, "yara's words")) && (await wholeOldMail()),
      });
      check("when staff close the report, the note, the texts and both emails go at the next round", (await noteOf(yaraCall.bookingId)) === "" && (await noTexts(yaraRequest.id)) && (await emptiedEmail(yaraRequest.emailId)) && (await emptiedEmail(yaraOldMail.id)));

      // Rule 1. A bank dispute about a membership month that the bank has not decided: a call paid from that month keeps its records.
      const yves = await newPerson("yves");
      const yvess = await oldMembership(yves, { status: "finished" });
      const yvesCall = await heldCall(zoe, yves, { share: 1238, note: "yves's note" });
      await db.update(schema.payments).set({ kind: "member_call", monthId: yvess.monthId }).where(eq(schema.payments.id, yvesCall.payment.id));
      const yvesRequest = await answeredRequest(yvesCall, yves, "yves's words");
      const yvesDispute = `du_appdel${randomUUID().replace(/-/g, "")}`;
      await db.insert(schema.disputes).values({ id: yvesDispute, monthId: yvess.monthId, hostId: zoe.id, customerId: yves.id, amountCents: 6000, reason: "fraudulent", stage: "chargeback", status: "needs_response", openedAt: new Date() });
      await deleteAsOwner(yves);
      await holds("a bank dispute about a membership month, for a call paid from that month", yves, /bank dispute is not closed/, () => db.update(schema.disputes).set({ outcome: "won", status: "won", endedAt: new Date() }).where(eq(schema.disputes.id, yvesDispute)), {
        keptWords: "the note of the call paid from that month, the texts of its refund request and their email are kept",
        kept: async () => (await noteOf(yvesCall.bookingId)) === "yves's note" && (await wholeTexts(yvesRequest.id, "yves's words")) && (await wholeEmail(yvesRequest.emailId, yves.email, "yves's words")),
      });
      check("when the bank has decided, they go at the next round", (await noteOf(yvesCall.bookingId)) === "" && (await noTexts(yvesRequest.id)) && (await emptiedEmail(yvesRequest.emailId)));

      // Rule 2. Staff keep one refund request for a case: its texts and its email stay; nothing else is held, and his
      // name and address go as usual. The email keeps the address it was sent to.
      const yoko = await newPerson("yoko");
      const yokoCall = await heldCall(zoe, yoko, { share: 1238, note: "yoko's note" });
      const yokoRequest = await answeredRequest(yokoCall, yoko, "yoko's words");
      const [yokoOther] = await db.insert(mail).values({ to: yoko.email, kind: "booking", subject: "Another email", body: "another email to yoko", dedupeKey: `appdel-other:${randomUUID()}`, status: "sent", sentAt: earlier, createdAt: earlier }).returning();
      const keptAt = new Date();
      await Kept.keepForCase({ kind: "request", id: yokoRequest.id, adminId: payer.id, reason: "Pretended: a lawyer's letter about this call.", now: keptAt });
      await deleteAsOwner(yoko);
      await sendAll();
      await wipeRound(yoko, WIPE_FROM_DAYS);
      const yokoNow = await userOf(yoko);
      check("a refund request staff keep for a case does not hold the account: his name and address go on the first round", yokoNow.wipeFinishedAt !== null && yokoNow.name === DELETED_NAME && yokoNow.email.endsWith("@deleted.invalid"), (await whyOpen(yoko)).join("; "));
      check("the kept request has its texts, and its email is whole, with the address it was sent to", (await wholeTexts(yokoRequest.id, "yoko's words")) && (await wholeEmail(yokoRequest.emailId, yoko.email, "yoko's words")));
      check("the mark holds nothing else: the call's note and another email to him are emptied", (await noteOf(yokoCall.bookingId)) === "" && (await emptiedEmail(yokoOther.id)));
      const muchLater = new Date(Date.now() + 3 * 365 * DAY);
      const onlyWims = { emailKeyLike: "", emailIds: [yokoRequest.emailId], userIds: [yoko.id], codeLike: `%appdel-${RUN}%`, counterKeyLike: triesKey(yoko.id) };
      await Requests.forgetOldRequests(muchLater, await stillNeeded(), { requestIds: [yokoRequest.id] });
      await Retention.emptyOldEmails(muchLater, onlyWims);
      check("three years on, with the mark still on, the clean-ups by age leave both", (await wholeTexts(yokoRequest.id, "yoko's words")) && (await wholeEmail(yokoRequest.emailId, yoko.email, "yoko's words")));
      await Kept.caseIsOver({ kind: "request", id: yokoRequest.id, adminId: payer.id, since: keptAt });
      await Requests.forgetOldRequests(muchLater, await stillNeeded(), { requestIds: [yokoRequest.id] });
      await Retention.emptyOldEmails(muchLater, onlyWims);
      check('after "The case is over" the clean-ups by age remove the texts and empty the email', (await noTexts(yokoRequest.id)) && (await emptiedEmail(yokoRequest.emailId)));
      wipedMailIds.add(yokoRequest.emailId);
      madeUp.push(yokoNow.email);

      check(`every removal got a made-up address of its own (${madeUp.length} of them)`, new Set(madeUp).size === madeUp.length && madeUp.every((address) => address.endsWith("@deleted.invalid")), madeUp);
    }

    {
      // ---- Each case lets go by itself. Mia, a host, deletes with a bank dispute over one call and $40 of another
      // call that cannot be sent (her payout account was never finished). A third call has nothing open.
      const mia = await newPerson("mia");
      const miaPage = await asHost(mia, "Mia");
      const disputed = await heldCall(mia, payer, { share: 1238, sent: true, note: "the disputed call's note" });
      const unsent = await heldCall(mia, payer, { share: 4000, note: "the $40 call's note" });
      const quiet = await heldCall(mia, payer, { share: 1238, sent: true, note: "the quiet call's note" });
      const dispute = await openDispute(disputed.payment, mia, payer);
      await db.insert(schema.attendanceEvents).values({ provider: "livekit", providerEventId: `appdel-${randomUUID()}`, callId: disputed.callId, type: "participant_joined", roomSessionId: "RM_appdel", participantIdentity: mia.id, participantSessionId: "PA_mia", providerTime: new Date(now.getTime() - 3 * DAY), payload: JSON.stringify({ participant: { name: mia.name } }) });
      await db.transaction((tx) => queueEmail(tx, { to: payer.email, subject: "About the disputed call", text: `${mia.name} and the disputed call.`, key: `accepted:${disputed.bookingId}:customer` }));
      await db.insert(schema.follows).values({ followerId: payer.id, hostId: mia.id, how: "self" });
      await db.insert(schema.hostNotes).values({ hostId: mia.id, customerId: payer.id, text: "mia's note" });
      await db.insert(schema.identityChecks).values({ userId: mia.id, stripeSessionId: `vs_appdel${RUN}mia`, status: "processing" });
      await db.insert(schema.stripeCustomers).values({ userId: mia.id, stripeCustomerId: `cus_appdel${RUN}mia` });
      await deleteAsOwner(mia);
      await sendAll();

      stripeAsked.length = 0;
      await wipeRound(mia, WIPE_FROM_DAYS);
      const first = await userOf(mia);
      const [profile1] = await db.select().from(schema.hostProfiles).where(eq(schema.hostProfiles.userId, mia.id));
      check("day 29: her sign-ins, follows and notes are gone; her name, her address and her shown name as a host are there", (await passwordsOf(mia)) === 0 && (await rowsOf(schema.follows, eq(schema.follows.hostId, mia.id))) === 0 && (await rowsOf(schema.hostNotes, eq(schema.hostNotes.hostId, mia.id))) === 0 && first.name === mia.name && first.email === mia.email && profile1.displayName === miaPage.displayName && profile1.handle.startsWith("deleted_") && first.wipedAt !== null && first.wipeFinishedAt === null);
      const disputeRow = async () => (await db.select().from(schema.disputes).where(eq(schema.disputes.id, dispute.id)))[0];
      const mailOfDisputed = async () => (await db.select().from(mail).where(eq(mail.dedupeKey, `accepted:${disputed.bookingId}:customer`)))[0];
      const payloadOfDisputed = async () => (await db.select().from(schema.attendanceEvents).where(and(eq(schema.attendanceEvents.callId, disputed.callId), eq(schema.attendanceEvents.participantIdentity, mia.id))))[0].payload;
      check("the disputed call's note, its proof, its email and the video service's message about her are kept; so is the note of the $40 call; the quiet call's note is gone", (await noteOf(disputed.bookingId)) === "the disputed call's note" && (await disputeRow()).proof !== null && (await mailOfDisputed())?.body.includes(mia.name) === true && (await payloadOfDisputed()).includes(mia.name) && (await noteOf(unsent.bookingId)) === "the $40 call's note" && (await noteOf(quiet.bookingId)) === "");
      check("her ID pictures and her cards are asked to be removed on that day although a case of hers as a host is open; nothing says \"finished\" and no last email has gone out", stripeAsked.includes(`vs_appdel${RUN}mia`) && stripeAsked.includes(`cus_appdel${RUN}mia`) && (await rowsOf(schema.identityChecks, eq(schema.identityChecks.userId, mia.id))) === 0 && (await rowsOf(schema.stripeCustomers, eq(schema.stripeCustomers.userId, mia.id))) === 0 && (await lastEmailsOf(mia)).length === 0);
      const whys = await whyOpen(mia);
      check("the founder's list would say why: a bank dispute, and earnings not sent", whys.some((why) => /bank dispute is not closed/.test(why)) && whys.some((why) => /earnings of this host have not been sent/.test(why)), whys);
      const partial = await gatherFacts(db, await disputeRow(), { kind: "payment", id: disputed.payment.id });
      check("the proof for her open dispute names her by the shown name that was kept", partial?.hostName === miaPage.displayName && JSON.stringify(proofFrom(partial)).includes(miaPage.displayName));

      // The dispute closes and nothing is owed: that call's records go at the next round, whatever else is open.
      await closeDispute(dispute, "won");
      await sendAll();
      await wipeRound(mia, WIPE_FROM_DAYS + 1);
      const second = await userOf(mia);
      const [profile2] = await db.select().from(schema.hostProfiles).where(eq(schema.hostProfiles.userId, mia.id));
      check("the dispute closes: at the next round that call's note, proof, email and raw message are gone, and her shown name with them", (await noteOf(disputed.bookingId)) === "" && (await disputeRow()).proof === null && (await mailOfDisputed()) === undefined && (await payloadOfDisputed()) === "" && profile2.displayName === DELETED_NAME);
      check("her name and her address stay for the $40, with that call's note; still nothing says \"finished\"", second.name === mia.name && second.email === mia.email && (await noteOf(unsent.bookingId)) === "the $40 call's note" && second.wipeFinishedAt === null && (await lastEmailsOf(mia)).length === 0);
      const later2 = await gatherFacts(db, { stage: "chargeback", reason: "fraudulent", amountCents: 1333, hostId: mia.id, customerId: payer.id }, { kind: "payment", id: quiet.payment.id });
      const sentLater = JSON.stringify(later2 ? proofFrom(later2) : null);
      check("a new dispute over another of her payments, now that her shown name is cleared, says \"the host\" and never \"A deleted account\"", later2?.hostName === null && sentLater.includes("video call with the host,") && !sentLater.includes(DELETED_NAME) && sentLater.includes(payer.name));

      // The $40 is sent: the next round finishes.
      await db.update(schema.payments).set({ transferStatus: "sent", transferCents: 4000, payoutFeeCents: 0, stripeTransferId: `tr_appdel${randomUUID().replace(/-/g, "")}` }).where(eq(schema.payments.id, unsent.payment.id));
      await wipeRound(mia, WIPE_FROM_DAYS + 2);
      const third = await userOf(mia);
      const lastOfMia = await lastEmailsOf(mia);
      check("the $40 is sent: the next round removes her name and address, and one last email goes to her real address", third.wipeFinishedAt !== null && third.name === DELETED_NAME && (await noteOf(unsent.bookingId)) === "" && lastOfMia.length === 1 && lastOfMia[0].to === mia.email);
      const [settings] = await db.select().from(schema.hostSettings).where(eq(schema.hostSettings.userId, mia.id));
      check("her settings row stays (a payout account at Stripe stays open, so that money can still reach her)", settings !== undefined);
    }

    {
      // ---- Stripe not answering, and a removal of ID pictures that Stripe has accepted and not completed.
      const sid = await newPerson("sid");
      await db.insert(schema.identityChecks).values({ userId: sid.id, stripeSessionId: `vs_appdel${RUN}sid`, status: "processing" });
      await db.insert(schema.stripeCustomers).values({ userId: sid.id, stripeCustomerId: `cus_appdel${RUN}sid` });
      await deleteAsOwner(sid);
      await sendAll();
      await wipeRound(sid, WIPE_FROM_DAYS, { idCheck: "down", customer: "down" });
      const down = await userOf(sid);
      check("Stripe does not answer: nothing says \"finished\", no email goes out, both references are still there, and the name is kept", down.wipedAt !== null && down.wipeFinishedAt === null && down.name === sid.name && (await lastEmailsOf(sid)).length === 0 && (await rowsOf(schema.identityChecks, eq(schema.identityChecks.userId, sid.id))) === 1 && (await rowsOf(schema.stripeCustomers, eq(schema.stripeCustomers.userId, sid.id))) === 1);
      const state = await Wiping.removalState({ id: sid.id, deletedByOwnerAt: down.deletedByOwnerAt!, wipedAt: down.wipedAt, wipeFinishedAt: null }, new Date());
      check("the founder's list says it is not wiped yet, and why: Stripe has not confirmed that the saved cards are deleted", state.finishedAt === null && state.startedAt !== null && state.reasons.some((reason) => /Stripe has not confirmed yet that the customer record with its saved cards is deleted/.test(reason)), state.reasons);
      await wipeRound(sid, WIPE_FROM_DAYS + 1, { idCheck: "accepted" });
      const taken = await userOf(sid);
      check("Stripe has taken the request to remove the ID pictures and not completed it: the name and the address do not wait for that. The cards are gone, the last email goes out, and our row with Stripe's reference stays", taken.wipeFinishedAt !== null && taken.name === DELETED_NAME && (await lastEmailsOf(sid)).length === 1 && (await rowsOf(schema.stripeCustomers, eq(schema.stripeCustomers.userId, sid.id))) === 0 && (await rowsOf(schema.identityChecks, eq(schema.identityChecks.userId, sid.id))) === 1);
      // The helper that finishes old ID checks, run now: it asks nothing about a deleted account, and saves no name.
      const asked = await refreshIdentity(sid.id).then((identity) => identity.verifiedName, (error: Error) => `threw ${error.message}`);
      const [checkRow] = await db.select().from(schema.identityChecks).where(eq(schema.identityChecks.userId, sid.id));
      check("an old ID check looked at by the helper afterwards is left alone: no name is saved", asked === null && checkRow.verifiedName === null && checkRow.status === "processing", asked);
      stripeAsked.length = 0;
      await wipeRound(sid, WIPE_FROM_DAYS + 2, { idCheck: "accepted" });
      check("a later round asks Stripe how it stands: still not complete, so the row stays", (await rowsOf(schema.identityChecks, eq(schema.identityChecks.userId, sid.id))) === 1 && stripeAsked.includes(`vs_appdel${RUN}sid`));
      await wipeRound(sid, WIPE_FROM_DAYS + 3);
      check("completed on a later round: the row is gone, and there is still exactly one last email", (await rowsOf(schema.identityChecks, eq(schema.identityChecks.userId, sid.id))) === 0 && (await lastEmailsOf(sid)).length === 1 && (await userOf(sid)).wipeFinishedAt?.getTime() === taken.wipeFinishedAt?.getTime());
    }

    if (!withStripe) {
      console.log("   SKIPPED without the Stripe test key: a customer record really deleted at Stripe, and an ID check really removed there.");
    } else {
      // ---- At Stripe, in test mode, with Stripe itself answering.
      const { stripe } = await import("../src/lib/payments/stripe");
      const tom = await newPerson("tom");
      const customer = await stripe().customers.create({ description: `appdel ${RUN}: a customer record to be deleted` });
      await db.insert(schema.stripeCustomers).values({ userId: tom.id, stripeCustomerId: customer.id });
      await deleteAsOwner(tom);
      await sendAll();
      // One email kept waiting, so that the first round does not finish and the customer record can be asked about twice.
      await db.transaction((tx) => queueEmail(tx, { to: tom.email, subject: "Still waiting", text: "Whole.", key: `appdel-waiting:${tom.id}` }));
      await noteMails();
      await Wiping.wipeDeletedAccounts(await dayOf(tom, WIPE_FROM_DAYS), { userIds: [tom.id] });
      const atStripe = (await stripe().customers.retrieve(customer.id)) as { deleted?: boolean };
      check("at Stripe: the customer record, with its cards, is gone, and so is our row", atStripe.deleted === true && (await rowsOf(schema.stripeCustomers, eq(schema.stripeCustomers.userId, tom.id))) === 0);
      // The answer was lost and the reference is still there: a second ask gets "already deleted", and that counts.
      await db.insert(schema.stripeCustomers).values({ userId: tom.id, stripeCustomerId: customer.id });
      await Wiping.wipeDeletedAccounts(await dayOf(tom, WIPE_FROM_DAYS + 1), { userIds: [tom.id] });
      check("asked a second time after a lost answer: Stripe says it is already deleted, and the reference is ticked off", (await rowsOf(schema.stripeCustomers, eq(schema.stripeCustomers.userId, tom.id))) === 0);
      // An ID check that was started and never finished, and one that was cancelled: both must be removable at Stripe.
      const sessions = await Promise.all([0, 1].map(() => stripe().identity.verificationSessions.create({ type: "document", metadata: { userId: tom.id } }))).catch(() => null);
      if (!sessions) {
        check("an ID check could be started at Stripe for this test (Stripe Identity must be on for the test account)", false);
      } else {
        await stripe().identity.verificationSessions.cancel(sessions[1].id);
        await db.insert(schema.identityChecks).values([{ userId: tom.id, stripeSessionId: sessions[0].id, status: "started" }, { userId: tom.id, stripeSessionId: sessions[1].id, status: "canceled" }]);
        await Wiping.wipeDeletedAccounts(await dayOf(tom, WIPE_FROM_DAYS + 2), { userIds: [tom.id] });
        const [open, cancelled] = await Promise.all(sessions.map((one) => stripe().identity.verificationSessions.retrieve(one.id)));
        const left = (await db.select().from(schema.identityChecks).where(eq(schema.identityChecks.userId, tom.id))).map((row) => row.stripeSessionId);
        const consistent = (session: { id: string; redaction: { status: string } | null }) => (session.redaction?.status === "redacted" ? !left.includes(session.id) : session.redaction?.status === "processing" && left.includes(session.id));
        check("an ID check that was started: Stripe has taken the request to remove it; our row goes only once Stripe says it is complete", consistent(open), `${open.redaction?.status} ${left.includes(open.id)}`);
        check("an ID check that was cancelled can be removed at Stripe too (if this fails, such a check would hold a removal for ever: tell the builder)", consistent(cancelled), `${cancelled.status} ${cancelled.redaction?.status}`);
      }
      // A message from Stripe: its text goes in the write that marks it handled, and a repeat is still recognised.
      const secret = process.env.STRIPE_WEBHOOK_SECRET;
      if (!secret) {
        console.log("   SKIPPED without STRIPE_WEBHOOK_SECRET: a message from Stripe losing its text once it is handled.");
      } else {
        const eventId = `evt_appdel${randomUUID().replace(/-/g, "")}`;
        const payload = JSON.stringify({ id: eventId, object: "event", type: "payment_intent.created", data: { object: { id: `pi_appdel${RUN}`, object: "payment_intent", metadata: {} } } });
        const send = () => plain("/api/stripe/webhook", { raw: { bytes: Buffer.from(payload), kind: "application/json" }, headers: { "stripe-signature": stripe().webhooks.generateTestHeaderString({ payload, secret }) } });
        const firstTime = await send();
        const [saved] = await db.select().from(schema.stripeEvents).where(eq(schema.stripeEvents.id, eventId));
        const repeat = await send();
        check("a message from Stripe that was handled a moment ago has no text; its number and kind stay, and a repeat is recognised", firstTime.status === 200 && saved?.processedAt !== null && saved.payload === "" && saved.type === "payment_intent.created" && (repeat.json as { repeated?: boolean } | null)?.repeated === true, saved);
        const waitingId = `evt_appdel${randomUUID().replace(/-/g, "")}`;
        await db.insert(schema.stripeEvents).values({ id: waitingId, type: "payment_intent.created", payload });
        check("a message that is not handled yet keeps its text, to be tried again", (await db.select().from(schema.stripeEvents).where(eq(schema.stripeEvents.id, waitingId)))[0].payload === payload);
        await db.delete(schema.stripeEvents).where(inArray(schema.stripeEvents.id, [eventId, waitingId]));
      }
    }
    console.log("   Part 19c, not tried by this tool: a bank dispute or an \"Owed by hand\" line recorded in the very moment a removal finishes (the last step reads what is open again with the person's row held); a take-back written between the wipe's two looks (the look for a missing one comes first); member time given back from a month a lost dispute froze, whose pay-back can never be sent (it holds nothing); a dispute over one month of several, or one payment of a monthly contribution (each keeps its own records only); the emails about an offer of less time (their keys now carry the membership's number); a lost dispute over two paid shares of one month (the helper's own selection is asked for each share, as for one); a contribution's or a tip's payment that is not settled at Stripe; the helper's own retry of a saved Stripe message; and the pictures on the phones. A wipe stopped halfway is one database step, so it happens whole or not at all.");

    // ----------------------------------------------------------------------
    console.log("\n12. What no answer of this run holds");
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
    // What part 19c's cases wrote: the emails that were emptied (they no longer say whom they were to), and the rows of the groups a wipe goes through.
    if (wipedMailIds.size > 0) await quietly(db.delete(schema.emailOutbox).where(inArray(schema.emailOutbox.id, [...wipedMailIds])));
    const conversationIds = orNone((await db.select({ id: schema.conversations.id }).from(schema.conversations).where(or(inArray(schema.conversations.hostId, ids), inArray(schema.conversations.customerId, ids)))).map((row) => row.id));
    const reportIds = orNone((await db.select({ id: schema.reports.id }).from(schema.reports).where(or(inArray(schema.reports.reporterId, ids), inArray(schema.reports.reportedId, ids)))).map((row) => row.id));
    await quietly(db.delete(schema.reportConversations).where(inArray(schema.reportConversations.reportId, reportIds)));
    await quietly(db.delete(schema.reports).where(inArray(schema.reports.id, reportIds)));
    await quietly(db.delete(schema.conversationMessages).where(inArray(schema.conversationMessages.conversationId, conversationIds)));
    await quietly(db.delete(schema.conversations).where(inArray(schema.conversations.id, conversationIds)));
    await quietly(db.delete(schema.ratings).where(inArray(schema.ratings.callId, callIds)));
    await quietly(db.delete(schema.refundRequests).where(inArray(schema.refundRequests.callId, callIds)));
    const postIds = orNone((await db.select({ id: schema.projectPosts.id }).from(schema.projectPosts).innerJoin(schema.projects, eq(schema.projects.id, schema.projectPosts.projectId)).where(inArray(schema.projects.hostId, ids))).map((row) => row.id));
    const pictureIds = orNone((await db.select({ id: schema.projectPictures.id }).from(schema.projectPictures).where(inArray(schema.projectPictures.postId, postIds))).map((row) => row.id));
    await quietly(db.delete(schema.projectPictureFiles).where(inArray(schema.projectPictureFiles.pictureId, pictureIds)));
    await quietly(db.delete(schema.projectPictures).where(inArray(schema.projectPictures.id, pictureIds)));
    await quietly(db.delete(schema.projectPosts).where(inArray(schema.projectPosts.id, postIds)));
    await quietly(db.delete(schema.identityChecks).where(inArray(schema.identityChecks.userId, ids)));
    await quietly(db.delete(schema.agreementAcceptances).where(and(inArray(schema.agreementAcceptances.userId, ids), eq(schema.agreementAcceptances.version, `appdel-${RUN}`))));
    await quietly(db.delete(schema.follows).where(or(inArray(schema.follows.followerId, ids), inArray(schema.follows.hostId, ids))));
    await quietly(db.delete(schema.hostNotes).where(or(inArray(schema.hostNotes.hostId, ids), inArray(schema.hostNotes.customerId, ids))));
    await quietly(db.delete(schema.blocks).where(or(inArray(schema.blocks.blockerId, ids), inArray(schema.blocks.blockedId, ids))));
    await quietly(db.delete(schema.socialAccounts).where(inArray(schema.socialAccounts.userId, ids)));
    await quietly(db.delete(schema.bioChecks).where(inArray(schema.bioChecks.userId, ids)));
    await quietly(db.delete(schema.dayHours).where(inArray(schema.dayHours.hostId, ids)));
    await quietly(db.delete(schema.keptTimes).where(or(inArray(schema.keptTimes.hostId, ids), inArray(schema.keptTimes.customerId, ids))));
    await quietly(db.delete(schema.verification).where(like(schema.verification.identifier, `%appdel-${RUN}%`)));
    await quietly(db.delete(schema.stripeEvents).where(like(schema.stripeEvents.id, "evt_appdel%")));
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
