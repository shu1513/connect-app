/**
 * Testing tool: "Share your link" as a real browser runs it (plans/87-share-menu.md; first plans/74-share-your-link.md).
 * The button's words and rule have tests of their own (src/lib/share-link.test.ts); this tool opens the two pages
 * the button stands on, the home page and the hosting settings page, in a hidden Chrome steered over Chrome's own
 * debugging port, presses the button, chooses a line of the menu and looks at what happened:
 *
 *   - the button says "Share your link", no line about bios is under it (the founder took it away on 7 December
 *     2026), and no "Copy your link" is left;
 *   - a press opens Connect's own menu, a short list right by the button, with the page around it not dimmed, and
 *     neither shares nor copies; on a computer the menu has no "More…", although the browser has a share menu;
 *   - "Copy link" copies the full address and says "Link copied. Paste it in your bio.", which goes away again;
 *   - X and Facebook are links to that service's own address for writing a post, with her address in it, opened
 *     apart from this page; nothing is copied;
 *   - Instagram, TikTok and Linktree copy the address, lead to that service, and a sentence that says where to
 *     paste stays beside the button;
 *   - copying refused: the full address is written out beside the button;
 *   - a click beside the menu, the Escape key, and moving the page close the menu, and nothing is copied;
 *   - on a phone whose browser has a share menu the menu has "More…": that menu gets the full address and nothing
 *     else; ended with "AbortError", nothing happens; failed another way, the link is copied;
 *   - a host whose page is hidden has no button;
 *   - the Google note's "Copy link" (plans/73) still only copies, although a share menu is there.
 *
 * The share menu, the clipboard, "is this a phone" and the following of a link to another site are stand-ins that
 * the tool puts into the page before each press, and they write down what they were handed. So it does not matter
 * what the Chrome on this computer offers by itself, no real menu ever opens, and nothing is asked of Instagram,
 * TikTok, X, Facebook or Linktree. A real share menu on a real phone, and the real new tabs, are a look by hand.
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
const TIP = "copy your link and paste it there";
/** The second line of the menu (plans/165-found-by-google-and-ai.md, rule 21): what it copies, before the address, and what it then says. */
const SENTENCE = "Book a one-on-one video call with me: ";
const COPIED_SENTENCE = "Copied. Paste it under a video or in a post.";
/** The menu's lines, in order (YouTube and the sentence since plans/165, rule 20). */
const LINES = "copy sentence youtube instagram tiktok x facebook linktree";
/** The four services that take no link: where their line leads, and the sentence that stays beside the button. */
const PASTE_PLACES = [
  ["youtube", "https://studio.youtube.com/", "Link copied. In YouTube Studio, open Customization, then Profile, add a link, paste it and press Publish."],
  ["instagram", "https://www.instagram.com/accounts/edit/", "Link copied. In the Instagram app, open Edit profile, then Links, and paste it."],
  ["tiktok", "https://www.tiktok.com/profile", "Link copied. In TikTok, open Edit profile and paste it under Website, or in your bio."],
  ["linktree", "https://linktr.ee/admin", "Link copied. In Linktree, press Add and paste it."],
] as const;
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
 * Puts the stand-ins into the page: a share menu (or none at all, whatever this Chrome offers by itself), a
 * clipboard, and the answer to "is a finger the main way of pointing". Each writes down what it was handed, in
 * `window.__shared` and `window.__copied`. A line of the menu that is a link to another site is not followed:
 * where it leads, and how it would be opened, is written down in `window.__opened`.
 */
const standIns = (sharing: Sharing, copying: "takes" | "refuses", phone: boolean) => {
  const failed = (name: string) => `Promise.reject(new DOMException("stand-in", "${name}"))`;
  const answer = sharing === "takes" ? "Promise.resolve()" : failed(sharing === "closed" ? "AbortError" : "NotAllowedError");
  const share = sharing === "none" ? "undefined" : `(data) => { window.__shared.push(data); return ${answer}; }`;
  return `(() => {
    window.__shared = [];
    window.__copied = [];
    window.__opened = [];
    Object.defineProperty(navigator, "share", { configurable: true, value: ${share} });
    Object.defineProperty(navigator, "clipboard", { configurable: true, value: { writeText: (text) => { window.__copied.push(text); return ${copying === "takes" ? "Promise.resolve()" : failed("NotAllowedError")}; } } });
    const real = window.matchMedia.bind(window);
    window.matchMedia = (query) => (query === "(pointer: coarse)" ? { matches: ${phone} } : real(query));
    // After the page's own code has had the click: a line whose press the page stopped leads nowhere, and is not written down.
    document.addEventListener("click", (event) => {
      const link = event.target.closest("a[data-share-choice]");
      if (!link || event.defaultPrevented) return;
      event.preventDefault();
      window.__opened.push({ href: link.href, target: link.target, rel: link.rel });
    });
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
    const maya = { name: `Maya Share ${RUN}`, email: `sharelink-${RUN}-maya@example.test`, handle: `sl${RUN}${"mw".repeat(10)}`, jar: new Map() as Jar, id: "" };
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
    const open = async (path: string, waitFor: string, width = 1280, height = 1600) => {
      await inPage("window.__before = true");
      await chromeDo("Emulation.setDeviceMetricsOverride", { width, height, deviceScaleFactor: 1, mobile: width < 500 });
      await chromeDo("Page.navigate", { url: `${BASE}${path}` });
      for (let i = 0; i < 80; i++) {
        await pause(250);
        const ready = await inPage<boolean>(`(() => { if (window.__before || document.readyState !== "complete") return false; const found = document.querySelector(${JSON.stringify(waitFor)}); return !!found && Object.keys(found).some((key) => key.startsWith("__reactProps$")); })()`);
        if (ready === true) return;
      }
      throw new Error(`"${waitFor}" never became ready on ${path}.`);
    };
    type Seen = { shared: unknown[]; copied: string[]; opened: { href: string; target: string; rel: string }[]; said: string; menu: number; lines: string[]; words: string; focus: string; fits: boolean; by: boolean; under: boolean; covers: boolean; cut: boolean; dimmed: string; scrolled: number };
    /** What the stand-ins were handed, what stands beside the button, and the menu: open or not, its lines, its words, where the keyboard stands, and whether it lies wholly on the screen. */
    const seen = async () =>
      JSON.parse(
        await inPage<string>(`JSON.stringify((() => {
          const menu = document.querySelector("dialog[data-share-menu][open]");
          const box = menu?.getBoundingClientRect();
          const on = document.activeElement;
          return {
            shared: window.__shared,
            copied: window.__copied,
            opened: window.__opened,
            said: document.querySelector("[data-share-link-said]").textContent.replace(/\\s+/g, " ").trim(),
            menu: document.querySelectorAll("dialog[data-share-menu]").length,
            lines: menu ? [...menu.querySelectorAll("[data-share-choice]")].map((one) => one.dataset.shareChoice) : [],
            words: menu ? menu.innerText.replace(/\\s+/g, " ").trim() : "",
            focus: on?.dataset?.shareChoice ?? (on?.hasAttribute("data-share-link") ? "the button" : on?.tagName ?? ""),
            // On the screen, and nothing in it wider than it is (her handle is the longest there is, in wide letters: 30 of "mw").
            fits: !!box && box.left >= 0 && box.top >= 0 && box.right <= window.innerWidth + 1 && box.bottom <= window.innerHeight + 1 && [...menu.querySelectorAll("*")].every((one) => one.getBoundingClientRect().right <= box.right + 1 && one.getBoundingClientRect().left >= box.left - 1),
            // Right by the button: just under it or just over it, and not beside it.
            by: !!box && (() => { const button = document.querySelector("[data-share-link]").getBoundingClientRect(); const gap = Math.min(Math.abs(box.top - button.bottom), Math.abs(button.top - box.bottom)); return gap <= 12 && box.left <= button.right && box.right >= button.left; })(),
            // Just under the button, its left edge on the button's, or as near to that as the screen's right edge lets it be.
            under: !!box && (() => { const button = document.querySelector("[data-share-link]").getBoundingClientRect(); return Math.abs(box.top - button.bottom - 8) <= 1 && Math.abs(box.left - Math.max(8, Math.min(button.left, window.innerWidth - box.width - 8))) <= 1; })(),
            // Lying over its own button; and cut short, so that its lines scroll.
            covers: !!box && (() => { const button = document.querySelector("[data-share-link]").getBoundingClientRect(); return box.top < button.bottom && box.bottom > button.top && box.left < button.right && box.right > button.left; })(),
            cut: !!menu && menu.scrollHeight > menu.clientHeight + 1,
            dimmed: menu ? getComputedStyle(menu, "::backdrop").backgroundColor : "",
            scrolled: window.scrollY,
          };
        })())`),
      ) as Seen;
    /** Opens the page afresh, puts the stand-ins in, presses "Share your link" once, and says what is there. */
    const menu = async (path: string, sharing: Sharing, copying: "takes" | "refuses" = "takes", phone = false, height = 1600) => {
      await open(path, "[data-share-link]", phone ? 390 : 1280, height);
      await inPage(standIns(sharing, copying, phone));
      // The button in sight, as it is for a person who presses it; and the page at rest again, since moving it closes the menu.
      await inPage(`document.querySelector("[data-share-link]").scrollIntoView({ block: "center" })`);
      await pause(300);
      // A press from code leaves the keyboard where it was, as a click with the mouse does in Safari: the button has to take it itself.
      await inPage(`document.querySelector("[data-share-link]").click()`);
      await pause(400);
      return seen();
    };
    /** Presses one line of the open menu, and says what happened. */
    const choose = async (line: string) => {
      await inPage(`document.querySelector('dialog[data-share-menu][open] [data-share-choice="${line}"]').click()`);
      await pause(600);
      return seen();
    };
    await chromeDo("Page.enable");
    await chromeDo("Network.enable");
    for (const [name, value] of maya.jar) await chromeDo("Network.setCookie", { name, value, url: BASE });

    // ----------------------------------------------------------------------
    console.log("\n1. The button, with no line about bios, on the hosting settings page and on the home page");
    await open("/host", "[data-share-link]");
    // Her address as the settings page writes it out. It is the site's public address, which need not be the one
    // this tool was started with (plans/70, choice N2), so it is read from the page and not put together here.
    const address = (await inPage<string>(`[...document.querySelectorAll("a")].map((a) => a.getAttribute("href") ?? "").find((href) => /^https?:\\/\\/[^/]+\\/h\\/${maya.handle}$/.test(href)) ?? ""`)) ?? "";
    check("the settings page writes her address out in full, as a link", address !== "", address);
    /** The button, no line about bios, and no "Copy your link" anywhere on the page that is open. */
    const looks = () =>
      inPage<string>(`JSON.stringify((() => {
        const button = document.querySelector("[data-share-link]");
        return {
          button: button?.textContent.trim(),
          tip: document.querySelectorAll("[data-share-link-tip]").length > 0 || document.body.innerText.includes(${JSON.stringify(TIP)}),
          old: document.querySelectorAll("[data-copy-link]").length + [...document.querySelectorAll("button")].filter((b) => b.textContent.includes("Copy your link")).length,
          fits: !!button && button.getBoundingClientRect().right <= window.innerWidth + 1,
        };
      })())`).then((text) => JSON.parse(text) as { button?: string; tip: boolean; old: number; fits: boolean });
    for (const [path, name] of [["/host", "the settings page"], ["/", "the home page"]] as const) {
      await open(path, "[data-share-link]");
      const wide = await looks();
      check(`${name}: the button says "${BUTTON}", no line about bios is on the page, and no "Copy your link" is left`, wide.button === BUTTON && !wide.tip && wide.old === 0, wide);
      await open(path, "[data-share-link]", 390);
      const narrow = await looks();
      check(`${name}, phone-sized: the same, and the button does not run off the screen`, narrow.button === BUTTON && !narrow.tip && narrow.fits, narrow);
    }

    // ----------------------------------------------------------------------
    for (const [path, name] of [["/host", "the settings page"], ["/", "the home page"]] as const) {
      console.log(`\n${path === "/host" ? 2 : 3}. The menu on ${name}`);
      const first = await menu(path, "takes");
      check(
        'a press opens the menu right by the button, the page around it not dimmed, the keyboard on "Copy link"; nothing is shared or copied; no "More…" on a computer, although the browser has a share menu',
        first.menu === 1 && first.lines.join(" ") === LINES && first.words.startsWith(`Copy link Copy link with a sentence ${SENTENCE}${address} YouTube Copies your link, then opens YouTube Studio Instagram Copies your link, then opens Instagram TikTok`) && first.words.endsWith("X (Twitter) Write a post with your link Facebook Write a post with your link Linktree Copies your link, then opens Linktree") && first.focus === "copy" && first.fits && first.by && first.under && first.dimmed === "rgba(0, 0, 0, 0)" && first.shared.length === 0 && first.copied.length === 0 && first.said === "",
        first,
      );
      const copied = await choose("copy");
      check('"Copy link": the full address is copied, it says so, the menu is gone and the keyboard is back on the button', copied.copied.length === 1 && copied.copied[0] === address && copied.said === COPIED && copied.menu === 0 && copied.focus === "the button" && copied.shared.length === 0 && copied.opened.length === 0, copied);
      await pause(COPIED_MS + 600);
      check("and the sentence goes away again", (await seen()).said === "", await seen());

      await menu(path, "none");
      const withSentence = await choose("sentence");
      check('"Copy link with a sentence": the sentence with the full address is copied, it says so, and nothing is opened or shared', withSentence.copied.length === 1 && withSentence.copied[0] === `${SENTENCE}${address}` && withSentence.said === COPIED_SENTENCE && withSentence.menu === 0 && withSentence.focus === "the button" && withSentence.shared.length === 0 && withSentence.opened.length === 0, withSentence);
      await pause(COPIED_MS + 600);
      check("and that goes away again too", (await seen()).said === "", await seen());

      await menu(path, "none");
      const x = await choose("x");
      check(
        "X: a link to X's address for writing a post with her address in it, opened apart from this page; nothing is copied or said, and the menu is gone",
        x.opened.length === 1 && x.opened[0].href === `https://x.com/intent/post?url=${encodeURIComponent(address)}` && x.opened[0].target === "_blank" && x.opened[0].rel === "noopener noreferrer" && x.copied.length === 0 && x.said === "" && x.menu === 0,
        x,
      );
      await menu(path, "none");
      const facebook = await choose("facebook");
      check(
        "Facebook: a link to Facebook's share address with her address in it, opened apart from this page; nothing is copied or said, and the menu is gone",
        facebook.opened.length === 1 && facebook.opened[0].href === `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(address)}` && facebook.opened[0].target === "_blank" && facebook.opened[0].rel === "noopener noreferrer" && facebook.copied.length === 0 && facebook.said === "" && facebook.menu === 0,
        facebook,
      );

      for (const [line, leads, sentence] of PASTE_PLACES) {
        await menu(path, "none");
        const pasted = await choose(line);
        check(
          `${line}: the full address is copied, the line leads to ${leads}, opened apart from this page, and it says where to paste`,
          pasted.copied.length === 1 && pasted.copied[0] === address && pasted.opened.length === 1 && pasted.opened[0].href === leads && pasted.opened[0].target === "_blank" && pasted.opened[0].rel === "noopener noreferrer" && pasted.said === sentence && pasted.menu === 0,
          pasted,
        );
        // The newest line and one of the old ones: a few seconds are waited only twice.
        if (line === "youtube" || line === "instagram") {
          await pause(COPIED_MS + 600);
          check("that sentence stays, to be read when she comes back", (await seen()).said === sentence, await seen());
          await inPage(`document.querySelector("[data-share-link]").click()`);
          await pause(400);
          check("and the next press on the button takes it away", (await seen()).said === "" && (await seen()).menu === 1, await seen());
        }
      }

      await menu(path, "none", "refuses");
      const refused = await choose("copy");
      check('copying refused at "Copy link": the full address is written out beside the button', refused.said === `${NOT_COPIED} ${address}` && refused.menu === 0, refused);
      await menu(path, "none", "refuses");
      const refusedSentence = await choose("sentence");
      check('copying refused at "Copy link with a sentence": the whole sentence is written out beside the button', refusedSentence.said === `${NOT_COPIED} ${SENTENCE}${address}` && refusedSentence.menu === 0, refusedSentence);
      await menu(path, "none", "refuses");
      const refusedPlace = await choose("linktree");
      check("copying refused at a service's line: the same, and the line still leads to the service", refusedPlace.said === `${NOT_COPIED} ${address}` && refusedPlace.opened.length === 1, refusedPlace);

      await menu(path, "takes");
      // A real click of the mouse in the corner of the page, where the list never is.
      for (const type of ["mousePressed", "mouseReleased"]) await chromeDo("Input.dispatchMouseEvent", { type, x: 4, y: 4, button: "left", clickCount: 1 });
      await pause(400);
      const closed = await seen();
      check("a click beside the menu: the menu is gone, the keyboard is back on the button, and nothing was shared, copied or said", closed.menu === 0 && closed.focus === "the button" && closed.shared.length === 0 && closed.copied.length === 0 && closed.opened.length === 0 && closed.said === "", closed);
      await menu(path, "takes");
      await chromeDo("Input.dispatchKeyEvent", { type: "keyDown", key: "Escape", code: "Escape", windowsVirtualKeyCode: 27 });
      await chromeDo("Input.dispatchKeyEvent", { type: "keyUp", key: "Escape", code: "Escape", windowsVirtualKeyCode: 27 });
      await pause(400);
      const escaped = await seen();
      check("the Escape key: the same", escaped.menu === 0 && escaped.focus === "the button" && escaped.shared.length === 0 && escaped.copied.length === 0 && escaped.said === "", escaped);
      const still = await menu(path, "takes");
      // The page made long enough to move, and then really moved.
      await inPage(`(() => { document.body.style.minHeight = "4000px"; window.scrollBy(0, 60); return true; })()`);
      await pause(400);
      const moved = await seen();
      check("the page behind it is moved: the same", still.menu === 1 && moved.scrolled !== still.scrolled && moved.menu === 0 && moved.shared.length === 0 && moved.copied.length === 0 && moved.said === "", moved);

      // A low window, the button in its middle: the whole list has room neither under the button nor over it.
      const low = await menu(path, "takes", "takes", false, 480);
      check("in a low window the list is cut to the room by the button and does not lie over the button", low.lines.join(" ") === LINES && low.fits && low.by && low.cut && !low.covers, low);
      const last = JSON.parse(
        await inPage<string>(`JSON.stringify((() => {
          const menu = document.querySelector("dialog[data-share-menu][open]");
          const line = menu.querySelector('[data-share-choice="linktree"]');
          line.scrollIntoView({ block: "nearest" });
          const box = menu.getBoundingClientRect();
          const at = line.getBoundingClientRect();
          return { reached: at.top >= box.top - 1 && at.bottom <= box.bottom + 1, moved: menu.scrollTop };
        })())`),
      ) as { reached: boolean; moved: number };
      await pause(400);
      const lowStill = await seen();
      check("and its last line is reached by moving the list, which stays open", last.reached && last.moved > 0 && lowStill.menu === 1, { last, menu: lowStill.menu });

      const phone = await menu(path, "takes", "takes", true);
      check('on a phone whose browser has a share menu: "More…" is the last line, and the menu lies wholly on the screen, by the button', phone.lines.join(" ") === `${LINES} more` && phone.fits && phone.by && phone.shared.length === 0, phone);
      const shared = await choose("more");
      check('"More…": the share menu gets the full address and nothing else; nothing is copied and nothing is said', JSON.stringify(shared.shared) === JSON.stringify([{ url: address }]) && shared.copied.length === 0 && shared.said === "" && shared.menu === 0, shared);
      await menu(path, "closed", "takes", true);
      const ended = await choose("more");
      check('the share menu ends with "AbortError": nothing is copied and nothing is said', ended.shared.length === 1 && ended.copied.length === 0 && ended.said === "", ended);
      await menu(path, "fails", "takes", true);
      const failed = await choose("more");
      check("sharing fails another way: the full address is copied, and it says so", failed.shared.length === 1 && failed.copied.length === 1 && failed.copied[0] === address && failed.said === COPIED, failed);
      await menu(path, "fails", "refuses", true);
      const both = await choose("more");
      check("sharing fails and copying is refused: the full address is written out beside the button", both.shared.length === 1 && both.said === `${NOT_COPIED} ${address}`, both);
      const bare = await menu(path, "none", "takes", true);
      check('on a phone whose browser has no share menu there is no "More…"', bare.lines.join(" ") === LINES && bare.fits, bare);
    }

    // ----------------------------------------------------------------------
    console.log("\n4. A host whose page is hidden has no button");
    await db.update(schema.hostProfiles).set({ hidden: true }).where(eq(schema.hostProfiles.userId, maya.id));
    for (const [path, name] of [["/host", "the settings page"], ["/", "the home page"]] as const) {
      await open(path, "h1");
      check(name, (await count("[data-share-link]")) === 0);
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
        await inPage(standIns("takes", "takes", false));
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
