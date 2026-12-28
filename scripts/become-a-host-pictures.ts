/**
 * Tool: takes the real screens shown on "Become a host" (plans/108-become-a-host-page.md, "The pictures").
 *
 * It makes the page's made-up people, Maya the host and Sam her follower, in a database made for checking, opens the
 * real pages of the running app in a hidden Chrome at a phone's width, and saves the part of each that the page
 * shows into public/creators. Then it removes the people again. The story it plays, in this order:
 *
 *   1. Maya is open on Thursdays from 2:00 to 4:00 PM and on Saturdays from 10:00 AM to 1:00 PM. Sam asks her for
 *      one hour on Thursday at 2:00 PM: $100.00 at her price of $25.00 for 15 minutes. (2:00 PM is the one time her
 *      Thursday offers for an hour: the next would begin after her 5-minute break, at 3:05 PM, and end after 4:00 PM.)
 *      Sam has the best rating there is (the founder, 28 December 2026, in place of "Rating: New"): eight made-up hosts
 *      each gave him five stars after a call that ended a month ago, so his request reads "★ 5.0 from 8 ratings".
 *      Pictures: three days of her calendar from a Thursday, 9 AM to 5 PM, with her open hours; the request.
 *   2. The call has happened and is paid. Pictures: her earnings ("Ready to collect").
 *
 * The days in the two pictures of step 1 are not what the page shows (the founder, 25 December 2026): the page writes
 * the reader's own days over the calendar's month and three days, and over the request's two times
 * (src/app/creators/picture-dates.tsx). After new pictures, look at the page: the words must still stand
 * exactly over the pictures'.
 *
 * Run it again whenever a pictured screen or a money rule changes, in the same change, and copy the sizes it prints
 * into src/lib/profiles/become-shots.ts. The made-up names, times and amounts are in this file and nowhere else.
 *
 * It needs: the app running on the same database (a name ending in "_check"), and Google Chrome on this computer
 * (CHROME=/path/to/chrome otherwise). The app must run with Stripe's TEST key, as a test computer does: without a
 * key the Hosting page shows no earnings box and the tool stops there. The payout account is pretended, with a made-up
 * number; the tool itself asks nothing of Stripe, and no real account or money is touched.
 *
 * Usage: DATABASE_URL=…/something_check npx tsx scripts/become-a-host-pictures.ts --app=http://localhost:3218
 *        … --look=/some/folder    saves whole pages there instead, to choose the cuts by eye; public/ is not touched
 */
import { config } from "dotenv";
config({ path: ".env.local", quiet: true });

import { spawn } from "node:child_process";
import { randomBytes, randomUUID } from "node:crypto";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { and, desc, eq, inArray, like, sql } from "drizzle-orm";
import sharp from "sharp";
import { DEFAULT_FEE_TERMS, splitCharge } from "../src/lib/payments/pricing";
import { BECOME_STORY } from "../src/lib/profiles/become-words";
import { TERMS_VERSION } from "../src/lib/terms";
import { requireLocalDatabase } from "./local-only";

const arg = (name: string) => process.argv.find((one) => one.startsWith(`--${name}=`))?.slice(name.length + 3);
const BASE = (arg("app") ?? "http://localhost:3000").replace(/\/$/, "");
const LOOK = arg("look") ?? null;
const OUT = LOOK ?? "public/creators";
const CHROME = process.env.CHROME ?? "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";
const RUN = randomUUID().slice(0, 8);
const MINUTE = 60_000;
const DAY = 24 * 60 * MINUTE;
const PORT = 9300 + Math.floor(Math.random() * 600);
/** The time zone of Maya, of Sam and of the hidden Chrome. */
const ZONE = "America/New_York";
/** A phone's width, and two picture dots for each of its dots, so the letters stay sharp. */
const WIDTH = 375;
const SCALE = 2;
/**
 * Maya's open hours (the founder, 13 December 2026): Thursday 2:00 to 4:00 PM and Saturday 10:00 AM to 1:00 PM, and
 * nothing on the Friday between them. A weekday is 1, Monday, to 7, Sunday, as the database counts it.
 */
const THURSDAY = 4;
const OPEN_HOURS = [
  { weekday: THURSDAY, fromHour: 14, toHour: 16 },
  { weekday: 6, fromHour: 10, toHour: 13 },
] as const;
/** The hours the picture of her calendar shows: 9 AM to 5 PM, one hour before her first open hour and one after her last. */
const PICTURE_HOURS = { from: 9, to: 17 } as const;

/**
 * How many made-up hosts have rated Sam, each with five stars. An average is shown from five different people's ratings
 * on, and after that in whole groups of three (src/lib/ratings/rules.ts): eight is five and three.
 */
const RATERS = 8;

const pause = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));
type Jar = Map<string, string>;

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

/** The next Tuesday (or Thursday…) at an hour of the day in New York, at least `fromDays` days ahead. */
function nextWeekdayAt(weekday: number, hour: number, fromDays: number): Date {
  const parts = (date: Date) => Object.fromEntries(new Intl.DateTimeFormat("en-US", { timeZone: ZONE, weekday: "short", hour: "numeric", hour12: false }).formatToParts(date).map((part) => [part.type, part.value]));
  const names = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
  // Walk the hours ahead until the day and the hour are right: no arithmetic with time zones to get wrong.
  let at = new Date(Math.ceil((Date.now() + fromDays * DAY) / (60 * MINUTE)) * 60 * MINUTE);
  for (let i = 0; i < 24 * 15; i++) {
    const now = parts(at);
    if (now.weekday === names[weekday] && Number(now.hour) % 24 === hour) return at;
    at = new Date(at.getTime() + 60 * MINUTE);
  }
  throw new Error("No such hour was found.");
}

async function main() {
  requireLocalDatabase();
  const database = new URL(process.env.DATABASE_URL ?? "").pathname.slice(1);
  if (!database.endsWith("_check")) throw new Error(`This tool puts made-up people into the database, so it only runs against one made for checking (a name ending in "_check"), not "${database}".`);
  const { db, schema } = await import("../src/db");
  // The address was read above; here the database itself says its name, before anything is written or removed.
  const [{ name: connected }] = (await db.execute(sql`select current_database() as name`)) as unknown as { name: string }[];
  if (connected !== database || !connected.endsWith("_check")) throw new Error(`Connected to "${connected}", not to "${database}". Nothing was touched.`);
  if ((await send("/login").catch(() => 0)) !== 200) throw new Error(`The app is not running at ${BASE}. Start it first, on the same database.`);

  const now = new Date();
  // The made-up people of this run, known by their addresses before any of them exists: Maya, Sam, and the hosts who rated Sam. Whatever happens after, these and nobody else are removed.
  const raterAddresses = Array.from({ length: RATERS }, (_, n) => `become-${RUN}-rater-${n + 1}@example.test`);
  const addresses = [`become-${RUN}-maya@example.test`, `become-${RUN}-sam@example.test`, ...raterAddresses];
  /** Removes the made-up people and every row that hangs on them, and nobody else. */
  const removePeople = async (ids: string[]) => {
    if (ids.length === 0) return;
    const calls = (await db.select({ id: schema.calls.id }).from(schema.calls).where(inArray(schema.calls.hostId, ids))).map((row) => row.id);
    if (calls.length > 0) {
      await db.delete(schema.attendanceEvents).where(inArray(schema.attendanceEvents.callId, calls));
      await db.delete(schema.ratings).where(inArray(schema.ratings.callId, calls));
      await db.delete(schema.payments).where(inArray(schema.payments.callId, calls));
    }
    await db.delete(schema.bookings).where(inArray(schema.bookings.hostId, ids));
    if (calls.length > 0) await db.delete(schema.calls).where(inArray(schema.calls.id, calls));
    await db.delete(schema.membershipOffers).where(inArray(schema.membershipOffers.hostId, ids));
    await db.delete(schema.weeklyHours).where(inArray(schema.weeklyHours.hostId, ids));
    await db.delete(schema.hostCalendars).where(inArray(schema.hostCalendars.userId, ids));
    await db.delete(schema.hostSettings).where(inArray(schema.hostSettings.userId, ids));
    await db.delete(schema.identityChecks).where(inArray(schema.identityChecks.userId, ids));
    await db.delete(schema.socialAccounts).where(inArray(schema.socialAccounts.userId, ids));
    await db.delete(schema.hostProfiles).where(inArray(schema.hostProfiles.userId, ids));
    await db.delete(schema.session).where(inArray(schema.session.userId, ids));
    await db.delete(schema.account).where(inArray(schema.account.userId, ids));
    await db.delete(schema.user).where(inArray(schema.user.id, ids));
  };
  const profile = mkdtempSync(join(tmpdir(), "become-a-host-pictures-"));
  const chrome = spawn(CHROME, ["--headless=new", `--remote-debugging-port=${PORT}`, `--user-data-dir=${profile}`, "--no-first-run", "--lang=en-US", "about:blank"], { stdio: "ignore" });
  mkdirSync(OUT, { recursive: true });
  const { host, follower, handle, pricePer15Cents, minutes } = BECOME_STORY;
  const totalCents = pricePer15Cents * (minutes / 15);

  try {
    await db.delete(schema.rateLimit);
    // Maya signs up the way the form does, and opens the link in the confirmation email: her own sign-in is what the pictures are taken with.
    const maya = { email: addresses[0], jar: new Map() as Jar, id: "" };
    await send("/api/auth/sign-up/email", { body: { name: host, email: maya.email, password: randomBytes(12).toString("base64url"), callbackURL: "/welcome" } });
    let link = "";
    for (let i = 0; i < 25 && !link; i++) {
      const found = await db.select().from(schema.emailOutbox).where(and(eq(schema.emailOutbox.to, maya.email), like(schema.emailOutbox.subject, "%Confirm your email%"))).orderBy(desc(schema.emailOutbox.createdAt));
      link = found[0]?.body.match(/https?:\/\/\S+/)?.[0] ?? "";
      if (!link) await pause(200);
    }
    if (!link) throw new Error("No confirmation email for Maya.");
    await send(link, { jar: maya.jar });
    maya.id = (await db.select().from(schema.user).where(eq(schema.user.email, maya.email)))[0].id;
    const welcomed = { adultConfirmedAt: now, termsAcceptedAt: now, termsVersion: TERMS_VERSION, timeZone: ZONE };
    await db.update(schema.user).set(welcomed).where(eq(schema.user.id, maya.id));

    const samId = `become-${RUN}-sam`;
    await db.insert(schema.user).values({ id: samId, name: follower, email: addresses[1], emailVerified: true, ...welcomed });
    // Sam's rating: each of the made-up hosts had one call with him, over long enough for its rating to count (seven days), and gave him five stars.
    const raters = raterAddresses.map((email, n) => ({ id: `become-${RUN}-rater-${n + 1}`, name: `Host ${n + 1}`, email, emailVerified: true, ...welcomed }));
    await db.insert(schema.user).values(raters);
    const ratedEnd = new Date(now.getTime() - 30 * DAY);
    const ratedCalls = await db
      .insert(schema.calls)
      .values(raters.map((rater) => ({ hostId: rater.id, customerId: samId, startsAt: new Date(ratedEnd.getTime() - 30 * MINUTE), endsAt: ratedEnd, roomName: `become-${randomUUID()}`, pricePer15Cents, closedAt: new Date(ratedEnd.getTime() + MINUTE) })))
      .returning();
    await db.insert(schema.ratings).values(ratedCalls.map((call) => ({ callId: call.id, raterId: call.hostId, ratedId: samId, ratedAs: "customer", stars: 5 })));

    // Her host profile, live: one proven account, a passed ID check, a payout account that is pretended ready, her hours and her membership offer.
    await db.insert(schema.hostProfiles).values({ userId: maya.id, handle, handleKey: handle, displayName: host, about: "I make cooking videos. Ask me anything about your kitchen.", pricePer15Cents, status: "approved", sellerKind: "private", languages: ["en"], usConfirmedAt: now });
    await db.insert(schema.socialAccounts).values({ userId: maya.id, network: "youtube", nameTyped: "mayacooks", nameKey: "mayacooks", url: "https://www.youtube.com/@mayacooks", code: `become-${RUN}`, codeExpiresAt: now, confirmedAt: now, isHeading: true });
    await db.insert(schema.identityChecks).values({ userId: maya.id, stripeSessionId: `vs_become_${RUN}`, status: "verified", adult: true, verifiedName: host, checkedAt: now });
    await db.insert(schema.hostSettings).values({ userId: maya.id, stripeAccountId: `acct_become${RUN}`, payoutsReady: true, payoutsCheckedAt: now }).onConflictDoUpdate({ target: schema.hostSettings.userId, set: { stripeAccountId: `acct_become${RUN}`, payoutsReady: true, payoutsCheckedAt: now } });
    // Her calendar: open on two days of the week. The picture is taken of the next three days that begin with a Thursday, whatever day this is run on.
    await db.insert(schema.hostCalendars).values({ userId: maya.id, timeZone: ZONE, lengths: "15,30,45,60", noticeHours: 24, horizonWeeks: 4, breakMinutes: 5 });
    await db.insert(schema.weeklyHours).values(OPEN_HOURS.map((open) => ({ hostId: maya.id, weekday: open.weekday, startMinute: open.fromHour * 60, endMinute: open.toHour * 60 })));

    const request = async (startsAt: Date) => {
      const [row] = await db
        .insert(schema.bookings)
        .values({ hostId: maya.id, customerId: samId, startsAt, endsAt: new Date(startsAt.getTime() + minutes * MINUTE), lengthMinutes: minutes, breakMinutes: 5, pricePer15Cents, totalCents, freeCancelMinutes: 0, stage: "waiting", requestKey: randomUUID(), requestedAt: new Date(), respondBy: new Date(Date.now() + DAY) })
        .returning();
      return row;
    };

    // The hidden Chrome, steered over its debugging port (as scripts/home-browser-check.ts does).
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
        const givenUp = setTimeout(() => {
          waiting.delete(id);
          reject(new Error(`Chrome did not answer "${method}" within 30 seconds.`));
        }, 30_000);
        waiting.set(id, (value) => {
          clearTimeout(givenUp);
          waiting.delete(id);
          resolve(value);
        });
        socket.send(JSON.stringify({ id, method, params }));
      });
    const inPage = async <T>(expression: string) => ((await chromeDo("Runtime.evaluate", { expression, returnByValue: true, awaitPromise: true })).result as { value: T } | undefined)?.value as T;
    await chromeDo("Page.enable");
    await chromeDo("Network.enable");
    await chromeDo("Emulation.setTimezoneOverride", { timezoneId: ZONE });
    await chromeDo("Emulation.setDeviceMetricsOverride", { width: WIDTH, height: 812, deviceScaleFactor: SCALE, mobile: true });
    const signIn = async (on: boolean) => {
      await chromeDo("Network.clearBrowserCookies");
      if (on) for (const [name, value] of maya.jar) await chromeDo("Network.setCookie", { name, value, url: BASE });
    };
    const open = async (path: string, ready: string) => {
      await chromeDo("Page.navigate", { url: `${BASE}${path}` });
      for (let i = 0; i < 120; i++) {
        await pause(250);
        if (await inPage<boolean>(`document.readyState === "complete" && Boolean(document.querySelector(${JSON.stringify(ready)}))`)) {
          // The mark that a test server draws in the corner of every page is not part of Connect.
          await inPage(`(() => { const style = document.createElement("style"); style.textContent = "nextjs-portal { display: none !important; }"; document.head.append(style); })()`);
          await pause(900);
          return;
        }
      }
      throw new Error(`"${ready}" never appeared on ${path}.`);
    };
    const sizes: Record<string, { width: number; height: number }> = {};
    /**
     * Saves one picture: in --look mode the whole page; otherwise everything from the top of one part of the page to
     * the bottom of another (the same part when only one is named), with a little air, as wide as the phone's screen.
     * A part is named by a piece of the page's own script that finds it.
     */
    const shoot = async (name: string, first: string, last: string = first, air = 12, airBelow = air) => {
      type Box = { top: number; bottom: number; height: number } | null;
      // To look at a whole page, no part has to be found yet.
      const from = LOOK ? "document.body" : first;
      const to = LOOK ? "document.body" : last;
      const box = await inPage<Box>(
        `(() => { const a = ${from}; const b = ${to}; if (!a || !b) return null; const top = a.getBoundingClientRect().top + scrollY; const bottom = b.getBoundingClientRect().bottom + scrollY; return { top, bottom, height: document.documentElement.scrollHeight }; })()`,
      );
      if (!box) throw new Error(`A part of the page was not found for the picture "${name}".`);
      const clip = LOOK ? { x: 0, y: 0, width: WIDTH, height: box.height, scale: 1 } : { x: 0, y: Math.max(0, box.top - air), width: WIDTH, height: box.bottom - box.top + air + airBelow, scale: 1 };
      const shot = (await chromeDo("Page.captureScreenshot", { format: "png", clip, captureBeyondViewport: true })) as { data: string };
      // Fewer colours make the file a fraction of its size; flat screens with letters lose nothing by it.
      const picture = await sharp(Buffer.from(shot.data, "base64")).png({ palette: true, colours: 128, compressionLevel: 9 }).toBuffer({ resolveWithObject: true });
      writeFileSync(join(OUT, `${name}.png`), picture.data);
      sizes[name] = { width: picture.info.width, height: picture.info.height };
      console.log(`  saved ${join(OUT, `${name}.png`)}  ${picture.info.width} x ${picture.info.height}, ${Math.round(picture.data.length / 1024)} KB`);
    };
    const part = (selector: string) => `document.querySelector(${JSON.stringify(selector)})`;
    /** The box of one waiting request: the time it is for, who asks, and the buttons. */
    const requestBox = (id: string) => `document.querySelector('[data-request="${id}"]')?.parentElement?.closest("li")`;

    // ---------------------------------------------------------------------- 1. Sam asks for the first time
    // At 2:00 PM, when her Thursday opens: a time Sam could really choose (see the story at the top of this file).
    const first = await request(nextWeekdayAt(THURSDAY, OPEN_HOURS[0].fromHour, 2));
    await signIn(true);
    await open("/host/calendar", "[data-hours-calendar]");
    // A phone shows three days, beginning today, and "›" moves three days on. It is pressed until the three days are a Thursday, a Friday and a
    // Saturday: within seven presses one of them begins on a Thursday, and that is inside the four weeks her calendar reaches.
    const beginsOnThursday = `new Date(document.querySelector("[data-hours-days]").dataset.hoursDays.split(",")[0] + "T12:00:00Z").getUTCDay() === ${THURSDAY}`;
    for (let presses = 0; !(await inPage<boolean>(beginsOnThursday)); presses++) {
      if (presses === 7 || !(await inPage<boolean>(`(() => { const after = document.querySelector("[data-hours-after]"); if (!after || after.disabled) return false; after.click(); return true; })()`))) throw new Error("No three days beginning on a Thursday were found on Maya's calendar.");
      await pause(300);
    }
    // The hours scroll in a window of their own, which opens at 8 in the morning. It is moved so that it begins at 9 AM (and a little before, so that the hour named
    // on the top line is whole), and the picture ends at 5 PM: the month, the three days and her open hours, without the empty early morning and
    // evening (the founder, 13 December 2026: "from 9 AM to 5 PM").
    const hourLine = (hour: number) => `(() => { const column = document.querySelector("[data-hours-column]").getBoundingClientRect(); const at = column.top + (column.height / 24) * ${hour}; return { getBoundingClientRect: () => ({ top: at, bottom: at }) }; })()`;
    const moved = await inPage<boolean>(
      `(() => { const hours = document.querySelector("[data-hours-window]"); const column = document.querySelector("[data-hours-column]"); if (!hours || !column) return false; hours.scrollTop += column.getBoundingClientRect().top + (column.getBoundingClientRect().height / 24) * ${PICTURE_HOURS.from} - hours.getBoundingClientRect().top - 10; return true; })()`,
    );
    if (!moved) throw new Error("The hours were not found on Maya's calendar.");
    await pause(300);
    const blocks = await inPage<number>(`document.querySelectorAll("[data-hours-block]").length`);
    if (blocks !== OPEN_HOURS.length) throw new Error(`Maya's calendar shows ${blocks} blocks of open hours in these three days, not ${OPEN_HOURS.length}.`);
    // A little air below, so that the hour named on the last line is whole.
    await shoot("week", `${part("[data-hours-heading]")}?.parentElement`, hourLine(PICTURE_HOURS.to), 12, 10);
    await open("/host/requests", `[data-request="${first.id}"]`);
    // The picture is only right with his rating on it: "5.0 from 8 ratings", never "New".
    const ratingSaid = await inPage<string>(`${requestBox(first.id)}?.textContent ?? ""`);
    if (!ratingSaid.includes(`5.0 from ${RATERS} ratings`)) throw new Error(`Sam's request does not show "5.0 from ${RATERS} ratings".`);
    await shoot("request", requestBox(first.id));

    // ---------------------------------------------------------------------- 2. The call has happened and is paid
    await db.delete(schema.bookings).where(eq(schema.bookings.id, first.id));
    const startsAt = new Date(Math.floor((Date.now() - 2 * DAY) / (60 * MINUTE)) * 60 * MINUTE);
    const endsAt = new Date(startsAt.getTime() + minutes * MINUTE);
    const [call] = await db.insert(schema.calls).values({ hostId: maya.id, customerId: samId, startsAt, endsAt, roomName: `become-${randomUUID()}`, pricePer15Cents, closedAt: new Date(endsAt.getTime() + MINUTE) }).returning();
    await db.insert(schema.bookings).values({ hostId: maya.id, customerId: samId, startsAt, endsAt, lengthMinutes: minutes, breakMinutes: 5, pricePer15Cents, totalCents, freeCancelMinutes: 0, stage: "accepted", requestKey: randomUUID(), requestedAt: new Date(startsAt.getTime() - DAY), decidedAt: new Date(startsAt.getTime() - DAY), callId: call.id });
    // Both of them were in the call: only then does it count as "they have talked" (src/lib/people/contacts.ts).
    await db.insert(schema.attendanceEvents).values([maya.id, samId].map((id) => ({ provider: "become", providerEventId: randomUUID(), callId: call.id, type: "participant_joined", participantIdentity: id, providerTime: startsAt, payload: "{}" })));
    const terms = DEFAULT_FEE_TERMS;
    const split = splitCharge(totalCents, terms, false);
    await db
      .insert(schema.payments)
      .values({ callId: call.id, coversFrom: startsAt, coversUntil: endsAt, pricePer15Cents, bookedCents: totalCents, feePercentBps: terms.percentBps, feeFixedCents: terms.fixedCents, feeForeignCardBps: terms.foreignCardBps, status: "charged", chargedCents: totalCents, chargedAt: endsAt, originalFeeCents: split.feeCents, originalHostShareCents: split.hostShareCents, transferDueAt: new Date(endsAt.getTime() + DAY) });
    await open("/host", "[data-earnings]");
    // Her earnings are in the row "Getting paid", which is closed until she presses it (plans/183): it is opened here. The picture ends under the
    // button "Collect earnings" (the founder, 26 December 2026), so what the box shows under the button is taken out of sight first.
    const shown = await inPage<boolean>(
      `(() => { const box = document.querySelector("[data-earnings]"); const row = box?.closest("details"); const form = box?.querySelector("form"); if (!box || !row || !form) return false; row.open = true; for (let after = form.nextElementSibling; after; after = after.nextElementSibling) after.style.display = "none"; return true; })()`,
    );
    if (!shown) throw new Error("Maya's earnings, with the button to collect them, were not found on the Hosting page.");
    await pause(300);
    await shoot("earnings", part("[data-earnings]"));

    socket.close();
    if (!LOOK) {
      console.log("\nFor src/lib/profiles/become-shots.ts:");
      for (const [name, size] of Object.entries(sizes)) console.log(`  ${name}: width: ${size.width}, height: ${size.height}`);
    }
  } finally {
    chrome.kill();
    await pause(300);
    rmSync(profile, { recursive: true, force: true });
    await removePeople((await db.select({ id: schema.user.id }).from(schema.user).where(inArray(schema.user.email, addresses))).map((row) => row.id));
    await db.delete(schema.emailOutbox).where(inArray(schema.emailOutbox.to, addresses));
  }
}

main().then(
  () => process.exit(0),
  (error) => {
    console.error(error instanceof Error ? error.message : error);
    process.exit(1);
  },
);
