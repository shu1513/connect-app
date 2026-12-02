/**
 * Testing tool: the website as a phone draws it (plans/75-easier-to-use.md). It opens pages in a hidden Chrome that
 * is 375 pixels wide, steered over Chrome's own debugging port, the way scripts/home-browser-check.ts does, and
 * looks at what only exists once the page runs in a browser: where things stand on the page, where a button
 * leads, and what a press changes.
 *
 * Part 1, a host's page:
 *   - the price and "See open times" come before the about text and the social accounts;
 *   - the button leads to "Ask for a call"; for a member it leads to the member's calendar, also when the length
 *     first shown has no time left and a shorter one has; a host who takes no calls has no button;
 *   - pressing a length button shows that length's times with no second press; a host with more than six lengths
 *     gets a drop-down, and picking from it changes the times;
 *   - "Report this page" is at the bottom for a signed-in visitor on a public page, and is not there for a member
 *     on a hidden page.
 *
 * Part 2, the open times of a day:
 *   - a day with more than eight times has them under "Morning", "Afternoon" and "Evening", each time under the right
 *     one, and a heading only where there are times; a day with eight or fewer has no headings;
 *   - all time buttons are equally wide, three in a row on a phone, each on one line.
 *
 * It makes one customer (a real sign-up) and six hosts (written straight to the database), and removes what it
 * made. One host charges: the app must have Stripe's test key set, as it has on this computer, or her page says she
 * takes no calls yet. It needs Google Chrome on this computer (CHROME=/path/to/chrome otherwise).
 *
 * Usage: npx tsx scripts/phone-size-check.ts            (the app on http://localhost:3000)
 *        npx tsx scripts/phone-size-check.ts --app=http://localhost:3210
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
const DAY = 24 * 60 * MINUTE;
const PORT = 9300 + Math.floor(Math.random() * 600);
/** The time zone the hidden Chrome is given. */
const ZONE = "America/New_York";
/** A phone's screen: an iPhone SE, the narrowest the site is made for. */
const PHONE = { width: 375, height: 667 };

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
  const profile = mkdtempSync(join(tmpdir(), "phone-size-check-"));
  // A Chrome of its own, with its own empty profile: no login of anyone's browser is touched.
  const chrome = spawn(CHROME, ["--headless=new", `--remote-debugging-port=${PORT}`, `--user-data-dir=${profile}`, "--no-first-run", "--lang=en-US", "about:blank"], { stdio: "ignore" });

  try {
    // Only the counter of sign-ups is put back to nothing (ten an hour are allowed from one address, and this tool is run
    // more often than that). Every other counter in the database is left alone: another check may be counting on it.
    await db.delete(schema.rateLimit).where(like(schema.rateLimit.key, "%/sign-up/email"));
    // Anna signs up the way the form does, and opens the link in the confirmation email.
    const anna = { name: `Anna Phone ${RUN}`, email: `phonesize-${RUN}-anna@example.test`, jar: new Map() as Jar, id: "" };
    await send("/api/auth/sign-up/email", { body: { name: anna.name, email: anna.email, password: randomBytes(12).toString("base64url"), callbackURL: "/welcome" } });
    let link = "";
    for (let i = 0; i < 25 && !link; i++) {
      const found = await db.select().from(schema.emailOutbox).where(and(eq(schema.emailOutbox.to, anna.email), like(schema.emailOutbox.subject, "%Confirm your email%"))).orderBy(desc(schema.emailOutbox.createdAt));
      link = found[0]?.body.match(/https?:\/\/\S+/)?.[0] ?? "";
      if (!link) await pause(200);
    }
    if (!link) throw new Error(`No confirmation email for ${anna.email}`);
    await send(link, { jar: anna.jar });
    anna.id = (await db.select().from(schema.user).where(eq(schema.user.email, anna.email)))[0].id;
    made.push(anna.id);
    await db.update(schema.user).set({ adultConfirmedAt: now, termsAcceptedAt: now, termsVersion: TERMS_VERSION, timeZone: ZONE }).where(eq(schema.user.id, anna.id));

    /** A host with a page, written straight to the database. `hours`: her weekly hours on every day, as minutes of the day; none means no calendar at all. */
    const host = async (name: string, opts: { price?: number; lengths?: string; hours?: [number, number]; hidden?: boolean; about?: string } = {}) => {
      const id = `ps-${RUN}-${name}`;
      const handle = `ps${RUN}${name.toLowerCase()}`;
      await db.insert(schema.user).values({ id, name: `${name} Person`, email: `phonesize-${RUN}-${name}@example.test`, emailVerified: true, adultConfirmedAt: now, termsAcceptedAt: now, termsVersion: TERMS_VERSION, timeZone: ZONE });
      made.push(id);
      await db.insert(schema.hostProfiles).values({ userId: id, handle, handleKey: handle, displayName: `${name} Display`, about: opts.about ?? "", pricePer15Cents: opts.price ?? 0, status: "approved", hidden: opts.hidden ?? false, usConfirmedAt: now });
      // (Marked as able to be paid: a payout account cannot be made ready from a script.)
      await db.insert(schema.hostSettings).values({ userId: id, payoutsReady: true, freeCancelMinutes: 1440 }).onConflictDoNothing();
      if (opts.hours) {
        await db.insert(schema.hostCalendars).values({ userId: id, timeZone: ZONE, lengths: opts.lengths ?? "15,30", noticeHours: 24, horizonWeeks: 2, breakMinutes: 5 });
        await db.insert(schema.weeklyHours).values([1, 2, 3, 4, 5, 6, 7].map((weekday) => ({ hostId: id, weekday, startMinute: opts.hours![0], endMinute: opts.hours![1] })));
      }
      return { id, handle, name: `${name} Display` };
    };
    /** Anna as a member of a host. With `month`: a month that is paid and running, with two hours to book from. */
    const memberOf = async (hostId: string, month: boolean) => {
      const [membership] = await db.insert(schema.memberships).values({ hostId, customerId: anna.id, status: "active", period: 1, since: new Date(Date.now() - 5 * DAY) }).returning({ id: schema.memberships.id });
      if (!month) return;
      const [agreement] = await db.insert(schema.membershipAgreements).values({ membershipId: membership.id, requestId: randomUUID(), kind: "joined", offerVersion: 1, pricePer15Cents: 750, minutes: 120, firstMonthNumber: 1, at: new Date(Date.now() - 5 * DAY) }).returning({ id: schema.membershipAgreements.id });
      const [row] = await db
        .insert(schema.membershipMonths)
        .values({ membershipId: membership.id, period: 1, number: 1, agreementId: agreement.id, originKey: `phonesize-${RUN}-${hostId}`, pricePer15Cents: 750, includedMinutes: 120, totalCents: 6000, feePercentBps: 0, feeFixedCents: 0, feeForeignCardBps: 0, status: "running", freeCents: 6000, startsAt: new Date(Date.now() - 5 * DAY), endsAt: new Date(Date.now() + 25 * DAY) } as typeof schema.membershipMonths.$inferInsert)
        .returning({ id: schema.membershipMonths.id });
      await db.update(schema.memberships).set({ currentMonthId: row.id, agreementId: agreement.id }).where(eq(schema.memberships.id, membership.id));
    };

    const ALL_DAY: [number, number] = [0, 1440];
    // Mia: $20.00 per 15 minutes, two lengths, open all day, an about text of several lines and two confirmed accounts.
    const mia = await host("Mia", { price: 2000, hours: ALL_DAY, about: `I cook, I talk, I answer questions. ${RUN}\nAsk me about bread, about knives, about cooking for many people.\nI have cooked in restaurants for twenty years, and I am glad to tell you what I learned there.` });
    await db.insert(schema.socialAccounts).values(
      (["instagram", "tiktok"] as const).map((network, index) => ({ userId: mia.id, network, nameTyped: `@mia${RUN}`, nameKey: `mia${RUN}`, url: network === "instagram" ? `https://www.instagram.com/mia${RUN}/` : `https://www.tiktok.com/@mia${RUN}`, code: "check", codeExpiresAt: new Date(Date.now() + DAY), claimedAt: now, confirmedAt: new Date(now.getTime() + index * 1000) })),
    );
    // Lena offers seven lengths, one more than fit as buttons.
    const lena = await host("Lena", { hours: ALL_DAY, lengths: "10,15,20,30,45,60,90" });
    // Quinn has a page and no calendar: she takes no calls right now.
    const quinn = await host("Quinn");
    // Cleo is open for 25 minutes a day: a call of 15 minutes fits, one of 30 minutes never does. Anna is her member.
    const cleo = await host("Cleo", { price: 1000, hours: [600, 625], about: `I teach the cello. ${RUN}\nBeginners are welcome, and so are people who come back to it after many years.\nTell me what you are working on, and bring your instrument to the call if you can.\nI have taught for thirty years, in schools and at home.` });
    await memberOf(cleo.id, true);
    // Hedda's page is hidden from the public. Anna is her member, so it still opens for Anna. (Her membership has no month
    // to book from, and a hidden host cannot be asked the ordinary way: there is no calendar on that page.)
    const hedda = await host("Hedda", { hours: ALL_DAY, hidden: true });
    await memberOf(hedda.id, false);
    // Nora is open from 9:00 to 13:00: seven times a day for a call of 30 minutes, twelve for one of 15 minutes.
    const nora = await host("Nora", { hours: [540, 780] });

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
    const textOf = async (selector: string) => (await inPage<string>(`document.querySelector(${JSON.stringify(selector)})?.innerText ?? ""`)) ?? "";
    const said = (words: string) => inPage<boolean>(`document.body.innerText.includes(${JSON.stringify(words)})`);
    const until = async (test: () => Promise<boolean>) => {
      for (let i = 0; i < 80; i++) {
        if (await test()) return true;
        await pause(250);
      }
      return false;
    };
    /** How far down the page a thing begins and ends, in pixels from the top of the page; null when it is not there. */
    const placeOf = (selector: string) => inPage<{ top: number; bottom: number } | null>(`(() => { const box = document.querySelector(${JSON.stringify(selector)})?.getBoundingClientRect(); return box ? { top: box.top + window.scrollY, bottom: box.bottom + window.scrollY } : null; })()`);
    /** Whether a thing begins inside the window as it is scrolled now. */
    const inWindow = (selector: string) => inPage<boolean>(`(() => { const box = document.querySelector(${JSON.stringify(selector)})?.getBoundingClientRect(); return Boolean(box) && box.top >= 0 && box.top < window.innerHeight; })()`);
    const press = async (selector: string) => {
      await inPage(`document.querySelector(${JSON.stringify(selector)}).click()`);
      await pause(250);
    };
    /**
     * Opens a page of the app at a phone's size, and waits until it is a new page, fully loaded, with the given thing
     * drawn (the times of a calendar only exist once the page's scripts have run).
     */
    const open = async (path: string, drawn = "[data-price-box]") => {
      await inPage("window.__before = true");
      await chromeDo("Page.navigate", { url: `${BASE}${path}` });
      if (!(await until(async () => (await inPage<boolean>(`window.__before !== true && document.readyState === "complete"`)) && (await count(drawn)) > 0))) throw new Error(`${path} was never drawn in the browser (waited for ${drawn}).`);
      await pause(300);
    };
    const notWider = () => inPage<boolean>("document.documentElement.scrollWidth <= window.innerWidth + 1");
    await chromeDo("Page.enable");
    await chromeDo("Network.enable");
    await chromeDo("Emulation.setTimezoneOverride", { timezoneId: ZONE });
    await chromeDo("Emulation.setDeviceMetricsOverride", { ...PHONE, deviceScaleFactor: 1, mobile: true });

    const page = (handle: string) => `/h/${handle}`;
    /** The times of a section of the page: the links of its calendar. */
    const times = (section: "ask" | "member") => `#${section} .warm-slots a[href*="start="]`;
    const lengthButtons = (section: "ask" | "member") => `[data-lengths="${section}"] a`;
    const chosenLength = (section: "ask" | "member") => textOf(`[data-lengths="${section}"] a[aria-current="true"]`);

    // ----------------------------------------------------------------------
    console.log("\n1. A host's page for someone who is not signed in: the price first, and the way to the calendar");
    await open(page(mia.handle), times("ask"));
    const price = await placeOf("[data-price-box]");
    const button = await placeOf("[data-see-times]");
    const about = await placeOf("[data-about]");
    const socials = await placeOf("[data-socials]");
    const follow = await placeOf("[data-follow]");
    const ask = await placeOf("#ask");
    check("the price box says the price and the cancelling rule", (await textOf("[data-price-box]")).includes("$20.00 per 15 minutes") && (await textOf("[data-price-box]")).includes("Free to cancel until 24 hours before the call starts."), (await textOf("[data-price-box]")).replace(/\s+/g, " ").slice(0, 120));
    check('the price and "See open times" come before the about text and the social accounts', Boolean(price && button && about && socials) && price!.bottom <= about!.top && button!.bottom <= about!.top && about!.bottom <= socials!.top && (await textOf("[data-see-times]")) === "See open times", JSON.stringify({ price, button, about, socials }));
    check('"Follow" comes after the price box and before the about text; "Ask for a call" comes after the social accounts', Boolean(follow && ask) && price!.bottom <= follow!.top && follow!.bottom <= about!.top && socials!.bottom <= ask!.top, JSON.stringify({ follow, ask }));
    const startedBelow = !(await inWindow("#ask"));
    await press("[data-see-times]");
    check('"See open times" leads to "Ask for a call": that part was below the screen, and after one press it is in view', startedBelow && (await inPage<string>("location.hash")) === "#ask" && (await inWindow("#ask")) && (await textOf("#ask h2")) === "Ask for a call", `${startedBelow ? "was below" : "was already in view"}, ${await inPage<string>("location.hash")}`);
    check('each link to her accounts, the one in the heading too, is at least 44 pixels tall, and nothing on the page is wider than the screen', (await inPage<boolean>(`(() => { const links = [...document.querySelectorAll("[data-host-heading] a, [data-socials] a")]; return links.length === 3 && links.every((a) => a.getBoundingClientRect().height >= 44); })()`)) && (await notWider()), await inPage<string>(`[...document.querySelectorAll("[data-host-heading] a, [data-socials] a")].map((a) => Math.round(a.getBoundingClientRect().height)).join(", ")`));
    check('someone who is not signed in has no "Report this page"', (await count("[data-report-page]")) === 0 && !(await said("Report this page")));

    // ----------------------------------------------------------------------
    console.log("\n2. The lengths are buttons, and pressing one shows its times at once");
    const labels = await inPage<string[]>(`[...document.querySelectorAll(${JSON.stringify(lengthButtons("ask"))})].map((a) => a.innerText.trim())`);
    check('two lengths are two buttons with their prices, 30 minutes is the one chosen, and there is no drop-down and no "Show times"', labels.join(" | ") === "15 minutes, $20.00 | 30 minutes, $40.00" && (await chosenLength("ask")) === "30 minutes, $40.00" && (await count("#ask select")) === 0 && !(await said("Show times")), labels.join(" | "));
    const thirty = await count(`${times("ask")}[href*="length=30"]`);
    check("the times shown at first are those of 30 minutes", thirty > 0 && (await count(times("ask"))) === thirty, `${thirty} of ${await count(times("ask"))}`);
    await press(`${lengthButtons("ask")}[href*="length=15"]`);
    const changed = await until(async () => (await count(`${times("ask")}[href*="length=15"]`)) > 0 && (await count(`${times("ask")}[href*="length=30"]`)) === 0);
    check("one press on \"15 minutes\" shows the times of 15 minutes, with that button now the one chosen, and the calendar still in view", changed && (await chosenLength("ask")) === "15 minutes, $20.00" && (await inPage<string>("location.search")) === "?length=15" && (await inWindow("#ask")), `${await chosenLength("ask")} ${await inPage<string>("location.search")}`);

    // ----------------------------------------------------------------------
    console.log("\n3. A host with more than six lengths: a drop-down that acts at once");
    await open(page(lena.handle), times("ask"));
    check('seven lengths are a drop-down of seven, with no length buttons and no "Show times" button', (await count('#ask select[name="length"] option')) === 7 && (await count(lengthButtons("ask"))) === 0 && (await count("#ask form button")) === 0 && !(await said("Show times")), `${await count('#ask select[name="length"] option')} choices`);
    check("it opens on 30 minutes, with that length's times", (await inPage<string>(`document.querySelector('#ask select[name="length"]').value`)) === "30" && (await count(`${times("ask")}[href*="length=30"]`)) > 0);
    await inPage("window.__before = true");
    await inPage(`(() => { const list = document.querySelector('#ask select[name="length"]'); list.value = "60"; list.dispatchEvent(new Event("change", { bubbles: true })); })()`);
    const picked = await until(async () => (await count(`${times("ask")}[href*="length=60"]`)) > 0 && (await count(`${times("ask")}[href*="length=30"]`)) === 0);
    check("picking 1 hour from it changes the times to that length's, with nothing else pressed, and the page is at the calendar", picked && (await inPage<string>(`document.querySelector('#ask select[name="length"]').value`)) === "60" && (await inPage<string>("location.search")) === "?length=60" && (await inPage<string>("location.hash")) === "#ask", `${await inPage<string>("location.search")}${await inPage<string>("location.hash")}`);
    check("nothing on the page is wider than the screen", await notWider());

    // ----------------------------------------------------------------------
    console.log("\n4. A host who takes no calls right now has no button");
    await open(page(quinn.handle));
    check('the price box is there without "See open times", and the page says she is not taking calls', (await count("[data-price-box]")) === 1 && (await count("[data-see-times]")) === 0 && !(await said("See open times")) && (await said(`${quinn.name} is not taking calls at the moment.`)));

    // ----------------------------------------------------------------------
    console.log('\n5. Signed in: "Report this page" is the last thing on a public page');
    for (const [name, value] of anna.jar) await chromeDo("Network.setCookie", { name, value, url: BASE });
    await open(page(mia.handle), times("ask"));
    const report = await placeOf("[data-report-page]");
    const askNow = await placeOf("#ask");
    check('"Report this page" is there once, under "Ask for a call", as the last thing of the page, and leads to the report of this page', (await count("[data-report-page]")) === 1 && Boolean(report && askNow) && askNow!.bottom <= report!.top && (await inPage<boolean>(`(() => { const line = document.querySelector("[data-report-page]"); return line.parentElement.lastElementChild === line; })()`)) && (await inPage<string>(`document.querySelector("[data-report-page] a").getAttribute("href")`)) === `/report?profile=${mia.handle}` && (await textOf("[data-report-page]")) === "Report this page", JSON.stringify({ report, askNow }));
    check("it is at least 44 pixels tall, and the price and the button still come first", (await inPage<boolean>(`document.querySelector("[data-report-page] a").getBoundingClientRect().height >= 44`)) && (await placeOf("[data-see-times]"))!.bottom <= (await placeOf("[data-about]"))!.top);

    // ----------------------------------------------------------------------
    console.log("\n6. A member: the button leads to the member's calendar, also when the length first shown has no time left");
    await open(page(cleo.handle), '[data-lengths="member"]');
    check("the member's box is there with both lengths as buttons, 30 minutes chosen, and no time for it", (await textOf("#member h2")) === "Your membership" && (await count(lengthButtons("member"))) === 2 && (await chosenLength("member")) === "30 minutes" && (await count(times("member"))) === 0 && (await textOf("#member")).includes("There are no open times for this length before your month ends."), `${await chosenLength("member")}, ${await count(times("member"))} times`);
    const memberBelow = !(await inWindow("#member"));
    check('"See open times" is there all the same, and points at the member\'s calendar', (await count("[data-see-times]")) === 1 && (await inPage<string>(`document.querySelector("[data-see-times]").getAttribute("href")`)) === "#member");
    await press("[data-see-times]");
    check("one press brings the member's box into view", memberBelow && (await inPage<string>("location.hash")) === "#member" && (await inWindow("#member")), memberBelow ? "" : "was already in view");
    await press(`${lengthButtons("member")}[href*="mlength=15"]`);
    const memberTimes = await until(async () => (await count(`${times("member")}[href*="as=member"][href*="length=15"]`)) > 0);
    check('one press on "15 minutes" there shows the member\'s times for 15 minutes', memberTimes && (await chosenLength("member")) === "15 minutes" && (await inPage<string>("location.search")) === "?mlength=15", `${await chosenLength("member")} ${await inPage<string>("location.search")}`);
    check('"Report this page" is the last thing here too, and nothing is wider than the screen', (await inPage<boolean>(`(() => { const line = document.querySelector("[data-report-page]"); return Boolean(line) && line.parentElement.lastElementChild === line; })()`)) && (await notWider()));

    // ----------------------------------------------------------------------
    console.log('\n7. A member on a page that is hidden from the public: no "Report this page"');
    await open(page(hedda.handle));
    check("the hidden page opens for her member, with the price box", (await textOf("[data-host-heading]")) === hedda.name && (await count("[data-price-box]")) === 1, await textOf("[data-host-heading]"));
    check('and it has no "Report this page" (a report about a hidden page would be refused)', (await count("[data-report-page]")) === 0 && !(await said("Report this page")));

    // ----------------------------------------------------------------------
    console.log("\n8. The times of a day: under headings when there are more than eight, and all of one width");
    /** Presses a day that is open from its first hour to its last (the first open day may have lost its early times to the notice), and says how many times it has. */
    const pressFullDay = async () => {
      // The first open day is in the month shown first. When a later month has open days, all of them are whole days.
      if ((await inPage<string>(`document.querySelector('#ask button[aria-label="Next month"]').getAttribute("aria-disabled")`)) === "false") await press('#ask button[aria-label="Next month"]');
      const most = await inPage<number>(`(() => { const days = [...document.querySelectorAll('#ask button[aria-pressed]')]; const count = (day) => Number(day.getAttribute("aria-label").match(/(\\d+) open times?/)[1]); const best = days.reduce((a, b) => (count(b) > count(a) ? b : a)); best.click(); return count(best); })()`);
      await pause(300);
      return most;
    };
    /** The groups the times of the chosen day stand in: each with its heading ("" for none), how many times it has, and whether every one of them belongs under that heading by the browser's own clock. */
    const parts = () =>
      inPage<Array<{ heading: string; count: number; right: boolean }>>(
        `[...document.querySelectorAll("#ask [data-times-part]")].map((part) => { const heading = part.querySelector("h4")?.innerText ?? ""; const hours = [...part.querySelectorAll('a[href*="start="]')].map((a) => new Date(new URL(a.href).searchParams.get("start")).getHours()); return { heading, count: hours.length, right: hours.every((hour) => heading === "" || heading === (hour < 12 ? "Morning" : hour < 17 ? "Afternoon" : "Evening")) }; })`,
      );
    /** The widths and heights of the time buttons, and how many stand in the first row. */
    const sizes = () =>
      inPage<{ widths: number[]; heights: number[]; inRow: number }>(
        `(() => { const boxes = [...document.querySelectorAll(${JSON.stringify(times("ask"))})].map((a) => a.getBoundingClientRect()); const round = (n) => Math.round(n * 10) / 10; return { widths: [...new Set(boxes.map((box) => round(box.width)))], heights: [...new Set(boxes.map((box) => round(box.height)))], inRow: boxes.filter((box) => box.top === boxes[0].top).length }; })()`,
      );
    const partsText = (list: Array<{ heading: string; count: number }>) => list.map((part) => `${part.heading || "(no heading)"} ${part.count}`).join(", ");

    await open(page(nora.handle), times("ask"));
    const seven = await pressFullDay();
    const few = await parts();
    check("a day with seven times (9:00 to 12:30, on both sides of noon) has no headings", seven === 7 && few.length === 1 && few[0].heading === "" && few[0].count === 7 && (await count("#ask [data-times-part] h4")) === 0, `${seven} times: ${partsText(few)}`);
    const fewSizes = await sizes();
    await press(`${lengthButtons("ask")}[href*="length=15"]`);
    await until(async () => (await count(`${times("ask")}[href*="length=15"]`)) > 0);
    const twelve = await pressFullDay();
    const some = await parts();
    check('the same day with twelve times has "Morning" (nine) and "Afternoon" (three), each time under the right one, and no "Evening"', twelve === 12 && partsText(some) === "Morning 9, Afternoon 3" && some.every((part) => part.right), `${twelve} times: ${partsText(some)}`);

    await open(page(mia.handle), times("ask"));
    const many = await pressFullDay();
    const all = await parts();
    check('a day that is open all day has "Morning", "Afternoon" and "Evening" in that order, each time under the right one, and every time in view', many > 30 && all.map((part) => part.heading).join(", ") === "Morning, Afternoon, Evening" && all.every((part) => part.right && part.count > 0) && all.reduce((sum, part) => sum + part.count, 0) === many && (await count(times("ask"))) === many, `${many} times: ${partsText(all)}`);
    const manySizes = await sizes();
    check("all time buttons are equally wide, under every heading and on a day without headings, three in a row, each on one line 44 pixels tall", manySizes.widths.length === 1 && fewSizes.widths.length === 1 && manySizes.widths[0] === fewSizes.widths[0] && manySizes.inRow === 3 && fewSizes.inRow === 3 && manySizes.heights.join() === "44" && fewSizes.heights.join() === "44", JSON.stringify({ manySizes, fewSizes }));
    check("no time's words are cut or run out of its button, and nothing on the page is wider than the screen", (await inPage<boolean>(`[...document.querySelectorAll(${JSON.stringify(times("ask"))})].every((a) => a.scrollWidth <= a.clientWidth + 1)`)) && (await notWider()));
    socket.close();
  } finally {
    chrome.kill();
    const ids = made.length ? made : ["-"];
    const memberships = (await db.select({ id: schema.memberships.id }).from(schema.memberships).where(or(inArray(schema.memberships.hostId, ids), inArray(schema.memberships.customerId, ids)))).map((row) => row.id);
    if (memberships.length) {
      await db.update(schema.memberships).set({ currentMonthId: null, agreementId: null }).where(inArray(schema.memberships.id, memberships));
      await db.delete(schema.membershipMonths).where(inArray(schema.membershipMonths.membershipId, memberships));
      await db.delete(schema.membershipAgreements).where(inArray(schema.membershipAgreements.membershipId, memberships));
      await db.delete(schema.memberships).where(inArray(schema.memberships.id, memberships));
    }
    await db.delete(schema.socialAccounts).where(inArray(schema.socialAccounts.userId, ids));
    await db.delete(schema.weeklyHours).where(inArray(schema.weeklyHours.hostId, ids));
    await db.delete(schema.hostCalendars).where(inArray(schema.hostCalendars.userId, ids));
    await db.delete(schema.hostSettings).where(inArray(schema.hostSettings.userId, ids));
    await db.delete(schema.hostProfiles).where(inArray(schema.hostProfiles.userId, ids));
    await db.delete(schema.emailOutbox).where(like(schema.emailOutbox.to, `phonesize-${RUN}-%`));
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
