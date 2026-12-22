/**
 * Testing tool: "Remind me to check in" (plans/158-check-in.md, part 1: the website). It checks that
 *
 *   - a host sets a reminder about someone who asked her for a call, "Next week" or "Next month", counted from the
 *     day where she is; a second one takes the place of the first, with a number of its own, so the old number
 *     removes nothing; nobody can set one about someone they never had a call with, and another host cannot remove hers;
 *   - her "People you have talked to" shows the line and the dot on the bell, and her home page shows the row
 *     "Check in with …" from the reminder's day on (by her own time zone), and not before;
 *   - the customer's own pages never contain any of it;
 *   - across a block, or with the customer's account closed, it is on none of her pages, cannot be set and cannot be
 *     removed from a page she left open, and is back when the block is gone;
 *   - in a real browser: the bell, "Next week", "Next month", "Remove", the row's link (which opens his box with her
 *     notes), and "Done", which leaves her on the days she was looking at; nothing is wider than a phone's screen;
 *   - wiping either person's account deletes it;
 *   - none of it writes an email, a message "From Connect" or a phone alert.
 *
 * It makes its own people (two sign up for real, to open pages; the rest are written straight to the database),
 * needs no Stripe, and removes what it made. It empties the attempt limits (it signs people up), so it only runs
 * against a database made for checking (its name must end in "_check"), never the one other work shares. The pages
 * are read from the running app, and pressed in a hidden Chrome (CHROME=/path/to/chrome when it is not in the usual place).
 *
 * Usage: DATABASE_URL=…/something_check npx tsx scripts/check-in-check.ts [--app=http://localhost:3000]
 */
import { config } from "dotenv";
config({ path: ".env.local", quiet: true });

import { spawn } from "node:child_process";
import { randomBytes, randomUUID } from "node:crypto";
import { mkdtempSync, readdirSync, readFileSync, rmSync, statSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { and, count as rows, desc, eq, inArray, like, or, sql } from "drizzle-orm";
import { CHECK_IN_WORDS, checkInDay, checkInToday } from "../src/lib/home/check-in";
import { TERMS_VERSION } from "../src/lib/terms";
import { requireLocalDatabase } from "./local-only";

const BASE = process.argv.find((arg) => arg.startsWith("--app="))?.slice("--app=".length).replace(/\/$/, "") ?? "http://localhost:3000";
const CHROME = process.env.CHROME ?? "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";
const RUN = randomUUID().slice(0, 8);
const MINUTE = 60_000;
const DAY = 24 * 60 * MINUTE;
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
      const person: Person = { id: "", name: `${name} Checkin ${RUN}`, email: `checkin-${RUN}-${name.toLowerCase()}@example.test`, password: randomBytes(12).toString("base64url"), jar: new Map() };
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
      await db.insert(schema.user).values({ id, name: `${name} Checkin ${RUN}`, email: `checkin-${RUN}-${name.toLowerCase()}@example.test`, emailVerified: true, adultConfirmedAt: now, termsAcceptedAt: now, termsVersion: TERMS_VERSION, timeZone: ZONE });
      made.push(id);
      return { id, name: `${name} Checkin ${RUN}` };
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
    const moveTo = (day: string) => db.update(checkIns).set({ dueDay: day }).where(and(eq(checkIns.hostId, maria.id), eq(checkIns.customerId, sam.id)));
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
    const contacts = await page("/contacts", maria);
    check('"People you have talked to" has the line with its day, and the bell says one is set', contacts.status === 200 && contacts.text.includes(`data-check-in="${second.day}"`) && contacts.text.includes('data-check-in-bell="set"') && contacts.text.includes(CHECK_IN_WORDS.set(second.day)), contacts.status);
    check("her home page has no row yet: the day has not come", !(await homeHas(maria)) && !(await page("/", maria)).text.includes("data-check-ins"));
    await moveTo(dayFrom(today, 1));
    check("nor the day before it", !(await homeHas(maria)));
    await moveTo(today);
    check('on the day, her home page has the row "Check in with Sam", with the way to his box and "Done"', (await homeHas(maria)) && (await page("/", maria)).text.includes(`/contacts?note=${sam.id}#person-${sam.id}`));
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
    const lacks = (text: string) => !text.includes("Check in with") && !text.includes("data-check-in=") && !text.includes("data-check-in-due") && !text.includes('data-check-in-bell="set"') && !text.includes("Reminder:");
    const samPages = await Promise.all(["/", "/contacts", "/calls"].map((path) => page(path, sam)));
    check("Sam, whom two hosts have a reminder about: none of his pages contains a word of one", samPages.every((one) => one.status === 200 && lacks(one.text)), samPages.map((one) => one.status));
    const naming = (word: string) => filesUnder("src").filter((file) => readFileSync(file, "utf8").includes(word)).sort();
    check("the table is touched only by its own file, by the helper's job that tells her phone (part 2) and by the wipe of an account", JSON.stringify(naming("schema.checkIns").concat(naming("s.checkIns"))) === JSON.stringify(["src/lib/notifications/check-in-notices.ts", "src/lib/people/check-ins.ts", "src/lib/profiles/wiping.ts"]), naming("checkIns"));
    const readers = naming('from "@/lib/people/check-ins"');
    check(
      "its file is read by the people page, its actions and the home page's gathering, for the apps by the people list, its steps and the look at her own notification (part 2), and by the row \"Haven't called lately\" (part 3): no admin page, no email",
      JSON.stringify(readers) === JSON.stringify(["src/app/api/app/contacts/[key]/[step]/route.ts", "src/app/contacts/actions.ts", "src/app/contacts/page.tsx", "src/lib/app-door/people.ts", "src/lib/home/gather.ts", "src/lib/notifications/phone-notices.ts", "src/lib/people/not-lately.ts"]),
      readers,
    );

    // ----------------------------------------------------------------------
    console.log("\n4. Across a block, and with the account closed");
    const shownTo = async () => ({ home: await homeHas(maria), people: (await page("/contacts", maria)).text.includes("data-check-in="), due: (await C.dueCheckIns(maria.id, today)).length, about: (await C.checkInsAbout(maria.id, [sam.id])).size });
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
    const box = `#person-${sam.id}`;
    /** Presses the button with these words inside Sam's box. */
    const press = (words: string) => inPage(`[...document.querySelectorAll(${JSON.stringify(`${box} button`)})].find((b) => b.textContent.trim() === ${JSON.stringify(words)}).click()`);
    const stateOfBell = () => inPage<string>(`document.querySelector(${JSON.stringify(`${box} [data-check-in-bell]`)})?.getAttribute("data-check-in-bell") ?? "none"`);
    const lineIs = (day: string | null) => (day === null ? `document.querySelectorAll(${JSON.stringify(`${box} [data-check-in]`)}).length === 0` : `document.querySelector(${JSON.stringify(`${box} [data-check-in]`)})?.getAttribute("data-check-in") === ${JSON.stringify(day)}`);

    await db.delete(checkIns).where(eq(checkIns.hostId, maria.id));
    await open(1280, "/contacts", `${box} [data-check-in-bell]`);
    check("with none set, his box has the bell without its dot, no line and no choices", (await stateOfBell()) === "empty" && (await count(`${box} [data-check-in]`)) === 0 && (await count(`${box} [data-check-in-choices]`)) === 0);
    check("the bell stands in the row of the pencil, and is as large as it", (await inPage<boolean>(`(() => { const bell = document.querySelector(${JSON.stringify(`${box} [data-check-in-bell]`)}).getBoundingClientRect(); const pencil = document.querySelector(${JSON.stringify(`${box} [data-note-pencil]`)}).getBoundingClientRect(); return Math.abs(bell.top - pencil.top) < 1 && bell.width === pencil.width && bell.height === pencil.height && bell.left > pencil.right; })()`)) === true);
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
    await open(390, "/contacts", `${box} [data-check-in-bell]`);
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
    check('her home page has the row, yellow, with the words and "Done"', (await textOf(`[data-check-in-due="${due.id}"]`)).replace(/\s+/g, " ").trim() === `${dueWords} ${CHECK_IN_WORDS.done}` && (await inPage<string>(`getComputedStyle(document.querySelector('[data-check-in-due]')).backgroundColor`)) === "rgb(254, 249, 195)", await textOf(`[data-check-in-due="${due.id}"]`));
    await open(390, "/", `[data-check-in-due="${due.id}"]`);
    check("phone-sized: the row is there, and nothing is wider than the screen", (await inPage<boolean>("document.documentElement.scrollWidth <= window.innerWidth")) === true);
    await inPage(`document.querySelector('[data-check-in-due="${due.id}"] a').click()`);
    const there = await until(`location.pathname === "/contacts" && location.hash === ${JSON.stringify(`#person-${sam.id}`)} && document.querySelectorAll(${JSON.stringify(`${box} textarea`)}).length === 1`);
    check(
      "a press on the words opens Sam's box with her note about him open and \"Message\" beside the pencil",
      there &&
        (await inPage<string>(`document.querySelector(${JSON.stringify(`${box} [data-note-pencil]`)}).getAttribute("aria-expanded")`)) === "true" &&
        (await inPage<string>(`document.querySelector(${JSON.stringify(`${box} textarea`)}).value`)) === noteWords &&
        (await textOf(`${box} [data-write-to] button`)).trim() === "Message" &&
        (await count(`${box} [data-check-in="${today}"]`)) === 1,
      await inPage<string>("location.href"),
    );
    await open(1280, `/?day=${farDay}`, `[data-check-in-due="${due.id}"]`);
    await inPage(`[...document.querySelectorAll('[data-check-in-due="${due.id}"] button')].find((b) => b.textContent.trim() === ${JSON.stringify(CHECK_IN_WORDS.done)}).click()`);
    const gone = await until(`document.querySelectorAll("[data-check-in-due]").length === 0`);
    check('"Done": the row is gone, nothing is stored, and she is still on the days she was looking at', gone && (await rowsOf(maria.id)).length === 0 && (await inPage<string>("location.pathname + location.search")) === `/?day=${farDay}`, await inPage<string>("location.href"));
    socket.close();

    const queuesAfter = await queues();
    check('none of it wrote an email, a message "From Connect" or a phone alert for anyone here', JSON.stringify(queuesAfter) === JSON.stringify(queuesBefore), { before: queuesBefore, after: queuesAfter });

    // ----------------------------------------------------------------------
    console.log("\n7. Wiping an account");
    // Three people who never sign in: Hope hosted Wes and Vic, and has a reminder about each.
    const hope = await person("Hope");
    const wes = await person("Wes");
    const vic = await person("Vic");
    await asHost(hope.id, "hope");
    await talked(hope.id, wes.id);
    await talked(hope.id, vic.id);
    await set(hope.id, wes.id, "week");
    await set(hope.id, vic.id, "month");
    const pretendStripe = { idCheckRemoved: async () => "removed" as const, customerRemoved: async () => true };
    /** The person deletes their account, and the round that removes their details runs as if it were 30 days later. */
    const deleteAndWipe = async (who: { id: string }) => {
      await closing.closeAccount({ userId: who.id, by: who.id, byOwner: true });
      return Wiping.wipe(who.id, new Date(Date.now() + 30 * DAY), pretendStripe);
    };
    const wipedWes = await deleteAndWipe(wes);
    const afterWes = (await rowsOf(hope.id)).map((one) => one.customerId);
    check("the customer's account is wiped: the host's reminder about him is deleted, and her reminder about someone else stays", wipedWes !== "not_due" && JSON.stringify(afterWes) === JSON.stringify([vic.id]), [wipedWes, afterWes]);
    const wipedHope = await deleteAndWipe(hope);
    check("the host's account is wiped: her reminders are deleted", wipedHope !== "not_due" && (await rowsOf(hope.id)).length === 0, wipedHope);
  } finally {
    chrome.kill();
    const ids = made.length ? made : ["-"];
    const quietly = (work: PromiseLike<unknown>) => Promise.resolve(work).then(() => undefined, (error: Error) => console.log(`  (clean-up: ${error.message.slice(0, 160)})`));
    await quietly(db.delete(checkIns).where(or(inArray(checkIns.hostId, ids), inArray(checkIns.customerId, ids))));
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
