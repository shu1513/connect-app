/**
 * Testing tool: "Remind me to check in" (plans/158-check-in.md, part 1: the website), and a reminder with words of
 * her own about none, one or several people (plans/159-reminders-on-the-calendar.md, part 1). It checks that
 *
 *   - a host sets a reminder about someone who asked her for a call, "Next week" or "Next month", counted from the
 *     day where she is; a second one takes the place of the first, with a number of its own, so the old number
 *     removes nothing; nobody can set one about someone they never had a call with, and another host cannot remove hers;
 *   - her "People I have talked to" shows the line and the dot on the bell, and her home page shows the row
 *     "Check in with …" from the reminder's day on (by her own time zone), and not before;
 *   - the customer's own pages never contain any of it;
 *   - across a block, or with the customer's account closed, it is on none of her pages, cannot be set and cannot be
 *     removed from a page she left open, and is back when the block is gone;
 *   - in a real browser: the bell, "Next week", "Next month", "Remove", the row's link (which opens his box with her
 *     notes), and "Done", which leaves her on the days she was looking at; nothing is wider than a phone's screen;
 *   - a reminder with her own words and several people: what her home page says, each name leading to that person's
 *     box; the bell takes the place only of a reminder that is the person alone with no words; "Remove" in a
 *     person's box takes only them off a shared one; a block by ONE person on it hides it whole, for everyone on it;
 *   - on her calendar (plans/159, part 2): who may make a reminder, about whom, for which day and how many; the
 *     "+" and two quick presses on a day open the box "Reminder"; "Add a person" lists her past customers; the mark
 *     on the day says a name and never her words; its box, "Remove", the list view, a phone-sized screen; a host
 *     whose only entry is a reminder still has a calendar; a customer has no "+";
 *   - wiping either person's account deletes it, whole, also when other people are on it;
 *   - none of it writes an email, a message "From Connect" or a phone alert.
 *
 * It makes its own people (two sign up for real, to open pages; the rest are written straight to the database),
 * needs no Stripe, and removes what it made. It empties the attempt limits (it signs people up), so it only runs
 * against a database made for checking (its name must end in "_check"), never the one other work shares. The pages
 * are read from the running app, and pressed in a hidden Chrome (CHROME=/path/to/chrome when it is not in the usual place).
 *
 * Usage: DATABASE_URL=…/something_check npx tsx scripts/check-in-check.ts [--app=http://localhost:3000] [--pictures=/a/folder]
 * With `--pictures`, pictures of the calendar's reminder screens are written into that folder.
 */
import { config } from "dotenv";
config({ path: ".env.local", quiet: true });

import { spawn } from "node:child_process";
import { randomBytes, randomUUID } from "node:crypto";
import { mkdtempSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { and, count as rows, desc, eq, inArray, like, or, sql } from "drizzle-orm";
import { CHECK_IN_WORDS, checkInDay, checkInToday, REMINDER } from "../src/lib/home/check-in";
import { dueSaid, REMINDER_ENGLISH } from "../src/lib/home/reminder-words";
import { REMINDER_REFUSALS } from "../src/lib/people/reminder-refusals";
import { say } from "../src/lib/home/say";
import { TERMS_VERSION } from "../src/lib/terms";
import { requireLocalDatabase } from "./local-only";

const BASE = process.argv.find((arg) => arg.startsWith("--app="))?.slice("--app=".length).replace(/\/$/, "") ?? "http://localhost:3000";
const PICTURES = process.argv.find((arg) => arg.startsWith("--pictures="))?.slice("--pictures=".length) ?? null;
const CHROME = process.env.CHROME ?? "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";
const RUN = randomUUID().slice(0, 8);
const MINUTE = 60_000;
const DAY = 24 * 60 * MINUTE;
/** A person's name: marked with this run, or, for pictures, a name as a real person has one. */
const FAMILY: Record<string, string> = { Maria: "Lopez", Sam: "Rivera", Priya: "Shah" };
const called = (name: string) => (PICTURES ? `${name} ${FAMILY[name] ?? "Lee"}` : `${name} Checkin ${RUN}`);
const PORT = 9300 + Math.floor(Math.random() * 600);
const ZONE = "America/New_York";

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
  const C = await import("../src/lib/people/check-ins");
  const { NoteError } = await import("../src/lib/people/contacts");
  const { block, unblock } = await import("../src/lib/safety/blocks");
  const closing = await import("../src/lib/profiles/closing");
  const Wiping = await import("../src/lib/profiles/wiping");
  const { removeTestsOf } = await import("../src/lib/connection/tests");
  if ((await send("/login").catch(() => ({ status: 0 }))).status !== 200) throw new Error(`The app is not running at ${BASE}. Start it first.`);

  const checkIns = schema.checkIns;
  const now = new Date();
  const made: string[] = [];
  const callIds: string[] = [];
  const profile = mkdtempSync(join(tmpdir(), "check-in-check-"));
  // A Chrome of its own, with its own empty profile: no login of anyone's browser is touched.
  const chrome = spawn(CHROME, ["--headless=new", `--remote-debugging-port=${PORT}`, `--user-data-dir=${profile}`, "--no-first-run", "--lang=en-US", "about:blank"], { stdio: "ignore" });

  try {
    await db.delete(schema.rateLimit);
    type Person = { id: string; name: string; email: string; password: string; jar: Jar };
    /** Signs up the way the form does, and opens the link in the confirmation email. */
    const signUp = async (name: string): Promise<Person> => {
      const person: Person = { id: "", name: called(name), email: `checkin-${RUN}-${name.toLowerCase()}@example.test`, password: randomBytes(12).toString("base64url"), jar: new Map() };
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
      await db.update(schema.user).set({ adultConfirmedAt: now, termsAcceptedAt: now, termsVersion: TERMS_VERSION, timeZone: ZONE }).where(eq(schema.user.id, person.id));
      return person;
    };
    /** A person who never signs in here, written straight to the database. */
    const person = async (name: string) => {
      const id = `ci-${RUN}-${name.toLowerCase()}`;
      await db.insert(schema.user).values({ id, name: called(name), email: `checkin-${RUN}-${name.toLowerCase()}@example.test`, emailVerified: true, adultConfirmedAt: now, termsAcceptedAt: now, termsVersion: TERMS_VERSION, timeZone: ZONE });
      made.push(id);
      return { id, name: called(name) };
    };
    // A host with a real price: no call is ever free (the founder).
    const asHost = (userId: string, name: string) => db.insert(schema.hostProfiles).values({ userId, handle: `ci${RUN}${name}`, handleKey: `ci${RUN}${name}`, displayName: `${name} Display`, pricePer15Cents: 2000, status: "approved", usConfirmedAt: now });
    /** A call of 30 minutes that took place yesterday, with the request it came from: the two have talked. */
    const talked = async (hostId: string, customerId: string) => {
      const startsAt = new Date(Math.floor((now.getTime() - DAY) / 1000) * 1000);
      const endsAt = new Date(startsAt.getTime() + 30 * MINUTE);
      const [row] = await db.insert(schema.calls).values({ hostId, customerId, startsAt, endsAt, roomName: `checkin-${randomUUID()}` }).returning();
      callIds.push(row.id);
      await db.insert(schema.bookings).values({ hostId, customerId, startsAt, endsAt, lengthMinutes: 30, breakMinutes: 5, pricePer15Cents: 2000, totalCents: 4000, freeCancelMinutes: 0, stage: "accepted", requestKey: randomUUID(), requestedAt: startsAt, decidedAt: startsAt, callId: row.id });
      await db.insert(schema.attendanceEvents).values([hostId, customerId].map((id) => ({ provider: "checkin", providerEventId: randomUUID(), callId: row.id, type: "participant_joined", participantIdentity: id, providerTime: startsAt, payload: "{}" })));
      return row;
    };
    const maria = await signUp("Maria");
    const sam = await signUp("Sam");
    // Olga signs up here, with the others, before the emails are counted: a host with no call at all, for the calendar's part.
    const olga = await signUp("Olga");
    const nora = await person("Nora");
    const tess = await person("Tess");
    // Dana asked Maria for a call, and Maria said no: the two never talked.
    const dana = await person("Dana");
    const later = new Date(now.getTime() + 3 * DAY);
    await db.insert(schema.bookings).values({ hostId: maria.id, customerId: dana.id, startsAt: later, endsAt: new Date(later.getTime() + 30 * MINUTE), lengthMinutes: 30, breakMinutes: 5, pricePer15Cents: 2000, totalCents: 4000, freeCancelMinutes: 0, stage: "declined", requestKey: randomUUID(), requestedAt: now, decidedAt: now, endedAt: now, endedReason: "declined by the host" });
    await asHost(maria.id, "maria");
    await asHost(nora.id, "nora");
    await talked(maria.id, sam.id);
    await talked(nora.id, sam.id);
    // Maria and Sam each have a phone registered: an alert written for either would have somewhere to go.
    await db.insert(schema.appPhones).values([maria, sam].map((one) => ({ userId: one.id, sessionId: `checkin-${RUN}`, address: `ExponentPushToken[checkin-${RUN}-${one.id}]`, platform: "ios" })));
    /** How much waits for this run's people in the three places something could be sent from. */
    const queues = async () => ({
      emails: (await db.select({ n: rows() }).from(schema.emailOutbox).where(like(schema.emailOutbox.to, `checkin-${RUN}-%`)))[0].n,
      messages: (await db.select({ n: rows() }).from(schema.messages).where(inArray(schema.messages.userId, made)))[0].n,
      alerts: (await db.select({ n: rows() }).from(schema.phoneNotices).where(inArray(schema.phoneNotices.userId, made)))[0].n,
    });
    const queuesBefore = await queues();

    const rowsOf = (hostId: string) => db.select().from(checkIns).where(eq(checkIns.hostId, hostId));
    const today = checkInToday(ZONE, new Date());
    const set = (hostId: string, customerId: string, when: "week" | "month") => C.setCheckIn({ hostId, customerId, when, today, now: new Date() });
    /** "set", or how a setting was refused. */
    const refusal = async (setting: Promise<unknown>) => setting.then(() => "set").catch((error: unknown) => (error instanceof NoteError ? "refused" : `not a NoteError: ${String(error)}`));
    const page = async (path: string, who: { jar: Jar }) => send(path, { jar: who.jar });
    /** Moves her reminder about Sam to a day, as if she had set it then. */
    const moveTo = (day: string) => db.update(checkIns).set({ dueDay: day }).where(eq(checkIns.hostId, maria.id));
    const dayFrom = (day: string, days: number) => new Date(Date.parse(`${day}T12:00:00Z`) + days * DAY).toISOString().slice(0, 10);

    // ----------------------------------------------------------------------
    console.log("\n1. Setting a reminder, and who may");
    const first = await set(maria.id, sam.id, "week");
    check('Maria picks "Next week" for Sam, who was her customer: it is stored for the day seven days from today where she is', first.day === checkInDay("week", today) && first.day === dayFrom(today, 7) && (await rowsOf(maria.id)).length === 1, first);
    const second = await set(maria.id, sam.id, "month");
    const stored = await rowsOf(maria.id);
    check('she picks "Next month": it takes the place of the first, with a number of its own', stored.length === 1 && stored[0].id === second.id && second.id !== first.id && stored[0].dueDay === checkInDay("month", today), stored);
    check("the first one's number, from a page she left open, removes nothing", (await C.removeCheckIn({ hostId: maria.id, id: first.id })) === false && (await rowsOf(maria.id)).length === 1);
    check("she cannot set one about someone who never asked her for a call", (await refusal(set(maria.id, tess.id, "week"))) === "refused");
    check("nor about someone who asked and never had a call with her: there is no box for the reminder to open", (await refusal(set(maria.id, dana.id, "week"))) === "refused" && (await rowsOf(maria.id)).length === 1);
    check("nor can Sam, her customer, set one about her", (await refusal(set(sam.id, maria.id, "week"))) === "refused" && (await rowsOf(sam.id)).length === 0);
    check("another host cannot remove hers by its number, nor can the customer it is about", (await C.removeCheckIn({ hostId: nora.id, id: second.id })) === false && (await C.removeCheckIn({ hostId: sam.id, id: second.id })) === false && (await rowsOf(maria.id)).length === 1);
    check("something that is not a number of one removes nothing", (await C.removeCheckIn({ hostId: maria.id, id: "not-an-id" })) === false && (await C.removeCheckIn({ hostId: maria.id, id: randomUUID() })) === false);
    await set(nora.id, sam.id, "week");
    check("Nora, another host of Sam's, has her own reminder about him", (await rowsOf(nora.id)).length === 1 && (await rowsOf(maria.id)).length === 1);

    // ----------------------------------------------------------------------
    console.log("\n2. Her pages, from the day on");
    const dueWords = CHECK_IN_WORDS.due(sam.name);
    const homeHas = async (who: { jar: Jar }, path = "/") => {
      const home = await page(path, who);
      return home.status === 200 && home.text.includes(`data-check-in-due="${second.id}"`) && home.text.includes(dueWords);
    };
    // Since plans/164-we-talked.md the bell and its line are on the page about that one person.
    const contacts = await page(`/contacts/${sam.id}`, maria);
    check("Sam's page has the line with its day, and the bell says one is set", contacts.status === 200 && contacts.text.includes(`data-check-in="${second.day}"`) && contacts.text.includes('data-check-in-bell="set"') && contacts.text.includes(CHECK_IN_WORDS.set(second.day)), contacts.status);
    check("her home page has no row yet: the day has not come", !(await homeHas(maria)) && !(await page("/", maria)).text.includes("data-check-ins"));
    await moveTo(dayFrom(today, 1));
    check("nor the day before it", !(await homeHas(maria)));
    await moveTo(today);
    check('on the day, her home page has the row "Check in with Sam", with the way to his box and "Done"', (await homeHas(maria)) && (await page("/", maria)).text.includes(`href="/contacts/${sam.id}"`));
    await moveTo(dayFrom(today, -9));
    check("it stays on the days after, until she presses Done", (await homeHas(maria)) && (await homeHas(maria, `/?day=${dayFrom(today, 40)}`)));
    // "Today" is the day where she is. Kiritimati's day is always at least one ahead of Pago Pago's.
    const farEast = checkInToday("Pacific/Kiritimati", new Date());
    await moveTo(farEast);
    await db.update(schema.user).set({ timeZone: "Pacific/Pago_Pago" }).where(eq(schema.user.id, maria.id));
    const early = await homeHas(maria);
    await db.update(schema.user).set({ timeZone: "Pacific/Kiritimati" }).where(eq(schema.user.id, maria.id));
    const onTime = await homeHas(maria);
    await db.update(schema.user).set({ timeZone: ZONE }).where(eq(schema.user.id, maria.id));
    check("the day is counted where she is: not yet in Pago Pago, already in Kiritimati", !early && onTime, { early, onTime });
    await moveTo(today);

    console.log("\n3. Nobody else's pages");
    // (Since plans/171, piece 3s, every Home page carries the calendar's sentences for the browser, among them the
    // empty form "Reminder: {mark}, {day}": a blank is no reminder, a filled one would be.)
    const lacks = (text: string) => !text.includes("Check in with") && !text.includes("data-check-in=") && !text.includes("data-check-in-due") && !text.includes('data-check-in-bell="set"') && !/Reminder: (?!\{)/.test(text);
    const samPages = await Promise.all(["/", "/contacts", "/calls"].map((path) => page(path, sam)));
    check("Sam, whom two hosts have a reminder about: none of his pages contains a word of one", samPages.every((one) => one.status === 200 && lacks(one.text)), samPages.map((one) => one.status));
    const naming = (word: string) => filesUnder("src").filter((file) => readFileSync(file, "utf8").includes(word)).sort();
    check("the table is touched only by its own file, by the helper's job that tells her phone (part 2) and by the wipe of an account", JSON.stringify(naming("schema.checkIns").concat(naming("s.checkIns"))) === JSON.stringify(["src/lib/notifications/check-in-notices.ts", "src/lib/people/check-ins.ts", "src/lib/profiles/wiping.ts"]), naming("checkIns"));
    const linkers = naming("schema.checkInPeople").concat(naming("s.checkInPeople"));
    check("the people on a reminder are touched only by its own file and by the wipe of an account", JSON.stringify(linkers) === JSON.stringify(["src/lib/people/check-ins.ts", "src/lib/profiles/wiping.ts"]), linkers);
    // A unit test is no reader a person meets: the test of a host's refusals (plans/171, piece 3a) names the file too.
    const readers = naming('from "@/lib/people/check-ins"').filter((file) => !file.endsWith(".test.ts"));
    check(
      "its file is read by the people page, its actions and the home page's gathering, for the apps by the people list, its steps, the helper's job and the look at her own notification (part 2), and by the row \"Haven't called lately\" (part 3): no admin page, no email",
      JSON.stringify(readers) === JSON.stringify(["src/app/api/app/contacts/[key]/[step]/route.ts", "src/app/api/app/reminders/[step]/route.ts", "src/app/contacts/[id]/page.tsx", "src/app/contacts/actions.ts", "src/lib/app-door/people.ts", "src/lib/home/gather.ts", "src/lib/notifications/check-in-notices.ts", "src/lib/notifications/phone-notices.ts", "src/lib/people/not-lately.ts"]),
      readers,
    );

    // ----------------------------------------------------------------------
    console.log("\n4. Across a block, and with the account closed");
    const shownTo = async () => ({ home: await homeHas(maria), people: (await page(`/contacts/${sam.id}`, maria)).text.includes("data-check-in="), due: (await C.dueCheckIns(maria.id, today)).length, about: (await C.checkInsAbout(maria.id, [sam.id])).size });
    const hidden = (seen: Awaited<ReturnType<typeof shownTo>>) => !seen.home && !seen.people && seen.due === 0 && seen.about === 0;
    const before = await shownTo();
    check("before any block it is on her home page and in his box", before.home && before.people && before.due === 1 && before.about === 1, before);
    await block({ blockerId: sam.id, blockedId: maria.id, now: new Date() });
    check("Sam blocks Maria: her reminder about him is on none of her pages", hidden(await shownTo()), await shownTo());
    check("and she can set no new one", (await refusal(set(maria.id, sam.id, "week"))) === "refused");
    check('"Done" or "Remove" from a page she had left open removes nothing: the hidden reminder is still stored', (await C.removeCheckIn({ hostId: maria.id, id: second.id })) === false && (await rowsOf(maria.id)).length === 1);
    await unblock(sam.id, maria.id);
    await block({ blockerId: maria.id, blockedId: sam.id, now: new Date() });
    check("the same when she blocks him", hidden(await shownTo()) && (await refusal(set(maria.id, sam.id, "week"))) === "refused");
    await unblock(maria.id, sam.id);
    const back = await shownTo();
    check("with the block gone it is back: it was kept, only hidden", back.home && back.people && back.due === 1, back);
    await db.update(schema.user).set({ closedAt: new Date() }).where(eq(schema.user.id, sam.id));
    check("Sam's account closed: the reminder is on none of her pages, and she can set no new one or remove this one", hidden(await shownTo()) && (await refusal(set(maria.id, sam.id, "week"))) === "refused" && (await C.removeCheckIn({ hostId: maria.id, id: second.id })) === false, await shownTo());
    await db.update(schema.user).set({ closedAt: null }).where(eq(schema.user.id, sam.id));
    check("the reminder was stored all the while", (await rowsOf(maria.id)).length === 1 && (await rowsOf(maria.id))[0].id === second.id);

    // ----------------------------------------------------------------------
    console.log("\n5. In a browser: the bell, the two choices, Remove");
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
    /** Waits until something is so in the page; false when it never is. */
    const until = async (expression: string, tries = 60) => {
      for (let i = 0; i < tries; i++) {
        if ((await inPage<boolean>(expression)) === true) return true;
        await pause(250);
      }
      return false;
    };
    /** Opens a page so many pixels wide, and waits until something is on it. */
    const open = async (width: number, path: string, selector: string) => {
      await chromeDo("Emulation.setDeviceMetricsOverride", { width, height: 2000, deviceScaleFactor: 1, mobile: width < 500 });
      await chromeDo("Page.navigate", { url: `${BASE}${path}` });
      if (!(await until(`document.readyState === "complete" && document.querySelectorAll(${JSON.stringify(selector)}).length > 0`, 80))) throw new Error(`"${selector}" never appeared on ${path} in the browser.`);
      // The page's buttons answer only once the page has woken up.
      await pause(1500);
    };
    await chromeDo("Page.enable");
    await chromeDo("Network.enable");
    for (const [name, value] of maria.jar) await chromeDo("Network.setCookie", { name, value, url: BASE });
    const box = `[data-person="${sam.id}"]`;
    const samsPage = `/contacts/${sam.id}`;
    /** Presses the button with these words inside Sam's box. */
    const press = (words: string) => inPage(`[...document.querySelectorAll(${JSON.stringify(`${box} button`)})].find((b) => b.textContent.trim() === ${JSON.stringify(words)}).click()`);
    const stateOfBell = () => inPage<string>(`document.querySelector(${JSON.stringify(`${box} [data-check-in-bell]`)})?.getAttribute("data-check-in-bell") ?? "none"`);
    const lineIs = (day: string | null) => (day === null ? `document.querySelectorAll(${JSON.stringify(`${box} [data-check-in]`)}).length === 0` : `document.querySelector(${JSON.stringify(`${box} [data-check-in]`)})?.getAttribute("data-check-in") === ${JSON.stringify(day)}`);

    await db.delete(checkIns).where(eq(checkIns.hostId, maria.id));
    await open(1280, samsPage, `${box} [data-check-in-bell]`);
    check("with none set, his box has the bell without its dot, no line and no choices", (await stateOfBell()) === "empty" && (await count(`${box} [data-check-in]`)) === 0 && (await count(`${box} [data-check-in-choices]`)) === 0);
    check('the bell stands in the row of "Message", right of it, and is as tall as it', (await inPage<boolean>(`(() => { const bell = document.querySelector(${JSON.stringify(`${box} [data-check-in-bell]`)}).getBoundingClientRect(); const message = document.querySelector(${JSON.stringify(`${box} [data-write-to] button`)}).getBoundingClientRect(); return Math.abs(bell.top - message.top) < 1 && bell.height === message.height && bell.width === bell.height && bell.left > message.right; })()`)) === true);
    await inPage(`document.querySelector(${JSON.stringify(`${box} [data-check-in-bell]`)}).click()`);
    check('a press on the bell opens "Next week" and "Next month", and nothing else', (await until(`document.querySelectorAll(${JSON.stringify(`${box} [data-check-in-choices] button`)}).length === 2`)) && (await textOf(`${box} [data-check-in-choices]`)).replace(/\s+/g, " ").trim() === `${CHECK_IN_WORDS.week} ${CHECK_IN_WORDS.month}`, await textOf(`${box} [data-check-in-choices]`));
    await press(CHECK_IN_WORDS.week);
    const weekDay = checkInDay("week", checkInToday(ZONE, new Date()));
    const afterWeek = await until(lineIs(weekDay));
    check('"Next week": the box says "Reminder: …" with that day and "Remove", the bell has its dot, the choices are put away, and it is stored', afterWeek && (await textOf(`${box} [data-check-in]`)).replace(/\s+/g, " ").trim() === `${CHECK_IN_WORDS.set(weekDay)} ${CHECK_IN_WORDS.remove}` && (await stateOfBell()) === "set" && (await count(`${box} [data-check-in-choices]`)) === 0 && (await rowsOf(maria.id))[0]?.dueDay === weekDay, await textOf(`${box} [data-check-in]`));
    await inPage(`document.querySelector(${JSON.stringify(`${box} [data-check-in-bell]`)}).click()`);
    await until(`document.querySelectorAll(${JSON.stringify(`${box} [data-check-in-choices] button`)}).length === 2`);
    await press(CHECK_IN_WORDS.month);
    const monthDay = checkInDay("month", checkInToday(ZONE, new Date()));
    check('the bell again, "Next month": the line changes to that day, and one reminder is stored', (await until(lineIs(monthDay))) && (await rowsOf(maria.id)).length === 1 && (await rowsOf(maria.id))[0].dueDay === monthDay, await rowsOf(maria.id));
    // The box is now an old one: she sets "Next week" afresh somewhere else, and presses "Remove" here.
    const afresh = await set(maria.id, sam.id, "week");
    await press(CHECK_IN_WORDS.remove);
    check('"Remove" in a box that is out of date removes nothing, and the box then shows the reminder she has', (await until(lineIs(afresh.day))) && (await stateOfBell()) === "set" && (await rowsOf(maria.id))[0]?.id === afresh.id, await rowsOf(maria.id));
    await press(CHECK_IN_WORDS.remove);
    check('"Remove": the line is gone, the bell has no dot, and nothing is stored', (await until(lineIs(null))) && (await stateOfBell()) === "empty" && (await rowsOf(maria.id)).length === 0);
    await open(390, samsPage, `${box} [data-check-in-bell]`);
    await inPage(`document.querySelector(${JSON.stringify(`${box} [data-check-in-bell]`)}).click()`);
    await until(`document.querySelectorAll(${JSON.stringify(`${box} [data-check-in-choices] button`)}).length === 2`);
    await press(CHECK_IN_WORDS.week);
    check("phone-sized: the same, and nothing is wider than the screen", (await until(lineIs(weekDay))) && (await inPage<boolean>("document.documentElement.scrollWidth <= window.innerWidth")) === true);

    console.log("\n6. In a browser: the row on her home page, and Done");
    await moveTo(today);
    const noteWords = `Ask how the exam went ${RUN}`;
    await db.insert(schema.hostNotes).values({ hostId: maria.id, customerId: sam.id, text: noteWords });
    const [due] = await rowsOf(maria.id);
    const farDay = dayFrom(today, 40);
    await open(1280, `/?day=${farDay}`, `[data-check-in-due="${due.id}"]`);
    check("the row starts with the bell her calendar marks a reminder with, drawn only: it adds no words (the founder, 23 December 2026)", await inPage<boolean>(`(() => { const row = document.querySelector('[data-check-in-due="${due.id}"]'); const bell = row.querySelector("[data-check-in-bell] svg"); return Boolean(bell) && row.firstElementChild === bell.parentElement && bell.getAttribute("aria-hidden") === "true"; })()`));
    check('her home page has the row, yellow, with the words and "Done"', (await textOf(`[data-check-in-due="${due.id}"]`)).replace(/\s+/g, " ").trim() === `${dueWords} ${CHECK_IN_WORDS.done}` && (await inPage<string>(`getComputedStyle(document.querySelector('[data-check-in-due]')).backgroundColor`)) === "rgb(254, 249, 195)", await textOf(`[data-check-in-due="${due.id}"]`));
    await open(390, "/", `[data-check-in-due="${due.id}"]`);
    check("phone-sized: the row is there, and nothing is wider than the screen", (await inPage<boolean>("document.documentElement.scrollWidth <= window.innerWidth")) === true);
    await inPage(`document.querySelector('[data-check-in-due="${due.id}"] a').click()`);
    const lasting = `${box} [data-note-page]:not([data-call-note]) textarea`;
    const there = await until(`location.pathname === ${JSON.stringify(samsPage)} && document.querySelectorAll(${JSON.stringify(lasting)}).length === 1`);
    check(
      "a press on the words opens Sam's page with her note about him open and \"Message\" over it",
      there &&
        (await inPage<string>(`document.querySelector(${JSON.stringify(lasting)}).value`)) === noteWords &&
        (await textOf(`${box} [data-write-to] button`)).trim() === "Message" &&
        (await count(`${box} [data-check-in="${today}"]`)) === 1,
      await inPage<string>("location.href"),
    );
    await open(1280, `/?day=${farDay}`, `[data-check-in-due="${due.id}"]`);
    await inPage(`[...document.querySelectorAll('[data-check-in-due="${due.id}"] button')].find((b) => b.textContent.trim() === ${JSON.stringify(CHECK_IN_WORDS.done)}).click()`);
    const gone = await until(`document.querySelectorAll("[data-check-in-due]").length === 0`);
    check('"Done": the row is gone, nothing is stored, and she is still on the days she was looking at', gone && (await rowsOf(maria.id)).length === 0 && (await inPage<string>("location.pathname + location.search")) === `/?day=${farDay}`, await inPage<string>("location.href"));

    // ----------------------------------------------------------------------
    console.log("\n7. Words of her own, and several people (plans/159, part 1)");
    const priya = await person("Priya");
    await talked(maria.id, priya.id);
    /** A reminder as her calendar will write one (part 2): a day, her words (or none), and the people it is about. */
    const remind = async (hostId: string, day: string, text: string, customerIds: string[]) => {
      const [row] = await db.insert(checkIns).values({ hostId, dueDay: day, text }).returning();
      if (customerIds.length) await db.insert(schema.checkInPeople).values(customerIds.map((customerId) => ({ checkInId: row.id, customerId })));
      return row.id;
    };
    const peopleOn = async (id: string) => (await db.select().from(schema.checkInPeople).where(eq(schema.checkInPeople.checkInId, id))).map((one) => one.customerId).sort();
    const recipe = PICTURES ? "Send the recipe" : `Send the recipe ${RUN}`;
    const paper = `Order paper ${RUN}`;
    const sharedId = await remind(maria.id, today, recipe, [sam.id, priya.id]);
    const plainId = await remind(maria.id, today, "", [sam.id, priya.id]);
    const aloneId = await remind(maria.id, today, paper, []);
    // A row as code of before this part writes it while the part goes out: the old column, nobody linked. And one with nothing at all.
    const [oldShape] = await db.insert(checkIns).values({ hostId: maria.id, customerId: sam.id, dueDay: today }).returning();
    const [blank] = await db.insert(checkIns).values({ hostId: maria.id, dueDay: today }).returning();
    const dueNow = await C.dueCheckIns(maria.id, today);
    check(
      "her home page is handed each whole: her words, and the people by their own names; a row with neither words nor people is not one",
      dueNow.length === 4 && JSON.stringify(dueNow[0]) === JSON.stringify({ id: sharedId, day: today, text: recipe, people: [{ id: priya.id, name: priya.name }, { id: sam.id, name: sam.name }] }) && dueNow[2].id === aloneId && dueNow[2].people.length === 0,
      dueNow,
    );
    check("a row in the old shape is read as what it is: a reminder about Sam alone", JSON.stringify(dueNow[3]) === JSON.stringify({ id: oldShape.id, day: today, text: "", people: [{ id: sam.id, name: sam.name }] }), dueNow[3]);
    await db.delete(checkIns).where(eq(checkIns.id, blank.id));
    await block({ blockerId: sam.id, blockedId: maria.id, now: new Date() });
    check("and it is held by Sam's block like any other: hidden, and not removable by its number", !(await C.dueCheckIns(maria.id, today)).some((one) => one.id === oldShape.id) && (await C.removeCheckIn({ hostId: maria.id, id: oldShape.id })) === false && (await rowsOf(maria.id)).some((one) => one.id === oldShape.id));
    await unblock(sam.id, maria.id);
    const rowWords = async (id: string) => (await textOf(`[data-check-in-due="${id}"]`)).replace(/\s+/g, " ").trim();
    await open(1280, "/", `[data-check-in-due="${sharedId}"]`);
    check("with her words and two people, the row says her words, then the names, then Done", (await rowWords(sharedId)) === `${recipe} ${priya.name}, ${sam.name} ${CHECK_IN_WORDS.done}`, await rowWords(sharedId));
    check('with no words and two people, it says "Check in with Priya and Sam"', (await rowWords(plainId)) === `${dueSaid(REMINDER_ENGLISH, [priya.name, sam.name])} ${CHECK_IN_WORDS.done}`, await rowWords(plainId));
    check("with her words and nobody, it says her words, and there is nothing to open", (await rowWords(aloneId)) === `${paper} ${CHECK_IN_WORDS.done}` && (await count(`[data-check-in-due="${aloneId}"] a`)) === 0, await rowWords(aloneId));
    await open(390, "/", `[data-check-in-due="${sharedId}"]`);
    check("phone-sized: the rows are there, and nothing is wider than the screen", (await inPage<boolean>("document.documentElement.scrollWidth <= window.innerWidth")) === true);
    await inPage(`[...document.querySelectorAll('[data-check-in-due="${sharedId}"] a')].find((a) => a.textContent.trim() === ${JSON.stringify(priya.name)}).click()`);
    check("a press on a name opens that person's box, with her note about them open", await until(`location.pathname === ${JSON.stringify(`/contacts/${priya.id}`)} && document.querySelectorAll("[data-note-page]:not([data-call-note]) textarea").length === 1`), await inPage<string>("location.href"));
    const samSees = await Promise.all(["/", "/contacts", "/calls"].map((path) => page(path, sam)));
    check("Sam's pages contain none of it", samSees.every((one) => one.status === 200 && lacks(one.text) && !one.text.includes(recipe)), samSees.map((one) => one.status));

    const nearest = await C.checkInsAbout(maria.id, [sam.id, priya.id, tess.id]);
    check("each person's box shows the nearest reminder they are on; someone on none has none", nearest.size === 2 && nearest.get(sam.id)?.id === sharedId && nearest.get(priya.id)?.id === sharedId, [...nearest]);
    const belled = await set(maria.id, sam.id, "week");
    const rowsAfterWeek = await rowsOf(maria.id);
    check('the bell, "Next week", for Sam: it takes the place of the row in the old shape, and of no other; his box still shows the nearer one', belled.id === sharedId && rowsAfterWeek.length === 4 && !rowsAfterWeek.some((one) => one.id === oldShape.id) && JSON.stringify(await peopleOn(sharedId)) === JSON.stringify([priya.id, sam.id].sort()), belled);
    await set(maria.id, sam.id, "month");
    const afterMonth = await rowsOf(maria.id);
    const bellRow = afterMonth.find((one) => ![sharedId, plainId, aloneId].includes(one.id));
    check('the bell again, "Next month": it takes the place of the one the bell made, and of no other', afterMonth.length === 4 && bellRow?.dueDay === checkInDay("month", today) && bellRow.text === "", afterMonth.map((one) => [one.dueDay, one.text]));
    const off = (id: string, customerId: string, hostId = maria.id) => C.takeOffCheckIn({ hostId, id, customerId });
    check("nobody who is not on a reminder can be taken off it, and another host cannot", (await off(sharedId, tess.id)) === false && (await off(sharedId, sam.id, nora.id)) === false && (await peopleOn(sharedId)).length === 2);
    check('"Remove" in Sam\'s box takes only Sam off the shared one: it stays for Priya', (await off(sharedId, sam.id)) === true && JSON.stringify(await peopleOn(sharedId)) === JSON.stringify([priya.id]) && (await rowsOf(maria.id)).length === 4);
    check("a second press from a box she left open changes nothing", (await off(sharedId, sam.id)) === false && JSON.stringify(await peopleOn(sharedId)) === JSON.stringify([priya.id]));
    check('"Remove" where he is the only one removes the reminder', (await off(bellRow!.id, sam.id)) === true && (await rowsOf(maria.id)).length === 3);

    await block({ blockerId: priya.id, blockedId: maria.id, now: new Date() });
    const whileBlocked = { due: (await C.dueCheckIns(maria.id, today)).map((one) => one.id), about: (await C.checkInsAbout(maria.id, [sam.id, priya.id])).size, told: await C.dueCheckInAbout(maria.id, plainId, new Date()), home: (await page("/", maria)).text };
    check(
      "Priya blocks Maria: every reminder Priya is on is hidden whole, also from Sam's box and from the row; the one about nobody stays",
      JSON.stringify(whileBlocked.due) === JSON.stringify([aloneId]) && whileBlocked.about === 0 && whileBlocked.told === null && !whileBlocked.home.includes(recipe) && !whileBlocked.home.includes(`data-check-in-due="${plainId}"`) && whileBlocked.home.includes(`data-check-in-due="${aloneId}"`),
      { due: whileBlocked.due, about: whileBlocked.about, told: whileBlocked.told },
    );
    check("and nothing takes a hidden one away: not Done, not Remove in Sam's box", (await C.removeCheckIn({ hostId: maria.id, id: plainId })) === false && (await off(plainId, sam.id)) === false && (await peopleOn(plainId)).length === 2);
    await unblock(priya.id, maria.id);
    check("with the block gone they are back, and the look for her phone names the people", (await C.dueCheckIns(maria.id, today)).length === 3 && JSON.stringify(await C.dueCheckInAbout(maria.id, plainId, new Date())) === JSON.stringify([priya.id, sam.id]) && (await C.dueCheckInAbout(maria.id, plainId, null)) !== null);
    check('"Done" removes a shared reminder whole, with the people on it', (await C.removeCheckIn({ hostId: maria.id, id: plainId })) === true && (await peopleOn(plainId)).length === 0 && (await rowsOf(maria.id)).length === 2);
    await db.delete(checkIns).where(eq(checkIns.hostId, maria.id));

    // ----------------------------------------------------------------------
    console.log("\n8. On her calendar (plans/159, part 2)");
    const add = (hostId: string, day: unknown, text: unknown, customerIds: unknown) => C.addReminder({ hostId, day, text, customerIds, today, now: new Date() });
    /** "made", or the words a reminder was refused with. */
    const answer = (adding: Promise<unknown>) => adding.then(() => "made").catch((error: unknown) => (error instanceof C.ReminderError ? error.message : `not a ReminderError: ${String(error)}`));
    const refusals = {
      nothing: await answer(add(maria.id, today, "   ", [])),
      past: await answer(add(maria.id, dayFrom(today, -2), "x", [])),
      noDay: await answer(add(maria.id, "2027-02-30", "x", [])),
      tooFar: await answer(add(maria.id, "2300-01-01", "x", [])),
      long: await answer(add(maria.id, today, "x".repeat(REMINDER.textMost + 1), [])),
      many: await answer(add(maria.id, today, "x", Array.from({ length: REMINDER.peopleMost + 1 }, (_, index) => `nobody-${index}`))),
      notPeople: await answer(add(maria.id, today, "x", "sam")),
      neverTalked: await answer(add(maria.id, today, "x", [sam.id, dana.id])),
      herself: await answer(add(maria.id, today, "x", [maria.id])),
      notAHost: await answer(add(sam.id, today, "x", [])),
    };
    check(
      "refused, each with its own words: nothing in it, a day that has passed, a day that is none, a day further than her calendar goes, words too long, too many people, someone she never talked to, herself, and anyone who is not a host",
      JSON.stringify(refusals) ===
        JSON.stringify({ nothing: CHECK_IN_WORDS.needsSomething, past: CHECK_IN_WORDS.notThisDay, noDay: CHECK_IN_WORDS.notThisDay, tooFar: CHECK_IN_WORDS.notThisDay, long: CHECK_IN_WORDS.wentWrong, many: CHECK_IN_WORDS.wentWrong, notPeople: CHECK_IN_WORDS.wentWrong, neverTalked: REMINDER_REFUSALS.notAllowed, herself: REMINDER_REFUSALS.notAllowed, notAHost: REMINDER_REFUSALS.hostsOnly }) && (await rowsOf(maria.id)).length === 0 && (await rowsOf(sam.id)).length === 0,
      refusals,
    );
    await block({ blockerId: priya.id, blockedId: maria.id, now: new Date() });
    check("refused while one of the people has blocked her, and nothing is kept", (await answer(add(maria.id, today, "x", [sam.id, priya.id]))) === REMINDER_REFUSALS.notAllowed && (await rowsOf(maria.id)).length === 0);
    const toRemindBlocked = (await C.peopleToRemind(maria.id, new Date())).map((one) => one.id);
    await unblock(priya.id, maria.id);
    const toRemind = await C.peopleToRemind(maria.id, new Date());
    check(
      '"Add a person" is handed her past customers by name: Sam and Priya, not Dana who never talked to her, not Priya while she blocks her; and nobody for someone who is not a host',
      JSON.stringify(toRemind.map((one) => one.id).sort()) === JSON.stringify([priya.id, sam.id].sort()) && toRemind.every((one) => one.name === (one.id === sam.id ? sam.name : priya.name)) && JSON.stringify(toRemindBlocked) === JSON.stringify([sam.id]) && (await C.peopleToRemind(sam.id, new Date())).length === 0,
      toRemind,
    );
    const spaced = await add(maria.id, dayFrom(today, 3), `  Call   the\nprinter ${RUN} `, [priya.id, sam.id, sam.id]);
    check("made: her words on one line, each person once, by name", spaced.text === `Call the printer ${RUN}` && spaced.day === dayFrom(today, 3) && JSON.stringify(spaced.people.map((one) => one.id)) === JSON.stringify([priya.id, sam.id]), spaced);
    await db.insert(checkIns).values(Array.from({ length: REMINDER.most - 1 }, () => ({ hostId: maria.id, dueDay: dayFrom(today, 200), text: "filler" })));
    const atMost = [await answer(add(maria.id, today, "one too many", [])), await refusal(set(maria.id, sam.id, "week"))];
    check(`with ${REMINDER.most} she can make no more on her calendar; the bell still sets one`, atMost[0] === say(REMINDER_REFUSALS.tooMany, { most: REMINDER.most }, "en") && atMost[1] === "set" && (await rowsOf(maria.id)).length === REMINDER.most + 1, atMost);
    await db.delete(checkIns).where(eq(checkIns.hostId, maria.id));

    // A host with no call at all, and nothing else on her calendar.
    await asHost(olga.id, "olga");
    const drawsCalendar = async () => /<section[^>]*\sdata-calendar[=\s>]/.test((await page("/", olga)).text);
    const calendarBefore = await drawsCalendar();
    // (What her home page asks: the reminders that are due, the ones of the days in view, and whether she has any.)
    const olgasHome = () => C.homeReminders(olga.id, today, dayFrom(today, -10), dayFrom(today, 10));
    const bare = await olgasHome();
    const farOff = await add(olga.id, dayFrom(today, 90), `Far off ${RUN}`, []);
    const withOne = await olgasHome();
    const near = await C.homeReminders(olga.id, today, dayFrom(today, 85), dayFrom(today, 95));
    check("a host whose only entry is a reminder, on a day far off: her home page has no calendar before, and has one for it after, whose arrows lead to it", calendarBefore === false && (await drawsCalendar()) === true && bare.any === false && withOne.any === true && withOne.inDays.length === 0 && withOne.due.length === 0 && near.inDays[0]?.id === farOff.id, { calendarBefore, before: bare.any, after: withOne.any });

    // In the browser, by the clock of the time zone she has saved.
    await chromeDo("Emulation.setTimezoneOverride", { timezoneId: ZONE });
    let pictures = 0;
    const picture = async (name: string) => {
      if (!PICTURES) return;
      const { data } = (await chromeDo("Page.captureScreenshot", { format: "png" })) as { data: string };
      writeFileSync(join(PICTURES, `${String(++pictures).padStart(2, "0")}-${name}.png`), Buffer.from(data, "base64"));
    };
    const boxOpen = () => inPage<boolean>(`document.querySelector("dialog[data-calendar-chosen]")?.open === true`);
    const boxHas = (selector: string) => inPage<boolean>(`document.querySelector("dialog[data-calendar-chosen]")?.open === true && document.querySelectorAll(${JSON.stringify(`dialog[data-calendar-chosen] ${selector}`)}).length > 0`);
    const closeBox = async () => {
      await inPage(`document.querySelector("dialog[data-calendar-chosen]")?.close()`);
      await until(`document.querySelector("dialog[data-calendar-chosen]")?.open !== true`);
      // The page hears of the closing a moment later: a press before that would be undone by it.
      await pause(400);
    };
    /** Types into a field of the page, as a person would: the page hears of it. */
    const type = (selector: string, value: string) =>
      inPage(`(() => { const field = document.querySelector(${JSON.stringify(selector)}); Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value").set.call(field, ${JSON.stringify(value)}); field.dispatchEvent(new Event("input", { bubbles: true })); })()`);
    const click = (selector: string) => inPage(`document.querySelector(${JSON.stringify(selector)}).click()`);
    const valueOf = (selector: string) => inPage<string>(`document.querySelector(${JSON.stringify(selector)})?.value ?? ""`);
    const daysShown = async () => (await inPage<string>(`document.querySelector("[data-calendar-days]")?.getAttribute("data-calendar-days") ?? ""`)).split(",");

    await open(1280, "/", "[data-calendar-days]");
    check('her calendar has one small "+", "New reminder", beside the arrows', (await count("[data-reminder-add]")) === 1 && (await inPage<string>(`document.querySelector("[data-reminder-add]").getAttribute("aria-label")`)) === CHECK_IN_WORDS.add);
    await click("[data-reminder-add]");
    check('a press on it opens the box "Reminder" for today: a day, one line for her words, "Add a person" and "Save", and no sentence', (await until(`document.querySelector("dialog[data-calendar-chosen]")?.open === true`)) && (await textOf("#calendar-box-heading")) === CHECK_IN_WORDS.reminder && (await valueOf("[data-reminder-day]")) === today && (await textOf("[data-reminder-form]")).replace(/\s+/g, " ").trim() === `${CHECK_IN_WORDS.addPerson} ${CHECK_IN_WORDS.save}`, await textOf("[data-reminder-form]"));
    await click("[data-reminder-save]");
    check("Save with nothing in it: said in the box, and nothing is made", (await until(`document.querySelector("[data-reminder-problem]")?.innerText === ${JSON.stringify(CHECK_IN_WORDS.needsSomething)}`)) && (await rowsOf(maria.id)).length === 0);
    await type("[data-reminder-text]", recipe);
    check("once she types, the red line goes", await until(`document.querySelectorAll("[data-reminder-problem]").length === 0`));
    await click("[data-reminder-add-person]");
    check('"Add a person" lists Sam and Priya', (await until(`document.querySelectorAll("[data-reminder-choice]").length === 2`)) && (await count(`[data-reminder-choice="${sam.id}"]`)) === 1 && (await count(`[data-reminder-choice="${priya.id}"]`)) === 1);
    await type("[data-reminder-name]", "pri");
    check("typing a name narrows the list", await until(`document.querySelectorAll("[data-reminder-choice]").length === 1 && document.querySelectorAll('[data-reminder-choice="${priya.id}"]').length === 1`));
    await inPage(`document.querySelector("[data-reminder-name]").dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true, cancelable: true }))`);
    check("Enter in the name field adds the one person left, and saves nothing", (await until(`document.querySelectorAll("[data-reminder-people] button").length === 1`)) && (await boxHas("[data-reminder-form]")) && (await rowsOf(maria.id)).length === 0);
    await until(`document.querySelectorAll('[data-reminder-choice="${sam.id}"]').length === 1`);
    await click(`[data-reminder-choice="${sam.id}"]`);
    check("each person pressed becomes a chip, and leaves the list; with nobody left to add, the list and its field go", (await until(`document.querySelectorAll("[data-reminder-people] button").length === 2 && document.querySelectorAll("[data-reminder-choice]").length === 0 && document.querySelectorAll("[data-reminder-name]").length === 0`)) && (await textOf("[data-reminder-people]")).includes(priya.name));
    await picture("new-reminder-box");
    await click("[data-reminder-save]");
    const marked = await until(`document.querySelector("dialog[data-calendar-chosen]")?.open !== true && document.querySelectorAll('[data-calendar-notes="${today}"] [data-calendar-reminder]').length === 1`);
    const savedRows = await rowsOf(maria.id);
    check("Save: the box closes, and the mark is on today with no reload", marked && savedRows.length === 1 && savedRows[0].dueDay === today && savedRows[0].text === recipe && JSON.stringify(await peopleOn(savedRows[0].id)) === JSON.stringify([priya.id, sam.id].sort()), savedRows);
    const firstOf = (name: string) => name.split(" ")[0];
    const markWords = (await textOf(`[data-calendar-notes="${today}"] [data-calendar-reminder]`)).trim();
    check('the mark says "Priya +1", and her words are nowhere on the calendar', markWords === `${firstOf(priya.name)} +1` && !(await textOf("[data-calendar-days]")).includes(recipe), markWords);
    check("today's reminder is also the yellow row on top, with her words", (await until(`document.querySelectorAll('[data-check-in-due="${savedRows[0].id}"]').length === 1`)) && (await textOf(`[data-check-in-due="${savedRows[0].id}"]`)).includes(recipe));
    await picture("calendar-with-mark");
    await click(`[data-calendar-reminder="${savedRows[0].id}"]`);
    const shownWords = (await until(`document.querySelectorAll("dialog[data-calendar-chosen] [data-reminder-shown]").length === 1`)) ? (await textOf("dialog[data-calendar-chosen] [data-reminder-shown]")).replace(/\s+/g, " ").trim() : "";
    check('a press on the mark opens its box: the day, her words, the two names and "Remove"', shownWords.endsWith(`${recipe} ${priya.name} ${sam.name} ${CHECK_IN_WORDS.remove}`) && (await inPage<string>(`[...document.querySelectorAll("dialog[data-calendar-chosen] [data-reminder-shown] a")].map((a) => a.getAttribute("href")).join(" ")`)) === `/contacts/${priya.id} /contacts/${sam.id}`, shownWords);
    await picture("reminder-opened");
    await click("dialog[data-calendar-chosen] [data-reminder-shown] button[type=submit]");
    check('"Remove" there takes it away: the box closes, the mark and the row are gone', (await until(`document.querySelector("dialog[data-calendar-chosen]")?.open !== true && document.querySelectorAll("[data-calendar-reminder]").length === 0 && document.querySelectorAll("[data-check-in-due]").length === 0`)) && (await rowsOf(maria.id)).length === 0);

    // Two quick presses on a day.
    const shownDays = await daysShown();
    const lastDay = shownDays[shownDays.length - 1];
    const column = (day: string) => `[data-calendar-column="${day}"]`;
    // Another day in view: the one before the last. (It may have passed; then a press on it counts for nothing, and still nothing opens.)
    const otherDay = shownDays[shownDays.length - 2];
    await click(column(lastDay));
    await pause(700);
    const afterOne = await boxOpen();
    await inPage(`(() => { document.querySelector(${JSON.stringify(column(otherDay))}).click(); document.querySelector(${JSON.stringify(column(lastDay))}).click(); })()`);
    await pause(300);
    check("one press on a day, and two presses on two different days, open nothing", afterOne === false && (await boxOpen()) === false);
    // The week before: every day in it has passed.
    await open(1280, `/?day=${dayFrom(today, -7)}`, "[data-calendar-days]");
    const pastDays = await daysShown();
    await inPage(`(() => { const day = document.querySelector(${JSON.stringify(column(pastDays[pastDays.length - 1]))}); day.click(); day.click(); })()`);
    await pause(400);
    const pastOpened = await boxOpen();
    await click("[data-reminder-add]");
    check('in a week that has passed, two quick presses on a day open nothing, and the "+" opens the box for today', pastDays.every((one) => one < today) && pastOpened === false && (await until(`document.querySelectorAll("dialog[data-calendar-chosen] [data-reminder-form]").length === 1`)) && (await valueOf("[data-reminder-day]")) === today, { pastDays, pastOpened });
    await open(1280, "/", "[data-calendar-days]");
    await inPage(`(() => { const day = document.querySelector(${JSON.stringify(column(lastDay))}); day.click(); day.click(); })()`);
    check("two quick presses on a day open the box for that day", (await until(`document.querySelectorAll("dialog[data-calendar-chosen] [data-reminder-form]").length === 1`)) && (await valueOf("[data-reminder-day]")) === lastDay, await valueOf("[data-reminder-day]"));
    await type("[data-reminder-text]", paper);
    await click("[data-reminder-save]");
    const alone = `[data-calendar-notes="${lastDay}"] [data-calendar-reminder]`;
    check("words and nobody: the mark on that day is the bell alone", (await until(`document.querySelector("dialog[data-calendar-chosen]")?.open !== true && document.querySelectorAll(${JSON.stringify(alone)}).length === 1`)) && (await textOf(alone)).trim() === "" && (await count(`${alone} svg`)) === 1);
    await inPage(`(() => { const day = document.querySelector('[data-calendar-day="${lastDay}"]'); day.click(); day.click(); })()`);
    check("two quick presses on the day's name do the same", await until(`document.querySelectorAll("dialog[data-calendar-chosen] [data-reminder-form]").length === 1`));
    await closeBox();
    await inPage(`(() => { const mark = document.querySelector(${JSON.stringify(alone)}); mark.click(); mark.click(); })()`);
    check("two quick presses on a mark open that reminder, not a new one", (await until(`document.querySelectorAll("dialog[data-calendar-chosen] [data-reminder-shown]").length === 1`)) && !(await boxHas("[data-reminder-form]")));
    await closeBox();

    // The list view.
    await inPage(`[...document.querySelectorAll('[aria-label="How to show my calls"] button')].find((b) => b.textContent.trim() === "List").click()`);
    const inList = `[data-calendar-reminders="${lastDay}"]`;
    check("in the list the reminder stands under its day, folded: her words are not said", (await until(`document.querySelectorAll(${JSON.stringify(`${inList} [data-calendar-reminder]`)}).length === 1`)) && !(await textOf("[data-calendar-list]")).includes(paper), await textOf(inList));
    await click(`${inList} [data-calendar-reminder]`);
    check('a press unfolds it there: her words and "Remove"', (await until(`document.querySelectorAll(${JSON.stringify(`${inList} [data-reminder-shown]`)}).length === 1`)) && (await textOf(`${inList} [data-reminder-shown]`)).includes(paper) && (await boxOpen()) === false);
    await click("[data-reminder-add]");
    check('the "+" opens the box over the list too', await until(`document.querySelectorAll("dialog[data-calendar-chosen] [data-reminder-form]").length === 1`));
    await closeBox();

    // A phone-sized screen.
    await add(maria.id, today, recipe, [sam.id, priya.id]);
    await open(390, "/", "[data-calendar-reminder]");
    const fits = "document.documentElement.scrollWidth <= window.innerWidth";
    check("phone-sized: three days, the mark inside its day, nothing wider than the screen", (await daysShown()).length === 3 && (await inPage<boolean>(fits)) === true && (await inPage<boolean>(`(() => { const mark = document.querySelector('[data-calendar-notes="${today}"] [data-calendar-reminder]').getBoundingClientRect(); const day = document.querySelector('[data-calendar-notes="${today}"]').getBoundingClientRect(); return mark.left >= day.left - 1 && mark.right <= day.right + 1; })()`)) === true);
    await picture("phone-calendar");
    await click("[data-reminder-add]");
    await until(`document.querySelectorAll("dialog[data-calendar-chosen] [data-reminder-form]").length === 1`);
    await click("[data-reminder-add-person]");
    check("and the box with its list of people fits it too", (await until(`document.querySelectorAll("[data-reminder-choice]").length === 2`)) && (await inPage<boolean>(fits)) === true);
    await picture("phone-new-reminder-box");
    await closeBox();

    // Sam, a customer with calls and no host page: a calendar, and no way to make a reminder.
    await chromeDo("Network.clearBrowserCookies");
    for (const [name, value] of sam.jar) await chromeDo("Network.setCookie", { name, value, url: BASE });
    await open(1280, "/", "[data-calendar-days]");
    const lastOfSams = (await daysShown()).pop()!;
    await inPage(`(() => { const day = document.querySelector('[data-calendar-column="${lastOfSams}"]'); day.click(); day.click(); })()`);
    await pause(400);
    check('Sam, who is no host: his calendar has no "+", two quick presses open nothing, and none of her reminders is on it', (await count("[data-reminder-add]")) === 0 && (await boxOpen()) === false && (await count("[data-calendar-reminder]")) === 0 && !(await textOf("body")).includes(recipe));
    await db.delete(checkIns).where(inArray(checkIns.hostId, [maria.id, olga.id]));
    socket.close();

    const queuesAfter = await queues();
    check('none of it wrote an email, a message "From Connect" or a phone alert for anyone here', JSON.stringify(queuesAfter) === JSON.stringify(queuesBefore), { before: queuesBefore, after: queuesAfter });

    // ----------------------------------------------------------------------
    console.log("\n9. Wiping an account");
    // Three people who never sign in: Hope hosted Wes and Vic, and has a reminder about each.
    const hope = await person("Hope");
    const wes = await person("Wes");
    const vic = await person("Vic");
    await asHost(hope.id, "hope");
    await talked(hope.id, wes.id);
    await talked(hope.id, vic.id);
    await set(hope.id, wes.id, "week");
    await set(hope.id, vic.id, "month");
    // One with words about both of them, and one in the old shape about Wes.
    await remind(hope.id, today, `For both ${RUN}`, [wes.id, vic.id]);
    await db.insert(checkIns).values({ hostId: hope.id, customerId: wes.id, dueDay: today });
    const pretendStripe = { idCheckRemoved: async () => "removed" as const, customerRemoved: async () => true };
    /** The person deletes their account, and the round that removes their details runs as if it were 30 days later. */
    const deleteAndWipe = async (who: { id: string }) => {
      await closing.closeAccount({ userId: who.id, by: who.id, byOwner: true });
      return Wiping.wipe(who.id, new Date(Date.now() + 30 * DAY), pretendStripe);
    };
    const wipedWes = await deleteAndWipe(wes);
    const afterWes = await Promise.all((await rowsOf(hope.id)).map((one) => peopleOn(one.id)));
    check("the customer's account is wiped: every reminder he is on is deleted whole, also the one the other person is on too; her reminder about someone else alone stays", wipedWes !== "not_due" && JSON.stringify(afterWes) === JSON.stringify([[vic.id]]), [wipedWes, afterWes]);
    const wipedHope = await deleteAndWipe(hope);
    check("the host's account is wiped: her reminders are deleted, with the people on them", wipedHope !== "not_due" && (await rowsOf(hope.id)).length === 0 && (await db.select().from(schema.checkInPeople).where(inArray(schema.checkInPeople.customerId, [wes.id, vic.id]))).length === 0, wipedHope);
  } finally {
    chrome.kill();
    const ids = made.length ? made : ["-"];
    const quietly = (work: PromiseLike<unknown>) => Promise.resolve(work).then(() => undefined, (error: Error) => console.log(`  (clean-up: ${error.message.slice(0, 160)})`));
    // The people on a reminder go with it.
    await quietly(db.delete(checkIns).where(or(inArray(checkIns.hostId, ids), inArray(checkIns.customerId, ids), inArray(checkIns.id, db.select({ id: schema.checkInPeople.checkInId }).from(schema.checkInPeople).where(inArray(schema.checkInPeople.customerId, ids))))));
    await quietly(db.delete(schema.hostNotes).where(or(inArray(schema.hostNotes.hostId, ids), inArray(schema.hostNotes.customerId, ids))));
    await quietly(db.delete(schema.blocks).where(or(inArray(schema.blocks.blockerId, ids), inArray(schema.blocks.blockedId, ids))));
    await quietly(db.delete(schema.bookings).where(or(inArray(schema.bookings.hostId, ids), inArray(schema.bookings.customerId, ids))));
    if (callIds.length) await quietly(db.delete(schema.attendanceEvents).where(inArray(schema.attendanceEvents.callId, callIds)));
    if (callIds.length) await quietly(db.delete(schema.calls).where(inArray(schema.calls.id, callIds)));
    await quietly(db.delete(schema.hostSettings).where(inArray(schema.hostSettings.userId, ids)));
    await quietly(db.delete(schema.hostProfiles).where(inArray(schema.hostProfiles.userId, ids)));
    await quietly(db.delete(schema.emailOutbox).where(or(like(schema.emailOutbox.to, `checkin-${RUN}-%`), ...ids.map((id) => eq(schema.emailOutbox.dedupeKey, `${Wiping.LAST_EMAIL_KEY}${id}`)))));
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
