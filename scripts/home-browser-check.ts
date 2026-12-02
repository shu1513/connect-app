/**
 * Testing tool: the home page's calendar as a real browser draws it (plans/69-home-page-in-order.md, part 2).
 * scripts/home-check.ts reads what the server sends; the calendar's days, blocks, the row under it and its list
 * view only exist once the page runs in a browser. This tool opens the page in a hidden Chrome, steered over
 * Chrome's own debugging port, and looks at exactly that:
 *
 *   - a request the person sent herself is a dashed block; tapping it shows how it stands and the link to it;
 *     the link is in the List view too, and a request on a day not in view is named under the calendar with its link;
 *   - while the card of an urgent call is shown, that call's customer details are on the page once, whichever
 *     view is open; without the card, the call's row has them;
 *   - plans/75-easier-to-use.md, part 4: on a computer a day's column is at least 100 pixels wide; a call that is
 *     pressed has its row brought into the window; a week with only a kept time or only a dated note keeps its hours;
 *     the key names a kind of call only when one is in view;
 *   - plans/76-empty-week-grid.md: days that hold nothing are a short grid (the day names, the hours 9 to 17, about
 *     320 pixels high, today's column shaded) with a box in the middle, "Nothing booked this week" and one button:
 *     "Find a host" for someone whose calls are all over, "Share your link" for a host. The List view of such days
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
import { and, desc, eq, inArray, like, or } from "drizzle-orm";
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
    const [ben, sam, carla] = await Promise.all(["Ben", "Sam", "Carla"].map(person));
    await asHost(carla, "carla", "Carla Display");

    const at = (minutes: number) => new Date(Math.floor((Date.now() + minutes * MINUTE) / 1000) * 1000);
    /** A call of 30 minutes that Maria hosts, with the request it came from. */
    const call = async (customerId: string, startsInMinutes: number, words: string) => {
      const startsAt = at(startsInMinutes);
      const endsAt = new Date(startsAt.getTime() + 30 * MINUTE);
      const [row] = await db.insert(schema.calls).values({ hostId: maria.id, customerId, startsAt, endsAt, roomName: `homebrowser-${randomUUID()}` }).returning();
      callIds.push(row.id);
      await db.insert(schema.bookings).values({ hostId: maria.id, customerId, startsAt, endsAt, lengthMinutes: 30, breakMinutes: 5, pricePer15Cents: 0, totalCents: 0, freeCancelMinutes: 0, note: words, stage: "accepted", requestKey: randomUUID(), requestedAt: now, decidedAt: now, callId: row.id });
      return row;
    };
    /** A request Maria sent to Carla that waits for Carla's answer. */
    const ownRequest = async (startsInMinutes: number) => {
      const startsAt = at(startsInMinutes);
      const [row] = await db.insert(schema.bookings).values({ hostId: carla, customerId: maria.id, startsAt, endsAt: new Date(startsAt.getTime() + 30 * MINUTE), lengthMinutes: 30, breakMinutes: 5, pricePer15Cents: 0, totalCents: 0, freeCancelMinutes: 0, stage: "waiting", requestKey: randomUUID(), requestedAt: now, respondBy: new Date(Date.now() + DAY) }).returning();
      return row;
    };
    const urgent = await call(ben, 12, `Urgent words ${RUN}`);
    const later = await call(sam, 100, `Later words ${RUN}`);
    const ownSoon = await ownRequest(150);
    const ownFar = await ownRequest(20 * 24 * 60);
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
    check('her own request is a dashed block that says "Asked: Carla"', plain(await htmlOf(own(ownSoon.id))) === "Asked: Carla" && (await inPage<string>(`getComputedStyle(document.querySelector('${own(ownSoon.id)}')).borderTopStyle`)) === "dashed", plain(await htmlOf(own(ownSoon.id))));
    await tap(own(ownSoon.id));
    const chosen = await htmlOf("[data-calendar-chosen]");
    check("tapping it shows whom she asked, how it stands, and the link to the request", chosen.includes(`href="/bookings/${ownSoon.id}"`) && plain(chosen).includes("Carla Display") && plain(chosen).includes("Your request: waiting for the host's answer"), plain(chosen).slice(0, 140));
    const elsewhere = await htmlOf("[data-own-asks-elsewhere]");
    check("her request on a day that is not in view is named in a line under the calendar, with its link; the one in view is not in that line", plain(elsewhere).startsWith("Your requests on other days:") && elsewhere.includes(`href="/bookings/${ownFar.id}"`) && !elsewhere.includes(ownSoon.id) && (await count(own(ownFar.id))) === 0, plain(elsewhere).slice(0, 120));
    await tapView("List");
    const list = await htmlOf("[data-calendar-list]");
    check("the List view holds her request with its link, and the line for other days is still there", list.includes(`data-own-ask="${ownSoon.id}"`) && list.includes(`href="/bookings/${ownSoon.id}"`) && (await htmlOf("[data-own-asks-elsewhere]")).includes(`href="/bookings/${ownFar.id}"`));

    // ----------------------------------------------------------------------
    console.log("\n2. The urgent call's customer details: once on the page, whichever view is open");
    await open(1280, weekOf(urgent));
    check("the card of the urgent call is there, with the customer's words", (await count(`[data-next-call="${urgent.id}"] ${details(urgent.id)}`)) === 1 && plain(await htmlOf(`[data-next-call="${urgent.id}"]`)).includes(`Urgent words ${RUN}`));
    await tap(`[data-calendar-call="${urgent.id}"]`);
    check("tapped in the calendar, its row appears under it without them", (await count(`[data-calendar-chosen] [data-call="${urgent.id}"]`)) === 1 && (await count(details(urgent.id))) === 1, `${await count(details(urgent.id))} on the page`);
    await tapView("List");
    check("in the List view its row is there, again without them", (await count(`[data-calendar-list] [data-call="${urgent.id}"]`)) === 1 && (await count(details(urgent.id))) === 1, `${await count(details(urgent.id))} on the page`);
    await open(1280, weekOf(later));
    await tap(`[data-calendar-call="${later.id}"]`);
    check("the other call's row, tapped, has its own customer's words: only the call of the card goes without", (await count(`[data-calendar-chosen] ${details(later.id)}`)) === 1 && plain(await htmlOf("[data-calendar-chosen]")).includes(`Later words ${RUN}`));

    // ----------------------------------------------------------------------
    console.log("\n3. Another week, and a phone-sized window");
    await open(1280, weekOf(ownFar));
    check("moved to the far request's week, that one is the block and the near one is named in the line", (await count(own(ownFar.id))) >= 1 && (await count(own(ownSoon.id))) === 0 && (await htmlOf("[data-own-asks-elsewhere]")).includes(`href="/bookings/${ownSoon.id}"`));
    // Three days are the day asked for and the two after it: her request's own day is always the first of them.
    await open(390, weekOf(ownSoon));
    check("phone-sized: three days, her request's block is there, and nothing is wider than the screen", (await inPage<string>("document.querySelector('[data-calendar-columns]').getAttribute('data-calendar-columns')")) === "3" && (await count(own(ownSoon.id))) >= 1 && (await inPage<boolean>("document.documentElement.scrollWidth <= window.innerWidth + 1")));

    // ----------------------------------------------------------------------
    console.log("\n4. With no urgent call there is no card, and the next call's row keeps the details");
    await db.delete(schema.bookings).where(eq(schema.bookings.callId, urgent.id));
    await db.delete(schema.calls).where(eq(schema.calls.id, urgent.id));
    await open(1280, weekOf(later));
    await tap(`[data-calendar-call="${later.id}"]`);
    check("no card; the next call's row, tapped, has its customer's words", (await count("[data-next-call]")) === 0 && (await count(`[data-calendar-chosen] ${details(later.id)}`)) === 1 && plain(await htmlOf("[data-calendar-chosen]")).includes(`Later words ${RUN}`));

    // ----------------------------------------------------------------------
    console.log("\n5. A time she is keeping for one person is on her calendar (plans/69, choice H)");
    const keptBlock = `[data-calendar-kept="${keptTime.id}"]`;
    await open(1280, weekOf(keptTime));
    check('a dotted block that says "Kept: Ben" and leads to her calendar page, where she can remove it', plain(await htmlOf(keptBlock)) === "Kept: Ben" && (await inPage<string>(`getComputedStyle(document.querySelector('${keptBlock}')).borderTopStyle`)) === "dotted" && (await inPage<string>(`document.querySelector('${keptBlock}').getAttribute('href')`)) === "/host/calendar", plain(await htmlOf(keptBlock)));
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
    const until = async (test: () => Promise<boolean>) => {
      for (let i = 0; i < 60; i++) {
        if (await test()) return true;
        await pause(250);
      }
      return false;
    };
    const said = (words: string) => inPage<boolean>(`document.body.innerText.includes(${JSON.stringify(words)})`);
    const box = (bookingId: string) => `[data-propose="${bookingId}"]`;
    /** Opens the small form of one request, types a day and time, and presses "Propose this time". */
    const proposeInForm = async (bookingId: string, typed: string) => {
      await inPage(`(() => { const box = document.querySelector('${box(bookingId)}'); box.open = true; box.querySelector('input[name="start"]').value = ${JSON.stringify(typed)}; })()`);
      await tap(`${box(bookingId)} form button`);
    };
    const row = async (id: string) => (await db.select().from(schema.bookings).where(eq(schema.bookings.id, id)))[0];
    const keptFor = (customerId: string) => db.select().from(schema.keptTimes).where(and(eq(schema.keptTimes.hostId, maria.id), eq(schema.keptTimes.customerId, customerId)));
    const day = dayOf(new Date(Date.now() + 4 * DAY), ZONE);

    await open(1280);
    check('each of the three requests has "Propose another time", and the line to propose before accepting is there', (await count("[data-propose]")) === 3 && (await count("[data-propose-first]")) === 1 && plain(await htmlOf(box(ann.id))).includes("Start (America/New York)"));
    // She changes her calendar's time zone in another tab; this page still shows the old one beside the field.
    await db.update(schema.hostCalendars).set({ timeZone: "America/Chicago" }).where(eq(schema.hostCalendars.userId, maria.id));
    await proposeInForm(ann.id, `${day}T15:00`);
    const refused = await until(() => said("Your calendar's time zone has changed since this page was opened. Nothing was proposed."));
    check("a form that showed another time zone than her calendar has now proposes nothing: she is told, the request still waits, and the page now shows the new zone", refused && (await row(ann.id)).stage === "waiting" && (await keptFor(ann.customerId)).length === 0 && plain(await htmlOf(box(ann.id))).includes("Start (America/Chicago)"));
    await db.update(schema.hostCalendars).set({ timeZone: ZONE }).where(eq(schema.hostCalendars.userId, maria.id));

    await open(1280);
    await proposeInForm(ann.id, `${day}T15:00`);
    const first = (await until(async () => (await count(box(ann.id))) === 0)) && (await said("Proposed. Their request for the old time has ended"));
    const [forAnn] = await keptFor(ann.customerId);
    check("she proposes 3:00 PM to the first: the page says so, that request is gone from the list, and the time is kept at 3:00 PM in her calendar's time zone, with an expiry", first && (await row(ann.id)).endedReason === PASSED_OVER.proposed && forAnn?.startsAt.getTime() === momentIn(ZONE, `${day}T15:00`)?.getTime() && forAnn.lengthMinutes === 30 && forAnn.expiresAt !== null, `${(await row(ann.id)).stage} ${forAnn?.startsAt.toISOString() ?? "nothing kept"}`);
    await proposeInForm(bob.id, `${day}T15:10`);
    const touching = await until(() => said("You are already taken at that time"));
    check("a time that touches the first proposal is refused in the form, and the second request still waits", touching && (await row(bob.id)).stage === "waiting" && (await keptFor(bob.customerId)).length === 0);
    await proposeInForm(bob.id, `${day}T16:00`);
    const second = await until(async () => (await count(box(bob.id))) === 0);
    const [forBob] = await keptFor(bob.customerId);
    check("she proposes 4:00 PM to the second: kept, and only the third request is left on the list", second && (await row(bob.id)).endedReason === PASSED_OVER.proposed && forBob?.startsAt.getTime() === momentIn(ZONE, `${day}T16:00`)?.getTime() && (await count("[data-request]")) === 1 && (await count(`[data-request="${cy.id}"]`)) === 1);
    await tap(`[data-request="${cy.id}"] form button`);
    const accepted = await until(async () => (await count(`[data-request="${cy.id}"]`)) === 0);
    const booked = await row(cy.id);
    if (booked.callId) callIds.push(booked.callId);
    const passedOver = await db.select().from(schema.emailOutbox).where(inArray(schema.emailOutbox.dedupeKey, [`passed_over:${ann.id}:customer`, `passed_over:${bob.id}:customer`]));
    check("then she accepts the third: that call is booked, both proposals are still open, and neither of the two was told \"another request was accepted\"", accepted && booked.stage === "accepted" && booked.callId !== null && (await keptFor(ann.customerId))[0]?.endedAt === null && (await keptFor(bob.customerId))[0]?.endedAt === null && passedOver.length === 0, booked.stage);
    await open(1280, `/?day=${day}`);
    check("both proposed times are on her calendar", (await count(`[data-calendar-kept="${forAnn?.id}"]`)) >= 1 && (await count(`[data-calendar-kept="${forBob?.id}"]`)) >= 1);

    // ----------------------------------------------------------------------
    console.log("\n7. On a computer: wide days, a pressed call's row in sight, and the hours kept for a kept time or a note alone (plans/75, part 4)");
    const textOf = async (selector: string) => plain(await htmlOf(selector));
    /** Where the row under the calendar is in the window: inside it, or under its lower edge. */
    const rowPlace = () => inPage<{ inside: boolean; under: boolean }>(`(() => { const box = document.querySelector("[data-calendar-chosen]").getBoundingClientRect(); return { inside: box.top >= 0 && box.bottom <= window.innerHeight, under: box.top >= window.innerHeight }; })()`);
    // A window as tall as a laptop's: the row under the calendar starts out of sight.
    await open(1280, weekOf(later), 700);
    const narrowest = await inPage<number>(`Math.min(...[...document.querySelectorAll("[data-calendar-day]")].map((day) => day.getBoundingClientRect().width))`);
    check("at 1280 pixels each of the seven days is at least 100 pixels wide", (await count("[data-calendar-day]")) === 7 && narrowest >= 100, `${Math.round(narrowest)} pixels`);
    check('the hint says "Choose a call to see it.", and the key names "You host" for the call she hosts', (await textOf("[data-calendar-chosen]")) === "Choose a call to see it." && (await textOf("[data-calendar-key]")).includes("You host"), `${await textOf("[data-calendar-chosen]")} / ${await textOf("[data-calendar-key]")}`);
    const before = await rowPlace();
    await tap(`[data-calendar-call="${later.id}"]`);
    const rowInSight = await until(async () => (await rowPlace()).inside);
    check("the row under the calendar starts below the window; after a click on a call its row is inside the window", before.under && rowInSight && (await count(`[data-calendar-chosen] [data-call="${later.id}"]`)) === 1, `before: ${JSON.stringify(before)}, after: ${JSON.stringify(await rowPlace())}`);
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
    check("a click on the note brings its text into the window", (await until(async () => (await rowPlace()).inside)) && (await textOf("[data-calendar-chosen]")).includes(`Note words ${RUN}`));

    // ----------------------------------------------------------------------
    console.log("\n8. Days that hold nothing: a short grid with a box in the middle (plans/76-empty-week-grid.md)");
    const calendarWords = async () => plain(await htmlOf("[data-calendar]"));
    const daysShown = () => inPage<string>(`document.querySelector("[data-calendar-days]").getAttribute("data-calendar-days")`);
    /** The hours the grid says it draws, "9-17". */
    const gridHours = async () => (await inPage<string>(`document.querySelector("[data-calendar-grid]")?.getAttribute("data-calendar-hours") ?? ""`)).split("-").map(Number);
    /** The days whose column is shaded. */
    const shaded = () => inPage<string>(`[...document.querySelectorAll("[data-calendar-column]")].filter((one) => getComputedStyle(one).backgroundColor === "rgb(255, 247, 237)").map((one) => one.getAttribute("data-calendar-column")).join(",")`);
    const heightOf = (selector: string) => inPage<number>(`Math.round(document.querySelector(${JSON.stringify(selector)}).getBoundingClientRect().height)`);
    /** The short grid: so many day names, the hours 9 to 17 in 320 pixels, no key, no row under it, no block, no "now" line, and one box. The old line is nowhere. */
    const shortGrid = async (days: number) =>
      (await count("[data-calendar-grid]")) === 1 &&
      (await count("[data-calendar-day]")) === days &&
      (await count("[data-calendar-column]")) === days &&
      (await gridHours()).join("-") === "9-17" &&
      (await heightOf("[data-calendar-column]")) === 320 &&
      (await heightOf("[data-calendar-grid]")) < 360 &&
      (await count("[data-calendar-key]")) === 0 &&
      (await count("[data-calendar-chosen]")) === 0 &&
      (await count("[data-calendar-now]")) === 0 &&
      (await count("[data-calendar-call], [data-calendar-ask], [data-calendar-own], [data-calendar-kept], [data-calendar-note]")) === 0 &&
      (await count("[data-calendar-empty]")) === 1 &&
      !(await calendarWords()).includes("No calls in these days.");
    /** What a look at the grid found, for the line of a check that fails. */
    const seen = async () => `${await daysShown()} / hours ${(await gridHours()).join("-")} / shaded: ${(await shaded()) || "none"} / ${(await calendarWords()).slice(0, 160)}`;

    // Maria, a host with a link to share, in a week far ahead that holds nothing. (Still her cookies.)
    await open(1280, `/?day=${dayOf(new Date(Date.now() + 100 * DAY), ZONE)}`);
    const hostBox = await textOf("[data-calendar-empty]");
    check('a host, in a week far ahead that holds nothing: the short grid with no shaded column, and the box says "Nothing booked this week" with "Share your link" and no "Find a host"', (await shortGrid(7)) && (await shaded()) === "" && hostBox === "Nothing booked this week Share your link" && (await count("[data-calendar-empty] [data-share-link]")) === 1 && (await count("[data-calendar-empty] a")) === 0, await seen());
    // A stand-in clipboard, and no share menu, as in scripts/share-link-check.ts: what the press hands over is written down.
    await inPage(`(() => { window.__copied = []; Object.defineProperty(navigator, "share", { configurable: true, value: undefined }); Object.defineProperty(navigator, "clipboard", { configurable: true, value: { writeText: (text) => { window.__copied.push(text); return Promise.resolve(); } } }); return true; })()`);
    // First the button at the top of the page, whose exact address scripts/share-link-check.ts proves; then the one in the box, which must copy the very same.
    await inPage(`[...document.querySelectorAll("[data-share-link]")].find((one) => !one.closest("[data-calendar-empty]")).click()`);
    await until(async () => (await inPage<number>("window.__copied.length")) === 1);
    await tap("[data-calendar-empty] [data-share-link]");
    await until(async () => (await textOf("[data-calendar-empty]")).includes("Link copied."));
    const copied = JSON.parse(await inPage<string>("JSON.stringify(window.__copied)")) as string[];
    check('a press on it copies her page\'s full address, the very one the button at the top of the page copies, and the box says "Link copied. Paste it in your bio."', copied.length === 2 && copied[1] === copied[0] && new RegExp(`^https?://[^/]+/h/hb${RUN}maria$`).test(copied[1]) && (await textOf("[data-calendar-empty]")) === "Nothing booked this week Share your link Link copied. Paste it in your bio.", `${JSON.stringify(copied)} / ${await textOf("[data-calendar-empty]")}`);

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
    check('this week: the short grid with seven day names and the hours 9 to 17, about 320 pixels high; no key, no block, no "now" line; "No calls in these days." is nowhere', await shortGrid(7), await seen());
    check("today's column is shaded, and no other", (await shaded()) === today, `${(await shaded()) || "none"}, today is ${today}`);
    check('the box says "Nothing booked this week", and its "Find a host" leads to /search; "You host" and "You booked" are nowhere on the page', (await findHostBox()) && !(await said("You host")) && !(await said("You booked")), await textOf("[data-calendar-empty]"));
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
    check('the arrow "The week before" leads to the week of his call: the full grid (the hours 9 to 18 or more) with the call and no box, and the key names only "Finished"', (await count("[data-calendar-grid]")) === 1 && fullFrom <= 9 && fullTo >= 18 && (await heightOf("[data-calendar-column]")) === (fullTo - fullFrom) * 60 && (await count("[data-calendar-empty]")) === 0 && (await shaded()) === "" && (await count(pastBlock)) >= 1 && (await textOf("[data-calendar-key]")) === "Finished" && /^[A-Z][a-z]+ \d{4}( – [A-Z][a-z]+ \d{4})?$/.test(await textOf("[data-calendar-heading]")), `${await daysShown()} / hours ${fullFrom}-${fullTo} / ${await textOf("[data-calendar-key]")} / ${await textOf("[data-calendar-heading]")}`);
    await open(390);
    const fits = await inPage<boolean>(`(() => { const [grid, box] = ["[data-calendar-grid]", "[data-calendar-empty]"].map((one) => document.querySelector(one).getBoundingClientRect()); return grid.left >= 0 && grid.right <= window.innerWidth && box.left >= grid.left && box.right <= grid.right && document.documentElement.scrollWidth <= window.innerWidth + 1; })()`);
    check('phone-sized: three days, the same short grid and the same words "Nothing booked this week", and neither the grid nor the box is wider than the screen', (await inPage<string>("document.querySelector('[data-calendar-columns]').getAttribute('data-calendar-columns')")) === "3" && (await shortGrid(3)) && (await shaded()) === today && (await findHostBox()) && fits, await seen());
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
    if (callIds.length) await db.delete(schema.calls).where(inArray(schema.calls.id, callIds));
    await db.delete(schema.weeklyHours).where(inArray(schema.weeklyHours.hostId, ids));
    await db.delete(schema.hostCalendars).where(inArray(schema.hostCalendars.userId, ids));
    await db.delete(schema.hostProfiles).where(inArray(schema.hostProfiles.userId, ids));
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
