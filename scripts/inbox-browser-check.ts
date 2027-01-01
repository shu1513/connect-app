/**
 * The Messages bubble in the top bar and the split screen, in a real browser
 * (plans/202-messages-bubble-and-split-screen.md): on a wide screen and on a phone.
 *
 * It makes its own people in a private database whose name ends in "_check", and removes them at the end.
 * It needs the website running against that same database, and Google Chrome.
 *
 * Usage: DATABASE_URL=postgres://…/influencer_app_inbox_check npx tsx scripts/inbox-browser-check.ts --app=http://localhost:3000 [--out=/a/folder/for/pictures]
 */
import { config } from "dotenv";
config({ path: ".env.local", quiet: true });

import { spawn } from "node:child_process";
import { randomBytes, randomUUID } from "node:crypto";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { and, desc, eq, inArray, like, or, sql } from "drizzle-orm";
import { TERMS_VERSION } from "../src/lib/terms";
import { requireLocalDatabase } from "./local-only";

const arg = (name: string) => process.argv.find((one) => one.startsWith(`--${name}=`))?.slice(name.length + 3);
const BASE = (arg("app") ?? "").replace(/\/$/, "");
const OUT = arg("out") ?? "";
const CHROME = process.env.CHROME ?? "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";
const RUN = randomUUID().slice(0, 8);
const PORT = 9300 + Math.floor(Math.random() * 600);
const ZONE = "America/New_York";
const WIDE = { width: 1280, height: 800 };
const PHONE = { width: 375, height: 700 };

let failures = 0;
function check(label: string, ok: boolean, detail = "") {
  console.log(`${ok ? "  ok  " : " FAIL "} ${label}${detail ? `  (${detail})` : ""}`);
  if (!ok) failures++;
}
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


async function main() {
  if (!BASE) throw new Error("Give --app=, the address of the running website.");
  requireLocalDatabase();
  const database = new URL(process.env.DATABASE_URL ?? "").pathname.slice(1);
  if (!database.endsWith("_check")) throw new Error(`Only a database whose name ends in "_check", not "${database}".`);
  const { db, schema } = await import("../src/db");
  const [{ name: connected }] = (await db.execute(sql`select current_database() as name`)) as unknown as { name: string }[];
  if (connected !== database || !connected.endsWith("_check")) throw new Error(`Connected to "${connected}", not to "${database}". Nothing was touched.`);
  if ((await send("/login").catch(() => 0)) !== 200) throw new Error(`The app is not running at ${BASE}.`);
  const { unreadCount } = await import("../src/lib/messages/messages");
  const { topBar } = await import("../src/lib/conversations/read");

  const profile = mkdtempSync(join(tmpdir(), "inbox-check-"));
  const chrome = spawn(CHROME, ["--headless=new", `--remote-debugging-port=${PORT}`, `--user-data-dir=${profile}`, "--no-first-run", "--lang=en-US", "about:blank"], { stdio: "ignore" });
  if (OUT) mkdirSync(OUT, { recursive: true });
  const mine = like(schema.user.email, `inbox-${RUN}-%`);

  try {
    await db.delete(schema.rateLimit);
    const now = new Date();
    /** Someone who signed up through the website's own door, with a session of their own. */
    const person = async (name: string) => {
      const email = `inbox-${RUN}-${name.split(" ")[0].toLowerCase()}@example.test`;
      const jar: Jar = new Map();
      await send("/api/auth/sign-up/email", { body: { name, email, password: randomBytes(12).toString("base64url"), callbackURL: "/welcome" } });
      let link = "";
      for (let i = 0; i < 25 && !link; i++) {
        const found = await db.select().from(schema.emailOutbox).where(and(eq(schema.emailOutbox.to, email), like(schema.emailOutbox.subject, "%Confirm your email%"))).orderBy(desc(schema.emailOutbox.createdAt));
        link = found[0]?.body.match(/https?:\/\/\S+/)?.[0] ?? "";
        if (!link) await pause(200);
      }
      if (!link) throw new Error("No confirmation email.");
      await send(link, { jar });
      await db.update(schema.user).set({ adultConfirmedAt: now, termsAcceptedAt: now, termsVersion: TERMS_VERSION, timeZone: ZONE }).where(eq(schema.user.email, email));
      return { id: (await db.select().from(schema.user).where(eq(schema.user.email, email)))[0].id, jar, name };
    };
    const adrianPerson = await person("Adrian Cole");
    const nora = await person("Nora Stone");
    const adrian = adrianPerson.id;

    let target: { webSocketDebuggerUrl: string } | null = null;
    for (let i = 0; i < 50 && !target; i++) {
      target = await fetch(`http://127.0.0.1:${PORT}/json/new?about:blank`, { method: "PUT" }).then((reply) => reply.json() as Promise<{ webSocketDebuggerUrl: string }>).catch(() => null);
      if (!target) await pause(200);
    }
    if (!target) throw new Error("Chrome did not start.");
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
          reject(new Error(`Chrome did not answer "${method}" within 60 seconds.`));
        }, 60_000);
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
    

    const size = (width: number, height: number, mobile: boolean) => chromeDo("Emulation.setDeviceMetricsOverride", { width, height, deviceScaleFactor: 2, mobile });
    const hideBadge = () => inPage(`(() => { const style = document.createElement("style"); style.textContent = "nextjs-portal { display: none !important; }"; document.head.append(style); })()`);
    const waitFor = async (what: string, ready: string) => {
      for (let i = 0; i < 240; i++) {
        await pause(250);
        if (await inPage<boolean>(`!!(document.readyState === "complete" && (${ready}))`)) {
          await hideBadge();
          await pause(900);
          return;
        }
      }
      throw new Error(`Never ready: ${what}. The page says: ${(await inPage<string>("document.body.innerText")).slice(0, 300)}`);
    };
    const open = async (path: string, ready: string) => {
      await chromeDo("Page.navigate", { url: `${BASE}${path}` });
      await waitFor(path, ready);
    };
    const shoot = async (name: string) => {
      const shot = (await chromeDo("Page.captureScreenshot", { format: "png" })) as { data: string };
      writeFileSync(join(OUT, `${name}.png`), Buffer.from(shot.data, "base64"));
      console.log(`saved ${join(OUT, `${name}.png`)}`);
    };
    const has = (selector: string) => `document.querySelector(${JSON.stringify(selector)})`;

    const signIn = async (who: { jar: Jar }) => {
      await chromeDo("Network.clearBrowserCookies");
      for (const [name, value] of who.jar) await chromeDo("Network.setCookie", { name, value, url: BASE });
    };
    /** Within 2.5 seconds: before the page's own look for new messages, every 5 seconds, could have drawn it again. */
    const atOnce = (what: () => Promise<boolean>) => until(what, 10);
    const until = async (what: () => Promise<boolean>, tries = 40) => {
      for (let i = 0; i < tries; i++) {
        if (await what()) return true;
        await pause(250);
      }
      return false;
    };
    /** The number on the bubble: "none" with no bubble, "0" with a bubble and no number. */
    const number = () => inPage<string>(`(() => { const link = document.querySelector("[data-messages-link]"); if (!link) return "none"; const drawn = link.querySelector("span")?.innerText.trim() ?? ""; return link.getAttribute("data-unread") === (drawn || "0") ? (drawn || "0") : "differs"; })()`);
    const bold = () => inPage<number>(`document.querySelectorAll('[data-conversation="new"]').length`);
    const lineNames = () => inPage<string>(`[...document.querySelectorAll("[data-conversations] a")].map((a) => a.querySelector("span span span").innerText.trim() + (a.getAttribute("data-conversation") === "new" ? "*" : "")).join(" | ")`);
    const drawn = (selector: string) => inPage<boolean>(`(() => { const piece = document.querySelector(${JSON.stringify(selector)}); if (!piece) return false; const box = piece.getBoundingClientRect(); return box.width > 0 && box.height > 0; })()`);
    const press = (selector: string) => inPage(`document.querySelector(${JSON.stringify(selector)}).click()`);
    const path = () => inPage<string>("location.pathname + location.search");
    const wordsOf = () => inPage<string>("document.body.innerText");
    const notWider = () => inPage<boolean>("document.documentElement.scrollWidth <= window.innerWidth + 1");

    const MINUTE = 60_000;
    const ago = (minutes: number) => new Date(Math.floor((Date.now() - minutes * MINUTE) / 1000) * 1000);
    // Three hosts he has talked with: a finished call each, both in it from start to end, so writing is open.
    const host = async (name: string) => {
      const id = `inbox-${RUN}-${name.split(" ")[0].toLowerCase()}`;
      const handle = `${name.split(" ")[0].toLowerCase()}${RUN}`;
      await db.insert(schema.user).values({ id, name, email: `inbox-${RUN}-${handle}@example.test`, emailVerified: true, adultConfirmedAt: now, termsAcceptedAt: now, termsVersion: TERMS_VERSION, timeZone: ZONE });
      await db.insert(schema.hostProfiles).values({ userId: id, handle, handleKey: handle, displayName: name, about: "", pricePer15Cents: 2500, status: "approved", usConfirmedAt: now });
      await db.insert(schema.hostSettings).values({ userId: id, payoutsReady: true, freeCancelMinutes: 1440 }).onConflictDoNothing();
      const startsAt = ago(4 * 24 * 60);
      const endsAt = new Date(startsAt.getTime() + 30 * MINUTE);
      const [call] = await db.insert(schema.calls).values({ hostId: id, customerId: adrian, startsAt, endsAt, roomName: `inbox-${randomUUID()}`, closedAt: endsAt }).returning();
      await db.insert(schema.bookings).values({ hostId: id, customerId: adrian, startsAt, endsAt, lengthMinutes: 30, breakMinutes: 5, pricePer15Cents: 2500, totalCents: 5000, freeCancelMinutes: 1440, stage: "accepted", requestKey: randomUUID(), requestedAt: startsAt, decidedAt: startsAt, callId: call.id });
      await db.insert(schema.payments).values({ callId: call.id, coversFrom: startsAt, coversUntil: endsAt, pricePer15Cents: 2500, bookedCents: 5000, feePercentBps: 490, feeFixedCents: 30, feeForeignCardBps: 150, status: "closed_uncharged" });
      for (const identity of [id, adrian]) {
        const event = (type: string, providerTime: Date) => ({ provider: "livekit", providerEventId: `EV_${randomUUID()}`, callId: call.id, type, roomSessionId: `RM_inbox_${RUN}_${handle}`, participantIdentity: identity, participantSessionId: `PA_${call.id.slice(0, 8)}_${identity.slice(-6)}`, providerTime, payload: "{}" });
        await db.insert(schema.attendanceEvents).values([event("participant_joined", startsAt), event("participant_left", endsAt)]);
      }
      return id;
    };
    const talk = async (hostId: string, lines: [who: "host" | "me", minutesAgo: number, words: string][], shown: number) => {
      const [row] = await db.insert(schema.conversations).values({ hostId, customerId: adrian, lastNumber: lines.length, lastMessageAt: ago(lines[lines.length - 1][1]), customerShownNumber: shown, hostShownNumber: lines.length }).returning();
      await db.insert(schema.conversationMessages).values(lines.map(([who, minutesAgo, words], i) => ({ conversationId: row.id, number: i + 1, senderId: who === "me" ? adrian : hostId, body: words, sendKey: randomUUID(), createdAt: ago(minutesAgo) })));
      return row.id;
    };

    const maya = await host("Maya Chen");
    const leo = await host("Leo Park");
    const priya = await host("Priya Nair");
    const mayaLines: [who: "host" | "me", minutesAgo: number, words: string][] = [
      ["me", 2 * 24 * 60, "Thanks for the call, Maya! Could we look at my sourdough starter next time?"],
      ["host", 26 * 60, "Happy to. Bring it to the call and we will go through it step by step."],
      ["me", 25 * 60, "Great. Is Tuesday evening OK for you?"],
      ["host", 4, "Tuesday evening works for me. I opened 7 PM for you."],
    ];
    const mayaTalk = await talk(maya, mayaLines, 3);
    const leoTalk = await talk(leo, [["me", 3 * 24 * 60, "Here is the link to my portfolio."], ["host", 28 * 60, "Good talking today. Send me the deck when it is ready."]], 2);
    const priyaTalk = await talk(priya, [["host", 6 * 24 * 60, "Try the breathing exercise twice a day this week."], ["me", 5 * 24 * 60, "Thank you, that helped a lot!"]], 2);
    const SECRET = "sourdough starter";

    // ----------------------------------------------------------------------
    console.log("1. Someone with no message at all");
    await size(WIDE.width, WIDE.height, false);
    await signIn(nora);
    await open("/following", has("[data-find-link]"));
    check("she has no speech bubble in the top bar, and the magnifying glass is there", (await number()) === "none" && (await drawn("[data-find-link]")));
    await open("/messages", has("[data-no-messages]"));
    check('her Messages page says "You have no messages." and has no two sides', (await wordsOf()).includes("You have no messages.") && !(await drawn("[data-inbox-thread]")) && !(await drawn("[data-conversations]")));

    // ----------------------------------------------------------------------
    console.log("\n2. A wide screen: the bubble, the list, the right side");
    await db.insert(schema.messages).values({ userId: adrian, subject: "Maya Chen accepted your request", body: "Your 30-minute call with Maya Chen is booked for Jan 5, 7:00 PM EST.", key: `inbox-${RUN}-accepted`, createdAt: ago(90) });
    await signIn(adrianPerson);
    await open("/following", has("[data-messages-link]"));
    const order = await inPage<string>(`[...document.querySelectorAll("[data-site-header] [data-messages-link], [data-site-header] [data-find-link]")].map((piece) => piece.hasAttribute("data-messages-link") ? "bubble" : "glass").join(",")`);
    const places = await inPage<{ bubble: number; glass: number }>(`({ bubble: document.querySelector("[data-messages-link]").getBoundingClientRect().left, glass: document.querySelector("[data-find-link]").getBoundingClientRect().left })`);
    check("the bubble stands before the magnifying glass, and the bar has no word \"Messages\"", order === "bubble,glass" && places.bubble < places.glass && !(await inPage<boolean>(`[...document.querySelectorAll("[data-site-header] nav a")].some((a) => a.getAttribute("href") === "/messages")`)), `${order}; ${Math.round(places.bubble)} and ${Math.round(places.glass)}`);
    check('a screen reader hears "Messages (2)" on it', (await inPage<string>(`document.querySelector("[data-messages-link]").getAttribute("aria-label")`)) === "Messages (2)");
    await press("[data-messages-link]");
    await until(async () => (await path()) === "/messages" && (await inPage<number>(`document.querySelectorAll("[data-conversations] a").length`)) === 4);
    await pause(700);
    check("a press on it opens the list: newest first, the unread ones in bold", (await lineNames()) === "Maya Chen* | Creator Blvd* | Leo Park | Priya Nair", await lineNames());
    const looks = await inPage<{ weight: number; dot: boolean; label: number }[]>(`[...document.querySelectorAll("[data-conversations] a")].map((a) => ({ weight: Number(getComputedStyle(a.querySelector("span span span")).fontWeight), dot: [...a.querySelectorAll("span[aria-hidden]")].some((dot) => dot.getBoundingClientRect().width >= 8 && getComputedStyle(dot).backgroundColor !== "rgba(0, 0, 0, 0)"), label: [...a.querySelectorAll("span")].filter((piece) => piece.children.length === 0 && piece.innerText.trim() === "New" && piece.getBoundingClientRect().width > 1).length }))`);
    check('an unread line is drawn in bold with a dot, a read one in regular letters with none, and no "New" label is drawn on either', looks.length === 4 && looks[0].weight >= 700 && looks[1].weight >= 700 && looks[2].weight <= 500 && looks[3].weight <= 500 && looks[0].dot && looks[1].dot && !looks[2].dot && !looks[3].dot && looks.every((one) => one.label === 0), JSON.stringify(looks));
    check("the number on the bubble is the number of bold lines: 2", (await number()) === "2" && (await bold()) === 2, `${await number()} and ${await bold()}`);
    const firstLine = await inPage<string>(`document.querySelector('[data-conversations] a[href="/conversations/${mayaTalk}"]').innerText.replace(/\\s+/g, " ").trim()`);
    const lastLine = await inPage<string>(`document.querySelector('[data-conversations] a[href="/conversations/${priyaTalk}"]').innerText.replace(/\\s+/g, " ").trim()`);
    // (Each line's words begin with the letter in the round picture.)
    check("a line shows the name, the short time, and the first words of the latest message", /^M Maya Chen \d{1,2}:\d\d [AP]M Tuesday evening works for me\. I opened 7 PM for you\. New$/.test(firstLine), firstLine);
    check('a line whose latest message is the reader\'s own begins "Me: ", with the day for an older one', /^P Priya Nair [A-Z][a-z]{2} \d{1,2} Me: Thank you, that helped a lot!$/.test(lastLine), lastLine);
    check("the list is on the left, and the right side is empty, with no words", (await drawn("[data-inbox-list]")) && (await drawn("[data-nothing-chosen]")) && (await inPage<string>(`document.querySelector("[data-inbox-thread]").innerText.trim()`)) === "");
    await pause(2500);
    await open("/messages", has("[data-conversations]"));
    check("opening the list alone has read nothing: still 2, and the notice is still unread", (await number()) === "2" && (await unreadCount(adrian)) === 1, `${await number()}; ${await unreadCount(adrian)} unread`);
    if (OUT) await shoot("computer-1-the-list");

    // ----------------------------------------------------------------------
    console.log("\n3. Opening a conversation");
    await inPage("window.__samePage = true");
    await press(`[data-conversations] a[href="/conversations/${mayaTalk}"]`);
    await until(async () => (await path()) === `/conversations/${mayaTalk}` && (await drawn("[data-composer]")));
    const dropped = await atOnce(async () => (await number()) === "1");
    check("the number goes from 2 to 1 by itself, with no other page opened", dropped && (await inPage<boolean>("window.__samePage === true")), await number());
    check("her line is no longer bold, and is the chosen one; the number is still the number of bold lines", (await lineNames()) === "Maya Chen | Creator Blvd* | Leo Park | Priya Nair" && (await inPage<string>(`document.querySelector('[data-conversations] [aria-current="page"]')?.getAttribute("href") ?? ""`)) === `/conversations/${mayaTalk}` && (await bold()) === 1, await lineNames());
    check("the list stays on the left and the conversation is on the right, under her name", (await drawn("[data-inbox-list]")) && (await inPage<string>(`document.querySelector("[data-thread-head] h2").innerText`)) === "Maya Chen" && (await inPage<boolean>(`document.querySelector("[data-inbox-list]").getBoundingClientRect().right <= document.querySelector("[data-inbox-thread]").getBoundingClientRect().left + 1`)));
    const sides = await inPage<string>(`[...document.querySelectorAll("[data-conversation-messages] li")].map((li) => { const box = li.getBoundingClientRect(); const all = li.parentElement.getBoundingClientRect(); return li.dataset.from + ":" + (Math.abs(all.right - box.right) < 2 ? "right" : Math.abs(box.left - all.left) < 2 ? "left" : "?"); }).join(",")`);
    check("the messages are bubbles: the reader's own on the right, hers on the left, with Report under hers only", sides === "me:right,them:left,me:right,them:left" && (await inPage<number>(`document.querySelectorAll("[data-report-message]").length`)) === 2, sides);
    check("the box to write in is open at the bottom, with Send beside it", (await inPage<string>(`document.querySelector("[data-composer]").getAttribute("data-composer")`)) === "open" && (await inPage<boolean>(`(() => { const box = document.querySelector("[data-composer] textarea").getBoundingClientRect(); const send = document.querySelector("[data-composer] button").getBoundingClientRect(); const list = document.querySelector("[data-conversation-messages]").getBoundingClientRect(); return send.left >= box.right - 1 && box.top >= list.bottom - 1 && document.querySelector("[data-composer] button").innerText.trim() === "Send"; })()`)));
    if (OUT) await shoot("computer-2-a-conversation-open");

    // What is typed stays through the page's own look for new messages, and does not follow into another conversation.
    await inPage(`(() => { const box = document.querySelector("[data-composer] textarea"); box.focus(); })()`);
    await chromeDo("Input.insertText", { text: "See you on Tuesday" });
    // Maya writes meanwhile, a long message: the page's own look for new messages draws it, which proves the page was drawn again.
    const LONG = `Before I forget: ${"bring the starter, a clean jar and a spoon. ".repeat(12)}That is all.`;
    await db.insert(schema.conversationMessages).values({ conversationId: mayaTalk, number: 5, senderId: maya, body: LONG, sendKey: randomUUID(), createdAt: ago(0) });
    await db.update(schema.conversations).set({ lastNumber: 5, lastMessageAt: ago(0) }).where(eq(schema.conversations.id, mayaTalk));
    const arrived = await until(async () => (await inPage<number>(`document.querySelectorAll("[data-conversation-messages] li").length`)) === 5, 40);
    check("a message that arrives is drawn by itself, and what was typed is still in the box", arrived && (await inPage<string>(`document.querySelector("[data-composer] textarea").value`)) === "See you on Tuesday");
    check("a long message that arrives while he is at the end comes into view whole", await inPage<boolean>(`(() => { const box = document.querySelector("[data-thread-scroll]"); return box.scrollHeight - box.scrollTop - box.clientHeight < 4 && box.scrollHeight > box.clientHeight; })()`));
    await press(`[data-conversations] a[href="/conversations/${leoTalk}"]`);
    await until(async () => (await path()) === `/conversations/${leoTalk}` && (await inPage<string>(`document.querySelector("[data-thread-head] h2")?.innerText ?? ""`)) === "Leo Park");
    check("in another conversation the box is empty", (await inPage<string>(`document.querySelector("[data-composer] textarea").value`)) === "");
    await press(`[data-conversations] a[href="/conversations/${mayaTalk}"]`);
    await until(async () => (await path()) === `/conversations/${mayaTalk}` && (await inPage<string>(`document.querySelector("[data-thread-head] h2")?.innerText ?? ""`)) === "Maya Chen");
    await inPage(`document.querySelector("[data-composer] textarea").focus()`);
    await chromeDo("Input.insertText", { text: "See you on Tuesday" });
    await press("[data-composer] button");
    const sentIt = await until(async () => (await inPage<number>(`document.querySelectorAll("[data-conversation-messages] li").length`)) === 6);
    check("Send writes the message as a bubble of the reader's own, and empties the box", sentIt && (await inPage<string>(`document.querySelector("[data-conversation-messages] li:last-child").dataset.from + ":" + document.querySelector("[data-conversation-messages] li:last-child p").innerText`)) === "me:See you on Tuesday" && (await until(async () => (await inPage<string>(`document.querySelector("[data-composer] textarea").value`)) === "")));
    check('her line in the list now begins "Me: See you on Tuesday"', await until(async () => (await inPage<string>(`document.querySelector('[data-conversations] a[href="/conversations/${mayaTalk}"]').innerText`)).includes("Me: See you on Tuesday")));
    check("the newest message is in view", await inPage<boolean>(`(() => { const box = document.querySelector("[data-thread-scroll]"); return box.scrollHeight - box.scrollTop - box.clientHeight < 4; })()`));

    // ----------------------------------------------------------------------
    console.log("\n4. Creator Blvd's own line");
    await inPage("window.__samePage = true");
    await press('[data-conversations] a[data-inbox-line="app"]');
    await until(async () => (await path()) === "/messages?with=app" && (await drawn("[data-messages]")));
    const cleared = await atOnce(async () => (await number()) === "0");
    check("its notices open on the right, with no box to write in", (await inPage<string>(`document.querySelector("[data-thread-head] h2").innerText`)) === "Creator Blvd" && (await wordsOf()).includes("Your 30-minute call with Maya Chen is booked") && !(await drawn("[data-composer]")));
    check("the number is gone by itself, the bubble stays, and no line is bold", cleared && (await inPage<boolean>("window.__samePage === true")) && (await bold()) === 0 && (await unreadCount(adrian)) === 0 && (await inPage<string>(`document.querySelector("[data-messages-link]").getAttribute("aria-label")`)) === "Messages", `${await number()}; ${await bold()} bold`);
    check('no "New" label is drawn anywhere', !(await inPage<boolean>(`[...document.querySelectorAll("main *")].some((piece) => piece.children.length === 0 && piece.innerText?.trim() === "New" && piece.getBoundingClientRect().width > 1)`)));
    if (OUT) await shoot("computer-3-creator-blvd-open");

    // ----------------------------------------------------------------------
    console.log("\n5. Blocked, removed, and more notices than a page shows");
    // Leo writes once more and then blocks Adrian: the line is unread, can be opened and read, and then counts no more.
    await db.insert(schema.conversationMessages).values({ conversationId: leoTalk, number: 3, senderId: leo, body: "One last thing before I go.", sendKey: randomUUID(), createdAt: ago(1) });
    await db.update(schema.conversations).set({ lastNumber: 3, lastMessageAt: ago(1) }).where(eq(schema.conversations.id, leoTalk));
    // He is typing to Leo when Leo blocks him: the box closes under him, and his words are still there to copy.
    await open(`/conversations/${leoTalk}`, has('[data-composer="open"]'));
    await inPage(`document.querySelector("[data-composer] textarea").focus()`);
    await chromeDo("Input.insertText", { text: "Wait, one more question" });
    await db.insert(schema.blocks).values({ blockerId: leo, blockedId: adrian });
    const closedUnder = await until(async () => (await inPage<string>(`document.querySelector("[data-composer]")?.getAttribute("data-composer") ?? ""`)) === "kept", 40);
    check("when a conversation closes while he types, his words stay in the box, which has no Send any more", closedUnder && (await inPage<string>(`document.querySelector("[data-composer] textarea").value`)) === "Wait, one more question" && (await inPage<number>(`document.querySelectorAll("[data-composer] button").length`)) === 0);
    // (That page showed him Leo's new message, so it is made unread again for the next check.)
    await db.update(schema.conversations).set({ customerShownNumber: 2 }).where(eq(schema.conversations.id, leoTalk));
    await open("/messages", has("[data-conversations]"));
    check("a conversation with someone who blocked him is still a line, unread, and counted", (await lineNames()).includes("Leo Park*") && (await bold()) === 1 && (await number()) === "1", `${await lineNames()}; ${await number()}`);
    await press(`[data-conversations] a[href="/conversations/${leoTalk}"]`);
    await until(async () => (await path()) === `/conversations/${leoTalk}`);
    check("it opens and can be read, has no box, and the number is gone", (await atOnce(async () => (await number()) === "0")) && (await wordsOf()).includes("One last thing before I go.") && !(await drawn('[data-composer="open"]')), await number());
    // Priya's latest message is removed: her line shows the one before, with that one's day.
    await db.delete(schema.conversationMessages).where(and(eq(schema.conversationMessages.conversationId, priyaTalk), eq(schema.conversationMessages.number, 2)));
    await open("/messages", has("[data-conversations]"));
    const afterRemoval = await inPage<string>(`document.querySelector('[data-conversations] a[href="/conversations/${priyaTalk}"]').innerText.replace(/\\s+/g, " ").trim()`);
    check("when the latest message of a conversation was removed, the line shows the one before it, never the removed words", afterRemoval.includes("Try the breathing exercise twice a day this week.") && !(await wordsOf()).includes("Thank you, that helped a lot!"), afterRemoval);
    // 60 unread notices, 10 more than a page shows: opening the line reads them all, so nothing is left that no page could clear.
    await db.insert(schema.messages).values(Array.from({ length: 60 }, (_, i) => ({ userId: adrian, subject: `Notice ${i + 1}`, body: "A notice.", key: `inbox-${RUN}-many-${i}`, createdAt: ago(30) })));
    await open("/messages", has("[data-conversations]"));
    check("60 unread notices count as one line and one in the number", (await number()) === "1" && (await bold()) === 1 && (await topBar(adrian)).unread === 1, await number());
    await press('[data-conversations] a[data-inbox-line="app"]');
    check("opening the line reads all 60, also the 10 the page does not show: no number is left", (await until(async () => (await number()) === "0")) && (await unreadCount(adrian)) === 0 && (await inPage<number>(`document.querySelectorAll("[data-messages] > li").length`)) === 50, `${await number()}; ${await unreadCount(adrian)} unread`);

    // ----------------------------------------------------------------------
    console.log("\n6. Someone else");
    await db.insert(schema.messages).values({ userId: nora.id, subject: "Welcome", body: "Your page is ready.", key: `inbox-${RUN}-nora`, createdAt: ago(20) });
    await signIn(nora);
    await open("/messages", has("[data-messages]"));
    const noras = await wordsOf();
    check("someone whose only line is Creator Blvd sees its notices at once, and has a bubble now", noras.includes("Your page is ready.") && (await path()) === "/messages" && (await number()) !== "none");
    check("nothing of Adrian's conversations is on her page: no name, no words", !noras.includes("Maya Chen") && !noras.includes(SECRET) && !noras.includes("Tuesday") && (await inPage<number>(`document.querySelectorAll("[data-conversations] a").length`)) === 1);
    check("his conversation is \"not found\" for her", (await send(`/conversations/${mayaTalk}`, { jar: nora.jar })) === 404);
    check("her number is gone once the notices were on her screen", (await until(async () => (await number()) === "0")) && (await unreadCount(nora.id)) === 0);

    // ----------------------------------------------------------------------
    console.log("\n7. A phone");
    await size(PHONE.width, PHONE.height, true);
    await open("/messages", has("[data-messages]"));
    check("with only Creator Blvd's line, a phone shows the notices with no arrow back", (await drawn("[data-messages]")) && !(await drawn("[data-back-to-list]")) && !(await drawn("[data-inbox-list]")) && (await notWider()));
    // Adrian again, with something unread: Maya answers.
    await db.insert(schema.conversationMessages).values({ conversationId: mayaTalk, number: 7, senderId: maya, body: "See you then!", sendKey: randomUUID(), createdAt: ago(0) });
    await db.update(schema.conversations).set({ lastNumber: 7, lastMessageAt: ago(0) }).where(eq(schema.conversations.id, mayaTalk));
    await signIn(adrianPerson);
    await open("/calls", has("[data-messages-link]"));
    // As the eye meets them, from the left: the styles put the bubble and the glass before "Menu".
    const bar = await inPage<{ words: string; top: number; bottom: number; left: number }[]>(`[...document.querySelectorAll("[data-site-header] a, [data-site-header] summary")].filter((piece) => { const box = piece.getBoundingClientRect(); return box.width > 0 && box.height > 0; }).map((piece) => { const box = piece.getBoundingClientRect(); return { words: piece.hasAttribute("data-messages-link") ? "bubble" : piece.hasAttribute("data-find-link") ? "glass" : piece.innerText.trim(), top: box.top, bottom: box.bottom, left: box.left }; }).sort((a, b) => a.left - b.left)`);
    check('the bar is one line: the name, the bubble, the glass, "Menu" with no number', bar.map((piece) => piece.words).join(" | ") === "Creator Blvd | bubble | glass | Menu" && bar.every((piece) => piece.top < bar[0].bottom && piece.bottom > bar[0].top) && (await notWider()), bar.map((piece) => piece.words).join(" | "));
    check("the bubble carries the number 1 and is at least 44 pixels each way", (await number()) === "1" && (await inPage<boolean>(`(() => { const box = document.querySelector("[data-messages-link]").getBoundingClientRect(); return box.width >= 44 && box.height >= 44; })()`)));
    await press("[data-site-menu] summary");
    check('"Menu" has no "Messages" in it', !(await inPage<boolean>(`[...document.querySelectorAll("[data-site-header] nav a")].some((a) => a.getAttribute("href") === "/messages")`)));
    await press("[data-messages-link]");
    await until(async () => (await path()) === "/messages" && (await drawn("[data-conversations]")));
    await pause(600);
    check("the list fills the screen: no right side, nothing wider than the phone", (await drawn("[data-inbox-list]")) && !(await drawn("[data-inbox-thread]")) && (await notWider()) && (await lineNames()).startsWith("Maya Chen* | "), await lineNames());
    check("each line is at least 44 pixels tall", await inPage<boolean>(`[...document.querySelectorAll("[data-conversations] a")].every((a) => a.getBoundingClientRect().height >= 44)`));
    if (OUT) await shoot("phone-1-the-list");
    await press(`[data-conversations] a[href="/conversations/${mayaTalk}"]`);
    await until(async () => (await path()) === `/conversations/${mayaTalk}` && (await drawn("[data-composer]")));
    check("a press on a line opens the conversation full screen: no list, an arrow back, the number gone", !(await drawn("[data-inbox-list]")) && (await drawn("[data-back-to-list]")) && (await until(async () => (await number()) === "0")) && (await notWider()));
    check("the box to write in is inside the screen, and the newest message is in view", await inPage<boolean>(`(() => { const box = document.querySelector("[data-composer] textarea").getBoundingClientRect(); const scroll = document.querySelector("[data-thread-scroll]"); return box.bottom <= window.innerHeight && box.top > 0 && scroll.scrollHeight - scroll.scrollTop - scroll.clientHeight < 4; })()`));
    if (OUT) await shoot("phone-2-a-conversation-open");
    await press("[data-back-to-list]");
    check("the arrow leads back to the list", (await until(async () => (await path()) === "/messages" && (await drawn("[data-inbox-list]")))) && !(await drawn("[data-inbox-thread]")));
    await press('[data-conversations] a[data-inbox-line="app"]');
    await until(async () => (await path()) === "/messages?with=app" && (await drawn("[data-messages]")));
    check("Creator Blvd's line opens its notices full screen, with an arrow back", (await drawn("[data-back-to-list]")) && !(await drawn("[data-inbox-list]")) && (await notWider()));
    if (OUT) await shoot("phone-3-creator-blvd-open");
    socket.close();
  } finally {
    chrome.kill();
    await pause(300);
    try {
      rmSync(profile, { recursive: true, force: true });
    } catch {
      // Chrome may still be writing there; the folder is a temporary one.
    }
    // Everything this run made, in the order the tables allow.
    const people = (await db.select({ id: schema.user.id, email: schema.user.email }).from(schema.user).where(mine));
    const ids = people.map((one) => one.id);
    if (ids.length > 0) {
      const talks = (await db.select({ id: schema.conversations.id }).from(schema.conversations).where(or(inArray(schema.conversations.hostId, ids), inArray(schema.conversations.customerId, ids)))).map((one) => one.id);
      if (talks.length > 0) await db.delete(schema.conversationMessages).where(inArray(schema.conversationMessages.conversationId, talks));
      if (talks.length > 0) await db.delete(schema.conversations).where(inArray(schema.conversations.id, talks));
      await db.delete(schema.blocks).where(or(inArray(schema.blocks.blockerId, ids), inArray(schema.blocks.blockedId, ids)));
      await db.delete(schema.messages).where(inArray(schema.messages.userId, ids));
      const calls = (await db.select({ id: schema.calls.id }).from(schema.calls).where(inArray(schema.calls.hostId, ids))).map((one) => one.id);
      if (calls.length > 0) {
        await db.delete(schema.attendanceEvents).where(inArray(schema.attendanceEvents.callId, calls));
        await db.delete(schema.payments).where(inArray(schema.payments.callId, calls));
        await db.delete(schema.bookings).where(inArray(schema.bookings.hostId, ids));
        await db.delete(schema.calls).where(inArray(schema.calls.id, calls));
      }
      await db.delete(schema.hostSettings).where(inArray(schema.hostSettings.userId, ids));
      await db.delete(schema.hostProfiles).where(inArray(schema.hostProfiles.userId, ids));
      await db.delete(schema.emailOutbox).where(inArray(schema.emailOutbox.to, people.map((one) => one.email)));
      await db.delete(schema.session).where(inArray(schema.session.userId, ids));
      await db.delete(schema.account).where(inArray(schema.account.userId, ids));
      await db.delete(schema.user).where(inArray(schema.user.id, ids)).catch((error: unknown) => console.log(`(The test people stay in "${database}": ${error instanceof Error ? error.message.slice(0, 120) : "they could not be removed"})`));
    }
  }
  console.log(failures === 0 ? "\nAll checks passed." : `\n${failures} check(s) FAILED.`);
}

main().then(
  () => process.exit(failures === 0 ? 0 : 1),
  (error) => {
    console.error(error instanceof Error ? error.message : error);
    process.exit(1);
  },
);
