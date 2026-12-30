/**
 * Testing tool: "Add time, then invite" (plans/163-add-time-then-invite.md) as a real browser draws it. A host whose
 * hours have no room for one more member presses "Invite … to my membership": the box "Invite …" opens with the
 * calendar of her hours, one line says how much to add to her week, and one button saves and invites.
 *
 * It opens the pages in a hidden Chrome, steered over Chrome's own debugging port (as scripts/hosting-browser-check.ts
 * does), and looks at:
 *
 *   - the page after a call: the button is there though her hours have no room; a press opens the box; the line
 *     counts down as she paints with a real mouse, what she paints is for members only, and the button is grey until
 *     it is enough; a press saves her hours and invites, and the page then says the person is invited;
 *   - her list of people: the same box with the same line; "Close" saves nothing and invites nobody; "Add hours"
 *     without dragging works there too; someone she cannot invite gets no box from the address;
 *   - a phone's width: the box fills the screen and is not wider than it;
 *   - the step the phone apps send (the function their two addresses call): at once where there is room, with her
 *     hours first where there is none, and a refusal that leaves the saved hours in place.
 *
 * It makes one host (a real sign-up; the rest written straight to the database) and four customers, and removes what
 * it made. Inviting needs the app to run with Stripe's TEST key, as a test computer does; nothing is asked of Stripe.
 * It needs Google Chrome on this computer (CHROME=/path/to/chrome otherwise).
 *
 * Usage: npx tsx scripts/invite-hours-browser-check.ts            (the app on http://localhost:3000)
 *        npx tsx scripts/invite-hours-browser-check.ts --app=http://localhost:3210
 *        PICTURES=/a/folder …   also writes pictures of the box there, for a look by eye
 */
import { config } from "dotenv";
config({ path: ".env.local", quiet: true });

import { spawn } from "node:child_process";
import http from "node:http";
import { randomBytes, randomUUID } from "node:crypto";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { and, desc, eq, inArray, like, or } from "drizzle-orm";
import { APP_HEADER, SIGN_IN_HEADER } from "../src/lib/app-door/rules";
import type { AppContacts, AppResults } from "../src/lib/app-door/types";
import { TERMS_VERSION } from "../src/lib/terms";
import { requireLocalDatabase } from "./local-only";

const BASE = process.argv.find((arg) => arg.startsWith("--app="))?.slice("--app=".length).replace(/\/$/, "") ?? "http://localhost:3000";
const CHROME = process.env.CHROME ?? "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";
const PICTURES = process.env.PICTURES ?? null;
const RUN = randomUUID().slice(0, 8);
const MINUTE = 60_000;
const DAY = 24 * 60 * MINUTE;
const PORT = 9300 + Math.floor(Math.random() * 600);
const ZONE = "America/New_York";
/** The calendar's height of one hour, in pixels (src/lib/home/calendar.ts). */
const HOUR = 52;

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

/**
 * A request the way the phone app sends it: exactly as given, with its sign-in in the app's own header. (This tool's
 * usual `fetch` adds a browser-like mark of its own, which a phone app does not send and the door rightly refuses.)
 */
function asApp(path: string, jar: Jar, body?: unknown): Promise<{ status: number; json: unknown }> {
  const payload = body !== undefined ? JSON.stringify(body) : undefined;
  const headers: Record<string, string> = { [APP_HEADER]: "android 1.0.0", [SIGN_IN_HEADER]: [...jar].map(([k, v]) => `${k}=${v}`).join("; ") };
  if (payload !== undefined) {
    headers["content-type"] = "application/json";
    headers["content-length"] = String(Buffer.byteLength(payload));
  }
  return new Promise((resolve, reject) => {
    const request = http.request(new URL(`${BASE}${path}`), { method: payload !== undefined ? "POST" : "GET", headers }, (response) => {
      const chunks: Buffer[] = [];
      response.on("data", (chunk: Buffer) => chunks.push(chunk));
      response.on("end", () => {
        let json: unknown = null;
        try {
          json = JSON.parse(Buffer.concat(chunks).toString("utf8"));
        } catch {
          // not JSON
        }
        resolve({ status: response.statusCode ?? 0, json });
      });
    });
    request.on("error", reject);
    if (payload !== undefined) request.write(payload);
    request.end();
  });
}
type Refusal = { error?: { code?: string; message?: string } };
const refusal = (reply: { status: number; json: unknown }) => (reply.json as Refusal | null)?.error?.code ?? `no code, status ${reply.status}`;
const sentence = (reply: { status: number; json: unknown }) => (reply.json as Refusal | null)?.error?.message ?? "";

async function main() {
  requireLocalDatabase();
  const { db, schema } = await import("../src/db");
  const { removeTestsOf } = await import("../src/lib/connection/tests");
  const { INVITE_HOURS_WORDS } = await import("../src/lib/home/invite-hours");
  const { INVITE_REFUSALS } = await import("../src/lib/booking/invite-refusals");
  const { CONTACTS_WORDS } = await import("../src/lib/people/people-words");
  // (The calendar's own sentences are the area "hours-grid" since plans/171, part 3, piece 3m.)
  const { HOURS_GRID_WORDS: GRID_WORDS } = await import("../src/lib/home/hours-grid-words");
  const { setSwitches } = await import("../src/lib/safety/switches");
  // The switches' row exactly as it is found (or no row at all): that is what is put back.
  const [switchesBefore] = await db.select().from(schema.siteSwitches).where(eq(schema.siteSwitches.id, 1));
  if ((await send("/login").catch(() => 0)) !== 200) throw new Error(`The app is not running at ${BASE}. Start it first.`);
  const now = new Date();
  const made: string[] = [];
  const callIds: string[] = [];
  const profile = mkdtempSync(join(tmpdir(), "invite-hours-check-"));
  if (PICTURES) mkdirSync(PICTURES, { recursive: true });
  // A Chrome of its own, with its own empty profile: no login of anyone's browser is touched.
  const chrome = spawn(CHROME, ["--headless=new", `--remote-debugging-port=${PORT}`, `--user-data-dir=${profile}`, "--no-first-run", "--lang=en-US", "about:blank"], { stdio: "ignore" });

  try {
    await db.delete(schema.rateLimit);
    // Maya signs up the way the form does, and opens the link in the confirmation email.
    const maya = { name: `Maya Hours ${RUN}`, email: `invitehours-${RUN}-maya@example.test`, jar: new Map() as Jar, id: "" };
    await send("/api/auth/sign-up/email", { body: { name: maya.name, email: maya.email, password: randomBytes(12).toString("base64url"), callbackURL: "/welcome" } });
    let link = "";
    for (let i = 0; i < 25 && !link; i++) {
      const found = await db.select().from(schema.emailOutbox).where(and(eq(schema.emailOutbox.to, maya.email), like(schema.emailOutbox.subject, "%Confirm your email%"))).orderBy(desc(schema.emailOutbox.createdAt));
      link = found[0]?.body.match(/https?:\/\/\S+/)?.[0] ?? "";
      if (!link) await pause(200);
    }
    if (!link) throw new Error(`No confirmation email for ${maya.email}`);
    await send(link, { jar: maya.jar });
    maya.id = (await db.select().from(schema.user).where(eq(schema.user.email, maya.email)))[0].id;
    made.push(maya.id);
    await db.update(schema.user).set({ adultConfirmedAt: now, termsAcceptedAt: now, termsVersion: TERMS_VERSION, timeZone: ZONE }).where(eq(schema.user.id, maya.id));
    // A host who may have members: an approved page with a real price, and a payout account that is pretended ready.
    await db.insert(schema.hostProfiles).values({ userId: maya.id, handle: `ih${RUN}`, handleKey: `ih${RUN}`, displayName: "Maya Display", pricePer15Cents: 2000, status: "approved", usConfirmedAt: now });
    await db.insert(schema.hostSettings).values({ userId: maya.id, payoutsReady: true }).onConflictDoUpdate({ target: schema.hostSettings.userId, set: { payoutsReady: true } });
    await db.insert(schema.hostCalendars).values({ userId: maya.id, timeZone: ZONE, lengths: "30" }).onConflictDoNothing();
    // She is open 2 hours a week, which is 8 hours a month, and her membership holds 10 hours a month: no room for
    // anyone. One member needs 2 and a half hours a week, so 30 more minutes.
    await db.insert(schema.weeklyHours).values({ hostId: maya.id, weekday: 1, startMinute: 540, endMinute: 660, membersOnly: false });
    await db.insert(schema.membershipOffers).values({ hostId: maya.id, on: true, pricePer15Cents: 1500, includedMinutes: 600 });

    // Her customers. Each had a call with her two days ago, which both joined.
    const customer = async (mark: string, name: string) => {
      const id = `ih-${RUN}-${mark}`;
      await db.insert(schema.user).values({ id, name, email: `invitehours-${RUN}-${mark}@example.test`, emailVerified: true, adultConfirmedAt: now, termsAcceptedAt: now, termsVersion: TERMS_VERSION, timeZone: ZONE });
      made.push(id);
      const startsAt = new Date(Math.floor((Date.now() - 2 * DAY) / 1000) * 1000);
      const endsAt = new Date(startsAt.getTime() + 30 * MINUTE);
      const [call] = await db.insert(schema.calls).values({ hostId: maya.id, customerId: id, startsAt, endsAt, roomName: `invitehours-${randomUUID()}`, pricePer15Cents: 2000, closedAt: new Date(endsAt.getTime() + MINUTE) }).returning();
      callIds.push(call.id);
      await db.insert(schema.bookings).values({ hostId: maya.id, customerId: id, startsAt, endsAt, lengthMinutes: 30, breakMinutes: 5, pricePer15Cents: 2000, totalCents: 4000, freeCancelMinutes: 0, stage: "accepted", requestKey: randomUUID(), callId: call.id, requestedAt: new Date(startsAt.getTime() - DAY) });
      for (const who of [maya.id, id]) {
        await db.insert(schema.attendanceEvents).values({ provider: "livekit", providerEventId: `EV_${randomUUID()}`, callId: call.id, type: "participant_joined", roomSessionId: "RM_invitehours", participantIdentity: who, participantSessionId: `PA_${randomUUID().slice(0, 8)}`, providerTime: startsAt, payload: "{}" });
      }
      return { id, name, callId: call.id };
    };
    const sam = await customer("sam", `Sam Rivers ${RUN}`);
    const ben = await customer("ben", `Ben Stone ${RUN}`);
    const cory = await customer("cory", `Cory Lake ${RUN}`);
    const dana = await customer("dana", `Dana Hill ${RUN}`);
    // Eve was invited three times in the last 30 days, and let each run out: a fourth invitation is refused.
    const eve = await customer("eve", `Eve Moss ${RUN}`);
    const [evesOld] = await db.insert(schema.memberships).values({ hostId: maya.id, customerId: eve.id, status: "ended" }).returning();
    for (let i = 1; i <= 3; i++) await db.insert(schema.membershipInvitations).values({ hostId: maya.id, customerId: eve.id, membershipId: evesOld.id, inviteId: randomUUID(), sentAt: new Date(now.getTime() - i * DAY), outcome: "ran_out" });

    const week = async () => (await db.select().from(schema.weeklyHours).where(eq(schema.weeklyHours.hostId, maya.id))).map((h) => `${h.weekday}:${h.startMinute}-${h.endMinute}${h.membersOnly ? "m" : ""}`).sort().join();
    const invitedOf = async (customerId: string) => (await db.select().from(schema.memberships).where(and(eq(schema.memberships.hostId, maya.id), eq(schema.memberships.customerId, customerId), eq(schema.memberships.status, "invited")))).length;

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
      const message = JSON.parse(String(event.data)) as { id?: number; result?: Record<string, unknown>; method?: string };
      if (message.id !== undefined) waiting.get(message.id)?.(message.result ?? {});
      // A question the page asks with the browser's own box ("Leave this page?") is answered with "OK": this tool leaves pages on purpose.
      else if (message.method === "Page.javascriptDialogOpening") void chromeDo("Page.handleJavaScriptDialog", { accept: true }).catch(() => {});
    };
    const chromeDo = (method: string, params: Record<string, unknown> = {}) =>
      new Promise<Record<string, unknown>>((resolve, reject) => {
        const id = ++sent;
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
    const open = async (width: number, path: string, drawn: string) => {
      await chromeDo("Emulation.setDeviceMetricsOverride", { width, height: 900, deviceScaleFactor: 1, mobile: width < 500 });
      await chromeDo("Page.navigate", { url: `${BASE}${path}` });
      for (let i = 0; i < 80; i++) {
        await pause(250);
        if (await inPage<boolean>(`location.pathname === ${JSON.stringify(path.split("?")[0])} && document.querySelector(${JSON.stringify(drawn)}) !== null`)) return;
      }
      // (What the page showed instead helps to see why: a sign-in page, an error, or the page without what was waited for.)
      const instead = await inPage<string>(`location.pathname + " | " + (document.body?.innerText ?? "").replace(/\\s+/g, " ").slice(0, 300)`).catch(() => "");
      throw new Error(`${path} was never drawn in the browser. It showed: ${instead}`);
    };
    const until = async (expression: string) => {
      for (let i = 0; i < 80; i++) {
        if (await inPage<boolean>(expression)) return true;
        await pause(150);
      }
      return false;
    };
    const there = (selector: string) => until(`document.querySelector(${JSON.stringify(selector)}) !== null`);
    const gone = (selector: string) => until(`document.querySelector(${JSON.stringify(selector)}) === null`);
    const press = (selector: string) => inPage(`document.querySelector(${JSON.stringify(selector)}).click()`);
    const fill = (selector: string, value: string) =>
      inPage(`(() => { const field = document.querySelector(${JSON.stringify(selector)}); Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value").set.call(field, ${JSON.stringify(value)}); field.dispatchEvent(new Event("input", { bubbles: true })); })()`);
    const wordsOf = (selector: string) => inPage<string>(`(document.querySelector(${JSON.stringify(selector)})?.textContent ?? "").replace(/\\s+/g, " ").trim()`);
    const boxOf = (selector: string) => inPage<{ left: number; top: number; width: number; height: number }>(`(() => { const box = document.querySelector(${JSON.stringify(selector)}).getBoundingClientRect(); return { left: box.left, top: box.top, width: box.width, height: box.height }; })()`);
    const dragMouse = async (x: number, from: number, to: number) => {
      await chromeDo("Input.dispatchMouseEvent", { type: "mouseMoved", x, y: from, button: "none", buttons: 0 });
      await chromeDo("Input.dispatchMouseEvent", { type: "mousePressed", x, y: from, button: "left", buttons: 1, clickCount: 1 });
      for (let step = 1; step <= 6; step++) await chromeDo("Input.dispatchMouseEvent", { type: "mouseMoved", x, y: from + ((to - from) * step) / 6, button: "left", buttons: 1 });
      await chromeDo("Input.dispatchMouseEvent", { type: "mouseReleased", x, y: to, button: "left", buttons: 0, clickCount: 1 });
    };
    const picture = async (name: string) => {
      if (!PICTURES) return;
      const shot = (await chromeDo("Page.captureScreenshot", { format: "png" })).data as string;
      writeFileSync(join(PICTURES, `${name}.png`), Buffer.from(shot, "base64"));
    };
    /** The box as it stands: its title, the line over the calendar, and its one button. */
    const boxNow = () =>
      inPage<{ open: boolean; title: string; line: string; send: string; grey: boolean; grid: string } | null>(
        `(() => { const box = document.querySelector("dialog[data-invite-hours]"); if (!box) return null; const send = box.querySelector("[data-invite-hours-send]"); return { open: box.open, title: box.querySelector("h2")?.textContent.trim() ?? "", line: (box.querySelector("[data-invite-hours-line]")?.textContent ?? "").trim(), send: send?.textContent.trim() ?? "", grey: send?.disabled ?? true, grid: box.querySelector("[data-hours-days]")?.textContent ?? "" }; })()`,
      );
    /** The first day of the calendar in the box that can still be changed, and its column. */
    const firstDay = () => inPage<string>(`[...document.querySelectorAll("dialog[data-invite-hours] [data-hours-column]")].map((one) => one.dataset.hoursColumn).find((day) => document.querySelector('dialog[data-invite-hours] button[data-hours-day="' + day + '"]')) ?? ""`);
    await chromeDo("Page.enable");
    await chromeDo("Network.enable");
    await chromeDo("Emulation.setTimezoneOverride", { timezoneId: ZONE });
    for (const [name, value] of maya.jar) await chromeDo("Network.setCookie", { name, value, url: BASE });

    // ----------------------------------------------------------------------
    console.log("\nRight after a call: the button stays, and opens the calendar of her hours");
    const results = `/calls/${sam.callId}/results`;
    await open(1280, results, "[data-invite-after-call]");
    const button = await inPage<{ kind: string; link: string; words: string; form: boolean }>(
      `(() => { const part = document.querySelector("[data-invite-after-call]"); const link = part.querySelector("a[data-invite-hours-open]"); return { kind: part.dataset.inviteAfterCall, link: link?.getAttribute("href") ?? "", words: link?.textContent.trim() ?? "", form: part.querySelector("form") !== null }; })()`,
    );
    check("her hours have no room for one more member, and the button is there all the same", button.kind === "invite" && button.words === CONTACTS_WORDS.invite(sam.name), `${button.kind} / ${button.words}`);
    check("it leads to the box and sends nothing by itself", button.link === `${results}?hours=1` && !button.form, button.link);
    check("no box is on the page until it is pressed", (await boxNow()) === null);
    await press("a[data-invite-hours-open]");
    check("a press opens the box", (await there("dialog[data-invite-hours][open]")) && (await there("dialog[data-invite-hours] [data-hours-window]")));
    // No box in the middle of the screen, nothing greyed out (the founder, 23 December 2026: plans/172-no-centre-pop-ups.md).
    const boxLook = await inPage<string>(`JSON.stringify((() => { const box = document.querySelector("dialog[data-invite-hours]"); const tall = box.style.maxHeight; box.style.maxHeight = "200px"; const short = box.getBoundingClientRect(); box.style.maxHeight = tall; return { grey: getComputedStyle(box, "::backdrop").backgroundColor, top: Math.round(short.top), under: Math.round(innerHeight - short.bottom), wide: innerWidth }; })())`).then((text) => JSON.parse(text) as { grey: string; top: number; under: number; wide: number });
    // (Measured while made short for a moment: a box as tall as the screen stands at the top wherever it is put.)
    check("nothing behind the box is greyed out, and on a wide window it stands at the top of the screen, not in the middle", boxLook.grey === "rgba(0, 0, 0, 0)" && (boxLook.wide < 640 || (boxLook.top <= 24 && boxLook.under > boxLook.top + 100)), JSON.stringify(boxLook));
    let box = await boxNow();
    check('its title is "Invite Sam"', box?.title === INVITE_HOURS_WORDS.title(sam.name), box?.title);
    check('one line says what is missing: "To invite Sam, add 30 more minutes to your week."', box?.line === `To invite ${sam.name}, add 30 more minutes to your week.`, box?.line);
    check('the one button is "Save and invite Sam", and grey', box?.send === INVITE_HOURS_WORDS.send(sam.name) && box.grey === true, `${box?.send} grey ${box?.grey}`);
    check("the calendar's two grey lines are left out, and the line about members-only hours is there", box !== null && !box.grid.includes("Times are in your calendar's time zone") && !box.grid.includes(GRID_WORDS.how) && box.grid.includes(GRID_WORDS.membersNow));
    check('no "Save" of the hours page, and no "not saved" line', (await inPage<boolean>(`document.querySelector("dialog[data-invite-hours] [data-hours-save]") === null && document.querySelector("dialog[data-invite-hours] [data-hours-unsaved]") === null`)));
    await picture("1-box-opened");

    // She paints 15 minutes with the mouse: 1:00 to 1:15 PM on the first day she can change.
    const day = await firstDay();
    await inPage(`document.querySelector("dialog[data-invite-hours] [data-hours-window]").scrollTop = ${10 * HOUR}`);
    await pause(200);
    let column = await boxOf(`dialog[data-invite-hours] [data-hours-column="${day}"]`);
    await dragMouse(column.left + column.width / 2, column.top + 13 * HOUR + 2, column.top + 13.25 * HOUR);
    check("a drag on the calendar opens the box of new hours, for members only", (await there('[data-hours-box="new"]')) && (await inPage<boolean>(`document.querySelector('[data-hours-box] input[name="membersOnly"][value="1"]')?.checked === true`)));
    await press("[data-hours-done]");
    await gone("[data-hours-box]");
    box = await boxNow();
    check("the box is still open after the small box closed", box?.open === true);
    check('with 15 minutes painted the line counts down: "… add 15 more minutes …", and the button is still grey', box?.line === `To invite ${sam.name}, add 15 more minutes to your week.` && box.grey === true, `${box?.line} grey ${box?.grey}`);
    check("what she painted is drawn in the members' colour", await inPage<boolean>(`document.querySelector('dialog[data-invite-hours] [data-hours-block="780-795"]')?.hasAttribute("data-hours-members") === true`));
    check("nothing is saved yet, and nobody is invited", (await week()) === "1:540-660" && (await invitedOf(sam.id)) === 0, await week());

    // She drags its lower edge down to 1:30 PM: enough.
    column = await boxOf(`dialog[data-invite-hours] [data-hours-column="${day}"]`);
    const edge = await boxOf(`dialog[data-invite-hours] [data-hours-block="780-795"] [data-hours-handle="end"]`);
    await dragMouse(edge.left + edge.width / 2, edge.top + edge.height / 2, column.top + 13.5 * HOUR);
    check("dragging the block's edge opens its box", await there('[data-hours-box="change"]'));
    await press("[data-hours-done]");
    await gone("[data-hours-box]");
    box = await boxNow();
    check("with 30 minutes painted the line is gone and the button can be pressed", box?.line === "" && box.grey === false, `"${box?.line}" grey ${box?.grey}`);
    await picture("2-enough-painted");
    await press("[data-invite-hours-send]");
    check("a press saves and invites: the box goes, and the page says Sam is invited", (await gone("dialog[data-invite-hours]")) && (await there('[data-invite-after-call="invited"]')), await wordsOf("[data-invite-after-call]"));
    const weekdayOf = (await import("../src/lib/home/hours-draft")).weekdayOfDay(day);
    check("her new hours are saved, for members only", (await week()) === ["1:540-660", `${weekdayOf}:780-810m`].sort().join(), await week());
    check("and Sam has an open invitation", (await invitedOf(sam.id)) === 1);
    await picture("3-invited");

    // ----------------------------------------------------------------------
    // Since plans/164-we-talked.md each person has a page of their own, and the box opens there.
    console.log("\nThe page about one person: the same box, with the same line");
    const person = (id: string) => `[data-person="${id}"]`;
    await open(1280, `/contacts/${sam.id}`, person(sam.id));
    const samReads = await inPage<string>(`document.querySelector('${person(sam.id)}')?.textContent ?? ""`);
    await open(1280, `/contacts/${ben.id}`, person(ben.id));
    const listed = await inPage<{ ben: string; form: boolean }>(
      `({ ben: document.querySelector('${person(ben.id)} a[data-invite-hours-open]')?.getAttribute("href") ?? "", form: [...document.querySelectorAll('${person(ben.id)} button')].some((one) => one.textContent.trim() === ${JSON.stringify(CONTACTS_WORDS.invite(ben.name))}) })`,
    );
    check('Ben\'s "Invite" leads to the box, and Sam reads as invited', listed.ben === `/contacts/${ben.id}?hours=1` && !listed.form && samReads.includes(CONTACTS_WORDS.invitedBefore), listed.ben);
    await press(`${person(ben.id)} a[data-invite-hours-open]`);
    check("a press opens the box", (await there("dialog[data-invite-hours][open]")) && (await there("dialog[data-invite-hours] [data-hours-window]")));
    box = await boxNow();
    // Sam's invitation holds 10 hours, her week now gives 10: Ben needs another 10 hours a month, 2 and a half a week.
    check('for Ben: "Invite Ben", and "To invite Ben, add 2 more hours and 30 minutes to your week."', box?.title === INVITE_HOURS_WORDS.title(ben.name) && box.line === `To invite ${ben.name}, add 2 more hours and 30 minutes to your week.` && box.grey === true, `${box?.title} / ${box?.line}`);
    await picture("4-people-list-box");
    await press("[data-invite-hours-close]");
    check('"Close" closes the box, and the address is the page\'s own again', (await gone("dialog[data-invite-hours]")) && (await until(`location.pathname === "/contacts/${ben.id}" && location.search === ""`)));
    check("nothing was saved and Ben is not invited", (await week()) === ["1:540-660", `${weekdayOf}:780-810m`].sort().join() && (await invitedOf(ben.id)) === 0);

    // Again, and now with "Add hours", without dragging: 2:00 to 5:00 PM on that day.
    await press(`${person(ben.id)} a[data-invite-hours-open]`);
    await there("dialog[data-invite-hours] [data-hours-add]");
    await press("dialog[data-invite-hours] [data-hours-add]");
    await there('[data-hours-box="new"]');
    await fill('[data-hours-box] input[name="from"]', "14:00");
    await fill('[data-hours-box] input[name="to"]', "17:00");
    await press("[data-hours-done]");
    await gone("[data-hours-box]");
    box = await boxNow();
    check('"Add hours" works in the box too: with 3 hours added the button can be pressed', box?.line === "" && box.grey === false, `"${box?.line}" grey ${box?.grey}`);
    await press("[data-invite-hours-send]");
    check("a press saves and invites: the box goes, and Ben's page says he is invited", (await gone("dialog[data-invite-hours]")) && (await until(`(document.querySelector('${person(ben.id)}')?.textContent ?? "").includes(${JSON.stringify(CONTACTS_WORDS.invitedBefore)})`)));
    check("her hours are saved and Ben has an open invitation", (await week()).split(",").length === 3 && (await invitedOf(ben.id)) === 1, await week());

    // Her hours are saved and the invitation is then refused for another reason: the list says why, as the plain button does.
    await open(1280, `/contacts/${eve.id}?hours=1`, "dialog[data-invite-hours][open]");
    await there("dialog[data-invite-hours] [data-hours-add]");
    await press("dialog[data-invite-hours] [data-hours-add]");
    await there('[data-hours-box="new"]');
    await fill('[data-hours-box] input[name="from"]', "18:00");
    await fill('[data-hours-box] input[name="to"]', "20:00");
    await press("[data-hours-done]");
    await gone("[data-hours-box]");
    box = await boxNow();
    check("for Eve, who was invited three times already, the box opens and the button can be pressed once enough is added", box?.line === "" && box.grey === false, `"${box?.line}" grey ${box?.grey}`);
    await press("[data-invite-hours-send]");
    check("the invitation is refused after her hours were saved: the box goes and her page says why", (await gone("dialog[data-invite-hours]")) && (await until(`location.pathname === "/contacts/${eve.id}" && document.body.textContent.includes("times in the last 30 days")`)), await inPage<string>("location.href"));
    check("her hours are saved, and Eve is not invited", (await week()).split(",").length === 4 && (await week()).includes(":1080-1200m") && (await invitedOf(eve.id)) === 0, await week());
    // (Those two hours are taken out again, so that what follows starts from a week with no room.)
    await db.delete(schema.weeklyHours).where(and(eq(schema.weeklyHours.hostId, maya.id), eq(schema.weeklyHours.startMinute, 1080)));

    // The address names someone she cannot invite now (Sam is invited already), or nobody of hers: no box.
    await open(1280, `/contacts/${sam.id}?hours=1`, person(sam.id));
    check("the address with someone who is invited already draws no box", (await boxNow()) === null);
    await open(1280, `/contacts/${maya.id}?hours=1`, "body");
    check("nor with someone who is not on her list: that page is not found", (await boxNow()) === null && (await gone(person(maya.id))));
    // An address from before each person had a page still leads to the box.
    await chromeDo("Page.navigate", { url: `${BASE}/contacts?hours=${cory.id}` });
    check("the old address of the list leads on to the person's page, with the box", await until(`location.pathname === "/contacts/${cory.id}" && document.querySelector("dialog[data-invite-hours][open]") !== null`));

    // ----------------------------------------------------------------------
    console.log("\nOn a phone");
    await open(390, `/contacts/${cory.id}?hours=1`, "dialog[data-invite-hours][open]");
    await there("dialog[data-invite-hours] [data-hours-window]");
    const phone = await inPage<{ page: number; box: { left: number; top: number; width: number; height: number }; columns: string; inner: number }>(
      `(() => { const box = document.querySelector("dialog[data-invite-hours]").getBoundingClientRect(); return { page: document.documentElement.scrollWidth, box: { left: box.left, top: box.top, width: box.width, height: box.height }, columns: document.querySelector("dialog[data-invite-hours] [data-hours-days]").dataset.hoursColumns, inner: window.innerHeight }; })()`,
    );
    check("the address opens the box by itself, it fills the screen, and shows three days", phone.box.left === 0 && phone.box.top === 0 && phone.box.width === 390 && phone.box.height === phone.inner && phone.columns === "3", JSON.stringify(phone));
    check("and nothing is wider than the phone", phone.page <= 390 && (await inPage<boolean>(`document.querySelector("dialog[data-invite-hours]").scrollWidth <= 390`)), `${phone.page}`);
    await picture("5-phone");
    await press("[data-invite-hours-close]");
    await gone("dialog[data-invite-hours]");

    // ----------------------------------------------------------------------
    console.log("\nThe step the phone apps send");
    await setSwitches({ appMemberships: "on" });
    const list = (await asApp("/api/app/contacts", maya.jar)).json as AppContacts | null;
    const onList = (name: string) => list?.people?.find((one) => one.name === name);
    const coryOn = onList(cory.name);
    // Two invitations hold 20 hours; her week gives 5 and a half hours, 22 a month. A third needs 30 a month: 7 and a half hours a week.
    check("the list sends the button and, with it, what her week must hold", coryOn?.invite === CONTACTS_WORDS.invite(cory.name) && coryOn.inviteHours?.week === 450 && coryOn.inviteHours.name === cory.name, JSON.stringify(coryOn?.inviteHours));
    check("someone who is invited already is sent neither", onList(sam.name)?.invite === null && (onList(sam.name)?.inviteHours ?? null) === null);
    const afterCall = (await asApp(`/api/app/calls/${dana.callId}/results`, maya.jar)).json as AppResults | null;
    check("the screen after a call is sent the same with its button", afterCall?.invite?.kind === "invite" && afterCall.invite.hours?.week === 450 && afterCall.invite.hours.name === dana.name, JSON.stringify(afterCall?.invite));
    const coryStep = `/api/app/contacts/${coryOn?.key}/invite`;
    const before = await week();
    let reply = await asApp(coryStep, maya.jar, {});
    check("without hours the step is refused as before, in the old sentence", refusal(reply) === "not_valid" && sentence(reply).includes("no room for another member") && (await invitedOf(cory.id)) === 0, sentence(reply));
    reply = await asApp(coryStep, maya.jar, { hours: { remove: [], add: [{ weekday: 3, startMinute: 600, endMinute: 660, membersOnly: true }], dates: [] } });
    check("with too few hours the hours are saved and the invitation is refused, saying why", refusal(reply) === "not_valid" && sentence(reply).includes("no room for another member") && (await week()) !== before && (await week()).includes("3:600-660m") && (await invitedOf(cory.id)) === 0, `${refusal(reply)} ${sentence(reply)}`);
    reply = await asApp(coryStep, maya.jar, { hours: { remove: [], add: [{ weekday: 3, startMinute: 660, endMinute: 720, membersOnly: true }], dates: [] } });
    check("with enough hours they are saved and Cory is invited: the answer is the list, with its sentence", reply.status === 200 && (reply.json as AppContacts).said === CONTACTS_WORDS.invited && (await week()).includes("3:660-720m") && (await invitedOf(cory.id)) === 1, `${reply.status} ${sentence(reply)}`);
    const danaStep = `/api/app/calls/${dana.callId}/invite`;
    reply = await asApp(danaStep, maya.jar, { hours: "x" });
    check("hours that are no set of hours are refused, and nothing is written", refusal(reply) === "not_valid" && (await invitedOf(dana.id)) === 0, `${refusal(reply)} ${sentence(reply)}`);
    // Taking hours away so that her members no longer fit: one sentence, nothing saved.
    // (Sam joins for the sake of this check: a member who wants a next month is what a cut is asked about.)
    await db.update(schema.memberships).set({ status: "active", ownMinutes: 600, ownPricePer15Cents: 1500, since: now }).where(and(eq(schema.memberships.hostId, maya.id), eq(schema.memberships.customerId, sam.id)));
    const all = await db.select().from(schema.weeklyHours).where(eq(schema.weeklyHours.hostId, maya.id));
    const weekBefore = await week();
    reply = await asApp(danaStep, maya.jar, { hours: { remove: all.map((one) => one.id), add: [], dates: [] } });
    check("taking hours away so that her members no longer fit is one sentence, and nothing is saved", refusal(reply) === "not_valid" && sentence(reply) === INVITE_REFUSALS.tooLittle && (await week()) === weekBefore && (await invitedOf(dana.id)) === 0, `${refusal(reply)} ${sentence(reply)}`);
    // From the screen after a call: ten more hours on Friday, and Dana is invited.
    reply = await asApp(danaStep, maya.jar, { hours: { remove: [], add: [{ weekday: 5, startMinute: 0, endMinute: 600, membersOnly: false }], dates: [] } });
    check("from the screen after a call: her hours are saved and the call's customer is invited", reply.status === 200 && (reply.json as { notice?: string }).notice === CONTACTS_WORDS.invited && (await week()).includes("5:0-600") && (await invitedOf(dana.id)) === 1, `${reply.status} ${sentence(reply)}`);
  } finally {
    chrome.kill();
    if (!switchesBefore) await db.delete(schema.siteSwitches).where(eq(schema.siteSwitches.id, 1));
    else await db.insert(schema.siteSwitches).values(switchesBefore).onConflictDoUpdate({ target: schema.siteSwitches.id, set: switchesBefore });
    const ids = made.length ? made : ["-"];
    const links = (await db.select({ id: schema.memberships.id }).from(schema.memberships).where(inArray(schema.memberships.hostId, ids))).map((row) => row.id);
    if (links.length) {
      await db.delete(schema.membershipInvitations).where(inArray(schema.membershipInvitations.membershipId, links));
      await db.delete(schema.memberships).where(inArray(schema.memberships.id, links));
    }
    await db.delete(schema.membershipOffers).where(inArray(schema.membershipOffers.hostId, ids));
    await db.delete(schema.messages).where(inArray(schema.messages.userId, ids));
    await db.delete(schema.hostNotes).where(inArray(schema.hostNotes.hostId, ids));
    await db.delete(schema.bookings).where(or(inArray(schema.bookings.hostId, ids), inArray(schema.bookings.customerId, ids)));
    if (callIds.length) {
      await db.delete(schema.attendanceEvents).where(inArray(schema.attendanceEvents.callId, callIds));
      await db.delete(schema.calls).where(inArray(schema.calls.id, callIds));
    }
    await db.delete(schema.hostSettings).where(inArray(schema.hostSettings.userId, ids));
    await db.delete(schema.weeklyHours).where(inArray(schema.weeklyHours.hostId, ids));
    await db.delete(schema.dayHours).where(inArray(schema.dayHours.hostId, ids));
    await db.delete(schema.hostCalendars).where(inArray(schema.hostCalendars.userId, ids));
    await db.delete(schema.hostProfiles).where(inArray(schema.hostProfiles.userId, ids));
    await db.delete(schema.emailOutbox).where(like(schema.emailOutbox.to, `invitehours-${RUN}-%`));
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
