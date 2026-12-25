/**
 * Testing tool: the walk through the app in every language (plans/171-the-app-in-your-language/07-the-walk-then-opening.md,
 * piece 7a). It opens the main pages in a hidden Chrome at a phone's and a computer's width, in each language, takes a
 * picture of each, and says where a longer translation does not fit:
 *
 *   - "wider": the page is wider than the screen;
 *   - "cut": a box hides part of its own words (a line cut on purpose after a set number of lines is not counted);
 *   - "out": words run out of their button or link;
 *   - "lines": a button, or a link drawn as a box, whose words need more lines than in English.
 *
 * English is walked first and is the measure: a place is reported only when English does not have it at the same
 * spot of the same page at the same width (for "lines": when English needs fewer lines there). "wider", "cut" and
 * "out" are faults (the tool ends with 1); "lines" is a note to look at.
 *
 * It makes one person per language, signs them up as the form does, and removes them again. The founder's list of
 * open languages is opened for the run and put back as it was. So it only runs against a database on this computer
 * whose name ends in "_check", with the website running on this computer on the same database, and one run at a
 * time. It empties the login tool's count of sign-ups (rate_limit) as it goes. It needs Google Chrome
 * (CHROME=/path/to/chrome otherwise). All 24 languages take about a quarter of an hour.
 *
 * Usage: DATABASE_URL=…/something_check npx tsx scripts/language-walk.ts --app=http://localhost:3000 --out=/a/folder
 *          [--languages=de,fi,ar]   (default: all 24)
 *          [--host=<handle>]        (also a host's page, signed out and signed in)
 *          [--pages=/calls,/following]  (the signed-in pages; default below)
 *          [--no-pictures]
 */
import { config } from "dotenv";
config({ path: ".env.local", quiet: true });

import { spawn } from "node:child_process";
import { randomBytes, randomUUID } from "node:crypto";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { desc, eq, inArray, sql } from "drizzle-orm";
import { ENGLISH, LANGUAGES } from "../src/lib/home/languages";
import { requireLocalDatabase } from "./local-only";

const arg = (name: string) => process.argv.find((one) => one.startsWith(`--${name}=`))?.slice(name.length + 3);
const BASE = (arg("app") ?? "").replace(/\/$/, "");
const OUT = arg("out") ?? "";
const PICTURES = !process.argv.includes("--no-pictures");
const HOST = arg("host") ?? "";
const KNOWN = LANGUAGES.map((one) => one.code as string);
const ASKED = (arg("languages") ?? KNOWN.filter((code) => code !== ENGLISH).join(",")).split(",").filter(Boolean);
const SIGNED_IN = (arg("pages") ?? "/,/account,/language,/calls,/following,/messages").split(",").filter(Boolean);
const SIGNED_OUT = ["/", "/signup", "/login", "/forgot-password", "/language", ...(HOST ? [`/h/${HOST}`] : [])];
const CHROME = process.env.CHROME ?? "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";
const RUN = randomUUID().slice(0, 8);
const PORT = 9300 + Math.floor(Math.random() * 600);
const ZONE = "America/Los_Angeles";
const WIDTHS = [
  { name: "phone", width: 390, height: 844, mobile: true },
  { name: "computer", width: 1280, height: 800, mobile: false },
] as const;

const pause = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));
type Jar = Map<string, string>;
/** A place on a page: `at` is its spot in the page's build (the same in every language), `rows` its lines of words. */
type Place = { at: string; words: string; rows: number };
type Found = { wider: boolean; cut: Place[]; out: Place[]; lines: Place[] };
const KINDS = ["cut", "out", "lines"] as const;

/** Runs inside the page. Words are shortened to 60 letters: enough to find the place. */
const MEASURE = `(() => {
  const shown = (el) => { const box = el.getBoundingClientRect(); const look = getComputedStyle(el); return box.width > 2 && box.height > 2 && look.visibility !== "hidden" && look.display !== "none" && Number(look.opacity) > 0; };
  const words = (el) => (el.innerText || el.textContent || "").replace(/\\s+/g, " ").trim().slice(0, 60);
  const spot = (el) => { const parts = []; for (let at = el; at && at !== document.body; at = at.parentElement) parts.unshift(at.tagName.toLowerCase() + ":" + ([...at.parentElement.children].indexOf(at) + 1)); return parts.join(">"); };
  const hides = (way) => way === "hidden" || way === "clip";
  const cut = [], out = [], lines = [];
  // Any box that hides what runs over its edge and holds words, its own or inside what it holds.
  for (const el of document.querySelectorAll("body *")) {
    const look = getComputedStyle(el);
    if (!hides(look.overflowX) && !hides(look.overflowY)) continue;
    if ((look.webkitLineClamp && look.webkitLineClamp !== "none") || !shown(el) || el.closest("nextjs-portal, svg, select, option, script, style") || !words(el)) continue;
    if ((hides(look.overflowX) && el.scrollWidth > el.clientWidth + 1) || (hides(look.overflowY) && el.scrollHeight > el.clientHeight + 1)) cut.push({ at: spot(el), words: words(el), rows: 0 });
  }
  for (const el of document.querySelectorAll("button, a, [role='button'], summary")) {
    if (!shown(el) || el.closest("nextjs-portal")) continue;
    const said = words(el);
    if (!said) continue;
    const box = el.getBoundingClientRect();
    const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
    const rects = [];
    for (let node = walker.nextNode(); node; node = walker.nextNode()) {
      if (node.textContent.trim() === "" || !shown(node.parentElement)) continue;
      const range = document.createRange();
      range.selectNodeContents(node);
      for (const rect of range.getClientRects()) if (rect.width > 0 && rect.height > 0) rects.push(rect);
    }
    if (rects.some((rect) => rect.left < box.left - 1 || rect.right > box.right + 1 || rect.top < box.top - 1 || rect.bottom > box.bottom + 1)) out.push({ at: spot(el), words: said, rows: 0 });
    rects.sort((a, b) => a.top - b.top);
    let rows = 0, floor = -Infinity;
    for (const rect of rects) if (rect.top >= floor - 2) { rows += 1; floor = rect.bottom; } else floor = Math.max(floor, rect.bottom);
    // A link inside a sentence breaks where the sentence does: only a button, or a link drawn as a box, is counted.
    if (rows >= 2 && getComputedStyle(el).display !== "inline") lines.push({ at: spot(el), words: said, rows });
  }
  return { wider: document.documentElement.scrollWidth > window.innerWidth + 1, cut, out, lines, language: document.documentElement.lang, path: location.pathname };
})()`;

async function send(path: string, options: { body?: unknown; jar?: Jar; language?: string } = {}) {
  const headers: Record<string, string> = { origin: BASE };
  if (options.language) headers["accept-language"] = options.language;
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
  if (!BASE || !OUT) throw new Error("Needs --app= and --out=.");
  // The people are made through the website: one anywhere else would write them where this tool cannot remove them.
  if (!/^http:\/\/(localhost|127\.0\.0\.1):\d+$/.test(BASE)) throw new Error("Only a website on this computer: --app=http://localhost:<port>.");
  const unknown = ASKED.filter((code) => !KNOWN.includes(code) || code === ENGLISH);
  if (unknown.length > 0) throw new Error(`Not one of the 24 languages: ${unknown.join(", ")}.`);
  const database = new URL(process.env.DATABASE_URL ?? "").pathname.slice(1);
  if (!database.endsWith("_check")) throw new Error(`Only a database made for checking, not "${database}".`);
  const { db, schema } = await import("../src/db");
  const [{ name: connected }] = (await db.execute(sql`select current_database() as name`)) as unknown as { name: string }[];
  if (connected !== database) throw new Error(`Connected to "${connected}", not to "${database}".`);
  if ((await send("/login").catch(() => 0)) !== 200) throw new Error(`The app is not running at ${BASE}.`);
  if (HOST && (await send(`/h/${HOST}`)) !== 200) throw new Error(`There is no host's page at /h/${HOST}.`);
  mkdirSync(OUT, { recursive: true });

  const [switches] = (await db.execute(sql`select open_languages as open from site_switches where id = 1`)) as unknown as { open: string }[];
  if (!switches) throw new Error("This database has no row of switches (site_switches) yet.");
  const openBefore = switches.open;
  /** The emails of the people this run made: only these are removed. */
  const made: string[] = [];
  const profile = mkdtempSync(join(tmpdir(), "language-walk-"));
  const chrome = spawn(CHROME, ["--headless=new", `--remote-debugging-port=${PORT}`, `--user-data-dir=${profile}`, "--no-first-run", "about:blank"], { stdio: "ignore" });
  // A Chrome that is not there must end the walk with a plain sentence, not as an error nobody caught.
  const chromeFault: { error?: Error } = {};
  chrome.on("error", (error) => (chromeFault.error = error));
  /** page at width → kind → how many English has. */
  const english = new Map<string, Found>();
  const faults: string[] = [];
  const notes: string[] = [];
  // A stop from outside (Ctrl-C, a time limit) ends the walk at its next step like a fault does, so that nothing is
  // still being written while what the run made is removed.
  let stopped: string = "";
  for (const signal of ["SIGINT", "SIGTERM"] as const) process.on(signal, () => (stopped = signal));
  const going = () => {
    if (stopped) throw new Error(`Stopped (${stopped}).`);
  };
  const walk = async () => {
    // The website must read this same database, or its people would be made where this tool cannot remove them:
    // closing every language here, then opening them, must show on its sign-in page.
    const first = ASKED[0];
    const cameIn = async () => (await (await fetch(`${BASE}/login`, { headers: { "accept-language": first } })).text()).match(/<html[^>]*\blang="([^"]+)"/)?.[1];
    await db.execute(sql`update site_switches set open_languages = '' where id = 1`);
    const closed = await cameIn();
    await db.execute(sql`update site_switches set open_languages = ${ASKED.join(",")} where id = 1`);
    const opened = await cameIn();
    if (closed !== ENGLISH || opened !== first) throw new Error(`The website at ${BASE} does not read the database "${database}": its sign-in page came in "${closed}" with every language closed and in "${opened}" with "${first}" open.`);
    let target: { webSocketDebuggerUrl: string } | null = null;
    for (let i = 0; i < 50 && !target; i++) {
      target = await fetch(`http://127.0.0.1:${PORT}/json/new?about:blank`, { method: "PUT" })
        .then((reply) => reply.json() as Promise<{ webSocketDebuggerUrl: string }>)
        .catch(() => null);
      if (chromeFault.error) throw new Error(`Chrome did not start (${CHROME}): ${chromeFault.error.message}`);
      if (!target) await pause(200);
    }
    if (!target) throw new Error("Chrome did not start.");
    const socket = new WebSocket(target.webSocketDebuggerUrl);
    await new Promise((resolve, reject) => {
      socket.onopen = resolve;
      socket.onerror = reject;
    });
    let sent = 0;
    const waiting = new Map<number, { answer: (value: Record<string, unknown>) => void; fail: (error: Error) => void }>();
    socket.onmessage = (event) => {
      const message = JSON.parse(String(event.data)) as { id?: number; result?: Record<string, unknown> };
      if (message.id !== undefined) waiting.get(message.id)?.answer(message.result ?? {});
    };
    // A Chrome that stops answers nothing more: what still waits for it ends, so that the walk reaches its clean-up.
    socket.onclose = () => {
      for (const one of waiting.values()) one.fail(new Error("Chrome stopped."));
      waiting.clear();
    };
    const chromeDo = (method: string, params: Record<string, unknown> = {}) =>
      new Promise<Record<string, unknown>>((resolve, reject) => {
        if (socket.readyState !== WebSocket.OPEN) return reject(new Error("Chrome stopped."));
        const id = ++sent;
        waiting.set(id, {
          answer: (value) => {
            waiting.delete(id);
            resolve(value);
          },
          fail: reject,
        });
        socket.send(JSON.stringify({ id, method, params }));
      });
    const inPage = async <T>(expression: string) => ((await chromeDo("Runtime.evaluate", { expression, returnByValue: true, awaitPromise: true })).result as { value: T } | undefined)?.value as T;
    await chromeDo("Page.enable");
    await chromeDo("Network.enable");
    await chromeDo("Emulation.setTimezoneOverride", { timezoneId: ZONE });
    const open = async (path: string) => {
      await chromeDo("Page.navigate", { url: `${BASE}${path}` });
      for (let i = 0; i < 160; i++) {
        going();
        await pause(250);
        if (await inPage<boolean>(`document.readyState === "complete" && Boolean(document.querySelector("main, form, h1"))`)) {
          await inPage(`(() => { const style = document.createElement("style"); style.textContent = "nextjs-portal { display: none !important; }"; document.head.append(style); })()`);
          await pause(500);
          return;
        }
      }
      throw new Error(`${path} never finished loading (now at ${await inPage<string>("location.pathname")}).`);
    };
    const shoot = async (file: string, box: { width: number; height: number }) => {
      const tall = await inPage<number>("document.documentElement.scrollHeight");
      const height = Math.min(Math.max(tall, box.height), box.height * 2);
      await inPage("window.scrollTo(0, 0)");
      const shot = (await chromeDo("Page.captureScreenshot", height > box.height ? { format: "png", clip: { x: 0, y: 0, width: box.width, height, scale: 1 }, captureBeyondViewport: true } : { format: "png" })) as { data: string };
      writeFileSync(file, Buffer.from(shot.data, "base64"));
    };

    /** One page at one width: measured, held against English, and its picture taken. */
    const look = async (language: string, path: string, who: "out" | "in", width: (typeof WIDTHS)[number]) => {
      await chromeDo("Emulation.setDeviceMetricsOverride", { width: width.width, height: width.height, deviceScaleFactor: 1, mobile: width.mobile });
      await open(path);
      const found = await inPage<Found & { language: string; path: string }>(MEASURE);
      // A page that sent the person elsewhere, or came in another language, would be measured as a clean page.
      if (found.path !== path) throw new Error(`${path} landed on ${found.path} (${language}, signed ${who}).`);
      if (found.language !== language) throw new Error(`${path} came in "${found.language}", not in "${language}".`);
      const key = `${who} ${path} ${width.name}`;
      const where = `${language}  ${width.name}  ${who === "in" ? "signed in" : "signed out"}  ${path}`;
      if (language === ENGLISH) {
        english.set(key, found);
        if (found.wider) faults.push(`${where}: wider than the screen (in English too)`);
      } else {
        const measure = english.get(key);
        if (found.wider && !measure?.wider) faults.push(`${where}: wider than the screen`);
        for (const kind of KINDS) {
          const inEnglish = new Map((measure?.[kind] ?? []).map((one) => [one.at, one.rows]));
          const more = found[kind].filter((one) => !inEnglish.has(one.at) || one.rows > (inEnglish.get(one.at) ?? 0));
          if (more.length === 0) continue;
          (kind === "lines" ? notes : faults).push(`${where}: ${kind}: ${more.map((one) => `"${one.words}"`).join(", ")}`);
        }
      }
      if (PICTURES) {
        const folder = join(OUT, language);
        mkdirSync(folder, { recursive: true });
        await shoot(join(folder, `${width.name}-${who}${path.replace(/[^a-z0-9]+/gi, "-").replace(/-$/, "") || "-front"}.png`), width);
      }
    };

    for (const language of [ENGLISH as string, ...ASKED]) {
      console.log(`== ${language}`);
      await chromeDo("Network.clearBrowserCookies");
      await chromeDo("Network.setExtraHTTPHeaders", { headers: { "Accept-Language": language } });
      await chromeDo("Emulation.setLocaleOverride", { locale: language }).catch(() => null);
      for (const path of SIGNED_OUT) for (const width of WIDTHS) await look(language, path, "out", width);

      // A person of this language: signed up as the form does, the emailed link opened, the welcome step pressed.
      going();
      const email = `langwalk-${RUN}-${language.toLowerCase()}@example.test`;
      const jar: Jar = new Map();
      made.push(email);
      // The login tool counts sign-ups from one place and refuses the eleventh: its count is emptied before each.
      await db.delete(schema.rateLimit);
      const signedUp = await send("/api/auth/sign-up/email", { body: { name: "Maya Lopez", email, password: randomBytes(12).toString("base64url"), callbackURL: "/welcome" }, language });
      if (signedUp !== 200) throw new Error(`Sign-up answered ${signedUp} for ${email}.`);
      let mail: { body: string } | undefined;
      for (let i = 0; i < 25 && !mail; i++) {
        mail = (await db.select().from(schema.emailOutbox).where(eq(schema.emailOutbox.to, email)).orderBy(desc(schema.emailOutbox.createdAt)))[0];
        if (!mail) await pause(200);
      }
      const link = mail?.body.match(/https?:\/\/\S+/)?.[0];
      if (!link) throw new Error(`No confirmation email for ${email}.`);
      await send(link, { jar, language });
      for (const [name, value] of jar) await chromeDo("Network.setCookie", { name, value, url: BASE });
      for (const width of WIDTHS) await look(language, "/welcome", "in", width);
      await inPage(`(() => { const box = document.querySelector('input[name="adult"]'); if (box) box.click(); document.querySelector('[data-agreement-sentence]')?.closest("form")?.querySelector('button[type="submit"]')?.click(); })()`);
      for (let i = 0; i < 80; i++) {
        await pause(250);
        if (!(await inPage<string>("location.pathname")).startsWith("/welcome")) break;
      }
      if ((await inPage<string>("location.pathname")).startsWith("/welcome")) throw new Error(`The welcome step did not finish for ${email}.`);
      for (const path of [...SIGNED_IN, ...(HOST ? [`/h/${HOST}`] : [])]) for (const width of WIDTHS) await look(language, path, "in", width);
    }
    socket.close();
  };
  try {
    await walk();
  } finally {
    chrome.kill();
    await db.execute(sql`update site_switches set open_languages = ${openBefore} where id = 1`);
    const ids = made.length > 0 ? (await db.select({ id: schema.user.id }).from(schema.user).where(inArray(schema.user.email, made))).map((row) => row.id) : [];
    if (ids.length > 0) {
      await db.delete(schema.agreementAcceptances).where(inArray(schema.agreementAcceptances.userId, ids));
      await db.delete(schema.session).where(inArray(schema.session.userId, ids));
      await db.delete(schema.account).where(inArray(schema.account.userId, ids));
      await db.delete(schema.verification).where(inArray(schema.verification.identifier, made));
      await db.delete(schema.user).where(inArray(schema.user.id, ids));
    }
    if (made.length > 0) await db.delete(schema.emailOutbox).where(inArray(schema.emailOutbox.to, made));
    console.log(`removed ${ids.length} made-up people; the list of open languages is "${openBefore}" again`);
    await pause(300);
    try {
      rmSync(profile, { recursive: true, force: true });
    } catch {
      // Chrome's own folder in the temporary folder may stay; nothing of the app is in it.
    }
  }

  console.log(`\n${notes.length} to look at (more lines than in English):`);
  for (const note of notes) console.log(`  note  ${note}`);
  console.log(`\n${faults.length} fault(s):`);
  for (const fault of faults) console.log(`  FAIL  ${fault}`);
  if (PICTURES) console.log(`\npictures: ${OUT}/<language>/`);
  if (faults.length > 0) throw new Error(`${faults.length} place(s) where words do not fit.`);
  console.log("Nothing is cut and nothing is wider than the screen.");
}

main().then(
  () => process.exit(0),
  (error) => {
    console.error(error instanceof Error ? error.message : error);
    process.exit(1);
  },
);
