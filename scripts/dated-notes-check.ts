/**
 * Testing tool: a host's notes with a date (plans/69-home-page-in-order.md, part 3). It checks that
 *
 *   - a note shows on its host's calendar on its day, in any time zone, folded ("Note: Sam"), with its text and
 *     "Remove" on a tap, in the calendar and in the List view, wide and phone-sized;
 *   - the customer's own pages, another host's pages and the founder's pages never contain it; the phone app is
 *     sent a note only as its own host (plans/69, part 6; the app's own steps are checked by app-home-check.ts);
 *   - it cannot be written about someone who never asked her; across a block or with the account closed it is
 *     neither shown nor writable; the limits hold (a day today or later, 300 characters, 50 not yet past);
 *   - "Remove" removes it, and another host cannot remove it by its id;
 *   - wiping either person's account deletes it;
 *   - writing, hiding and removing notes writes no email, no message "From Connect" and no phone alert.
 *
 * It makes its own people (four sign up for real, to open pages; the rest are written straight to the database),
 * needs no Stripe, and removes what it made. It empties the attempt limits (it signs people up), so it only runs
 * against a database made for checking (its name must end in "_check"), never the one other work shares. The pages are read from the running app, and the calendar is looked at
 * in a hidden Chrome (CHROME=/path/to/chrome when it is not in the usual place). The founder's pages need the test
 * admin's second login step (npx tsx scripts/secure-test-admin.ts); without it that part fails.
 *
 * Usage: DATABASE_URL=…/something_check npx tsx scripts/dated-notes-check.ts [--app=http://localhost:3000]
 */
import { config } from "dotenv";
config({ path: ".env.local", quiet: true });

import { spawn } from "node:child_process";
import { randomBytes, randomUUID } from "node:crypto";
import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync, statSync } from "node:fs";
import http from "node:http";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { and, count as rows, desc, eq, inArray, like, or, sql } from "drizzle-orm";
import { APP_HEADER, SIGN_IN_HEADER } from "../src/lib/app-door/rules";
import { APP_ORIGIN } from "../src/lib/auth-rules";
import { TERMS_VERSION } from "../src/lib/terms";
import { requireLocalDatabase } from "./local-only";
import { totpCode } from "./totp";

const BASE = process.argv.find((arg) => arg.startsWith("--app="))?.slice("--app=".length).replace(/\/$/, "") ?? "http://localhost:3000";
const CHROME = process.env.CHROME ?? "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";
const RUN = randomUUID().slice(0, 8);
const MINUTE = 60_000;
const DAY = 24 * 60 * MINUTE;
const PORT = 9300 + Math.floor(Math.random() * 600);
const NOT_ASKED = "You can keep a note only about someone who has asked you for a call.";

let failures = 0;
function check(label: string, ok: boolean, detail: unknown = "") {
  const shown = typeof detail === "string" ? detail : JSON.stringify(detail);
  console.log(`${ok ? "  ok  " : " FAIL "} ${label}${!ok && shown ? `  (${shown.slice(0, 400)})` : ""}`);
  if (!ok) failures++;
}
const pause = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));
type Jar = Map<string, string>;
const asCookie = (jar: Jar) => [...jar].map(([name, value]) => `${name}=${value}`).join("; ");

/** One request to the app, the way a browser would send it. Cookies are kept in the jar. Redirects are not followed. */
async function send(path: string, options: { body?: unknown; jar?: Jar } = {}): Promise<{ status: number; text: string }> {
  const headers: Record<string, string> = { origin: BASE };
  if (options.body !== undefined) headers["content-type"] = "application/json";
  if (options.jar?.size) headers.cookie = asCookie(options.jar);
  const response = await fetch(path.startsWith("http") ? path : `${BASE}${path}`, { method: options.body !== undefined ? "POST" : "GET", headers, body: options.body !== undefined ? JSON.stringify(options.body) : undefined, redirect: "manual" });
  for (const cookie of response.headers.getSetCookie()) {
    const [pair] = cookie.split(";");
    const at = pair.indexOf("=");
    options.jar?.set(pair.slice(0, at).trim(), pair.slice(at + 1));
  }
  return { status: response.status, text: await response.text() };
}

/** One request the way the phone app sends it, with nothing added (the usual `fetch` adds a browser's marks, which the app's door refuses). */
function asApp(path: string, options: { body?: unknown; jar?: Jar } = {}): Promise<{ status: number; text: string }> {
  const url = new URL(`${BASE}${path}`);
  const payload = options.body !== undefined ? JSON.stringify(options.body) : undefined;
  const kept = options.jar?.size ? asCookie(options.jar) : null;
  const headers: Record<string, string> = { [APP_HEADER]: "android 1.0.0" };
  if (path.startsWith("/api/app/")) {
    if (kept) headers[SIGN_IN_HEADER] = kept;
  } else {
    headers["expo-origin"] = APP_ORIGIN;
    if (kept) headers.cookie = kept;
  }
  if (payload !== undefined) {
    headers["content-type"] = "application/json";
    headers["content-length"] = String(Buffer.byteLength(payload));
  }
  return new Promise((resolve, reject) => {
    const request = http.request(url, { method: payload !== undefined ? "POST" : "GET", headers }, (response) => {
      const chunks: Buffer[] = [];
      response.on("data", (chunk: Buffer) => chunks.push(chunk));
      response.on("end", () => {
        for (const cookie of response.headers["set-cookie"] ?? []) {
          const [pair] = cookie.split(";");
          const at = pair.indexOf("=");
          options.jar?.set(pair.slice(0, at).trim(), pair.slice(at + 1));
        }
        resolve({ status: response.statusCode ?? 0, text: Buffer.concat(chunks).toString("utf8") });
      });
    });
    request.on("error", reject);
    if (payload !== undefined) request.write(payload);
    request.end();
  });
}

/** Every source file under a folder. */
function filesUnder(folder: string): string[] {
  return readdirSync(folder).flatMap((name) => {
    const path = join(folder, name);
    return statSync(path).isDirectory() ? filesUnder(path) : /\.tsx?$/.test(name) ? [path] : [];
  });
}

async function main() {
  requireLocalDatabase();
  const setting = new URL(process.env.DATABASE_URL ?? "");
  for (const override of ["database", "dbname", "host", "hostaddr", "port", "service"]) {
    if (setting.searchParams.has(override)) throw new Error(`DATABASE_URL must name its database in the address itself, not with "?${override}=".`);
  }
  const { db, schema } = await import("../src/db");
  const [{ name: database }] = (await db.execute(sql`select current_database() as name`)) as unknown as { name: string }[];
  if (!database.endsWith("_check")) throw new Error(`This script empties the attempt limits, so it only runs against a database made for checking (a name ending in "_check"), not "${database}".`);
  const N = await import("../src/lib/people/dated-notes");
  const { NoteError } = await import("../src/lib/people/contacts");
  const { DATED_NOTE, earliestToday } = await import("../src/lib/people/note-rules");
  const { block, unblock } = await import("../src/lib/safety/blocks");
  const closing = await import("../src/lib/profiles/closing");
  const Wiping = await import("../src/lib/profiles/wiping");
  const { removeTestsOf } = await import("../src/lib/connection/tests");
  if ((await send("/login").catch(() => ({ status: 0 }))).status !== 200) throw new Error(`The app is not running at ${BASE}. Start it first.`);

  const notes = schema.hostDatedNotes;
  const now = new Date();
  const made: string[] = [];
  const callIds: string[] = [];
  const profile = mkdtempSync(join(tmpdir(), "dated-notes-check-"));
  // A Chrome of its own, with its own empty profile: no login of anyone's browser is touched.
  const chrome = spawn(CHROME, ["--headless=new", `--remote-debugging-port=${PORT}`, `--user-data-dir=${profile}`, "--no-first-run", "--lang=en-US", "about:blank"], { stdio: "ignore" });

  /** A day so many days from today, by the world's clock. */
  const dayIn = (days: number) => new Date(now.getTime() + days * DAY).toISOString().slice(0, 10);
  const D = dayIn(3);
  const FAR = dayIn(30);
  const words = { maria: `Exam on that day ${RUN}, wish him luck`, nora: `Other host's words ${RUN}`, far: `Far ahead ${RUN}`, past: `Long ago ${RUN}` };

  try {
    await db.delete(schema.rateLimit);
    type Person = { id: string; name: string; email: string; password: string; jar: Jar };
    /** Signs up the way the form does, and opens the link in the confirmation email. */
    const signUp = async (name: string): Promise<Person> => {
      const person: Person = { id: "", name: `${name} Dated ${RUN}`, email: `datednotes-${RUN}-${name.toLowerCase()}@example.test`, password: randomBytes(12).toString("base64url"), jar: new Map() };
      await send("/api/auth/sign-up/email", { body: { name: person.name, email: person.email, password: person.password, callbackURL: "/welcome" } });
      let link = "";
      for (let i = 0; i < 25 && !link; i++) {
        const found = await db.select().from(schema.emailOutbox).where(and(eq(schema.emailOutbox.to, person.email), like(schema.emailOutbox.subject, "%Confirm your email%"))).orderBy(desc(schema.emailOutbox.createdAt));
        link = found[0]?.body.match(/https?:\/\/\S+/)?.[0] ?? "";
        if (!link) await pause(200);
      }
      if (!link) throw new Error(`No confirmation email for ${person.email}`);
      await send(link, { jar: person.jar });
      person.id = (await db.select().from(schema.user).where(eq(schema.user.email, person.email)))[0].id;
      made.push(person.id);
      await db.update(schema.user).set({ adultConfirmedAt: now, termsAcceptedAt: now, termsVersion: TERMS_VERSION, timeZone: "America/New_York" }).where(eq(schema.user.id, person.id));
      return person;
    };
    /** A person who never signs in here, written straight to the database. */
    const person = async (name: string) => {
      const id = `dn-${RUN}-${name.toLowerCase()}`;
      await db.insert(schema.user).values({ id, name: `${name} Dated ${RUN}`, email: `datednotes-${RUN}-${name.toLowerCase()}@example.test`, emailVerified: true, adultConfirmedAt: now, termsAcceptedAt: now, termsVersion: TERMS_VERSION, timeZone: "America/New_York" });
      made.push(id);
      return { id, name: `${name} Dated ${RUN}` };
    };
    const asHost = (userId: string, name: string) => db.insert(schema.hostProfiles).values({ userId, handle: `dn${RUN}${name}`, handleKey: `dn${RUN}${name}`, displayName: `${name} Display`, pricePer15Cents: 0, status: "approved", usConfirmedAt: now });
    /** A call of 30 minutes that took place yesterday, with the request it came from: the two have talked. */
    const talked = async (hostId: string, customerId: string) => {
      const startsAt = new Date(Math.floor((now.getTime() - DAY) / 1000) * 1000);
      const endsAt = new Date(startsAt.getTime() + 30 * MINUTE);
      const [row] = await db.insert(schema.calls).values({ hostId, customerId, startsAt, endsAt, roomName: `datednotes-${randomUUID()}` }).returning();
      callIds.push(row.id);
      await db.insert(schema.bookings).values({ hostId, customerId, startsAt, endsAt, lengthMinutes: 30, breakMinutes: 5, pricePer15Cents: 0, totalCents: 0, freeCancelMinutes: 0, stage: "accepted", requestKey: randomUUID(), requestedAt: startsAt, decidedAt: startsAt, callId: row.id });
      await db.insert(schema.attendanceEvents).values([hostId, customerId].map((id) => ({ provider: "datednotes", providerEventId: randomUUID(), callId: row.id, type: "participant_joined", participantIdentity: id, providerTime: startsAt, payload: "{}" })));
      return row;
    };
    const maria = await signUp("Maria");
    const sam = await signUp("Sam");
    const nora = await signUp("Nora");
    const olga = await signUp("Olga");
    const tess = await person("Tess");
    await asHost(maria.id, "maria");
    await asHost(nora.id, "nora");
    await asHost(olga.id, "olga");
    const call = await talked(maria.id, sam.id);
    await talked(nora.id, sam.id);
    // Olga's only call, with Tess, was cancelled: she has nothing on her calendar.
    const [cancelled] = await db.insert(schema.calls).values({ hostId: olga.id, customerId: tess.id, startsAt: new Date(now.getTime() + DAY), endsAt: new Date(now.getTime() + DAY + 30 * MINUTE), roomName: `datednotes-${randomUUID()}`, cancelledAt: now }).returning();
    callIds.push(cancelled.id);
    await db.insert(schema.bookings).values({ hostId: olga.id, customerId: tess.id, startsAt: cancelled.startsAt, endsAt: cancelled.endsAt, lengthMinutes: 30, breakMinutes: 5, pricePer15Cents: 0, totalCents: 0, freeCancelMinutes: 0, stage: "accepted", requestKey: randomUUID(), requestedAt: now, decidedAt: now, callId: cancelled.id });
    // Maria and Sam each have a phone registered: an alert written for either would have somewhere to go.
    await db.insert(schema.appPhones).values([maria, sam].map((one) => ({ userId: one.id, sessionId: `datednotes-${RUN}`, address: `ExponentPushToken[datednotes-${RUN}-${one.id}]`, platform: "ios" })));
    /** How much waits for this run's people in the three places something could be sent from. */
    const queues = async () => ({
      emails: (await db.select({ n: rows() }).from(schema.emailOutbox).where(like(schema.emailOutbox.to, `datednotes-${RUN}-%`)))[0].n,
      messages: (await db.select({ n: rows() }).from(schema.messages).where(inArray(schema.messages.userId, made)))[0].n,
      alerts: (await db.select({ n: rows() }).from(schema.phoneNotices).where(inArray(schema.phoneNotices.userId, made)))[0].n,
    });
    const queuesBefore = await queues();

    const rowsOf = (hostId: string) => db.select().from(notes).where(eq(notes.hostId, hostId));
    const write = (hostId: string, customerId: string, day: string, text: string, at = new Date()) => N.writeDatedNote({ hostId, customerId, day, text, now: at });
    /** The sentence a write was refused with, or "written". */
    const refusal = async (writing: Promise<void>) => writing.then(() => "written").catch((error: unknown) => (error instanceof NoteError ? error.message : `not a NoteError: ${String(error)}`));
    const page = async (path: string, who: { jar: Jar }) => send(path, { jar: who.jar });

    // ----------------------------------------------------------------------
    console.log("\n1. Writing a note, and who may");
    await write(maria.id, sam.id, D, words.maria);
    const [first] = await rowsOf(maria.id);
    check("Maria writes a note about Sam, who was her customer, for a day: it is stored with that plain day", first?.day === D && first.text === words.maria && first.customerId === sam.id, first);
    check("she cannot write one about someone who never asked her for a call", (await refusal(write(maria.id, tess.id, D, "x"))) === NOT_ASKED);
    check("nor can Sam, her customer, write one about her", (await refusal(write(sam.id, maria.id, D, "x"))) === NOT_ASKED);
    check("a day that is over everywhere in the world is refused", (await refusal(write(maria.id, sam.id, dayIn(-2), "x"))) === "The day of a note must be today or later.");
    check("something that is not a day is refused", (await refusal(write(maria.id, sam.id, "2027-02-31", "x"))) === "Choose the day for this note." && (await refusal(write(maria.id, sam.id, "", "x"))) === "Choose the day for this note.");
    check("a note with no words is refused", (await refusal(write(maria.id, sam.id, D, "  \n "))) === "Write what the note should say.");
    check(`a note of ${DATED_NOTE.max + 1} characters is refused`, (await refusal(write(maria.id, sam.id, D, "a".repeat(DATED_NOTE.max + 1)))) === `A note with a date can be at most ${DATED_NOTE.max} characters.`);
    check("nothing was written by any of these", (await rowsOf(maria.id)).length === 1 && (await rowsOf(sam.id)).length === 0);
    await write(maria.id, sam.id, earliestToday(new Date()), `${"b".repeat(DATED_NOTE.max - 9)} ${RUN}`);
    check(`a note of exactly ${DATED_NOTE.max} characters for today is taken`, (await rowsOf(maria.id)).length === 2);
    await db.delete(notes).where(and(eq(notes.hostId, maria.id), like(notes.text, "bbbb%")));

    console.log("\n2. At most 50 notes that are not yet past");
    // Five notes whose day is long over, which do not count, and notes up to one short of the limit.
    await db.insert(notes).values(Array.from({ length: 5 }, (_, at) => ({ hostId: maria.id, customerId: sam.id, day: `2020-01-0${at + 1}`, text: `${words.past} ${at}` })));
    await db.insert(notes).values(Array.from({ length: DATED_NOTE.most - 2 }, (_, at) => ({ hostId: maria.id, customerId: sam.id, day: dayIn(200), text: `filler ${RUN} ${at}` })));
    check(`with ${DATED_NOTE.most - 1} that are not yet past (and five old ones), one more is taken`, (await refusal(write(maria.id, sam.id, dayIn(200), `filler ${RUN} last`))) === "written");
    check("and the one after it is refused, with nothing written", (await refusal(write(maria.id, sam.id, D, "one too many"))) === `You can keep ${DATED_NOTE.most} notes with a date at a time. Remove one first.` && (await rowsOf(maria.id)).length === DATED_NOTE.most + 5);
    await db.delete(notes).where(and(eq(notes.hostId, maria.id), like(notes.text, `filler ${RUN}%`)));
    check("once some are removed she can write again", (await refusal(write(maria.id, sam.id, FAR, words.far))) === "written");

    // ----------------------------------------------------------------------
    console.log("\n3. Her own pages");
    await write(nora.id, sam.id, D, words.nora);
    const home = await page(`/?day=${D}`, maria);
    check("her home page is sent the note for the days around the day in view", home.status === 200 && home.text.includes(words.maria));
    check("and without a day in the address too, as it is three days ahead", (await page("/", maria)).text.includes(words.maria));
    check("a note 30 days ahead is not sent with these days, and is sent with its own", !home.text.includes(words.far) && (await page(`/?day=${FAR}`, maria)).text.includes(words.far));
    const results = await page(`/calls/${call.id}/results`, maria);
    check("the call's results page has the small form under her notepad, and lists the note", results.status === 200 && results.text.includes(`data-dated-notes="${sam.id}"`) && results.text.includes(words.maria) && results.text.includes('name="day"'));
    const contacts = await page("/contacts", maria);
    check('"People you have talked to" has it too, with the notes that are not yet past', contacts.text.includes(`data-dated-notes="${sam.id}"`) && contacts.text.includes(words.maria) && contacts.text.includes(words.far));
    check("a note whose day is over is not in those lists; it stays on the calendar of its day", !contacts.text.includes(words.past) && !results.text.includes(words.past) && (await page("/?day=2020-01-03", maria)).text.includes(words.past));

    // ----------------------------------------------------------------------
    console.log("\n3b. A host with nothing else on her calendar");
    const calendarOn = (text: string) => text.includes('data-calendar="true"');
    const olgaBefore = await page("/", olga);
    check("Olga's only call was cancelled: her home page has no calendar, and the cancelled call's results page has the form for a note", olgaBefore.status === 200 && !calendarOn(olgaBefore.text) && calendarOn(home.text) && (await page(`/calls/${cancelled.id}/results`, olga)).text.includes(`data-dated-notes="${tess.id}"`));
    const olgaWords = `Olga's far note ${RUN}`;
    await write(olga.id, tess.id, FAR, olgaWords);
    const olgaAfter = await page("/", olga);
    check("she writes a note for a day 30 days ahead: the calendar is drawn, though the note is not among today's days, and its arrows lead to it", calendarOn(olgaAfter.text) && !olgaAfter.text.includes(olgaWords) && (await page(`/?day=${FAR}`, olga)).text.includes(olgaWords));

    console.log("\n4. Nobody else's pages");
    const all = [words.maria, words.far, words.past];
    const lacks = (text: string, what: string[]) => what.every((one) => !text.includes(one));
    const samPages = await Promise.all(["/", `/?day=${D}`, `/?day=${FAR}`, `/calls/${call.id}/results`, "/contacts", "/calls"].map((path) => page(path, sam)));
    check("Sam, whom the notes are about: none of his pages contains a word of one, nor the form", samPages.every((one) => one.status === 200 && lacks(one.text, [...all, words.nora, "data-dated-notes"])), samPages.map((one) => one.status));
    const noraPages = await Promise.all(["/", `/?day=${D}`, "/contacts"].map((path) => page(path, nora)));
    check("Nora, another host of Sam's, sees her own note about him and nothing of Maria's", noraPages.every((one) => one.status === 200 && lacks(one.text, all)) && noraPages[1].text.includes(words.nora) && noraPages[2].text.includes(words.nora));
    check("and Maria sees nothing of Nora's", lacks(home.text + contacts.text + results.text, [words.nora]));
    check("Nora cannot open the results of Maria's call at all", (await page(`/calls/${call.id}/results`, nora)).status === 404);

    // The founder, with the test admin's login.
    const accounts = existsSync("test-accounts.local.md") ? readFileSync("test-accounts.local.md", "utf8").split("\n") : [];
    const adminSecret = accounts.find((line) => line.startsWith("admin TOTP secret:"))?.replace("admin TOTP secret:", "").trim();
    const adminPassword = accounts.find((line) => line.includes("admin@test.local"))?.split("|").map((cell) => cell.trim())[3];
    const admin = { jar: new Map() as Jar };
    if (adminSecret && adminPassword) {
      await send("/api/auth/sign-in/email", { body: { email: "admin@test.local", password: adminPassword }, jar: admin.jar });
      await send("/api/auth/two-factor/verify-totp", { body: { code: totpCode(adminSecret), trustDevice: false }, jar: admin.jar });
    }
    const founderPages = await Promise.all([`/calls/${call.id}/results`, "/admin", "/admin/people", "/admin/reports"].map((path) => page(path, admin)));
    check("the founder opens the call's results and the admin pages, and none contains a word of a note, nor the form", founderPages.every((one) => one.status === 200 && lacks(one.text, [...all, words.nora, "data-dated-notes"])), adminSecret && adminPassword ? founderPages.map((one) => one.status) : "the test admin's second login step is not set up: npx tsx scripts/secure-test-admin.ts");
    await send("/api/auth/sign-out", { body: {}, jar: admin.jar });

    // The phone app: the same person, signed in the app's way.
    const phone = new Map() as Jar;
    const signIn = await asApp("/api/auth/sign-in/email", { body: { email: maria.email, password: maria.password }, jar: phone });
    const appPaths = [`/api/app/home?day=${D}`, "/api/app/contacts", `/api/app/calls/${call.id}/results`];
    const appPages = await Promise.all(appPaths.map((path) => asApp(path, { jar: phone })));
    check("the phone app is sent her notes as Maria, their host (plans/69, part 6): on its home's calendar on that day, among her people and on the call's results; nothing of Nora's", signIn.status === 200 && appPages.every((one) => one.status === 200 && one.text.includes(words.maria) && lacks(one.text, [words.nora])), [signIn.status, ...appPages.map((one) => one.status)]);
    // And as nobody else: Sam, whom the notes are about, and Nora, another host of his, signed in the app's way.
    const asSam = new Map() as Jar;
    const asNora = new Map() as Jar;
    await asApp("/api/auth/sign-in/email", { body: { email: sam.email, password: sam.password }, jar: asSam });
    await asApp("/api/auth/sign-in/email", { body: { email: nora.email, password: nora.password }, jar: asNora });
    const samsApp = await Promise.all(appPaths.map((path) => asApp(path, { jar: asSam })));
    const norasApp = await Promise.all(appPaths.slice(0, 2).map((path) => asApp(path, { jar: asNora })));
    check("the phone app sends Sam no word of a note and no form for one; and Nora, on her home and among her people, only her own note about him", samsApp.every((one) => one.status === 200 && lacks(one.text, [...all, words.nora, '"datedNotes":{'])) && norasApp.every((one) => one.status === 200 && lacks(one.text, all) && one.text.includes(words.nora)), [...samsApp, ...norasApp].map((one) => one.status));

    // In the code: the table is named in three files only, and the notes are read by the website's pages and the phone app's door only.
    const naming = (word: string) => filesUnder("src").filter((file) => readFileSync(file, "utf8").includes(word)).sort();
    check("the table is touched only by its own file and by the wipe of an account", JSON.stringify(naming("hostDatedNotes")) === JSON.stringify(["src/db/schema.ts", "src/lib/people/dated-notes.ts", "src/lib/profiles/wiping.ts"]), naming("hostDatedNotes"));
    const readers = naming('from "@/lib/people/dated-notes"');
    check(
      "its file is read by the home page's gathering, the two pages with the notepad and their actions, and the phone app's door for the same two screens (part 6): no admin page, no email, no notification",
      JSON.stringify(readers) === JSON.stringify(["src/app/calls/[id]/results/page.tsx", "src/app/contacts/actions.ts", "src/app/contacts/page.tsx", "src/lib/app-door/dated-notes.ts", "src/lib/app-door/people.ts", "src/lib/app-door/results.ts", "src/lib/home/gather.ts"]),
      readers,
    );
    // What the gathering holds of them is handed on by the website's home page and the phone app's home; nothing made for the founder, for an email or for a notification names a dated note at all.
    const elsewhere = [...filesUnder("src/app/admin"), ...filesUnder("src/lib/notifications"), ...filesUnder("src/lib/messages"), "src/lib/email.ts"].filter((file) => /dated.?note/i.test(readFileSync(file, "utf8")));
    check("the home page hands them to its calendar, and no file of the founder's pages, of the emails, of the messages or of the phone's notifications names a dated note", readFileSync("src/app/page.tsx", "utf8").includes("notes={datedNotes}") && elsewhere.length === 0, elsewhere);

    // ----------------------------------------------------------------------
    console.log("\n5. Across a block, and with the account closed");
    const shownTo = async () => ({ home: (await page(`/?day=${D}`, maria)).text.includes(words.maria), contacts: (await page("/contacts", maria)).text.includes(words.maria), results: (await page(`/calls/${call.id}/results`, maria)).text.includes(words.maria), days: (await N.datedNotesInDays(maria.id, D, D)).length, coming: (await N.comingDatedNotes(maria.id, [sam.id], new Date())).size });
    const hidden = (seen: Awaited<ReturnType<typeof shownTo>>) => !seen.home && !seen.contacts && !seen.results && seen.days === 0 && seen.coming === 0;
    await block({ blockerId: sam.id, blockedId: maria.id, now: new Date() });
    check("Sam blocks Maria: her note about him is on none of her pages", hidden(await shownTo()), await shownTo());
    check("and she can write no new one", (await refusal(write(maria.id, sam.id, D, "x"))) === NOT_ASKED);
    const stillStored = async () => (await db.select().from(notes).where(eq(notes.id, first.id))).length === 1;
    check('"Remove" from a page she had left open removes nothing: the hidden note is still stored', (await N.removeDatedNote({ hostId: maria.id, id: first.id })) === false && (await stillStored()));
    await unblock(sam.id, maria.id);
    await block({ blockerId: maria.id, blockedId: sam.id, now: new Date() });
    check("the same when she blocks him", hidden(await shownTo()) && (await refusal(write(maria.id, sam.id, D, "x"))) === NOT_ASKED);
    await unblock(maria.id, sam.id);
    const back = await shownTo();
    check("with the block gone it is back: it was kept, only hidden", back.home && back.contacts && back.results && back.days === 1);
    await db.update(schema.user).set({ closedAt: new Date() }).where(eq(schema.user.id, sam.id));
    check("Sam's account closed: the note is on none of her pages, and she can write no new one", hidden(await shownTo()) && (await refusal(write(maria.id, sam.id, D, "x"))) === NOT_ASKED, await shownTo());
    check('and "Remove" removes nothing then either', (await N.removeDatedNote({ hostId: maria.id, id: first.id })) === false && (await stillStored()));
    await db.update(schema.user).set({ closedAt: null }).where(eq(schema.user.id, sam.id));

    // ----------------------------------------------------------------------
    console.log("\n6. Remove");
    const mine = first;
    check("another host cannot remove it by its id", (await N.removeDatedNote({ hostId: nora.id, id: mine.id })) === false && (await db.select().from(notes).where(eq(notes.id, mine.id))).length === 1);
    check("nor can the customer it is about", (await N.removeDatedNote({ hostId: sam.id, id: mine.id })) === false && (await db.select().from(notes).where(eq(notes.id, mine.id))).length === 1);
    check("something that is not an id removes nothing", (await N.removeDatedNote({ hostId: maria.id, id: "not-an-id" })) === false && (await N.removeDatedNote({ hostId: maria.id, id: randomUUID() })) === false);
    const [farNote] = await db.select().from(notes).where(and(eq(notes.hostId, maria.id), eq(notes.day, FAR)));
    check("Maria removes one of hers: it is gone, and her other notes are untouched", (await N.removeDatedNote({ hostId: maria.id, id: farNote.id })) === true && (await db.select().from(notes).where(eq(notes.id, farNote.id))).length === 0 && (await db.select().from(notes).where(eq(notes.id, mine.id))).length === 1);

    // ----------------------------------------------------------------------
    console.log("\n7. In a browser: the calendar, in three time zones");
    let target: { webSocketDebuggerUrl: string } | null = null;
    for (let i = 0; i < 50 && !target; i++) {
      target = await fetch(`http://127.0.0.1:${PORT}/json/new?about:blank`, { method: "PUT" }).then((reply) => reply.json() as Promise<{ webSocketDebuggerUrl: string }>).catch(() => null);
      if (!target) await pause(200);
    }
    if (!target) throw new Error(`Chrome did not start (${CHROME}).`);
    const socket = new WebSocket(target.webSocketDebuggerUrl);
    await new Promise((resolve, reject) => {
      socket.onopen = resolve;
      socket.onerror = reject;
    });
    let sent = 0;
    const waiting = new Map<number, (value: Record<string, unknown>) => void>();
    socket.onmessage = (event) => {
      const message = JSON.parse(String(event.data)) as { id?: number; result?: Record<string, unknown> };
      if (message.id !== undefined) waiting.get(message.id)?.(message.result ?? {});
    };
    const chromeDo = (method: string, params: Record<string, unknown> = {}) =>
      new Promise<Record<string, unknown>>((resolve, reject) => {
        const id = ++sent;
        // A Chrome that has gone answers nothing. Then this gives up, so the tool ends and removes what it made.
        const givenUp = setTimeout(() => {
          waiting.delete(id);
          reject(new Error(`Chrome did not answer "${method}" within 20 seconds.`));
        }, 20_000);
        waiting.set(id, (value) => {
          clearTimeout(givenUp);
          waiting.delete(id);
          resolve(value);
        });
        socket.send(JSON.stringify({ id, method, params }));
      });
    const inPage = async <T>(expression: string) => ((await chromeDo("Runtime.evaluate", { expression, returnByValue: true })).result as { value: T } | undefined)?.value as T;
    const count = (selector: string) => inPage<number>(`document.querySelectorAll(${JSON.stringify(selector)}).length`);
    const textOf = async (selector: string) => (await inPage<string>(`document.querySelector(${JSON.stringify(selector)})?.innerText ?? ""`)) ?? "";
    const tap = async (selector: string) => {
      await inPage(`document.querySelector(${JSON.stringify(selector)}).click()`);
      await pause(300);
    };
    /** Opens a page so many pixels wide, and waits until something is on it. */
    const open = async (width: number, path: string, until = "[data-calendar-days]") => {
      await chromeDo("Emulation.setDeviceMetricsOverride", { width, height: 2600, deviceScaleFactor: 1, mobile: width < 500 });
      await chromeDo("Page.navigate", { url: `${BASE}${path}` });
      for (let i = 0; i < 80; i++) {
        await pause(250);
        if ((await count(until)) > 0) return;
      }
      throw new Error(`"${until}" never appeared on ${path} in the browser.`);
    };
    /**
     * Waits until the page says this sentence as an action's answer, and hands back what the page says: the sentence,
     * or, when it never came, whatever stands there. A page can already carry the answer to the step before (the
     * refusal, then "Remove" on that same page), so "any answer" would be read too early.
     */
    const answered = async (expected: string) => {
      let says = "no answer";
      for (let i = 0; i < 80; i++) {
        await pause(250);
        if ((await inPage<boolean>("location.search.includes('notice=') && document.readyState === 'complete'")) !== true) continue;
        // The page's own notice, a paragraph: the home page's "Share your link" has a status line of its own above it (plans/70).
        says = (await textOf('p[role="status"]')).trim();
        if (says === expected) break;
      }
      return says;
    };
    await chromeDo("Page.enable");
    await chromeDo("Network.enable");
    for (const [name, value] of maria.jar) await chromeDo("Network.setCookie", { name, value, url: BASE });
    const noteIn = (day: string) => `[data-calendar-notes="${day}"] [data-calendar-note="${mine.id}"]`;

    for (const zone of ["Pacific/Kiritimati", "America/New_York", "Pacific/Pago_Pago"]) {
      await chromeDo("Emulation.setTimezoneOverride", { timezoneId: zone });
      await open(1280, `/?day=${D}`);
      const where = await inPage<string>(`[...document.querySelectorAll('[data-calendar-notes]')].filter((cell) => cell.querySelector('[data-calendar-note]')).map((cell) => cell.getAttribute('data-calendar-notes')).join(',')`);
      check(`${zone}: the note is in the row of notes under its own day, and under no other`, (await inPage<string>("Intl.DateTimeFormat().resolvedOptions().timeZone")) === zone && where === D && (await count(noteIn(D))) === 1, where);
    }
    check('the row says only "Note: Sam": the note\'s words are nowhere on the page until she taps it', (await textOf(noteIn(D))).trim() === "Note: Sam" && !(await textOf("body")).includes(words.maria), await textOf(noteIn(D)));
    await tap(noteIn(D));
    const shown = await textOf(`dialog[open][data-calendar-chosen] [data-note-shown="${mine.id}"]`);
    check('tapped, its words appear in a box over the calendar (plans/93-calendar-pop-up.md), with whom it is about and "Remove"', shown.includes(words.maria) && shown.includes(`Note about ${sam.name}`) && shown.includes("Remove"), shown);
    await tap("[data-calendar-close]");
    check("the box closed, they are put away again", (await count("[data-note-shown]")) === 0 && !(await textOf("body")).includes(words.maria));
    await inPage(`[...document.querySelectorAll("button")].find((b) => b.textContent.trim() === "List").click()`);
    await pause(300);
    check("the List view names the note under its day, folded", (await textOf(`[data-calendar-list] ${noteIn(D)}`)).trim() === "Note: Sam" && !(await textOf("body")).includes(words.maria));
    await tap(`[data-calendar-list] ${noteIn(D)}`);
    check('and shows its words and "Remove" on a tap', (await textOf(`[data-calendar-list] [data-note-shown="${mine.id}"]`)).includes(words.maria));
    // Three days are the day asked for and the two after it.
    await open(390, `/?day=${D}`);
    check("phone-sized: three days, the note is under its day, and nothing is wider than the screen", (await inPage<string>("document.querySelector('[data-calendar-columns]').getAttribute('data-calendar-columns')")) === "3" && (await count(noteIn(D))) === 1 && (await inPage<boolean>("document.documentElement.scrollWidth <= window.innerWidth + 1")));

    console.log("\n8. In a browser: the forms");
    const SAVED = "The note was saved. It will show on your calendar on that day.";
    const PAST = "The day of a note must be today or later. Nothing was saved.";
    const REMOVED = "The note was removed.";
    // A paused host can write a note, as she can write her notepad.
    await db.update(schema.user).set({ pausedAt: new Date() }).where(eq(schema.user.id, maria.id));
    const typed = `Typed in the form ${RUN}`;
    const fill = (day: string, text: string) => inPage(`(() => { const form = document.querySelector('[data-dated-notes="${sam.id}"] input[name="day"]').form; form.querySelector('[name="day"]').value = ${JSON.stringify(day)}; form.querySelector('[name="text"]').value = ${JSON.stringify(text)}; form.requestSubmit(); })()`);
    await open(1280, "/contacts", `[data-dated-notes="${sam.id}"]`);
    await fill(dayIn(5), typed);
    const saved = await answered(SAVED);
    const [fromForm] = await db.select().from(notes).where(and(eq(notes.hostId, maria.id), eq(notes.text, typed)));
    check('Maria, paused, writes a note in the form on "People you have talked to": it is stored, and the page says so and lists it', saved === SAVED && fromForm?.day === dayIn(5) && fromForm.customerId === sam.id && (await inPage<string>("location.pathname")) === "/contacts" && (await textOf(`[data-dated-note="${fromForm?.id}"]`)).includes(typed), saved);
    await db.update(schema.user).set({ pausedAt: null }).where(eq(schema.user.id, maria.id));
    await open(1280, `/calls/${call.id}/results`, `[data-dated-notes="${sam.id}"]`);
    await fill("2020-01-01", "A day long ago");
    const refused = await answered(PAST);
    check("on the call's results page, a day in the past is refused with a sentence, on that same page, and nothing is written", refused === PAST && (await inPage<string>("location.pathname")) === `/calls/${call.id}/results` && (await db.select().from(notes).where(eq(notes.text, "A day long ago"))).length === 0, refused);
    await tap(`[data-dated-note="${fromForm?.id}"] button`);
    const removedThere = await answered(REMOVED);
    check('"Remove" beside a note on that page removes it', removedThere === REMOVED && (await db.select().from(notes).where(eq(notes.id, fromForm?.id ?? randomUUID()))).length === 0 && (await count(`[data-dated-note="${fromForm?.id}"]`)) === 0, removedThere);
    await open(1280, `/?day=${D}`);
    await tap(noteIn(D));
    await tap(`[data-note-shown="${mine.id}"] button`);
    const removedHere = await answered(REMOVED);
    check('"Remove" on the calendar removes the note, and comes back to the same days', removedHere === REMOVED && (await db.select().from(notes).where(eq(notes.id, mine.id))).length === 0 && (await inPage<string>("new URLSearchParams(location.search).get('day')")) === D && (await count("[data-calendar-note]")) === 0, removedHere);
    socket.close();

    // Everything above wrote, hid, showed and removed notes, by the functions and by the forms.
    const noteWords = [words.maria, words.nora, words.far, words.past, olgaWords, typed];
    const holding = [
      ...(await db.select({ id: schema.emailOutbox.id }).from(schema.emailOutbox).where(or(...noteWords.flatMap((one) => [like(schema.emailOutbox.body, `%${one}%`), like(schema.emailOutbox.subject, `%${one}%`)])))),
      ...(await db.select({ id: schema.messages.id }).from(schema.messages).where(or(...noteWords.flatMap((one) => [like(schema.messages.body, `%${one}%`), like(schema.messages.subject, `%${one}%`)])))),
    ];
    const queuesAfter = await queues();
    check('none of it wrote an email, a message "From Connect" or a phone alert for anyone here, and no email or message anywhere holds a note\'s words', JSON.stringify(queuesAfter) === JSON.stringify(queuesBefore) && holding.length === 0, { before: queuesBefore, after: queuesAfter, holding: holding.length });

    // ----------------------------------------------------------------------
    console.log("\n9. Wiping an account");
    // Three people who never sign in: Hope hosted Wes and Vic, and keeps a note about each.
    const hope = await person("Hope");
    const wes = await person("Wes");
    const vic = await person("Vic");
    await asHost(hope.id, "hope");
    await talked(hope.id, wes.id);
    await talked(hope.id, vic.id);
    await write(hope.id, wes.id, D, `About Wes ${RUN}`);
    await write(hope.id, vic.id, D, `About Vic ${RUN}`);
    const pretendStripe = { idCheckRemoved: async () => "removed" as const, customerRemoved: async () => true };
    /** The person deletes their account, and the round that removes their details runs as if it were 30 days later. */
    const deleteAndWipe = async (who: { id: string }) => {
      await closing.closeAccount({ userId: who.id, by: who.id, byOwner: true });
      return Wiping.wipe(who.id, new Date(Date.now() + 30 * DAY), pretendStripe);
    };
    const wipedWes = await deleteAndWipe(wes);
    const afterWes = (await rowsOf(hope.id)).map((note) => note.customerId);
    check("the customer's account is wiped: the host's note about him is deleted, and her note about someone else stays", wipedWes !== "not_due" && JSON.stringify(afterWes) === JSON.stringify([vic.id]), [wipedWes, afterWes]);
    const wipedHope = await deleteAndWipe(hope);
    check("the host's account is wiped: her notes are deleted", wipedHope !== "not_due" && (await rowsOf(hope.id)).length === 0, wipedHope);
  } finally {
    chrome.kill();
    const ids = made.length ? made : ["-"];
    const quietly = (work: PromiseLike<unknown>) => Promise.resolve(work).then(() => undefined, (error: Error) => console.log(`  (clean-up: ${error.message.slice(0, 160)})`));
    await quietly(db.delete(notes).where(or(inArray(notes.hostId, ids), inArray(notes.customerId, ids))));
    await quietly(db.delete(schema.blocks).where(or(inArray(schema.blocks.blockerId, ids), inArray(schema.blocks.blockedId, ids))));
    await quietly(db.delete(schema.bookings).where(or(inArray(schema.bookings.hostId, ids), inArray(schema.bookings.customerId, ids))));
    if (callIds.length) await quietly(db.delete(schema.attendanceEvents).where(inArray(schema.attendanceEvents.callId, callIds)));
    if (callIds.length) await quietly(db.delete(schema.calls).where(inArray(schema.calls.id, callIds)));
    await quietly(db.delete(schema.hostProfiles).where(inArray(schema.hostProfiles.userId, ids)));
    await quietly(db.delete(schema.emailOutbox).where(or(like(schema.emailOutbox.to, `datednotes-${RUN}-%`), ...ids.map((id) => eq(schema.emailOutbox.dedupeKey, `${Wiping.LAST_EMAIL_KEY}${id}`)))));
    await quietly(removeTestsOf(ids));
    await quietly(db.delete(schema.user).where(inArray(schema.user.id, ids)));
    await quietly(db.delete(schema.rateLimit));
    await pause(300);
    rmSync(profile, { recursive: true, force: true });
  }

  console.log(failures === 0 ? "\nAll checks passed." : `\n${failures} check(s) FAILED.`);
  process.exit(failures === 0 ? 0 : 1);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
