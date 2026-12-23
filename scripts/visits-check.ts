/**
 * Testing tool: counting visits to a host's page (plans/72-page-visits.md, parts 1 and 2), against a database made
 * for checking, the app running on that same database, and a hidden Chrome.
 *
 * What it proves. With the founder's switch off: a signal writes nothing, the page sends none, and the home page
 * has no line. With it on: one browser counts once, and still once after a second signal; another address counts;
 * another browser's name on the same address counts; the same browser on another host's page counts there; a
 * robot's name does not; a signal that does not come from our own pages does not; one with no address that can be
 * believed does not; the host herself, logged in, does not; a hidden page, a waiting page and a handle nobody has
 * do not; and every signal is answered the same. One visit by a logged-in person changes the two new tables and
 * no other, and neither holds her account, her address or her browser's name. A mark from yesterday is removed by
 * the clean-up, the same browser counts again today, and the totals stay. The home page shows exactly the expected
 * words: the first days, the two periods of 7 days, the requests that count and those that do not, and the members
 * part. The switch saved a second time keeps its moment. And in a real browser: opening the page counts within a
 * moment, loading it again does not, fetching it without running its scripts does not, a tab in the background
 * counts only when it is brought to the front, and a browser that calls itself "headless" is refused.
 *
 * And the phone apps (part 2): the home answer carries the very lines of the website's home page, and names no
 * members while the apps' own memberships switch is off; a host's page tells the app to send its signal only while
 * the switch is on and the page is not her own; the app's signal counts once, her own page does not, a hidden page
 * and a handle nobody has do not, and every signal through the apps' gate is answered the same, with an empty answer.
 *
 * It turns the founder's switch on and off, moves the apps' memberships switch, empties the attempt limits and runs the clean-up of marks, so it only
 * runs against a database made for checking (its name must end in "_check"), never the shared test database. It
 * makes its own people, removes what it made, and puts the switch back as it was. No Stripe. It needs Google
 * Chrome on this computer (CHROME=/path/to/chrome otherwise).
 *
 * The app must run on the same database, with its own address as BETTER_AUTH_URL, for example:
 *   DATABASE_URL=…/something_check BETTER_AUTH_URL=http://localhost:3272 npx next dev -p 3272
 *
 * Usage: DATABASE_URL=…/something_check npx tsx scripts/visits-check.ts --app=http://localhost:3272
 */
import { config } from "dotenv";
config({ path: ".env.local", quiet: true });

import { spawn } from "node:child_process";
import { randomBytes, randomUUID } from "node:crypto";
import { mkdtempSync, rmSync } from "node:fs";
import http from "node:http";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { and, desc, eq, inArray, like, lt, notInArray, or, sql } from "drizzle-orm";
import { APP_HEADER, SIGN_IN_HEADER } from "../src/lib/app-door/rules";
import type { AppHome, AppHostPage } from "../src/lib/app-door/types";
import { requireLocalDatabase } from "./local-only";
import { APP_NAME } from "../src/lib/home/app-name";

const BASE = process.argv.find((arg) => arg.startsWith("--app="))?.slice("--app=".length).replace(/\/$/, "") ?? "http://localhost:3000";
const CHROME = process.env.CHROME ?? "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";
const RUN = randomUUID().slice(0, 8);
const MINUTE = 60_000;
const DAY = 24 * 60 * MINUTE;
const PORT = 9300 + Math.floor(Math.random() * 600);
const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

/** An ordinary browser's name, and another one. */
const ORDINARY = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36";
const ANOTHER = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10.15; rv:133.0) Gecko/20100101 Firefox/133.0";
const INSTAGRAM = "Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 Instagram 356.0.0.31.90 (iPhone15,2; iOS 18_1; en_US; en; scale=3.00; 1179x2556; 664279115)";
const ADDRESS = "203.0.113.10";

let failures = 0;
function check(label: string, ok: boolean, detail = "") {
  console.log(`${ok ? "  ok  " : " FAIL "} ${label}${detail ? `  (${detail})` : ""}`);
  if (!ok) failures++;
}
const pause = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));
const until = async (test: () => Promise<boolean>, tries = 40) => {
  for (let i = 0; i < tries; i++) {
    if (await test()) return true;
    await pause(250);
  }
  return false;
};
type Jar = Map<string, string>;
const cookieOf = (jar: Jar) => [...jar].map(([k, v]) => `${k}=${v}`).join("; ");

/** One request to the app, the way a browser would send it. Cookies are kept in the jar. */
async function send(path: string, options: { body?: unknown; jar?: Jar } = {}) {
  const headers: Record<string, string> = { origin: BASE };
  if (options.body !== undefined) headers["content-type"] = "application/json";
  if (options.jar?.size) headers.cookie = cookieOf(options.jar);
  const response = await fetch(path.startsWith("http") ? path : `${BASE}${path}`, { method: options.body !== undefined ? "POST" : "GET", headers, body: options.body !== undefined ? JSON.stringify(options.body) : undefined, redirect: "manual" });
  for (const cookie of response.headers.getSetCookie()) {
    const [pair] = cookie.split(";");
    const at = pair.indexOf("=");
    options.jar?.set(pair.slice(0, at).trim(), pair.slice(at + 1));
  }
  return response;
}

/**
 * The small signal a host's page sends, as a browser would send it: where it comes from, the browser's name, and
 * the internet address the way the machine in front of the app would hand it on. Gives back the whole answer, to
 * compare one with another.
 */
async function signal(handle: string, options: { address?: string; browser?: string; jar?: Jar; outside?: boolean } = {}): Promise<string> {
  const headers: Record<string, string> = {
    "content-type": "application/json",
    "user-agent": options.browser ?? ORDINARY,
    "x-forwarded-for": options.address ?? ADDRESS,
    origin: options.outside ? "https://elsewhere.example" : BASE,
    "sec-fetch-site": options.outside ? "cross-site" : "same-origin",
  };
  if (options.jar?.size) headers.cookie = cookieOf(options.jar);
  const reply = await fetch(`${BASE}/api/visits`, { method: "POST", headers, body: JSON.stringify({ handle }) });
  return `${reply.status}|${reply.headers.get("content-type") ?? ""}|${await reply.text()}`;
}

/**
 * One request the way the phone app sends it: its own header, its sign-in in the app's own header, and nothing a
 * browser adds. (This tool's usual `fetch` adds a browser-like mark of its own, which the apps' gate rightly refuses.)
 * With `asBrowser` the app's header is left out, to see the gate turn it away.
 */
function asApp(path: string, options: { body?: unknown; jar?: Jar; address?: string; phone?: string; asBrowser?: boolean } = {}): Promise<{ status: number; text: string; json: unknown }> {
  const payload = options.body !== undefined ? JSON.stringify(options.body) : undefined;
  const headers: Record<string, string> = { "x-forwarded-for": options.address ?? ADDRESS };
  if (!options.asBrowser) headers[APP_HEADER] = options.phone ?? "android 1.0.0";
  if (options.jar?.size) headers[SIGN_IN_HEADER] = cookieOf(options.jar);
  if (payload !== undefined) {
    headers["content-type"] = "application/json";
    headers["content-length"] = String(Buffer.byteLength(payload));
  }
  return new Promise((resolve, reject) => {
    const request = http.request(new URL(`${BASE}${path}`), { method: payload !== undefined ? "POST" : "GET", headers }, (response) => {
      const chunks: Buffer[] = [];
      response.on("data", (chunk: Buffer) => chunks.push(chunk));
      response.on("end", () => {
        const text = Buffer.concat(chunks).toString("utf8");
        let json: unknown = null;
        try {
          json = JSON.parse(text);
        } catch {
          // not JSON
        }
        resolve({ status: response.statusCode ?? 0, text, json });
      });
    });
    request.on("error", reject);
    if (payload !== undefined) request.write(payload);
    request.end();
  });
}
/** The app's small signal that a host's page was opened. Gives back the whole answer, to compare one with another. */
async function appSignal(handle: string, options: { jar?: Jar; address?: string; phone?: string; asBrowser?: boolean } = {}): Promise<string> {
  const reply = await asApp(`/api/app/hosts/${handle}/visit`, { body: {}, ...options });
  return `${reply.status}|${reply.text}`;
}

/** The lines about visits as her page "Insights" holds them in its HTML (until plan 161 they stood on her home page), or null when they are not there. */
function linesOn(html: string): string[] | null {
  const block = html.match(/<div[^>]*data-visit-lines[^>]*>([\s\S]*?)<\/div>/);
  return block ? [...block[1].matchAll(/<p[^>]*>([\s\S]*?)<\/p>/g)].map((line) => line[1].replace(/<!--.*?-->/g, "").replace(/&amp;/g, "&").trim()) : null;
}

async function main() {
  requireLocalDatabase();
  const setting = new URL(process.env.DATABASE_URL ?? "");
  for (const override of ["database", "dbname", "host", "hostaddr", "port", "service"]) {
    if (setting.searchParams.has(override)) throw new Error(`DATABASE_URL must name its database in the address itself, not with "?${override}=".`);
  }
  const { db, schema } = await import("../src/db");
  // Asked of the database itself, before anything is written.
  const [{ name: database }] = (await db.execute(sql`select current_database() as name`)) as unknown as { name: string }[];
  if (!database.endsWith("_check")) throw new Error(`This script turns the founder's switch for visits on and off, empties the attempt limits and runs the clean-up of marks, so it only runs against a database made for checking (a name ending in "_check"), not "${database}".`);
  const { setPageVisits, setSwitches, switches } = await import("../src/lib/safety/switches");
  const { countVisit } = await import("../src/lib/visits/count");
  const { deleteOldVisitMarks } = await import("../src/lib/retention");
  const { generalStamp } = await import("../src/legal/versions");
  if ((await send("/login").then((reply) => reply.status).catch(() => 0)) !== 200) throw new Error(`The app is not running at ${BASE}. Start it first, on this same database.`);

  const now = new Date();
  const today = () => new Date().toISOString().slice(0, 10);
  const startOfToday = new Date(`${today()}T00:00:00.000Z`);
  const dayBack = (days: number) => new Date(startOfToday.getTime() - days * DAY).toISOString().slice(0, 10);
  const made: string[] = [];
  const callIds: string[] = [];
  const days = schema.pageVisitDays;
  const marks = schema.pageVisitMarks;
  const switchBefore = (await db.select().from(schema.siteSwitches).where(eq(schema.siteSwitches.id, 1)))[0]?.pageVisitsOnAt ?? null;
  const marksBefore = (await db.select({ mark: marks.mark }).from(marks)).map((row) => row.mark);
  const membershipsBefore = (await switches()).memberships;
  const appMembershipsBefore = (await switches()).appMemberships;
  const profile = mkdtempSync(join(tmpdir(), "visits-check-"));
  // A Chrome of its own, with its own empty profile: no login of anyone's browser is touched. Its own name is left
  // as it is ("HeadlessChrome"); each tab that is to be a person is given an ordinary browser's name below.
  const chrome = spawn(CHROME, ["--headless=new", `--remote-debugging-port=${PORT}`, `--user-data-dir=${profile}`, "--no-first-run", "--lang=en-US", "about:blank"], { stdio: "ignore" });

  const visitsOf = async (hostId: string, day = today()) => (await db.select({ visits: days.visits }).from(days).where(and(eq(days.hostId, hostId), eq(days.day, day))))[0]?.visits ?? 0;
  const rowsIn = async (table: "page_visit_days" | "page_visit_marks") => Number(((await db.execute(sql.raw(`select count(*) as n from "${table}"`))) as unknown as { n: string }[])[0].n);
  /** How many rows every table of the database has, to see exactly what one visit wrote. */
  async function rowCounts(): Promise<Record<string, number>> {
    const tables = (await db.execute(sql`select table_name from information_schema.tables where table_schema = 'public' and table_type = 'BASE TABLE'`)) as unknown as { table_name: string }[];
    const counts: Record<string, number> = {};
    for (const { table_name } of tables) counts[table_name] = Number(((await db.execute(sql.raw(`select count(*) as n from "${table_name}"`))) as unknown as { n: string }[])[0].n);
    return counts;
  }
  const changed = (a: Record<string, number>, b: Record<string, number>) => Object.keys(b).filter((table) => a[table] !== b[table]).map((table) => `${table} ${b[table] - (a[table] ?? 0) > 0 ? "+" : ""}${b[table] - (a[table] ?? 0)}`).sort().join(", ");

  try {
    await db.delete(schema.rateLimit);

    // ---- The people -------------------------------------------------------------------------------------------
    /** Someone who signs up the way the form does and opens the link in the confirmation email: a real login. */
    const signUp = async (name: string) => {
      const person = { name: `${name} Visits ${RUN}`, email: `visitscheck-${RUN}-${name.toLowerCase()}@example.test`, jar: new Map() as Jar, id: "" };
      await send("/api/auth/sign-up/email", { body: { name: person.name, email: person.email, password: randomBytes(12).toString("base64url"), callbackURL: "/welcome" } });
      let link = "";
      for (let i = 0; i < 25 && !link; i++) {
        const found = await db.select().from(schema.emailOutbox).where(and(eq(schema.emailOutbox.to, person.email), like(schema.emailOutbox.subject, "%Confirm your email%"))).orderBy(desc(schema.emailOutbox.createdAt));
        link = found[0]?.body.match(/https?:\/\/\S+/)?.[0] ?? "";
        if (!link) await pause(200);
      }
      if (!link) throw new Error(`No confirmation email for ${person.email}`);
      await send(link, { jar: person.jar });
      person.id = (await db.select().from(schema.user).where(eq(schema.user.email, person.email)))[0].id;
      made.push(person.id);
      await db.update(schema.user).set({ adultConfirmedAt: now, termsAcceptedAt: now, termsVersion: generalStamp(new Date()), timeZone: "America/New_York" }).where(eq(schema.user.id, person.id));
      return person;
    };
    /** Someone written straight into the database: never logs in. */
    const person = async (name: string) => {
      const id = `vc-${RUN}-${name.toLowerCase()}`;
      await db.insert(schema.user).values({ id, name: `${name} Person`, email: `visitscheck-${RUN}-${name.toLowerCase()}@example.test`, emailVerified: true, adultConfirmedAt: now, termsAcceptedAt: now, termsVersion: generalStamp(new Date()), timeZone: "America/New_York" });
      made.push(id);
      return id;
    };
    const handleOf = (name: string) => `vc${RUN}${name.toLowerCase()}`;
    const asHost = async (userId: string, name: string, over: { hidden?: boolean; status?: string } = {}) => {
      await db.insert(schema.hostProfiles).values({ userId, handle: handleOf(name), handleKey: handleOf(name), displayName: `${name} Display`, pricePer15Cents: 0, status: "approved", usConfirmedAt: now, ...over });
      return { id: userId, handle: handleOf(name) };
    };
    const host = async (name: string, over: { hidden?: boolean; status?: string } = {}) => asHost(await person(name), name, over);

    const miaLogin = await signUp("Mia");
    const mia = await asHost(miaLogin.id, "Mia");
    const anna = await signUp("Anna");
    const [ben, hana, ida, jo, kim, lee, nia] = [await host("Ben"), await host("Hana"), await host("Ida"), await host("Jo"), await host("Kim"), await host("Lee"), await host("Nia")];
    const hiddenHost = await host("Hid", { hidden: true });
    const waitingHost = await host("Wait", { status: "pending" });
    const declinedHost = await host("Decl", { status: "declined" });
    const [cory, dana, eli, fay, gus] = [await person("Cory"), await person("Dana"), await person("Eli"), await person("Fay"), await person("Gus")];
    const homeOf = async () => {
      const reply = await send("/", { jar: miaLogin.jar });
      return { status: reply.status, html: await reply.text() };
    };
    /** Her page "Insights": the lines about visits stand there, under her followers and "Share your link" (plans/161-post-results.md, F10). */
    const insightsOf = async () => {
      const reply = await send("/host/insights", { jar: miaLogin.jar });
      return { status: reply.status, html: await reply.text() };
    };
    /** The lines about visits in the app's home answer for Mia: null when there are none, "no answer" when the home answer did not come. */
    const appLines = async (): Promise<string[] | null | "no answer"> => {
      const reply = await asApp("/api/app/home", { jar: miaLogin.jar });
      const hosting = (reply.json as AppHome | null)?.hosting;
      return reply.status === 200 && hosting ? (hosting.visits ?? null) : "no answer";
    };
    /** A host's page as the app is answered it. */
    const appPage = async (handle: string, jar?: Jar) => {
      const reply = await asApp(`/api/app/hosts/${handle}`, { jar });
      return { status: reply.status, page: reply.status === 200 ? (reply.json as AppHostPage) : null };
    };

    // ------------------------------------------------------------------------------------------------------------
    console.log("\n1. The switch is off: nothing is counted, and no host sees the line");
    await setPageVisits(false);
    const answers: string[] = [];
    {
      const [daysBefore, marksCount] = [await rowsIn("page_visit_days"), await rowsIn("page_visit_marks")];
      answers.push(await signal(ben.handle));
      check("a signal writes nothing", (await rowsIn("page_visit_days")) === daysBefore && (await rowsIn("page_visit_marks")) === marksCount && (await visitsOf(ben.id)) === 0);
      const home = await homeOf();
      const insights = await insightsOf();
      check("with the counting off and no follower or post, her home page has no link \"Insights\"", !home.html.includes("data-insights"));
      check('her home page has "Share your link", and neither it nor her page "Insights" has a line about visits', home.status === 200 && home.html.includes("Share your link") && home.html.includes(`/h/${mia.handle}`) && linesOn(home.html) === null && insights.status === 200 && insights.html.includes("Share your link") && linesOn(insights.html) === null, `status ${home.status} / ${insights.status}`);
      // The phone apps (part 2).
      const appAnswer = await appSignal(nia.handle);
      check("the app's signal writes nothing either, and is answered with an empty answer", (await rowsIn("page_visit_days")) === daysBefore && (await rowsIn("page_visit_marks")) === marksCount && appAnswer === "200|{}", appAnswer);
      const shown = await appPage(nia.handle, anna.jar);
      check("a host's page does not tell the app to send the signal", shown.status === 200 && shown.page?.tellVisit === false, `status ${shown.status}, tellVisit ${String(shown.page?.tellVisit)}`);
      const lines = await appLines();
      check("the app's home answer for Mia has no lines about visits", lines === null, JSON.stringify(lines));
    }

    // ------------------------------------------------------------------------------------------------------------
    console.log("\n2. The switch: the moment is written when it goes from off to on, and a second save keeps it");
    {
      const first = new Date(Date.now() - 5 * MINUTE);
      await setPageVisits(true, first);
      const onAt = (await switches()).pageVisitsOnAt;
      check("switched on: the moment is written", onAt?.getTime() === first.getTime(), String(onAt?.toISOString()));
      await setPageVisits(true, new Date());
      check("saved a second time while on: the moment is as it was", (await switches()).pageVisitsOnAt?.getTime() === first.getTime());
      await setPageVisits(false);
      check("switched off: it is empty again", (await switches()).pageVisitsOnAt === null);
      await setPageVisits(true);
      check("switched on again: a new moment", ((await switches()).pageVisitsOnAt?.getTime() ?? 0) > first.getTime());
    }

    // ------------------------------------------------------------------------------------------------------------
    console.log("\n3. What counts, and what does not");
    {
      answers.push(await signal(ben.handle));
      check("one browser opening Ben's page counts once", (await visitsOf(ben.id)) === 1, `${await visitsOf(ben.id)}`);
      answers.push(await signal(ben.handle));
      check("and still once after a second signal", (await visitsOf(ben.id)) === 1, `${await visitsOf(ben.id)}`);
      await Promise.all([signal(ben.handle, { address: "203.0.113.11" }), signal(ben.handle, { address: "203.0.113.11" }), signal(ben.handle, { address: "203.0.113.11" })]);
      check("another address counts, and three signals from it at the same moment count once", (await visitsOf(ben.id)) === 2, `${await visitsOf(ben.id)}`);
      await signal(ben.handle, { browser: ANOTHER });
      check("another browser's name on the same address counts", (await visitsOf(ben.id)) === 3, `${await visitsOf(ben.id)}`);
      await signal(ben.handle, { browser: INSTAGRAM });
      check("Instagram's built-in browser is a person and counts", (await visitsOf(ben.id)) === 4, `${await visitsOf(ben.id)}`);
      await signal(hana.handle);
      check("the same browser on Hana's page counts there, and not again for Ben", (await visitsOf(hana.id)) === 1 && (await visitsOf(ben.id)) === 4);

      const [daysBefore, marksCount] = [await rowsIn("page_visit_days"), await rowsIn("page_visit_marks")];
      const nothingNew = async () => (await rowsIn("page_visit_days")) === daysBefore && (await rowsIn("page_visit_marks")) === marksCount && (await visitsOf(ben.id)) === 4;
      answers.push(await signal(ben.handle, { address: "203.0.113.12", browser: "Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)" }));
      answers.push(await signal(ben.handle, { address: "203.0.113.12", browser: "facebookexternalhit/1.1 (+http://www.facebook.com/externalhit_uatext.php)" }));
      check("a robot's name does not count", await nothingNew());
      answers.push(await signal(ben.handle, { address: "203.0.113.13", outside: true }));
      check("a signal that does not come from one of our own pages does not count", await nothingNew());
      answers.push(await signal(ben.handle, { address: "198.51.100.1, 203.0.113.14" }));
      answers.push(await signal(ben.handle, { address: "not an address" }));
      check("a signal with no address that can be believed counts nothing", await nothingNew());
      answers.push(await signal(hiddenHost.handle, { address: "203.0.113.15" }));
      answers.push(await signal(waitingHost.handle, { address: "203.0.113.15" }));
      answers.push(await signal(declinedHost.handle, { address: "203.0.113.15" }));
      answers.push(await signal(handleOf("nobody"), { address: "203.0.113.15" }));
      check("a hidden page, a waiting page, a declined page and a handle nobody has count nothing", (await nothingNew()) && (await visitsOf(hiddenHost.id)) + (await visitsOf(waitingHost.id)) + (await visitsOf(declinedHost.id)) === 0);
      answers.push(await signal(mia.handle, { address: "203.0.113.16", jar: miaLogin.jar }));
      check("Mia herself, logged in, does not count on her own page", (await nothingNew()) && (await visitsOf(mia.id)) === 0);
      await signal(mia.handle, { address: "203.0.113.16" });
      check("logged out, the same browser counts like anyone", (await visitsOf(mia.id)) === 1, `${await visitsOf(mia.id)}`);
      check("every signal was answered the same way, with nothing: counted or not, switch on or off", new Set(answers).size === 1 && /^204\|[^|]*\|$/.test(answers[0]), [...new Set(answers)].join(" / "));
    }

    // ------------------------------------------------------------------------------------------------------------
    console.log("\n4. What one visit by a logged-in person writes");
    {
      const browser = `VisitsCheck-${RUN} ${ORDINARY}`;
      const address = "203.0.113.77";
      const before = await rowCounts();
      await signal(ida.handle, { address, browser, jar: anna.jar });
      const after = await rowCounts();
      check("only the two new tables changed: one mark, one total", changed(before, after) === "page_visit_days +1, page_visit_marks +1" && (await visitsOf(ida.id)) === 1, changed(before, after));
      const kept = JSON.stringify([await db.select().from(marks), await db.select().from(days)]);
      check("neither holds her account, her address or her browser's name", ![anna.id, address, `VisitsCheck-${RUN}`, "Mozilla"].some((part) => kept.includes(part)));
      const columns = (await db.execute(sql`select table_name, column_name from information_schema.columns where table_schema = 'public' and table_name in ('page_visit_marks', 'page_visit_days') order by table_name, column_name`)) as unknown as { table_name: string; column_name: string }[];
      check("a mark's row is the mark and its day, nothing else, not even the host; a total is host, day and number", columns.map((column) => `${column.table_name}.${column.column_name}`).join(" ") === "page_visit_days.day page_visit_days.host_id page_visit_days.visits page_visit_marks.day page_visit_marks.mark", columns.map((column) => `${column.table_name}.${column.column_name}`).join(" "));
    }

    // ------------------------------------------------------------------------------------------------------------
    console.log("\n5. The clean-up: yesterday's mark goes, the same browser counts again today, the totals stay");
    {
      const yesterday = new Date(Date.now() - DAY);
      const visit = (at: Date) => countVisit({ handle: kim.handle, viewerId: null, from: "website", address: "203.0.113.50", browser: ORDINARY, now: at });
      await visit(yesterday);
      await visit(yesterday);
      const oldMarks = async () => (await db.select({ rows: sql<number>`count(*)::int` }).from(marks).where(lt(marks.day, today())))[0].rows;
      check("a visit yesterday: counted once for yesterday, with a mark dated yesterday", (await visitsOf(kim.id, dayBack(1))) === 1 && (await oldMarks()) >= 1);
      await visit(new Date());
      check("the same browser counts again today, with yesterday's mark still there", (await visitsOf(kim.id)) === 1 && (await oldMarks()) >= 1);
      const todays = (await rowsIn("page_visit_marks")) - (await oldMarks());
      await deleteOldVisitMarks(new Date());
      check("the clean-up removes every mark from a day before today, and none of today's", (await oldMarks()) === 0 && (await rowsIn("page_visit_marks")) === todays, `${await rowsIn("page_visit_marks")} left, ${todays} of today`);
      check("the totals stay: yesterday's number is still there", (await visitsOf(kim.id, dayBack(1))) === 1);
      await visit(new Date());
      check("and today's mark still stops a repeat", (await visitsOf(kim.id)) === 1);
      await db.delete(days).where(eq(days.hostId, kim.id));
    }

    // ------------------------------------------------------------------------------------------------------------
    console.log("\n6. The words on Mia's page \"Insights\"");
    {
      const turnedOn = (at: Date) => db.update(schema.siteSwitches).set({ pageVisitsOnAt: at }).where(eq(schema.siteSwitches.id, 1));
      const total = (day: string, visits: number) => db.insert(days).values({ hostId: mia.id, day, visits }).onConflictDoUpdate({ target: [days.hostId, days.day], set: { visits } });
      /** A request for a call with Mia, sent to her at this moment (or never sent), that is over one way or another. */
      const request = async (customerId: string, requestedAt: Date | null, over: { source?: string; stage?: string; callId?: string } = {}) => {
        const startsAt = new Date(Date.now() + 3 * DAY);
        await db.insert(schema.bookings).values({ hostId: mia.id, customerId, startsAt, endsAt: new Date(startsAt.getTime() + 30 * MINUTE), lengthMinutes: 30, breakMinutes: 5, pricePer15Cents: 0, totalCents: 0, freeCancelMinutes: 0, stage: "declined", requestKey: randomUUID(), requestedAt, decidedAt: requestedAt, endedAt: requestedAt ?? now, endedReason: "visits check", ...over });
      };
      // Each time the website's lines are read, the app's home answer is read too: it must carry the very same lines
      // (part 2). The apps' own memberships switch is on for this, so that the members part is the website's.
      await setSwitches({ appMemberships: "on" });
      // Mia has no follower and no post. Her lines about visits stand on "Insights" and nowhere else, so they bring the link with them.
      const [homeWithLines, appHomeWithLines] = [await homeOf(), await asApp("/api/app/home", { jar: miaLogin.jar })];
      check("with lines about visits, her home page has the link \"Insights\", and so has the app's home answer", homeWithLines.html.includes("data-insights") && (appHomeWithLines.json as AppHome | null)?.hosting?.insights === "Insights", `${homeWithLines.html.includes("data-insights")} ${JSON.stringify((appHomeWithLines.json as AppHome | null)?.hosting?.insights)}`);
      const appDiffered: string[] = [];
      const linesNow = async () => {
        const [web, app] = [linesOn((await insightsOf()).html), await appLines()];
        if (JSON.stringify(web) !== JSON.stringify(app)) appDiffered.push(`website ${JSON.stringify(web)}, app ${JSON.stringify(app)}`);
        return web;
      };
      const same = (lines: string[] | null, expected: string[]) => JSON.stringify(lines) === JSON.stringify(expected);

      // The first days. Switched on a few minutes ago (and never before today began, so "today" is the day of switching on).
      const onAt = new Date(Math.max(Date.now() - 10 * MINUTE, startOfToday.getTime() + 2 * MINUTE));
      await turnedOn(onAt);
      await db.delete(days).where(eq(days.hostId, mia.id));
      await total(today(), 5);
      // A number from an earlier time the switch was on: the day before is not part of the first days.
      await total(dayBack(1), 9);
      await request(cory, new Date(onAt.getTime() - MINUTE));
      await request(dana, new Date(onAt.getTime() + MINUTE));
      const since = `${MONTHS[onAt.getUTCMonth()]} ${onAt.getUTCDate()}`;
      let lines = await linesNow();
      check("the first days: one line and the small line with \"Counted since\"; no second line, and no members part for a host without a membership", same(lines, ["Last 7 days: 5 visits to your page · 1 call request", `Visits are an estimate. Counted since ${since}.`]), JSON.stringify(lines));
      check("a request sent a minute before the switch was turned on is not in that number, and one sent a minute after is", lines?.[0].endsWith("· 1 call request") === true);
      await db.delete(schema.bookings).where(eq(schema.bookings.hostId, mia.id));

      // Long after switching on: both periods. Totals written in for 14 days (1 for today up to 14), and one day too old.
      await turnedOn(new Date(Date.now() - 20 * DAY));
      for (let back = 0; back < 14; back++) await total(dayBack(back), back + 1);
      await total(dayBack(14), 1000);
      const noon = (back: number) => new Date(startOfToday.getTime() - back * DAY + 12 * 60 * MINUTE);
      const startOfDay = (back: number) => new Date(startOfToday.getTime() - back * DAY);
      // The last 7 days: Cory twice (two requests by one customer are two), and one sent in the first moment of the
      // period. A member's booking that became a call is not a request here (plans/161-post-results.md, part 5, H).
      await request(cory, noon(2));
      await request(cory, noon(2), { stage: "ran_out" });
      const [call] = await db.insert(schema.calls).values({ hostId: mia.id, customerId: dana, startsAt: noon(1), endsAt: new Date(noon(1).getTime() + 30 * MINUTE), roomName: `visitscheck-${randomUUID()}`, cancelledAt: noon(1), cancelledBy: "visits check" }).returning();
      callIds.push(call.id);
      await request(dana, noon(3), { source: "member", stage: "accepted", callId: call.id });
      await request(eli, startOfDay(6));
      // What does not count either: a member's booking whose monthly payment failed, so that no call came of it; a request the
      // customer gave up at the card step, which was never sent; and one made by a check script.
      await request(fay, noon(2), { source: "member", stage: "ran_out" });
      await request(fay, null, { stage: "ran_out" });
      await request(gus, noon(2), { source: "admin" });
      // The 7 days before: the last moment of that period, and one in its middle. And one a moment too old for either.
      await request(eli, new Date(startOfDay(6).getTime() - 1));
      await request(fay, noon(10));
      await request(gus, new Date(startOfDay(13).getTime() - 1));
      lines = await linesNow();
      check("both periods, exactly: 28 and 77 visits, 3 and 2 call requests, and no members part", same(lines, ["Last 7 days: 28 visits to your page · 3 call requests", "The 7 days before: 77 visits · 2 call requests", "Visits are an estimate."]), JSON.stringify(lines));
      check("a member's booking is not among the requests, whether a call came of it or not (plans/161, part 5), and two requests by the same customer count as two", lines?.[0].includes("· 3 call requests") === true);

      // She offers a membership: the members part is there. One new member in the last 7 days; one who joined long ago.
      await setSwitches({ memberships: "everyone" });
      await db.insert(schema.membershipOffers).values({ hostId: mia.id, on: true, pricePer15Cents: 750, includedMinutes: 120 });
      lines = await linesNow();
      check("she offers a membership and has no new member: \"0 new members\" on both lines", same(lines, ["Last 7 days: 28 visits to your page · 3 call requests · 0 new members", "The 7 days before: 77 visits · 2 call requests · 0 new members", "Visits are an estimate."]), JSON.stringify(lines));
      await setSwitches({ memberships: "off" });
      lines = await linesNow();
      check("the founder switched memberships off: nobody can join, so there is no members part while both numbers are zero", same(lines, ["Last 7 days: 28 visits to your page · 3 call requests", "The 7 days before: 77 visits · 2 call requests", "Visits are an estimate."]), JSON.stringify(lines));
      await setSwitches({ memberships: "everyone" });
      await db.insert(schema.memberships).values([
        { hostId: mia.id, customerId: cory, status: "active", since: noon(2) },
        { hostId: mia.id, customerId: dana, status: "paused", since: new Date(Date.now() - 40 * DAY), pausedAt: noon(1) },
        { hostId: mia.id, customerId: eli, status: "invited" },
      ]);
      lines = await linesNow();
      check("one membership whose first month began in the last 7 days is \"1 new member\"; one from long ago, and an invitation, are not new", same(lines, ["Last 7 days: 28 visits to your page · 3 call requests · 1 new member", "The 7 days before: 77 visits · 2 call requests · 0 new members", "Visits are an estimate."]), JSON.stringify(lines));
      // The apps' own memberships switch off: the app's lines name no members, though the website's do (choice K).
      await setSwitches({ appMemberships: "off" });
      const [webWith, appWithout] = [linesOn((await insightsOf()).html), await appLines()];
      check("the lines stand on her page \"Insights\" only, not on her home page any more", linesOn((await homeOf()).html) === null && webWith !== null);
      check("with memberships switched off for the apps, the app's lines name no members, and the website's still do", same(appWithout === "no answer" ? null : appWithout, ["Last 7 days: 28 visits to your page · 3 call requests", "The 7 days before: 77 visits · 2 call requests", "Visits are an estimate."]) && webWith?.[0].endsWith("· 1 new member") === true, JSON.stringify(appWithout));
      await setSwitches({ appMemberships: "use_only" });
      const appUseOnly = await appLines();
      check("with \"use only\" for the apps, the members part is there as on the website", JSON.stringify(appUseOnly) === JSON.stringify(webWith), JSON.stringify(appUseOnly));
      await setSwitches({ appMemberships: "on" });
      await db.update(schema.membershipOffers).set({ on: false }).where(eq(schema.membershipOffers.hostId, mia.id));
      lines = await linesNow();
      check("she stops offering: the members part stays while one of the numbers is above zero", lines?.[0].endsWith("· 1 new member") === true && lines?.[1].endsWith("· 0 new members") === true, JSON.stringify(lines));

      // The 14th day after switching on (13 days ago): still the first days, though the last 7 days are whole.
      const thirteen = new Date(startOfDay(13).getTime() + 12 * 60 * MINUTE);
      await turnedOn(thirteen);
      lines = await linesNow();
      check("13 days after switching on: still no second line", same(lines, ["Last 7 days: 28 visits to your page · 3 call requests · 1 new member", `Visits are an estimate. Counted since ${MONTHS[thirteen.getUTCMonth()]} ${thirteen.getUTCDate()}.`]), JSON.stringify(lines));
      await turnedOn(new Date(startOfDay(14).getTime() + 12 * 60 * MINUTE));
      lines = await linesNow();
      check("14 days after: both lines, and the plain small line", lines?.length === 3 && lines[1].startsWith("The 7 days before: 77 visits") && lines[2] === "Visits are an estimate.", JSON.stringify(lines));

      // Her page hidden: no "Share your link", and no line.
      await db.update(schema.hostProfiles).set({ hidden: true }).where(eq(schema.hostProfiles.userId, mia.id));
      const [hidden, hiddenInsights] = [await homeOf(), await insightsOf()];
      check("with her page hidden there is no \"Share your link\" and no line, on her home page and on \"Insights\"", hidden.status === 200 && !hidden.html.includes("Share your link") && hiddenInsights.status === 200 && !hiddenInsights.html.includes("Share your link") && linesOn(hiddenInsights.html) === null);
      const hiddenInApp = await appLines();
      check("nor in the app's home answer", hiddenInApp === null, JSON.stringify(hiddenInApp));
      check("every time, the app's home answer carried the very lines of the website's page \"Insights\"", appDiffered.length === 0, appDiffered[0] ?? "");
      await db.update(schema.hostProfiles).set({ hidden: false }).where(eq(schema.hostProfiles.userId, mia.id));
      await db.delete(days).where(eq(days.hostId, mia.id));
    }

    // ------------------------------------------------------------------------------------------------------------
    console.log("\n7. A real browser");
    {
      /** One tab of the hidden Chrome, steered over its debugging port. It notes every signal the page sends. */
      const openTab = async (ordinaryName: boolean) => {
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
        let signals = 0;
        const waiting = new Map<number, (value: Record<string, unknown>) => void>();
        socket.onmessage = (event) => {
          const message = JSON.parse(String(event.data)) as { id?: number; result?: Record<string, unknown>; method?: string; params?: { request?: { url?: string; method?: string } } };
          if (message.id !== undefined) waiting.get(message.id)?.(message.result ?? {});
          else if (message.method === "Network.requestWillBeSent" && message.params?.request?.method === "POST" && message.params.request.url?.endsWith("/api/visits")) signals++;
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
        await chromeDo("Page.enable");
        await chromeDo("Network.enable");
        if (ordinaryName) await chromeDo("Network.setUserAgentOverride", { userAgent: ORDINARY });
        return {
          chromeDo,
          inPage,
          signals: () => signals,
          toFront: () => chromeDo("Page.bringToFront"),
          /** Opens a path and waits until the page is there and has had a moment to run its scripts. */
          open: async (path: string) => {
            await chromeDo("Page.navigate", { url: `${BASE}${path}` });
            const there = await until(async () => (await inPage<string>("location.pathname + '|' + document.readyState")) === `${path}|complete`, 80);
            if (!there) throw new Error(`The browser never finished loading ${path}.`);
            await pause(1500);
          },
          close: () => socket.close(),
        };
      };

      const tab = await openTab(true);
      await tab.toFront();
      check("the tab is given an ordinary browser's name", (await tab.inPage<string>("navigator.userAgent")) === ORDINARY);

      await setPageVisits(false);
      await tab.open(`/h/${jo.handle}`);
      check("while the switch is off, the page sends no signal", tab.signals() === 0 && (await visitsOf(jo.id)) === 0, `${tab.signals()} sent`);
      await setPageVisits(true);

      await tab.chromeDo("Page.navigate", { url: `${BASE}/h/${jo.handle}` });
      const counted = await until(async () => (await visitsOf(jo.id)) === 1);
      await pause(1000);
      check("opening Jo's page raises her number by one within a moment, with one signal", counted && (await visitsOf(jo.id)) === 1 && tab.signals() === 1, `${await visitsOf(jo.id)} visits, ${tab.signals()} sent`);
      await tab.chromeDo("Page.reload");
      const again = await until(async () => tab.signals() === 2);
      await pause(1000);
      check("loading it again sends the signal again, and the number stays", again && (await visitsOf(jo.id)) === 1, `${await visitsOf(jo.id)} visits, ${tab.signals()} sent`);

      // As a preview robot does: the page is fetched and its scripts never run. With a robot's name, and with a person's.
      const fetched = await Promise.all([ORDINARY, "facebookexternalhit/1.1"].map((name) => fetch(`${BASE}/h/${lee.handle}`, { headers: { "user-agent": name, "x-forwarded-for": "203.0.113.90" } }).then((reply) => reply.status)));
      await pause(1500);
      check("fetching a page without running its scripts counts nothing", fetched.join() === "200,200" && (await visitsOf(lee.id)) === 0, `${fetched.join()}; ${await visitsOf(lee.id)} visits`);

      // A tab in the background: another tab comes to the front, and the first one opens Kim's page behind it.
      const front = await openTab(true);
      await front.toFront();
      await pause(500);
      const hiddenNow = (await tab.inPage<string>("document.visibilityState")) === "hidden";
      check("(the first tab is in the background now, and says so)", hiddenNow);
      const sentBefore = tab.signals();
      await tab.open(`/h/${kim.handle}`);
      await pause(1500);
      check("a page opened in a background tab sends nothing and counts nothing", hiddenNow && tab.signals() === sentBefore && (await visitsOf(kim.id)) === 0, `${tab.signals() - sentBefore} sent, ${await visitsOf(kim.id)} visits`);
      await tab.toFront();
      const shown = await until(async () => (await visitsOf(kim.id)) === 1);
      await pause(1000);
      check("brought to the front, it counts, once", shown && (await visitsOf(kim.id)) === 1 && tab.signals() === sentBefore + 1, `${await visitsOf(kim.id)} visits, ${tab.signals() - sentBefore} sent`);

      // The hidden browser's own name left in place: it calls itself "headless", which the robot list refuses.
      const own = await openTab(false);
      await own.toFront();
      const ownName = await own.inPage<string>("navigator.userAgent");
      await own.chromeDo("Page.navigate", { url: `${BASE}/h/${lee.handle}` });
      const told = await until(async () => own.signals() === 1);
      await pause(1500);
      check("with its own name (\"headless\") the browser sends the signal and it counts nothing: the robot list at work", /headless/i.test(ownName) && told && (await visitsOf(lee.id)) === 0, `${own.signals()} sent, ${await visitsOf(lee.id)} visits`);

      // Mia opens her own page, logged in: the page does not even send the signal.
      await tab.toFront();
      for (const [name, value] of miaLogin.jar) await tab.chromeDo("Network.setCookie", { name, value, url: BASE });
      const sentBeforeOwn = tab.signals();
      await tab.open(`/h/${mia.handle}`);
      check("Mia's own page, opened while she is logged in, sends no signal and counts nothing", tab.signals() === sentBeforeOwn && (await visitsOf(mia.id)) === 0, `${tab.signals() - sentBeforeOwn} sent`);

      tab.close();
      front.close();
      own.close();
    }

    // ------------------------------------------------------------------------------------------------------------
    console.log("\n8. The phone apps: the signal through the apps' gate");
    {
      const told = await appPage(nia.handle, anna.jar);
      const toldNobody = await appPage(nia.handle);
      check("Nia's page tells the app to send the signal: to Anna, signed in, and to someone who is not", told.page?.tellVisit === true && toldNobody.page?.tellVisit === true, `${String(told.page?.tellVisit)}, ${String(toldNobody.page?.tellVisit)}`);
      const own = await appPage(mia.handle, miaLogin.jar);
      check("Mia's own page does not", own.status === 200 && own.page?.own === true && own.page.tellVisit === false, `status ${own.status}, tellVisit ${String(own.page?.tellVisit)}`);
      // New terms she has not accepted yet: she looks at pages as a guest, and is still the host of her own.
      await db.update(schema.user).set({ termsVersion: "an-older-version" }).where(eq(schema.user.id, mia.id));
      const ownAsGuest = await appPage(mia.handle, miaLogin.jar);
      await db.update(schema.user).set({ termsVersion: generalStamp(new Date()) }).where(eq(schema.user.id, mia.id));
      check("nor while she has new terms still to accept: the page reads as to a guest, and still does not tell the app to send the signal", ownAsGuest.status === 200 && ownAsGuest.page?.own === false && ownAsGuest.page.tellVisit === false, `status ${ownAsGuest.status}, own ${String(ownAsGuest.page?.own)}, tellVisit ${String(ownAsGuest.page?.tellVisit)}`);
      check("reading a host's page counts nothing: only the signal does", (await visitsOf(nia.id)) === 0, `${await visitsOf(nia.id)}`);

      const appAnswers: string[] = [];
      appAnswers.push(await appSignal(nia.handle, { address: "203.0.113.120", jar: anna.jar }));
      check("the app's signal counts once", (await visitsOf(nia.id)) === 1, `${await visitsOf(nia.id)}`);
      appAnswers.push(await appSignal(nia.handle, { address: "203.0.113.120", jar: anna.jar }));
      await Promise.all([appSignal(nia.handle, { address: "203.0.113.120" }), appSignal(nia.handle, { address: "203.0.113.120" })]);
      check("and still once after more signals from the same phone, signed in or not", (await visitsOf(nia.id)) === 1, `${await visitsOf(nia.id)}`);
      await appSignal(nia.handle, { address: "203.0.113.121" });
      check("another address counts", (await visitsOf(nia.id)) === 2, `${await visitsOf(nia.id)}`);
      await appSignal(nia.handle, { address: "203.0.113.121", phone: "ios 1.0.0" });
      check("the other kind of phone on the same address counts", (await visitsOf(nia.id)) === 3, `${await visitsOf(nia.id)}`);

      const [daysBefore, marksCount] = [await rowsIn("page_visit_days"), await rowsIn("page_visit_marks")];
      const nothingNew = async () => (await rowsIn("page_visit_days")) === daysBefore && (await rowsIn("page_visit_marks")) === marksCount;
      appAnswers.push(await appSignal(mia.handle, { address: "203.0.113.122", jar: miaLogin.jar }));
      check("Mia's own page, signed in, does not count", (await nothingNew()) && (await visitsOf(mia.id)) === 0);
      appAnswers.push(await appSignal(hiddenHost.handle, { address: "203.0.113.123" }));
      appAnswers.push(await appSignal(waitingHost.handle, { address: "203.0.113.123" }));
      appAnswers.push(await appSignal(handleOf("nobody"), { address: "203.0.113.123" }));
      check("a hidden page, a waiting page and a handle nobody has count nothing", await nothingNew());
      appAnswers.push(await appSignal(nia.handle, { address: "198.51.100.1, 203.0.113.124" }));
      check("a signal with no address that can be believed counts nothing", await nothingNew());
      await setPageVisits(false);
      appAnswers.push(await appSignal(nia.handle, { address: "203.0.113.125" }));
      check("with the switch off, the app's signal counts nothing", await nothingNew());
      await setPageVisits(true);
      check("every signal of the app was answered the same way, with an empty answer: counted or not, switch on or off", new Set(appAnswers).size === 1 && appAnswers[0] === "200|{}", [...new Set(appAnswers)].join(" / "));
      const notTheApp = await appSignal(nia.handle, { address: "203.0.113.126", asBrowser: true });
      check("a request that does not come in the app's way is turned away at the gate and counts nothing", notTheApp.startsWith("403|") && (await nothingNew()), notTheApp.slice(0, 60));

      // What one visit from the app by a signed-in person writes.
      const before = await rowCounts();
      const hanaBefore = await visitsOf(hana.id);
      await appSignal(hana.handle, { address: "203.0.113.130", jar: anna.jar });
      const after = await rowCounts();
      // (Hana has a number for today already, so her row is changed, not added: the number itself is looked at.)
      check("one visit from the app by a signed-in person raises the host's number by one, and changes the two new tables and no other", (await visitsOf(hana.id)) === hanaBefore + 1 && (changed(before, after) === "page_visit_marks +1" || changed(before, after) === "page_visit_days +1, page_visit_marks +1"), `${hanaBefore} to ${await visitsOf(hana.id)}; ${changed(before, after)}`);
      const kept = JSON.stringify([await db.select().from(marks), await db.select().from(days)]);
      check("and neither holds her account, her address or the app's name for itself", ![anna.id, "203.0.113.130", `${APP_NAME} app`, "android"].some((part) => kept.includes(part)));
    }
  } finally {
    chrome.kill();
    const ids = made.length ? made : ["-"];
    // The switches as they were, and no mark of this run left behind.
    await setSwitches({ memberships: membershipsBefore, appMemberships: appMembershipsBefore });
    await db.update(schema.siteSwitches).set({ pageVisitsOnAt: switchBefore }).where(eq(schema.siteSwitches.id, 1));
    await db.delete(marks).where(marksBefore.length ? notInArray(marks.mark, marksBefore) : undefined);
    await db.delete(days).where(inArray(days.hostId, ids));
    await db.delete(schema.memberships).where(inArray(schema.memberships.hostId, ids));
    await db.delete(schema.membershipOffers).where(inArray(schema.membershipOffers.hostId, ids));
    await db.delete(schema.bookings).where(or(inArray(schema.bookings.hostId, ids), inArray(schema.bookings.customerId, ids)));
    if (callIds.length) await db.delete(schema.calls).where(inArray(schema.calls.id, callIds));
    await db.delete(schema.hostProfiles).where(inArray(schema.hostProfiles.userId, ids));
    await db.delete(schema.emailOutbox).where(like(schema.emailOutbox.to, `visitscheck-${RUN}-%`));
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
