/**
 * Testing tool: a host's pages as a real browser draws them, for plans/75-easier-to-use.md, Part 5b. That a link
 * jumps to its section can only be seen in a browser, so this tool opens the pages in a hidden Chrome, steered over
 * Chrome's own debugging port (as scripts/home-browser-check.ts does), and looks at:
 *
 *   - the Hosting page's row of jump links: one for each section that is drawn, and a press on each lands on its
 *     section, on a computer and on a phone;
 *   - the names: the page of weekly hours is "Hours and time off" in its title and in every link that leads to it,
 *     and the home page's shortcut to Hosting is "Hosting settings";
 *   - two customers with one name: each stands in "A time for one person" with the day of their own last call, in
 *     the host's calendar time zone, and the long lines fit a phone's screen.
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
      await db.insert(schema.bookings).values({ hostId: maria.id, customerId: id, startsAt, endsAt, lengthMinutes: 30, breakMinutes: 5, pricePer15Cents: 0, totalCents: 0, freeCancelMinutes: 0, stage: "accepted", requestKey: randomUUID(), callId: call.id });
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
      console.log(`\nThe Hosting page on ${where}: the row of jump links`);
      await open(width, "/host", "[data-jump-links]");
      const jumps = await inPage<Array<{ href: string; words: string; height: number }>>(`[...document.querySelectorAll("[data-jump-links] a")].map((a) => ({ href: a.getAttribute("href"), words: a.textContent.trim(), height: a.getBoundingClientRect().height }))`);
      const sections = await inPage<string[]>(`[...document.querySelectorAll("section[id]")].map((s) => "#" + s.id)`);
      check("there is one link for each section that is drawn, in the order the sections stand, and none that leads nowhere", jumps.length >= 8 && jumps.map((one) => one.href).join() === sections.join(), `${jumps.map((one) => one.href).join()} / ${sections.join()}`);
      check("the links say what their sections are, and each is high enough for a finger", ["Who you are", "Profile", "Social accounts", "Photo", "Getting paid", "Membership", "Cancelling rule", "Who can ask"].every((words) => jumps.some((one) => one.words === words)) && jumps.every((one) => one.height >= 44), jumps.map((one) => `${one.words}:${one.height}`).join());
      check("the row does not make the page wider than the window", await inPage<boolean>("document.documentElement.scrollWidth <= window.innerWidth"));
      const missed: string[] = [];
      for (const jump of jumps) {
        await inPage(`document.querySelector('[data-jump-links] a[href="${jump.href}"]').click()`);
        await pause(300);
        // Landed: the section's top stands at the top of the window, or as near to it as the end of the page lets it come.
        const at = await inPage<{ hash: string; top: number; inner: number; atEnd: boolean }>(
          `(() => { const top = document.getElementById(${JSON.stringify(jump.href.slice(1))}).getBoundingClientRect().top; return { hash: location.hash, top, inner: window.innerHeight, atEnd: window.scrollY + window.innerHeight >= document.documentElement.scrollHeight - 2 }; })()`,
        );
        if (!(at.hash === jump.href && at.top >= 0 && at.top < at.inner && (at.top <= 20 || at.atEnd))) missed.push(`${jump.href} top ${Math.round(at.top)}${at.atEnd ? " at the end" : ""}`);
      }
      check("a press on each link lands on its section", missed.length === 0, missed.join("; "));
      // Two things have no link on purpose: they stand right under the row. Anything else without one would be a section the row forgot.
      const unlinked = await inPage<string[]>(`[...document.querySelectorAll("section:not([id])")].filter((s) => !s.parentElement.closest("section") && !s.hasAttribute("data-host-box") && s.querySelector("h2")?.textContent.trim() !== "Getting started").map((s) => s.querySelector("h2")?.textContent.trim() ?? "?")`);
      check('only "Getting started" and the box for an agreement she owes, which stand right under the row, have no link', unlinked.length === 0, unlinked.join("; "));
    }

    console.log("\nThe names");
    const fromHosting = await linksTo("/host/calendar");
    check('on the Hosting page, the links to the page of weekly hours are called "Hours and time off": the one at the top and the checklist\'s', fromHosting.length === 2 && fromHosting[0] === "Hours and time off (and call lengths)" && fromHosting[1] === "Hours and time off", fromHosting.join(" | "));
    await open(1280, "/", "[data-host-shortcuts]");
    const shortcuts = await inPage<string[]>(`[...document.querySelectorAll("[data-host-shortcuts] p:first-child a")].map((a) => a.textContent.trim())`);
    check('the home page\'s shortcuts say "Hours and time off" and "Hosting settings", and no longer "Your calendar" or "Settings"', shortcuts.join() === "Available now,Hours and time off,Earnings,Hosting settings" && (await linksTo("/host/calendar")).join() === "Hours and time off" && (await linksTo("/host")).includes("Hosting settings"), shortcuts.join());
    await open(1280, "/host/calendar", "[data-kept-times]");
    const named = await inPage<{ title: string; heading: string }>(`({ title: document.title, heading: document.querySelector("h1").textContent.trim() })`);
    check('the page itself is called "Hours and time off", in its heading and in the browser\'s tab', named.heading === "Hours and time off" && named.title.startsWith("Hours and time off"), `${named.heading} / ${named.title}`);

    console.log("\nTwo customers with one name");
    const options = await inPage<Array<{ value: string; words: string }>>(`[...document.querySelectorAll('[data-kept-times] select[name="person"] option')].map((o) => ({ value: o.value, words: o.textContent.trim() }))`);
    check("both are in the list, the latest call first, each with the day of their own last call", options.length === 2 && options[0].words === `${NAME} (last call ${dayInZone(ZONE, newer.lastCall)})` && options[1].words.startsWith(`${NAME} (last call `) && options[0].words !== options[1].words, options.map((one) => one.words).join(" | "));
    // Written out, not worked out with the page's own helper: a call at 2:00 by the world clock on January 15 was on January 14 for her.
    check("the day is the day in her calendar's time zone (New York), not the browser's (Tokyo) and not the world clock's", options[1]?.words === `${NAME} (last call Jan 14, 2026)`, options[1]?.words);
    check("and each line chooses its own person: what is sent is the hidden key, never the words", options[0]?.value === newer.id && options[1]?.value === older.id);
    await open(390, "/host/calendar", "[data-kept-times]");
    // (Measured against the 390 pixels the window was given: a page that is too wide makes a phone's window count wider.)
    const fits = await inPage<{ page: number; right: number }>(`({ page: document.documentElement.scrollWidth, right: document.querySelector('[data-kept-times] select[name="person"]').getBoundingClientRect().right })`);
    check("on a phone the long lines do not push the list past the edge of the screen", fits.page <= 390 && fits.right <= 390, `the page is ${fits.page} wide, the list ends at ${Math.round(fits.right)}, of 390`);
    socket.close();
  } finally {
    chrome.kill();
    const ids = made.length ? made : ["-"];
    await db.delete(schema.bookings).where(or(inArray(schema.bookings.hostId, ids), inArray(schema.bookings.customerId, ids)));
    if (callIds.length) {
      await db.delete(schema.attendanceEvents).where(inArray(schema.attendanceEvents.callId, callIds));
      await db.delete(schema.calls).where(inArray(schema.calls.id, callIds));
    }
    // (Opening the Hosting page wrote her settings, and opening "Hours and time off" her calendar.)
    await db.delete(schema.hostSettings).where(inArray(schema.hostSettings.userId, ids));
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
