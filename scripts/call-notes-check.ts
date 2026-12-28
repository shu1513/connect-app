/**
 * Testing tool: a host's note for each call (plans/164-we-talked.md, part 3: the website). It checks that
 *
 *   - a host can keep a note for a call she hosted once both were in it and it has ended, also when it was ended
 *     early; not for a call that is still running, was missed or cancelled, was a test call, or that she did not
 *     host; and nobody else can write or read hers;
 *   - a save goes through only while the stored note is still what the page showed, and an emptied note is gone;
 *   - beside a coming call she reads the note of their newest call that has one, and her lasting note when none has;
 *   - the page about the person lists their calls, the newest first, with her note and the customer's own words for
 *     each call she hosted, and the day alone for a call where she was the customer; the page after a call opens
 *     that call's own note; the customer's own pages never contain a word of it;
 *   - in a real browser: she types into a call's note, it says "Saved" and is stored; a note changed elsewhere
 *     meanwhile is not written over;
 *   - across a block it is hidden and cannot be written, and it is back when the block is gone;
 *   - wiping either person's account deletes it.
 *
 * It makes its own people (three sign up for real, to open pages; the rest are written straight to the database),
 * needs no Stripe, and removes what it made. It empties the attempt limits (it signs people up), so it only runs
 * against a database made for checking (its name must end in "_check"), never the one other work shares. The pages
 * are read from the running app, and pressed in a hidden Chrome (CHROME=/path/to/chrome when it is not in the usual place).
 *
 * Usage: DATABASE_URL=…/something_check npx tsx scripts/call-notes-check.ts [--app=http://localhost:3000]
 */
import { config } from "dotenv";
config({ path: ".env.local", quiet: true });

import { spawn } from "node:child_process";
import { randomBytes, randomUUID } from "node:crypto";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { and, desc, eq, inArray, like, or, sql } from "drizzle-orm";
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

async function main() {
  requireLocalDatabase();
  const setting = new URL(process.env.DATABASE_URL ?? "");
  for (const override of ["database", "dbname", "host", "hostaddr", "port", "service"]) {
    if (setting.searchParams.has(override)) throw new Error(`DATABASE_URL must name its database in the address itself, not with "?${override}=".`);
  }
  const { db, schema } = await import("../src/db");
  const [{ name: database }] = (await db.execute(sql`select current_database() as name`)) as unknown as { name: string }[];
  if (!database.endsWith("_check")) throw new Error(`This script empties the attempt limits, so it only runs against a database made for checking (a name ending in "_check"), not "${database}".`);
  const N = await import("../src/lib/people/call-notes");
  const { NoteChangedError, NoteError, contactsOf, saveHostNote } = await import("../src/lib/people/contacts");
  const { block, unblock } = await import("../src/lib/safety/blocks");
  const closing = await import("../src/lib/profiles/closing");
  const Wiping = await import("../src/lib/profiles/wiping");
  const { removeTestsOf } = await import("../src/lib/connection/tests");
  if ((await send("/login").catch(() => ({ status: 0 }))).status !== 200) throw new Error(`The app is not running at ${BASE}. Start it first.`);

  const notes = schema.hostCallNotes;
  const now = new Date();
  const made: string[] = [];
  const callIds: string[] = [];
  const profile = mkdtempSync(join(tmpdir(), "call-notes-check-"));
  // A Chrome of its own, with its own empty profile: no login of anyone's browser is touched.
  const chrome = spawn(CHROME, ["--headless=new", `--remote-debugging-port=${PORT}`, `--user-data-dir=${profile}`, "--no-first-run", "--lang=en-US", "about:blank"], { stdio: "ignore" });

  try {
    await db.delete(schema.rateLimit);
    type Person = { id: string; name: string; email: string; password: string; jar: Jar };
    /** Signs up the way the form does, and opens the link in the confirmation email. */
    const signUp = async (name: string): Promise<Person> => {
      const person: Person = { id: "", name: `${name} Callnote ${RUN}`, email: `callnote-${RUN}-${name.toLowerCase()}@example.test`, password: randomBytes(12).toString("base64url"), jar: new Map() };
      await send("/api/auth/sign-up/email", { body: { name: person.name, email: person.email, password: person.password, callbackURL: "/welcome" } });
      let link = "";
      for (let i = 0; i < 25 && !link; i++) {
        const found = await db.select().from(schema.emailOutbox).where(and(eq(schema.emailOutbox.to, person.email), like(schema.emailOutbox.subject, "%Confirm your email%"))).orderBy(desc(schema.emailOutbox.createdAt)).limit(1);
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
      const id = `cn-${RUN}-${name.toLowerCase()}`;
      await db.insert(schema.user).values({ id, name: `${name} Callnote ${RUN}`, email: `callnote-${RUN}-${name.toLowerCase()}@example.test`, emailVerified: true, adultConfirmedAt: now, termsAcceptedAt: now, termsVersion: TERMS_VERSION, timeZone: ZONE });
      made.push(id);
      return { id, name: `${name} Callnote ${RUN}` };
    };
    // A host with a real price: no call is ever free (the founder).
    const asHost = (userId: string, name: string) => db.insert(schema.hostProfiles).values({ userId, handle: `cn${RUN}${name}`, handleKey: `cn${RUN}${name}`, displayName: `${name} Display`, pricePer15Cents: 2000, status: "approved", usConfirmedAt: now });
    /** A call of 30 minutes with the request it came from. `ago`: how long before now it started. `inIt`: who joined. */
    const callOf = async (hostId: string, customerId: string, ago: number, options: { inIt?: string[]; words?: string; source?: "admin"; cancelled?: boolean } = {}) => {
      const startsAt = new Date(Math.floor((now.getTime() - ago) / 1000) * 1000);
      const endsAt = new Date(startsAt.getTime() + 30 * MINUTE);
      const [row] = await db.insert(schema.calls).values({ hostId, customerId, startsAt, endsAt, roomName: `callnote-${randomUUID()}`, pricePer15Cents: 2000, cancelledAt: options.cancelled ? startsAt : null }).returning();
      callIds.push(row.id);
      await db.insert(schema.bookings).values({ hostId, customerId, startsAt, endsAt, lengthMinutes: 30, breakMinutes: 5, pricePer15Cents: 2000, totalCents: 4000, freeCancelMinutes: 0, note: options.words ?? "", stage: "accepted", requestKey: randomUUID(), requestedAt: startsAt, decidedAt: startsAt, callId: row.id, ...(options.source ? { source: options.source } : {}) });
      const inIt = options.inIt ?? [hostId, customerId];
      if (inIt.length) await db.insert(schema.attendanceEvents).values(inIt.map((id) => ({ provider: "callnote", providerEventId: randomUUID(), callId: row.id, type: "participant_joined", participantIdentity: id, providerTime: startsAt, payload: "{}" })));
      return row;
    };

    const maria = await signUp("Maria");
    const sam = await signUp("Sam");
    const olga = await signUp("Olga");
    const nora = await person("Nora");
    const tess = await person("Tess");
    await asHost(maria.id, "maria");
    await asHost(nora.id, "nora");
    const words = `Trailer question ${RUN}`;
    const older = await callOf(maria.id, sam.id, 10 * DAY, { words });
    const newer = await callOf(maria.id, sam.id, DAY);
    const missed = await callOf(maria.id, sam.id, 3 * DAY, { inIt: [maria.id] });
    const cancelled = await callOf(maria.id, sam.id, 4 * DAY, { cancelled: true });
    const test = await callOf(maria.id, sam.id, 5 * DAY, { source: "admin" });
    // One call the other way round: Sam was the host, Maria his customer.
    const hisOwn = await callOf(sam.id, maria.id, 6 * DAY, { words: `Her own words ${RUN}` });
    // One that started ten minutes ago and runs for twenty more.
    const running = await callOf(maria.id, sam.id, 10 * MINUTE);
    const norasCall = await callOf(nora.id, sam.id, 2 * DAY);
    const withTess = await callOf(maria.id, tess.id, 2 * DAY);

    const save = (hostId: string, callId: string, text: string, shown: string | null) => N.saveCallNote({ hostId, callId, text, shown, now: new Date() });
    /** "saved", or how a save was refused. */
    const outcome = async (saving: Promise<unknown>) => saving.then(() => "saved").catch((error: unknown) => (error instanceof NoteChangedError ? "changed" : error instanceof NoteError ? "refused" : `not a NoteError: ${String(error)}`));
    const rowsOf = (hostId: string) => db.select().from(notes).where(eq(notes.hostId, hostId));
    const page = async (path: string, who: { jar: Jar }) => send(path, { jar: who.jar });

    // ----------------------------------------------------------------------
    console.log("\n1. Which call has a note, and who may write it");
    const first = `Cut the trailer to 30 seconds ${RUN}`;
    check("Maria writes a note for a call she hosted with Sam, both in it and over", (await outcome(save(maria.id, older.id, `  ${first}\r\n`, null))) === "saved" && (await rowsOf(maria.id)).some((row) => row.callId === older.id && row.text === first));
    check("not for a call that is still running", (await outcome(save(maria.id, running.id, "x", null))) === "refused");
    await db.update(schema.calls).set({ safetyEndedAt: new Date(), safetyEndedBy: sam.id }).where(eq(schema.calls.id, running.id));
    const early = `Ended early ${RUN}`;
    check("once that call was ended early with both in it, it has a note, before its booked end", (await outcome(save(maria.id, running.id, early, null))) === "saved" && new Date() < running.endsAt);
    check("the count of calls still waits for the booked end", (await contactsOf(maria.id, new Date())).find((one) => one.userId === sam.id)?.calls === 3);
    check("not for a call only she was in, a cancelled call, or a test call the founder set up", (await Promise.all([missed, cancelled, test].map((call) => outcome(save(maria.id, call.id, "x", null))))).every((one) => one === "refused"));
    check("not for a call where she was the customer", (await outcome(save(maria.id, hisOwn.id, "x", null))) === "refused");
    check("the customer cannot write one for her call, nor another host, nor someone unknown", (await Promise.all([sam.id, nora.id, olga.id].map((id) => outcome(save(id, older.id, "x", null))))).every((one) => one === "refused"));
    check("something that is not a call's number is refused, not an error", (await outcome(save(maria.id, "not-an-id", "x", null))) === "refused" && (await outcome(save(maria.id, randomUUID(), "x", null))) === "refused");
    check("only her two notes are stored", (await rowsOf(maria.id)).length === 2 && (await db.select().from(notes).where(inArray(notes.hostId, [sam.id, nora.id, olga.id]))).length === 0);

    // ----------------------------------------------------------------------
    console.log("\n2. Two pages open, and an emptied note");
    const second = `Cut it to 25 seconds ${RUN}`;
    check("a save from a page that shows the stored note goes through", (await outcome(save(maria.id, older.id, second, first))) === "saved");
    check("a save from a page that still shows the older text is refused, and writes over nothing", (await outcome(save(maria.id, older.id, "from the other page", first))) === "changed" && (await rowsOf(maria.id)).some((row) => row.text === second));
    check("a first save from a page that showed no note is refused too, once there is one", (await outcome(save(maria.id, older.id, "from an empty page", null))) === "changed");
    check("emptied, the note is gone", (await save(maria.id, running.id, "", early)) === null && !(await rowsOf(maria.id)).some((row) => row.callId === running.id));

    // ----------------------------------------------------------------------
    console.log("\n3. What she reads");
    const lasting = `Training for a marathon ${RUN}`;
    const none = N.latestOf((await N.newestCallNotes(maria.id, [tess.id])).get(tess.id), null);
    check("beside a coming call with someone she has no note about: nothing", none === null);
    await saveHostNote({ hostId: maria.id, customerId: tess.id, text: lasting, shown: null, now: new Date() });
    await saveHostNote({ hostId: maria.id, customerId: sam.id, text: lasting, shown: null, now: new Date() });
    const fallsBack = N.latestOf((await N.newestCallNotes(maria.id, [tess.id])).get(tess.id), lasting);
    check("with a lasting note and no call's note: the lasting note, without a day", fallsBack?.text === lasting && fallsBack.callAt === null);
    const latest = await N.newestCallNotes(maria.id, [sam.id, tess.id]);
    check("with a call's note: that one, with its call's start", latest.size === 1 && latest.get(sam.id)?.text === second && latest.get(sam.id)?.callAt === older.startsAt.toISOString(), [...latest]);
    const third = `Thumbnails next ${RUN}`;
    await save(maria.id, newer.id, third, null);
    check("the newest call that has a note wins", (await N.newestCallNotes(maria.id, [sam.id])).get(sam.id)?.text === third);
    check("another host reads none of hers", (await N.newestCallNotes(nora.id, [sam.id])).size === 0 && (await N.newestCallNotes(sam.id, [maria.id])).size === 0);

    const hers = await N.notesWith(maria.id, sam.id, new Date());
    check(
      "her notes about Sam: the lasting note, and their four calls, the newest first",
      hers?.lasting === lasting && JSON.stringify(hers.calls.map((one) => one.callId)) === JSON.stringify([running.id, newer.id, hisOwn.id, older.id]),
      hers?.calls.map((one) => one.callId),
    );
    const byId = new Map(hers?.calls.map((one) => [one.callId, one]));
    check("a call she hosted has her note and the words he asked with; one with neither has neither", byId.get(older.id)?.text === second && byId.get(older.id)?.words === words && byId.get(newer.id)?.text === third && byId.get(newer.id)?.words === null && byId.get(running.id)?.text === null);
    check("the call where she was the customer is its day alone: no note and no words", byId.get(hisOwn.id)?.hosted === false && byId.get(hisOwn.id)?.text === null && byId.get(hisOwn.id)?.words === null);
    check("she may keep none about someone who never asked her for a call", (await N.notesWith(maria.id, olga.id, new Date())) === null);

    const samsPage = await page(`/contacts/${sam.id}`, maria);
    check("the page about Sam holds the lasting note, both call notes and his words", samsPage.status === 200 && [lasting, second, third, words].every((one) => samsPage.text.includes(one)) && samsPage.text.includes(`data-call-note="${older.id}"`) && samsPage.text.includes(`data-call-day="${hisOwn.id}"`));
    check("nobody else can open it", (await page(`/contacts/${sam.id}`, olga)).status === 404);
    const hisPage = await page(`/contacts/${maria.id}`, sam);
    check("Sam, who hosted her once, has a page about her: with nothing she wrote on it", hisPage.status === 200 && ![lasting, second, third].some((one) => hisPage.text.includes(one)) && hisPage.text.includes(`data-call-note="${hisOwn.id}"`) && hisPage.text.includes(`data-call-day="${older.id}"`));
    const results = await page(`/calls/${newer.id}/results`, maria);
    check("the page after a call opens that call's own note, then her lasting note", results.status === 200 && results.text.includes(`data-call-note="${newer.id}"`) && results.text.indexOf(third) > 0 && results.text.indexOf(third) < results.text.indexOf(lasting), results.status);
    const missedResults = await page(`/calls/${missed.id}/results`, maria);
    check("after a missed call: her lasting note, and no note for that call", missedResults.status === 200 && missedResults.text.includes(lasting) && !missedResults.text.includes(`data-call-note="${missed.id}"`), missedResults.status);
    check("with no note for that call, their other calls are not listed there either", !missedResults.text.includes("data-earlier-calls") && !missedResults.text.includes("data-call-note="));
    const olderResults = await page(`/calls/${older.id}/results`, maria);
    check("looked at again later, an older call's page lists only the calls before it: none here, and never a newer one", olderResults.text.includes(`data-call-note="${older.id}"`) && !olderResults.text.includes(`data-call-note="${newer.id}"`) && !olderResults.text.includes("data-earlier-calls"));
    check("the newer call's page folds the two before it away", results.text.includes('data-earlier-calls="2"'));
    const hisResults = await page(`/calls/${newer.id}/results`, sam);
    check("the customer's page after that call, and his own lists, contain none of it", hisResults.status === 200 && ![lasting, second, third, "data-host-note"].some((one) => hisResults.text.includes(one)) && ![lasting, second, third].some((one) => hisPage.text.includes(one)));

    // ----------------------------------------------------------------------
    console.log("\n4. In a browser: typing into a call's note");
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
    /** Waits until something is so in the page; false when it never is. */
    const until = async (expression: string, tries = 60) => {
      for (let i = 0; i < tries; i++) {
        if ((await inPage<boolean>(expression)) === true) return true;
        await pause(250);
      }
      return false;
    };
    await chromeDo("Page.enable");
    await chromeDo("Network.enable");
    for (const [name, value] of maria.jar) await chromeDo("Network.setCookie", { name, value, url: BASE });
    await chromeDo("Emulation.setDeviceMetricsOverride", { width: 390, height: 2000, deviceScaleFactor: 1, mobile: true });
    await chromeDo("Page.navigate", { url: `${BASE}/contacts/${sam.id}` });
    const box = `[data-call-note="${running.id}"]`;
    if (!(await until(`document.readyState === "complete" && document.querySelectorAll(${JSON.stringify(`${box} textarea`)}).length === 1`, 80))) throw new Error("The page about Sam never appeared in the browser.");
    // The page's fields answer only once the page has woken up.
    await pause(1500);
    check("phone-sized: nothing is wider than the screen", (await inPage<boolean>("document.documentElement.scrollWidth <= window.innerWidth")) === true);
    check('the call without a note says "Add a note…" in grey, under its day', (await inPage<string>(`document.querySelector(${JSON.stringify(`${box} textarea`)}).placeholder`)) === "Add a note…");
    const typedWords = `Typed in the browser ${RUN}`;
    await inPage(`document.querySelector(${JSON.stringify(`${box} textarea`)}).focus()`);
    await chromeDo("Input.insertText", { text: typedWords });
    const statusIs = (word: string) => `document.querySelector(${JSON.stringify(`${box} [data-note-status]`)})?.textContent.trim() === ${JSON.stringify(word)}`;
    check('typed into it, it says "Saved" by itself, with no Save button', (await until(statusIs("Saved"))) && (await inPage<number>(`document.querySelectorAll(${JSON.stringify(`${box} button[type=submit]`)}).length`)) === 0);
    check("and it is stored for that call, while the lasting note and the other calls' notes are as they were", (await rowsOf(maria.id)).some((row) => row.callId === running.id && row.text === typedWords) && (await rowsOf(maria.id)).some((row) => row.callId === older.id && row.text === second) && (await N.notesWith(maria.id, sam.id, new Date()))?.lasting === lasting);
    // As if another page of hers had changed this note meanwhile.
    await db.update(notes).set({ text: `Changed elsewhere ${RUN}` }).where(and(eq(notes.hostId, maria.id), eq(notes.callId, running.id)));
    await chromeDo("Input.insertText", { text: " and more" });
    check("a note changed somewhere else meanwhile is not written over: the page says so, and keeps what she typed", (await until(`(document.querySelector(${JSON.stringify(`${box} [role=alert]`)})?.textContent ?? "").includes("changed somewhere else")`)) && (await rowsOf(maria.id)).some((row) => row.callId === running.id && row.text === `Changed elsewhere ${RUN}`) && (await inPage<string>(`document.querySelector(${JSON.stringify(`${box} textarea`)}).value`)) === `${typedWords} and more`);
    // Off the field, so that the page asks nothing when the browser is closed.
    await chromeDo("Page.navigate", { url: "about:blank" }).catch(() => undefined);
    socket.close();

    // ----------------------------------------------------------------------
    console.log("\n3b. What he paid (rule 23)");
    const { paidTo: paidByMoney } = await import("../src/lib/people/paid");
    // What one person paid, by money since plans/182, part 12. Everything here is in US dollars: that one amount, or nothing.
    const paidTo = async (hostId: string, customerId: string): Promise<number> => {
      const sums = await paidByMoney(hostId, customerId);
      return sums.length === 0 ? 0 : sums.length === 1 && sums[0].currency === "usd" ? sums[0].cents : NaN;
    };
    const paidOn = (text: string) => text.match(/data-paid="(\d+)"/)?.[1] ?? null;
    check("nothing paid yet: no such line on his page, and none on Tess's", paidOn(samsPage.text) === null && !samsPage.text.includes("in total") && (await paidTo(maria.id, sam.id)) === 0);
    const noFee = { feePercentBps: 0, feeFixedCents: 0, feeForeignCardBps: 0 };
    const charged = (row: { id: string; startsAt: Date; endsAt: Date }, cents: number, refundedCents = 0) =>
      db.insert(schema.payments).values({ callId: row.id, coversFrom: row.startsAt, coversUntil: row.endsAt, pricePer15Cents: 2000, bookedCents: cents, ...noFee, status: "charged", chargedCents: cents, chargedAt: row.endsAt, originalFeeCents: 0, originalHostShareCents: cents, refundedCents });
    const moneyIds = { contributions: [] as string[], tipPayments: [] as string[], memberships: [] as string[], months: [] as string[], projects: [] as string[] };
    try {
      // His calls with her: $40.00 of which $10.00 went back, and one that is only held. A call he hosted, which SHE
      // paid, and a call of his with another host are no part of it.
      await charged(older, 4000, 1000);
      await db.insert(schema.payments).values({ callId: running.id, coversFrom: running.startsAt, coversUntil: running.endsAt, pricePer15Cents: 2000, bookedCents: 4000, ...noFee, status: "held" });
      await charged(hisOwn, 4000);
      await charged(norasCall, 4000);
      // A tip of $5.00 to her, and $7.00 to her project, which is not counted.
      const takenAt = new Date(now.getTime() - DAY);
      const given = { hostId: maria.id, contributorId: sam.id, status: "ended", endedAt: takenAt, endedHow: "paid" };
      const [tip] = await db.insert(schema.contributions).values({ ...given, amountCents: 500, kind: "tip", callId: older.id, tipCents: 455, requestKey: randomUUID() }).returning({ id: schema.contributions.id });
      moneyIds.contributions.push(tip.id);
      const [project] = await db.insert(schema.projects).values({ hostId: maria.id, name: `Callnote project ${RUN}`, startedAt: new Date(now.getTime() - 30 * DAY) }).returning({ id: schema.projects.id });
      moneyIds.projects.push(project.id);
      const [once] = await db.insert(schema.contributions).values({ ...given, amountCents: 700, kind: "once", projectId: project.id, requestKey: randomUUID() }).returning({ id: schema.contributions.id });
      moneyIds.contributions.push(once.id);
      const taken = (contributionId: string, cents: number) =>
        db.insert(schema.contributionPayments).values({ contributionId, number: 1, originKey: `callnote-${randomUUID()}`, amountCents: cents, ...noFee, stripeChargeId: `ch_callnote${randomUUID().replace(/-/g, "")}`, status: "taken", takenAt, takenCents: cents }).returning({ id: schema.contributionPayments.id });
      const [tipPayment] = await taken(tip.id, 500);
      moneyIds.tipPayments.push(tipPayment.id);
      const [oncePayment] = await taken(once.id, 700);
      moneyIds.tipPayments.push(oncePayment.id);
      // A membership month of $60.00: $10.00 paid back, of which the founder closed $3.00 as never owed, and $5.00 still owed back.
      const [membership] = await db.insert(schema.memberships).values({ hostId: maria.id, customerId: sam.id, status: "ended", period: 1 }).returning({ id: schema.memberships.id });
      moneyIds.memberships.push(membership.id);
      const [agreement] = await db.insert(schema.membershipAgreements).values({ membershipId: membership.id, requestId: randomUUID(), kind: "joined", offerVersion: 1, pricePer15Cents: 750, minutes: 120, firstMonthNumber: 1, at: new Date(now.getTime() - 40 * DAY) }).returning({ id: schema.membershipAgreements.id });
      const [month] = await db
        .insert(schema.membershipMonths)
        .values({ membershipId: membership.id, period: 1, number: 1, agreementId: agreement.id, originKey: `callnote-${randomUUID()}`, pricePer15Cents: 750, includedMinutes: 120, totalCents: 6000, ...noFee, status: "closed", startsAt: new Date(now.getTime() - 35 * DAY), endsAt: new Date(now.getTime() - 5 * DAY), takenAt, takenCents: 6000, usedCents: 4500, paidBackCents: 1000, toPayBackCents: 500 } as typeof schema.membershipMonths.$inferInsert)
        .returning({ id: schema.membershipMonths.id });
      moneyIds.months.push(month.id);
      await db.insert(schema.membershipRefunds).values({ monthId: month.id, sourceKey: `callnote-${randomUUID()}`, amountCents: 300, reason: "check", status: "done", stoppedAt: takenAt, finishedAt: takenAt, byHand: "not_owed" });
      // $30.00 for the call, $5.00 the tip, and of the month $60.00 less $7.00 that went back and $5.00 owed back: $83.00.
      const paidPage = await page(`/contacts/${sam.id}`, maria);
      check(
        "his page says what he paid her in all: the call less its refund, the tip, and the month less what went back or is owed back",
        (await paidTo(maria.id, sam.id)) === 8300 && paidOn(paidPage.text) === "8300" && paidPage.text.includes(`${sam.name} supported me with $83.00 in total`),
        `${await paidTo(maria.id, sam.id)} / ${paidOn(paidPage.text)}`,
      );
      check("a held payment, a gift to her project, a call he hosted and his call with another host are no part of it", (await paidTo(nora.id, sam.id)) === 4000 && (await paidTo(maria.id, tess.id)) === 0 && paidOn((await page(`/contacts/${tess.id}`, maria)).text) === null);
      const herOnHis = await page(`/contacts/${maria.id}`, sam);
      check("Sam, who hosted her once, reads on his page about her what SHE paid him: that one call", (await paidTo(sam.id, maria.id)) === 4000 && paidOn(herOnHis.text) === "4000", paidOn(herOnHis.text));
      const customerSees = [await page(`/calls/${older.id}/results`, sam), await page("/contacts", sam), await page("/", sam)];
      check("it is on no page of the list, of a call or of the home page", !(await page("/contacts", maria)).text.includes("in total") && !(await page("/", maria)).text.includes("supported me with") && customerSees.every((one) => !one.text.includes("data-paid")));
      // His bank takes the tip back for good.
      await db.insert(schema.disputes).values({ id: `dp_callnote${RUN}`, contributionPaymentId: tipPayment.id, hostId: maria.id, customerId: sam.id, amountCents: 500, reason: "general", stage: "chargeback", status: "lost", openedAt: takenAt, outcome: "lost", endedAt: now } as typeof schema.disputes.$inferInsert);
      check("a charge his bank took back for good is no longer counted", (await paidTo(maria.id, sam.id)) === 7800 && paidOn((await page(`/contacts/${sam.id}`, maria)).text) === "7800");
    } finally {
      const all = made.length ? made : ["-"];
      const quiet = (work: PromiseLike<unknown>) => Promise.resolve(work).then(() => undefined, (error: Error) => console.log(`  (clean-up of the money: ${error.message.slice(0, 200)})`));
      await quiet(db.delete(schema.disputes).where(inArray(schema.disputes.hostId, all)));
      if (moneyIds.months.length) await quiet(db.delete(schema.membershipRefunds).where(inArray(schema.membershipRefunds.monthId, moneyIds.months)));
      if (moneyIds.months.length) await quiet(db.delete(schema.membershipMonths).where(inArray(schema.membershipMonths.id, moneyIds.months)));
      if (moneyIds.memberships.length) await quiet(db.delete(schema.membershipAgreements).where(inArray(schema.membershipAgreements.membershipId, moneyIds.memberships)));
      if (moneyIds.memberships.length) await quiet(db.delete(schema.memberships).where(inArray(schema.memberships.id, moneyIds.memberships)));
      if (moneyIds.tipPayments.length) await quiet(db.delete(schema.contributionPayments).where(inArray(schema.contributionPayments.id, moneyIds.tipPayments)));
      if (moneyIds.contributions.length) await quiet(db.delete(schema.contributions).where(inArray(schema.contributions.id, moneyIds.contributions)));
      if (moneyIds.projects.length) await quiet(db.delete(schema.projects).where(inArray(schema.projects.id, moneyIds.projects)));
      if (callIds.length) await quiet(db.delete(schema.payments).where(inArray(schema.payments.callId, callIds)));
    }
    check("with the test money removed, the line is gone again", (await paidTo(maria.id, sam.id)) === 0 && paidOn((await page(`/contacts/${sam.id}`, maria)).text) === null);

    // ----------------------------------------------------------------------
    console.log("\n5. A block");
    await block({ blockerId: sam.id, blockedId: maria.id, now: new Date() });
    check("blocked by Sam: she reads none of it, beside a call or on a page, and cannot write", (await N.notesWith(maria.id, sam.id, new Date())) === null && (await N.newestCallNotes(maria.id, [sam.id])).size === 0 && (await page(`/contacts/${sam.id}`, maria)).status === 404 && (await outcome(save(maria.id, older.id, "x", second))) === "refused");
    await unblock(sam.id, maria.id);
    check("with the block gone it is all back, unchanged", (await N.newestCallNotes(maria.id, [sam.id])).get(sam.id)?.text === `Changed elsewhere ${RUN}` && (await rowsOf(maria.id)).length === 3);

    // ----------------------------------------------------------------------
    console.log("\n6. A wiped account");
    await db.insert(notes).values([
      { hostId: nora.id, callId: norasCall.id, text: `Nora's note ${RUN}` },
      { hostId: maria.id, callId: withTess.id, text: `About Tess ${RUN}` },
    ]);
    const pretendStripe = { idCheckRemoved: async () => "removed" as const, customerRemoved: async () => true };
    /** The person deletes their account, and the round that removes their details runs as if it were 30 days later. */
    const deleteAndWipe = async (who: { id: string }) => {
      await closing.closeAccount({ userId: who.id, by: who.id, byOwner: true });
      return Wiping.wipe(who.id, new Date(Date.now() + 30 * DAY), pretendStripe);
    };
    const wipedSam = await deleteAndWipe(sam);
    const afterSam = await db.select().from(notes).where(inArray(notes.hostId, [maria.id, nora.id]));
    check("the customer's account is wiped: every host's note for a call with him is deleted; her note about someone else stays", wipedSam !== "not_due" && afterSam.length === 1 && afterSam[0].callId === withTess.id, [wipedSam, afterSam.map((row) => row.callId)]);
    const wipedMaria = await deleteAndWipe(maria);
    check("the host's account is wiped: her notes are deleted", wipedMaria !== "not_due" && (await rowsOf(maria.id)).length === 0, wipedMaria);
  } finally {
    chrome.kill();
    const ids = made.length ? made : ["-"];
    const quietly = (work: PromiseLike<unknown>) => Promise.resolve(work).then(() => undefined, (error: Error) => console.log(`  (clean-up: ${error.message.slice(0, 160)})`));
    await quietly(db.delete(notes).where(inArray(notes.hostId, ids)));
    await quietly(db.delete(schema.hostNotes).where(or(inArray(schema.hostNotes.hostId, ids), inArray(schema.hostNotes.customerId, ids))));
    await quietly(db.delete(schema.blocks).where(or(inArray(schema.blocks.blockerId, ids), inArray(schema.blocks.blockedId, ids))));
    await quietly(db.delete(schema.bookings).where(or(inArray(schema.bookings.hostId, ids), inArray(schema.bookings.customerId, ids))));
    if (callIds.length) await quietly(db.delete(schema.attendanceEvents).where(inArray(schema.attendanceEvents.callId, callIds)));
    if (callIds.length) await quietly(db.delete(schema.calls).where(inArray(schema.calls.id, callIds)));
    await quietly(db.delete(schema.hostSettings).where(inArray(schema.hostSettings.userId, ids)));
    await quietly(db.delete(schema.hostProfiles).where(inArray(schema.hostProfiles.userId, ids)));
    await quietly(db.delete(schema.emailOutbox).where(or(like(schema.emailOutbox.to, `callnote-${RUN}-%`), ...ids.map((id) => eq(schema.emailOutbox.dedupeKey, `${Wiping.LAST_EMAIL_KEY}${id}`)))));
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
