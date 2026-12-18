/**
 * Testing tool: "Add to calendar" on a booked call's page, as a real browser draws it
 * (plans/145-calls-in-your-own-calendar/02-add-to-calendar.md, part 2a). scripts/app-calls-check.ts reads what
 * the server sends; whether the button is shut at first, what a press opens, where it stands on the page and how
 * big it is on a phone only exist once the page runs in a browser. This tool opens the page in a hidden Chrome,
 * steered over Chrome's own debugging port, the way scripts/home-browser-check.ts does, and looks at exactly that:
 *
 *   - a booked call's page has one "Add to calendar" button under the line with the call's time, shut;
 *   - a press opens three choices, "Google Calendar", "Outlook" and "Apple Calendar or another (file)", and no
 *     sentence beside them;
 *   - the two links are Google's and Outlook's own "new event" pages, opened in a new tab; the third is a download
 *     of the file at the call's own address, and the browser, signed in, gets the person's own entry there;
 *   - phone-sized, the button and its choices are inside the window and tall enough for a finger;
 *   - a cancelled call's page has no such button, and a page that was left open while its call was cancelled
 *     loads again by itself and has none either.
 *
 * It does NOT open Google's or Outlook's page (that needs someone signed in there), and it does not hand the file
 * to a calendar. Both are tried by hand.
 *
 * It makes one host (a real sign-up) and two customers written straight to the database, needs no Stripe, and
 * removes what it made. Like the other tools of this kind it empties the count of sign-in attempts, so it only
 * runs against a database made for checking (its name must end in "_check"), with the app running on that same
 * database. It needs Google Chrome on this computer (CHROME=/path/to/chrome otherwise).
 *
 * Usage: DATABASE_URL=…/something_check npx tsx scripts/add-to-calendar-browser-check.ts            (the app on http://localhost:3000)
 *        DATABASE_URL=…/something_check npx tsx scripts/add-to-calendar-browser-check.ts --app=http://localhost:3210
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
const PORT = 9300 + Math.floor(Math.random() * 600);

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
  const setting = new URL(process.env.DATABASE_URL ?? "");
  for (const override of ["database", "dbname", "host", "hostaddr", "port", "service"]) {
    if (setting.searchParams.has(override)) throw new Error(`DATABASE_URL must name its database in the address itself, not with "?${override}=".`);
  }
  const { db, schema } = await import("../src/db");
  const [{ name: database }] = (await db.execute(sql`select current_database() as name`)) as unknown as { name: string }[];
  if (!database.endsWith("_check")) throw new Error(`This script empties the attempt limits, so it only runs against a database made for checking (a name ending in "_check"), not "${database}".`);
  if ((await send("/login").catch(() => 0)) !== 200) throw new Error(`The app is not running at ${BASE}. Start it first.`);
  const now = new Date();
  const made: string[] = [];
  const callIds: string[] = [];
  const profile = mkdtempSync(join(tmpdir(), "add-to-calendar-browser-check-"));
  // A Chrome of its own, with its own empty profile: no login of anyone's browser is touched.
  const chrome = spawn(CHROME, ["--headless=new", `--remote-debugging-port=${PORT}`, `--user-data-dir=${profile}`, "--no-first-run", "--lang=en-US", "about:blank"], { stdio: "ignore" });

  try {
    await db.delete(schema.rateLimit);
    // The host signs up the way the form does, and opens the link in the confirmation email: the browser needs her real sign-in.
    const maria = { name: `Maria Calendar ${RUN}`, email: `addcalendar-${RUN}-maria@example.test`, jar: new Map() as Jar, id: "" };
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
    await db.update(schema.user).set({ adultConfirmedAt: now, termsAcceptedAt: now, termsVersion: TERMS_VERSION, timeZone: "America/New_York" }).where(eq(schema.user.id, maria.id));
    await db.insert(schema.hostProfiles).values({ userId: maria.id, handle: `ac${RUN}maria`, handleKey: `ac${RUN}maria`, displayName: "Maria Display", pricePer15Cents: 0, status: "approved", usConfirmedAt: now });
    const person = async (name: string) => {
      const id = `ac-${RUN}-${name}`;
      await db.insert(schema.user).values({ id, name: `${name} Person`, email: `addcalendar-${RUN}-${name}@example.test`, emailVerified: true, adultConfirmedAt: now, termsAcceptedAt: now, termsVersion: TERMS_VERSION, timeZone: "America/New_York" });
      made.push(id);
      return id;
    };
    const [ben, sam] = await Promise.all(["Ben", "Sam"].map(person));
    /** A booked call that Maria hosts, so many minutes from now, with the request it came from. */
    const bookedCall = async (customerId: string, startsInMinutes: number, cancelled = false) => {
      const startsAt = new Date(Math.floor((Date.now() + startsInMinutes * MINUTE) / 1000) * 1000);
      const endsAt = new Date(startsAt.getTime() + 30 * MINUTE);
      const [row] = await db.insert(schema.calls).values({ hostId: maria.id, customerId, startsAt, endsAt, roomName: `addcalendar-${randomUUID()}`, ...(cancelled ? { cancelledAt: now, cancelledBy: "customer" } : {}) }).returning();
      callIds.push(row.id);
      await db.insert(schema.bookings).values({ hostId: maria.id, customerId, startsAt, endsAt, lengthMinutes: 30, breakMinutes: 5, pricePer15Cents: 0, totalCents: 0, freeCancelMinutes: 0, stage: cancelled ? "cancelled" : "accepted", requestKey: randomUUID(), requestedAt: now, decidedAt: now, callId: row.id });
      return row;
    };
    const toAdd = await bookedCall(sam, 3 * 24 * 60);
    const calledOff = await bookedCall(ben, 4 * 24 * 60, true);
    const leftOpen = await bookedCall(ben, 5 * 24 * 60);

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
    /** What an expression comes to inside the page; a promise is waited for. */
    const inPage = async <T>(expression: string) => ((await chromeDo("Runtime.evaluate", { expression, returnByValue: true, awaitPromise: true })).result as { value: T } | undefined)?.value as T;
    const count = (selector: string) => inPage<number>(`document.querySelectorAll(${JSON.stringify(selector)}).length`);
    const htmlOf = async (selector: string) => (await inPage<string>(`document.querySelector(${JSON.stringify(selector)})?.innerHTML ?? ""`)) ?? "";
    const tap = async (selector: string) => {
      await inPage(`document.querySelector(${JSON.stringify(selector)}).click()`);
      await pause(250);
    };
    /** Opens one call's page so many pixels wide, and waits until it is drawn. */
    const openCall = async (id: string, width: number) => {
      await chromeDo("Emulation.setDeviceMetricsOverride", { width, height: 1400, deviceScaleFactor: 1, mobile: width < 500 });
      await chromeDo("Page.navigate", { url: `${BASE}/calls/${id}` });
      for (let i = 0; i < 80; i++) {
        await pause(250);
        if (await inPage<boolean>(`location.pathname === "/calls/${id}" && document.readyState === "complete" && document.querySelector("main h1") !== null`)) return;
      }
      throw new Error("The call's page was never drawn in the browser.");
    };
    await chromeDo("Page.enable");
    await chromeDo("Network.enable");
    await chromeDo("Emulation.setTimezoneOverride", { timezoneId: "America/New_York" });
    for (const [name, value] of maria.jar) await chromeDo("Network.setCookie", { name, value, url: BASE });

    const ADD = "[data-add-to-calendar]";
    const choice = (name: string) => `${ADD} [data-calendar-choice="${name}"]`;
    // (The browser's own question: what is inside a shut fold still has a place on the page, but is not drawn.)
    const inSight = (selector: string) => inPage<boolean>(`document.querySelector(${JSON.stringify(selector)})?.checkVisibility() === true`);
    const attribute = (selector: string, name: string) => inPage<string | null>(`document.querySelector(${JSON.stringify(selector)})?.getAttribute(${JSON.stringify(name)}) ?? null`);
    const isOpen = () => inPage<boolean>(`document.querySelector("${ADD}").open`);

    // ----------------------------------------------------------------------
    console.log("\n1. A booked call's page, in a wide window");
    await openCall(toAdd.id, 1280);
    check('the page has one "Add to calendar" button, shut: its choices are out of sight', (await count(ADD)) === 1 && plain(await htmlOf(`${ADD} summary`)) === "Add to calendar" && (await isOpen()) === false && !(await inSight(choice("google"))) && !(await inSight(choice("outlook"))) && !(await inSight(choice("file"))));
    check("it stands right under the line with the call's time", await inPage<boolean>(`(() => { const time = document.querySelector("main > header + p"); return time !== null && time.textContent.includes("Booked:") && time.nextElementSibling === document.querySelector("${ADD}"); })()`));
    await tap(`${ADD} summary`);
    check("a press opens three choices, and no sentence stands beside them", (await isOpen()) === true && (await inSight(choice("google"))) && (await inSight(choice("outlook"))) && (await inSight(choice("file"))) && plain(await htmlOf(ADD)) === "Add to calendar Google Calendar Outlook Apple Calendar or another (file)", plain(await htmlOf(ADD)));
    const googleTo = (await attribute(choice("google"), "href")) ?? "";
    const outlookTo = (await attribute(choice("outlook"), "href")) ?? "";
    check('"Google Calendar" is Google\'s own "new event" page with the call filled in, in a new tab: she is the host, so it names her customer', googleTo.startsWith("https://calendar.google.com/calendar/render?action=TEMPLATE&") && /^Call with Sam Person \(.+\)$/.test(new URL(googleTo).searchParams.get("text") ?? "") && new URL(googleTo).searchParams.get("location") === `${BASE}/calls/${toAdd.id}` && (await attribute(choice("google"), "target")) === "_blank" && (await attribute(choice("google"), "rel")) === "noopener noreferrer", googleTo);
    check('"Outlook" is Outlook\'s own, in a new tab', outlookTo.startsWith("https://outlook.live.com/calendar/0/deeplink/compose?path=/calendar/action/compose&rru=addevent&") && /^Call with Sam Person \(.+\)$/.test(new URL(outlookTo).searchParams.get("subject") ?? "") && new URL(outlookTo).searchParams.get("location") === `${BASE}/calls/${toAdd.id}` && (await attribute(choice("outlook"), "target")) === "_blank" && (await attribute(choice("outlook"), "rel")) === "noopener noreferrer", outlookTo);
    check("the third choice is a download of the file at the call's own address, in the same tab", (await attribute(choice("file"), "href")) === `/calls/${toAdd.id}/calendar` && (await attribute(choice("file"), "download")) === "call.ics" && (await attribute(choice("file"), "target")) === null);
    // What the browser gets at that address with the sign-in it has: asked from inside the page.
    const fetched = await inPage<{ status: number; kind: string | null; how: string | null; kept: string | null; text: string }>(`fetch(document.querySelector(${JSON.stringify(choice("file"))}).href).then((reply) => reply.text().then((text) => ({ status: reply.status, kind: reply.headers.get("content-type"), how: reply.headers.get("content-disposition"), kept: reply.headers.get("cache-control"), text })))`);
    check("the browser gets her own entry there: a calendar file named call.ics that is not kept, a plain entry that names her customer and holds no address", fetched?.status === 200 && fetched.kind === "text/calendar; charset=utf-8" && fetched.how === 'attachment; filename="call.ics"' && String(fetched.kept).includes("no-store") && fetched.text.includes(`UID:call-${toAdd.id}-host\r\n`) && fetched.text.includes("SUMMARY:Call with Sam Person (") && !/METHOD|ORGANIZER|ATTENDEE|mailto:|@/.test(fetched.text), `${fetched?.status} ${fetched?.kind} ${fetched?.how} ${fetched?.text.slice(0, 200)}`);
    check("a second press shuts it again", await (async () => { await tap(`${ADD} summary`); return (await isOpen()) === false && !(await inSight(choice("google"))); })());

    // ----------------------------------------------------------------------
    console.log("\n2. The same page, phone-sized");
    await openCall(toAdd.id, 390);
    await tap(`${ADD} summary`);
    check("the button and its three choices are inside the window, and each is tall enough for a finger", await inPage<boolean>(`document.querySelectorAll("${ADD} a").length === 3 && [...document.querySelectorAll("${ADD} summary, ${ADD} a")].every((one) => { const place = one.getBoundingClientRect(); return place.height >= 44 && place.left >= 0 && place.right <= window.innerWidth; })`));
    check("nothing on the page is wider than the screen", await inPage<boolean>("document.documentElement.scrollWidth <= window.innerWidth"));

    // ----------------------------------------------------------------------
    console.log("\n3. A cancelled call's page");
    await openCall(calledOff.id, 1280);
    check("it says that the call was cancelled, and has no such button", plain(await htmlOf("main")).includes("This call was cancelled.") && (await count(ADD)) === 0 && !plain(await htmlOf("main")).includes("Add to calendar"), plain(await htmlOf("main")).slice(0, 160));
    check("and its file's address gives the browser nothing", (await inPage<number>(`fetch("/calls/${calledOff.id}/calendar").then((reply) => reply.status)`)) === 404);

    // ----------------------------------------------------------------------
    console.log("\n4. A page that was left open while its call was cancelled");
    await openCall(leftOpen.id, 1280);
    const hadButton = (await count(ADD)) === 1;
    await db.update(schema.calls).set({ cancelledAt: new Date(), cancelledBy: "customer" }).where(eq(schema.calls.id, leftOpen.id));
    // The page looks once a minute, and when the person comes back to it: that second sign is given here.
    await inPage(`document.dispatchEvent(new Event("visibilitychange"))`);
    let goneByItself = false;
    for (let i = 0; i < 60 && !goneByItself; i++) {
      await pause(250);
      goneByItself = (await inPage<boolean>(`document.readyState === "complete" && document.querySelector("${ADD}") === null && document.querySelector("main")?.textContent.includes("This call was cancelled.") === true`).catch(() => false)) === true;
    }
    check("it had the button, loads again by itself, says that the call was cancelled, and has no button any more", hadButton && goneByItself);
    socket.close();
  } finally {
    chrome.kill();
    const ids = made.length ? made : ["-"];
    await db.delete(schema.bookings).where(or(inArray(schema.bookings.hostId, ids), inArray(schema.bookings.customerId, ids)));
    if (callIds.length) await db.delete(schema.calls).where(inArray(schema.calls.id, callIds));
    await db.delete(schema.hostProfiles).where(inArray(schema.hostProfiles.userId, ids));
    await db.delete(schema.emailOutbox).where(like(schema.emailOutbox.to, `addcalendar-${RUN}-%`));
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
