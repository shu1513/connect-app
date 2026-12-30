/**
 * Testing tool: the home page's calendar as a real browser draws it (plans/69-home-page-in-order.md, part 2).
 * scripts/home-check.ts reads what the server sends; the calendar's days, blocks, the box a press opens and its list
 * view only exist once the page runs in a browser. This tool opens the page in a hidden Chrome, steered over
 * Chrome's own debugging port, and looks at exactly that:
 *
 *   - plans/93-calendar-pop-up.md: a press on any block opens a box over the calendar, and the page stays where it
 *     is; a time people asked for is a block in the colour of the Accept button with bold words, and its box holds the people who asked, with
 *     Accept and Decline: an answer given there comes back to the same days, said in the box while people are left for
 *     that time and over the days once the box has closed;
 *   - plans/131-propose-all-free-times.md: "Propose another time" on a request opens a week of her calendar; her open
 *     hours go by themselves, a press of the mouse adds an hour for that person, "Remove" takes it out, and "Send to …"
 *     ends the request and leaves a proposal for the person to choose from, which keeps nothing on her calendar;
 *   - a request the person sent herself is a dashed block; its box says how it stands; the list "My requests"
 *     over the calendar holds the requests of every day, each with "Pending" and "Open"; the request's page that
 *     "Open" shows has "Cancel request", which asks first (plans/141-requests-on-the-home-page.md,
 *     plans/143-home-rows-say-what-they-are.md);
 *   - while the card of an urgent call is shown, that call's row in the list goes without its customer details;
 *     the box a press opens has them, as every call's box does (plans/164-we-talked.md, rule 6); without the card,
 *     the call's row has them;
 *   - plans/75-easier-to-use.md, part 4: on a computer a day's column is at least 100 pixels wide; a call that is
 *     pressed has its box inside the window; a week with only a kept time or only a dated note keeps its hours;
 *     the key names a kind of call only when one is in view;
 *   - plans/75-easier-to-use.md, part 8, as changed on 6 December 2026: the hours stand in a window that scrolls inside
 *     itself, under the day names, which stay where they are; it is as tall as the screen has room for (eight hours at
 *     least); it opens with the first call at the top; a note at its edge says how many calls are out of sight
 *     ("↓ 1 later"), and a press on it shows them; there is no red line; a block's words are at its
 *     top; the part of a call that began the day before says which day and when it began ("Sat 11:30 PM Ben"), not "…";
 *     a tall block that is a third of its day wide says its words over several lines.
 *   - plans/76-empty-week-grid.md: days that hold nothing are a short grid (the day names, the hours 9 to 17, about
 *     320 pixels high, today's column shaded) with a box in the middle, "Nothing booked this week" and one button:
 *     "Find a host" for someone whose calls are all over, only the words for a host (her one "Share my link" is
 *     at the top of her home page, beside her address). The List view of such days
 *     still says "No calls in these days.", and the arrows still lead to the week of a call, with its full grid.
 *
 * It makes one person who is host and customer, and one who only had a call (two real sign-ups; the rest written straight to the database), needs
 * no Stripe, and removes what it made. It needs Google Chrome on this computer (CHROME=/path/to/chrome otherwise).
 *
 * Usage: npx tsx scripts/home-browser-check.ts            (the app on http://localhost:3000)
 *        npx tsx scripts/home-browser-check.ts --app=http://localhost:3210
 */
import { config } from "dotenv";
config({ path: ".env.local", quiet: true });

import { spawn } from "node:child_process";
import { randomBytes, randomUUID } from "node:crypto";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { and, desc, eq, gt, inArray, isNull, like, or } from "drizzle-orm";
import { addDays, CALENDAR } from "../src/lib/home/calendar";
import { dayOf } from "../src/lib/home/rules";
import { TERMS_VERSION } from "../src/lib/terms";
import { requireLocalDatabase } from "./local-only";

const BASE = process.argv.find((arg) => arg.startsWith("--app="))?.slice("--app=".length).replace(/\/$/, "") ?? "http://localhost:3000";
const CHROME = process.env.CHROME ?? "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";
const RUN = randomUUID().slice(0, 8);
const MINUTE = 60_000;
const DAY = 24 * 60 * MINUTE;
const PORT = 9300 + Math.floor(Math.random() * 600);
/** The time zone the hidden Chrome is given. */
const ZONE = "America/New_York";

let failures = 0;
function check(label: string, ok: boolean, detail = "") {
  console.log(`${ok ? "  ok  " : " FAIL "} ${label}${detail ? `  (${detail})` : ""}`);
  if (!ok) failures++;
}
const pause = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));
const plain = (html: string) => html.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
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
  const { removeTestsOf } = await import("../src/lib/connection/tests");
  if ((await send("/login").catch(() => 0)) !== 200) throw new Error(`The app is not running at ${BASE}. Start it first.`);
  const now = new Date();
  const made: string[] = [];
  const callIds: string[] = [];
  const profile = mkdtempSync(join(tmpdir(), "home-browser-check-"));
  // A Chrome of its own, with its own empty profile: no login of anyone's browser is touched.
  const chrome = spawn(CHROME, ["--headless=new", `--remote-debugging-port=${PORT}`, `--user-data-dir=${profile}`, "--no-first-run", "--lang=en-US", "about:blank"], { stdio: "ignore" });

  try {
    await db.delete(schema.rateLimit);
    /** Someone signs up the way the form does, and opens the link in the confirmation email. */
    const signUp = async (first: string) => {
      const who = { name: `${first} Browser ${RUN}`, email: `homebrowser-${RUN}-${first.toLowerCase()}@example.test`, jar: new Map() as Jar, id: "" };
      await send("/api/auth/sign-up/email", { body: { name: who.name, email: who.email, password: randomBytes(12).toString("base64url"), callbackURL: "/welcome" } });
      let link = "";
      for (let i = 0; i < 25 && !link; i++) {
        const found = await db.select().from(schema.emailOutbox).where(and(eq(schema.emailOutbox.to, who.email), like(schema.emailOutbox.subject, "%Confirm your email%"))).orderBy(desc(schema.emailOutbox.createdAt));
        link = found[0]?.body.match(/https?:\/\/\S+/)?.[0] ?? "";
        if (!link) await pause(200);
      }
      if (!link) throw new Error(`No confirmation email for ${who.email}`);
      await send(link, { jar: who.jar });
      who.id = (await db.select().from(schema.user).where(eq(schema.user.email, who.email)))[0].id;
      made.push(who.id);
      await db.update(schema.user).set({ adultConfirmedAt: now, termsAcceptedAt: now, termsVersion: TERMS_VERSION, timeZone: "America/New_York" }).where(eq(schema.user.id, who.id));
      return who;
    };
    const maria = await signUp("Maria");

    const person = async (name: string) => {
      const id = `hb-${RUN}-${name}`;
      await db.insert(schema.user).values({ id, name: `${name} Person`, email: `homebrowser-${RUN}-${name}@example.test`, emailVerified: true, adultConfirmedAt: now, termsAcceptedAt: now, termsVersion: TERMS_VERSION, timeZone: "America/New_York" });
      made.push(id);
      return id;
    };
    const asHost = (userId: string, name: string, displayName: string) => db.insert(schema.hostProfiles).values({ userId, handle: `hb${RUN}${name}`, handleKey: `hb${RUN}${name}`, displayName, pricePer15Cents: 0, status: "approved", usConfirmedAt: now });
    await asHost(maria.id, "maria", "Maria Display");
    // A host needs a passed ID check to accept a request or propose another time (plans/82): pretended here.
    await db.insert(schema.identityChecks).values({ userId: maria.id, stripeSessionId: `vs_homebrowser_${maria.id}`, status: "verified", adult: true, verifiedName: "Check Host", checkedAt: new Date() });
    const [ben, sam, carla] = await Promise.all(["Ben", "Sam", "Carla"].map(person));
    await asHost(carla, "carla", "Carla Display");

    const at = (minutes: number) => new Date(Math.floor((Date.now() + minutes * MINUTE) / 1000) * 1000);
    /** A call that Maria hosts, at a moment and so many minutes long, with the request it came from. */
    const callAt = async (customerId: string, startsAt: Date, minutes: number, words: string) => {
      const endsAt = new Date(startsAt.getTime() + minutes * MINUTE);
      const [row] = await db.insert(schema.calls).values({ hostId: maria.id, customerId, startsAt, endsAt, roomName: `homebrowser-${randomUUID()}` }).returning();
      callIds.push(row.id);
      await db.insert(schema.bookings).values({ hostId: maria.id, customerId, startsAt, endsAt, lengthMinutes: minutes, breakMinutes: 5, pricePer15Cents: 0, totalCents: 0, freeCancelMinutes: 0, note: words, stage: "accepted", requestKey: randomUUID(), requestedAt: now, decidedAt: now, callId: row.id });
      return row;
    };
    /** A call of 30 minutes that Maria hosts, so many minutes from now. */
    const call = (customerId: string, startsInMinutes: number, words: string) => callAt(customerId, at(startsInMinutes), 30, words);
    /** A request Maria sent to Carla that waits for Carla's answer. */
    const ownRequestAt = async (startsAt: Date) => {
      const [row] = await db.insert(schema.bookings).values({ hostId: carla, customerId: maria.id, startsAt, endsAt: new Date(startsAt.getTime() + 30 * MINUTE), lengthMinutes: 30, breakMinutes: 5, pricePer15Cents: 0, totalCents: 0, freeCancelMinutes: 0, stage: "waiting", requestKey: randomUUID(), requestedAt: now, respondBy: new Date(Date.now() + DAY) }).returning();
      return row;
    };
    const urgent = await call(ben, 12, `Urgent words ${RUN}`);
    const later = await call(sam, 100, `Later words ${RUN}`);
    const ownSoon = await ownRequestAt(at(150));
    const ownFar = await ownRequestAt(at(20 * 24 * 60));
    // A time Maria proposed to Ben in place of a request (plans/69, part 4): a kept time that expires.
    const [keptTime] = await db.insert(schema.keptTimes).values({ hostId: maria.id, customerId: ben, startsAt: at(240), lengthMinutes: 30, expiresAt: at(24 * 60) }).returning();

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
    const htmlOf = async (selector: string) => (await inPage<string>(`document.querySelector(${JSON.stringify(selector)})?.innerHTML ?? ""`)) ?? "";
    const tap = async (selector: string) => {
      await inPage(`document.querySelector(${JSON.stringify(selector)}).click()`);
      await pause(250);
    };
    const tapView = async (name: "Calendar" | "List") => {
      await inPage(`[...document.querySelectorAll("button")].find((b) => b.textContent.trim() === "${name}").click()`);
      await pause(250);
    };
    /** The box a pressed block opens (plans/93-calendar-pop-up.md): whether it is open, and whether all of it is inside the browser's window. */
    const BOX = "dialog[data-calendar-chosen]";
    const boxPlace = () => inPage<{ open: boolean; inside: boolean }>(`(() => { const box = document.querySelector(${JSON.stringify(BOX)}); const place = box.getBoundingClientRect(); return { open: box.open, inside: box.open && place.top >= 0 && place.bottom <= window.innerHeight }; })()`);
    /** Whether the keyboard is on this thing: when the box closes, the keyboard goes back to the block that opened it. */
    const keyboardOn = (selector: string) => inPage<boolean>(`document.activeElement?.matches(${JSON.stringify(selector)}) === true`);
    /** Waits until something is so: a quarter of a second between looks, fifteen seconds at most. */
    const until = async (test: () => Promise<boolean>) => {
      for (let i = 0; i < 60; i++) {
        if (await test()) return true;
        await pause(250);
      }
      return false;
    };
    /** Waits for two pictures of the screen: by then the page has done whatever it was about to do. */
    const twoPictures = () => chromeDo("Runtime.evaluate", { expression: "new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(() => done(true))))", awaitPromise: true });
    /** Presses the box's X, and waits until the box is shut and empty again. */
    const closeBox = async () => {
      await tap("[data-calendar-close]");
      for (let i = 0; i < 20; i++) {
        if (!(await boxPlace()).open && (await inPage<string>(`document.querySelector(${JSON.stringify(BOX)}).getAttribute("data-calendar-chosen")`)) === "") return;
        await pause(100);
      }
    };
    /** Opens the home page so many pixels wide, and waits until the calendar is drawn. (A window 2600 pixels tall holds the whole page; a shorter one is asked for where it matters what is in sight.) */
    const open = async (width: number, path = "/", height = 2600) => {
      await chromeDo("Emulation.setDeviceMetricsOverride", { width, height, deviceScaleFactor: 1, mobile: width < 500 });
      await chromeDo("Page.navigate", { url: `${BASE}${path}` });
      for (let i = 0; i < 80; i++) {
        await pause(250);
        if ((await count("[data-calendar-days]")) > 0) return;
      }
      throw new Error("The calendar was never drawn in the browser.");
    };
    await chromeDo("Page.enable");
    await chromeDo("Network.enable");
    await chromeDo("Emulation.setTimezoneOverride", { timezoneId: ZONE });
    for (const [name, value] of maria.jar) await chromeDo("Network.setCookie", { name, value, url: BASE });
    // Each look opens the week of the very thing it is about, by its day in the browser's time zone. With "today's
    // week" a call or a request a few hours ahead falls into the next week late on a Saturday, and a correct calendar
    // would fail. So no check counts on two things being in one week, except the far request being in another.
    const weekOf = (row: { startsAt: Date }) => `/?day=${dayOf(row.startsAt, ZONE)}`;
    const own = (id: string) => `[data-calendar-own="${id}"]`;
    const details = (callId: string) => `[data-customer-details="${callId}"]`;

    // ----------------------------------------------------------------------
    console.log("\n1. A wide window: her own requests in the calendar");
    await open(1280, weekOf(ownSoon));
    check("the calendar is drawn, seven days wide", (await inPage<string>("document.querySelector('[data-calendar-columns]').getAttribute('data-calendar-columns')")) === "7");
    check('her own request is a dashed block that says "Request: Carla"', plain(await htmlOf(own(ownSoon.id))) === "Request: Carla" && (await inPage<string>(`getComputedStyle(document.querySelector('${own(ownSoon.id)}')).borderTopStyle`)) === "dashed", plain(await htmlOf(own(ownSoon.id))));
    await tap(own(ownSoon.id));
    const chosen = await htmlOf("[data-calendar-chosen]");
    // No box in the middle of the screen, nothing greyed out (the founder, 23 December 2026: plans/172-no-centre-pop-ups.md).
    const atBlock = await inPage<string>(`JSON.stringify((() => {
      const box = document.querySelector(${JSON.stringify(BOX)});
      const [b, at] = [box.getBoundingClientRect(), document.querySelector(${JSON.stringify(own(ownSoon.id))}).getBoundingClientRect()];
      const lowest = Math.max(12, innerHeight - 12 - b.height);
      const top = at.bottom + 6 <= lowest ? at.bottom + 6 : at.top - 6 - b.height >= 12 ? at.top - 6 - b.height : lowest;
      const left = Math.max(12, Math.min(at.left, document.documentElement.clientWidth - b.width - 12));
      return { grey: getComputedStyle(box, "::backdrop").backgroundColor, top: Math.abs(b.top - top) < 2, left: Math.abs(b.left - left) < 2, middle: Math.abs(b.left + b.width / 2 - innerWidth / 2) < 2 && Math.abs(b.top + b.height / 2 - innerHeight / 2) < 2 };
    })())`).then((text) => JSON.parse(text) as { grey: string; top: boolean; left: boolean; middle: boolean });
    check("the box stands at the pressed block, not in the middle of the screen, and nothing behind it is greyed out", atBlock.grey === "rgba(0, 0, 0, 0)" && atBlock.top && atBlock.left && !atBlock.middle, JSON.stringify(atBlock));
    check("a press opens a box that says whom she asked and how it stands, with no link to the request's old page (plans/141)", (await boxPlace()).inside && !chosen.includes("/bookings/") && plain(chosen).includes("Carla Display") && plain(chosen).includes("My request: waiting for the host's answer"), plain(chosen).slice(0, 140));
    await closeBox();
    check("the X closes the box, and it then holds nothing", !(await boxPlace()).open && (await htmlOf(BOX)) === "" && (await inPage<string>(`document.querySelector(${JSON.stringify(BOX)}).getAttribute("data-calendar-chosen")`)) === "");
    check("and the keyboard is back on the block that opened it", await keyboardOn(own(ownSoon.id)));
    // plans/141-requests-on-the-home-page.md: the list "My requests" holds her requests of every day. plans/143: each reads "Pending" and has "Open".
    const ownRow = (id: string) => `[data-own-request="${id}"]`;
    check('"My requests" holds both of her requests, the one on a day in view and the one on a day that is not, each pressed as a whole row with no word "Open" (the founder, 23 December 2026); the line under the calendar is gone', plain(await htmlOf("[data-own-requests]")).startsWith("My requests") && !plain(await htmlOf(ownRow(ownSoon.id))).includes("Open") && !plain(await htmlOf(ownRow(ownFar.id))).includes("Open") && (await count(`${ownRow(ownSoon.id)} a[data-row-link]`)) === 1 && (await count(`${ownRow(ownFar.id)} a[data-row-link]`)) === 1 && (await count("[data-own-asks-elsewhere]")) === 0 && (await count(own(ownFar.id))) === 0, plain(await htmlOf("[data-own-requests]")).slice(0, 160));
    check('a waiting request reads "Pending" after its time, and has no "Cancel request" on its row (plans/143)', plain(await htmlOf(ownRow(ownSoon.id))).includes("· Pending") && !plain(await htmlOf(ownRow(ownSoon.id))).includes("Cancel request") && (await count(`${ownRow(ownSoon.id)} button`)) === 0, plain(await htmlOf(ownRow(ownSoon.id))));
    // A press on the row's words, not on its arrow, shows the request, and "Cancel request" is there (plans/143, rule C1):
    // a real press of the mouse at the middle of the host's name, so what lies on top there is what takes it.
    const nameAt = await inPage<{ x: number; y: number }>(`(() => { const name = document.querySelector(${JSON.stringify(`${ownRow(ownFar.id)} p`)}); name.scrollIntoView({ block: "center" }); const place = name.getBoundingClientRect(); return { x: place.left + 20, y: place.top + place.height / 2 }; })()`);
    for (const type of ["mousePressed", "mouseReleased"]) await chromeDo("Input.dispatchMouseEvent", { type, x: nameAt.x, y: nameAt.y, button: "left", clickCount: 1 });
    for (let i = 0; i < 80 && !(await inPage<string>("location.pathname + location.search")).startsWith(`/bookings/${ownFar.id}`); i++) await pause(250);
    check("a press on the row's words leads to the request", (await inPage<string>("location.pathname + location.search")) === `/bookings/${ownFar.id}?open=1`, await inPage<string>("location.pathname + location.search"));
    for (let i = 0; i < 80 && (await count("[data-opened-request] button")) === 0; i++) await pause(250);
    check('the row shows the request with "Pending" and "Cancel request" under it', plain(await htmlOf("[data-opened-request] > p")) === "Pending" && plain(await htmlOf("[data-opened-request]")).includes("Cancel request"), plain(await htmlOf("[data-opened-request]")).slice(0, 120));
    // The button is in the server's HTML, so a press can come before the page's script is ready: press again until the question is open.
    for (let i = 0; i < 40 && (await count("[data-cancel-request-sure][open]")) !== 1; i++) {
      await inPage(`document.querySelector('[data-opened-request] button')?.click()`);
      await pause(250);
    }
    const sure = plain(await htmlOf("[data-cancel-request-sure][open]"));
    check('"Cancel request" asks first, by the host\'s name, and says that it is free', sure.includes("Are you sure you want to cancel this request with Carla Display?") && sure.includes("Cancelling this request is free.") && sure.includes("Keep it"), sure.slice(0, 200));
    await inPage(`[...document.querySelectorAll("[data-cancel-request-sure][open] button")].find((b) => b.textContent.trim() === "Keep it")?.click()`);
    check('"Keep it" closes the question and the request is still there', (await count("[data-cancel-request-sure][open]")) === 0 && (await count("[data-opened-request]")) === 1);
    // Back on the home page, for what follows.
    await open(1280, weekOf(ownSoon));
    check("and it is still in \"My requests\" on the home page", (await count(ownRow(ownFar.id))) === 1);
    await tapView("List");
    const list = await htmlOf("[data-calendar-list]");
    check("the List view holds her request, without a link", list.includes(`data-own-ask="${ownSoon.id}"`) && !list.includes("/bookings/"));

    // ----------------------------------------------------------------------
    console.log("\n2. The urgent call's customer details: once on the page, whichever view is open");
    await open(1280, weekOf(urgent));
    check("the card of the urgent call is there, with the customer's words", (await count(`[data-next-call="${urgent.id}"] ${details(urgent.id)}`)) === 1 && plain(await htmlOf(`[data-next-call="${urgent.id}"]`)).includes(`Urgent words ${RUN}`));
    await tap(`[data-calendar-call="${urgent.id}"]`);
    check("pressed in the calendar, its box has them too (plans/164, rule 6)", (await count(`[data-calendar-chosen] [data-call="${urgent.id}"]`)) === 1 && (await count(`[data-calendar-chosen] ${details(urgent.id)}`)) === 1 && (await count(details(urgent.id))) === 2 && (await htmlOf(BOX)).includes(`href="/calls/${urgent.id}"`), `${await count(details(urgent.id))} on the page`);
    await closeBox();
    await tapView("List");
    check("in the List view its row is there, without them: the card above has them", (await count(`[data-calendar-list] [data-call="${urgent.id}"]`)) === 1 && (await count(details(urgent.id))) === 1, `${await count(details(urgent.id))} on the page`);
    await open(1280, weekOf(later));
    await tap(`[data-calendar-call="${later.id}"]`);
    check("the other call's box has its own customer's words", (await count(`[data-calendar-chosen] ${details(later.id)}`)) === 1 && plain(await htmlOf("[data-calendar-chosen]")).includes(`Later words ${RUN}`));
    // A box that shut by itself stays shut. Narrow, the calendar shows three days from the day asked for: the call's day
    // is not among them here, so its box closes. Wide again, the call is back in view, and nothing was pressed.
    const weekDays = (await inPage<string>(`document.querySelector("[data-calendar-days]").getAttribute("data-calendar-days")`)).split(",");
    const [laterDay, laterEnds] = [dayOf(later.startsAt, ZONE), dayOf(new Date(later.startsAt.getTime() + 30 * MINUTE), ZONE)];
    await open(1280, `/?day=${weekDays.includes(addDays(laterEnds, 1)) ? addDays(laterEnds, 1) : addDays(laterDay, -3)}`);
    await tap(`[data-calendar-call="${later.id}"]`);
    const openWide = (await boxPlace()).open;
    await chromeDo("Emulation.setDeviceMetricsOverride", { width: 600, height: 2600, deviceScaleFactor: 1, mobile: false });
    const shutNarrow = await until(async () => !(await boxPlace()).open && (await count(`[data-calendar-call="${later.id}"]`)) === 0);
    await chromeDo("Emulation.setDeviceMetricsOverride", { width: 1280, height: 2600, deviceScaleFactor: 1, mobile: false });
    const backInView = await until(async () => (await count(`[data-calendar-call="${later.id}"]`)) > 0);
    await twoPictures();
    check("a call's box that shut because its day left the narrow calendar does not open again by itself in the wide one", openWide && shutNarrow && backInView && !(await boxPlace()).open, JSON.stringify({ openWide, shutNarrow, backInView }));

    // ----------------------------------------------------------------------
    console.log("\n3. Another week, and a phone-sized window");
    await open(1280, weekOf(ownFar));
    check('moved to the far request\'s week, that one is the block, and the near one is still in "My requests" over the calendar (plans/141)', (await count(own(ownFar.id))) >= 1 && (await count(own(ownSoon.id))) === 0 && (await count(`[data-own-request="${ownSoon.id}"]`)) === 1 && (await count("[data-own-asks-elsewhere]")) === 0);
    // Three days are the day asked for and the two after it: her request's own day is always the first of them.
    await open(390, weekOf(ownSoon));
    check("phone-sized: three days, her request's block is there, and nothing is wider than the screen", (await inPage<string>("document.querySelector('[data-calendar-columns]').getAttribute('data-calendar-columns')")) === "3" && (await count(own(ownSoon.id))) >= 1 && (await inPage<boolean>("document.documentElement.scrollWidth <= window.innerWidth + 1")));

    // ----------------------------------------------------------------------
    console.log("\n4. With no urgent call there is no card, and the next call's row keeps the details");
    await db.delete(schema.bookings).where(eq(schema.bookings.callId, urgent.id));
    await db.delete(schema.calls).where(eq(schema.calls.id, urgent.id));
    await open(1280, weekOf(later));
    await tap(`[data-calendar-call="${later.id}"]`);
    check("no card; the next call's box has its customer's words", (await count("[data-next-call]")) === 0 && (await count(`[data-calendar-chosen] ${details(later.id)}`)) === 1 && plain(await htmlOf("[data-calendar-chosen]")).includes(`Later words ${RUN}`));

    // ----------------------------------------------------------------------
    console.log("\n5. A time she is keeping for one person is on her calendar (plans/69, choice H)");
    const keptBlock = `[data-calendar-kept="${keptTime.id}"]`;
    await open(1280, weekOf(keptTime));
    check('a dotted block that says "Kept: Ben"', plain(await htmlOf(keptBlock)) === "Kept: Ben" && (await inPage<string>(`getComputedStyle(document.querySelector('${keptBlock}')).borderTopStyle`)) === "dotted", plain(await htmlOf(keptBlock)));
    await tap(keptBlock);
    check("its box says whom the time is kept for, and leads to her calendar page, where she can remove it", (await boxPlace()).inside && plain(await htmlOf(BOX)).includes("30 minutes, kept for Ben Person") && (await htmlOf(BOX)).includes('href="/host/calendar"'), plain(await htmlOf(BOX)).slice(0, 160));
    await open(390, weekOf(keptTime));
    check("phone-sized: the block is there too, and nothing is wider than the screen", (await count(keptBlock)) >= 1 && (await inPage<boolean>("document.documentElement.scrollWidth <= window.innerWidth + 1")));
    await db.update(schema.keptTimes).set({ expiresAt: new Date(Date.now() - MINUTE) }).where(eq(schema.keptTimes.id, keptTime.id));
    await open(1280, weekOf(keptTime));
    check("once it has expired the block is gone", (await count(keptBlock)) === 0 && (await count("[data-calendar-columns]")) === 1);

    // ----------------------------------------------------------------------
    console.log("\n6. Three people ask for one time: she proposes another time to two of them in the form, then accepts the third (plans/69, decision 4)");
    const { momentIn } = await import("../src/lib/booking/calendar");
    const { PASSED_OVER } = await import("../src/lib/booking/rules");
    await db.insert(schema.hostCalendars).values({ userId: maria.id, timeZone: ZONE, lengths: "15,30" }).onConflictDoNothing();
    await db.insert(schema.weeklyHours).values([1, 2, 3, 4, 5, 6, 7].map((weekday) => ({ hostId: maria.id, weekday, startMinute: 0, endMinute: 1440 })));
    const askers = await Promise.all(["Ann", "Bob", "Cy"].map(person));
    const slot = at(3 * 24 * 60);
    const [ann, bob, cy] = await Promise.all(
      askers.map(async (customerId) => (await db.insert(schema.bookings).values({ hostId: maria.id, customerId, startsAt: slot, endsAt: new Date(slot.getTime() + 30 * MINUTE), lengthMinutes: 30, breakMinutes: 5, pricePer15Cents: 0, totalCents: 0, freeCancelMinutes: 0, stage: "waiting", requestKey: randomUUID(), requestedAt: now, respondBy: new Date(Date.now() + DAY) }).returning())[0]),
    );
    const said = (words: string) => inPage<boolean>(`document.body.innerText.includes(${JSON.stringify(words)})`);
    const box = (bookingId: string) => `[data-propose="${bookingId}"]`;
    /** Opens the form of one request and waits for its calendar, which is there once the page's script runs (plans/131-propose-all-free-times.md). */
    const openForm = async (bookingId: string) => {
      // (Its button opens the box the form is in: plans/156-propose-in-its-own-box.md.)
      await inPage(`(() => { const box = document.querySelector('[data-propose-fold="${bookingId}"]'); if (!box.open) document.querySelector('[data-propose-open="${bookingId}"]').click(); })()`);
      return until(async () => (await count(`${box(bookingId)} [data-mark-days]`)) === 1);
    };
    /** "Send to …": her open hours go by themselves, with whatever she added on the calendar. */
    const sendForm = (bookingId: string) => tap(`${box(bookingId)} [data-propose-send]`);
    type FormLooks = { zone: string; columns: string; days: string[]; open: string[]; askedInSight: boolean; extra: string[]; lines: string[]; listWords: string; key: boolean; refused: string; send: string; fold: boolean; zoneName: string; sentenceShown: boolean; noteField: string };
    /** What the form of one request shows and holds. With the day and the minute asked for: her open hours on that day, and whether that minute is in sight. */
    const formLooks = (bookingId: string, askedDay = "", askedMinute = 0) =>
      inPage<string>(`JSON.stringify((() => {
        const root = document.querySelector('${box(bookingId)}') ?? document.createElement("div");
        const days = root.querySelector("[data-mark-days]");
        const hours = root.querySelector("[data-mark-window]")?.getBoundingClientRect();
        const askedColumn = root.querySelector('[data-mark-column="${askedDay}"]');
        const askedAt = askedColumn ? askedColumn.getBoundingClientRect().top + ${(askedMinute / 60) * CALENDAR.hourPixels} : -1;
        return {
          zone: root.querySelector("[data-mark-zone]")?.dataset.markZone ?? "",
          columns: days?.dataset.markColumns ?? "",
          days: (days?.dataset.markDays ?? "").split(","),
          open: [...root.querySelectorAll('[data-mark-column="${askedDay}"] [data-mark-open]')].map((one) => one.dataset.markOpen),
          askedInSight: !!hours && !!askedColumn && askedAt >= hours.top && askedAt < hours.bottom,
          extra: [...root.querySelectorAll("[data-mark-extra]")].map((one) => one.closest("[data-mark-column]").dataset.markColumn + ":" + one.dataset.markExtra),
          lines: [...root.querySelectorAll("[data-mark-line]")].map((one) => one.dataset.markLine),
          listWords: root.querySelector("[data-mark-list]")?.textContent.trim() ?? "",
          key: (root.querySelector("[data-mark-key]")?.textContent ?? "") === "My open hoursExtra time for Bob Person",
          refused: root.querySelector("[data-propose-refused]")?.textContent ?? "",
          send: root.querySelector("[data-propose-send]")?.textContent.trim() ?? "",
          fold: document.querySelector('[data-propose-fold="${bookingId}"]')?.open ?? false,
          zoneName: root.querySelector("[data-mark-zone-name]")?.textContent ?? "",
          sentenceShown: !(root.querySelector("[data-mark-zone]")?.classList.contains("sr-only") ?? false),
          // The field itself, not one folded away behind something to press.
          noteField: (root.querySelector("textarea[data-propose-note]")?.closest("details") ? null : root.querySelector("textarea[data-propose-note]")?.getAttribute("placeholder")) ?? "",
        };
      })())`).then((text) => JSON.parse(text) as FormLooks);
    /** A press of the mouse on the calendar of one request's form, on a day and at an hour of it (16.5 is half past 4 PM). The arrow is pressed until that day is in view. */
    const pressAt = async (bookingId: string, onDay: string, hour: number) => {
      for (let i = 0; i < 4 && !(await formLooks(bookingId)).days.includes(onDay); i++) await tap(`${box(bookingId)} [data-mark-after]`);
      await inPage(`(() => { const hours = document.querySelector('${box(bookingId)} [data-mark-window]'); hours.scrollTop = ${Math.max(0, Math.floor(hour) - 2) * CALENDAR.hourPixels}; hours.scrollIntoView({ block: "center" }); })()`);
      await pause(200);
      const column = await inPage<{ left: number; top: number; width: number }>(`(() => { const place = document.querySelector('${box(bookingId)} [data-mark-column="${onDay}"]').getBoundingClientRect(); return { left: place.left, top: place.top, width: place.width }; })()`);
      const point = { x: Math.round(column.left + column.width / 2), y: Math.round(column.top + hour * CALENDAR.hourPixels) };
      await chromeDo("Input.dispatchMouseEvent", { type: "mouseMoved", ...point, button: "none", buttons: 0 });
      await chromeDo("Input.dispatchMouseEvent", { type: "mousePressed", ...point, button: "left", buttons: 1, clickCount: 1 });
      await chromeDo("Input.dispatchMouseEvent", { type: "mouseReleased", ...point, button: "left", buttons: 0, clickCount: 1 });
    };
    const row = async (id: string) => (await db.select().from(schema.bookings).where(eq(schema.bookings.id, id)))[0];
    /** The times she proposed to one person (plans/131): one proposal for each request she answered that way, and the hours she added to it. */
    const proposalsFor = (customerId: string) => db.select().from(schema.timeProposals).where(and(eq(schema.timeProposals.hostId, maria.id), eq(schema.timeProposals.customerId, customerId)));
    const stretchesOf = (proposalId: string) => db.select().from(schema.timeProposalStretches).where(eq(schema.timeProposalStretches.proposalId, proposalId));
    const keptFor = (customerIds: string[]) => db.select().from(schema.keptTimes).where(and(eq(schema.keptTimes.hostId, maria.id), inArray(schema.keptTimes.customerId, customerIds)));
    // (Eleven days ahead: always in another week than the time the three asked for, three days ahead.)
    const day = dayOf(new Date(Date.now() + 11 * DAY), ZONE);

    // The time the three asked for, on her calendar (plans/93-calendar-pop-up.md).
    const askBlock = "[data-calendar-ask]";
    await open(1280, weekOf({ startsAt: slot }));
    const askLook = await inPage<{ words: string; fill: string; weight: string }>(`(() => { const block = document.querySelector("${askBlock}"); const look = getComputedStyle(block); return { words: block.textContent.trim(), fill: look.backgroundColor, weight: look.fontWeight }; })()`);
    check('the time three people asked for is a block in the colour of the Accept button with bold words, "3 requests", and the key says "Waiting for my answer"', askLook.words === "3 requests" && askLook.fill === "rgb(194, 65, 12)" && Number(askLook.weight) >= 700 && plain(await htmlOf("[data-calendar-key]")).includes("Waiting for my answer"), JSON.stringify(askLook));
    await tap(askBlock);
    check('a press opens a box over the calendar with the three people, each with Accept, Decline and "Propose another time"; she is still on the home page', (await boxPlace()).inside && plain(await htmlOf(`${BOX} h2`)) === "3 requests waiting for my answer" && (await count(`${BOX} [data-request]`)) === 3 && (await count(`${BOX} [data-propose]`)) === 3 && (await inPage<string>("location.pathname")) === "/", plain(await htmlOf(`${BOX} h2`)));
    // "Propose another time" in that box opens its own box over it (plans/156); closing that one leaves the calendar's box open.
    await inPage(`document.querySelector(${JSON.stringify(`${BOX} [data-propose-open]`)}).click()`);
    await pause(300);
    const nestedOpened = await inPage<boolean>(`(() => { const inner = document.querySelector(${JSON.stringify(`${BOX} dialog[data-propose-fold]`)}); return inner.open && inner.matches(":modal"); })()`);
    await inPage(`document.querySelector(${JSON.stringify(`${BOX} dialog[data-propose-fold][open] [data-propose-close]`)})?.click()`);
    await pause(300);
    const nested = { opened: nestedOpened, innerShut: (await count(`${BOX} dialog[data-propose-fold][open]`)) === 0, outerOpen: (await boxPlace()).open, people: await count(`${BOX} [data-request]`) };
    check('in the calendar\'s box, "Propose another time" opens its form in a box over it, and "Close" closes that one only', nested.opened && nested.innerShut && nested.outerOpen && nested.people === 3, JSON.stringify(nested));
    // The Escape key, pressed as a person presses it.
    for (const type of ["keyDown", "keyUp"]) await chromeDo("Input.dispatchKeyEvent", { type, key: "Escape", code: "Escape", windowsVirtualKeyCode: 27 });
    const closedByEscape = await until(async () => !(await boxPlace()).open);
    check("the Escape key closes it", closedByEscape);
    check("and the keyboard is back on the block", await keyboardOn(askBlock));
    // The browser tells the page of a closing a moment after it. A press that comes in between opens the box, and it stays
    // open: here the block is pressed in the very moment the box shuts.
    await tap(askBlock);
    // Each way of closing in turn. (The page itself notes the press and the late word of the closing, so the check waits for both and for nothing longer.)
    const shutWays: [string, () => Promise<unknown>][] = [
      ["the Escape key", async () => { for (const type of ["keyDown", "keyUp"]) await chromeDo("Input.dispatchKeyEvent", { type, key: "Escape", code: "Escape", windowsVirtualKeyCode: 27 }); }],
      ["the X", () => inPage(`document.querySelector("${BOX} [data-calendar-close]").click()`)],
      ["a press beside the box", async () => { for (const type of ["mousePressed", "mouseReleased"]) await chromeDo("Input.dispatchMouseEvent", { type, x: 5, y: 5, button: "left", clickCount: 1 }); }],
    ];
    for (const [way, shut] of shutWays) {
      await inPage(`(() => { const box = document.querySelector("${BOX}"); window.pressedAtOnce = false; window.closeCame = false; box.addEventListener("close", () => { window.closeCame = true; }, { once: true }); new MutationObserver((_, self) => { if (box.open) return; self.disconnect(); window.pressedAtOnce = true; document.querySelector("${askBlock}").click(); }).observe(box, { attributes: true, attributeFilter: ["open"] }); })()`);
      await shut();
      const pressedAtOnce = await until(() => inPage<boolean>("window.pressedAtOnce && window.closeCame"));
      // (Two pictures of the screen later, the page has done whatever that late word made it do.)
      await twoPictures();
      check(`a press on a block in the moment the box shuts (${way}) opens it again, and it stays open`, pressedAtOnce && (await boxPlace()).open && (await count(`${BOX} [data-request]`)) === 3);
    }
    await closeBox();
    await tap(askBlock);
    // A press beside the box, on the dimmed page: the corner of the window.
    const openAgain = (await boxPlace()).open;
    for (const type of ["mousePressed", "mouseReleased"]) await chromeDo("Input.dispatchMouseEvent", { type, x: 5, y: 5, button: "left", clickCount: 1 });
    check("a press beside the box closes it too", openAgain && (await until(async () => !(await boxPlace()).open)));
    check("and the keyboard is back on the block then too", await keyboardOn(askBlock));
    check("closed, nothing was answered: all three still wait", !(await boxPlace()).open && (await Promise.all([ann, bob, cy].map(async (one) => (await row(one.id)).stage))).every((stage) => stage === "waiting"));

    await open(1280);
    // "Propose another time" is a third button beside Accept and Decline (the founder, 7 December 2026); its form opens in a box over the page (the founder, 21 December 2026: plans/156-propose-in-its-own-box.md).
    const answers = await inPage<string>(`JSON.stringify((() => {
      const fold = document.querySelector('[data-propose-fold="${ann.id}"]');
      const press = document.querySelector('[data-propose-open="${ann.id}"]');
      const form = document.querySelector('${box(ann.id)}');
      const decline = [...press.parentElement.querySelectorAll("button")].find((b) => b.textContent.trim() === "Decline");
      const [mine, theirs] = [press.getBoundingClientRect(), decline.getBoundingClientRect()];
      const look = (el) => { const s = getComputedStyle(el); return [s.borderTopWidth, s.borderTopColor, s.borderTopLeftRadius, s.backgroundColor, s.fontWeight, s.height].join(" "); };
      const before = form.getBoundingClientRect().height;
      press.click();
      const after = form.getBoundingClientRect();
      // The box lies over the page (the browser's own dialog, with the page behind it out of reach), and the list behind it has not moved.
      const placed = (() => {
        const f = fold.getBoundingClientRect();
        const lowest = Math.max(12, innerHeight - 12 - f.height);
        const top = mine.bottom + 6 <= lowest ? mine.bottom + 6 : mine.top - 6 - f.height >= 12 ? mine.top - 6 - f.height : lowest;
        return Math.abs(f.top - top) < 2 && Math.abs(f.left - Math.max(12, Math.min(mine.left, document.documentElement.clientWidth - f.width - 12))) < 2;
      })();
      const open = { placed, clear: getComputedStyle(fold, "::backdrop").backgroundColor === "rgba(0, 0, 0, 0)", shown: after.height > 0, over: fold.open && fold.matches(":modal"), title: fold.querySelector("h2")?.textContent.trim() ?? "", stayed: Math.abs(press.getBoundingClientRect().top - mine.top) < 1, tall: document.documentElement.scrollHeight };
      fold.querySelector("[data-propose-close]").click();
      return { words: press.textContent.trim(), beside: Math.abs(mine.top - theirs.top) < 1 && mine.left > theirs.right, same: look(press) === look(decline), before, was: document.documentElement.scrollHeight, ...open, closed: form.getBoundingClientRect().height, shut: !fold.open };
    })())`).then((text) => JSON.parse(text) as { words: string; beside: boolean; same: boolean; before: number; was: number; placed: boolean; clear: boolean; shown: boolean; over: boolean; title: string; stayed: boolean; tall: number; closed: number; shut: boolean });
    check('"Propose another time" is a button beside Decline that looks like it; a press opens its form in a box at the button, nothing greyed out, with the person\'s name as its title, and the list behind it does not move or grow; "Close" closes the box', answers.words === "Propose another time" && answers.beside && answers.same && answers.before === 0 && answers.placed && answers.clear && answers.shown && answers.over && answers.title === "Propose another time to Ann Person" && answers.stayed && answers.tall === answers.was && answers.closed === 0 && answers.shut, JSON.stringify(answers));
    // The small week at the right of the box (plans/92-shorter-home-boxes.md): one for the time the three asked for.
    // A call of hers on the same day, well clear of that time, makes one grey bar certain: after the time, or before it late in the evening.
    const slotHour = Number(new Intl.DateTimeFormat("en-US", { timeZone: ZONE, hour: "numeric", hourCycle: "h23" }).format(slot));
    const beside = await callAt(sam, new Date(slot.getTime() + (slotHour < 20 ? 2 : -3) * 60 * MINUTE), 30, `Beside the slot ${RUN}`);
    const weekLooks = () =>
      inPage<string>(`JSON.stringify((() => {
        // Only the small weeks of the requests sent to her: her own requests have one each too (plans/141).
        const strips = document.querySelectorAll("[data-requests-to-answer] [data-slot-strip]");
        const strip = strips[0];
        const day = strip.querySelector("[data-slot-day]:has([data-slot-ask])");
        const ask = day?.querySelector("[data-slot-ask]");
        const at = ask?.getBoundingClientRect();
        const rects = [...(day?.querySelectorAll("[data-slot-taken]") ?? [])].map((bar) => bar.getBoundingClientRect());
        const bars = rects.map((rect) => rect.top);
        const level = (rect) => !!at && rect.top < at.bottom && rect.bottom > at.top;
        // Half a pixel of give: the orange ends and the grey begins at the middle of the day, and a browser may round
        // the two edges a sixty-fourth of a pixel apart, which no eye sees. \`apart\` says how far the grey begins after the orange ends.
        const give = 0.5;
        return { strips: strips.length, shown: strip.getBoundingClientRect().width > 0, days: strip.querySelectorAll("[data-slot-day]").length, slivers: ask?.children.length ?? 0, tinted: day ? getComputedStyle(day).backgroundColor : "", after: !!at && bars.some((top) => top > at.bottom), before: !!at && bars.some((top) => top < at.top), covered: rects.some((rect) => level(rect) && rect.left < at.right - give && rect.right > at.left + give), besideIt: rects.some((rect) => level(rect) && rect.left >= at.right - give), apart: rects.filter(level).map((rect) => rect.left - at.right) };
      })())`).then((text) => JSON.parse(text) as { strips: number; shown: boolean; days: number; slivers: number; tinted: string; after: boolean; before: boolean; covered: boolean; besideIt: boolean; apart: number[] });
    await open(1280);
    const week = await weekLooks();
    check("beside the time the three asked for stands one small week: seven days, three orange slivers on a tinted day, and her other call of that day as a grey bar on the right side of them", week.strips === 1 && week.shown && week.days === 7 && week.slivers === 3 && week.tinted === "rgb(255, 247, 237)" && (slotHour < 20 ? week.after : week.before) && !week.covered, JSON.stringify(week));
    await open(390);
    check("phone-sized, the small week is not shown", !(await weekLooks()).shown);
    // Something she already has at the very time asked for must not be hidden under the orange: the two stand side by side.
    const atOnce = await callAt(sam, slot, 30, `At the slot ${RUN}`);
    await open(1280);
    const shared = await weekLooks();
    check("a call of hers at the very time asked for stands beside the three slivers, not under them", shared.slivers === 3 && !shared.covered && shared.besideIt, JSON.stringify(shared));
    for (const extra of [beside, atOnce]) {
      await db.delete(schema.bookings).where(eq(schema.bookings.callId, extra.id));
      await db.delete(schema.calls).where(eq(schema.calls.id, extra.id));
    }
    await open(1280);
    // (No line "propose before you accept" over the three any more: plans/135-a-clashing-request-stays.md took it away.)
    check('each of the three requests has "Propose another time", and its form says which time zone its times are in: her calendar\'s', (await count("[data-propose]")) === 3 && (await count("[data-propose-first]")) === 0 && (await formLooks(ann.id)).zone === ZONE && plain(await htmlOf(box(ann.id))).includes("Times are in your calendar's time zone, America/New York."));
    // The calendar of "Propose another time" (plans/131-propose-all-free-times.md): her open hours go by themselves, and
    // she adds other times on it. For the first person she adds an hour, 4 PM eleven days ahead.
    const added = `${day}:960-1020`;
    await openForm(ann.id);
    await pressAt(ann.id, day, 16 + 5 / 60);
    const addedForAnn = await until(async () => (await formLooks(ann.id)).lines.join() === added);
    // She changes her calendar's time zone in another tab; this page still shows the old one over the calendar.
    await db.update(schema.hostCalendars).set({ timeZone: "America/Chicago" }).where(eq(schema.hostCalendars.userId, maria.id));
    await sendForm(ann.id);
    const refused = await until(async () => (await said("Your calendar's time zone has changed since this page was opened. Nothing was proposed.")) && (await formLooks(ann.id)).zone === "America/Chicago");
    const afterRefusal = await formLooks(ann.id);
    check("a form that showed another time zone than her calendar has now sends nothing: she is told, the request still waits, and the page now shows the new zone, with the form folded shut and the hour she added gone", addedForAnn && refused && (await row(ann.id)).stage === "waiting" && (await proposalsFor(ann.customerId)).length === 0 && !afterRefusal.fold && afterRefusal.lines.length === 0, `${addedForAnn} ${JSON.stringify(afterRefusal)}`);
    await db.update(schema.hostCalendars).set({ timeZone: ZONE }).where(eq(schema.hostCalendars.userId, maria.id));

    await open(1280);
    // Nothing added this time: what she sends is her open hours alone.
    await openForm(ann.id);
    await sendForm(ann.id);
    const first = (await until(async () => (await count(box(ann.id))) === 0)) && (await said("Sent. Their request for the old time has ended"));
    const [forAnn] = await proposalsFor(ann.customerId);
    check("she sends the first her open hours alone: the page says so, that request is gone from the list, and a proposal waits for that person's choice, with a last moment to choose and no added time", first && (await row(ann.id)).endedReason === PASSED_OVER.proposed && forAnn?.bookingId === ann.id && forAnn.proposedBy === "host" && forAnn.lengthMinutes === 30 && forAnn.endedAt === null && forAnn.expiresAt.getTime() > Date.now() && (await stretchesOf(forAnn.id)).length === 0, `${(await row(ann.id)).stage} ${forAnn ? "proposed" : "nothing proposed"}`);
    // The second person: the calendar as it opens, an hour added by a press, taken out, added again, and sent.
    const drawn = await openForm(bob.id);
    const slotDay = dayOf(slot, ZONE);
    // The minute of its day the three asked for, on the clock of her calendar's time zone.
    const slotClock = new Intl.DateTimeFormat("en-US", { timeZone: ZONE, hour: "numeric", minute: "numeric", second: "numeric", hourCycle: "h23" }).formatToParts(slot);
    const slotMinute = Number(slotClock.find((part) => part.type === "hour")?.value) * 60 + Number(slotClock.find((part) => part.type === "minute")?.value) + Number(slotClock.find((part) => part.type === "second")?.value) / 60;
    const bobLooks = () => formLooks(bob.id, slotDay, slotMinute);
    await until(async () => (await bobLooks()).askedInSight);
    const atFirst = await bobLooks();
    const openAtSlot = atFirst.open.some((part) => {
      const [from, to] = part.split("-").map(Number);
      return from <= slotMinute && to > slotMinute;
    });
    check('"Propose another time" opens a week of her calendar that holds the day asked for, with the hour asked for in sight and her open hours on it; the key names what she adds, nothing is added yet, and the button says who it is sent to', drawn && atFirst.columns === "7" && atFirst.days.includes(slotDay) && !atFirst.days.includes(day) && openAtSlot && atFirst.askedInSight && atFirst.key && atFirst.lines.length === 0 && atFirst.extra.length === 0 && atFirst.listWords === "Drag on the calendar to add extra time." && atFirst.send === "Send to Bob Person" && atFirst.refused === "", `${slotMinute} ${JSON.stringify(atFirst)}`);
    check('over the calendar: the time zone by its plain name beside the month, and no sentence; the note is a field that is simply there, with no "Add a note" to press first', atFirst.zoneName === "Eastern Time (New York, Toronto)" && !atFirst.sentenceShown && atFirst.noteField === "Add a note (optional)" && !(await htmlOf(box(bob.id))).includes(">Add a note<"), JSON.stringify(atFirst));
    await pressAt(bob.id, day, 16 + 5 / 60);
    await until(async () => (await bobLooks()).lines.length === 1);
    const pressed = await bobLooks();
    check("a press on the calendar at five past 4 PM, eleven days ahead, adds the hour from 4:00 PM for this person: a block on that day, and a line under the calendar that says it in words", pressed.days.includes(day) && !pressed.days.includes(slotDay) && pressed.extra.join() === added && pressed.lines.join() === added && pressed.listWords.includes("4:00 PM to 5:00 PM") && pressed.refused === "", JSON.stringify(pressed));
    await tap(`${box(bob.id)} [data-mark-line] button`);
    const removed = await bobLooks();
    await pressAt(bob.id, day, 16 + 5 / 60);
    const addedAgain = await until(async () => (await bobLooks()).lines.join() === added);
    check('"Remove" takes the hour out again, from the calendar and from the list, and a second press adds it again', removed.lines.length === 0 && removed.extra.length === 0 && removed.listWords === "Drag on the calendar to add extra time." && addedAgain, JSON.stringify(removed));
    await sendForm(bob.id);
    const second = await until(async () => (await count(box(bob.id))) === 0);
    const [forBob] = await proposalsFor(bob.customerId);
    const bobExtra = forBob ? await stretchesOf(forBob.id) : [];
    check('"Send to Bob Person" then sends her open hours and that hour, 4:00 PM to 5:00 PM in her calendar\'s time zone, and only the third request is left on the list', second && (await row(bob.id)).endedReason === PASSED_OVER.proposed && bobExtra.length === 1 && bobExtra[0].startsAt.getTime() === momentIn(ZONE, `${day}T16:00`)?.getTime() && bobExtra[0].endsAt.getTime() === momentIn(ZONE, `${day}T17:00`)?.getTime() && (await count("[data-request]")) === 1 && (await count(`[data-request="${cy.id}"]`)) === 1, JSON.stringify(bobExtra));
    await tap(`[data-request="${cy.id}"] form button`);
    const accepted = await until(async () => (await count(`[data-request="${cy.id}"]`)) === 0);
    const booked = await row(cy.id);
    if (booked.callId) callIds.push(booked.callId);
    const passedOver = await db.select().from(schema.emailOutbox).where(inArray(schema.emailOutbox.dedupeKey, [`passed_over:${ann.id}:customer`, `passed_over:${bob.id}:customer`]));
    check("then she accepts the third: that call is booked, both proposals are still open, and neither of the two was told \"another request was accepted\"", accepted && booked.stage === "accepted" && booked.callId !== null && (await proposalsFor(ann.customerId))[0]?.endedAt === null && (await proposalsFor(bob.customerId))[0]?.endedAt === null && passedOver.length === 0, booked.stage);
    await open(1280, `/?day=${day}`);
    check("nothing is kept for either of the two until they choose, not even the hour she added: her calendar shows no kept time that week (plans/131, rule 7)", (await keptFor([ann.customerId, bob.customerId])).length === 0 && (await count("[data-calendar-kept]")) === 0);

    // ----------------------------------------------------------------------
    console.log("\n6b. Two people ask for another time: she answers both from the box on the calendar (plans/93-calendar-pop-up.md)");
    const slot2 = at(8 * 24 * 60);
    const [dee, eli] = await Promise.all(
      (await Promise.all(["Dee", "Eli"].map(person))).map(async (customerId) => (await db.insert(schema.bookings).values({ hostId: maria.id, customerId, startsAt: slot2, endsAt: new Date(slot2.getTime() + 30 * MINUTE), lengthMinutes: 30, breakMinutes: 5, pricePer15Cents: 0, totalCents: 0, freeCancelMinutes: 0, stage: "waiting", requestKey: randomUUID(), requestedAt: now, respondBy: new Date(Date.now() + DAY) }).returning())[0]),
    );
    const daysInView = () => inPage<string>(`document.querySelector("[data-calendar-days]").getAttribute("data-calendar-days")`);
    await open(1280, weekOf({ startsAt: slot2 }), 700);
    const daysBefore = await daysInView();
    // A third person asks for another time in the same days: three hours later, or earlier where that would be outside them.
    const slot3 = [3, -3].map((hours) => new Date(slot2.getTime() + hours * 60 * MINUTE)).find((when) => daysBefore.split(",").includes(dayOf(when, ZONE))) ?? slot2;
    const [fay] = await db.insert(schema.bookings).values({ hostId: maria.id, customerId: await person("Fay"), startsAt: slot3, endsAt: new Date(slot3.getTime() + 30 * MINUTE), lengthMinutes: 30, breakMinutes: 5, pricePer15Cents: 0, totalCents: 0, freeCancelMinutes: 0, stage: "waiting", requestKey: randomUUID(), requestedAt: now, respondBy: new Date(Date.now() + DAY) }).returning();
    const askAt = (when: Date) => `[data-ask-at="${when.toISOString()}"]`;
    await open(1280, weekOf({ startsAt: slot2 }), 700);
    // The page is scrolled down to the calendar, as she would have it when she presses a block.
    await inPage(`document.querySelector("[data-calendar]").scrollIntoView()`);
    await tap(askAt(slot2));
    check("the box holds the two who asked", (await count(`${BOX} [data-request]`)) === 2 && plain(await htmlOf(`${BOX} h2`)) === "2 requests waiting for my answer");
    // Decline is the second of a request's two buttons. It asks first (plans/155, rule 30): a box over the calendar's
    // box, and nothing is declined until that box's own "Decline" is pressed, which takes no press in its first half second.
    const sureOf = (id: string) => `${BOX} [data-request="${id}"] dialog[data-decline-sure]`;
    const declineInBox = async (id: string) => {
      await tap(`${BOX} [data-request="${id}"] form + form button`);
      await pause(700);
      await tap(`${sureOf(id)} button`);
    };
    // (Both presses in one go, as the two presses of a double click are.)
    await inPage(`(() => { document.querySelector(${JSON.stringify(`${BOX} [data-request="${dee.id}"] form + form button`)}).click(); document.querySelector(${JSON.stringify(`${sureOf(dee.id)} button`)}).click(); })()`);
    await pause(700);
    check('"Decline" opens a box that asks first, with the field for a note in it; a press in its first half second declines nobody', (await inPage<boolean>(`document.querySelector(${JSON.stringify(sureOf(dee.id))}).open`)) && plain(await htmlOf(`${sureOf(dee.id)} h2`)).startsWith("Decline ") && (await count(`${sureOf(dee.id)} textarea[name="note"]`)) === 1 && (await row(dee.id)).stage === "waiting");
    await tap(`${sureOf(dee.id)} button + button`);
    check('"Cancel" closes that box only: the calendar\'s box stays open with both, and nobody is declined', !(await inPage<boolean>(`document.querySelector(${JSON.stringify(sureOf(dee.id))}).open`)) && (await boxPlace()).open && (await count(`${BOX} [data-request]`)) === 2 && (await row(dee.id)).stage === "waiting");
    await declineInBox(dee.id);
    const oneLeft = await until(async () => (await count(`${BOX} [data-request]`)) === 1 && (await count(`${BOX} [data-calendar-said]`)) === 1);
    check('Decline in the box: it stays open with the one who is left, says "Declined." itself, and she is on the same days', oneLeft && (await boxPlace()).inside && plain(await htmlOf(`${BOX} [data-calendar-said]`)).startsWith("Declined.") && plain(await htmlOf(`${BOX} h2`)) === "1 request waiting for my answer" && (await row(dee.id)).stage === "declined" && (await row(eli.id)).stage === "waiting" && (await daysInView()) === daysBefore && (await inPage<string>("location.search")).includes("in=calendar"), `${plain(await htmlOf(BOX)).slice(0, 120)} / ${await inPage<string>("location.search")}`);
    await tap(`${BOX} [data-request="${eli.id}"] form button`);
    const closedByItself = await until(async () => !(await boxPlace()).open && (await count("[data-calendar-notice]")) === 1 && (await count(askAt(slot2))) === 0);
    const bookedFromBox = await row(eli.id);
    if (bookedFromBox.callId) callIds.push(bookedFromBox.callId);
    const noticeInSight = await until(() => inPage<boolean>(`(() => { const line = document.querySelector("[data-calendar-notice]"); if (!line) return false; const place = line.getBoundingClientRect(); return place.top >= 0 && place.bottom <= window.innerHeight; })()`));
    check('Accept in the box: nobody is left for that time, so the box closes; "Accepted." stands over the days, in sight; the time is now a call she hosts; the days are the same', closedByItself && noticeInSight && plain(await htmlOf("[data-calendar-notice]")).startsWith("Accepted.") && bookedFromBox.stage === "accepted" && bookedFromBox.callId !== null && (await count(`[data-calendar-call="${bookedFromBox.callId}"]`)) >= 1 && (await daysInView()) === daysBefore, `${plain(await htmlOf("[data-calendar-notice]"))} / ${await daysInView()}`);
    check("the sentence is on the page once: not at its top as well", (await inPage<number>(`[...document.querySelectorAll('[role="status"]')].filter((one) => one.textContent.trim().startsWith("Accepted.")).length`)) === 1);
    await tap(askAt(slot3));
    check("the box of another time, opened after that answer, does not say it again", (await boxPlace()).open && (await count(`${BOX} [data-request="${fay.id}"]`)) === 1 && (await count(`${BOX} [data-calendar-said]`)) === 0, plain(await htmlOf(BOX)).slice(0, 120));
    // She declines that one from its box: nobody is left for that time, so the box closes and the days say it. (And no request is left waiting for what follows.)
    await declineInBox(fay.id);
    const lastGone = await until(async () => !(await boxPlace()).open && (await count(askAt(slot3))) === 0 && plain(await htmlOf("[data-calendar-notice]")).startsWith("Declined."));
    check('Decline in that box: the box closes, "Declined." stands over the days, and the block is gone', lastGone && (await row(fay.id)).stage === "declined" && (await daysInView()) === daysBefore, plain(await htmlOf("[data-calendar-notice]")).slice(0, 80));

    // ----------------------------------------------------------------------
    console.log("\n7. On a computer: wide days, a pressed call's row in sight, and the hours kept for a kept time or a note alone (plans/75, part 4)");
    const textOf = async (selector: string) => plain(await htmlOf(selector));
    // A window as tall as a laptop's: the lower end of the calendar is out of sight.
    await open(1280, weekOf(later), 700);
    const narrowest = await inPage<number>(`Math.min(...[...document.querySelectorAll("[data-calendar-day]")].map((day) => day.getBoundingClientRect().width))`);
    check("at 1280 pixels each of the seven days is at least 100 pixels wide", (await count("[data-calendar-day]")) === 7 && narrowest >= 100, `${Math.round(narrowest)} pixels`);
    check('no box is open before a press, nothing is drawn under the key, and the key names "I host" for the call she hosts', !(await boxPlace()).open && !(await textOf("[data-calendar]")).includes("Choose a call to see it.") && (await textOf("[data-calendar-key]")).includes("I host"), await textOf("[data-calendar-key]"));
    const scrolledBefore = await inPage<number>("window.scrollY");
    await tap(`[data-calendar-call="${later.id}"]`);
    const boxInSight = await until(async () => (await boxPlace()).inside);
    check("after a click on a call its box is inside the window, and the page has not moved", boxInSight && (await count(`[data-calendar-chosen] [data-call="${later.id}"]`)) === 1 && (await inPage<number>("window.scrollY")) === scrolledBefore, `box: ${JSON.stringify(await boxPlace())}, page at ${await inPage<number>("window.scrollY")} (was ${scrolledBefore})`);
    // A time she keeps for Sam, alone in its week; and a dated note about Sam, alone in its week.
    const [keptAlone] = await db.insert(schema.keptTimes).values({ hostId: maria.id, customerId: sam, startsAt: at(40 * 24 * 60), lengthMinutes: 30 }).returning();
    const noteDay = dayOf(new Date(Date.now() + 60 * DAY), ZONE);
    const [noteAlone] = await db.insert(schema.hostDatedNotes).values({ hostId: maria.id, customerId: sam, day: noteDay, text: `Note words ${RUN}` }).returning();
    await open(1280, weekOf(keptAlone));
    check('a week that holds only a kept time keeps its hours, and its key names only "Kept for one person"', (await count("[data-calendar-grid]")) === 1 && (await count("[data-calendar-empty]")) === 0 && (await count(`[data-calendar-kept="${keptAlone.id}"]`)) >= 1 && (await count("[data-calendar-call]")) === 0 && (await textOf("[data-calendar-key]")) === "Kept for one person", await textOf("[data-calendar-key]"));
    await open(1280, `/?day=${noteDay}`, 700);
    const noteMark = `[data-calendar-note="${noteAlone.id}"]`;
    check("a week that holds only a dated note keeps its hours, and its key names no kind of call", (await count("[data-calendar-grid]")) === 1 && (await count("[data-calendar-empty]")) === 0 && (await count(noteMark)) === 1 && (await count("[data-calendar-call]")) === 0 && (await textOf("[data-calendar-key]")) === "", await textOf("[data-calendar-key]"));
    await tap(noteMark);
    check("a click on the note opens its box, with its text, inside the window", (await until(async () => (await boxPlace()).inside)) && (await textOf("[data-calendar-chosen]")).includes(`Note words ${RUN}`));

    // ----------------------------------------------------------------------
    console.log("\n8. The hours stand in a window that scrolls inside itself; no red line; words at the top; the real start time (plans/75, part 8)");
    /** The window of hours: how tall it is, how tall the hours inside it are, how far it has scrolled, and which hours are inside. */
    const hoursWindow = () =>
      inPage<{ tall: number; inside: number; at: number; from: number; to: number }>(`(() => { const box = document.querySelector("[data-calendar-window]"); const [from, to] = box.getAttribute("data-calendar-hours").split("-").map(Number); return { tall: box.clientHeight, inside: box.scrollHeight, at: box.scrollTop, from, to }; })()`);
    /** How far under the window's upper edge something begins, in pixels, and whether all of it is inside the window. */
    const inWindow = (selector: string) =>
      inPage<{ under: number; inside: boolean }>(`(() => { const box = document.querySelector("[data-calendar-window]").getBoundingClientRect(); const own = document.querySelector(${JSON.stringify(selector)}).getBoundingClientRect(); return { under: own.top - box.top, inside: own.top >= box.top && own.bottom <= box.bottom }; })()`);
    /** How far under a block's upper edge its words begin, in pixels, and how tall the block is. */
    const wordsIn = (selector: string) => inPage<{ under: number; tall: number }>(`(() => { const block = document.querySelector(${JSON.stringify(selector)}); const box = block.getBoundingClientRect(); return { under: block.querySelector("span").getBoundingClientRect().top - box.top, tall: box.height }; })()`);
    const scrollWindowTo = (top: number) => inPage<number>(`(() => { const box = document.querySelector("[data-calendar-window]"); box.scrollTop = ${top}; return box.scrollTop; })()`);
    const dayNamesTop = () => inPage<number>(`document.querySelector("[data-calendar-day]").getBoundingClientRect().top`);

    // This week, in a window as tall as a laptop's. A note for today, so the week has its hours whenever this runs:
    // late on a Saturday every call and request this tool made is in a later week.
    await db.insert(schema.hostDatedNotes).values({ hostId: maria.id, customerId: sam, day: dayOf(new Date(), ZONE), text: `Today words ${RUN}` });
    // An hour is drawn 52 pixels tall; the window has 4 pixels of room over and under its hours.
    const HOUR = CALENDAR.hourPixels;
    await open(1280, "/", 700);
    const laptop = await hoursWindow();
    check("on a laptop (700 pixels) the window of hours is as tall as its hours, and no taller than the screen has room for (700 less 224 pixels)", laptop.tall === Math.min(laptop.inside, 476) && laptop.inside >= 9 * HOUR + 8, `${laptop.tall} pixels, ${laptop.inside} inside`);
    // In a low window (500 pixels) the hours never all fit: eight of them are in sight, and the rest is scrolled to.
    await open(1280, "/", 500);
    const opened = await hoursWindow();
    check("in a low window it is eight hours tall (416 pixels), and the hours inside it are taller", opened.tall === 8 * HOUR && opened.inside > opened.tall, `${opened.tall} pixels, ${opened.inside} inside`);
    const namesBefore = await dayNamesTop();
    const upper = await scrollWindowTo(0);
    const lower = await scrollWindowTo(99_999);
    check("it scrolls inside itself, from the first hour drawn to the last, and the day names stay where they are, outside it", upper === 0 && lower > 0 && Math.abs(lower - (opened.inside - opened.tall)) <= 1 && (await dayNamesTop()) === namesBefore && (await count("[data-calendar-window] [data-calendar-day]")) === 0, `${upper} to ${lower}`);
    const astray = await inPage<number>(`Math.max(...[...document.querySelectorAll("[data-calendar-day]")].map((name) => { const column = document.querySelector('[data-calendar-column="' + name.getAttribute("data-calendar-day") + '"]').getBoundingClientRect(); const box = name.getBoundingClientRect(); return Math.max(Math.abs(box.left - column.left), Math.abs(box.right - column.right)); }))`);
    check("every day's name stands exactly over its day", (await count("[data-calendar-column]")) === 7 && astray <= 1, `${astray} pixels off at most`);
    // The window's own scroll bar. Where it only shows while she scrolls (a Mac with a trackpad), it is drawn over the
    // page and takes a press of the mouse: the last day must end clear of it. (Found on "Available hours" on
    // 25 December 2026, scripts/hosting-browser-check.ts; every calendar keeps the same room, src/components/bar-room.ts.)
    // (In this low window the calendar begins under the screen's lower edge: it is brought into sight for the look, and the page is put back after.)
    const pageWas = await inPage<number>(`(() => { const was = window.scrollY; document.querySelector("[data-calendar-window]").scrollIntoView({ block: "center" }); return was; })()`);
    await scrollWindowTo(lower - 1);
    await scrollWindowTo(lower);
    await pause(100);
    const farEdge = await inPage<string>(`(() => { const hours = document.querySelector("[data-calendar-window]"); const box = hours.getBoundingClientRect(); const last = [...hours.querySelectorAll("[data-calendar-column]")].at(-1).getBoundingClientRect(); const under = document.elementFromPoint(last.right - 1, (Math.max(box.top, 0) + Math.min(box.bottom, window.innerHeight)) / 2); window.scrollTo(0, ${pageWas}); return under === hours ? "the scroll bar" : under && hours.contains(under) ? "the day" : "something else"; })()`);
    check("the calendar's scroll bar does not lie over the last day: a press at that day's far edge is the day's", farEdge === "the day", farEdge);
    // (The room itself too, measured: on a computer whose scroll bar is always drawn, or once the bar has faded, the look above finds nothing.)
    const barRoom = await inPage<number[]>(`[document.querySelector("[data-calendar-window]"), document.querySelector("[data-calendar-day]").parentElement].map((box) => parseFloat(getComputedStyle(box).paddingInlineEnd))`);
    check("the window of hours and the row of day names keep the same room at their far side, wider than such a scroll bar (17 dots)", barRoom.length === 2 && barRoom[0] >= 17 && barRoom[0] === barRoom[1], barRoom.join(" / "));
    const red = await inPage<number>(`[...document.querySelectorAll("[data-calendar] *")].filter((one) => { const look = getComputedStyle(one); return look.borderTopColor === "rgb(220, 38, 38)" || look.backgroundColor === "rgb(220, 38, 38)"; }).length`);
    check('there is no red line for "now" in today\'s week', red === 0 && (await count("[data-calendar-now]")) === 0 && (await count(`[data-calendar-day="${dayOf(new Date(), ZONE)}"]`)) === 1, `${red} red things`);

    // Another week, with a call at 1:00 PM and one at 10:00 PM on one day: the hours drawn are 9 AM to 11 PM.
    const farDay = dayOf(new Date(Date.now() + 75 * DAY), ZONE);
    const afternoon = await callAt(ben, momentIn(ZONE, `${farDay}T13:00`)!, 60, `Afternoon words ${RUN}`);
    const night = await callAt(sam, momentIn(ZONE, `${farDay}T22:00`)!, 30, `Night words ${RUN}`);
    // A request of her own at 3:00 PM that day: at a fixed time, so its block is always whole (one made "so many minutes from now" can be cut by midnight).
    const ownDay = await ownRequestAt(momentIn(ZONE, `${farDay}T15:00`)!);
    const block = (id: string) => `[data-calendar-call="${id}"]`;
    await open(1280, `/?day=${farDay}`, 700);
    const far = await hoursWindow();
    const firstCall = await inWindow(block(afternoon.id));
    check("it opens with the first call at the top: the 1:00 PM call begins half an hour under the window's upper edge", far.from === 9 && far.to === 23 && Math.abs(far.at - 3.5 * HOUR) <= 1 && firstCall.under >= 22 && firstCall.under <= 34 && firstCall.inside, `hours ${far.from} to ${far.to}, at ${far.at}, the call ${firstCall.under} pixels under the edge`);
    const words = await wordsIn(block(afternoon.id));
    check("a call's words are at the top of its block, not in its middle", words.tall >= 50 && words.under >= 0 && words.under <= 2, `${words.under} pixels under the top of a block ${words.tall} pixels tall`);
    // What is out of sight is named at the window's edge: the 10:00 PM call is below what is shown, nothing is above it.
    const notes = () => inPage<{ earlier: string; later: string }>(`({ earlier: document.querySelector("[data-calendar-earlier]")?.textContent.trim() ?? "", later: document.querySelector("[data-calendar-later]")?.textContent.trim() ?? "" })`);
    const atOpening = await notes();
    check('when it opens, a note at its lower edge says "↓ 1 later" (the 10:00 PM call), and there is none at its upper edge', atOpening.later === "↓ 1 later" && atOpening.earlier === "" && !(await inWindow(block(night.id))).inside, JSON.stringify(atOpening));
    // The page is scrolled down to the calendar, as she has it when she presses a note at the edge of the hours. The lists
    // "My requests" and "Upcoming calls" stand over the calendar (plans/141-requests-on-the-home-page.md), and in a
    // window this short the hours begin far under the screen's lower edge. A note brings a block to where she can see
    // it, so with the hours off the screen there is nowhere to bring it.
    await inPage(`document.querySelector("[data-calendar]").scrollIntoView()`);
    await tap("[data-calendar-later]");
    const shownLater = await until(async () => (await inWindow(block(night.id))).inside && (await notes()).later === "");
    const afterLater = await notes();
    check('a press on it brings the 10:00 PM call into the window; the note goes, and one at the upper edge says "↑ 1 earlier" (the 1:00 PM call)', shownLater && afterLater.earlier === "↑ 1 earlier" && !(await inWindow(block(afternoon.id))).inside, JSON.stringify(afterLater));
    await tap("[data-calendar-earlier]");
    const shownEarlier = await until(async () => (await inWindow(block(afternoon.id))).inside && (await notes()).earlier === "");
    check('a press on that one brings the 1:00 PM call back, and the lower note says "↓ 1 later" again', shownEarlier && (await notes()).later === "↓ 1 later", JSON.stringify(await notes()));
    const nightBefore = await inWindow(block(night.id));
    await tap(block(night.id));
    check("the 10:00 PM call is outside the window of hours; pressed (with the keyboard, say), its box opens all the same, in sight", !nightBefore.inside && (await until(async () => (await boxPlace()).inside)) && (await count(`[data-calendar-chosen] [data-call="${night.id}"]`)) === 1, `before: ${JSON.stringify(nightBefore)}, box: ${JSON.stringify(await boxPlace())}`);
    await closeBox();
    const ownWords = await wordsIn(own(ownDay.id));
    check("her own request's words are at the top of its block too", ownWords.tall >= 25 && ownWords.under >= 0 && ownWords.under <= 2, `${ownWords.under} pixels under the top of a block ${ownWords.tall} pixels tall`);
    // She is looking at 9 AM, the first hour drawn, when a call for 7 AM comes in and the page reads the server again by itself.
    await scrollWindowTo(0);
    const early = await callAt(ben, momentIn(ZONE, `${farDay}T07:00`)!, 30, `Early words ${RUN}`);
    await inPage(`document.dispatchEvent(new Event("visibilitychange"))`);
    const earlier = await until(async () => (await hoursWindow()).from === 7);
    check("when the page's own refresh adds earlier hours on top, the window moves by as much: 9 AM is still at its upper edge", earlier && Math.abs((await hoursWindow()).at - 2 * HOUR) <= 1, `hours from ${(await hoursWindow()).from}, at ${(await hoursWindow()).at}`);

    // The other way: she is at the last hour drawn when the 7 AM call goes, and two hours are taken off the top.
    const lowest = await scrollWindowTo(99_999);
    await pause(300);
    await db.delete(schema.bookings).where(eq(schema.bookings.callId, early.id));
    await db.delete(schema.calls).where(eq(schema.calls.id, early.id));
    await inPage(`document.dispatchEvent(new Event("visibilitychange"))`);
    const later9 = await until(async () => (await hoursWindow()).from === 9);
    check("when the refresh takes hours off the top, the window moves by as much, not to the top: the last hour is still in sight", later9 && Math.abs((await hoursWindow()).at - (lowest - 2 * HOUR)) <= 1, `hours from ${(await hoursWindow()).from}, was at ${lowest}, now at ${(await hoursWindow()).at}`);

    // A call from 11:30 PM to 12:30 AM: its part in the second day says when it began.
    const lateDay = dayOf(new Date(Date.now() + 90 * DAY), ZONE);
    const over = await callAt(ben, momentIn(ZONE, `${lateDay}T23:30`)!, 60, `Midnight words ${RUN}`);
    // (At 10:00 AM: when the week begins on the second day, only the usual hours are drawn after midnight's part, and the window can go no lower than 10:00 AM.)
    const afterIt = await callAt(sam, momentIn(ZONE, `${addDays(lateDay, 1)}T10:00`)!, 30, `Day after words ${RUN}`);
    // Its part after midnight names the day it began on, as the browser writes it.
    const began = `${new Date(`${lateDay}T12:00:00Z`).toLocaleDateString("en-US", { weekday: "short", timeZone: "UTC" })} 11:30 PM Ben`;
    const partsSay = () => inPage<string[]>(`[...document.querySelectorAll('${block(over.id)}')].map((one) => one.textContent.trim())`);
    // Three days from the second day: only the part after midnight is in view.
    await open(390, `/?day=${addDays(lateDay, 1)}`);
    const alone = await partsSay();
    check(`phone-sized, from the day after: the part after midnight says "${began}", not "…", the window is there, and nothing is wider than the screen`, alone.length === 1 && alone[0] === began && (await hoursWindow()).from === 0 && (await inPage<boolean>("document.documentElement.scrollWidth <= window.innerWidth + 1")), JSON.stringify(alone));
    // (A low window, 640 pixels: when the week begins on the second day only the hours to 6 PM are drawn, and a taller window could not go as low as 9:30 AM.)
    await open(1280, `/?day=${addDays(lateDay, 1)}`, 640);
    const parts = await partsSay();
    // (The week may begin on the second day: then only the part after midnight is in view.)
    check("in the week view the part after midnight says which day and when it began, and the part before it, when in view, when", parts.length >= 1 && parts.includes(began) && parts.every((part) => part === began || part === "11:30 Ben") && !(await said("…")), JSON.stringify(parts));
    const dayCall = await inWindow(block(afterIt.id));
    check("the part after midnight does not count as the first call: the window opens with the 10:00 AM call at the top (half an hour under its edge), not at 12:00 AM", (await hoursWindow()).from === 0 && dayCall.under >= 22 && dayCall.under <= 34 && dayCall.inside, `at ${(await hoursWindow()).at}, the call ${dayCall.under} pixels under the edge`);

    // Three six-hour calls at once: each block is a third of its day wide, and says its words over several lines.
    const crowded = dayOf(new Date(Date.now() + 104 * DAY), ZONE);
    const three = [await callAt(ben, momentIn(ZONE, `${crowded}T10:00`)!, 360, `Three at once ${RUN}`), await callAt(sam, momentIn(ZONE, `${crowded}T10:00`)!, 360, `Three at once ${RUN}`), await callAt(ben, momentIn(ZONE, `${crowded}T10:05`)!, 360, `Three at once ${RUN}`)];
    await open(1280, `/?day=${crowded}`);
    const narrow = await inPage<Array<{ wide: number; column: number; lines: number; fits: boolean }>>(
      `${JSON.stringify(three.map((one) => block(one.id)))}.map((selector) => { const one = document.querySelector(selector); const words = one.querySelector("span"); return { wide: one.getBoundingClientRect().width, column: one.parentElement.getBoundingClientRect().width, lines: Math.round(words.getBoundingClientRect().height / 14), fits: words.scrollWidth <= words.clientWidth + 1 }; })`,
    );
    check("three calls at once: each block is a third of its day wide, and its words are on two lines or more, none cut at the side", narrow.length === 3 && narrow.every((one) => one.wide < one.column / 2.5 && one.lines >= 2 && one.fits), JSON.stringify(narrow));
    // Taken away again: the weeks far ahead that the next part looks at hold nothing.
    await db.delete(schema.bookings).where(inArray(schema.bookings.callId, three.map((one) => one.id)));
    await db.delete(schema.calls).where(inArray(schema.calls.id, three.map((one) => one.id)));

    // ----------------------------------------------------------------------
    console.log("\n9. Days that hold nothing: a short grid with a box in the middle (plans/76-empty-week-grid.md)");
    const calendarWords = async () => plain(await htmlOf("[data-calendar]"));
    const daysShown = () => inPage<string>(`document.querySelector("[data-calendar-days]").getAttribute("data-calendar-days")`);
    /** The hours the grid says it draws, "9-17": on the window that scrolls, or on the short grid's own box, which has no window. */
    const gridHours = async () => (await inPage<string>(`document.querySelector("[data-calendar-hours]")?.getAttribute("data-calendar-hours") ?? ""`)).split("-").map(Number);
    /** The days whose column is shaded. */
    const shaded = () => inPage<string>(`[...document.querySelectorAll("[data-calendar-column]")].filter((one) => getComputedStyle(one).backgroundColor === "rgb(255, 247, 237)").map((one) => one.getAttribute("data-calendar-column")).join(",")`);
    const heightOf = (selector: string) => inPage<number>(`Math.round(document.querySelector(${JSON.stringify(selector)}).getBoundingClientRect().height)`);
    /** The short grid: so many day names, the hours 9 to 17 in 320 pixels and all in sight (no window that scrolls), no key, no row under it, no block, and one box. The old line is nowhere. */
    const shortGrid = async (days: number) =>
      (await count("[data-calendar-grid]")) === 1 &&
      (await count("[data-calendar-day]")) === days &&
      (await count("[data-calendar-column]")) === days &&
      (await gridHours()).join("-") === "9-17" &&
      (await heightOf("[data-calendar-column]")) === 320 &&
      (await heightOf("[data-calendar-grid]")) < 360 &&
      (await count("[data-calendar-window]")) === 0 &&
      (await count("[data-calendar-key]")) === 0 &&
      (await count(`${BOX}[open]`)) === 0 &&
      (await count("[data-calendar-call], [data-calendar-ask], [data-calendar-own], [data-calendar-kept], [data-calendar-note]")) === 0 &&
      (await count("[data-calendar-empty]")) === 1 &&
      !(await calendarWords()).includes("No calls in these days.");
    /** What a look at the grid found, for the line of a check that fails. */
    const seen = async () => `${await daysShown()} / hours ${(await gridHours()).join("-")} / shaded: ${(await shaded()) || "none"} / ${(await calendarWords()).slice(0, 160)}`;

    // Maria, a host with a link to share, in a week far ahead that holds nothing. (Still her cookies.)
    await open(1280, `/?day=${dayOf(new Date(Date.now() + 100 * DAY), ZONE)}`);
    // plans/141: while she has a call coming on another day, the empty days have the short grid without the box.
    check('with a call coming on another day, the empty week has the short grid and no box: "Nothing booked this week" would not be true', (await gridHours()).join("-") === "9-17" && (await count("[data-calendar-empty]")) === 0 && !(await calendarWords()).includes("Nothing booked this week"), await seen());
    // For the checks of the box she has no call coming: the calls she still has are set aside, straight in the database, and put back after them.
    const setAside = await db.update(schema.calls).set({ cancelledAt: new Date() }).where(and(or(eq(schema.calls.hostId, maria.id), eq(schema.calls.customerId, maria.id)), isNull(schema.calls.cancelledAt), gt(schema.calls.endsAt, new Date()))).returning({ id: schema.calls.id });
    await open(1280, `/?day=${dayOf(new Date(Date.now() + 100 * DAY), ZONE)}`);
    const hostBox = await textOf("[data-calendar-empty]");
    // Her one "Share my link" is at the top of the page, beside her address, since 29 December 2026: the box of an empty week has only its words.
    check('a host, in a week far ahead that holds nothing: the short grid with no shaded column, and the box says only "Nothing booked this week": no "Share my link" in it and no "Find a host"', (await shortGrid(7)) && (await shaded()) === "" && hostBox === "Nothing booked this week" && (await count("[data-calendar-empty] [data-share-link]")) === 0 && (await count("[data-calendar-empty] a")) === 0, await seen());
    // A stand-in clipboard, and no share menu, as in scripts/share-link-check.ts: what the press hands over is written down.
    await inPage(`(() => { window.__copied = []; Object.defineProperty(navigator, "share", { configurable: true, value: undefined }); Object.defineProperty(navigator, "clipboard", { configurable: true, value: { writeText: (text) => { window.__copied.push(text); return Promise.resolve(); } } }); return true; })()`);
    /** "Copy link" in the menu a press on the button opens (plans/87-share-menu.md). The menu is drawn at the end of the page. */
    const copyLink = async () => {
      if (!(await until(async () => (await count('dialog[data-share-menu][open] [data-share-choice="copy"]')) === 1))) throw new Error('A press on "Share my link" did not open the menu.');
      await inPage(`document.querySelector('dialog[data-share-menu][open] [data-share-choice="copy"]').click()`);
    };
    // "Share my link" stands beside her address at the top of the page since 29 December 2026: the page has it exactly once, under the links at the top, over her calendar, and not in the part with her numbers.
    await until(async () => (await count("[data-home-share] [data-share-link]")) === 1);
    const placed = await inPage<{ buttons: number; inRow: number; inPart: number; top: number; address: string; order: boolean }>(`(() => {
      const row = document.querySelector("[data-home-share]");
      const calendar = document.querySelector("[data-calendar]");
      const after = (a, b) => Boolean(a && b && a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING);
      return {
        buttons: document.querySelectorAll("[data-share-link]").length,
        inRow: row.querySelectorAll("[data-share-link]").length,
        inPart: document.querySelectorAll("[data-home-numbers] [data-share-link]").length,
        top: document.querySelectorAll("[data-host-shortcuts] [data-share-link]").length,
        address: row.querySelector("[data-home-address]")?.textContent.trim() ?? "",
        order: after(document.querySelector("[data-host-shortcuts]"), row) && after(row, calendar) && calendar.closest("[data-home-main]") === row.closest("[data-home-main]"),
      };
    })()`);
    check('her home page has "Share my link" exactly once: beside her address, under the links at the top and over her calendar, and not in the part with her numbers', placed.buttons === 1 && placed.inRow === 1 && placed.inPart === 0 && placed.top === 0 && placed.order && new RegExp(`^[^/]+/@hb${RUN}maria$`).test(placed.address), JSON.stringify(placed));
    await tap("[data-home-share] [data-share-link]");
    await copyLink();
    await until(async () => (await inPage<number>("window.__copied.length")) === 1);
    const copied = JSON.parse(await inPage<string>("JSON.stringify(window.__copied)")) as string[];
    check('a press on it and on "Copy link" copies her page\'s full address', copied.length === 1 && new RegExp(`^https?://[^/]+/@hb${RUN}maria$`).test(copied[0]), JSON.stringify(copied));
    // Her calls are back: the checks further down count them.
    if (setAside.length > 0) await db.update(schema.calls).set({ cancelledAt: null }).where(inArray(schema.calls.id, setAside.map((call) => call.id)));

    // Cory, a customer whose one call is over.
    const cory = await signUp("Cory");
    const pastStart = at(-10 * 24 * 60);
    const [past] = await db.insert(schema.calls).values({ hostId: carla, customerId: cory.id, startsAt: pastStart, endsAt: new Date(pastStart.getTime() + 30 * MINUTE), roomName: `homebrowser-${randomUUID()}` }).returning();
    callIds.push(past.id);
    await db.insert(schema.bookings).values({ hostId: carla, customerId: cory.id, startsAt: past.startsAt, endsAt: past.endsAt, lengthMinutes: 30, breakMinutes: 5, pricePer15Cents: 0, totalCents: 0, freeCancelMinutes: 0, stage: "accepted", requestKey: randomUUID(), requestedAt: pastStart, decidedAt: pastStart, callId: past.id });
    for (const [name, value] of cory.jar) await chromeDo("Network.setCookie", { name, value, url: BASE });
    /** The box of someone with no link to share: the words, and "Find a host", which leads to the search page. */
    const findHostBox = async () => (await textOf("[data-calendar-empty]")) === "Nothing booked this week Find a host" && (await inPage<string>(`document.querySelector("[data-calendar-empty] a")?.getAttribute("href") ?? ""`)) === "/search" && (await count("[data-share-link]")) === 0;
    /** The heading of days that hold nothing: their first and last day, as a browser in American English writes them. */
    const datesHeading = (days: string) => {
      const [first, last] = [days.split(",")[0], days.split(",").at(-1)!].map((day) => new Date(`${day}T12:00:00Z`));
      return `${first.toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" })} – ${last.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" })}`;
    };
    await open(1280);
    const today = dayOf(new Date(), ZONE);
    check('this week: the short grid with seven day names and the hours 9 to 17, about 320 pixels high and all in sight; no key and no block; "No calls in these days." is nowhere', await shortGrid(7), await seen());
    check("today's column is shaded, and no other", (await shaded()) === today, `${(await shaded()) || "none"}, today is ${today}`);
    check('the box says "Nothing booked this week", and its "Find a host" leads to /search; "I host" and "I booked" are nowhere on the page', (await findHostBox()) && !(await said("I host")) && !(await said("I booked")), await textOf("[data-calendar-empty]"));
    const thisWeek = await textOf("[data-calendar-heading]");
    check("the heading names the first and the last day, as before", thisWeek === datesHeading(await daysShown()), thisWeek);
    check('the arrows, "Today", "Calendar" and "List" are still there', (await count('[data-calendar] a[aria-label="The week before"]')) === 1 && (await count('[data-calendar] a[aria-label="The week after"]')) === 1 && (await calendarWords()).includes("Today") && (await calendarWords()).includes("Calendar List"));
    await tap('[data-calendar] a[aria-label="The week after"]');
    await until(async () => (await textOf("[data-calendar-heading]")) !== thisWeek);
    const nextWeek = await textOf("[data-calendar-heading]");
    check("the next week, empty too: the same short grid and box, no shaded column, and other days in the heading", thisWeek !== nextWeek && nextWeek === datesHeading(await daysShown()) && (await shortGrid(7)) && (await shaded()) === "" && (await findHostBox()), `${thisWeek} / ${nextWeek} / ${await seen()}`);
    await open(1280);
    await tapView("List");
    check('the List view still says the one line "No calls in these days.", with no grid and no box', (await calendarWords()).split("No calls in these days.").length === 2 && (await count("[data-calendar-empty]")) === 0 && (await count("[data-calendar-grid]")) === 0 && !(await calendarWords()).includes("Nothing booked this week"), (await calendarWords()).slice(0, 160));
    await tapView("Calendar");
    // The call was ten days ago: one or two weeks back, by the weekday today is.
    const pastBlock = `[data-calendar-call="${past.id}"]`;
    for (let presses = 0; presses < 3 && (await count(pastBlock)) === 0; presses++) {
      const was = await daysShown();
      await tap('[data-calendar] a[aria-label="The week before"]');
      await until(async () => (await daysShown()) !== was);
    }
    const [fullFrom, fullTo] = await gridHours();
    check('the arrow "The week before" leads to the week of his call: the full grid (the hours 9 to 18 or more, in their window) with the call and no box, and the key names only "Finished"', (await count("[data-calendar-grid]")) === 1 && (await count("[data-calendar-window]")) === 1 && fullFrom <= 9 && fullTo >= 18 && (await heightOf("[data-calendar-column]")) === (fullTo - fullFrom) * CALENDAR.hourPixels && (await count("[data-calendar-empty]")) === 0 && (await shaded()) === "" && (await count(pastBlock)) >= 1 && (await textOf("[data-calendar-key]")) === "Finished" && /^[A-Z][a-z]+ \d{4}( – [A-Z][a-z]+ \d{4})?$/.test(await textOf("[data-calendar-heading]")), `${await daysShown()} / hours ${fullFrom}-${fullTo} / ${await textOf("[data-calendar-key]")} / ${await textOf("[data-calendar-heading]")}`);
    await open(390);
    const fits = await inPage<boolean>(`(() => { const [grid, box] = ["[data-calendar-grid]", "[data-calendar-empty]"].map((one) => document.querySelector(one).getBoundingClientRect()); return grid.left >= 0 && grid.right <= window.innerWidth && box.left >= grid.left && box.right <= grid.right && document.documentElement.scrollWidth <= window.innerWidth + 1; })()`);
    check('phone-sized: three days, the same short grid and the same words "Nothing booked this week", and neither the grid nor the box is wider than the screen', (await inPage<string>("document.querySelector('[data-calendar-columns]').getAttribute('data-calendar-columns')")) === "3" && (await shortGrid(3)) && (await shaded()) === today && (await findHostBox()) && fits, await seen());

    // ----------------------------------------------------------------------
    console.log("\n10. The line over the calendar: the days in plain words, and the all-time total (plans/95-calendar-week-line.md)");
    const lineSaid = async () => ((await count("[data-calendar-total]")) === 0 ? "" : await textOf("[data-calendar-total]"));
    // (Still Cory, who hosts nothing and never did.)
    check("someone who hosts no call and never earned from one has no line", (await count("[data-calendar-days]")) === 1 && (await lineSaid()) === "", await lineSaid());
    // Maria again. Two calls she hosted on one day long ago: one charged $40.00, one whose $10.00 is still held.
    // 4.9% and 30 cents are Connect's: $37.74 of the first is hers, and $9.21 of the second would be.
    const longAgoDay = dayOf(new Date(Date.now() - 60 * DAY), ZONE);
    const chargedCall = await callAt(ben, new Date(`${longAgoDay}T17:00:00Z`), 30, `Charged long ago ${RUN}`);
    const heldCall = await callAt(sam, new Date(`${longAgoDay}T18:00:00Z`), 30, `Held long ago ${RUN}`);
    const terms = { pricePer15Cents: 2000, feePercentBps: 490, feeFixedCents: 30, feeForeignCardBps: 150 };
    await db.insert(schema.payments).values({ callId: chargedCall.id, coversFrom: chargedCall.startsAt, coversUntil: chargedCall.endsAt, ...terms, bookedCents: 4000, status: "charged", chargedCents: 4000, chargedAt: chargedCall.endsAt, originalFeeCents: 226, originalHostShareCents: 3774 });
    await db.insert(schema.payments).values({ callId: heldCall.id, coversFrom: heldCall.startsAt, coversUntil: heldCall.endsAt, ...terms, bookedCents: 1000, status: "held" });
    await chromeDo("Network.clearBrowserCookies");
    for (const [name, value] of maria.jar) await chromeDo("Network.setCookie", { name, value, url: BASE });
    await open(1280, `/?day=${longAgoDay}`);
    check('another week, with a call that was charged and one whose money is still held: "These 7 days: 2 calls, $37.74 earned, $9.21 scheduled · All time: $37.74 earned"', (await lineSaid()) === "These 7 days: 2 calls, $37.74 earned, $9.21 scheduled · All time: $37.74 earned", await lineSaid());
    check('the old words are gone: no "hosted in these days", no "so far", and never "$0.00"', !/hosted in these days|so far|\$0\.00/.test(await calendarWords()), (await calendarWords()).slice(0, 200));
    await open(390, `/?day=${longAgoDay}`);
    check('phone-sized, the same calls: the line begins "These 3 days"', (await lineSaid()) === "These 3 days: 2 calls, $37.74 earned, $9.21 scheduled · All time: $37.74 earned", await lineSaid());
    await open(1280);
    check('the week that holds today, where her calls are free: "This week", the number of calls, no amount for them, and the all-time total', /^This week: \d+ calls?( hosted)? · All time: \$37\.74 earned$/.test(await lineSaid()), await lineSaid());
    await open(1280, `/?day=${dayOf(new Date(Date.now() + 100 * DAY), ZONE)}`);
    check("a week that holds none of her calls: the all-time total alone", (await lineSaid()) === "All time: $37.74 earned", await lineSaid());
    // The held $10.00 is charged: it is no longer scheduled, and both totals grow by her share of it.
    await db.update(schema.payments).set({ status: "charged", chargedCents: 1000, chargedAt: new Date(), originalFeeCents: 79, originalHostShareCents: 921 }).where(eq(schema.payments.callId, heldCall.id));
    await open(1280, `/?day=${longAgoDay}`);
    check('once the held call is charged, its money has moved from "scheduled" to "earned", and every call is over: "2 calls hosted, $46.95 earned"', (await lineSaid()) === "These 7 days: 2 calls hosted, $46.95 earned · All time: $46.95 earned", await lineSaid());
    socket.close();
  } finally {
    chrome.kill();
    const ids = made.length ? made : ["-"];
    await db.delete(schema.keptTimes).where(inArray(schema.keptTimes.hostId, ids));
    await db.delete(schema.hostDatedNotes).where(inArray(schema.hostDatedNotes.hostId, ids));
    // (Accept wrote down that Maria is taken for the call; the proposals wrote a message to each of the two.)
    await db.delete(schema.busyEntries).where(inArray(schema.busyEntries.userId, ids));
    await db.delete(schema.messages).where(inArray(schema.messages.userId, ids));
    await db.delete(schema.bookings).where(or(inArray(schema.bookings.hostId, ids), inArray(schema.bookings.customerId, ids)));
    if (callIds.length) await db.delete(schema.payments).where(inArray(schema.payments.callId, callIds));
    if (callIds.length) await db.delete(schema.calls).where(inArray(schema.calls.id, callIds));
    await db.delete(schema.weeklyHours).where(inArray(schema.weeklyHours.hostId, ids));
    await db.delete(schema.hostCalendars).where(inArray(schema.hostCalendars.userId, ids));
    await db.delete(schema.hostProfiles).where(inArray(schema.hostProfiles.userId, ids));
    await db.delete(schema.identityChecks).where(inArray(schema.identityChecks.userId, ids));
    await db.delete(schema.emailOutbox).where(like(schema.emailOutbox.to, `homebrowser-${RUN}-%`));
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
