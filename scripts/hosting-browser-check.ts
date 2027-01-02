/**
 * Testing tool: a host's pages as a real browser draws them, for plans/75-easier-to-use.md, Part 5b. That a link
 * jumps to its section can only be seen in a browser, so this tool opens the pages in a hidden Chrome, steered over
 * Chrome's own debugging port (as scripts/home-browser-check.ts does), and looks at:
 *
 *   - the Hosting page: no row of links that jump to its parts (taken out on 25 December 2026), three links under
 *     its heading, and the parts other pages lead to still there, on a computer and on a phone;
 *   - the names: the page of weekly hours is "Available hours" in its title and in every link that leads to it,
 *     and the home page's shortcut to Hosting is "Hosting settings";
 *   - two customers with one name: each stands in "A time set aside for one person" with the day of their own last call, in
 *     the host's calendar time zone, and the long lines fit a phone's screen.
 *   - the calendar she sets her hours on (plans/94-available-hours-calendar.md), with a real mouse: "Add hours" without
 *     dragging; a block painted by pressing and dragging, for one date only; a block's edge dragged, for every week;
 *     a block that is there pressed and removed, which takes that date off, or some weeks (plans/190); a date closed from its
 *     name; a link that leads away asking first; the step for her members shown on the same page, refused and then
 *     saved; and on a phone three days and a tap that makes one hour.
 *     (HOURS_PICTURES=/a/folder also writes pictures of the page there, for a look by eye.)
 *   - "A time set aside for one person" (plans/97-keep-a-time-on-a-calendar.md): choosing a person shows their card, and only
 *     for someone she can keep a time for; a press on the calendar puts the call there and fills the typed field; a
 *     typed time moves the block; the block is dragged to another day; "Keep this time" keeps exactly that time; a
 *     block on a taken time, or too soon, says so, and the server refuses it; on a phone three days and a tap.
 *
 * It makes one host (a real sign-up; the rest written straight to the database) and two customers, needs no Stripe,
 * and removes what it made. It needs Google Chrome on this computer (CHROME=/path/to/chrome otherwise).
 *
 * Usage: npx tsx scripts/hosting-browser-check.ts            (the app on http://localhost:3000)
 *        npx tsx scripts/hosting-browser-check.ts --app=http://localhost:3210
 */
import { config } from "dotenv";
config({ path: ".env.local", quiet: true });

import { spawn } from "node:child_process";
import { randomBytes, randomUUID } from "node:crypto";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { and, desc, eq, inArray, like, or } from "drizzle-orm";
import { TERMS_VERSION } from "../src/lib/terms";
import { requireLocalDatabase } from "./local-only";

const BASE = process.argv.find((arg) => arg.startsWith("--app="))?.slice("--app=".length).replace(/\/$/, "") ?? "http://localhost:3000";
const CHROME = process.env.CHROME ?? "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";
const RUN = randomUUID().slice(0, 8);
const MINUTE = 60_000;
const DAY = 24 * 60 * MINUTE;
const PORT = 9300 + Math.floor(Math.random() * 600);
/** The host's calendar time zone. The hidden Chrome is given another one: the day beside a name must not follow the browser. */
const ZONE = "America/New_York";
const BROWSER_ZONE = "Asia/Tokyo";
/** The one name both customers have. A long one: with the day beside it, the line is wider than a phone. */
const NAME = "Alexandra Montgomery-Fitzwilliam";
/** The older customer's call, a fixed moment: January 15 in Tokyo and by the world clock, still January 14 in New York. */
const OLDER_CALL = new Date("2026-01-15T02:00:00Z");

let failures = 0;
function check(label: string, ok: boolean, detail = "") {
  console.log(`${ok ? "  ok  " : " FAIL "} ${label}${!ok && detail ? `  (${detail})` : ""}`);
  if (!ok) failures++;
}
const pause = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));
type Jar = Map<string, string>;

/** One request to the app, the way a browser would send it. Cookies are kept in the jar. */
async function send(path: string, options: { body?: unknown; jar?: Jar } = {}) {
  const headers: Record<string, string> = { origin: BASE };
  if (options.body !== undefined) headers["content-type"] = "application/json";
  if (options.jar?.size) headers.cookie = [...options.jar].map(([k, v]) => `${k}=${v}`).join("; ");
  const response = await fetch(path.startsWith("http") ? path : `${BASE}${path}`, { method: options.body !== undefined ? "POST" : "GET", headers, body: options.body !== undefined ? JSON.stringify(options.body) : undefined, redirect: "manual" });
  for (const cookie of response.headers.getSetCookie()) {
    const [pair] = cookie.split(";");
    const at = pair.indexOf("=");
    options.jar?.set(pair.slice(0, at).trim(), pair.slice(at + 1));
  }
  return response.status;
}

async function main() {
  requireLocalDatabase();
  const { db, schema } = await import("../src/db");
  const { dayInZone } = await import("../src/lib/booking/calendar");
  const { removeTestsOf } = await import("../src/lib/connection/tests");
  if ((await send("/login").catch(() => 0)) !== 200) throw new Error(`The app is not running at ${BASE}. Start it first.`);
  const now = new Date();
  const made: string[] = [];
  const callIds: string[] = [];
  const profile = mkdtempSync(join(tmpdir(), "hosting-browser-check-"));
  // A Chrome of its own, with its own empty profile: no login of anyone's browser is touched.
  const chrome = spawn(CHROME, ["--headless=new", `--remote-debugging-port=${PORT}`, `--user-data-dir=${profile}`, "--no-first-run", "--lang=en-US", "about:blank"], { stdio: "ignore" });

  try {
    await db.delete(schema.rateLimit);
    // Maria signs up the way the form does, and opens the link in the confirmation email.
    const maria = { name: `Maria Jumps ${RUN}`, email: `hostingbrowser-${RUN}-maria@example.test`, jar: new Map() as Jar, id: "" };
    await send("/api/auth/sign-up/email", { body: { name: maria.name, email: maria.email, password: randomBytes(12).toString("base64url"), callbackURL: "/welcome" } });
    let link = "";
    for (let i = 0; i < 25 && !link; i++) {
      const found = await db.select().from(schema.emailOutbox).where(and(eq(schema.emailOutbox.to, maria.email), like(schema.emailOutbox.subject, "%Confirm your email%"))).orderBy(desc(schema.emailOutbox.createdAt));
      link = found[0]?.body.match(/https?:\/\/\S+/)?.[0] ?? "";
      if (!link) await pause(200);
    }
    if (!link) throw new Error(`No confirmation email for ${maria.email}`);
    await send(link, { jar: maria.jar });
    maria.id = (await db.select().from(schema.user).where(eq(schema.user.email, maria.email)))[0].id;
    made.push(maria.id);
    await db.update(schema.user).set({ adultConfirmedAt: now, termsAcceptedAt: now, termsVersion: TERMS_VERSION, timeZone: ZONE }).where(eq(schema.user.id, maria.id));
    await db.insert(schema.hostProfiles).values({ userId: maria.id, handle: `hj${RUN}`, handleKey: `hj${RUN}`, displayName: "Maria Display", pricePer15Cents: 0, status: "approved", usConfirmedAt: now });

    // Two customers with one name. Each had a call with her that happened: one 2 days ago, one last January.
    const customer = async (mark: string, startsAt: Date) => {
      const id = `hj-${RUN}-${mark}`;
      await db.insert(schema.user).values({ id, name: NAME, email: `hostingbrowser-${RUN}-${mark}@example.test`, emailVerified: true, adultConfirmedAt: now, termsAcceptedAt: now, termsVersion: TERMS_VERSION, timeZone: ZONE });
      made.push(id);
      const endsAt = new Date(startsAt.getTime() + 30 * MINUTE);
      const [call] = await db.insert(schema.calls).values({ hostId: maria.id, customerId: id, startsAt, endsAt, roomName: `hostingbrowser-${randomUUID()}`, pricePer15Cents: 0, closedAt: new Date(endsAt.getTime() + MINUTE) }).returning();
      callIds.push(call.id);
      await db.insert(schema.bookings).values({ hostId: maria.id, customerId: id, startsAt, endsAt, lengthMinutes: 30, breakMinutes: 5, pricePer15Cents: 0, totalCents: 0, freeCancelMinutes: 0, stage: "accepted", requestKey: randomUUID(), callId: call.id, requestedAt: new Date(startsAt.getTime() - DAY) });
      for (const who of [maria.id, id]) {
        await db.insert(schema.attendanceEvents).values({ provider: "livekit", providerEventId: `EV_${randomUUID()}`, callId: call.id, type: "participant_joined", roomSessionId: "RM_hostingbrowser", participantIdentity: who, participantSessionId: `PA_${randomUUID().slice(0, 8)}`, providerTime: startsAt, payload: "{}" });
      }
      return { id, lastCall: startsAt };
    };
    const newer = await customer("newer", new Date(Math.floor((Date.now() - 2 * DAY) / 1000) * 1000));
    const older = await customer("older", OLDER_CALL);

    // The hidden Chrome, steered over its debugging port.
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
    // A question the page asks with the browser's own box ("Leave this page?"): written down, and answered with "Cancel".
    const asked: string[] = [];
    socket.onmessage = (event) => {
      const message = JSON.parse(String(event.data)) as { id?: number; result?: Record<string, unknown>; method?: string; params?: { message?: string } };
      if (message.id !== undefined) waiting.get(message.id)?.(message.result ?? {});
      else if (message.method === "Page.javascriptDialogOpening") {
        asked.push(message.params?.message ?? "");
        void chromeDo("Page.handleJavaScriptDialog", { accept: false }).catch(() => {});
      }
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
    /** Opens a page so many pixels wide, in a window 800 pixels high, and waits until what is looked for is drawn. */
    const open = async (width: number, path: string, drawn: string) => {
      await chromeDo("Emulation.setDeviceMetricsOverride", { width, height: 800, deviceScaleFactor: 1, mobile: width < 500 });
      await chromeDo("Page.navigate", { url: `${BASE}${path}` });
      for (let i = 0; i < 80; i++) {
        await pause(250);
        if (await inPage<boolean>(`location.pathname === ${JSON.stringify(path)} && document.querySelector(${JSON.stringify(drawn)}) !== null`)) return;
      }
      throw new Error(`${path} was never drawn in the browser.`);
    };
    /** The words of every link on the page that leads to this address. */
    const linksTo = (href: string) => inPage<string[]>(`[...document.querySelectorAll('a[href="${href}"]')].map((a) => a.textContent.trim().replace(/\\s+/g, " "))`);
    await chromeDo("Page.enable");
    await chromeDo("Network.enable");
    await chromeDo("Emulation.setTimezoneOverride", { timezoneId: BROWSER_ZONE });
    for (const [name, value] of maria.jar) await chromeDo("Network.setCookie", { name, value, url: BASE });

    // ----------------------------------------------------------------------
    for (const [width, where] of [[1280, "a computer"], [390, "a phone"]] as const) {
      console.log(`\nThe Hosting page on ${where}: a short list of rows that open in place`);
      await open(width, "/host", "section#paid");
      // The row "On this page:" is gone (the founder, 25 December 2026: "way too much stuff on there").
      const top = await inPage<{ row: boolean; lead: boolean; links: string[]; box: boolean }>(`({ row: document.querySelector("[data-jump-links]") !== null, lead: document.body.innerText.includes("On this page"), links: [...document.querySelectorAll("[data-hosting-links] a")].map((a) => a.textContent.trim()), box: document.querySelector("[data-getting-started]") !== null || document.body.innerText.includes("Getting started") })`);
      check("there is no row of links that jump to the page's parts, and no \"Getting started\" box", !top.row && !top.lead && !top.box);
      check("at the foot stand the three links that lead to other pages, and nothing else", top.links.join(" | ") === "Requests for calls | Available hours | Test my connection", top.links.join(" | "));
      // plans/183-hosting-rows-open-in-place.md: each part is a row; a press opens it where it stands, and a second press closes it.
      const rows = () => inPage<string[]>(`[...document.querySelectorAll("[data-part]")].map((part) => part.id + (part.querySelector("details").open ? " open" : ""))`);
      check("opened plainly, every part is a closed row", (await rows()).length >= 5 && !(await rows()).some((row) => row.endsWith(" open")), (await rows()).join());
      // A real press of the mouse on the row, as she does it.
      const rowAt = await inPage<{ x: number; y: number }>(`(() => { const row = document.querySelector("#cancelling summary"); row.scrollIntoView({ block: "center" }); const box = row.getBoundingClientRect(); return { x: box.left + 40, y: box.top + box.height / 2 }; })()`);
      for (const type of ["mousePressed", "mouseReleased"]) await chromeDo("Input.dispatchMouseEvent", { type, x: rowAt.x, y: rowAt.y, button: "left", clickCount: 1 });
      await pause(200);
      const opened = await inPage<{ rows: string[]; seen: boolean; path: string }>(`(() => { const form = document.querySelector("#cancelling form").getBoundingClientRect(); return { rows: [...document.querySelectorAll("[data-part]")].filter((part) => part.querySelector("details").open).map((part) => part.id), seen: form.height > 0 && form.top >= 0 && form.top < window.innerHeight, path: location.pathname }; })()`);
      check("a press on a row opens that part in place: its form is in sight, on the same page, and no other part opens", opened.rows.join() === "cancelling" && opened.seen && opened.path === "/host", `${opened.rows.join()} ${opened.seen} ${opened.path}`);
      await inPage(`document.querySelector("#cancelling summary").click()`);
      check("a second press closes it again", !(await rows()).some((row) => row.endsWith(" open")));
      // A link from another page that names a part ("Earnings" on Home, an email's link to the membership part) opens that part.
      // (Come from another page, as such a link does: the same page with only another part named is no new page to the browser.)
      await open(width, "/host/requests", "h1");
      await chromeDo("Page.navigate", { url: `${BASE}/host#paid` });
      for (let i = 0; i < 80 && !(await inPage<boolean>(`location.pathname === "/host" && document.querySelector("#paid details[open]") !== null`)); i++) await pause(250);
      await pause(300);
      const paidTop = await inPage<number>(`document.querySelector("#paid").getBoundingClientRect().top`);
      check("a link that names a part opens that part, and only that one, and the part is in sight", (await rows()).filter((row) => row.endsWith(" open")).join() === "paid open" && paidTop >= 0 && paidTop < 800, `${(await rows()).join()} top ${paidTop}`);
      await inPage(`location.hash = "#membership"`);
      await pause(300);
      check("and so does a part named while the page is already open", (await rows()).filter((row) => row.endsWith(" open")).join() === "paid open,membership open", (await rows()).join());
      // Links on other pages still lead to these parts by name (Home to "paid", the membership page to "membership", "Getting started" to "profile"). Her accounts are no part here since plans/206.
      const sections = await inPage<string[]>(`[...document.querySelectorAll("section[id]")].map((s) => s.id)`);
      check("the parts other pages lead to keep their names", ["profile", "paid", "membership"].every((id) => sections.includes(id)) && !sections.includes("social"), sections.join());
      check("the page is not wider than the window", await inPage<boolean>("document.documentElement.scrollWidth <= window.innerWidth"));
    }

    console.log("\nThe names");
    const fromHosting = await linksTo("/host/calendar");
    // The row of links at the top and the checklist are gone from the Hosting page (plans/183): one plain link at its foot is left.
    check('on the Hosting page, the one link to the page of weekly hours is called "Available hours"', fromHosting.join(" | ") === "Available hours", fromHosting.join(" | "));
    await open(1280, "/", "[data-host-shortcuts]");
    const shortcuts = await inPage<string[]>(`[...document.querySelectorAll("[data-host-shortcuts] p:first-child a")].map((a) => a.textContent.trim())`);
    // No "Your page" in the row since 29 December 2026: her address stands under it, written out, with "Share my link" beside it.
    check('the home page\'s shortcuts say "Available hours" and "Hosting settings", and no longer "My calendar" or "Settings"', shortcuts.join() === "Available hours,Earnings,Hosting settings" && (await linksTo("/host/calendar")).join() === "Available hours" && (await linksTo("/host")).includes("Hosting settings"), shortcuts.join());
    await open(1280, "/host/calendar", "[data-kept-times]");
    const named = await inPage<{ title: string; heading: string }>(`({ title: document.title, heading: document.querySelector("h1").textContent.trim() })`);
    check('the page itself is called "Available hours", in its heading and in the browser\'s tab', named.heading === "Available hours" && named.title.startsWith("Available hours"), `${named.heading} / ${named.title}`);

    console.log("\nTwo customers with one name");
    const listed = await inPage<Array<{ value: string; words: string }>>(`[...document.querySelectorAll('[data-kept-times] select[name="person"] option')].map((o) => ({ value: o.value, words: o.textContent.trim() }))`);
    check('the list begins with "Choose a person", which chooses nobody (plans/97)', listed[0]?.value === "" && listed[0]?.words === "Choose a person", `${listed[0]?.value} / ${listed[0]?.words}`);
    const options = listed.slice(1);
    check("both are in the list, the latest call first, each with the day of their own last call", options.length === 2 && options[0].words === `${NAME} (last call ${dayInZone(ZONE, newer.lastCall)})` && options[1].words.startsWith(`${NAME} (last call `) && options[0].words !== options[1].words, options.map((one) => one.words).join(" | "));
    // Written out, not worked out with the page's own helper: a call at 2:00 by the world clock on January 15 was on January 14 for her.
    check("the day is the day in her calendar's time zone (New York), not the browser's (Tokyo) and not the world clock's", options[1]?.words === `${NAME} (last call Jan 14, 2026)`, options[1]?.words);
    check("and each line chooses its own person: what is sent is the hidden key, never the words", options[0]?.value === newer.id && options[1]?.value === older.id);
    await open(390, "/host/calendar", "[data-kept-times]");
    // (Measured against the 390 pixels the window was given: a page that is too wide makes a phone's window count wider.)
    const fits = await inPage<{ page: number; right: number }>(`({ page: document.documentElement.scrollWidth, right: document.querySelector('[data-kept-times] select[name="person"]').getBoundingClientRect().right })`);
    check("on a phone the long lines do not push the list past the edge of the screen", fits.page <= 390 && fits.right <= 390, `the page is ${fits.page} wide, the list ends at ${Math.round(fits.right)}, of 390`);

    // ----------------------------------------------------------------------
    // "Available hours" is a calendar she paints on (plans/94-available-hours-calendar.md). Her calendar is New York's; the browser's clock is far from it.
    console.log("\nThe calendar she sets her hours on");
    const { momentIn } = await import("../src/lib/booking/calendar");
    const { CALENDAR_WORDS } = await import("../src/lib/booking/calendar-words");
    const { todayIn } = await import("../src/lib/booking/slots");
    const { addDays } = await import("../src/lib/home/calendar");
    const { dayLong, weekdayName, weekdayOfDay } = await import("../src/lib/home/hours-draft");
    // (The calendar's own sentences are the area "hours-grid" since plans/171, part 3, piece 3m.)
    const { HOURS_GRID_WORDS: GRID_WORDS, busySaid } = await import("../src/lib/home/hours-grid-words");
    const today = todayIn(ZONE, new Date());
    // For this part the browser's clock is one whose date is another date than New York's right now (of these two, 25 hours apart, one always is): "today" on the page can then only be her calendar's.
    const farZone = ["Pacific/Kiritimati", "Pacific/Pago_Pago"].find((zone) => todayIn(zone, new Date()) !== today) ?? BROWSER_ZONE;
    await chromeDo("Emulation.setTimezoneOverride", { timezoneId: farZone });
    check("for this part the browser's date is not the date in her calendar's time zone", todayIn(farZone, new Date()) !== today, `${farZone}: ${todayIn(farZone, new Date())}, New York: ${today}`);
    const weekday = weekdayOfDay(today);
    const inAWeek = addDays(today, 7);
    const inTwoWeeks = addDays(today, 14);
    const HOUR = 52;
    const week = async () => (await db.select().from(schema.weeklyHours).where(eq(schema.weeklyHours.hostId, maria.id))).map((h) => `${h.weekday}:${h.startMinute}-${h.endMinute}`).sort().join();
    const ownOf = async (day: string) => {
      const [row] = await db.select().from(schema.dayHours).where(and(eq(schema.dayHours.hostId, maria.id), eq(schema.dayHours.day, day)));
      return row ? row.hours.map((block) => `${block.startMinute}-${block.endMinute}`).join() : null;
    };
    const until = async (expression: string) => {
      for (let i = 0; i < 60; i++) {
        if (await inPage<boolean>(expression)) return true;
        await pause(150);
      }
      return false;
    };
    const there = (selector: string) => until(`document.querySelector(${JSON.stringify(selector)}) !== null`);
    const gone = (selector: string) => until(`document.querySelector(${JSON.stringify(selector)}) === null`);
    const press = (selector: string) => inPage(`document.querySelector(${JSON.stringify(selector)}).click()`);
    /** A field filled the way typing fills it: the page's own code hears it. */
    const fill = (selector: string, value: string) =>
      inPage(`(() => { const field = document.querySelector(${JSON.stringify(selector)}); const kind = field instanceof HTMLSelectElement ? HTMLSelectElement : field instanceof HTMLTextAreaElement ? HTMLTextAreaElement : HTMLInputElement; Object.getOwnPropertyDescriptor(kind.prototype, "value").set.call(field, ${JSON.stringify(value)}); field.dispatchEvent(new Event(field instanceof HTMLSelectElement ? "change" : "input", { bubbles: true })); })()`);
    const valueOf = (selector: string) => inPage<string>(`document.querySelector(${JSON.stringify(selector)})?.value ?? ""`);
    const wordsOf = (selector: string) => inPage<string>(`(document.querySelector(${JSON.stringify(selector)})?.textContent ?? "").replace(/\\s+/g, " ").trim()`);
    const boxOf = (selector: string) => inPage<{ left: number; top: number; width: number; height: number }>(`(() => { const box = document.querySelector(${JSON.stringify(selector)}).getBoundingClientRect(); return { left: box.left, top: box.top, width: box.width, height: box.height }; })()`);
    /** A real press of the mouse, dragged down (or up) the page, and let go. */
    const dragMouse = async (x: number, from: number, to: number) => {
      await chromeDo("Input.dispatchMouseEvent", { type: "mouseMoved", x, y: from, button: "none", buttons: 0 });
      await chromeDo("Input.dispatchMouseEvent", { type: "mousePressed", x, y: from, button: "left", buttons: 1, clickCount: 1 });
      for (let step = 1; step <= 6; step++) await chromeDo("Input.dispatchMouseEvent", { type: "mouseMoved", x, y: from + ((to - from) * step) / 6, button: "left", buttons: 1 });
      await chromeDo("Input.dispatchMouseEvent", { type: "mouseReleased", x, y: to, button: "left", buttons: 0, clickCount: 1 });
    };
    const saveAndWait = async () => {
      await press("[data-hours-save]");
      return there('[data-hours-said="saved"]');
    };
    await open(1280, "/host/calendar", "[data-hours-window]");
    const first = await inPage<{ columns: string; days: string; todayBold: boolean; words: string; zone: string | null; oldForm: boolean }>(
      `({ columns: document.querySelector("[data-hours-days]").dataset.hoursColumns, days: document.querySelector("[data-hours-days]").dataset.hoursDays, todayBold: document.querySelector('[data-hours-day="${today}"]')?.className.includes("font-bold") ?? false, words: document.body.innerText, zone: document.querySelector("[data-calendar-zone] select")?.selectedOptions[0]?.textContent ?? null, oldForm: document.querySelector('form input[name="from"][type="time"]:not(dialog *)') !== null || [...document.querySelectorAll("h2")].some((heading) => ["My weekly hours", "Add hours"].includes(heading.textContent.trim())) })`,
    );
    check("on a computer the calendar shows seven days, and today is today in her calendar's time zone (New York), whatever the browser's is", first.columns === "7" && first.days.split(",").includes(today) && first.todayBold, `${first.columns} ${first.days} today ${today}`);
    check("the opening sentence and the old form with its list are gone; her time zone stands over the calendar as a list to choose from, with no sentence about it (plans/193)", !first.words.includes("People can ask you for a call in the hours you set here") && !first.oldForm && !first.words.includes("Times are in your calendar's time zone") && first.zone === "Eastern Time (New York, Toronto)", `sentence ${first.words.includes("People can ask you")} form ${first.oldForm}`);
    check("a host with no hours is told nobody can book her", first.words.includes(CALENDAR_WORDS.noHours));

    // A press of the mouse that does not move, ten minutes past the hour: one hour from the quarter before, never a sliver of fifteen minutes.
    await inPage(`document.querySelector("[data-hours-window]").scrollIntoView({ block: "center" })`);
    await pause(200);
    let column = await boxOf(`[data-hours-column="${today}"]`);
    await dragMouse(column.left + column.width / 2, column.top + (9 + 10 / 60) * HOUR, column.top + (9 + 10 / 60) * HOUR);
    check("a press of the mouse that does not move makes one hour: 9:00 to 10:00 AM", (await there('[data-hours-box="new"]')) && (await valueOf('[data-hours-box] input[name="from"]')) === "09:00" && (await valueOf('[data-hours-box] input[name="to"]')) === "10:00", `${await valueOf('[data-hours-box] input[name="from"]')} to ${await valueOf('[data-hours-box] input[name="to"]')}`);
    await press("[data-calendar-close]");
    // (Until the page itself has put the box away: the next press must not come before that.)
    await gone("[data-hours-box]");

    // Without any dragging: "Add hours" opens the box, with the day as a field.
    await press("[data-hours-add]");
    await there('[data-hours-box="new"]');
    check('"Add hours" opens the box for a new block, on today, for every week unless she chooses the date', (await valueOf('[data-hours-box] select[name="day"]')) === today && (await inPage<boolean>(`document.querySelector('[data-hours-box] input[name="scope"][value="usual"]').checked`)) && (await wordsOf("[data-hours-box]")).includes(`Only ${dayLong(today)}`));
    await fill('[data-hours-box] input[name="from"]', "09:00");
    await fill('[data-hours-box] input[name="to"]', "12:00");
    await press("[data-hours-done]");
    check("the block is drawn, the page says it is not saved yet, and nothing is saved", (await there(`[data-hours-column="${today}"] [data-hours-block="540-720"]`)) && (await wordsOf("[data-hours-unsaved]")) === GRID_WORDS.unsaved && (await week()) === "");
    // (plans/162: no sentence in sight. The two buttons say it; someone who cannot see them appear is still told.)
    check('what is not saved shows as "Save changes" and "Cancel", with no sentence in sight', (await wordsOf("[data-hours-save]")) === "Save changes" && (await wordsOf("[data-hours-undo]")) === "Cancel" && (await inPage<boolean>(`(() => { const line = document.querySelector("[data-hours-unsaved]").parentElement; const box = line.getBoundingClientRect(); return line.getAttribute("role") === "status" && getComputedStyle(line).display !== "none" && box.width <= 1 && box.height <= 1; })()`)), `${await wordsOf("[data-hours-save]")} / ${await wordsOf("[data-hours-undo]")}`);
    check("Save saves it as hours for every week, and says so", (await saveAndWait()) && (await week()) === `${weekday}:540-720` && (await wordsOf("[data-hours-said]")) === CALENDAR_WORDS.hoursSaved && (await gone("[data-hours-unsaved]")), `${await week()} / ${await wordsOf("[data-hours-said]")}`);

    // The week after: the same weekday shows her usual block. She paints 2:00 to 4:10 PM there with the mouse, for that date only.
    await press("[data-hours-after]");
    check("the week after shows the same hours on the same weekday", (await there(`[data-hours-column="${inAWeek}"] [data-hours-block="540-720"][data-hours-kind="usual"]`)));
    await inPage(`document.querySelector("[data-hours-window]").scrollIntoView({ block: "center" })`);
    await pause(200);
    column = await boxOf(`[data-hours-column="${inAWeek}"]`);
    await dragMouse(column.left + column.width / 2, column.top + 14 * HOUR + 2, column.top + (16 + 10 / 60) * HOUR);
    await there('[data-hours-box="new"]');
    // A real press of the mouse, so the box learns its place from the press itself: at where she let go, all of it on the screen, nothing greyed out, and not in the middle (the founder, 23 December 2026: plans/172-no-centre-pop-ups.md).
    const letGo = { x: column.left + column.width / 2, y: column.top + (16 + 10 / 60) * HOUR };
    const paintedBox = await inPage<string>(`JSON.stringify((() => { const box = document.querySelector('[data-hours-box="new"]').closest("dialog"); const b = box.getBoundingClientRect(); return { grey: getComputedStyle(box, "::backdrop").backgroundColor, left: b.left, right: b.right, top: b.top, bottom: b.bottom, wide: document.documentElement.clientWidth, tall: innerHeight }; })())`).then((text) => JSON.parse(text) as { grey: string; left: number; right: number; top: number; bottom: number; wide: number; tall: number });
    check("the box of what she painted stands where she let go of the mouse, all of it on the screen, with nothing greyed out", paintedBox.grey === "rgba(0, 0, 0, 0)" && paintedBox.top >= 0 && paintedBox.bottom <= paintedBox.tall && paintedBox.left >= 0 && paintedBox.right <= paintedBox.wide && (Math.abs(paintedBox.left - letGo.x) < 3 || Math.abs(paintedBox.right - (paintedBox.wide - 12)) < 3) && Math.abs((paintedBox.left + paintedBox.right) / 2 - paintedBox.wide / 2) > 3, `${JSON.stringify(paintedBox)} / ${JSON.stringify(letGo)}`);
    check("pressing on empty time and dragging paints a block, to the quarter of an hour: 2:00 to 4:15 PM", (await valueOf('[data-hours-box] input[name="from"]')) === "14:00" && (await valueOf('[data-hours-box] input[name="to"]')) === "16:15", `${await valueOf('[data-hours-box] input[name="from"]')} to ${await valueOf('[data-hours-box] input[name="to"]')}`);
    await press('[data-hours-box] input[name="scope"][value="date"]');
    await press("[data-hours-done]");
    await there("[data-hours-unsaved]");
    check('saved with "Only this date", that date has its own hours: the usual block copied as it is, and the painted one', (await saveAndWait()) && (await ownOf(inAWeek)) === "540-720,840-975" && (await week()) === `${weekday}:540-720`, `${await ownOf(inAWeek)} / ${await week()}`);
    check('the date is marked: "Own hours" under its name, and its blocks say "Only this date"', (await wordsOf(`[data-hours-day="${inAWeek}"]`)).includes(GRID_WORDS.ownShort) && (await wordsOf(`[data-hours-column="${inAWeek}"] [data-hours-block="840-975"]`)).includes(GRID_WORDS.onlyMark) && (await inPage<number>(`document.querySelectorAll('[data-hours-column="${inAWeek}"] [data-hours-kind="date"]').length`)) === 2);

    // Two weeks on: she drags the lower edge of her usual block from noon to 1 PM. The box of a block that is there starts with only that date (plans/190); she chooses every week.
    await press("[data-hours-after]");
    await there(`[data-hours-column="${inTwoWeeks}"] [data-hours-block="540-720"]`);
    const edge = await boxOf(`[data-hours-column="${inTwoWeeks}"] [data-hours-block="540-720"] [data-hours-handle="end"]`);
    await dragMouse(edge.left + edge.width / 2, edge.top + edge.height / 2, edge.top + edge.height / 2 + HOUR);
    await there('[data-hours-box="change"]');
    check("dragging a block's lower edge down an hour opens its box with the new end, for that date only unless she chooses every week", (await valueOf('[data-hours-box] input[name="from"]')) === "09:00" && (await valueOf('[data-hours-box] input[name="to"]')) === "13:00" && (await inPage<boolean>(`document.querySelector('[data-hours-box] input[name="scope"][value="date"]').checked`)) && (await wordsOf("[data-hours-box]")).includes(`Every ${weekdayName(weekday)}`), `${await valueOf('[data-hours-box] input[name="from"]')} to ${await valueOf('[data-hours-box] input[name="to"]')}`);
    await press('[data-hours-box] input[name="scope"][value="usual"]');
    await press("[data-hours-done]");
    await there("[data-hours-unsaved]");
    check("saved, every week is 9 to 1; the date with its own hours is not reached by it", (await saveAndWait()) && (await week()) === `${weekday}:540-780` && (await ownOf(inAWeek)) === "540-720,840-975", `${await week()} / ${await ownOf(inAWeek)}`);

    // A day's name opens the day: "Close this date". Leaving the page with that unsaved asks first.
    await press(`[data-hours-day="${inTwoWeeks}"]`);
    await there("[data-hours-day-box]");
    await press("[data-hours-close-date]");
    check('"Close this date" on a day\'s name closes that date, not saved yet', (await there(`[data-hours-column="${inTwoWeeks}"][data-hours-own="closed"]`)) && !/closed/i.test(await wordsOf(`[data-hours-column="${inTwoWeeks}"]`)) && (await ownOf(inTwoWeeks)) === null);
    asked.length = 0;
    await press('a[href="/host"]');
    await pause(400);
    check("a link that leads away asks first while something is not saved, and staying keeps what she painted", asked.join() === GRID_WORDS.leave && (await inPage<string>("location.pathname")) === "/host/calendar" && (await inPage<boolean>(`document.querySelector("[data-hours-unsaved]") !== null`)), `${asked.join()} / ${await inPage<string>("location.pathname")}`);
    asked.length = 0;
    await press("[data-leaves]");
    await pause(400);
    check('"Sign out" asks first too, and staying keeps her signed in with what she painted', asked.join() === GRID_WORDS.leave && (await inPage<string>("location.pathname")) === "/host/calendar" && (await inPage<boolean>(`document.querySelector("[data-hours-unsaved]") !== null`)), `${asked.join()} / ${await inPage<string>("location.pathname")}`);
    // The magnifying glass of the top bar leads nowhere (plans/201): it opens its search box here, and nothing is asked.
    asked.length = 0;
    await press("[data-find-link]");
    await pause(400);
    check("the magnifying glass asks nothing: its search box opens on this page, and what she painted stays", asked.length === 0 && (await inPage<string>("location.pathname")) === "/host/calendar" && (await inPage<boolean>(`document.querySelector("[data-find-box]") !== null && document.querySelector("[data-hours-unsaved]") !== null`)), `${asked.join()} / ${await inPage<string>("location.pathname")}`);
    // A host picked from that box does lead away: it asks, by the mouse and by the keyboard, and staying keeps everything.
    const FOUND = "[data-find-box] [data-search-suggestions] li";
    const stayed = async () => asked.join() === GRID_WORDS.leave && (await inPage<string>("location.pathname")) === "/host/calendar" && (await inPage<boolean>(`document.querySelector("[data-hours-unsaved]") !== null`));
    await chromeDo("Input.insertText", { text: `hj${RUN}` });
    const found = await there(FOUND);
    asked.length = 0;
    await press(FOUND);
    await pause(400);
    const askedByPress = await stayed();
    asked.length = 0;
    for (const [key, code, text] of [["ArrowDown", 40, undefined], ["Enter", 13, "\r"]] as const) {
      await chromeDo("Input.dispatchKeyEvent", { type: "keyDown", key, code: key, windowsVirtualKeyCode: code, ...(text ? { text } : {}) });
      await chromeDo("Input.dispatchKeyEvent", { type: "keyUp", key, code: key, windowsVirtualKeyCode: code });
      await pause(250);
    }
    await pause(400);
    check("a host picked from that box leads away, so that asks first, by a press and by Arrow Down and Enter; staying keeps what she painted", found && askedByPress && (await stayed()), `found ${found}; by a press ${askedByPress}; then ${asked.join()} / ${await inPage<string>("location.pathname")}`);
    await press("[data-find-link]");
    await press("[data-hours-undo]");
    check('"Cancel" puts everything back as it is saved', (await gone("[data-hours-unsaved]")) && (await there(`[data-hours-column="${inTwoWeeks}"] [data-hours-block="540-780"]`)));

    // Time off is taken on the calendar (plans/190-time-off-on-the-calendar.md): a block that is there opens its box with "Only <date>" chosen, and "Remove" takes the hours off that date alone.
    const inThreeWeeks = addDays(today, 21);
    const inFourWeeks = addDays(today, 28);
    const inFiveWeeks = addDays(today, 35);
    await press(`[data-hours-column="${inTwoWeeks}"] [data-hours-block="540-780"] button`);
    await there('[data-hours-box="change"]');
    const choices = await inPage<string>(`[...document.querySelectorAll('[data-hours-box] input[name="scope"]')].map((one) => one.value + (one.checked ? "*" : "")).join()`);
    check('a pressed block opens its box with "Only" that date chosen first, then "For 3 weeks", then every week', choices === "date*,weeks,usual" && (await valueOf('[data-hours-box] input[name="weeks"]')) === "3" && (await wordsOf("[data-hours-weeks]")).replace(/\s/g, "") === "Forweeks", `${choices} / ${await valueOf('[data-hours-box] input[name="weeks"]')} / ${await wordsOf("[data-hours-weeks]")}`);
    await press("[data-hours-remove]");
    await there("[data-hours-unsaved]");
    const offDay = await inPage<{ own: string | null; words: string; blocks: number; plain: boolean; head: string }>(
      `(() => { const column = document.querySelector('[data-hours-column="${inTwoWeeks}"]'); const beside = document.querySelector('[data-hours-column="${addDays(inTwoWeeks, 1)}"]') ?? document.querySelector('[data-hours-column="${addDays(inTwoWeeks, -1)}"]'); return { own: column.dataset.hoursOwn ?? null, words: column.textContent.trim(), blocks: column.querySelectorAll("[data-hours-block]").length, plain: getComputedStyle(column).backgroundColor === getComputedStyle(beside).backgroundColor, head: document.querySelector('[data-hours-day="${inTwoWeeks}"]').textContent.trim() }; })()`,
    );
    check("Remove takes the hours off that date alone: its column is empty like any other, with no grey, no word on it and nothing under its name", offDay.own === "closed" && offDay.blocks === 0 && offDay.plain && !/closed|own hours/i.test(`${offDay.words} ${offDay.head}`), JSON.stringify(offDay));
    check("saved, that date has its own hours, which are none, and her usual week is as it was", (await saveAndWait()) && (await ownOf(inTwoWeeks)) === "" && (await week()) === `${weekday}:540-780`, `${await ownOf(inTwoWeeks)} / ${await week()}`);
    // "For 2 weeks", a week further on: that date and the same day a week later, and no further.
    await press("[data-hours-after]");
    await there(`[data-hours-column="${inThreeWeeks}"] [data-hours-block="540-780"]`);
    await press(`[data-hours-column="${inThreeWeeks}"] [data-hours-block="540-780"] button`);
    await there('[data-hours-box="change"]');
    await press('[data-hours-box] input[name="scope"][value="weeks"]');
    await fill('[data-hours-box] input[name="weeks"]', "2");
    await press("[data-hours-remove]");
    await there("[data-hours-unsaved]");
    check('"For 2 weeks" and Remove take the hours off that date and the same day a week later, and no further', (await saveAndWait()) && (await ownOf(inThreeWeeks)) === "" && (await ownOf(inFourWeeks)) === "" && (await ownOf(inFiveWeeks)) === null && (await week()) === `${weekday}:540-780`, `${await ownOf(inThreeWeeks)} / ${await ownOf(inFourWeeks)} / ${await ownOf(inFiveWeeks)} / ${await week()}`);
    // The first date is put back to her usual week from its name, as before.
    await press("[data-hours-before]");
    await there(`[data-hours-day="${inTwoWeeks}"]`);
    await press(`[data-hours-day="${inTwoWeeks}"]`);
    await there("[data-hours-day-box]");
    await press("[data-hours-usual]");
    await there("[data-hours-unsaved]");
    check("a date taken off is put back to her usual week from its name", (await saveAndWait()) && (await ownOf(inTwoWeeks)) === null && (await there(`[data-hours-column="${inTwoWeeks}"] [data-hours-block="540-780"]`)), `${await ownOf(inTwoWeeks)}`);

    // Dates taken off, and her members (plans/191-members-when-dates-are-taken-off.md, rule 2). A member with 16 hours a
    // month fits her usual week exactly (4 hours a week). Taking two dates off leaves less than that in the month that
    // would start now: nothing is saved, and the step tells her how much to add, before she chooses whom to pause.
    {
      // (From her usual week alone: the dates that have their own hours from the parts above are set aside, and put back at the end.)
      const ownBefore = await db.select().from(schema.dayHours).where(eq(schema.dayHours.hostId, maria.id));
      await db.delete(schema.dayHours).where(eq(schema.dayHours.hostId, maria.id));
      const atTwoWeeks = async () => {
        await open(1280, "/host/calendar", "[data-hours-window]");
        for (let presses = 0; presses < 6 && !(await inPage<boolean>(`document.querySelector('[data-hours-column="${inTwoWeeks}"] [data-hours-block="540-780"]') !== null`)); presses++) {
          await press("[data-hours-after]");
          await pause(400);
        }
      };
      await atTwoWeeks();
      const [dated] = await db.insert(schema.memberships).values({ hostId: maria.id, customerId: newer.id, status: "active", ownMinutes: 960, since: new Date() }).returning();
      const takeTwoOff = async () => {
        await press(`[data-hours-column="${inTwoWeeks}"] [data-hours-block="540-780"] button`);
        await there('[data-hours-box="change"]');
        await press('[data-hours-box] input[name="scope"][value="weeks"]');
        await fill('[data-hours-box] input[name="weeks"]', "2");
        await press("[data-hours-remove]");
        await there("[data-hours-unsaved]");
      };
      await takeTwoOff();
      await press("[data-hours-save]");
      await there('[data-hours-cut="dates"]');
      const shown = await wordsOf("[data-hours-cut]");
      check(
        "two dates taken off while a member needs them: nothing is saved, and the step says how many hours to add between which dates to keep him",
        shown.includes("If you cut these hours, you would not have enough hours to keep all your members.") && /Add .+ more .*between \w+ \d+ and \w+ \d+ to keep .+’?'?s membership\./.test(shown) && (await ownOf(inTwoWeeks)) === null,
        shown,
      );
      const parts = await inPage<{ order: boolean; choices: string; note: number; noLess: boolean }>(
        `(() => { const step = document.querySelector("[data-hours-cut]"); const back = step.querySelector("[data-hours-cut-cancel]"); const member = step.querySelector('[data-hours-member="${dated.id}"]'); return { order: Boolean(back.compareDocumentPosition(member) & Node.DOCUMENT_POSITION_FOLLOWING), choices: [...member.querySelectorAll('input[type="radio"]')].map((one) => one.value + (one.checked ? "*" : "")).join(), note: member.querySelector("[data-hours-cut-note]")?.maxLength ?? 0, noLess: member.querySelector("select") === null }; })()`,
      );
      check('"Back to calendar" stands before the members; the member has "Keep" and "Pause on …", pause chosen, no smaller time; inside the member\'s box a field takes a message of 300 letters at most; the heading reads "Or choose members to pause"', (await wordsOf("[data-hours-cut-cancel]")) === "Back to calendar" && parts.order && parts.choices === "keep,pause*" && parts.note === 300 && parts.noLess && /Pause on \w+ \d+/.test(shown) && shown.includes("Or choose members to pause") && !shown.includes("My members") && shown.includes("Message"), `${JSON.stringify(parts)} / ${shown}`);
      await press("[data-hours-cut-cancel]");
      check('"Back to calendar" brings her back with what she painted still there and still unsaved', (await gone("[data-hours-cut]")) && (await inPage<boolean>(`document.querySelector("[data-hours-unsaved]") !== null && document.querySelector('[data-hours-column="${inTwoWeeks}"] [data-hours-block]') === null`)) && (await ownOf(inTwoWeeks)) === null);
      await press("[data-hours-save]");
      await there('[data-hours-cut="dates"]');
      await press(`[data-hours-member="${dated.id}"] input[value="keep"]`);
      await press("[data-hours-cut-save]");
      check('with "Keep" picked the member\'s message field is gone', await gone(`[data-hours-member="${dated.id}"] [data-hours-cut-note]`));
      check("keeping a member who does not fit is refused in the step, and nothing is saved", (await there('[data-hours-cut] [data-hours-said="refused"]')) && (await wordsOf("[data-hours-cut] [data-hours-said]")) === "The members you keep do not fit in these hours." && (await ownOf(inTwoWeeks)) === null, await wordsOf("[data-hours-cut] [data-hours-said]"));
      await press(`[data-hours-member="${dated.id}"] input[value="pause"]`);
      await there(`[data-hours-member="${dated.id}"] [data-hours-cut-note]`);
      await fill(`[data-hours-member="${dated.id}"] [data-hours-cut-note]`, "Back in February.");
      await press("[data-hours-cut-save]");
      await there('[data-hours-said="saved"]');
      const marked = (await db.select().from(schema.memberships).where(eq(schema.memberships.id, dated.id)))[0];
      check("with the member chosen to pause, the dates, her choice and her message are saved together; he is still a member, and nobody is written to", (await gone("[data-hours-cut]")) && (await ownOf(inTwoWeeks)) === "" && (await ownOf(inThreeWeeks)) === "" && marked.status === "active" && marked.giveWayFrom !== null && marked.giveWayNote === "Back in February." && (await wordsOf("[data-hours-said]")) === CALENDAR_WORDS.hoursSaved, `${marked.status} ${marked.giveWayNote} / ${await wordsOf("[data-hours-said]")}`);
      // As it was before this part: the member gone, her dates as the parts above left them, the page read again at that week.
      await db.delete(schema.memberships).where(eq(schema.memberships.id, dated.id));
      await db.delete(schema.dayHours).where(eq(schema.dayHours.hostId, maria.id));
      if (ownBefore.length > 0) await db.insert(schema.dayHours).values(ownBefore);
      await atTwoWeeks();
    }

    // A member with 2 hours a month. Removing her only hours would leave him no room: the step is shown, and nothing is saved before she chooses.
    const [member] = await db.insert(schema.memberships).values({ hostId: maria.id, customerId: newer.id, status: "active", ownMinutes: 120, since: new Date() }).returning();
    await press(`[data-hours-column="${inTwoWeeks}"] [data-hours-block="540-780"] button`);
    await there('[data-hours-box="change"]');
    await press('[data-hours-box] input[name="scope"][value="usual"]');
    await press("[data-hours-remove]");
    await there("[data-hours-unsaved]");
    await press("[data-hours-save]");
    await there("[data-hours-cut]");
    const step = await wordsOf("[data-hours-cut]");
    check("removing her only hours while she has a member does not save: the step for her members is shown on the same page", step.includes("Fewer hours: what happens to my members") && step.includes(`The change to your usual week: ${weekdayName(weekday)}, 9:00 AM to 1:00 PM is removed.`) && step.includes("Your members need 2 hours a month. Your new hours give") && step.includes(`${NAME}: 2 hours a month`) && (await week()) === `${weekday}:540-780`, step.slice(0, 300));
    await press("[data-hours-cut-cancel]");
    check('"Do not change anything" brings her back to her calendar, with what she painted still there and still unsaved', (await gone("[data-hours-cut]")) && (await inPage<boolean>(`document.querySelector("[data-hours-unsaved]") !== null && document.querySelector('[data-hours-column="${inTwoWeeks}"] [data-hours-block]') === null`)) && (await week()) === `${weekday}:540-780`);
    await press("[data-hours-save]");
    await there("[data-hours-cut]");
    await press(`[data-hours-member="${member.id}"] input[value="keep"]`);
    await press("[data-hours-cut-save]");
    check("keeping a member who no longer fits is refused in the step, and nothing is saved", (await there('[data-hours-cut] [data-hours-said="refused"]')) && /The members you keep need 2 hours a month/.test(await wordsOf("[data-hours-cut] [data-hours-said]")) && (await week()) === `${weekday}:540-780`, await wordsOf("[data-hours-cut] [data-hours-said]"));
    await press(`[data-hours-member="${member.id}"] input[value="pause"]`);
    await press("[data-hours-cut-save]");
    await there('[data-hours-said="saved"]');
    const paused = (await db.select().from(schema.memberships).where(eq(schema.memberships.id, member.id)))[0];
    check("with the member paused, the hours and her choice are saved together", (await wordsOf("[data-hours-said]")) === CALENDAR_WORDS.cutSaved && (await week()) === "" && paused.hostStoppedAt !== null && (await gone("[data-hours-cut]")), `${await wordsOf("[data-hours-said]")} / ${await week()}`);

    // ----------------------------------------------------------------------
    // The people who wait, on this calendar (plans/162-waiting-on-her-hours.md).
    console.log("\nThe people who wait: the numbers on her hours");
    {
      const { spotWords } = await import("../src/lib/home/wait-spots");
      const { markOf, WAIT_WORDS } = await import("../src/lib/home/wait-hours");
      const tomorrow = addDays(today, 1);
      const wanted = weekdayOfDay(tomorrow);
      // The founder's example: three people want tomorrow's weekday from 2 to 4 PM, one of them until 5 PM, and a fourth
      // wants another day from 1 to 3 PM. Tomorrow she is taken from 3:00 to 3:35 PM, a call and her break, and again
      // from 6:00 to 6:35 PM, inside her usual hours, which on both days are 5 to 8 PM.
      const others = ["third", "fourth"].map((mark) => `hj-${RUN}-${mark}`);
      await db.insert(schema.user).values(others.map((id) => ({ id, name: `Waits ${id}`, email: `hostingbrowser-${RUN}-${id}@example.test`, emailVerified: true, adultConfirmedAt: now, termsAcceptedAt: now, termsVersion: TERMS_VERSION, timeZone: ZONE })));
      made.push(...others);
      // (Inside the week that is shown, which begins on a Sunday: the day after tomorrow, or today when tomorrow is a Saturday.)
      const otherDay = weekdayOfDay(tomorrow) === 6 ? today : addDays(tomorrow, 1);
      const wait = (customerId: string, weekdayOf: number, hours: number[]) => ({ customerId, hostId: maria.id, hours: hours.map((hour) => markOf(weekdayOf, hour)), timeZone: ZONE, lengthMinutes: 30, lookedUntil: new Date() });
      await db.insert(schema.timeWaits).values([wait(newer.id, wanted, [14, 15, 16]), wait(older.id, wanted, [14, 15]), wait(others[0], wanted, [14, 15]), wait(others[1], weekdayOfDay(otherDay), [13, 14])]);
      await db.insert(schema.weeklyHours).values([wanted, weekdayOfDay(otherDay)].map((day) => ({ hostId: maria.id, weekday: day, startMinute: 1020, endMinute: 1200 })));
      const usual = [wanted, weekdayOfDay(otherDay)].map((day) => `${day}:1020-1200`).sort().join();
      /** For a look by eye: a picture of one part of the page. */
      const picture = async (name: string, selector: string) => {
        if (!process.env.HOURS_PICTURES) return;
        const { writeFileSync } = await import("node:fs");
        const at = await inPage<{ x: number; y: number; width: number; height: number }>(`(() => { const box = document.querySelector(${JSON.stringify(selector)}).getBoundingClientRect(); return { x: Math.max(0, box.left - 12) + window.scrollX, y: Math.max(0, box.top - 12) + window.scrollY, width: Math.min(box.width + 24, window.innerWidth), height: box.height + 24 }; })()`);
        const { data } = await chromeDo("Page.captureScreenshot", { format: "png", captureBeyondViewport: true, clip: { ...at, scale: 2 } });
        if (typeof data === "string") writeFileSync(join(process.env.HOURS_PICTURES, name), Buffer.from(data, "base64"));
      };
      const callAt = momentIn(ZONE, `${tomorrow}T15:00`)!;
      const [takenBy] = await db.insert(schema.bookings).values({ hostId: maria.id, customerId: newer.id, startsAt: callAt, endsAt: new Date(callAt.getTime() + 30 * MINUTE), lengthMinutes: 30, breakMinutes: 5, pricePer15Cents: 0, totalCents: 0, freeCancelMinutes: 0, stage: "accepted", requestKey: randomUUID(), requestedAt: new Date() }).returning();
      await db.insert(schema.busyEntries).values({ bookingId: takenBy.id, userId: maria.id, startsAt: callAt, endsAt: new Date(callAt.getTime() + 35 * MINUTE) });
      const laterAt = momentIn(ZONE, `${tomorrow}T18:00`)!;
      const [laterBy] = await db.insert(schema.bookings).values({ hostId: maria.id, customerId: older.id, startsAt: laterAt, endsAt: new Date(laterAt.getTime() + 30 * MINUTE), lengthMinutes: 30, breakMinutes: 5, pricePer15Cents: 0, totalCents: 0, freeCancelMinutes: 0, stage: "accepted", requestKey: randomUUID(), requestedAt: new Date() }).returning();
      await db.insert(schema.busyEntries).values({ bookingId: laterBy.id, userId: maria.id, startsAt: laterAt, endsAt: new Date(laterAt.getTime() + 35 * MINUTE) });
      try {
        const spot = (day: string, mark: string) => `[data-hours-column="${day}"] [data-hours-waiting="${mark}"]`;
        const spotOf = (day: string, mark: string) => inPage<{ kind: string; button: boolean; said: string } | null>(`(() => { const one = document.querySelector(${JSON.stringify(spot(day, mark))}); return one ? { kind: one.dataset.hoursSpot, button: one.tagName === "BUTTON", said: (one.getAttribute("aria-label") ?? one.querySelector(".sr-only")?.textContent ?? "").replace(/\\s+/g, " ").trim() } : null; })()`);
        const daysShown = () => inPage<string>(`document.querySelector("[data-hours-days]").dataset.hoursDays`);
        const pressAt = async (selector: string) => {
          const at = await boxOf(selector);
          await dragMouse(at.left + at.width / 2, at.top + at.height / 2, at.top + at.height / 2);
        };

        // Her home page: the line counts people, and leads to her hours with the mark that lands her on the most wanted hour.
        await open(1280, "/", "[data-waiting-count]");
        const line = await inPage<{ words: string; href: string }>(`(() => { const a = document.querySelector("[data-waiting-count]"); return { words: a.textContent.trim(), href: a.getAttribute("href") }; })()`);
        await picture("waiting-home.png", "[data-waiting-count]");
        check('her home page says "4 people are waiting for a time with you", and the row leads to her hours', line.words === WAIT_WORDS.waiting(4) && line.words === "4 people are waiting for a time with you" && line.href === "/host/calendar?waiting=1", `${line.words} / ${line.href}`);
        // A real press where the row is drawn, so something lying over it would be found (Astra, 24 December 2026).
        await inPage(`document.querySelector("[data-waiting-count]").scrollIntoView({ block: "center" })`);
        await pressAt("[data-waiting-count]");
        check("the line lands her on the calendar, and the address loses its mark", await until(`location.pathname === "/host/calendar" && location.search === "" && document.querySelector("[data-hours-window]") !== null`), await inPage<string>("location.pathname + location.search"));
        await pause(300);
        const landed = await inPage<{ days: string; top: number }>(`({ days: document.querySelector("[data-hours-days]").dataset.hoursDays, top: document.querySelector("[data-hours-window]").scrollTop })`);
        check("she lands on the date of the most wanted hour she can open, with that hour in sight (2 PM, an hour above it)", landed.days.split(",").includes(tomorrow) && Math.abs(landed.top - 13 * HOUR) <= 2, `${landed.days} scrolled to ${landed.top}`);
        // The window's own scroll bar. Where it only shows while she scrolls (a Mac with a trackpad), it is drawn over the
        // page and takes a press of the mouse: the last day must end clear of it. (Found on Friday, 25 December 2026,
        // when "tomorrow" was the week's last day: the press on its plain number below moved the calendar by a page.)
        await inPage(`(() => { const hours = document.querySelector("[data-hours-window]"); hours.scrollTop += 1; hours.scrollTop -= 1; })()`);
        await pause(100);
        const farEdge = await inPage<string>(`(() => { const hours = document.querySelector("[data-hours-window]"); const last = [...hours.querySelectorAll("[data-hours-column]")].at(-1).getBoundingClientRect(); const under = document.elementFromPoint(last.right - 1, hours.getBoundingClientRect().top + 60); return under === hours ? "the scroll bar" : under && hours.contains(under) ? "the day" : "something else"; })()`);
        check("the calendar's scroll bar does not lie over the last day: a press at that day's far edge is the day's", farEdge === "the day", farEdge);
        // (The room itself too, measured: on a computer whose scroll bar is always drawn, or once the bar has faded, the look above finds nothing.)
        const barRoom = await inPage<number[]>(`(() => { const hours = document.querySelector("[data-hours-window]"); return [hours, hours.previousElementSibling].map((box) => parseFloat(getComputedStyle(box).paddingInlineEnd)); })()`);
        check("the window of hours and the row of day names keep the same room at their far side, wider than such a scroll bar (17 dots)", barRoom.length === 2 && barRoom[0] >= 17 && barRoom[0] === barRoom[1], barRoom.join(" / "));
        const two = await spotOf(tomorrow, "14:3");
        const three = await spotOf(tomorrow, "15:3");
        const four = await spotOf(tomorrow, "16:1");
        check("tomorrow 2 to 3 PM, three people and free: its number stands out, is a button, and says what a press does", two?.kind === "filled" && two.button && two.said === spotWords(tomorrow, 14, 3, "add"), JSON.stringify(two));
        check("3 to 4 PM has the same three people but she is taken: a plain number, no button, and it says so", three?.kind === "plain" && !three.button && three.said === spotWords(tomorrow, 15, 3, "taken") && (await there(`[data-hours-column="${tomorrow}"] [data-hours-taken="900-935"]`)), JSON.stringify(three));
        check("4 to 5 PM has one person: a plain number", four?.kind === "plain" && !four.button && four.said === spotWords(tomorrow, 16, 1, null), JSON.stringify(four));
        const elsewhere = await spotOf(otherDay, "13:1");
        check("the fourth person's hours on another day are plain numbers too", elsewhere?.kind === "plain" && (await spotOf(otherDay, "14:1"))?.kind === "plain", JSON.stringify(elsewhere));
        await picture("waiting-calendar.png", "[data-hours-days]");
        const key = await wordsOf("[data-hours-key]");
        check('the key names the grey ("Busy") and the numbers ("Waiting")', key.includes(GRID_WORDS.busy) && key.includes(GRID_WORDS.keyWaiting), key);

        // The grey over her open hours: it says what it is, the block's words under it can still be read, and a press goes through to the block.
        const grey = await inPage<{ said: string; blend: string } | null>(`(() => { const one = document.querySelector('[data-hours-column="${tomorrow}"] [data-hours-taken="1080-1115"]'); return one ? { said: one.textContent.replace(/\\s+/g, " ").trim(), blend: getComputedStyle(one).mixBlendMode } : null; })()`);
        check('a taken time inside her open hours is grey that only darkens what is under it, and is read out as "Busy" with its times', grey?.blend === "multiply" && grey.said === busySaid({ startMinute: 18 * 60, endMinute: 18 * 60 + 35 }) && grey.said === "Busy, 6:00 PM to 6:35 PM", JSON.stringify(grey));
        await pressAt(`[data-hours-column="${tomorrow}"] [data-hours-taken="1080-1115"]`);
        check("a press on the grey opens the block under it", (await there('[data-hours-box="change"]')) && (await valueOf('[data-hours-box] input[name="from"]')) === "17:00" && (await valueOf('[data-hours-box] input[name="to"]')) === "20:00", `${await valueOf('[data-hours-box] input[name="from"]')} to ${await valueOf('[data-hours-box] input[name="to"]')}`);
        await press("[data-calendar-close]");
        await gone("[data-hours-box]");

        // A plain number takes no press: the time under it is painted as always.
        await pressAt(spot(tomorrow, "16:1"));
        check("a press on a plain number goes through to the calendar: one hour from the quarter under it", (await there('[data-hours-box="new"]')) && (await valueOf('[data-hours-box] input[name="from"]')) === "16:45", await valueOf('[data-hours-box] input[name="from"]'));
        await press("[data-calendar-close]");
        await gone("[data-hours-box]");

        // The number that stands out, by the keyboard: the box for that whole hour, on that date only.
        await inPage(`document.querySelector(${JSON.stringify(spot(tomorrow, "14:3"))}).focus()`);
        await chromeDo("Input.dispatchKeyEvent", { type: "keyDown", key: "Enter", code: "Enter", windowsVirtualKeyCode: 13, text: "\r" });
        await chromeDo("Input.dispatchKeyEvent", { type: "keyUp", key: "Enter", code: "Enter", windowsVirtualKeyCode: 13 });
        check("Enter on the number opens the box", await there('[data-hours-box="new"]'));
        await press("[data-calendar-close]");
        await gone("[data-hours-box]");
        // And by the mouse.
        await pressAt(spot(tomorrow, "14:3"));
        await there('[data-hours-box="new"]');
        check('a press on the number opens the box with 2:00 to 3:00 PM and "Only" that date chosen', (await valueOf('[data-hours-box] input[name="from"]')) === "14:00" && (await valueOf('[data-hours-box] input[name="to"]')) === "15:00" && (await inPage<boolean>(`document.querySelector('[data-hours-box] input[name="scope"][value="date"]').checked`)) && (await wordsOf("[data-hours-box]")).includes(`Only ${dayLong(tomorrow)}`), `${await valueOf('[data-hours-box] input[name="from"]')} to ${await valueOf('[data-hours-box] input[name="to"]')}`);
        await pause(300);
        await picture("waiting-box.png", "dialog[open]");
        await press("[data-hours-done]");
        await there(`[data-hours-column="${tomorrow}"] [data-hours-block="840-900"]`);
        await pause(200);
        const after = await spotOf(tomorrow, "14:3");
        check("after Done the hour is painted, its number is plain at once and says the hour is open, and the keyboard is on the new block", after?.kind === "plain" && !after.button && after.said === spotWords(tomorrow, 14, 3, "open") && (await inPage<string>(`document.activeElement?.closest("[data-hours-block]")?.dataset.hoursBlock ?? ""`)) === "840-900", `${JSON.stringify(after)} / ${await inPage<string>(`document.activeElement?.tagName`)}`);
        check("nothing is saved before Save", (await ownOf(tomorrow)) === null && (await there("[data-hours-save]")));
        await picture("waiting-not-saved.png", "[data-hours-days]");
        // "Cancel" takes the hour away again, and its number stands out once more. Then she adds it again, and saves.
        await press("[data-hours-undo]");
        await gone("[data-hours-unsaved]");
        check('"Cancel" takes the hour away, and its number stands out again', (await gone(`[data-hours-column="${tomorrow}"] [data-hours-block="840-900"]`)) && (await spotOf(tomorrow, "14:3"))?.kind === "filled");
        await pressAt(spot(tomorrow, "14:3"));
        await there('[data-hours-box="new"]');
        await press("[data-hours-done]");
        await there(`[data-hours-column="${tomorrow}"] [data-hours-block="840-900"]`);
        const place = () => inPage<string>(`document.querySelector("[data-hours-days]").dataset.hoursDays + " at " + document.querySelector("[data-hours-window]").scrollTop`);
        const before = await place();
        check("Save gives that date the one hour beside its usual hours, every other day as it was, and leaves the calendar on the same days and hours", (await saveAndWait()) && (await ownOf(tomorrow)) === "840-900,1020-1200" && (await week()) === usual && (await pause(300), await place()) === before && before.endsWith(` at ${13 * HOUR}`), `${await ownOf(tomorrow)} / ${await week()} / ${before} / ${await place()}`);
        // A week on, the same weekday: nothing is in the way, so both hours with two people stand out.
        const nextOne = addDays(tomorrow, 7);
        await open(1280, "/host/calendar", "[data-hours-window]");
        check("the page opened again, without the mark, opens as always: on today", (await daysShown()).split(",").includes(today));
        for (let step = 0; step < 4 && !(await daysShown()).split(",").includes(nextOne); step++) await press("[data-hours-after]");
        if (!(await daysShown()).split(",").includes(nextOne)) throw new Error(`The calendar never reached ${nextOne}.`);
        check("a week on, both hours with three people stand out", (await spotOf(nextOne, "14:3"))?.kind === "filled" && (await spotOf(nextOne, "15:3"))?.kind === "filled" && (await spotOf(nextOne, "16:1"))?.kind === "plain");

        // On a phone: three days, the date in the middle. Tomorrow's 2 PM is open now, so she lands a week on.
        await chromeDo("Emulation.setDeviceMetricsOverride", { width: 390, height: 800, deviceScaleFactor: 1, mobile: true });
        await chromeDo("Page.navigate", { url: `${BASE}/host/calendar?waiting=1` });
        check("on a phone the address loses its mark too", await until(`location.pathname === "/host/calendar" && location.search === "" && document.querySelector("[data-hours-window]") !== null`));
        await pause(300);
        check("and the calendar shows three days with the date in the middle", (await daysShown()) === [addDays(nextOne, -1), nextOne, addDays(nextOne, 1)].join(), await daysShown());
        const small = await boxOf(spot(nextOne, "14:3"));
        check("the number to press is small: it leaves the hour around it for painting", small.width <= 32 && small.height <= 26, `${small.width} by ${small.height}`);
        await picture("waiting-phone.png", "[data-hours-days]");
      } finally {
        await db.delete(schema.busyEntries).where(inArray(schema.busyEntries.bookingId, [takenBy.id, laterBy.id]));
        await db.delete(schema.bookings).where(inArray(schema.bookings.id, [takenBy.id, laterBy.id]));
        await db.delete(schema.timeWaits).where(eq(schema.timeWaits.hostId, maria.id));
        await db.delete(schema.weeklyHours).where(eq(schema.weeklyHours.hostId, maria.id));
        await db.delete(schema.dayHours).where(and(eq(schema.dayHours.hostId, maria.id), eq(schema.dayHours.day, tomorrow)));
      }
    }

    // On a phone: three days, nothing wider than the screen, and a tap on empty time makes one hour.
    await chromeDo("Emulation.setTouchEmulationEnabled", { enabled: true, maxTouchPoints: 1 });
    await open(390, "/host/calendar", "[data-hours-window]");
    const narrow = await inPage<{ columns: string; days: string; page: number }>(`({ columns: document.querySelector("[data-hours-days]").dataset.hoursColumns, days: document.querySelector("[data-hours-days]").dataset.hoursDays, page: document.documentElement.scrollWidth })`);
    check("on a phone the calendar shows three days from today, and the page is no wider than the screen", narrow.columns === "3" && narrow.days === [today, addDays(today, 1), addDays(today, 2)].join() && narrow.page <= 390, `${narrow.columns} ${narrow.days} ${narrow.page}`);
    await inPage(`document.querySelector("[data-hours-window]").scrollIntoView({ block: "center" })`);
    await pause(200);
    column = await boxOf(`[data-hours-column="${addDays(today, 1)}"]`);
    const tap = { x: Math.round(column.left + column.width / 2), y: Math.round(column.top + (10 + 20 / 60) * HOUR) };
    await chromeDo("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [tap] });
    await chromeDo("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
    check("a tap on empty time makes a block of one hour there: 10:15 to 11:15", (await there('[data-hours-box="new"]')) && (await valueOf('[data-hours-box] input[name="from"]')) === "10:15" && (await valueOf('[data-hours-box] input[name="to"]')) === "11:15", `${await valueOf('[data-hours-box] input[name="from"]')} to ${await valueOf('[data-hours-box] input[name="to"]')}`);
    const boxFits = await boxOf("dialog[open]");
    check("its box fits the phone's screen", boxFits.left >= 0 && boxFits.left + boxFits.width <= 390, `${Math.round(boxFits.left)} to ${Math.round(boxFits.left + boxFits.width)}`);
    await press("[data-calendar-close]");
    check("closing the box without Done leaves nothing painted", (await gone("dialog[open]")) && (await until(`document.querySelector("[data-hours-unsaved]") === null && document.querySelector("[data-hours-new]") === null`)), await inPage<string>(`"open " + (document.querySelector("dialog[open]") !== null) + " unsaved " + (document.querySelector("[data-hours-unsaved]") !== null) + " new " + (document.querySelector("[data-hours-new]") !== null)`));
    // A block of a quarter of an hour is all edge under a finger: a tap on its edge opens its box, so it can be changed and removed.
    await chromeDo("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [tap] });
    await chromeDo("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
    await there('[data-hours-box="new"]');
    await fill('[data-hours-box] input[name="to"]', "10:30");
    await press("[data-hours-done]");
    await there('[data-hours-block="615-630"]');
    const lowEdge = await boxOf('[data-hours-block="615-630"] [data-hours-handle="end"]');
    const onEdge = { x: Math.round(lowEdge.left + lowEdge.width / 2), y: Math.round(lowEdge.top + lowEdge.height / 2) };
    await chromeDo("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [onEdge] });
    await chromeDo("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
    check("a tap on the edge of a block of 15 minutes opens that block's box, with Remove", (await there('[data-hours-box="change"]')) && (await valueOf('[data-hours-box] input[name="from"]')) === "10:15" && (await valueOf('[data-hours-box] input[name="to"]')) === "10:30" && (await there("[data-hours-remove]")), `${await valueOf('[data-hours-box] input[name="from"]')} to ${await valueOf('[data-hours-box] input[name="to"]')}`);
    await press("[data-hours-remove]");
    check("Remove takes it away again, and nothing is left unsaved", (await gone("dialog[open]")) && (await until(`document.querySelector("[data-hours-unsaved]") === null && document.querySelector("[data-hours-block]") === null`)));
    await chromeDo("Emulation.setTouchEmulationEnabled", { enabled: false });
    if (process.env.HOURS_PICTURES) {
      // For a look by eye: pictures of the page on a phone and on a computer, with hours on it.
      const { writeFileSync } = await import("node:fs");
      const picture = async (name: string) => {
        const { data } = await chromeDo("Page.captureScreenshot", { format: "png" });
        if (typeof data !== "string" || data.length === 0) throw new Error(`Chrome gave no picture for ${name}`);
        writeFileSync(join(process.env.HOURS_PICTURES!, name), Buffer.from(data, "base64"));
      };
      await db.insert(schema.weeklyHours).values([1, 2, 3, 4, 5].map((day) => ({ hostId: maria.id, weekday: day, startMinute: 540, endMinute: 750 })));
      await db.insert(schema.weeklyHours).values({ hostId: maria.id, weekday: 3, startMinute: 840, endMinute: 1020, membersOnly: true });
      await open(390, "/host/calendar", "[data-hours-block]");
      await picture("hours-phone.png");
      await open(1280, "/host/calendar", "[data-hours-block]");
      await picture("hours-computer.png");
      await press("[data-hours-after]");
      await there(`[data-hours-column="${inAWeek}"] [data-hours-kind="date"]`);
      await picture("hours-computer-next-week.png");
      await press(`[data-hours-column="${inAWeek}"] [data-hours-block="840-975"] button`);
      await there('[data-hours-box="change"]');
      await pause(300);
      await picture("hours-box.png");
    }

    // ----------------------------------------------------------------------
    // "A time set aside for one person": the person's card, and a calendar to choose the time on (plans/97-keep-a-time-on-a-calendar.md).
    console.log("\nA time set aside for one person: the card and the calendar");
    const { keepCardFor } = await import("../src/lib/booking/kept-times");
    const { KEPT_WORDS } = await import("../src/lib/booking/kept-words");
    const { WAITING_WORDS } = await import("../src/lib/booking/waiting-words");
    // She can be booked (hours every day, and the identity check passed), and she has a note about the newer customer.
    await db.delete(schema.weeklyHours).where(eq(schema.weeklyHours.hostId, maria.id));
    await db.insert(schema.weeklyHours).values([1, 2, 3, 4, 5, 6, 7].map((day) => ({ hostId: maria.id, weekday: day, startMinute: 540, endMinute: 1020 })));
    await db.insert(schema.identityChecks).values({ userId: maria.id, stripeSessionId: `vs_hostingbrowser_${randomUUID()}`, status: "verified", adult: true, verifiedName: maria.name, checkedAt: now });
    await db.insert(schema.hostNotes).values({ hostId: maria.id, customerId: newer.id, text: "Likes to talk about sourdough." });
    const keepPicture = async (name: string) => {
      if (!process.env.HOURS_PICTURES) return;
      const { writeFileSync } = await import("node:fs");
      await inPage(`document.querySelector("[data-kept-times]").scrollIntoView({ block: "start" })`);
      await pause(300);
      const { data } = await chromeDo("Page.captureScreenshot", { format: "png" });
      if (typeof data === "string" && data.length > 0) writeFileSync(join(process.env.HOURS_PICTURES, name), Buffer.from(data, "base64"));
    };
    const person = '[data-kept-times] select[name="person"]';
    const startField = '[data-kept-times] input[name="start"]';
    const keepColumn = (day: string) => `[data-keep-column="${day}"]`;
    /** The days in view are moved on until this day is among them. */
    const bringIntoView = async (day: string) => {
      for (let i = 0; i < 3 && !(await inPage<boolean>(`document.querySelector(${JSON.stringify(keepColumn(day))}) !== null`)); i++) {
        await press("[data-keep-after]");
        await pause(200);
      }
      await inPage(`document.querySelector("[data-keep-window]").scrollIntoView({ block: "center" })`);
      await pause(200);
    };
    /** A real press of the mouse, dragged anywhere on the page, and let go. */
    const dragAcross = async (from: { x: number; y: number }, to: { x: number; y: number }) => {
      await chromeDo("Input.dispatchMouseEvent", { type: "mouseMoved", ...from, button: "none", buttons: 0 });
      await chromeDo("Input.dispatchMouseEvent", { type: "mousePressed", ...from, button: "left", buttons: 1, clickCount: 1 });
      for (let step = 1; step <= 6; step++) await chromeDo("Input.dispatchMouseEvent", { type: "mouseMoved", x: from.x + ((to.x - from.x) * step) / 6, y: from.y + ((to.y - from.y) * step) / 6, button: "left", buttons: 1 });
      await chromeDo("Input.dispatchMouseEvent", { type: "mouseReleased", ...to, button: "left", buttons: 0, clickCount: 1 });
    };
    /** A point in a day's column, at a time on its clock. */
    const pointAt = async (day: string, hour: number) => {
      const box = await boxOf(keepColumn(day));
      return { x: box.left + box.width / 2, y: box.top + hour * HOUR };
    };
    const keptOf = () => db.select().from(schema.keptTimes).where(eq(schema.keptTimes.hostId, maria.id));

    await open(1280, "/host/calendar", "[data-keep-grid]");
    const keepFirst = await inPage<{ chosen: string; card: boolean; columns: string; days: string; words: string; heading: string; under: string }>(
      `(() => { const part = document.querySelector("[data-kept-times]"); return { chosen: part.querySelector('select[name="person"]').value, card: part.querySelector("[data-keep-card]") !== null, columns: part.querySelector("[data-keep-days]").dataset.keepColumns, days: part.querySelector("[data-keep-days]").dataset.keepDays, words: part.innerText, heading: part.querySelector("h2").textContent.trim(), under: part.querySelector("h2").nextElementSibling?.tagName ?? "" }; })()`,
    );
    // (The founder, 25 December 2026: the heading says what the part is, and the sentence under it is gone.)
    check('the section is called "A time set aside for one person", and no sentence stands under its heading', keepFirst.heading === "A time set aside for one person" && keepFirst.under !== "P" && !keepFirst.words.includes("Keep a time for a past customer") && !keepFirst.words.includes("does not repeat every week"), `${keepFirst.heading} / ${keepFirst.under}`);
    check("nobody is chosen at first, no card is shown, and the calendar shows seven days", keepFirst.chosen === "" && !keepFirst.card && keepFirst.columns === "7", `${keepFirst.chosen} ${keepFirst.card} ${keepFirst.columns}`);

    await fill(person, newer.id);
    await there(`[data-keep-card="${newer.id}"]`);
    const newerCard = await inPage<{ words: string; letter: boolean; note: string; open: boolean }>(
      `(() => { const card = document.querySelector("[data-keep-card]"); const note = card.querySelector("details[data-host-note]"); return { words: card.innerText.replace(/\\s+/g, " "), letter: card.querySelector("[data-host-letter]") !== null, note: note?.textContent ?? "", open: note?.open ?? true }; })()`,
    );
    check("choosing a person shows their card: the name, how often the two have talked and when last, and that they have no ratings yet", newerCard.letter && newerCard.words.includes(NAME) && newerCard.words.includes(`1 call with you · last call ${dayInZone(ZONE, newer.lastCall)}`) && newerCard.words.includes(WAITING_WORDS.newCustomer), newerCard.words);
    check("her own note about them is on the card, folded", newerCard.note.includes("Likes to talk about sourdough.") && newerCard.note.includes(`My notes on ${NAME}`) && !newerCard.open, `${newerCard.note} open ${newerCard.open}`);
    await fill(person, older.id);
    await there(`[data-keep-card="${older.id}"]`);
    const olderCard = await inPage<{ words: string; note: boolean }>(`(() => { const card = document.querySelector("[data-keep-card]"); return { words: card.innerText.replace(/\\s+/g, " "), note: card.querySelector("[data-host-note]") !== null }; })()`);
    check("another person has their own card: their own last call, in her calendar's time zone, and no note where she has none", olderCard.words.includes("1 call with you · last call Jan 14, 2026") && !olderCard.note, olderCard.words);

    // The card is only for someone she can keep a time for: asked of the rule itself.
    const stranger = `hj-${RUN}-stranger`;
    await db.insert(schema.user).values({ id: stranger, name: "Stranger", email: `hostingbrowser-${RUN}-stranger@example.test`, emailVerified: true, adultConfirmedAt: now, termsAcceptedAt: now, termsVersion: TERMS_VERSION, timeZone: ZONE });
    made.push(stranger);
    check("there is no card of someone who was never her customer", (await keepCardFor(maria.id, stranger, ZONE, new Date())) === null && (await keepCardFor(maria.id, newer.id, ZONE, new Date())) !== null);
    await db.insert(schema.blocks).values({ blockerId: older.id, blockedId: maria.id });
    check("and none of a past customer once either has blocked the other", (await keepCardFor(maria.id, older.id, ZONE, new Date())) === null);
    await db.delete(schema.blocks).where(eq(schema.blocks.blockedId, maria.id));

    // The calendar. Three days from today is never too soon for her (a free host: more than 2 hours ahead).
    await fill(person, newer.id);
    await there(`[data-keep-card="${newer.id}"]`);
    const keepDay = addDays(today, 3);
    await bringIntoView(keepDay);
    const length = Number(await valueOf('[data-kept-times] select[name="length"]'));
    const hoursBeside = await boxOf("[data-keep-grid]");
    await dragAcross({ x: hoursBeside.left + 10, y: (await pointAt(keepDay, 13)).y }, { x: hoursBeside.left + 10, y: (await pointAt(keepDay, 13)).y });
    check("a press on the hours beside the days puts nothing", (await valueOf(startField)) === "" && (await gone("[data-keep-block]")), await valueOf(startField));
    const pressed = await pointAt(keepDay, 15 + 10 / 60);
    await dragAcross(pressed, pressed);
    check("a press on the calendar puts the call there, on the quarter of an hour before, and fills the typed field", (await valueOf(startField)) === `${keepDay}T15:00` && (await there(`${keepColumn(keepDay)} [data-keep-block="900-${900 + length}"]`)), await valueOf(startField));
    await fill(startField, `${keepDay}T14:00`);
    check("a time typed in the field moves the block", await there(`${keepColumn(keepDay)} [data-keep-block="840-${840 + length}"]`), await valueOf(startField));
    // Dragged by the mouse to another day and another time: held ten minutes into the block, let go at 10:10, so it starts at 10:00.
    const otherDay = (await inPage<boolean>(`document.querySelector(${JSON.stringify(keepColumn(addDays(keepDay, 1)))}) !== null`)) ? addDays(keepDay, 1) : addDays(keepDay, -1);
    await dragAcross(await pointAt(keepDay, 14 + 10 / 60), await pointAt(otherDay, 10 + 10 / 60));
    check("the block is dragged to another day and time, and the typed field follows", (await valueOf(startField)) === `${otherDay}T10:00` && (await there(`${keepColumn(otherDay)} [data-keep-block="600-${600 + length}"]`)) && (await gone(`${keepColumn(keepDay)} [data-keep-block]`)), await valueOf(startField));
    check("and the line under the calendar says the time in words, with nothing in its way", (await wordsOf("[data-keep-said]")).startsWith(`${dayLong(otherDay)}, 10:00 AM, for `) && (await there('[data-keep-said="chosen"]')), await wordsOf("[data-keep-said]"));
    await keepPicture("keep-computer.png");

    // (A real press of the button, so the form is sent the way the page's script sends it.)
    const submit = '[data-kept-times] form[data-keep-time] button[type="submit"]';
    await press(submit);
    check("the server's answer stands beside the button, and the page was not loaded anew", (await there('[data-keep-answer="kept"]')) && (await wordsOf("[data-keep-answer]")) === KEPT_WORDS.kept && !(await inPage<boolean>(`location.search.includes("notice")`)), await wordsOf("[data-keep-answer]"));
    let kept = await keptOf();
    check('"Keep this time" keeps exactly the time of the block, for the person chosen, in her calendar\'s time zone', kept.length === 1 && kept[0].customerId === newer.id && kept[0].startsAt.getTime() === momentIn(ZONE, `${otherDay}T10:00`)!.getTime() && kept[0].lengthMinutes === length, kept.map((one) => `${one.customerId} ${one.startsAt.toISOString()} ${one.lengthMinutes}`).join());
    await bringIntoView(otherDay);
    check("after that the fields are empty again, the time is in the list of those she keeps, and it is drawn as taken", (await until(`document.querySelector("[data-kept-times]").innerText.includes(${JSON.stringify(KEPT_WORDS.listTitle)})`)) && (await valueOf(person)) === "" && (await valueOf(startField)) === "" && (await there(`${keepColumn(otherDay)} [data-keep-taken^="600-"]`)), `${await valueOf(person)} / ${await valueOf(startField)}`);

    // A second time on top of the first: the page says so at once, and the server refuses it.
    await fill(person, older.id);
    await there(`[data-keep-card="${older.id}"]`);
    const onTaken = await pointAt(otherDay, 10 + 10 / 60);
    await dragAcross(onTaken, onTaken);
    check("a block on a time she is taken for says so under the calendar, in the server's own sentence", (await there('[data-keep-said="hint"]')) && (await wordsOf("[data-keep-said]")).endsWith(KEPT_WORDS.taken), await wordsOf("[data-keep-said]"));
    await keepPicture("keep-computer-taken.png");
    await press(submit);
    await there('[data-keep-answer="refused"]');
    kept = await keptOf();
    check("and the server refuses it, beside the button: still one kept time, and what she chose is still there to change", (await wordsOf("[data-keep-answer]")) === KEPT_WORDS.taken && kept.length === 1 && (await valueOf(person)) === older.id && (await valueOf(startField)) === `${otherDay}T10:00` && (await there(`[data-keep-card="${older.id}"]`)), `${await wordsOf("[data-keep-answer]")} / ${kept.length} kept, ${await valueOf(person)} / ${await valueOf(startField)}`);
    await fill(startField, `${today}T00:00`);
    check("a time that is too soon says so too", (await there('[data-keep-said="hint"]')) && (await wordsOf("[data-keep-said]")).endsWith(KEPT_WORDS.tooSoon(10)), await wordsOf("[data-keep-said]"));

    // On a phone: three days, and a tap puts the block.
    await chromeDo("Emulation.setTouchEmulationEnabled", { enabled: true, maxTouchPoints: 1 });
    await open(390, "/host/calendar", "[data-keep-grid]");
    const keepNarrow = await inPage<{ columns: string; days: string; page: number }>(`({ columns: document.querySelector("[data-keep-days]").dataset.keepColumns, days: document.querySelector("[data-keep-days]").dataset.keepDays, page: document.documentElement.scrollWidth })`);
    check("on a phone the calendar shows three days, and the page is no wider than the screen", keepNarrow.columns === "3" && keepNarrow.days.split(",").length === 3 && keepNarrow.page <= 390, `${keepNarrow.columns} ${keepNarrow.days} ${keepNarrow.page}`);
    const tapDay = keepNarrow.days.split(",")[2];
    await inPage(`document.querySelector("[data-keep-window]").scrollIntoView({ block: "center" })`);
    await pause(200);
    const at = await pointAt(tapDay, 11 + 20 / 60);
    const keepTap = { x: Math.round(at.x), y: Math.round(at.y) };
    await chromeDo("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [keepTap] });
    await chromeDo("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
    check("a tap on the calendar puts the call there: 11:15", (await until(`document.querySelector(${JSON.stringify(startField)}).value === "${tapDay}T11:15"`)) && (await there(`${keepColumn(tapDay)} [data-keep-block="675-${675 + length}"]`)), await valueOf(startField));
    await fill(person, newer.id);
    await there(`[data-keep-card="${newer.id}"]`);
    const cardFits = await boxOf("[data-keep-card]");
    check("the card fits the phone's screen", cardFits.left >= 0 && cardFits.left + cardFits.width <= 390, `${Math.round(cardFits.left)} to ${Math.round(cardFits.left + cardFits.width)}`);
    await keepPicture("keep-phone.png");
    await chromeDo("Emulation.setTouchEmulationEnabled", { enabled: false });

    // Her account is paused while the page is open, with a person and a time chosen: the button takes her to the page that says so.
    await db.update(schema.user).set({ pausedAt: new Date() }).where(eq(schema.user.id, maria.id));
    const keptBeforePause = (await keptOf()).length;
    await press(submit);
    const sentToPaused = await until(`location.pathname === "/paused"`);
    await db.update(schema.user).set({ pausedAt: null }).where(eq(schema.user.id, maria.id));
    check("a host paused while the page was open is taken to the page that says so, and nothing is kept", sentToPaused && (await keptOf()).length === keptBeforePause, await inPage<string>("location.pathname"));
    socket.close();
  } finally {
    chrome.kill();
    const ids = made.length ? made : ["-"];
    // (What "A time set aside for one person" made: the kept time and its message to the person, her passed identity check, her note, a block.)
    await db.delete(schema.keptTimes).where(inArray(schema.keptTimes.hostId, ids));
    await db.delete(schema.messages).where(inArray(schema.messages.userId, ids));
    await db.delete(schema.identityChecks).where(inArray(schema.identityChecks.userId, ids));
    await db.delete(schema.hostNotes).where(inArray(schema.hostNotes.hostId, ids));
    await db.delete(schema.blocks).where(or(inArray(schema.blocks.blockerId, ids), inArray(schema.blocks.blockedId, ids)));
    // (The taken times of the part about the people who wait, should that part have stopped before its own clean-up: they hold on to their bookings.)
    await db.delete(schema.busyEntries).where(inArray(schema.busyEntries.userId, ids));
    await db.delete(schema.bookings).where(or(inArray(schema.bookings.hostId, ids), inArray(schema.bookings.customerId, ids)));
    if (callIds.length) {
      await db.delete(schema.attendanceEvents).where(inArray(schema.attendanceEvents.callId, callIds));
      await db.delete(schema.calls).where(inArray(schema.calls.id, callIds));
    }
    // (Opening the Hosting page wrote her settings, and opening "Available hours" her calendar.)
    await db.delete(schema.hostSettings).where(inArray(schema.hostSettings.userId, ids));
    // (And what the calendar of hours saved: her hours, the date with its own, and the member she paused.)
    await db.delete(schema.memberships).where(inArray(schema.memberships.hostId, ids));
    await db.delete(schema.weeklyHours).where(inArray(schema.weeklyHours.hostId, ids));
    await db.delete(schema.dayHours).where(inArray(schema.dayHours.hostId, ids));
    await db.delete(schema.hostCalendars).where(inArray(schema.hostCalendars.userId, ids));
    await db.delete(schema.hostProfiles).where(inArray(schema.hostProfiles.userId, ids));
    await db.delete(schema.emailOutbox).where(like(schema.emailOutbox.to, `hostingbrowser-${RUN}-%`));
    await removeTestsOf(ids);
    await db.delete(schema.user).where(inArray(schema.user.id, ids));
    await db.delete(schema.rateLimit);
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
