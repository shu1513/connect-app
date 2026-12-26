/**
 * Testing tool: the admin search box and a person's page, as a real browser draws them and as a real admin uses
 * them (plans/178-admin-for-a-support-team.md, part 1). scripts/admin-people-check.ts proves what is read from the
 * database; this tool signs in as the test admin (password and six-digit code), opens the pages in a hidden Chrome,
 * steered over Chrome's own debugging port the way scripts/add-to-calendar-browser-check.ts does, and looks at:
 *
 *   - the search box stands on the admin pages; a name typed into it draws the person under the box, and what was
 *     typed is not in the page's address; too little, nobody, and an unknown report number each get their words;
 *     a request's id leads to the request's page for staff;
 *   - a found line opens the person's page: name, standing, the seven lists with their counts;
 *   - "Pause", pressed on the person's page, pauses the account and answers on that same page; so do "Lift the
 *     pause", "Close account" and "Open again"; each is in the page's History list and in the database;
 *   - a host's page has her host part, and "Suspend her page" answers there;
 *   - an admin's own page has no such buttons;
 *   - the list of everybody on "People" has the person, and its "Paused" choice only paused people;
 *   - phone-sized, the person's page is no wider than the window;
 *   - somebody who is not signed in, and a signed-in customer, get none of it.
 *
 * It makes its own people straight in the database and removes them. It empties the count of sign-in attempts, so
 * it only runs against a database made for checking (its name must end in "_check"), with the app running on that
 * same database, and the test admin made and secured there (`npm run seed`, scripts/secure-test-admin.ts). It needs
 * Google Chrome on this computer (CHROME=/path/to/chrome otherwise).
 *
 * Usage: DATABASE_URL=…/something_check npx tsx scripts/admin-people-browser-check.ts --app=http://localhost:3210
 *        … --pictures=/some/folder   (also saves pictures of the pages there)
 */
import { config } from "dotenv";
config({ path: ".env.local", quiet: true });

import { spawn } from "node:child_process";
import { randomUUID } from "node:crypto";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { eq, inArray, or, sql } from "drizzle-orm";
import { TERMS_VERSION } from "../src/lib/terms";
import { requireLocalDatabase } from "./local-only";
import { totpCode } from "./totp";

const argOf = (name: string) => process.argv.find((arg) => arg.startsWith(`--${name}=`))?.slice(name.length + 3);
const BASE = argOf("app")?.replace(/\/$/, "") ?? "http://localhost:3000";
const PICTURES = argOf("pictures") ?? null;
const CHROME = process.env.CHROME ?? "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";
const RUN = randomUUID().slice(0, 8);
const MIN = 60_000;
const PORT = 9300 + Math.floor(Math.random() * 600);

let failures = 0;
function check(label: string, ok: boolean, detail = "") {
  console.log(`${ok ? "  ok  " : " FAIL "} ${label}${detail ? `  (${detail})` : ""}`);
  if (!ok) failures++;
}
const pause = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

type Jar = Map<string, string>;
/** A request the way a browser on our own site sends it; the cookies it sets are kept in `jar`. */
async function send(path: string, options: { body?: unknown; jar?: Jar } = {}): Promise<{ status: number; text: string }> {
  const headers: Record<string, string> = { origin: BASE, "sec-fetch-site": "same-origin" };
  if (options.body !== undefined) headers["content-type"] = "application/json";
  if (options.jar?.size) headers.cookie = [...options.jar].map(([k, v]) => `${k}=${v}`).join("; ");
  const response = await fetch(`${BASE}${path}`, { method: options.body !== undefined ? "POST" : "GET", headers, body: options.body !== undefined ? JSON.stringify(options.body) : undefined, redirect: "manual" });
  for (const cookie of response.headers.getSetCookie()) {
    const [pair, ...attrs] = cookie.split(";");
    const at = pair.indexOf("=");
    const name = pair.slice(0, at).trim();
    const value = pair.slice(at + 1);
    if (!value || attrs.some((a) => /max-age=0/i.test(a))) options.jar?.delete(name);
    else options.jar?.set(name, value);
  }
  return { status: response.status, text: await response.text() };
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
  if ((await send("/login").catch(() => null))?.status !== 200) throw new Error(`The app is not running at ${BASE}. Start it first.`);

  const lines = readFileSync("test-accounts.local.md", "utf8").split("\n");
  const adminPassword = lines.find((line) => line.includes("admin@test.local"))?.split("|").map((cell) => cell.trim())[3] ?? "";
  const customerPassword = lines.find((line) => line.includes("customer@test.local"))?.split("|").map((cell) => cell.trim())[3] ?? "";
  const adminSecret = lines.find((line) => line.startsWith("admin TOTP secret:"))?.replace("admin TOTP secret:", "").trim();
  if (!adminPassword || !adminSecret) throw new Error("Run `npm run seed` and `npx tsx scripts/secure-test-admin.ts` first.");
  const [admin] = await db.select().from(schema.user).where(eq(schema.user.email, "admin@test.local"));
  if (!admin) throw new Error("Run `npm run seed` first.");

  const now = new Date();
  const people: string[] = [];
  const bookings: string[] = [];
  const profile = mkdtempSync(join(tmpdir(), "admin-people-browser-check-"));
  // A Chrome of its own, with its own empty profile: no login of anyone's browser is touched.
  const chrome = spawn(CHROME, ["--headless=new", `--remote-debugging-port=${PORT}`, `--user-data-dir=${profile}`, "--no-first-run", "--lang=en-US", "about:blank"], { stdio: "ignore" });

  async function person(name: string) {
    const id = `apb-${RUN}-${people.length}`;
    const email = `apb-${RUN}-${people.length}@example.test`;
    await db.insert(schema.user).values({ id, name, email, emailVerified: true, adultConfirmedAt: now, termsAcceptedAt: now, termsVersion: TERMS_VERSION, timeZone: "America/New_York" });
    people.push(id);
    return { id, name, email };
  }
  const userRow = async (id: string) => (await db.select().from(schema.user).where(eq(schema.user.id, id)))[0];
  const actionsOn = async (id: string) => (await db.select({ action: schema.adminActions.action }).from(schema.adminActions).where(eq(schema.adminActions.targetUserId, id))).map((row) => row.action);

  try {
    await db.delete(schema.rateLimit);
    const sam = await person(`Sam Parkq${RUN}`);
    const maya = await person(`Maya Linq${RUN}`);
    const handle = `apb_${RUN}_maya`;
    await db.insert(schema.hostProfiles).values({ userId: maya.id, handle, handleKey: handle.replace(/_/g, ""), displayName: `Maya Linq${RUN} Live`, pricePer15Cents: 2500, status: "approved", usConfirmedAt: now });
    const startsAt = new Date(Math.floor((now.getTime() + 3 * 24 * 60 * MIN) / 1000) * 1000);
    const [request] = await db
      .insert(schema.bookings)
      .values({ hostId: maya.id, customerId: sam.id, startsAt, endsAt: new Date(startsAt.getTime() + 30 * MIN), lengthMinutes: 30, breakMinutes: 5, pricePer15Cents: 2500, totalCents: 5000, freeCancelMinutes: 0, note: `A note for the check ${RUN}`, stage: "waiting", source: "customer", requestKey: randomUUID(), requestedAt: now })
      .returning();
    bookings.push(request.id);

    // The admin signs in the way the login form does: password, then the six-digit code.
    const staff: Jar = new Map();
    const first = await send("/api/auth/sign-in/email", { body: { email: "admin@test.local", password: adminPassword }, jar: staff });
    const second = await send("/api/auth/two-factor/verify-totp", { body: { code: totpCode(adminSecret), trustDevice: false }, jar: staff });
    if (first.status !== 200 || second.status !== 200) throw new Error(`Could not sign in as the test admin: ${first.status}, ${second.status}`);

    // ----------------------------------------------------------------------
    console.log("\n1. Somebody who is not signed in");
    {
      const personPage = await send(`/admin/people/${sam.id}`);
      const requestPage = await send(`/admin/requests/${request.id}`);
      const none = (page: { status: number; text: string }) => !page.text.includes(sam.email) && !page.text.includes(sam.name) && !page.text.includes("data-person=") && !page.text.includes("data-admin-request");
      check("is sent to the login page for the person's page and for the request's, and gets nothing of either", personPage.status === 307 && requestPage.status === 307 && none(personPage) && none(requestPage), `${personPage.status}, ${requestPage.status}`);
      // A signed-in customer: a real account, and not an admin.
      const visitor: Jar = new Map();
      const visitorIn = await send("/api/auth/sign-in/email", { body: { email: "customer@test.local", password: customerPassword }, jar: visitor });
      const asCustomer = [await send(`/admin/people/${sam.id}`, { jar: visitor }), await send(`/admin/requests/${request.id}`, { jar: visitor }), await send("/admin/people", { jar: visitor })];
      check("a signed-in customer gets \"not found\" for the person's page, the request's and the list of everybody", visitorIn.status === 200 && asCustomer.every((page) => page.status === 404 && none(page) && !page.text.includes("data-people-line")), `${visitorIn.status}; ${asCustomer.map((page) => page.status).join(", ")}`);
    }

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
    const textOf = async (selector: string) => ((await inPage<string>(`document.querySelector(${JSON.stringify(selector)})?.textContent ?? ""`)) ?? "").replace(/\s+/g, " ").trim();
    const count = (selector: string) => inPage<number>(`document.querySelectorAll(${JSON.stringify(selector)}).length`);
    /** Waits until the expression is true in the page. False when it never is. */
    const until = async (expression: string) => {
      for (let i = 0; i < 80; i++) {
        if (await inPage<boolean>(`Boolean(${expression})`).catch(() => false)) return true;
        await pause(250);
      }
      return false;
    };
    const open = async (path: string, mark: string, width = 1200) => {
      await chromeDo("Emulation.setDeviceMetricsOverride", { width, height: 1400, deviceScaleFactor: 1, mobile: width < 500 });
      await chromeDo("Page.navigate", { url: `${BASE}${path}` });
      if (!(await until(`document.readyState === "complete" && document.querySelector(${JSON.stringify(mark)}) !== null`))) throw new Error(`${path} was never drawn in the browser (no ${mark}).`);
      // The page's own script has to take the forms over before one is pressed.
      await pause(600);
    };
    const picture = async (name: string) => {
      if (!PICTURES) return;
      const shot = await chromeDo("Page.captureScreenshot", { format: "png", captureBeyondViewport: false });
      writeFileSync(join(PICTURES, `${name}.png`), Buffer.from(String(shot.data), "base64"));
    };
    /** Types into the search box and presses "Search"; waits for the box's answer to change. */
    const search = async (typed: string) => {
      const before = await inPage<string>(`document.querySelector("[data-admin-search]").dataset.asked ?? ""`);
      await inPage(`(() => { const box = document.querySelector("[data-admin-search]"); box.querySelector("input[name=q]").value = ${JSON.stringify(typed)}; box.querySelector("button[type=submit]").click(); })()`);
      await until(`document.querySelector("[data-admin-search] button[type=submit]")?.disabled === false && document.querySelector("[data-admin-search]").dataset.asked !== ${JSON.stringify(before)}`);
      await pause(150);
    };
    /** Presses the button of a form on the page and waits for the page that answers. */
    const press = async (selector: string, answered: string) => {
      await inPage(`document.querySelector(${JSON.stringify(selector)}).click()`);
      return until(`document.readyState === "complete" && ${answered}`);
    };

    /**
     * Whether one choice of the list of everybody has a line, on any of its pages: walks them with "Next", as an
     * admin would. `standings`: the last words of every line it passed are added to it.
     */
    const inList = async (show: string, line: string, standings: string[] = []) => {
      await open(`/admin/people${show === "everyone" ? "" : `?show=${show}`}`, "[data-people-shows]");
      for (let page = 1; page < 200; page++) {
        standings.push(...(await inPage<string[]>(`[...document.querySelectorAll("[data-people-line] span:last-child")].map((one) => one.textContent)`)));
        if ((await count(line)) > 0) return true;
        const next = await inPage<string | null>(`[...document.querySelectorAll("#everyone ~ p a")].find((link) => link.textContent.trim() === "Next")?.getAttribute("href") ?? null`);
        if (!next) return false;
        await open(next, `[data-people-shows]`);
        if (!(await until(`new URLSearchParams(location.search).get("page") === "${page + 1}"`))) return false;
      }
      return false;
    };

    await chromeDo("Page.enable");
    await chromeDo("Network.enable");
    await chromeDo("Emulation.setTimezoneOverride", { timezoneId: "America/New_York" });
    for (const [name, value] of staff) await chromeDo("Network.setCookie", { name, value, url: BASE });

    // ----------------------------------------------------------------------
    console.log("\n2. The search box");
    {
      await open("/admin", "[data-admin-search]");
      check("the admin's first page has the search box", (await count("[data-admin-search] input[name=q]")) === 1);
      await open("/admin/people", "[data-admin-search]");
      await search(`PARKQ${RUN} sam`);
      await picture("1-search");
      const found = await textOf("[data-admin-search-found]");
      check("a name, typed in other capitals and another order, draws the person under the box", (await count("[data-admin-search-found] li")) === 1 && found.includes(sam.name) && found.includes(sam.email) && found.includes("Customer"), found);
      const address = await inPage<string>("location.href");
      check("what was typed is not in the page's address", address === `${BASE}/admin/people`, address);
      await search("x");
      check("one letter: asked for more", (await textOf("[data-admin-search-said]")) === "Type two letters or more." && (await count("[data-admin-search-found]")) === 0);
      await search(`nobody-${RUN}-is-called-this`);
      check("nobody matches: said so", (await textOf("[data-admin-search-said]")) === "Nobody found.");
      await search("R-2000000000");
      check("an unknown report number: said so", (await textOf("[data-admin-search-said]")) === "No report has that number.");
      await inPage(`(() => { const box = document.querySelector("[data-admin-search]"); box.querySelector("input[name=q]").value = ${JSON.stringify(request.id)}; box.querySelector("button[type=submit]").click(); })()`);
      const led = await until(`location.pathname === "/admin/requests/${request.id}" && document.querySelector("[data-admin-request]") !== null`);
      const requestWords = await textOf("[data-admin-request]");
      check("a request's id leads to the request for staff: its two people, its price, where it stands", led && requestWords.includes(sam.name) && requestWords.includes(maya.name) && requestWords.includes("\$50.00") && requestWords.includes("waiting for the host"), requestWords);
      check("the note the customer wrote to the host is not on it: staff read that only in a report", led && !(await inPage<string>("document.body.textContent")).includes(`A note for the check ${RUN}`));
      await picture("2-request");
    }

    // ----------------------------------------------------------------------
    console.log("\n3. A person's page");
    const samPage = `/admin/people/${sam.id}`;
    {
      check("the list of everybody has the person, as a link to their page", await inList("everyone", `[data-people-line="${sam.id}"] a[href="${samPage}"]`));
      await open("/admin/people", "[data-people-list]");
      await search(`parkq${RUN}`);
      const opened = await press("[data-admin-search-found] a", `location.pathname === ${JSON.stringify(samPage)} && document.querySelector("[data-person]") !== null`);
      await pause(600);
      await picture("3-person");
      check("a found line opens the person's page", opened && (await textOf("h1")) === sam.name && (await textOf("[data-person-standing]")) === "Customer");
      const titles = await inPage<string[]>(`[...document.querySelectorAll("[data-person-list] h2")].map((title) => title.textContent.replace(/\\s+/g, " ").trim())`);
      check("its seven lists, each with its count", titles.join("|") === "Calls (0)|Requests (1)|Memberships (0)|Tips and contributions (0)|Reports (0)|Emails (0)|History (0)", titles.join("|"));
      check("the request is a link to the request for staff", (await count(`[data-person-list="requests"] a[href="/admin/requests/${request.id}"]`)) === 1);
      check('nobody without a call is offered "Refund a call"', (await count(`[data-person-steps] a[href^="/admin/refund"]`)) === 0);
    }

    // ----------------------------------------------------------------------
    console.log("\n4. The buttons answer on the person's page");
    {
      const onSamPage = `location.pathname === ${JSON.stringify(samPage)}`;
      await inPage(`document.querySelector("[data-person-pause] summary").click()`);
      await picture("4-pause-open");
      const paused = await press("[data-person-pause] button[type=submit]", `${onSamPage} && document.querySelector("[data-person-paused]") !== null`);
      await picture("5-paused");
      const row = await userRow(sam.id);
      check('"Pause": the account is paused, and the answer stands on the person\'s page', paused && row.pausedAt !== null && (await textOf("[role=status]")).startsWith("The account is paused") && (await textOf("[data-person-standing]")) === "Customer · Paused", await textOf("[role=status]"));
      check("the request that was waiting has ended, and the pause is in History", (await db.select().from(schema.bookings).where(eq(schema.bookings.id, request.id)))[0].stage !== "waiting" && (await textOf('[data-person-list="history"] h2')) === "History (1)" && (await textOf('[data-person-list="emails"] h2')) === "Emails (1)", await textOf('[data-person-list="history"]'));
      check('a paused account has "Lift the pause" and no "Pause"', (await count("[data-person-lift]")) === 1 && (await count("[data-person-pause]")) === 0);
      await pause(600);
      const lifted = await press("[data-person-lift] button", `${onSamPage} && document.querySelector("[data-person-paused]") === null && document.querySelector("[role=status]") !== null`);
      check('"Lift the pause": lifted, answered on the same page', lifted && (await userRow(sam.id)).pausedAt === null && (await textOf("[role=status]")) === "The pause is lifted." && (await textOf("[data-person-standing]")) === "Customer", await textOf("[role=status]"));
      await pause(600);
      await inPage(`(() => { const form = document.querySelector("[data-person-close] form"); form.querySelector("select[name=ruleKey]").value = "own_request"; })()`);
      const closed = await press("[data-person-close] button[type=submit]", `${onSamPage} && document.querySelector("[data-person-closed]") !== null`);
      check('"Close account" at the person\'s own request: closed, answered on the same page', closed && (await userRow(sam.id)).closedAt !== null && (await textOf("[data-person-standing]")) === "Customer · Closed" && (await textOf("[data-person-closed]")).includes("You asked us to close your account."), await textOf("[role=status]"));
      check('a closed account has "Open again" and neither "Pause" nor "Close account"', (await count("[data-person-reopen]")) === 1 && (await count("[data-person-pause]")) === 0 && (await count("[data-person-close]")) === 0);
      await pause(600);
      const reopened = await press("[data-person-reopen] button", `${onSamPage} && document.querySelector("[data-person-closed]") === null && document.querySelector("[role=status]") !== null`);
      check('"Open again": open, answered on the same page', reopened && (await userRow(sam.id)).closedAt === null && (await textOf("[data-person-standing]")) === "Customer", await textOf("[role=status]"));
      const done = await actionsOn(sam.id);
      check("each step is in the record of staff actions, and the page's History has all of them", done.length === 4 && (await textOf('[data-person-list="history"] h2')) === "History (4)", done.join(", "));
      // A form with an address of another kind in "from" goes back to its own list: the field cannot send staff anywhere else.
      await inPage(`document.querySelector("[data-person-pause] input[name=from]").value = "https://example.test/admin/people/x"`);
      const elsewhere = await press("[data-person-pause] button[type=submit]", `location.pathname === "/admin/reports" && document.querySelector("[role=status]") !== null`);
      check('a form whose "from" is not a person\'s page answers on "Reports"', elsewhere && (await userRow(sam.id)).pausedAt !== null, await inPage<string>("location.pathname"));
    }

    // ----------------------------------------------------------------------
    console.log("\n5. A host's page, an admin's page, the list's choices, a phone");
    {
      const mayaPage = `/admin/people/${maya.id}`;
      await open(mayaPage, "[data-person-host]");
      await picture("6-host");
      check("a host's page says Host and has her host part: handle and Live", (await textOf("[data-person-standing]")) === "Host" && (await textOf("[data-person-host]")).includes(`@${handle}`) && (await textOf("[data-person-host-status]")) === "Live");
      await inPage(`(() => { const form = document.querySelector("[data-person-suspend] form"); form.querySelector("select[name=ruleKey]").selectedIndex = 1; form.querySelector("input[name=reasonNote]").value = "A sentence for the check."; })()`);
      const suspended = await press("[data-person-suspend] button[type=submit]", `location.pathname === ${JSON.stringify(mayaPage)} && document.querySelector("[data-person-host-status]")?.textContent === "Suspended"`);
      const [hers] = await db.select({ status: schema.hostProfiles.status }).from(schema.hostProfiles).where(eq(schema.hostProfiles.userId, maya.id));
      check('"Suspend her page": suspended, answered on her page', suspended && hers.status === "suspended" && (await textOf("[role=status]")).startsWith("The profile is suspended"), await textOf("[role=status]"));
      check("a suspended page without a passed ID check says that it cannot be approved yet", (await textOf("[data-person-approve]")).includes("Identity not confirmed"));

      await open(`/admin/people/${admin.id}`, "[data-person]");
      check("an admin's own page says Admin and has no buttons", (await textOf("[data-person-standing]")).endsWith("· Admin") && (await count("[data-person-steps]")) === 0);

      const standings: string[] = [];
      const pausedHasSam = await inList("paused", `[data-people-line="${sam.id}"]`, standings);
      // (An account that was paused and then closed says "Closed": it is in this list too.)
      check('the list\'s "Paused" choice has the paused person, and nobody who is neither paused nor closed', pausedHasSam && standings.every((words) => words.includes("Paused") || words.includes("Closed")), [...new Set(standings)].join("|"));
      check('its "Hosts" choice has the host and not the customer', (await inList("hosts", `[data-people-line="${maya.id}"]`)) && !(await inList("hosts", `[data-people-line="${sam.id}"]`)));

      await open(samPage, "[data-person]", 375);
      await picture("7-phone");
      const widths = await inPage<{ page: number; window: number }>("({ page: document.documentElement.scrollWidth, window: window.innerWidth })");
      check("phone-sized, the person's page is no wider than the window", widths.page <= widths.window, `${widths.page} in ${widths.window}`);

      check("no account has that number: not found", (await send(`/admin/people/apb-${RUN}-nobody`, { jar: staff })).status === 404);
    }

    // ----------------------------------------------------------------------
    console.log("\n6. The menu (plans/178, part 2): beside the page on a wide screen, on top on a phone");
    {
      /** Where the menu and the page's title stand, and whether the menu's lines are side by side or under each other. */
      const layout = () =>
        inPage<{ menuRight: number; menuBottom: number; titleLeft: number; titleTop: number; firstTop: number; lastTop: number; page: number; window: number; open: string }>(
          `(() => { const menu = document.querySelector("[data-admin-menu]"); const links = [...menu.querySelectorAll("a")]; const m = menu.getBoundingClientRect(); const t = document.querySelector("h1").getBoundingClientRect(); return { menuRight: m.right, menuBottom: m.bottom, titleLeft: t.left, titleTop: t.top, firstTop: links[0].getBoundingClientRect().top, lastTop: links.at(-1).getBoundingClientRect().top, page: document.documentElement.scrollWidth, window: window.innerWidth, open: menu.querySelector("[aria-current=page]")?.textContent ?? "" }; })()`,
        );
      for (const [path, name, title] of [["/admin", "8-to-do", "To do"], ["/admin/payments", "9-payments", "Payments"], ["/admin/settings", "10-settings", "Settings"], ["/admin/posts", "11-posts", "Posts"], ["/admin/history", "12-history", "History"], ["/admin/reports", "13-reports", "Reports"]] as const) {
        await open(path, "[data-admin-menu]");
        await picture(name);
        const wide = await layout();
        check(`${title}, wide: the menu is a column left of the page, with its own line marked`, wide.menuRight <= wide.titleLeft && wide.lastTop > wide.firstTop + 200 && wide.open === title && wide.page <= wide.window, JSON.stringify(wide));
      }
      for (const [path, name] of [["/admin", "14-to-do-phone"], ["/admin/payments", "15-payments-phone"], ["/admin/settings", "16-settings-phone"]] as const) {
        await open(path, "[data-admin-menu]", 375);
        await picture(name);
        const narrow = await layout();
        check(`${path}, phone-sized: the menu is rows on top of the page, and the page is no wider than the window`, narrow.menuBottom <= narrow.titleTop && narrow.lastTop < narrow.firstTop + 200 && narrow.page <= narrow.window, JSON.stringify(narrow));
      }
    }
    socket.close();
  } finally {
    chrome.kill();
    const ids = people.length ? people : ["-"];
    const emails = (await db.select({ email: schema.user.email }).from(schema.user).where(inArray(schema.user.id, ids))).map((row) => row.email);
    if (emails.length) await db.delete(schema.emailOutbox).where(inArray(schema.emailOutbox.to, emails));
    await db.delete(schema.adminActions).where(inArray(schema.adminActions.targetUserId, ids));
    if (bookings.length) await db.delete(schema.bookings).where(inArray(schema.bookings.id, bookings));
    await db.delete(schema.session).where(inArray(schema.session.userId, ids));
    await db.delete(schema.hostProfiles).where(inArray(schema.hostProfiles.userId, ids));
    await db.delete(schema.user).where(or(inArray(schema.user.id, ids)));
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
