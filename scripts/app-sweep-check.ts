/**
 * Testing tool: the sweep that keeps projects, diaries, contributions and tips out of the phone
 * apps (plans/45-phone-apps/20-the-whole-journey.md, step 3 and "The build, file by file").
 *
 * What it does, in order:
 *   1. Makes three people and everything their screens need: Maya, a host; Ben, her customer and
 *      member; Fay, who follows Maya. Maya has no project yet.
 *   2. Reads EVERYTHING the app can read (every operation that src/lib/app-door/addresses.ts
 *      marks as a read), as each of the three, and keeps every answer. Each read must be answered
 *      for real by at least one of them: a full answer that the app's own reader takes. A refusal
 *      does not count for that.
 *   3. Reads it all a second time with nothing in between. Only the places named in MOVES below
 *      may differ by themselves: the server's clock, lists of open times, numbers made afresh.
 *   4. Lets the hidden things happen, and sees that they did: Ben gives Maya a tip; Maya starts
 *      a project; Ben starts a monthly contribution to it (both payments with a Stripe test card,
 *      found paid by the website's own step); Maya writes in her diary, and the helper's own
 *      round announces it to Fay.
 *   5. Looks for silence: no new row for any of the three phones. Then reads everything again
 *      and compares it with the first reading, field for field. Only Maya's earnings may differ:
 *      what is not ready yet grows by exactly one line, "Other earnings", with Ben's two amounts,
 *      on her earnings screen and in the one sentence of the screen before deleting an account.
 *   6. Turns the website's own tip switch off and on, with the apps' tip switch off: nothing a
 *      phone is sent changes.
 *
 * It sends nothing that changes anything through the app, except what sets a person up (signing
 * in, registering a phone). Every such operation is played by its own part's script; the list at
 * the end of the output names them, with the words to run each with.
 *
 * What is real and what is pretended:
 *   real       every reading; signing up and in; registering a phone; Ben's membership month,
 *              his tip and his contribution (Stripe's test mode: test cards, no real money); the
 *              diary post and its announcement; the message Ben writes.
 *   pretended  the founder's approval of a host; that calls took place (rows written straight
 *              into the database); a hold on one call; a customer's lost bank dispute and the
 *              take-back after it; a payout account under a number Stripe does not know; a photo
 *              (three bytes); that Maya is "available now"; that time has passed (the moment a
 *              payment is taken, the age of the diary post).
 *
 * What it needs:
 *   - a database made for checking: DATABASE_URL must name one whose name ends in "_check";
 *   - the app running on that same database (default http://localhost:3000, or --app=…), started
 *     with the same Stripe test key;
 *   - the Stripe TEST key (STRIPE_SECRET_KEY=sk_test_…) in .env.local;
 *   - the always-on helper stopped (`npm run worker`): it would take Ben's payments and announce
 *     the diary post at moments of its own.
 * It sets FOLLOW_EMAILS_ADDRESS for its own process only (the round that announces the post runs
 * inside this script). It makes its own people (email "appsweep-<run>-<name>@example.test") and
 * removes them and what they made at the end; the founder's switches are put back exactly as they
 * were found. What it made at Stripe stays there as test history.
 *
 * Usage: DATABASE_URL=…/something_check npx tsx scripts/app-sweep-check.ts [--app=http://localhost:3000]
 */
import { config } from "dotenv";
config({ path: ".env.local", quiet: true });

import { createHash, randomBytes, randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";
import http from "node:http";
import { and, desc, eq, inArray, like, or, sql } from "drizzle-orm";
import { APP_OPERATIONS, operationName } from "../src/lib/app-door/addresses";
import { APP_ORIGIN } from "../src/lib/auth-rules";
import { markFor } from "../src/lib/app-door/mark";
import { APP_HEADER, SIGN_IN_HEADER } from "../src/lib/app-door/rules";
import type { AppEarnings, AppHostPage, AppPart, AppPhoneRegistered, AppStart } from "../src/lib/app-door/types";
import { TERMS_VERSION } from "../src/lib/terms";
import { requireLocalDatabase } from "./local-only";
import { APP_NAME } from "../src/lib/home/app-name";

const BASE = process.argv.find((arg) => arg.startsWith("--app="))?.slice("--app=".length).replace(/\/$/, "") ?? "http://localhost:3000";
const RUN = randomUUID().slice(0, 8);
const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;
const RETURN = "https://example.com/return";

/**
 * The folder the app's own readers are loaded from. Today: the app as it is. From the day the first
 * copy of the app is in a store, this names the frozen copy of the oldest version still allowed
 * (mobile/README.md, "An answer may only grow").
 */
const READERS = "../mobile/src/lib";

/** The scripts that prove the cases this one does not play itself, each as the line to run it with (`--payouts` where its cases need it). */
const PROVEN_ELSEWHERE: Array<[string, string[]]> = [
  ["a take-back or a bank dispute about a tip or a contribution: no list, \"not found\", no notification", ["npx tsx scripts/app-owed-check.ts", "npx tsx scripts/app-disputes-check.ts", "npx tsx scripts/tip-check.ts --payouts"]],
  ["a host who earned only tips reads \"Other earnings\"; the line about the yearly statement is the same for every host", ["npx tsx scripts/app-earnings-check.ts"]],
  [`a collection ${APP_NAME} starts itself, of nothing but a tip, writes no notification (played through the helper's own rounds); one with a call in it writes one`, ["npx tsx scripts/tip-check.ts --payouts", "npx tsx scripts/payments-check.ts --payouts"]],
  ["the sentence under \"Block\" names no contribution", ["npx tsx scripts/app-room-check.ts"]],
  ["a pause whose typed reason is about a diary: the words are in no answer", ["npx tsx scripts/app-account-check.ts"]],
  ["a customer whose only bank dispute is about a contribution is refused a booking as for one about a call", ["npx tsx scripts/app-booking-check.ts"]],
  ["each position of the membership switch, with every way to a membership payment", ["npx tsx scripts/app-membership-check.ts", "npx tsx scripts/app-host-membership-check.ts", "npx tsx scripts/app-calendar-check.ts", "npx tsx scripts/app-people-check.ts"]],
  ["the screen before deleting an account: two hosts with the same totals, one from calls only and one with a tip, read the same answer field by field", ["npx tsx scripts/app-delete-check.ts"]],
];

let failures = 0;
function check(label: string, ok: boolean, detail: unknown = "") {
  const shown = typeof detail === "string" ? detail : JSON.stringify(detail);
  console.log(`${ok ? "  ok  " : " FAIL "} ${label}${!ok && shown ? `  (${shown.slice(0, 700)})` : ""}`);
  if (!ok) failures++;
}

type Jar = Map<string, string>;
type Reply = { status: number; json: unknown; text: string; bytes: Buffer; headers: http.IncomingHttpHeaders };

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
        const bytes = Buffer.concat(chunks);
        const text = bytes.toString("utf8");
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
        resolve({ status: response.statusCode ?? 0, json, text, bytes, headers: response.headers });
      });
    });
    request.on("error", reject);
    if (payload !== undefined) request.write(payload);
    request.end();
  });
}
const asCookie = (jar: Jar) => [...jar].map(([name, value]) => `${name}=${value}`).join("; ");
const APP_VERSION = (JSON.parse(readFileSync(new URL("../mobile/app.json", import.meta.url), "utf8")) as { expo: { version: string } }).expo.version;
/** The words of the text post Maya has while everything is read. */
const MAYA_WROTE = "A few words from Maya, for the sweep.";
/** A request the way the phone app sends it: to the door with its sign-in in the app's own header, to the login tool as the kit does. */
function asApp(path: string, options: { body?: unknown; jar?: Jar } = {}): Promise<Reply> {
  const kept = options.jar?.size ? asCookie(options.jar) : null;
  // As today's copy of the app, by the version it names (mobile/app.json): the one that is sent a host's text posts (plans/144, part 4).
  const headers: Record<string, string> = { [APP_HEADER]: `android ${APP_VERSION}` };
  if (path.startsWith("/api/app/")) {
    if (kept) headers[SIGN_IN_HEADER] = kept;
  } else {
    headers["expo-origin"] = APP_ORIGIN;
    if (kept) headers.cookie = kept;
  }
  return plain(path, { body: options.body, jar: options.jar, headers });
}
/** A request the way a browser on our own site sends it. */
function asBrowser(path: string, options: { body?: unknown; jar?: Jar } = {}): Promise<Reply> {
  const headers: Record<string, string> = { origin: BASE, "sec-fetch-site": "same-origin", "sec-fetch-mode": "cors", "sec-fetch-dest": "empty" };
  if (options.jar?.size) headers.cookie = asCookie(options.jar);
  return plain(path, { ...options, headers });
}
const pause = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));
const flat = (parts: AppPart[] | null | undefined) => (parts ?? []).map((part) => (typeof part === "string" ? part : "bold" in part ? part.bold : `[${part.time}]`)).join("");
const isThing = (value: unknown): value is Record<string, unknown> => value !== null && typeof value === "object" && !Array.isArray(value);
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
/** The words the apps never say. (What a person wrote themselves is never tested with this.) */
const FORBIDDEN = /project|contribut|diary|\btip(s|ped|ping)?\b/i;
/** The first amount of money in a sentence, in cents; 0 when it names none. */
const centsIn = (words: string) => {
  const found = words.match(/\$([\d,]+)\.(\d\d)/);
  return found ? Number(found[1].replace(/,/g, "")) * 100 + Number(found[2]) : 0;
};
/** As the server writes an amount: with a mark at every thousand (plans/61). */
const money = (cents: number) => `$${String(Math.floor(cents / 100)).replace(/\B(?=(\d{3})+(?!\d))/g, ",")}.${String(cents % 100).padStart(2, "0")}`;

/**
 * The only places that may differ between two readings by themselves: each is one exact field of
 * one read, named here by the read's label and the field's path. Nothing else is left out of a
 * comparison, and no field is left out because of its name alone (the home screen's count
 * `toAnswer.times` is compared like every other number).
 *   clock   the server's own clock, sent so that a screen can count down from it, and one deadline
 *           that is counted from the moment of the reading
 *   times   a list of open times, which moves as the day goes on
 *   number  a number the server makes afresh at every reading; it must keep its shape
 */
const MOVES: Array<{ label: string; path: RegExp; kind: "clock" | "times" | "number" }> = [
  ...["calls to come", "past calls", "the call to come", "its room", "where it stands", "home", "available now"].map((label) => ({ label, path: /^serverNow$/, kind: "clock" as const })),
  // The moment her hours' grid was read at, which its box for a booking counts from (it fell behind here: found on 22 December 2026 while checking plans/161, part 5).
  { label: "hosting/calendar", path: /^grid\.booking\.now$/, kind: "clock" },
  { label: "Maya's page", path: /^ask\.starts(\[\d+\])?$/, kind: "times" },
  { label: "Maya's page", path: /^membership\.member\.times(\[\d+\](\.(startsAt|membersOnly))?)?$/, kind: "times" },
  { label: "Ben's membership", path: /^join\.times\.starts(\[\d+\])?$/, kind: "times" },
  { label: "hosting/earnings", path: /^box\.collect\.id$/, kind: "number" },
  { label: "Ben's membership", path: /^(join|resume)\.requestId$/, kind: "number" },
  { label: "booking as a member", path: /^requestKey$/, kind: "number" },
  { label: "a refund", path: /^payments\[\d+\]\.giveBack\.requestId$/, kind: "number" },
  // "Add to calendar" (plans/145, part 2a): the way to the call's calendar file carries a key that holds for five
  // minutes from the moment of the reading (`fileKeyFor`, counted from `now`).
  { label: "the call to come", path: /^calendar\.file\.page$/, kind: "clock" },
  // The once-only key of a request, made with each summary (`newRequestKey` in src/lib/app-door/booking.ts and now.ts).
  { label: "asking Maya for a time", path: /^requestKey$/, kind: "number" },
  { label: "asking Maya for a call now", path: /^requestKey$/, kind: "number" },
  // "You will have an answer by …": 24 hours from the moment of the reading (`answerDeadline`, counted from `now`).
  // Exactly that one moment, in the second point of the summary; the other moments there hang on the call's start.
  { label: "asking Maya for a time", path: /^points\[1\]\[1\]\.time$/, kind: "clock" },
  // The week she can keep a time in (plans/97): its two ends are counted from the moment of the reading.
  { label: "hosting/calendar", path: /^kept\.week\.(earliest|latest)$/, kind: "clock" },
  // The people who wait on her hours (plans/162, part 2): the moment of the reading, which the app counts the shortest notice from.
  { label: "hosting/calendar", path: /^grid\.booking\.now$/, kind: "clock" },
  // The form for another time (plans/131): the other one has 24 hours from the moment of the reading, and the last
  // day that can be marked is counted from it too.
  { label: "the form for another time", path: /^(until\.at|times\.(earliest|latest))$/, kind: "clock" },
  // "Add to calendar" (plans/145, part 2a): the address of the call's calendar file carries a key that counts for
  // five minutes from the moment of the reading (`fileKeyFor` in src/lib/calendar/button.ts).
  { label: "the call to come", path: /^calendar\.file\.page$/, kind: "clock" },
];
/** Which of the named places this one is ("Maya: home > serverNow"), or nothing. */
const moveOf = (place: string) => {
  const [key, path] = place.split(" > ");
  const label = key.slice(key.indexOf(": ") + 2);
  return MOVES.find((move) => move.label === label && move.path.test(path ?? ""));
};
/** Every place where two answers differ, each as a path into the answer ("box.waiting.words[0]"). */
function differences(before: unknown, after: unknown, path = ""): string[] {
  if (before === after) return [];
  if (Array.isArray(before) && Array.isArray(after)) {
    return Array.from({ length: Math.max(before.length, after.length) }, (_, at) => differences(before[at], after[at], `${path}[${at}]`)).flat();
  }
  if (isThing(before) && isThing(after)) {
    return [...new Set([...Object.keys(before), ...Object.keys(after)])].flatMap((key) => differences(before[key], after[key], path ? `${path}.${key}` : key));
  }
  return [path || "(the whole answer)"];
}
/** What stands at a path of an answer. */
function at(value: unknown, path: string): unknown {
  let here = value;
  for (const step of path.match(/[^.[\]]+/g) ?? []) {
    if (Array.isArray(here)) here = here[Number(step)];
    else if (isThing(here)) here = here[step];
    else return undefined;
  }
  return here;
}

async function main() {
  requireLocalDatabase();
  // Before anything is made anywhere: only ever Stripe's test mode.
  if (!process.env.STRIPE_SECRET_KEY?.startsWith("sk_test_")) throw new Error("This script needs the Stripe test key (sk_test_...) in .env.local.");
  const setting = new URL(process.env.DATABASE_URL ?? "");
  for (const override of ["database", "dbname", "host", "hostaddr", "port", "service"]) {
    if (setting.searchParams.has(override)) throw new Error(`DATABASE_URL must name its database in the address itself, not with "?${override}=".`);
  }
  // For this process only: the round that announces a diary post runs inside this script.
  process.env.FOLLOW_EMAILS_ADDRESS = `${APP_NAME} Check, 1 Test Street, Springfield`;
  const { db, schema } = await import("../src/db");
  const [{ name: database }] = (await db.execute(sql`select current_database() as name`)) as unknown as { name: string }[];
  if (!database.endsWith("_check")) throw new Error(`This script changes the founder's switches and empties the attempt limits, so it only runs against a database made for checking (a name ending in "_check"), not "${database}".`);
  const up = await asBrowser("/login").catch(() => null);
  if (!up || up.status !== 200) throw new Error(`The app is not running at ${BASE}. Start it first.`);
  await db.delete(schema.rateLimit);

  const { stripe } = await import("../src/lib/payments/stripe");
  const { createPaymentForCall } = await import("../src/lib/payments/hold");
  const { currentSplit } = await import("../src/lib/payments/actions");
  const { setSwitches, switches } = await import("../src/lib/safety/switches");
  const { sendMessage } = await import("../src/lib/conversations/send");
  const { startProject, changeSuggested } = await import("../src/lib/projects/projects");
  const { writePost } = await import("../src/lib/projects/posts");
  const { announcePosts } = await import("../src/lib/follows/emails");
  const { EMAILS } = await import("../src/lib/follows/rules");
  const J = await import("../src/lib/membership/join");
  const M = await import("../src/lib/membership/charge");
  const { MEMBERSHIP_WORDING_VERSION } = await import("../src/lib/membership/wording");
  const T = await import("../src/lib/contributions/tip-start");
  const S = await import("../src/lib/contributions/start");
  const C = await import("../src/lib/contributions/charge");
  const { TIP_WORDING_VERSION } = await import("../src/lib/contributions/tip-rules");
  const { CONTRIBUTION_WORDING_VERSION } = await import("../src/lib/contributions/wording");
  const { DELETE_WORDS } = await import("../src/lib/profiles/delete-words");
  const pays = schema.contributionPayments;
  const months = schema.membershipMonths;

  // The app's own readers, one for each read. A reader that cannot be found stops the run: without it no read counts.
  const readers = new Map<string, (value: unknown) => boolean>();
  for (const operation of APP_OPERATIONS) {
    if (operation.does !== "read" || !operation.reader || operation.reader === "picture") continue;
    const [file, name] = operation.reader.split(":");
    const found = ((await import(`${READERS}/${file}`)) as Record<string, unknown>)[name];
    if (typeof found !== "function") throw new Error(`The app's reader ${operation.reader} was not found in ${READERS}.`);
    readers.set(operationName(operation), found as (value: unknown) => boolean);
  }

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
  /** Someone who reads in this run: their own phone's registration, and a notification of theirs that can be touched (or none). */
  type Sweeper = Person & { phone: string; notice: string | null };

  /** Signs up the app's way, confirms the email in a browser, finishes "18 and terms" (pretended), and signs in the app's way. */
  async function newPerson(name: string): Promise<Person> {
    await db.delete(schema.rateLimit);
    const person = { name: `Sweep ${name} ${RUN}`, email: `appsweep-${RUN}-${name}@example.test`, password: randomBytes(12).toString("base64url"), jar: new Map() as Jar };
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
    await db.update(schema.user).set({ adultConfirmedAt: now, termsAcceptedAt: now, termsVersion: TERMS_VERSION, timeZone: "America/New_York" }).where(eq(schema.user.id, row.id));
    const signIn = await asApp("/api/auth/sign-in/email", { body: { email: person.email, password: person.password }, jar: person.jar });
    if (signIn.status !== 200) throw new Error(`Could not sign in ${person.email} the app's way: ${signIn.status}`);
    return { id: row.id, name: person.name, email: person.email, jar: person.jar };
  }
  /** A person who never signs in here, written straight to the database. */
  async function known(name: string): Promise<{ id: string; name: string }> {
    const id = `sw-${RUN}-${name}`;
    await db.insert(schema.user).values({ id, name: `Sweep ${name} ${RUN}`, email: `appsweep-${RUN}-${name}@example.test`, emailVerified: true, adultConfirmedAt: now, termsAcceptedAt: now, termsVersion: TERMS_VERSION, timeZone: "America/New_York" });
    made.push(id);
    return { id, name: `Sweep ${name} ${RUN}` };
  }
  /** Registers this person's phone through the app's own address, inside their own sign-in. */
  async function withPhone(person: Person, name: string): Promise<Sweeper> {
    const reply = await asApp("/api/app/phones", { jar: person.jar, body: { address: `ExponentPushToken[made-up-${RUN}-${name}]`, platform: "android" } });
    if (reply.status !== 200) throw new Error(`The phone of ${person.name} could not be registered: ${reply.status} ${reply.text.slice(0, 200)}`);
    return { ...person, phone: (reply.json as AppPhoneRegistered).phone, notice: null };
  }
  /**
   * Pretended: a host whose page is approved, with a calendar open all week, who can be paid (marked so: a payout
   * account cannot be made ready from a script). `account`: a payout account under a number Stripe does not know,
   * so that her earnings have a box to read.
   */
  async function asHost(who: { id: string }, name: string, options: { price: number; account?: boolean }) {
    const handle = `sw${RUN}${name}`.toLowerCase();
    const displayName = `${name[0].toUpperCase()}${name.slice(1)} Sweeps ${RUN}`;
    await db.insert(schema.hostProfiles).values({ userId: who.id, handle, handleKey: handle, displayName, pricePer15Cents: options.price, status: "approved", usConfirmedAt: now, country: "US" });
    // A host needs a passed ID check to accept a call or use "Available now", a membership, a kept time or a project (plans/82): pretended here.
    await db.insert(schema.identityChecks).values({ userId: who.id, stripeSessionId: `vs_host_${who.id}`, status: "verified", adult: true, verifiedName: "Check Host", checkedAt: new Date() });
    await db.insert(schema.hostSettings).values({ userId: who.id, payoutsReady: true, ...(options.account ? { stripeAccountId: `acct_appsweep${RUN}${name}` } : {}) });
    await db.insert(schema.hostCalendars).values({ userId: who.id, timeZone: "America/New_York", lengths: "15,30", noticeHours: 24, noticeMinutes: 1440, horizonWeeks: 2, breakMinutes: 5 });
    await db.insert(schema.weeklyHours).values([1, 2, 3, 4, 5, 6, 7].map((weekday) => ({ hostId: who.id, weekday, startMinute: 0, endMinute: 1440 })));
    return { handle, displayName };
  }
  /**
   * Pretended: a call between these two, with the request it came from. `startsIn` is in minutes from now, negative
   * for one that is over; a call that is over was joined by both, for 20 minutes, and its room is closed.
   * `price`: per 15 minutes; a call with a price gets its payment's row, which is left as it is made (nothing held).
   */
  async function aCall(hostId: string, customerId: string, options: { startsIn: number; length?: number; price?: number }) {
    const length = options.length ?? 30;
    const startsAt = new Date(Math.floor((Date.now() + options.startsIn * MINUTE) / 1000) * 1000);
    const endsAt = new Date(startsAt.getTime() + length * MINUTE);
    const over = endsAt.getTime() < Date.now();
    const price = options.price ?? 0;
    const call = await db.transaction(async (tx) => {
      const [row] = await tx.insert(schema.calls).values({ hostId, customerId, startsAt, endsAt, roomName: `appsweep-${randomUUID()}`, pricePer15Cents: price, freeCancelMinutes: 0, closedAt: over ? new Date(endsAt.getTime() + MINUTE) : null }).returning();
      if (price > 0) await createPaymentForCall(tx, row);
      return row;
    });
    const agreedAt = new Date(Math.min(Date.now(), startsAt.getTime()) - DAY);
    const [booking] = await db
      .insert(schema.bookings)
      .values({ hostId, customerId, startsAt, endsAt, lengthMinutes: length, breakMinutes: 5, pricePer15Cents: price, totalCents: Math.round((price * length) / 15), freeCancelMinutes: 0, note: "", stage: "accepted", source: "customer", requestKey: randomUUID(), requestedAt: new Date(agreedAt.getTime() - HOUR), decidedAt: agreedAt, callId: call.id })
      .returning({ id: schema.bookings.id });
    if (over) {
      for (const who of [hostId, customerId]) {
        const event = (type: string, minutes: number) => ({ provider: "livekit", providerEventId: `EV_${randomUUID()}`, callId: call.id, type, roomSessionId: "RM_appsweep", participantIdentity: who, participantSessionId: `PA_${who.slice(-6)}_${call.id.slice(0, 6)}`, providerTime: new Date(startsAt.getTime() + minutes * MINUTE), payload: "{}" });
        await db.insert(schema.attendanceEvents).values([event("participant_joined", 0), event("participant_left", Math.min(20, length))]);
      }
    }
    const [payment] = price > 0 ? await db.select().from(schema.payments).where(eq(schema.payments.callId, call.id)) : [];
    return { call, bookingId: booking.id, paymentId: payment?.id ?? null };
  }
  const contributionPayment = async (id: string) => (await db.select().from(pays).where(eq(pays.id, id)))[0];
  const noticesOf = async (who: Person) => (await db.select({ id: schema.phoneNotices.id }).from(schema.phoneNotices).where(eq(schema.phoneNotices.userId, who.id))).length;
  /** How many emails to this address have these words in their subject. It waits a little for the first one, as the other tools do. */
  async function emailTo(to: string, subject: string): Promise<number> {
    for (let i = 0; i < 15; i++) {
      const found = await db.select({ id: schema.emailOutbox.id }).from(schema.emailOutbox).where(and(eq(schema.emailOutbox.to, to), like(schema.emailOutbox.subject, `%${subject}%`)));
      if (found.length > 0) return found.length;
      await pause(200);
    }
    return 0;
  }

  // While Maya is "available now", her phone says "still here" every few seconds; this run takes longer than that.
  let stillHere: string | null = null;
  const beating = setInterval(() => {
    if (stillHere) void db.update(schema.hostCalendars).set({ availableSeenAt: new Date() }).where(eq(schema.hostCalendars.userId, stillHere)).catch(() => undefined);
  }, 2000);

  try {
    // ------------------------------------------------------------------------
    console.log("\n1. The people, and everything their screens need (made before anything is read)");
    const PROJECT = `Riverbank ${RUN}`;
    const POST = `POSTMARK${RUN}: a new page of the riverbank story.`;
    const BEN_WROTE = "Thanks for the tip about the lighting.";
    const PLACE = `sweep${RUN}`;

    const mayaPerson = await newPerson("maya");
    const benPerson = await newPerson("ben");
    const fayPerson = await newPerson("fay");
    const hana = await known("hana"); // a host Maya once called, as a customer
    const cara = await known("cara"); // a customer of Maya's whose bank won a dispute
    const mayaPage = await asHost(mayaPerson, "maya", { price: 2000, account: true });
    await asHost(hana, "hana", { price: 0 });
    await db.insert(schema.membershipOffers).values({ hostId: mayaPerson.id, on: true, pricePer15Cents: 750, includedMinutes: 120 });
    const [photo] = await db.insert(schema.hostPhotos).values({ userId: mayaPerson.id, network: "upload", sha256: `sweep-${RUN}`, bytes: Buffer.from([255, 216, 255]), takenAt: new Date(now.getTime() - DAY), checkedBy: "a check", rulesVersion: "a check", width: 1, height: 1, byteLength: 3 }).returning({ id: schema.hostPhotos.id });

    // The founder's switches for this run: memberships and projects open for Maya, tips on for the website, "Delete my
    // account" on (it is born off, and its screen is one of the reads), and for the apps everything on but tips.
    // (Every reading below is made under these, until the last part turns one.)
    await setSwitches({
      ...before,
      requestsOff: false,
      joiningOff: false,
      memberships: "named",
      membershipsHosts: [...new Set([...before.membershipsHosts, mayaPerson.id])],
      projects: "named",
      // (Off keeps the founder's old list of named hosts: it is only carried along when the switch already stood at "named".)
      projectsHosts: [...new Set([...(before.projects === "named" ? before.projectsHosts : []), mayaPerson.id])],
      tipsOff: false,
      conversationsOff: false,
      // A host's short text posts (plans/144-text-posts-by-hosts.md, part 4): on, and Maya has one, so every reading holds what today's app is sent.
      textPosts: true,
      accountDeletion: true,
      appMemberships: "on",
      appTips: false,
      appAvailableNow: true,
      appConversations: true,
      appOldestVersion: "",
    });

    // Phones first: a message written afterwards makes a notification that can be touched.
    const maya = await withPhone(mayaPerson, "maya");
    const ben = await withPhone(benPerson, "ben");
    const fay = await withPhone(fayPerson, "fay");
    const people: Array<[string, Sweeper]> = [["Maya", maya], ["Ben", ben], ["Fay", fay]];
    await db.insert(schema.textPosts).values({ userId: mayaPerson.id, words: MAYA_WROTE, createdAt: new Date(Date.now() - 5 * 60_000) });

    // Calls. Ben and Maya: one long over (the one the tip will be for), one that ended 20 minutes ago with its
    // money on hold (pretended), and one to come. Maya as a customer: one with Hana. Cara: one Maya was paid for.
    const tipCall = await aCall(maya.id, ben.id, { startsIn: -2 * 24 * 60 });
    const paidCall = await aCall(maya.id, ben.id, { startsIn: -30, length: 10, price: 2000 });
    await db.update(schema.payments).set({ status: "held", heldAt: paidCall.call.startsAt, holdExpiresAt: new Date(paidCall.call.endsAt.getTime() + 5 * DAY) }).where(eq(schema.payments.id, paidCall.paymentId!));
    const comingCall = await aCall(maya.id, ben.id, { startsIn: 3 * 24 * 60 });
    // Maya proposed another time for it (plans/131): an evening four days on, open to Ben for a day.
    const [proposal] = await db.insert(schema.timeProposals).values({ hostId: maya.id, customerId: ben.id, proposedBy: "host", callId: comingCall.call.id, lengthMinutes: 30, expiresAt: new Date(Date.now() + DAY) }).returning();
    await db.insert(schema.timeProposalStretches).values({ proposalId: proposal.id, startsAt: new Date(Date.now() + 4 * DAY), endsAt: new Date(Date.now() + 4 * DAY + 2 * 60 * 60_000) });
    await aCall(hana.id, maya.id, { startsIn: -3 * 24 * 60 });
    const carasCall = await aCall(maya.id, cara.id, { startsIn: -5 * 24 * 60, price: 2000 });
    // Cara's payment was charged and Maya's share of it was sent; then Cara's bank took the money back (all pretended).
    await db
      .update(schema.payments)
      .set({ status: "charged", heldAt: carasCall.call.startsAt, chargedCents: 2571, chargeReason: "attendance", chargedAt: new Date(carasCall.call.endsAt.getTime() + 5 * MINUTE), originalFeeCents: 95, originalHostShareCents: 2476, stripeChargeId: `ch_appsweep${randomUUID().replace(/-/g, "")}`, transferStatus: "sent", transferCents: 2476, stripeTransferId: `tr_appsweep${randomUUID().replace(/-/g, "")}`, transferredAt: new Date(now.getTime() - 3 * DAY) })
      .where(eq(schema.payments.id, carasCall.paymentId!));
    const disputeId = `du_appsweep${randomUUID().replace(/-/g, "")}`;
    await db.insert(schema.disputes).values({ id: disputeId, paymentId: carasCall.paymentId!, hostId: maya.id, customerId: cara.id, amountCents: 2571, reason: "fraudulent", stage: "chargeback", status: "lost", openedAt: new Date(now.getTime() - 2 * DAY), outcome: "lost", endedAt: now });
    const [debt] = await db.insert(schema.hostDebts).values({ disputeId, paymentId: carasCall.paymentId!, hostId: maya.id, stripeTransferId: `tr_appsweep${randomUUID().replace(/-/g, "")}`, amountCents: 1238, status: "told", toldAt: now }).returning({ id: schema.hostDebts.id });

    // Fay follows Maya, and has asked to be told when she writes in her diary.
    await db.insert(schema.follows).values({ followerId: fay.id, hostId: maya.id, how: "self", tellOnline: false, tellPosts: true });
    // Ben, who pays her the tip and the contribution further down, follows her too (with no email asked for), so that
    // his card is on her list of followers in every reading (plans/98-your-followers.md, part 2).
    await db.insert(schema.follows).values({ followerId: ben.id, hostId: maya.id, how: "self", tellOnline: false, tellPosts: false }).onConflictDoNothing();

    // Ben is Maya's member: invited, joined, the month held with a test card (Stripe's test mode).
    const invitation = await J.invite({ hostId: maya.id, customerId: ben.id, now: new Date() });
    const joined = await J.join({ customerId: ben.id, inviteId: invitation.inviteId, requestId: randomUUID(), agreed: true, wordingVersion: MEMBERSHIP_WORDING_VERSION, now: new Date() });
    await M.payNow({ monthId: joined.monthId, memberId: ben.id });
    await stripe().paymentIntents.confirm((await db.select().from(months).where(eq(months.id, joined.monthId)))[0].stripePaymentIntentId!, { payment_method: "pm_card_visa", return_url: RETURN });
    const heldMonth = await M.syncMonth(joined.monthId, new Date());
    if (heldMonth.status !== "held") throw new Error(`Ben's test month could not be held at Stripe: it is "${heldMonth.status}".`);

    // A conversation, in which Ben writes a sentence of his own with the word "tip" in it. It is his: nothing below
    // tests his words, and they must be in both readings unchanged. It also makes the notification Maya can touch.
    const [conversation] = await db.insert(schema.conversations).values({ hostId: maya.id, customerId: ben.id }).returning({ id: schema.conversations.id });
    const wrote = await sendMessage({ conversationId: conversation.id, senderId: ben.id, text: BEN_WROTE, sendKey: randomUUID() });
    if (!wrote.ok) throw new Error(`Ben's message could not be sent: ${wrote.kind}`);
    const [touchable] = await db.select({ id: schema.phoneNotices.id }).from(schema.phoneNotices).where(and(eq(schema.phoneNotices.userId, maya.id), eq(schema.phoneNotices.kind, "new_message")));
    maya.notice = touchable?.id ?? null;

    // Maya has no project yet. It is made after the first reading, with the other hidden things: if a project by
    // itself added a link, changed a count or wrote a notification, the first reading must not already hold it.

    // Maya is "available now" (pretended: the row her phone would have written), and stays so while this runs.
    await db.update(schema.hostCalendars).set({ availableUntil: new Date(Date.now() + 2 * HOUR), availableSeenAt: new Date(), availablePeriod: randomUUID(), availablePlace: `app:${PLACE}` }).where(eq(schema.hostCalendars.userId, maya.id));
    stillHere = maya.id;

    // Two addresses need a time that is open. It is taken from her page as Ben reads it, well ahead, so that it
    // is still open at the last reading.
    const pageForBen = (await asApp(`/api/app/hosts/${mayaPage.handle}?length=30&mlength=30`, { jar: ben.jar })).json as AppHostPage | null;
    const openTime = pageForBen?.ask?.starts?.at(-1) ?? new Date(Date.now() + 5 * DAY).toISOString();
    const memberTime = pageForBen?.membership?.member?.times?.at(-1)?.startsAt ?? openTime;

    // ------------------------------------------------------------------------
    // Everything the app can read: one working example, at least, for each read of the list.
    type Example = { operation: string; label: string; ask: (who: Sweeper) => { path: string; body?: unknown } };
    const get = (operation: string, path: string, label = path): Example => ({ operation: `GET ${operation}`, label, ask: () => ({ path: `/api/app/${path}` }) });
    const examples: Example[] = [
      get("start", "start"),
      get("sign-up", "sign-up"),
      get("welcome", "welcome"),
      get("home", "home"),
      get("search", `search?q=${encodeURIComponent(`Sweeps ${RUN}`)}`, "search"),
      get("hosts/[handle]", `hosts/${mayaPage.handle}?length=30&mlength=30`, "Maya's page"),
      get("photos/[id]", `photos/${pageForBen?.photoId ?? photo.id}`, "Maya's photo"),
      get("hosts/[handle]/book", `hosts/${mayaPage.handle}/book?length=30&start=${encodeURIComponent(openTime)}`, "asking Maya for a time"),
      get("bookings/[id]", `bookings/${tipCall.bookingId}`, "Ben's request"),
      get("identity", "identity"),
      get("cards", "cards", "your cards"),
      get("requests", "requests"),
      get("calls", "calls?kind=coming&page=1", "calls to come"),
      get("calls", "calls?kind=past&page=1", "past calls"),
      get("calls/[id]", `calls/${comingCall.call.id}`, "the call to come"),
      get("calls/[id]/move", `calls/${comingCall.call.id}/move`, "the form for another time"),
      get("proposals/[id]", `proposals/${proposal.id}`, "the times Maya proposed for it"),
      get("calls/[id]/room", `calls/${comingCall.call.id}/room`, "its room"),
      get("calls/[id]/live", `calls/${comingCall.call.id}/live`, "where it stands"),
      get("calls/[id]/ended", `calls/${tipCall.call.id}/ended`, "the screen after a call"),
      get("calls/[id]/results", `calls/${tipCall.call.id}/results`, "the page after a call"),
      get("calls/[id]/results", `calls/${paidCall.call.id}/results`, "the page after a paid call"),
      get("calls/[id]/refund", `calls/${paidCall.call.id}/refund`, "a refund"),
      get("calls/[id]/refund/[step]", `calls/${paidCall.call.id}/refund/record`, "the connection record"),
      get("report", `report?call=${tipCall.call.id}`, "the report form"),
      get("now", `now?place=${PLACE}`, "available now"),
      get("hosts/[handle]/now", `hosts/${mayaPage.handle}/now?length=15`, "asking Maya for a call now"),
      { operation: "POST phones/notice", label: "a touched notification", ask: (who) => ({ path: "/api/app/phones/notice", body: { phone: who.phone, notice: who.notice ?? randomUUID() } }) },
      get("memberships", "memberships"),
      get("memberships/[id]", `memberships/${joined.membershipId}`, "Ben's membership"),
      get("hosts/[handle]/member-book", `hosts/${mayaPage.handle}/member-book?length=30&start=${encodeURIComponent(memberTime)}`, "booking as a member"),
      get("host/membership", "host/membership"),
      get("host/membership/change", "host/membership/change?on=1&price=7.50&minutes=120", "a change to her membership"),
      get("hosting", "hosting"),
      get("hosting/payouts", "hosting/payouts"),
      get("hosting/calendar", "hosting/calendar"),
      get("hosting/earnings", "hosting/earnings"),
      get("hosting/owed/[id]", `hosting/owed/${debt.id}`, "money owed back"),
      get("hosting/disputes/[id]", `hosting/disputes/${disputeId}`, "a bank dispute"),
      get("contacts", "contacts"),
      get("contacts/[key]/notes", `contacts/${markFor("contact", mayaPerson.id, benPerson.id)}/notes`, "her notes for each call with Ben"),
      // (Ben has linked no channel: the row is the empty one, which is a whole answer. A row with videos needs YouTube; scripts/app-customer-videos-check.ts.)
      get("customer-videos", `customer-videos?contact=${markFor("contact", mayaPerson.id, benPerson.id)}`, "Ben's newest videos, for Maya"),
      get("reminders/[step]", "reminders/people", "whom a reminder can be about"),
      get("following", "following"),
      get("hosting/followers", "hosting/followers"),
      get("hosting/insights", "hosting/insights"),
      // The next cards of the home feed, asked for a video nobody has: an empty list, whoever asks.
      get("feed", `feed?ids=${randomUUID()}`, "the feed's next cards"),
      get("conversations", "conversations"),
      get("conversations/count", "conversations/count"),
      get("messages", "messages", "Connect's own messages"),
      get("conversations/[id]", `conversations/${conversation.id}`, "the conversation"),
      get("account", "account"),
      get("account/language", "account/language", "the languages to choose from"),
      get("account/delete", "account/delete", "deleting the account"),
    ];
    const EARNINGS = "Maya: hosting/earnings";
    const DELETING = "Maya: deleting the account";

    /** One answer as it is kept: its status, and what it said. A picture is kept as its kind and the mark of its bytes. */
    type Kept = { status: number; body: unknown; picture: boolean };
    type Reading = Map<string, Kept>;
    /** Asks every example as each of the three, one after the other. */
    async function readAll(): Promise<Reading> {
      await db.delete(schema.rateLimit);
      const reading: Reading = new Map();
      for (const example of examples) {
        for (const [name, who] of people) {
          const { path, body } = example.ask(who);
          const reply = await asApp(path, { jar: who.jar, body });
          const picture = String(reply.headers["content-type"] ?? "").startsWith("image/");
          reading.set(`${name}: ${example.label}`, { status: reply.status, picture, body: picture ? { kind: reply.headers["content-type"], bytes: reply.bytes.length, mark: createHash("sha256").update(reply.bytes).digest("hex") } : (reply.json ?? reply.text) });
        }
      }
      return reading;
    }
    /** What differs between two readings, as "who: what > where". Only the places named in MOVES are left out. */
    function compare(first: Reading, later: Reading): string[] {
      return [...first].flatMap(([key, kept]) => {
        const again = later.get(key);
        if (!again) return [`${key} > (not asked again)`];
        if (again.status !== kept.status) return [`${key} > the status went from ${kept.status} to ${again.status}`];
        return differences(kept.body, again.body).map((path) => `${key} > ${path}`).filter((place) => !moveOf(place));
      });
    }
    /**
     * The named places that hold a number made afresh: wherever one of them holds something, in either reading, it
     * must be a number of that shape. Gives back the places where it is not.
     */
    function badNumbers(first: Reading, later: Reading): string[] {
      return [...first].flatMap(([key, kept]) =>
        differences(kept.body, later.get(key)?.body)
          .map((path) => `${key} > ${path}`)
          .filter((place) => moveOf(place)?.kind === "number")
          .filter((place) => [kept.body, later.get(key)?.body].some((body) => typeof at(body, place.split(" > ")[1]) !== "string" || !UUID.test(at(body, place.split(" > ")[1]) as string))),
      );
    }

    // ------------------------------------------------------------------------
    console.log("\n2. The first reading: everything the app can read, as Maya, as Ben and as Fay");
    const listed = APP_OPERATIONS.filter((operation) => operation.does === "read").map(operationName);
    const asked = new Set(examples.map((example) => example.operation));
    check("this script has an example for every read of the list, and for nothing that is not on it", listed.every((one) => asked.has(one)) && [...asked].every((one) => listed.includes(one)), [...listed.filter((one) => !asked.has(one)), ...[...asked].filter((one) => !listed.includes(one))]);
    check(`(the list holds ${APP_OPERATIONS.length} operations: ${listed.length} that read, ${APP_OPERATIONS.length - listed.length} that change something and are not sent here)`, listed.length > 0);
    const first = await readAll();
    check("(what is read holds Maya's text post: this script asks as today's copy of the app, which is sent text posts)", [...first].some(([, kept]) => JSON.stringify(kept.body ?? "").includes(MAYA_WROTE)), `as version ${APP_VERSION}`);
    for (const operation of listed) {
      const mine = examples.filter((example) => example.operation === operation);
      // The reader the list names for this very operation: a picture counts only where the list says "picture",
      // and everywhere else only fields that the named reader takes.
      const wantsPicture = APP_OPERATIONS.find((one) => operationName(one) === operation)?.reader === "picture";
      const real: string[] = [];
      const told: string[] = [];
      for (const example of mine) {
        for (const [name] of people) {
          const kept = first.get(`${name}: ${example.label}`)!;
          const whole = kept.status === 200 && (wantsPicture ? kept.picture && (kept.body as { kind?: string }).kind === "image/jpeg" && ((kept.body as { bytes?: number }).bytes ?? 0) > 0 : !kept.picture && readers.get(operation)?.(kept.body) === true);
          if (whole) real.push(name);
          told.push(`${name} ${kept.status}${kept.status === 200 && !whole ? " (the app's reader does not take it)" : ""}`);
        }
      }
      check(`${operation}: answered for real, with an answer the app's reader takes${real.length ? ` (${[...new Set(real)].join(", ")})` : ""}`, real.length > 0, told.join(", "));
    }
    const notRead = [...first].filter(([, kept]) => kept.status === 200 && !kept.picture && !isThing(kept.body));
    check("every full answer is one the app can read as fields", notRead.length === 0, notRead.map(([key]) => key));
    // Ben's own sentence is in the conversation, as he wrote it. (It has the word "tip" in it, and that is his business.)
    check("Ben's own words are in the conversation, for him and for Maya", [`Ben: the conversation`, `Maya: the conversation`].every((key) => JSON.stringify(first.get(key)?.body ?? "").includes(BEN_WROTE)));

    // ------------------------------------------------------------------------
    console.log("\n3. The same again, with nothing in between: only the named places may differ by themselves");
    const control = await readAll();
    const byThemselves = compare(first, control);
    check("two readings with nothing in between are the same, but for the places named at the top of this script (the server's clock, open times, numbers made afresh)", byThemselves.length === 0, byThemselves);
    check("a number made afresh keeps its shape", badNumbers(first, control).length === 0, badNumbers(first, control));

    // ------------------------------------------------------------------------
    console.log("\n4. The hidden things happen, and are seen to have happened");
    const noticesBefore = new Map<string, number>();
    for (const [name, who] of people) noticesBefore.set(name, await noticesOf(who));

    // A tip of $5.00 for the call of two days ago, through the website's own steps, paid with a test card.
    const tip = await T.startTip({ customerId: ben.id, callId: tipCall.call.id, amount: "5.00", requestKey: randomUUID(), wordingVersion: TIP_WORDING_VERSION, now: new Date() });
    await S.payNow({ paymentId: tip.paymentId, contributorId: ben.id });
    await stripe().paymentIntents.confirm((await contributionPayment(tip.paymentId)).stripePaymentIntentId!, { payment_method: "pm_card_visa", return_url: RETURN });
    await C.syncPayment(tip.paymentId, new Date());
    await C.takePayment(tip.paymentId, (await contributionPayment(tip.paymentId)).takeAt ?? new Date());

    // Only now does Maya start her project, and suggest an amount so that it takes contributions; Ben starts one of
    // $10.00 a month, the same way as the tip.
    const project = await startProject({ hostId: maya.id, name: PROJECT, description: "Told on the website only.", now: new Date() });
    await changeSuggested({ hostId: maya.id, projectId: project.id, once: [], monthly: ["10"], now: new Date() });
    const monthly = await S.startContribution({ contributorId: ben.id, projectId: project.id, kind: "monthly", amount: "10", requestKey: randomUUID(), agreed: true, wordingVersion: CONTRIBUTION_WORDING_VERSION, now: new Date() });
    await S.payNow({ paymentId: monthly.paymentId, contributorId: ben.id });
    await stripe().paymentIntents.confirm((await contributionPayment(monthly.paymentId)).stripePaymentIntentId!, { payment_method: "pm_card_visa", return_url: RETURN });
    await C.syncPayment(monthly.paymentId, new Date());
    await C.takePayment(monthly.paymentId, (await contributionPayment(monthly.paymentId)).takeAt ?? new Date());

    const paidRows = [await contributionPayment(tip.paymentId), await contributionPayment(monthly.paymentId)];
    check("Ben's tip and his contribution are paid: each was found paid by the website's own step, and its money taken", paidRows.every((row) => row.status === "taken"), paidRows.map((row) => row.status));
    const shares = await db.select().from(schema.payments).where(inArray(schema.payments.contributionPaymentId, [tip.paymentId, monthly.paymentId]));
    const expected = shares.reduce((sum, share) => sum + currentSplit(share).hostShareCents, 0);
    check("each left Maya a share of her own", shares.length === 2 && expected > 0, `${shares.length} share(s), ${expected} cents`);
    check("the emails those steps write are there: Maya is told of the tip, and Ben has his receipt for the contribution", (await emailTo(maya.email, "sent you a tip")) === 1 && (await emailTo(ben.email, "contribution to")) >= 1);

    // Maya writes in her diary; half an hour later (pretended) the helper's own round tells her followers.
    const post = await writePost({ hostId: maya.id, projectId: project.id, text: POST, links: [], now: new Date() });
    const announced = await announcePosts(new Date(Date.now() + (EMAILS.postAfterMinutes + 1) * MINUTE), [post.id]);
    check("the diary post was announced: Fay's email about it is there", announced === 1 && (await emailTo(fay.email, "wrote in their diary")) === 1, `${announced} email(s) written`);

    // ------------------------------------------------------------------------
    console.log("\n5. Silence on the phones, and the second reading, compared with the first field for field");
    for (const [name, who] of people) check(`${name}'s phone was written nothing new`, (await noticesOf(who)) === noticesBefore.get(name), `${noticesBefore.get(name)} before, ${await noticesOf(who)} after`);
    const second = await readAll();
    const changed = compare(first, second);
    // "All time" in the line over her calendar (plans/95) is one sum of everything she has earned, so it is part of
    // "Maya's earnings": it may grow, by exactly Ben's two amounts, and it names neither (looked at below).
    const ALL_TIME = "Maya: home > calendar.allTimeCents";
    const elsewhere = changed.filter((place) => !place.startsWith(`${EARNINGS} > `) && !place.startsWith(`${DELETING} > `) && place !== ALL_TIME);
    check("every answer is what it was: the same fields, numbers, counts, links and refusals (Maya's earnings apart: on her earnings screen, on the screen before deleting, and in the one sum \"All time\" over her calendar)", elsewhere.length === 0, elsewhere);
    const allTime = (reading: typeof first): unknown => (reading.get("Maya: home")?.body as { calendar?: { allTimeCents?: unknown } } | undefined)?.calendar?.allTimeCents;
    const allTimeBefore = allTime(first);
    check("\"All time\" over her calendar grew by exactly Ben's two amounts, as one sum with no name to it (a whole number before and after)", typeof allTimeBefore === "number" && Number.isInteger(allTimeBefore) && allTime(second) === allTimeBefore + expected, `${String(allTimeBefore)} before, ${String(allTime(second))} after, ${expected} expected`);
    // The payer's own card on her list of followers is among what was compared: it must have been there to compare.
    const cardOf = (reading: typeof first) => (reading.get("Maya: hosting/followers")?.body as { people?: Array<{ name?: string; asked?: unknown }> } | undefined)?.people?.find((one) => one.name === benPerson.name);
    check("Ben's card was on Maya's list of followers in both readings, with what stands beside a request of his", Boolean(cardOf(first)?.asked) && JSON.stringify(cardOf(first)) === JSON.stringify(cardOf(second)), JSON.stringify(cardOf(first)));
    check("a number made afresh still has its shape", badNumbers(first, second).length === 0, badNumbers(first, second));
    check("Ben's own words are still there, unchanged", [`Ben: the conversation`, `Maya: the conversation`].every((key) => JSON.stringify(second.get(key)?.body ?? "").includes(BEN_WROTE)));

    // The one difference that is allowed: Maya's earnings. Neither of Ben's two amounts is ready to collect yet. So
    // what is ready must stand exactly as it was, and what is not ready yet must have grown by exactly one line, in
    // exactly these words. A line that also named Ben, or money counted as ready, fails here.
    const earnedBefore = first.get(EARNINGS)?.body as AppEarnings | undefined;
    const earnedAfter = second.get(EARNINGS)?.body as AppEarnings | undefined;
    const moved = changed.filter((place) => place.startsWith(`${EARNINGS} > `)).map((place) => place.split(" > ")[1]);
    const waitingLines = (page: AppEarnings | undefined) => page?.box?.waiting?.lines ?? [];
    const readyBefore = centsIn(flat(earnedBefore?.box?.ready));
    const waitingBefore = centsIn(flat(earnedBefore?.box?.waiting?.words));
    const newLines = waitingLines(earnedAfter).filter((line) => !waitingLines(earnedBefore).some((old) => JSON.stringify(old) === JSON.stringify(line)));
    check("Maya's earnings changed, and only in what is not ready yet", moved.length > 0 && moved.every((path) => /^box\.waiting\b/.test(path)), moved);
    check("what is ready stands exactly as it was, words and amount", JSON.stringify(earnedAfter?.box?.ready) === JSON.stringify(earnedBefore?.box?.ready) && centsIn(flat(earnedAfter?.box?.ready)) === readyBefore, flat(earnedAfter?.box?.ready));
    check(`what is not ready yet says exactly its new total: "Not ready yet: ${money(waitingBefore + expected)}"`, flat(earnedAfter?.box?.waiting?.words) === `Not ready yet: ${money(waitingBefore + expected)}`, flat(earnedAfter?.box?.waiting?.words));
    check(
      `it has exactly one new line, which reads exactly "Other earnings, ${money(expected)}: not ready yet" and opens nothing; every line that was there is still there`,
      newLines.length === 1 && flat(newLines[0].words) === `Other earnings, ${money(expected)}: not ready yet` && newLines[0].callId === null && newLines[0].dispute === null && waitingLines(earnedAfter).length === waitingLines(earnedBefore).length + 1,
      waitingLines(earnedAfter).map((line) => flat(line.words)),
    );
    // The same money is on one more screen: the one before deleting an account says what she has not collected yet,
    // as two true totals (plans/45-phone-apps/19-deleting-your-account.md). Only that sentence, and the way to her
    // earnings that comes with it, may differ there; and the sentence is held to its exact words, each total by itself.
    type Deleting = { earnings?: string | null; toEarnings?: string | null };
    const deletingBefore = first.get(DELETING)?.body as Deleting | undefined;
    const deletingAfter = second.get(DELETING)?.body as Deleting | undefined;
    // (Its second half says what happens to what she leaves, by her payout account as last recorded. The sweep gave
    // Maya an account marked ready, so it is the sentence "sent by itself, less the usual collection charge".)
    const uncollected = (ready: number, waiting: number) => (ready + waiting > 0 ? DELETE_WORDS.earnings(money(ready), money(waiting), true) : null);
    const movedThere = changed.filter((place) => place.startsWith(`${DELETING} > `)).map((place) => place.split(" > ")[1]);
    check("on the screen before deleting, only the sentence about her uncollected earnings changed", movedThere.length > 0 && movedThere.every((path) => path === "earnings" || path === "toEarnings"), movedThere);
    check("before, that sentence said exactly what was ready and what was not (or was not there, with nothing uncollected)", (deletingBefore?.earnings ?? null) === uncollected(readyBefore, waitingBefore), deletingBefore?.earnings);
    check("after, it names the same amount as ready and the new amount as not ready yet, in the website's own sentence and no other word", (deletingAfter?.earnings ?? null) === uncollected(readyBefore, waitingBefore + expected) && deletingAfter?.toEarnings === DELETE_WORDS.toEarnings, deletingAfter?.earnings);

    // What no answer of the second reading may hold, wherever it stands. (People's own words are theirs: the two
    // conversations are looked at without Ben's sentence.)
    const everything = [...second].map(([key, kept]) => [key, JSON.stringify(kept.body ?? "").split(BEN_WROTE).join("")] as const);
    const marks = [PROJECT, POST, `POSTMARK${RUN}`, project.id, post.id, tip.contributionId, tip.paymentId, monthly.contributionId, monthly.paymentId, ...shares.map((share) => share.id)];
    const carrying = everything.filter(([, text]) => marks.some((mark) => text.includes(mark))).map(([key]) => key);
    check("no answer holds the project's name, the post, or the number of the tip, the contribution or their payments", carrying.length === 0, carrying);
    const saying = everything.filter(([key, text]) => {
      // The one allowed word: the yes-or-no "tips" among the switches of the opening answer, exactly that field.
      const cleaned = key.endsWith(": start") ? text.replace(/"tips":(true|false)/, "") : text;
      return FORBIDDEN.test(cleaned);
    });
    check("no answer says \"project\", \"contribut\", \"diary\" or \"tip\" (the switch named \"tips\" in the opening answer apart)", saying.length === 0, saying.map(([key, text]) => `${key}: ${text.match(new RegExp(`.{0,40}(${FORBIDDEN.source}).{0,40}`, "i"))?.[0]}`));
    const opening = second.get("Ben: start")?.body as AppStart | undefined;
    check("that switch is there, a plain no", opening?.switches.tips === false);
    check("the opening answer says that deleting an account is switched on for this run", opening?.switches.accountDeletion === true);

    // ------------------------------------------------------------------------
    console.log("\n6. The website's own tip switch, off and on, while the apps' tip switch is off");
    await setSwitches({ tipsOff: true });
    const whileOff = await readAll();
    check("with tips switched off on the website, every answer is what it was", compare(second, whileOff).length === 0, compare(second, whileOff));
    await setSwitches({ tipsOff: false });
    const whileOn = await readAll();
    check("and with tips switched on again", compare(second, whileOn).length === 0, compare(second, whileOn));
    for (const [name, who] of people) check(`${name}'s phone was still written nothing new`, (await noticesOf(who)) === noticesBefore.get(name));

    // ------------------------------------------------------------------------
    console.log("\nNot played here. Each of these is proven by its own script; the guard is whole only when they are green on the same code:");
    for (const [what, commands] of PROVEN_ELSEWHERE) console.log(`   - ${what}\n${commands.map((command) => `       ${command}`).join("\n")}`);
    console.log("     (Each needs what its own top says: the checking database in DATABASE_URL, and --app=<address> where the app is not on port 3000.)");
    const changes = APP_OPERATIONS.filter((operation) => operation.does === "change");
    console.log(`   - the ${changes.length} operations that change something, each by the script the list names: ${[...new Set(changes.map((operation) => operation.playedBy))].sort().join(", ")}`);
  } finally {
    clearInterval(beating);
    // The founder's switches go back first, whatever becomes of the rest.
    await switchesBack().catch(() => {
      failures++;
      console.log(" FAIL  could not put the founder's switches back as they were");
    });
    // Whatever could not be removed is said, counts as a failure of the check, and the rest is still removed.
    const quietly = async (what: Promise<unknown>) =>
      what.catch((error: Error) => {
        failures++;
        console.log(` FAIL  could not remove something of this run: ${error.message.slice(0, 120)}`);
      });
    // An account of this run that was made but never noted (its confirmation email did not come, say) is removed too.
    for (const lost of await db.select({ id: schema.user.id }).from(schema.user).where(like(schema.user.email, `appsweep-${RUN}-%`))) if (!made.includes(lost.id)) made.push(lost.id);
    const ids = made.length ? made : ["-"];
    await quietly(db.delete(schema.textPosts).where(inArray(schema.textPosts.userId, ids)));
    const some = (rows: string[]) => (rows.length ? rows : [randomUUID()]);
    const callIds = some((await db.select({ id: schema.calls.id }).from(schema.calls).where(or(inArray(schema.calls.hostId, ids), inArray(schema.calls.customerId, ids)))).map((row) => row.id));
    const bookingIds = some((await db.select({ id: schema.bookings.id }).from(schema.bookings).where(or(inArray(schema.bookings.hostId, ids), inArray(schema.bookings.customerId, ids)))).map((row) => row.id));
    const contributionIds = some((await db.select({ id: schema.contributions.id }).from(schema.contributions).where(or(inArray(schema.contributions.hostId, ids), inArray(schema.contributions.contributorId, ids)))).map((row) => row.id));
    const theirPays = await db.select().from(pays).where(inArray(pays.contributionId, contributionIds));
    const cpIds = some(theirPays.map((row) => row.id));
    const membershipIds = some((await db.select({ id: schema.memberships.id }).from(schema.memberships).where(or(inArray(schema.memberships.hostId, ids), inArray(schema.memberships.customerId, ids)))).map((row) => row.id));
    const theirMonths = await db.select().from(months).where(inArray(months.membershipId, membershipIds));
    const monthIds = some(theirMonths.map((row) => row.id));
    const shares = await db.select({ id: schema.payments.id, intent: schema.payments.stripePaymentIntentId, status: schema.payments.status }).from(schema.payments).where(or(inArray(schema.payments.callId, callIds), inArray(schema.payments.contributionPaymentId, cpIds), inArray(schema.payments.monthId, monthIds)));
    const paymentIds = some(shares.map((row) => row.id));
    const projectIds = some((await db.select({ id: schema.projects.id }).from(schema.projects).where(inArray(schema.projects.hostId, ids))).map((row) => row.id));
    const conversationIds = some((await db.select({ id: schema.conversations.id }).from(schema.conversations).where(or(inArray(schema.conversations.hostId, ids), inArray(schema.conversations.customerId, ids)))).map((row) => row.id));
    // Nothing of this run stays held on a test card. (What was taken stays taken, in test money.)
    for (const payment of theirPays) if (payment.stripePaymentIntentId && (payment.status === "to_pay" || payment.status === "held")) await stripe().paymentIntents.cancel(payment.stripePaymentIntentId).catch(() => undefined);
    for (const month of theirMonths) if (month.stripePaymentIntentId && (month.status === "to_pay" || month.status === "held")) await stripe().paymentIntents.cancel(month.stripePaymentIntentId).catch(() => undefined);
    for (const share of shares) if (share.intent && (share.status === "awaiting_payment" || share.status === "held")) await stripe().paymentIntents.cancel(share.intent).catch(() => undefined);
    const steps: Array<() => Promise<unknown>> = [
      () => db.delete(schema.phoneNotices).where(inArray(schema.phoneNotices.userId, ids)),
      () => db.delete(schema.appPhones).where(inArray(schema.appPhones.userId, ids)),
      async () => {
        for (const owed of await db.select({ id: schema.hostDebts.id }).from(schema.hostDebts).where(inArray(schema.hostDebts.hostId, ids))) await db.delete(schema.emailOutbox).where(like(schema.emailOutbox.dedupeKey, `takeback:${owed.id}:%`));
      },
      () => db.delete(schema.hostDebts).where(inArray(schema.hostDebts.hostId, ids)),
      () => db.delete(schema.disputes).where(or(inArray(schema.disputes.hostId, ids), inArray(schema.disputes.customerId, ids))),
      () => db.delete(schema.refunds).where(inArray(schema.refunds.paymentId, paymentIds)),
      () => db.delete(schema.refundRequests).where(inArray(schema.refundRequests.callId, callIds)),
      () => db.delete(schema.membershipRefunds).where(inArray(schema.membershipRefunds.monthId, monthIds)),
      () => db.delete(schema.ledgerEntries).where(or(inArray(schema.ledgerEntries.paymentId, paymentIds), inArray(schema.ledgerEntries.contributionPaymentId, cpIds), inArray(schema.ledgerEntries.monthId, monthIds))),
      () => db.delete(schema.moneyOperations).where(or(inArray(schema.moneyOperations.paymentId, paymentIds), inArray(schema.moneyOperations.contributionPaymentId, cpIds), inArray(schema.moneyOperations.monthId, monthIds))),
      () => db.delete(schema.payments).where(inArray(schema.payments.id, paymentIds)),
      () => db.delete(schema.contributionRefunds).where(inArray(schema.contributionRefunds.contributionPaymentId, cpIds)),
      () => db.delete(pays).where(inArray(pays.id, cpIds)),
      () => db.delete(schema.contributionCards).where(inArray(schema.contributionCards.contributionId, contributionIds)),
      () => db.delete(schema.contributionAgreements).where(inArray(schema.contributionAgreements.contributionId, contributionIds)),
      () => db.delete(schema.contributions).where(inArray(schema.contributions.id, contributionIds)),
      () => db.delete(schema.projectPosts).where(inArray(schema.projectPosts.projectId, projectIds)),
      () => db.delete(schema.projects).where(inArray(schema.projects.id, projectIds)),
      () => db.delete(schema.conversationMessages).where(inArray(schema.conversationMessages.conversationId, conversationIds)),
      () => db.delete(schema.conversations).where(inArray(schema.conversations.id, conversationIds)),
      () => db.delete(schema.follows).where(or(inArray(schema.follows.followerId, ids), inArray(schema.follows.hostId, ids))),
      () => db.delete(schema.busyEntries).where(inArray(schema.busyEntries.bookingId, bookingIds)),
      () => db.delete(schema.bookingCards).where(inArray(schema.bookingCards.bookingId, bookingIds)),
      () => db.delete(schema.bookings).where(inArray(schema.bookings.id, bookingIds)),
      () => db.delete(schema.attendanceEvents).where(inArray(schema.attendanceEvents.callId, callIds)),
      () => db.delete(schema.timeProposals).where(inArray(schema.timeProposals.callId, callIds)),
      () => db.delete(schema.calls).where(inArray(schema.calls.id, callIds)),
      () => db.update(schema.memberships).set({ currentMonthId: null, agreementId: null, offerMonthId: null, fourteenAskedAt: null, fourteenMonthId: null }).where(inArray(schema.memberships.id, membershipIds)),
      () => db.delete(months).where(inArray(months.id, monthIds)),
      () => db.delete(schema.membershipCards).where(inArray(schema.membershipCards.membershipId, membershipIds)),
      () => db.delete(schema.membershipAgreements).where(inArray(schema.membershipAgreements.membershipId, membershipIds)),
      () => db.delete(schema.membershipInvitations).where(inArray(schema.membershipInvitations.membershipId, membershipIds)),
      () => db.delete(schema.memberships).where(inArray(schema.memberships.id, membershipIds)),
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
      () => db.delete(schema.messages).where(inArray(schema.messages.userId, ids)),
      () => db.delete(schema.hostPhotos).where(inArray(schema.hostPhotos.userId, ids)),
      () => db.delete(schema.membershipOffers).where(inArray(schema.membershipOffers.hostId, ids)),
      () => db.delete(schema.weeklyHours).where(inArray(schema.weeklyHours.hostId, ids)),
      () => db.delete(schema.hostCalendars).where(inArray(schema.hostCalendars.userId, ids)),
      () => db.delete(schema.hostSettings).where(inArray(schema.hostSettings.userId, ids)),
      () => db.delete(schema.hostProfiles).where(inArray(schema.hostProfiles.userId, ids)),
      () => db.delete(schema.emailOutbox).where(like(schema.emailOutbox.to, `appsweep-${RUN}-%`)),
      () => db.delete(schema.identityChecks).where(inArray(schema.identityChecks.userId, ids)),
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
  // Only the error's own words: an error from Stripe can carry a whole payment with it, and that must not be printed.
  console.error(error instanceof Error ? `${error.name}: ${error.message}` : "The script stopped on something that is not an error.");
  process.exit(1);
});
