/**
 * Testing tool: a call on the website is not interrupted when new terms take effect in the middle of it
 * (plans/184-a-call-is-not-interrupted.md), as a real browser shows it. scripts/end-now-check.ts asks the server's
 * addresses; what took a host out of her call only happens in a browser: the frame around every page looks for
 * people asking her for a call, is told "please sign in" once she has terms to accept, and draws the page anew,
 * which for her is the terms' page.
 *
 * It opens the site in a hidden Chrome with a stand-in camera and microphone, steered over Chrome's own debugging
 * port, as a host who can use "Available now", and looks at exactly this:
 *
 *   1. On the call's page BEFORE she joins, terms to accept still bring the step that asks, by itself, and lead back
 *      to the call. (That is how she gets to accept before a call; it also shows that the frame really does this.)
 *   2. IN the call, signed out in another tab of the same browser: the page is drawn anew for whoever is there now,
 *      as always. (Only terms to accept leave a call's page standing.)
 *   3. IN the call, terms to accept change nothing: the frame is told "please sign in" and the page stays, she is
 *      still connected, and her screen still reads where the call stands.
 *   4. "End call now" works for her, and the next page is the step that asks, which leads on to the call's page.
 *
 * It makes its own two people (one real sign-up; the rest written straight to the database), needs the video
 * service the app is set up with and no Stripe, and removes what it made. It needs Google Chrome on this computer
 * (CHROME=/path/to/chrome otherwise).
 *
 * Usage: npx tsx scripts/call-stays-browser-check.ts            (the app on http://localhost:3000)
 *        npx tsx scripts/call-stays-browser-check.ts --app=http://localhost:3210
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
const PORT = 9300 + Math.floor(Math.random() * 600);
/** The frame looks for people asking every 15 seconds while she is off: two looks, and a little more. */
const TWO_LOOKS_MS = 34_000;

let failures = 0;
function check(label: string, ok: boolean, detail = "") {
  console.log(`${ok ? "  ok  " : " FAIL "} ${label}${detail ? `  (${detail})` : ""}`);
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
  const { removeTestsOf } = await import("../src/lib/connection/tests");
  if ((await send("/login").catch(() => 0)) !== 200) throw new Error(`The app is not running at ${BASE}. Start it first.`);
  const now = new Date();
  const made: string[] = [];
  const callIds: string[] = [];
  const profile = mkdtempSync(join(tmpdir(), "call-stays-browser-check-"));
  // A Chrome of its own, with its own empty profile: no login of anyone's browser is touched. Its camera and
  // microphone are Chrome's own stand-ins, handed over without a question: the call's page lets nobody join without them.
  const chrome = spawn(CHROME, ["--headless=new", `--remote-debugging-port=${PORT}`, `--user-data-dir=${profile}`, "--no-first-run", "--lang=en-US", "--use-fake-device-for-media-stream", "--use-fake-ui-for-media-stream", "--autoplay-policy=no-user-gesture-required", "about:blank"], { stdio: "ignore" });

  try {
    await db.delete(schema.rateLimit);
    // The host signs up the way the form does, and opens the link in the confirmation email.
    const hana = { name: `Hana Stays ${RUN}`, email: `callstays-${RUN}-hana@example.test`, jar: new Map() as Jar, id: "" };
    await send("/api/auth/sign-up/email", { body: { name: hana.name, email: hana.email, password: randomBytes(12).toString("base64url"), callbackURL: "/welcome" } });
    let link = "";
    for (let i = 0; i < 25 && !link; i++) {
      const found = await db.select().from(schema.emailOutbox).where(and(eq(schema.emailOutbox.to, hana.email), like(schema.emailOutbox.subject, "%Confirm your email%"))).orderBy(desc(schema.emailOutbox.createdAt));
      link = found[0]?.body.match(/https?:\/\/\S+/)?.[0] ?? "";
      if (!link) await pause(200);
    }
    if (!link) throw new Error(`No confirmation email for ${hana.email}`);
    await send(link, { jar: hana.jar });
    hana.id = (await db.select().from(schema.user).where(eq(schema.user.email, hana.email)))[0].id;
    made.push(hana.id);
    /** Her line holds the terms in effect, or names an older version: as from the midnight a new version starts. */
    const holds = (yes: boolean) => db.update(schema.user).set({ adultConfirmedAt: now, termsAcceptedAt: now, termsVersion: yes ? TERMS_VERSION : "an-older-version", timeZone: "America/New_York" }).where(eq(schema.user.id, hana.id));
    await holds(true);
    // A host who can use "Available now": an approved page with a price, payouts set up, a passed ID check, open hours.
    await db.insert(schema.hostProfiles).values({ userId: hana.id, handle: `cs${RUN}hana`, handleKey: `cs${RUN}hana`, displayName: "Hana Stays", pricePer15Cents: 2000, status: "approved", usConfirmedAt: now });
    await db.insert(schema.identityChecks).values({ userId: hana.id, stripeSessionId: `vs_callstays_${hana.id}`, status: "verified", adult: true, verifiedName: "Check Host", checkedAt: now });
    await db.insert(schema.hostSettings).values({ userId: hana.id, payoutsReady: true }).onConflictDoUpdate({ target: schema.hostSettings.userId, set: { payoutsReady: true } });
    await db.insert(schema.hostCalendars).values({ userId: hana.id, timeZone: "America/New_York", lengths: "15,30", noticeHours: 24, horizonWeeks: 2, breakMinutes: 5 }).onConflictDoNothing();
    await db.insert(schema.weeklyHours).values([1, 2, 3, 4, 5, 6, 7].map((weekday) => ({ hostId: hana.id, weekday, startMinute: 0, endMinute: 1440 })));
    const cory = `cs-${RUN}-cory`;
    await db.insert(schema.user).values({ id: cory, name: "Cory Stays", email: `callstays-${RUN}-cory@example.test`, emailVerified: true, adultConfirmedAt: now, termsAcceptedAt: now, termsVersion: TERMS_VERSION, timeZone: "America/New_York" });
    made.push(cory);
    // Their call began a minute ago and runs for half an hour. (Nothing to hold on a card: the call's own line has no price.)
    const startsAt = new Date(Math.floor((Date.now() - MINUTE) / 1000) * 1000);
    const endsAt = new Date(startsAt.getTime() + 30 * MINUTE);
    const [call] = await db.insert(schema.calls).values({ hostId: hana.id, customerId: cory, startsAt, endsAt, roomName: `callstays-${randomUUID()}` }).returning();
    callIds.push(call.id);
    await db.insert(schema.bookings).values({ hostId: hana.id, customerId: cory, startsAt, endsAt, lengthMinutes: 30, breakMinutes: 5, pricePer15Cents: 0, totalCents: 0, freeCancelMinutes: 0, note: "", stage: "accepted", requestKey: randomUUID(), requestedAt: now, decidedAt: now, callId: call.id });
    const callPath = `/calls/${call.id}`;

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
    const inPage = async <T>(expression: string) => ((await chromeDo("Runtime.evaluate", { expression, returnByValue: true, awaitPromise: true })).result as { value: T } | undefined)?.value as T;
    /** Waits until something is so: a quarter of a second between looks, so many seconds at most. */
    const until = async (test: () => Promise<boolean>, seconds = 20) => {
      for (let i = 0; i < seconds * 4; i++) {
        if (await test()) return true;
        await pause(250);
      }
      return false;
    };
    const where = () => inPage<string>("location.pathname + location.search");
    await chromeDo("Page.enable");
    await chromeDo("Network.enable");
    await chromeDo("Emulation.setDeviceMetricsOverride", { width: 1200, height: 900, deviceScaleFactor: 1, mobile: false });
    // Every page of this try writes down what the frame's look for people asking was answered with.
    await chromeDo("Page.addScriptToEvaluateOnNewDocument", {
      source: `window.__looks = []; { const real = window.fetch; window.fetch = async (...args) => { const answer = await real(...args); try { const to = String(args[0]?.url ?? args[0]); if (to.includes("/api/host/now")) window.__looks.push(answer.status); } catch {} return answer; }; }`,
    });
    for (const [name, value] of hana.jar) await chromeDo("Network.setCookie", { name, value, url: BASE });

    /** Her home page, drawn afresh, and from it to the call's page by its own link: as she gets there, with the frame kept. */
    const toCallFromHome = async () => {
      await chromeDo("Page.navigate", { url: `${BASE}/` });
      if (!(await until(async () => (await inPage<string | null>(`document.querySelector("[data-site-now]")?.getAttribute("data-site-now") ?? null`)) === "off"))) throw new Error('Her home page never showed "Available now" as something she can switch on.');
      await inPage(`(window.__samePage = true, document.querySelector('a[href="${callPath}"]').click())`);
      if (!(await until(async () => (await where()) === callPath && (await inPage<boolean>(`[...document.querySelectorAll("button")].some((b) => b.textContent.trim() === "Join call")`))))) throw new Error("The call's page with its camera check never came.");
    };
    const samePage = () => inPage<boolean>("window.__samePage === true");

    console.log("\n1. Before she joins: terms to accept bring the step that asks, by itself");
    await toCallFromHome();
    await holds(false);
    const asked = await until(async () => (await where()).startsWith("/welcome"), TWO_LOOKS_MS / 1000);
    check("the call's page gives way to the step that asks, without a press", asked, await where());
    check("which leads back to the call once she has accepted", (await where()) === `/welcome?next=${encodeURIComponent(callPath)}`, await where());
    await holds(true);

    /** From her home page into the call: "Join call", and then connected. */
    const joinCall = async () => {
      await toCallFromHome();
      const canJoin = await until(() => inPage<boolean>(`(() => { const b = [...document.querySelectorAll("button")].find((b) => b.textContent.trim() === "Join call"); return Boolean(b) && !b.disabled; })()`), 30);
      if (!canJoin) throw new Error(`"Join call" never became pressable: ${await inPage<string>(`document.querySelector("[role=alert]")?.textContent ?? "no reason shown"`)}`);
      await inPage(`[...document.querySelectorAll("button")].find((b) => b.textContent.trim() === "Join call").click()`);
      if (!(await until(inCall, 40))) throw new Error(`She never got into the call: ${await inPage<string>(`document.body.innerText.replace(/\\s+/g, " ").slice(0, 200)`)}`);
    };
    // (The red button of the call's own bar is there with the call's screen, and can be pressed only while she is connected.)
    const inCall = () => inPage<boolean>(`(() => { const b = document.querySelector(".lk-disconnect-button"); return b !== null && !b.disabled; })()`);

    console.log("\n2. In the call, signed out in another tab: the page is drawn anew, as always");
    await holds(true);
    await joinCall();
    check("she is in the call", (await where()) === callPath && (await samePage()));
    await inPage("window.__looks = []");
    await chromeDo("Network.clearBrowserCookies");
    const leftCall = await until(async () => !(await where()).startsWith("/calls/"), TWO_LOOKS_MS / 1000);
    check("the call's page gives way to the page for whoever is there now", leftCall, await where());
    for (const [name, value] of hana.jar) await chromeDo("Network.setCookie", { name, value, url: BASE });

    console.log("\n3. In the call, terms to accept: nothing changes");
    await joinCall();
    check("she is in the call, on the page she came to from her home page", (await where()) === callPath && (await samePage()));
    await inPage("window.__looks = []");
    await holds(false);
    await pause(TWO_LOOKS_MS);
    const looks = await inPage<number[]>("window.__looks");
    check('meanwhile the frame looked for people asking and was told "please sign in"', looks.length > 0 && looks.every((status) => status === 401), JSON.stringify(looks));
    check("the page is still the call's, not drawn anew", (await where()) === callPath && (await samePage()), await where());
    check("and she is still in the call", await inCall());
    const live = await inPage<{ status: number; safetyEnded: unknown }>(`fetch("/api/calls/${call.id}/live", { cache: "no-store" }).then(async (r) => ({ status: r.status, safetyEnded: (await r.json()).safetyEnded }))`);
    check("her screen still reads where the call stands", live.status === 200 && live.safetyEnded === false, JSON.stringify(live));

    console.log('\n4. "End call now", and the question at the next page');
    await inPage(`document.querySelector(".lk-disconnect-button").click()`);
    if (!(await until(() => inPage<boolean>(`document.querySelector(".call-leave-choices [data-end]") !== null`)))) throw new Error("The red button's two choices never came.");
    await inPage(`document.querySelector(".call-leave-choices [data-end]").click()`);
    const led = await until(async () => (await where()).startsWith("/welcome"), 30);
    check("the call is ended for both, by her", led && (await db.select().from(schema.calls).where(eq(schema.calls.id, call.id)))[0].safetyEndedBy === hana.id, await where());
    check("and only now comes the step that asks, which leads on to the call's own page", (await where()) === `/welcome?next=${encodeURIComponent(`${callPath}/results`)}`, await where());
  } finally {
    chrome.kill();
    const ids = made.length ? made : ["-"];
    if (callIds.length) {
      await db.delete(schema.attendanceEvents).where(inArray(schema.attendanceEvents.callId, callIds));
      await db.delete(schema.qualityNotes).where(inArray(schema.qualityNotes.callId, callIds));
    }
    await db.delete(schema.busyEntries).where(inArray(schema.busyEntries.userId, ids));
    await db.delete(schema.bookings).where(or(inArray(schema.bookings.hostId, ids), inArray(schema.bookings.customerId, ids)));
    if (callIds.length) await db.delete(schema.payments).where(inArray(schema.payments.callId, callIds));
    if (callIds.length) await db.delete(schema.calls).where(inArray(schema.calls.id, callIds));
    await db.delete(schema.weeklyHours).where(inArray(schema.weeklyHours.hostId, ids));
    await db.delete(schema.hostCalendars).where(inArray(schema.hostCalendars.userId, ids));
    await db.delete(schema.hostSettings).where(inArray(schema.hostSettings.userId, ids));
    await db.delete(schema.hostProfiles).where(inArray(schema.hostProfiles.userId, ids));
    await db.delete(schema.identityChecks).where(inArray(schema.identityChecks.userId, ids));
    await db.delete(schema.emailOutbox).where(like(schema.emailOutbox.to, `callstays-${RUN}-%`));
    // (The call's page tries her connection by itself when the call is this close.)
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
