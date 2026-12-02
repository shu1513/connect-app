/**
 * Testing tool: "Share your link" as a real browser runs it (plans/74-share-your-link.md). The button's rule has
 * tests of its own (src/lib/share-link.test.ts); this tool opens the two pages the button stands on, the home page
 * and the hosting settings page, in a hidden Chrome steered over Chrome's own debugging port, presses the button
 * and looks at what happened:
 *
 *   - the button says "Share your link", the tip about bios is under it, and no "Copy your link" is left;
 *   - where the browser offers no share menu, a press copies the full address and says "Link copied. Paste it in
 *     your bio.", which goes away again;
 *   - where it offers one, the menu gets the full address and nothing else, and nothing is copied or said;
 *   - a share menu that ends with "AbortError" (the host closed it, or there was nowhere to share): nothing is
 *     copied, nothing is said;
 *   - sharing that fails another way: the link is copied;
 *   - copying refused: the full address is written out beside the button;
 *   - a host whose page is hidden has no button and no tip;
 *   - the Google note's "Copy link" (plans/73) still only copies, although a share menu is there.
 *
 * The share menu and the clipboard are stand-ins that the tool puts into the page before each press, and they
 * write down what they were handed. So it does not matter what the Chrome on this computer offers by itself:
 * sharing is switched off in the page for the copy checks, and no real menu ever opens. A real share menu on a
 * real phone is a look by hand.
 *
 * It makes one host (a real sign-up; the profile written straight to the database), needs no Stripe, and removes
 * what it made and nothing else: the counters that slow down repeated sign-ups are left alone, so more than ten
 * sign-ups from this computer within an hour make it stop before it starts. It needs Google Chrome on this
 * computer (CHROME=/path/to/chrome otherwise). The last check needs the app to run with Google's keys (any made-up
 * values): the tool looks at the ordinary sign-up page to see whether it does, and leaves the check out if not.
 *
 * Usage: npx tsx scripts/share-link-check.ts                              (the app on http://localhost:3000)
 *        npx tsx scripts/share-link-check.ts --app=http://localhost:3274
 */
import { config } from "dotenv";
config({ path: ".env.local", quiet: true });

import { spawn } from "node:child_process";
import { randomBytes, randomUUID } from "node:crypto";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { and, desc, eq, inArray, like } from "drizzle-orm";
import { TERMS_VERSION } from "../src/lib/terms";
import { requireLocalDatabase } from "./local-only";

const BASE = process.argv.find((arg) => arg.startsWith("--app="))?.slice("--app=".length).replace(/\/$/, "") ?? "http://localhost:3000";
const CHROME = process.env.CHROME ?? "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";
const RUN = randomUUID().slice(0, 8);
const PORT = 9300 + Math.floor(Math.random() * 600);

// The words as the plan states them, spelled out here and not read from the app's code.
const BUTTON = "Share your link";
const COPIED = "Link copied. Paste it in your bio.";
const NOT_COPIED = "Could not copy. Your link:";
const TIP = "For your Instagram, TikTok or Linktree bio, copy your link and paste it there.";
/** For how long "Link copied…" stays (choice D). */
const COPIED_MS = 4000;
const INSTAGRAM = "Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 Instagram 356.0.0.31.90 (iPhone15,2; iOS 18_1; en_US; en; scale=3.00; 1179x2556; 664279115)";

let failures = 0;
function check(label: string, ok: boolean, detail: unknown = "") {
  const shown = typeof detail === "string" ? detail : JSON.stringify(detail);
  console.log(`${ok ? "  ok  " : " FAIL "} ${label}${!ok && shown ? `  (${shown.slice(0, 500)})` : ""}`);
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

/** What the share menu does in the page: not there, takes the link, ends with "AbortError", or fails another way. */
type Sharing = "none" | "takes" | "closed" | "fails";

/**
 * Puts the stand-ins into the page: a share menu (or none at all, whatever this Chrome offers by itself) and a
 * clipboard. Each writes down what it was handed, in `window.__shared` and `window.__copied`.
 */
const standIns = (sharing: Sharing, copying: "takes" | "refuses") => {
  const failed = (name: string) => `Promise.reject(new DOMException("stand-in", "${name}"))`;
  const answer = sharing === "takes" ? "Promise.resolve()" : failed(sharing === "closed" ? "AbortError" : "NotAllowedError");
  const share = sharing === "none" ? "undefined" : `(data) => { window.__shared.push(data); return ${answer}; }`;
  return `(() => {
    window.__shared = [];
    window.__copied = [];
    Object.defineProperty(navigator, "share", { configurable: true, value: ${share} });
    Object.defineProperty(navigator, "clipboard", { configurable: true, value: { writeText: (text) => { window.__copied.push(text); return ${copying === "takes" ? "Promise.resolve()" : failed("NotAllowedError")}; } } });
    return true;
  })()`;
};

async function main() {
  requireLocalDatabase();
  const { db, schema } = await import("../src/db");
  const { removeTestsOf } = await import("../src/lib/connection/tests");
  if ((await send("/login").catch(() => 0)) !== 200) throw new Error(`The app is not running at ${BASE}. Start it first.`);
  const now = new Date();
  const made: string[] = [];
  const profile = mkdtempSync(join(tmpdir(), "share-link-check-"));
  // A Chrome of its own, with its own empty profile: no login of anyone's browser is touched.
  const chrome = spawn(CHROME, ["--headless=new", `--remote-debugging-port=${PORT}`, `--user-data-dir=${profile}`, "--no-first-run", "--lang=en-US", "about:blank"], { stdio: "ignore" });

  try {
    // Maya signs up the way the form does, and opens the link in the confirmation email.
    const maya = { name: `Maya Share ${RUN}`, email: `sharelink-${RUN}-maya@example.test`, handle: `sl${RUN}maya`, jar: new Map() as Jar, id: "" };
    const signedUp = await send("/api/auth/sign-up/email", { body: { name: maya.name, email: maya.email, password: randomBytes(12).toString("base64url"), callbackURL: "/welcome" } });
    if (signedUp === 429) throw new Error("The sign-up was refused: more than ten sign-ups came from this computer within an hour. This tool does not clear that counter. Try again later.");
    // Noted for removal at once: should the confirmation email not come, her account still goes.
    const [signed] = await db.select().from(schema.user).where(eq(schema.user.email, maya.email));
    if (!signed) throw new Error(`The sign-up of ${maya.email} made no account (status ${signedUp}).`);
    maya.id = signed.id;
    made.push(maya.id);
    let link = "";
    for (let i = 0; i < 25 && !link; i++) {
      const found = await db.select().from(schema.emailOutbox).where(and(eq(schema.emailOutbox.to, maya.email), like(schema.emailOutbox.subject, "%Confirm your email%"))).orderBy(desc(schema.emailOutbox.createdAt));
      link = found[0]?.body.match(/https?:\/\/\S+/)?.[0] ?? "";
      if (!link) await pause(200);
    }
    if (!link) throw new Error(`No confirmation email for ${maya.email}`);
    await send(link, { jar: maya.jar });
    await db.update(schema.user).set({ adultConfirmedAt: now, termsAcceptedAt: now, termsVersion: TERMS_VERSION, timeZone: "America/New_York" }).where(eq(schema.user.id, maya.id));
    await db.insert(schema.hostProfiles).values({ userId: maya.id, handle: maya.handle, handleKey: maya.handle, displayName: "Maya Display", pricePer15Cents: 0, status: "approved", usConfirmedAt: now });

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
    /**
     * Opens a page so many pixels wide, and waits until the thing asked for is there and the page's own code has
     * taken it over: a button pressed before that does nothing. (React writes a field of its own onto every piece
     * of the page it has taken over.) The page before is marked, so it is never taken for the new one.
     */
    const open = async (path: string, waitFor: string, width = 1280) => {
      await inPage("window.__before = true");
      await chromeDo("Emulation.setDeviceMetricsOverride", { width, height: 1600, deviceScaleFactor: 1, mobile: width < 500 });
      await chromeDo("Page.navigate", { url: `${BASE}${path}` });
      for (let i = 0; i < 80; i++) {
        await pause(250);
        const ready = await inPage<boolean>(`(() => { if (window.__before || document.readyState !== "complete") return false; const found = document.querySelector(${JSON.stringify(waitFor)}); return !!found && Object.keys(found).some((key) => key.startsWith("__reactProps$")); })()`);
        if (ready === true) return;
      }
      throw new Error(`"${waitFor}" never became ready on ${path}.`);
    };
    /** What the stand-ins were handed, and what stands beside the button. */
    const seen = async () => JSON.parse(await inPage<string>(`JSON.stringify({ shared: window.__shared, copied: window.__copied, said: document.querySelector("[data-share-link-said]").textContent.replace(/\\s+/g, " ").trim() })`)) as { shared: unknown[]; copied: string[]; said: string };
    /** Opens the page afresh, puts the stand-ins in, presses "Share your link" once, and says what happened. */
    const press = async (path: string, sharing: Sharing, copying: "takes" | "refuses" = "takes") => {
      await open(path, "[data-share-link]");
      await inPage(standIns(sharing, copying));
      await inPage(`document.querySelector("[data-share-link]").click()`);
      await pause(600);
      return seen();
    };
    await chromeDo("Page.enable");
    await chromeDo("Network.enable");
    for (const [name, value] of maya.jar) await chromeDo("Network.setCookie", { name, value, url: BASE });

    // ----------------------------------------------------------------------
    console.log("\n1. The button and the tip, on the hosting settings page and on the home page");
    await open("/host", "[data-share-link]");
    // Her address as the settings page writes it out. It is the site's public address, which need not be the one
    // this tool was started with (plans/70, choice N2), so it is read from the page and not put together here.
    const address = (await inPage<string>(`[...document.querySelectorAll("a")].map((a) => a.getAttribute("href") ?? "").find((href) => /^https?:\\/\\/[^/]+\\/h\\/${maya.handle}$/.test(href)) ?? ""`)) ?? "";
    check("the settings page writes her address out in full, as a link", address !== "", address);
    /** The button, the tip under it, and no "Copy your link" anywhere on the page that is open. */
    const looks = () =>
      inPage<string>(`JSON.stringify((() => {
        const button = document.querySelector("[data-share-link]");
        const tip = document.querySelector("[data-share-link-tip]");
        return {
          button: button?.textContent.trim(),
          tip: tip?.textContent.trim(),
          under: !!button && !!tip && !!(button.compareDocumentPosition(tip) & Node.DOCUMENT_POSITION_FOLLOWING) && tip.getBoundingClientRect().top >= button.getBoundingClientRect().bottom - 4,
          old: document.querySelectorAll("[data-copy-link]").length + [...document.querySelectorAll("button")].filter((b) => b.textContent.includes("Copy your link")).length,
          fits: !!button && !!tip && Math.max(button.getBoundingClientRect().right, tip.getBoundingClientRect().right) <= window.innerWidth + 1,
        };
      })())`).then((text) => JSON.parse(text) as { button?: string; tip?: string; under: boolean; old: number; fits: boolean });
    for (const [path, name] of [["/host", "the settings page"], ["/", "the home page"]] as const) {
      await open(path, "[data-share-link]");
      const wide = await looks();
      check(`${name}: the button says "${BUTTON}", the tip is under it, and no "Copy your link" is left`, wide.button === BUTTON && wide.tip === TIP && wide.under && wide.old === 0, wide);
      await open(path, "[data-share-link]", 390);
      const narrow = await looks();
      check(`${name}, phone-sized: the same, and neither the button nor the tip runs off the screen`, narrow.button === BUTTON && narrow.tip === TIP && narrow.under && narrow.fits, narrow);
    }

    // ----------------------------------------------------------------------
    for (const [path, name] of [["/host", "the settings page"], ["/", "the home page"]] as const) {
      console.log(`\n${path === "/host" ? 2 : 3}. A press on ${name}`);
      const copied = await press(path, "none");
      check("no share menu: the full address is copied, and it says so", copied.copied.length === 1 && copied.copied[0] === address && copied.said === COPIED, copied);
      await pause(COPIED_MS + 600);
      check("and the sentence goes away again", (await seen()).said === "", await seen());

      const shared = await press(path, "takes");
      check("a share menu: it gets the full address and nothing else; nothing is copied and nothing is said", JSON.stringify(shared.shared) === JSON.stringify([{ url: address }]) && shared.copied.length === 0 && shared.said === "", shared);

      const closed = await press(path, "closed");
      check('the share menu ends with "AbortError": nothing is copied and nothing is said', closed.shared.length === 1 && closed.copied.length === 0 && closed.said === "", closed);

      const failed = await press(path, "fails");
      check("sharing fails another way: the full address is copied, and it says so", failed.shared.length === 1 && failed.copied.length === 1 && failed.copied[0] === address && failed.said === COPIED, failed);

      const refused = await press(path, "none", "refuses");
      check("copying refused: the full address is written out beside the button", refused.said === `${NOT_COPIED} ${address}`, refused);
      const both = await press(path, "fails", "refuses");
      check("sharing fails and copying is refused: the same", both.shared.length === 1 && both.said === `${NOT_COPIED} ${address}`, both);
    }

    // ----------------------------------------------------------------------
    console.log("\n4. A host whose page is hidden has no button and no tip");
    await db.update(schema.hostProfiles).set({ hidden: true }).where(eq(schema.hostProfiles.userId, maya.id));
    for (const [path, name] of [["/host", "the settings page"], ["/", "the home page"]] as const) {
      await open(path, "h1");
      check(name, (await count("[data-share-link]")) === 0 && (await count("[data-share-link-tip]")) === 0);
    }

    // ----------------------------------------------------------------------
    console.log('\n5. The Google note\'s "Copy link" only copies (plans/73)');
    // Signed out. First as an ordinary browser: "Continue with Google" there says that the app has Google's keys.
    // Only its absence leaves the check out; a note without its button is a failure, not a reason to skip.
    await chromeDo("Network.clearBrowserCookies");
    await open("/signup", "h1", 390);
    const google = await inPage<boolean>(`[...document.querySelectorAll("button")].some((b) => b.textContent.trim() === "Continue with Google")`);
    if (!google) {
      console.log("  --   left out: this app runs without Google's keys (the ordinary sign-up page has no \"Continue with Google\"), so there is no note. Start it with GOOGLE_CLIENT_ID=made-up GOOGLE_CLIENT_SECRET=made-up to run this check.");
    } else {
      // Named as Instagram's built-in browser, the same page must show the note with its button.
      await chromeDo("Network.setUserAgentOverride", { userAgent: INSTAGRAM });
      await open("/signup", "h1", 390);
      const there = (await count("[data-google-note] [data-copy-link]")) === 1;
      check('named as Instagram, the sign-up page shows the note with "Copy link" in it', there && (await inPage<string>(`document.querySelector("[data-copy-link]")?.textContent.trim() ?? ""`)) === "Copy link");
      // Without the button there is nothing to press: the line above has already failed.
      if (there) {
        await open("/signup", "[data-copy-link]", 390);
        await inPage(standIns("takes", "takes"));
        await inPage(`document.querySelector("[data-copy-link]").click()`);
        await pause(600);
        const note = JSON.parse(await inPage<string>(`JSON.stringify({ shared: window.__shared, copied: window.__copied, here: location.href, button: document.querySelector("[data-copy-link]").textContent.trim() })`)) as { shared: unknown[]; copied: string[]; here: string; button: string };
        check('a press copies the address of the page and says "Copied"; the share menu, although there, is not opened', note.shared.length === 0 && note.copied.length === 1 && note.copied[0] === note.here && note.button === "Copied", note);
      }
    }
    socket.close();
  } finally {
    chrome.kill();
    // Only what this tool made: the one person, her profile and her emails, and what the pages wrote for her when
    // she opened them. The settings page makes her line of host settings, and the home page her day of suggested
    // hosts. Her logins go with her account.
    const ids = made.length ? made : ["-"];
    await db.delete(schema.suggestionShows).where(inArray(schema.suggestionShows.viewerId, ids));
    await db.delete(schema.suggestionDays).where(inArray(schema.suggestionDays.viewerId, ids));
    await db.delete(schema.hostSettings).where(inArray(schema.hostSettings.userId, ids));
    await db.delete(schema.hostProfiles).where(inArray(schema.hostProfiles.userId, ids));
    await db.delete(schema.emailOutbox).where(like(schema.emailOutbox.to, `sharelink-${RUN}-%`));
    await removeTestsOf(ids);
    await db.delete(schema.user).where(inArray(schema.user.id, ids));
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
