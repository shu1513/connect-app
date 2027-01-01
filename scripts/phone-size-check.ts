/**
 * Testing tool: the website as a phone draws it (plans/75-easier-to-use.md). It opens pages in a hidden Chrome that
 * is 375 pixels wide, steered over Chrome's own debugging port, the way scripts/home-browser-check.ts does, and
 * looks at what only exists once the page runs in a browser: where things stand on the page, where a button
 * leads, and what a press changes.
 *
 * Part 1, a host's page:
 *   - her own words, her accounts and "Follow" come before her calendar; no price box, no "See open times" (plans/120);
 *   - a member's calendar stands above the ordinary one, also when the length first shown has no time left and a
 *     shorter one has; a host who takes no calls has no calendar; a press on a time chooses it, and the request's box opens under the times;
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
 * Part 3, the website on a phone:
 *   - the top bar is one line for a visitor (on the front page, which draws its own bar, and on a host's page, which
 *     has the shared one) and for a signed-in person; "Menu" opens, also with scripts switched off, and every link
 *     in it works;
 *   - the magnifying glass of a signed-in person (plans/201-search-glass-in-the-top-bar.md): where it stands on a
 *     phone and on a computer, its small search box (opening, searching from it, closing, the keyboard, a real
 *     tap), no glass on a page with the large search box, a host's bar, narrow computer screens, and a page
 *     written from the right;
 *   - "Past calls" is no wider than the screen, each call is a card with its "Details" link; "Details", "Rate" and
 *     "Find a host" are at least 44 pixels tall; the search hint is not cut;
 *   - on a host's page her heading is inside the first 667 pixels, for a visitor and for a
 *     signed-in person;
 *   - at 1280 pixels the top bar and the table are as before.
 *
 * Part 6, the booking page:
 *   - three points and "Full details" are in view, and the other points are on the page, folded;
 *   - once "Full details" is opened, every one of today's points is there, word for word, each once;
 *   - the consent paragraph and its tick are in view without opening anything;
 *   - the button is higher on the page than it was with every point in view;
 *   - the page on which a member books with membership time is not folded.
 *
 * Part 7, a few hosts to look at:
 *   - on the visitor's front page the search box is still the first thing, "Hosts to explore" stands under it and
 *     its hint, with up to six cards, one under the other on a phone and two across on a computer; each card leads
 *     to its host's page; a 30-letter account name stays inside its card. (Which hosts are in it is checked by
 *     scripts/look-around-check.ts.)
 *
 * It makes one customer (a real sign-up) and seven hosts (written straight to the database), three past calls of the
 * customer and one notice from Connect to her, and removes what it made. Part 6 uses the first host's page and makes
 * nothing more; part 7 has one host with a very long account name, who is "available now" while the front page is
 * looked at, so that her card is among the six whatever other hosts the database holds. One host charges: the app
 * must have Stripe's test key set, as it has on this computer, or her page says she takes no calls yet. It needs
 * Google Chrome on this computer (CHROME=/path/to/chrome otherwise).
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
import { APP_NAME } from "../src/lib/home/app-name";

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
/** A computer's screen. */
const COMPUTER = { width: 1280, height: 800 };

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
  const { bookPoints, cardTermsMore } = await import("../src/lib/booking/book-words");
  if ((await send("/login").catch(() => 0)) !== 200) throw new Error(`The app is not running at ${BASE}. Start it first.`);
  const now = new Date();
  const made: string[] = [];
  const callIds: string[] = [];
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
        await db.insert(schema.hostCalendars).values({ userId: id, timeZone: ZONE, lengths: opts.lengths ?? "15,30", noticeHours: 24, noticeMinutes: 4320, horizonWeeks: 2, breakMinutes: 5 });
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
    // Lena has a list of seven lengths from before plan 146, when a host could offer that many: it is read as her shortest, her longest and the one closest to 30 minutes.
    // Uma offers one length (her calls are free, as a check's host can be: a real host has a price).
    const uma = await host("Uma", { hours: ALL_DAY, lengths: "45" });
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
    // Wanda (part 7) has a confirmed account with the longest name there is, 30 letters. She is "available now" while the
    // front page is looked at, which puts her card among the six.
    const wanda = await host("Wanda", { hours: ALL_DAY });
    const longName = `w${RUN}`.padEnd(30, "wideaccountname");
    await db.insert(schema.socialAccounts).values({ userId: wanda.id, network: "instagram", nameTyped: `@${longName}`, nameKey: longName, url: `https://www.instagram.com/${longName}/`, code: "check", codeExpiresAt: new Date(Date.now() + DAY), claimedAt: now, confirmedAt: now });
    /** She says "available now", as her own screen does, this very moment (it is believed for a few seconds only). */
    const wandaOnline = () => db.update(schema.hostCalendars).set({ availableUntil: new Date(Date.now() + 60 * MINUTE), availableSeenAt: new Date() }).where(eq(schema.hostCalendars.userId, wanda.id));

    // Anna's past calls with Mia (part 3). Each room is marked closed, so nothing waits for it.
    const pastCall = async (hoursAgo: number, more: { cancelled?: boolean; charged?: number; refunded?: number } = {}) => {
      const startsAt = new Date(Math.floor((Date.now() - hoursAgo * 60 * MINUTE) / 1000) * 1000);
      const endsAt = new Date(startsAt.getTime() + 30 * MINUTE);
      const [row] = await db.insert(schema.calls).values({ hostId: mia.id, customerId: anna.id, startsAt, endsAt, roomName: `phonesize-${randomUUID()}`, closedAt: endsAt, cancelledAt: more.cancelled ? startsAt : null }).returning();
      callIds.push(row.id);
      await db.insert(schema.bookings).values({ hostId: mia.id, customerId: anna.id, startsAt, endsAt, lengthMinutes: 30, breakMinutes: 5, pricePer15Cents: 2000, totalCents: 4000, freeCancelMinutes: 1440, stage: "accepted", requestKey: randomUUID(), requestedAt: startsAt, decidedAt: startsAt, callId: row.id });
      const money = { callId: row.id, coversFrom: startsAt, coversUntil: endsAt, pricePer15Cents: 2000, bookedCents: 4000, feePercentBps: 490, feeFixedCents: 30, feeForeignCardBps: 150 };
      if (more.charged === undefined) await db.insert(schema.payments).values({ ...money, status: "closed_uncharged" });
      else await db.insert(schema.payments).values({ ...money, status: "charged", chargedCents: more.charged, chargedAt: endsAt, originalFeeCents: 0, originalHostShareCents: more.charged, refundedCents: more.refunded ?? 0 });
      return row;
    };
    // One she can still rate: both were in it from its start to its end. $26.03 of it was charged.
    const toRate = await pastCall(6, { charged: 2603 });
    for (const identity of [mia.id, anna.id]) {
      const event = (type: string, providerTime: Date) => ({ provider: "livekit", providerEventId: `EV_${randomUUID()}`, callId: toRate.id, type, roomSessionId: `RM_phonesize_${RUN}`, participantIdentity: identity, participantSessionId: `PA_${toRate.id.slice(0, 8)}_${identity.slice(-6)}`, providerTime, payload: "{}" });
      await db.insert(schema.attendanceEvents).values([event("participant_joined", toRate.startsAt), event("participant_left", toRate.endsAt)]);
    }
    // One she gave 5 stars, whose $40.00 were all given back.
    const rated = await pastCall(50, { charged: 4000, refunded: 4000 });
    await db.insert(schema.ratings).values({ callId: rated.id, raterId: anna.id, ratedId: mia.id, ratedAs: "host", stars: 5 });
    // One that was cancelled, with nothing charged.
    const cancelled = await pastCall(75, { cancelled: true });
    // A notice from Connect she has not been shown yet: the top bar counts it.
    await db.insert(schema.messages).values({ userId: anna.id, subject: `Phone size ${RUN}`, body: "A notice for the count in the top bar.", key: `phonesize-${RUN}` });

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
    const open = async (path: string, drawn = "[data-host-heading]") => {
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

    const page = (handle: string) => `/@${handle}`;
    /** The times of a section of the page: the links of its calendar. */
    // A time is a button since plans/120: a press chooses it, and "Reserve" under the times goes on. "data-go" is where that leads.
    const times = (section: "ask" | "member") => `#${section} .warm-slots button[data-go*="start="]`;
    const lengthButtons = (section: "ask" | "member") => `[data-lengths="${section}"] a`;
    // (A row is the length and, beside it, its price: read with one space between the two.)
    const chosenLength = async (section: "ask" | "member") => (await textOf(`[data-lengths="${section}"] a[aria-current="true"]`)).replace(/\s+/g, " ").trim();

    // ----------------------------------------------------------------------
    console.log("\n1. A host's page for someone who is not signed in: her accounts under her name, her own words, then her calendar, and no \"Follow\" (plans/120; the founder, 18 December 2026)");
    await open(page(mia.handle), times("ask"));
    const about = await placeOf("[data-about]");
    const socials = await placeOf("[data-socials]");
    const ask = await placeOf("#ask");
    check('the price box and "See open times" are gone, and so are the words "account confirmed"', (await count("[data-price-box]")) === 0 && (await count("[data-see-times]")) === 0 && !(await said("See open times")) && !(await said("account confirmed")));
    check('her accounts stand under her name, then her own words, then her calendar, and there is no "Follow" and no "Sign in to follow"', Boolean(about && socials && ask) && ((await placeOf("[data-host-heading]"))?.bottom ?? Infinity) <= socials!.top + 1 && socials!.bottom <= about!.top && about!.bottom <= ask!.top && (await count("[data-follow]")) === 0 && !(await said("Sign in to follow")), JSON.stringify({ about, socials, ask }));
    const askText = await textOf("#ask");
    // The line that names the time zone is a list to choose from, and what is chosen is a plain name, never "America/New_York" (plans/148-time-zone-on-a-host-page.md).
    const zoneShown = (await inPage<string>(`document.querySelector("#ask select[data-zone-choice]")?.selectedOptions[0]?.text ?? ""`)) ?? "";
    check('the calendar is headed with her name, names the time zone in plain words, and says nothing about a request or about 10 minutes', (await textOf("#ask h2")) === `Book a one-on-one call with ${mia.name}` && /Time zone:\s*\S/.test(askText) && zoneShown !== "" && !zoneShown.includes("/") && !zoneShown.includes("_") && !askText.includes("Times are shown") && !askText.includes("This sends a request") && !askText.includes("You can ask"), askText.replace(/\s+/g, " ").slice(0, 120));
    check('each link to her accounts is at least 28 pixels tall and they stand one under the other, 28 pixels apart (the founder: little space between them), her name is no link, and nothing on the page is wider than the screen', (await inPage<boolean>(`(() => { const links = [...document.querySelectorAll("[data-host-heading] a, [data-socials] a")]; const tops = links.map((a) => a.getBoundingClientRect().top); return links.length === 2 && document.querySelectorAll("[data-host-heading] a").length === 0 && links.every((a) => a.getBoundingClientRect().height >= 28) && Math.abs(tops[1] - tops[0] - 28) <= 1; })()`)) && (await notWider()), await inPage<string>(`[...document.querySelectorAll("[data-host-heading] a, [data-socials] a")].map((a) => Math.round(a.getBoundingClientRect().height)).join(", ")`));
    check('someone who is not signed in has no "Report this page"', (await count("[data-report-page]")) === 0 && !(await said("Report this page")));

    // ----------------------------------------------------------------------
    console.log("\n2. The lengths are rows, each with its price on the right, and pressing one shows its times at once (plans/146)");
    const labels = await inPage<string[]>(`[...document.querySelectorAll(${JSON.stringify(lengthButtons("ask"))})].map((a) => a.innerText.replace(/\\s+/g, " ").trim())`);
    const rowPlaces = await inPage<{ left: number; right: number; top: number }[]>(`[...document.querySelectorAll(${JSON.stringify(lengthButtons("ask"))})].map((a) => { const r = a.getBoundingClientRect(); return { left: r.left, right: r.right, top: r.top }; })`);
    check('two lengths are two rows under "Call length", one under the other, each with its price; 30 minutes is the one chosen, and there is no drop-down and no "Show times"', labels.join(" | ") === "15 minutes $20.00 | 30 minutes $40.00" && (await chosenLength("ask")) === "30 minutes $40.00" && (await textOf("#ask-length")) === "Call length" && rowPlaces.length === 2 && rowPlaces[1].top > rowPlaces[0].top && rowPlaces[0].left === rowPlaces[1].left && rowPlaces[0].right === rowPlaces[1].right && (await count("#ask select:not([data-zone-choice])")) === 0 && !(await said("Show times")), `${labels.join(" | ")} ${JSON.stringify(rowPlaces)}`);
    const thirty = await count(`${times("ask")}[data-go*="length=30"]`);
    check("the times shown at first are those of 30 minutes", thirty > 0 && (await count(times("ask"))) === thirty, `${thirty} of ${await count(times("ask"))}`);
    await press(`${lengthButtons("ask")}[href*="length=15"]`);
    const changed = await until(async () => (await count(`${times("ask")}[data-go*="length=15"]`)) > 0 && (await count(`${times("ask")}[data-go*="length=30"]`)) === 0);
    check("one press on \"15 minutes\" shows the times of 15 minutes, with that row now the one chosen, and the calendar still in view", changed && (await chosenLength("ask")) === "15 minutes $20.00" && (await inPage<string>("location.search")) === "?length=15" && (await inWindow("#ask")), `${await chosenLength("ask")} ${await inPage<string>("location.search")}`);

    // ----------------------------------------------------------------------
    console.log("\n3. A longer list from before is read as three rows; a single length is plain words");
    await open(page(lena.handle), times("ask"));
    const lenaRows = await inPage<string[]>(`[...document.querySelectorAll(${JSON.stringify(lengthButtons("ask"))})].map((a) => a.querySelector("span").innerText.trim())`);
    check('seven stored lengths are three rows: the shortest, the one closest to 30 minutes and the longest; no drop-down and no "Show times" button', lenaRows.join(" | ") === "10 minutes | 30 minutes | 1 hour 30 minutes" && (await count("#ask select:not([data-zone-choice])")) === 0 && (await count("#ask form button")) === 0 && !(await said("Show times")), lenaRows.join(" | "));
    check("it opens on 30 minutes, with that length's times", (await chosenLength("ask")).startsWith("30 minutes ") && (await count(`${times("ask")}[data-go*="length=30"]`)) > 0);
    await press(`${lengthButtons("ask")}[href*="length=90"]`);
    const picked = await until(async () => (await count(`${times("ask")}[data-go*="length=90"]`)) > 0 && (await count(`${times("ask")}[data-go*="length=30"]`)) === 0);
    check("pressing 1 hour 30 minutes changes the times to that length's, and the page is at the calendar", picked && (await chosenLength("ask")).startsWith("1 hour 30 minutes ") && (await inPage<string>("location.search")) === "?length=90" && (await inPage<string>("location.hash")) === "#ask", `${await inPage<string>("location.search")}${await inPage<string>("location.hash")}`);
    check("nothing on the page is wider than the screen", await notWider());
    await open(page(uma.handle), times("ask"));
    check("a host with one length: it stands as plain words with its price, with nothing to press, and its times are shown", (await textOf('[data-lengths="ask"] [data-length-only]')).replace(/\s+/g, " ").trim() === "45 minutes free" && (await count(lengthButtons("ask"))) === 0 && (await count("#ask select:not([data-zone-choice])")) === 0 && (await count(`${times("ask")}[data-go*="length=45"]`)) > 0, await textOf('[data-lengths="ask"]'));
    check("nothing on the page is wider than the screen", await notWider());

    // ----------------------------------------------------------------------
    console.log("\n4. A host who takes no calls right now has no calendar");
    await open(page(quinn.handle));
    check("the page says she is not taking calls, and shows no calendar", (await count("#ask .warm-slots")) === 0 && (await said(`${quinn.name} is not taking calls at the moment.`)));

    // ----------------------------------------------------------------------
    console.log('\n5. Signed in: "Report this page" is the last thing on a public page');
    for (const [name, value] of anna.jar) await chromeDo("Network.setCookie", { name, value, url: BASE });
    await open(page(mia.handle), times("ask"));
    const report = await placeOf("[data-report-page]");
    const askNow = await placeOf("#ask");
    check('"Report this page" is there once, under her calendar, as the last thing of the page, and leads to the report of this page', (await count("[data-report-page]")) === 1 && Boolean(report && askNow) && askNow!.bottom <= report!.top && (await inPage<boolean>(`(() => { const line = document.querySelector("[data-report-page]"); return line.parentElement.lastElementChild === line; })()`)) && (await inPage<string>(`document.querySelector("[data-report-page] a").getAttribute("href")`)) === `/report?profile=${mia.handle}` && (await textOf("[data-report-page] a")) === "Report this page", JSON.stringify({ report, askNow }));
    check('"Block" stands beside it, in the same last line (plans/120, decision 29)', (await count("[data-report-page] [data-block-host] form > button")) === 1 && (await textOf("[data-block-host] button")).startsWith("Block "), await textOf("[data-report-page]"));
    check("it is at least 44 pixels tall", await inPage<boolean>(`document.querySelector("[data-report-page] a").getBoundingClientRect().height >= 44`));

    // ----------------------------------------------------------------------
    console.log("\n6. A member: the member's calendar stands above the ordinary one, also when the length first shown has no time left");
    await open(page(cleo.handle), '[data-lengths="member"]');
    check("the member's box is there with both lengths as rows (no price: a member books with membership time), 30 minutes chosen, and no time for it", (await textOf("#member h2")) === "My membership" && (await count(lengthButtons("member"))) === 2 && (await chosenLength("member")) === "30 minutes" && (await count(times("member"))) === 0 && (await textOf("#member")).includes("There are no open times for this length before your month ends."), `${await chosenLength("member")}, ${await count(times("member"))} times`);
    check('there is no "See open times" any more: the member\'s box stands above the ordinary calendar', (await count("[data-see-times]")) === 0 && (await placeOf("#member"))!.bottom <= (await placeOf("#ask"))!.top);
    await press(`${lengthButtons("member")}[href*="mlength=15"]`);
    const memberTimes = await until(async () => (await count(`${times("member")}[data-go*="as=member"][data-go*="length=15"]`)) > 0);
    check('one press on "15 minutes" there shows the member\'s times for 15 minutes', memberTimes && (await chosenLength("member")) === "15 minutes" && (await inPage<string>("location.search")) === "?mlength=15", `${await chosenLength("member")} ${await inPage<string>("location.search")}`);
    check('"Report this page" is the last thing here too, and nothing is wider than the screen', (await inPage<boolean>(`(() => { const line = document.querySelector("[data-report-page]"); return Boolean(line) && line.parentElement.lastElementChild === line; })()`)) && (await notWider()));

    // ----------------------------------------------------------------------
    console.log('\n7. A member on a page that is hidden from the public: no "Report this page"');
    await open(page(hedda.handle));
    check("the hidden page opens for her member", (await textOf("[data-host-heading]")) === hedda.name && (await count("[data-price-box]")) === 0, await textOf("[data-host-heading]"));
    check('and it has no "Report this page" (a report about a hidden page would be refused)', (await count("[data-report-page]")) === 0 && !(await said("Report this page")));

    // ----------------------------------------------------------------------
    console.log("\n8. The times of a day: under headings when there are more than eight, and all of one width");
    /** Presses a day that is open from its first hour to its last (the first open day may have lost its early times to the notice), and says how many times it has. */
    const pressFullDay = async () => {
      // The first open day is in the month shown first. When a later month has open days, all of them are whole days.
      if ((await inPage<string>(`document.querySelector('#ask button[aria-label="Next month"]').getAttribute("aria-disabled")`)) === "false") await press('#ask button[aria-label="Next month"]');
      const most = await inPage<number>(`(() => { const days = [...document.querySelectorAll('#ask button.warm-day')]; const count = (day) => Number(day.getAttribute("aria-label").match(/(\\d+) open times?/)[1]); const best = days.reduce((a, b) => (count(b) > count(a) ? b : a)); best.click(); return count(best); })()`);
      await pause(300);
      return most;
    };
    /** The groups the times of the chosen day stand in: each with its heading ("" for none), how many times it has, and whether every one of them belongs under that heading by the browser's own clock. */
    const parts = () =>
      inPage<Array<{ heading: string; count: number; right: boolean }>>(
        `[...document.querySelectorAll("#ask [data-times-part]")].map((part) => { const heading = (part.querySelector("h4")?.innerText ?? "").replace(/^[▾▸]\\s*/, ""); const hours = [...part.querySelectorAll('button[data-go*="start="]')].map((a) => new Date(new URL(a.dataset.go, location.href).searchParams.get("start")).getHours()); return { heading, count: hours.length, right: hours.every((hour) => heading === "" || heading === (hour < 12 ? "Morning" : hour < 17 ? "Afternoon" : "Evening")) }; })`,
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
    await until(async () => (await count(`${times("ask")}[data-go*="length=15"]`)) > 0);
    const twelve = await pressFullDay();
    const some = await parts();
    check('the same day with twelve times has "Morning" (nine) and "Afternoon" (three), each time under the right one, and no "Evening"', twelve === 12 && partsText(some) === "Morning 9, Afternoon 3" && some.every((part) => part.right), `${twelve} times: ${partsText(some)}`);

    await open(page(mia.handle), times("ask"));
    const many = await pressFullDay();
    const all = await parts();
    check('a day that is open all day has "Morning", "Afternoon" and "Evening" in that order, each time under the right one, and every time in view', many > 30 && all.map((part) => part.heading).join(", ") === "Morning, Afternoon, Evening" && all.every((part) => part.right && part.count > 0) && all.reduce((sum, part) => sum + part.count, 0) === many && (await count(times("ask"))) === many, `${many} times: ${partsText(all)}`);
    const manySizes = await sizes();
    // Each heading folds its own times away and brings them back (the founder, 23 December 2026); all are open at first.
    const foldPart = (heading: string) => press(`#ask [data-fold-part="${heading}"]`);
    const headingOf = async (heading: string) => (await textOf(`#ask [data-fold-part="${heading}"]`)).replace(/\s+/g, " ");
    const morning = all[0].count;
    const openAtFirst = (await inPage<boolean>(`[...document.querySelectorAll("#ask [data-fold-part]")].every((one) => one.getAttribute("aria-expanded") === "true")`)) && (await headingOf("Morning")) === "▾ Morning";
    await foldPart("Morning");
    const foldedParts = await parts();
    check(
      'all three are open at first; a press on "Morning" folds only its times away and the heading says how many it holds',
      openAtFirst && (await headingOf("Morning")) === `▸ Morning · ${morning} times` && (await count(times("ask"))) === many - morning && foldedParts[0].count === 0 && foldedParts[1].count === all[1].count && foldedParts[2].count === all[2].count,
      `${await headingOf("Morning")}, ${await count(times("ask"))} of ${many}`,
    );
    await foldPart("Morning");
    check("another press brings them back", (await headingOf("Morning")) === "▾ Morning" && (await count(times("ask"))) === many);
    check("all time buttons are equally wide, under every heading and on a day without headings, three in a row, each on one line 44 pixels tall", manySizes.widths.length === 1 && fewSizes.widths.length === 1 && manySizes.widths[0] === fewSizes.widths[0] && manySizes.inRow === 3 && fewSizes.inRow === 3 && manySizes.heights.join() === "44" && fewSizes.heights.join() === "44", JSON.stringify({ manySizes, fewSizes }));
    check("no time's words are cut or run out of its button, and nothing on the page is wider than the screen", (await inPage<boolean>(`[...document.querySelectorAll(${JSON.stringify(times("ask"))})].every((a) => a.scrollWidth <= a.clientWidth + 1)`)) && (await notWider()));

    // ======================================================================
    // Part 3: the website on a phone.
    type Piece = { words: string; top: number; bottom: number; left: number; right: number };
    /** What is drawn of the top bar, or of a list in it: each link and button that takes up room, in the order of the page. */
    const drawnIn = (selector: string) =>
      inPage<Piece[]>(`[...document.querySelectorAll(${JSON.stringify(selector)})].filter((piece) => piece.getClientRects().length > 0).map((piece) => { const box = piece.getBoundingClientRect(); return { words: piece.innerText.trim(), top: box.top, bottom: box.bottom, left: box.left, right: box.right }; })`);
    /** (Without the magnifying glass, which has no words and is looked at by itself: `glassPlace`.) */
    // (Without the magnifying glass and the speech bubble: each is a picture with no words, and has checks of its own.)
    const bar = () => drawnIn("[data-site-header] :is(a, summary, button):not([data-find-link]):not([data-messages-link])");
    const named = (pieces: Piece[]) => pieces.map((piece) => piece.words).join(" | ");
    /** One line: every piece has its middle at the same height. */
    const oneLine = (pieces: Piece[]) => pieces.length > 0 && pieces.every((piece) => Math.abs((piece.top + piece.bottom) / 2 - (pieces[0].top + pieces[0].bottom) / 2) <= 3);
    const barHeight = () => inPage<number>(`document.querySelector("[data-site-header]").getBoundingClientRect().height`);
    /** How wide the hint of a search box is written, and how much room the box has for it. */
    const hint = (within = "body") =>
      inPage<{ words: string; wide: number; room: number } | null>(
        `(() => { const box = document.querySelector(${JSON.stringify(`${within} input[name="q"]`)}); if (!box) return null; const look = getComputedStyle(box); const pen = document.createElement("canvas").getContext("2d"); pen.font = look.fontWeight + " " + getComputedStyle(box, "::placeholder").fontSize + " " + look.fontFamily; return { words: box.placeholder, wide: Math.ceil(pen.measureText(box.placeholder).width), room: Math.floor(box.clientWidth - parseFloat(look.paddingLeft) - parseFloat(look.paddingRight)) }; })()`,
      );
    const fits = (found: { wide: number; room: number } | null) => Boolean(found) && found!.wide > 0 && found!.wide <= found!.room;
    /** How far down the screen a thing ends when the page is at its top. */
    const endOf = async (selector: string) => (await placeOf(selector))?.bottom ?? Infinity;
    const menuOpen = () => inPage<boolean>(`document.querySelector("[data-site-menu]").open`);
    const pathNow = () => inPage<string>("location.pathname");
    // The magnifying glass and its small search box (plans/201-search-glass-in-the-top-bar.md).
    type Place = { top: number; bottom: number; left: number; right: number };
    const placeNow = (selector: string) => inPage<Place | null>(`(() => { const found = document.querySelector(${JSON.stringify(selector)}); if (!found || found.getClientRects().length === 0) return null; const box = found.getBoundingClientRect(); return { top: box.top, bottom: box.bottom, left: box.left, right: box.right }; })()`);
    const glassPlace = () => placeNow("[data-find-link]");
    const boxPlace = () => placeNow("[data-find-box]");
    const cursorInBox = () => inPage<boolean>(`Boolean(document.activeElement?.closest("[data-find-box]")) && document.activeElement.getAttribute("name") === "q"`);
    const key = async (name: string, code: number, text?: string) => {
      await chromeDo("Input.dispatchKeyEvent", { type: "keyDown", key: name, code: name, windowsVirtualKeyCode: code, ...(text ? { text } : {}) });
      await chromeDo("Input.dispatchKeyEvent", { type: "keyUp", key: name, code: name, windowsVirtualKeyCode: code });
      await pause(250);
    };
    /** A press as a mouse or a finger makes it, down and then up at the thing's middle, not a call of its `click()`: what the press does on the way (taking the cursor out of a box, say) happens too. */
    const realPress = async (selector: string) => {
      const at = await inPage<{ x: number; y: number }>(`(() => { const box = document.querySelector(${JSON.stringify(selector)}).getBoundingClientRect(); return { x: box.left + box.width / 2, y: box.top + box.height / 2 }; })()`);
      await chromeDo("Input.dispatchMouseEvent", { type: "mouseMoved", ...at });
      await chromeDo("Input.dispatchMouseEvent", { type: "mousePressed", ...at, button: "left", clickCount: 1 });
      await chromeDo("Input.dispatchMouseEvent", { type: "mouseReleased", ...at, button: "left", clickCount: 1 });
      await pause(250);
    };
    const SUGGESTED = "[data-find-box] [data-search-suggestions] li";
    /** Opens the box on a page and types a host's handle into it; whether she then stands under the box. */
    const searchFromGlass = async (path: string, typed: string) => {
      await open(path, "[data-find-link]");
      await press("[data-find-link]");
      await chromeDo("Input.insertText", { text: typed });
      return until(async () => (await count(SUGGESTED)) > 0);
    };
    const onHostPage = (handle: string) => until(async () => decodeURIComponent(await pathNow()) === page(handle));
    const mainTop = async () => (await placeNow("main"))?.top ?? -1;

    // ----------------------------------------------------------------------
    console.log("\n9. A visitor on a phone: the top bar is one line, and the price is on the first screen");
    await chromeDo("Network.clearBrowserCookies");
    await open("/", '[data-site-header="visitor"]');
    const frontBar = await bar();
    check('the front page\'s own bar is one line: "Connect", "Sign in", "Create an account" (no "Sign up")', named(frontBar) === `${APP_NAME} | Sign in | Create an account` && oneLine(frontBar) && !(await said("Sign up")) && (await notWider()), `${named(frontBar)}; ${Math.round(await barHeight())} pixels tall`);
    check('"Create an account" leads to the sign-up page, and every piece of the bar is at least 44 pixels tall', (await inPage<string>(`[...document.querySelectorAll("[data-site-header] a")].at(-1).getAttribute("href")`)) === "/signup" && frontBar.every((piece) => piece.bottom - piece.top >= 44));
    const frontHint = await hint();
    check('the front page\'s box holds the hint that stood under it, "Name or @handle", and it is not cut', frontHint?.words === "Name or @handle" && fits(frontHint), JSON.stringify(frontHint));
    await open(page(mia.handle), times("ask"));
    const visitorBar = await bar();
    check('the shared bar on a host\'s page is one line with the same three; "Find a host" is left out', named(visitorBar) === `${APP_NAME} | Sign in | Create an account` && oneLine(visitorBar) && (await notWider()), `${named(visitorBar)}; ${Math.round(await barHeight())} pixels tall`);
    check("her heading is inside the first 667 pixels", (await endOf("[data-host-heading]")) <= PHONE.height, `the heading ends at ${Math.round(await endOf("[data-host-heading]"))}`);
    await open("/search", 'input[name="q"]');
    const searchHint = await hint();
    check('the search page\'s hint is "Search creator by name or @handle", and it is not cut', searchHint?.words === "Search creator by name or @handle" && fits(searchHint), JSON.stringify(searchHint));

    // ----------------------------------------------------------------------
    console.log('\n10. Signed in on a phone: one line, with the links behind "Menu"');
    for (const [name, value] of anna.jar) await chromeDo("Network.setCookie", { name, value, url: BASE });
    const LINKS: { href: string; words: string; leads?: string }[] = [
      { href: "/", words: "Home" },
      { href: "/following", words: "Following" },
      // Someone who is no host yet is led on from "Hosting" to the small screens of starting out (plans/181).
      { href: "/host", words: "Hosting", leads: "/start" },
      { href: "/account", words: "My account" },
    ];
    await open("/calls", "[data-site-menu]");
    const closedBar = await bar();
    check('the bar is one line: "Connect" and "Menu", which carries no number (plans/202: her unread notice is counted on the speech bubble)', named(closedBar) === `${APP_NAME} | Menu` && (await inPage<string>(`document.querySelector("[data-messages-link]")?.getAttribute("data-unread") ?? "none"`)) === "1" && oneLine(closedBar) && closedBar.every((piece) => piece.bottom - piece.top >= 44) && (await notWider()), `${named(closedBar)}; ${Math.round(await barHeight())} pixels tall`);
    // She is greeted on the home page only (the founder, 21 December 2026: less to read): this page has no second line under the bar.
    const hello = await drawnIn("[data-site-header] .warm-hello");
    check("she is not greeted here: only the home page greets", hello.length === 0, JSON.stringify(hello));
    // The magnifying glass (plans/201): between the site's name and "Menu", always in view.
    const glass = await glassPlace();
    const glassIs = await inPage<string>(`(() => { const a = document.querySelector("[data-find-link]"); return a ? [a.getAttribute("aria-label"), a.getAttribute("aria-expanded"), a.getAttribute("href")].join(" / ") : ""; })()`);
    check('a magnifying glass stands between them on the same line, at least 44 by 44 pixels; a screen reader hears "Find a host", and that its box is closed', glass !== null && glass.left >= closedBar[0].right - 1 && glass.right <= closedBar[1].left + 1 && oneLine([closedBar[0], { ...glass, words: "" }, closedBar[1]]) && glass.right - glass.left >= 44 && glass.bottom - glass.top >= 44 && glassIs === "Find a host / false / /search", `${JSON.stringify(glass)}; ${glassIs}`);
    // A narrower phone: the three still fit on one line, and the open box's hint is not cut.
    await chromeDo("Emulation.setDeviceMetricsOverride", { width: 360, height: PHONE.height, deviceScaleFactor: 1, mobile: true });
    await open("/calls", "[data-site-menu]");
    const narrowBar = await bar();
    // The speech bubble stands in that line too, between the name and the glass (plans/202, rule A1).
    const narrowBubble = await inPage<{ left: number; right: number; top: number; bottom: number } | null>(`(() => { const piece = document.querySelector("[data-messages-link]"); if (!piece) return null; const box = piece.getBoundingClientRect(); return { left: box.left, right: box.right, top: box.top, bottom: box.bottom }; })()`);
    const narrowGlass = await glassPlace();
    await press("[data-find-link]");
    const narrowHint = await hint("[data-find-box]");
    check('on a phone 360 pixels wide the name, the bubble, the glass and "Menu" are still one line, and the open box\'s hint is not cut', named(narrowBar) === `${APP_NAME} | Menu` && narrowGlass !== null && narrowBubble !== null && narrowBubble.left >= narrowBar[0].right - 1 && narrowBubble.right <= narrowGlass.left + 1 && narrowBubble.bottom - narrowBubble.top >= 44 && narrowBubble.top < narrowBar[0].bottom && narrowBubble.bottom > narrowBar[0].top && oneLine([narrowBar[0], { ...narrowGlass, words: "" }, narrowBar[1]]) && narrowGlass.left >= narrowBar[0].right - 1 && narrowGlass.right <= narrowBar[1].left + 1 && narrowHint?.words === "Search creator by name or @handle" && fits(narrowHint) && (await notWider()), `${named(narrowBar)}; ${JSON.stringify(narrowHint)}`);
    await chromeDo("Emulation.setDeviceMetricsOverride", { ...PHONE, deviceScaleFactor: 1, mobile: true });
    await open("/calls", "[data-site-menu]");
    const mainBefore = await mainTop();
    await press("[data-find-link]");
    const phoneBox = await boxPlace();
    const mainAfter = await mainTop();
    check("a press on the glass opens a small search box under the bar, as wide as the screen and not wider, with the cursor in it and no button; the page moves down and nothing is covered", phoneBox !== null && glass !== null && (await cursorInBox()) && phoneBox.top >= glass.bottom - 1 && phoneBox.right - phoneBox.left >= PHONE.width - 40 && (await count("[data-find-box] button")) === 0 && (await notWider()) && mainAfter > mainBefore && mainAfter >= phoneBox.bottom - 1 && (await inPage<string>(`document.querySelector("[data-find-link]").getAttribute("aria-expanded")`)) === "true", `${JSON.stringify(phoneBox)}; the page began at ${Math.round(mainBefore)}, now at ${Math.round(mainAfter)}`);
    await chromeDo("Input.insertText", { text: mia.handle });
    check("typing a host's handle shows her under the box", (await until(async () => (await count(SUGGESTED)) > 0)) && (await textOf(SUGGESTED)).includes(mia.name), await textOf(SUGGESTED));
    await key("Escape", 27);
    check("Escape closes the list and leaves the box, with the cursor in it", (await count(SUGGESTED)) === 0 && (await boxPlace()) !== null && (await cursorInBox()));
    await key("Escape", 27);
    check("a second Escape closes the box, and the glass has the keyboard again", (await boxPlace()) === null && (await inPage<boolean>(`document.activeElement?.matches("[data-find-link]") === true`)) && (await mainTop()) === mainBefore);
    const shownAgain = await searchFromGlass("/calls", mia.handle);
    await realPress(SUGGESTED);
    check("a press on her in the list opens her page", shownAgain && (await onHostPage(mia.handle)), await pathNow());
    const shownThird = await searchFromGlass("/calls", mia.handle);
    await key("Enter", 13, "\r");
    check("Enter alone opens the full results on the search page", shownThird && (await until(async () => (await pathNow()) === "/search" && (await inPage<string>("location.search")).includes(mia.handle) && (await count("main ul li")) > 0)) && (await textOf("main h1")) === "Find a host", `${await pathNow()}${await inPage<string>("location.search")}`);
    const shownFourth = await searchFromGlass("/calls", mia.handle);
    await key("ArrowDown", 40);
    await key("Enter", 13, "\r");
    check("Arrow Down, then Enter, opens the host", shownFourth && (await onHostPage(mia.handle)), await pathNow());
    // A real tap, finger down and then up, on a link under the open box: closing the box moves the page, and must not move the link from under the finger.
    await open("/following", 'main a[href="/search"]');
    await press("[data-find-link]");
    const tapOn = await inPage<{ x: number; y: number; href: string }>(`(() => { const a = [...document.querySelectorAll("main a")].at(-1); const box = a.getBoundingClientRect(); return { x: Math.round(box.left + box.width / 2), y: Math.round(box.top + box.height / 2), href: a.getAttribute("href") }; })()`);
    const openForTap = (await boxPlace()) !== null;
    await chromeDo("Emulation.setTouchEmulationEnabled", { enabled: true });
    await chromeDo("Input.synthesizeTapGesture", { x: tapOn.x, y: tapOn.y });
    const tapLed = await until(async () => (await pathNow()) === tapOn.href);
    await chromeDo("Emulation.setTouchEmulationEnabled", { enabled: false });
    check("a real tap on a link under the open box leads to that link's page", openForTap && tapOn.href !== "/search" && tapLed, `${tapOn.href}; at ${await pathNow()}`);
    await open("/calls", "[data-site-menu]");
    await press("[data-site-menu] summary");
    const openBar = await bar();
    const inMenu = openBar.slice(2);
    check('"Menu" opens: the five links, then "Sign out" ("Find a host" is the magnifying glass now)', (await menuOpen()) && named(inMenu) === [...LINKS.map((link) => link.words), "Sign out"].join(" | ") && (await textOf("[data-site-header] .warm-who")).replace(/\s+/g, " ") === "Sign out", named(inMenu));
    check("nor with the menu open", (await drawnIn("[data-site-header] .warm-hello")).length === 0);
    check("they stand one under the other, each at least 44 pixels tall and as wide as the bar, and nothing is wider than the screen", inMenu.every((piece, at) => piece.bottom - piece.top >= 44 && (at === 0 || piece.top >= inMenu[at - 1].bottom - 1)) && inMenu.slice(0, LINKS.length).every((piece) => piece.right - piece.left >= PHONE.width - 40) && (await notWider()));
    await press("[data-site-menu] summary");
    check('a second press on "Menu" folds them away again', !(await menuOpen()) && named(await bar()) === `${APP_NAME} | Menu`);
    // On the home page she is greeted in a second line under the bar, with "Menu" closed (plans/89-available-now-everywhere.md).
    await open("/", "[data-site-menu]");
    const homeBar = await bar();
    const homeHello = await drawnIn("[data-site-header] .warm-hello");
    check('on the home page her greeting is drawn in a line of its own under "Connect" and "Menu"', homeHello.length === 1 && homeHello[0].words === `Hello, ${anna.name.split(" ")[0]}` && homeHello[0].top >= Math.max(...homeBar.map((piece) => piece.bottom)) - 1, JSON.stringify(homeHello));
    // Every link is pressed from "My calls" (it read "Past calls" before plans/177). ("Messages" is no link of the menu since plans/202: it is the speech bubble beside the glass.)
    const led: string[] = [];
    for (const link of LINKS) {
      await open("/calls", "[data-site-menu]");
      await press("[data-site-menu] summary");
      await press(`[data-site-header] nav a[href="${link.href}"]`);
      const there = await until(async () => (link.href === "/" ? (await pathNow()) === "/" : (await pathNow()).startsWith(link.leads ?? link.href)) && (await textOf("main h1")) !== "" && (await textOf("main h1")) !== "My calls");
      if (!there || (await menuOpen())) led.push(`${link.words}: at ${await pathNow()}, "${await textOf("main h1")}", menu ${(await menuOpen()) ? "still open" : "closed"}`);
    }
    check("every link in the menu leads to its page, and the menu is closed there", led.length === 0, led.join("; "));
    await open("/", "[data-site-menu]");
    await press("[data-site-menu] summary");
    await press('[data-site-header] nav a[href="/"]');
    check('"Home" pressed on the home page closes the menu too', (await until(async () => !(await menuOpen()))) && (await pathNow()) === "/");
    const homeHint = await hint("[data-welcome]");
    check('the home page\'s search box has the hint "Search creator by name or @handle", and it is not cut', homeHint?.words === "Search creator by name or @handle" && fits(homeHint), JSON.stringify(homeHint));
    // A page that already has the large search box has no glass (the founder, 31 December 2026), and "Menu" is at the far end again.
    const noGlass = async () => (await glassPlace()) === null && ((await bar()).find((piece) => piece.words.startsWith("Menu"))?.right ?? 0) >= PHONE.width - 20;
    check('the home page shows her the large search box: no glass there, and "Menu" stands at the far end', (await count("[data-welcome]")) === 1 && (await noGlass()), JSON.stringify(await bar()));
    await open("/search", 'main input[name="q"]');
    check("nor on the search page", await noGlass(), JSON.stringify(await bar()));
    await db.insert(schema.follows).values({ followerId: anna.id, hostId: mia.id, how: "self" });
    let followingHome = false;
    try {
      await open("/", "[data-site-menu]");
      followingHome = (await count("[data-welcome]")) === 0 && (await glassPlace()) !== null;
    } finally {
      await db.delete(schema.follows).where(and(eq(schema.follows.followerId, anna.id), eq(schema.follows.hostId, mia.id)));
    }
    check("once she follows a host her home page has no large box, and the glass is there", followingHome);
    // With scripts switched off the fold is the browser's own, and the links are plain links.
    await chromeDo("Emulation.setScriptExecutionDisabled", { value: true });
    await open("/calls", "[data-site-menu]");
    await press("[data-site-menu] summary");
    const plain = (await bar()).slice(2);
    await inPage("window.__before = true");
    await press('[data-site-header] nav a[href="/following"]');
    const plainLed = await until(async () => (await inPage<boolean>(`window.__before !== true && document.readyState === "complete"`)) && (await pathNow()) === "/following");
    await chromeDo("Emulation.setScriptExecutionDisabled", { value: false });
    check('with scripts switched off "Menu" still opens, and a link in it still leads to its page', named(plain).startsWith("Home | Following") && plainLed, `${named(plain)}; at ${await pathNow()}`);
    await chromeDo("Emulation.setScriptExecutionDisabled", { value: true });
    await open("/calls", "[data-find-link]");
    await inPage("window.__before = true");
    await press("[data-find-link]");
    const glassLed = await until(async () => (await inPage<boolean>(`window.__before !== true && document.readyState === "complete"`)) && (await pathNow()) === "/search");
    await chromeDo("Emulation.setScriptExecutionDisabled", { value: false });
    check("with scripts switched off the glass is a plain link to the search page", glassLed, await pathNow());

    // ----------------------------------------------------------------------
    console.log('\n11. "Past calls" on a phone: a card for each call');
    await open("/calls", "[data-call]");
    /** Where a cell of a call's row is drawn, with its words and the words the styles write before them. */
    const cell = (callId: string, name: string) =>
      inPage<{ words: string; before: string; top: number; bottom: number; left: number; right: number; shown: string } | null>(
        `(() => { const piece = document.querySelector('[data-call="${callId}"] [data-cell="${name}"]'); if (!piece) return null; const box = piece.getBoundingClientRect(); const before = getComputedStyle(piece, "::before").content; return { words: piece.innerText.trim(), before: before === "none" || before === "normal" ? "" : before.slice(1, -1), top: box.top, bottom: box.bottom, left: box.left, right: box.right, shown: getComputedStyle(piece).display }; })()`,
      );
    const cardOf = async (callId: string) => Object.fromEntries(await Promise.all(["when", "with", "role", "status", "payment", "rating", "link"].map(async (name) => [name, await cell(callId, name)] as const)));
    const first = await cardOf(toRate.id);
    check("each call is on the page once, the newest first, and nothing is wider than the screen", (await inPage<string>(`[...document.querySelectorAll("[data-call]")].map((row) => row.dataset.call).join(",")`)) === [toRate.id, rated.id, cancelled.id].join(",") && (await notWider()) && (await inPage<boolean>(`(() => { const box = document.querySelector("[data-calls]"); return box.scrollWidth <= box.clientWidth + 1; })()`)));
    check("the table's heading row is not drawn", (await drawnIn("[data-calls] th")).length === 0);
    // Less to read (the founder, 21 December 2026): an ordinary call says neither which side she was on (she has only ever
    // been a customer), nor "Finished", nor "Charged $26.03". Its card has three lines.
    const lines = [first.when, first.with, first.link];
    check("an ordinary call's card has three lines: when; who; her rating and \"Details\"", lines.every(Boolean) && lines.every((line, at) => at === 0 || line!.top >= lines[at - 1]!.bottom - 1) && first.role === null && first.status!.shown === "none" && first.payment!.shown === "none" && Math.abs(first.rating!.top - first.link!.top) <= 12 && first.link!.left > first.rating!.left, JSON.stringify(lines.map((line) => line && Math.round(line.top))));
    check('it reads her name and "My rating: Rate", and neither "Finished" nor "Charged $26.03"', first.with!.words === mia.name && first.status!.words === "" && first.payment!.words === "" && `${first.rating!.before}${first.rating!.words}` === "My rating: Rate" && !(await said("Finished")) && !(await said("Charged $26.03")) && !(await said("I was the")), `${first.status!.words} / ${first.payment!.words} / ${first.rating!.before}${first.rating!.words}`);
    const second = await cardOf(rated.id);
    const third = await cardOf(cancelled.id);
    check('a call whose money was all given back says "Refunded in full", with her 5 stars; a cancelled one says "Cancelled · Not charged" and has no rating line', second.payment!.words === "Refunded in full" && second.payment!.before === "" && `${second.rating!.before}${second.rating!.words}` === "My rating: 5 stars" && third.status!.words === "Cancelled" && `${third.payment!.before}${third.payment!.words}` === "· Not charged" && Math.abs(third.payment!.top - third.status!.top) <= 3 && `${third.rating!.before}${third.rating!.words}` === "" && !(await said("Charged $0.00")), `${second.payment!.words} / ${second.rating!.words} / ${third.status!.words} ${third.payment!.words}`);
    const detailLinks = await inPage<{ words: string; href: string; tall: number }[]>(`[...document.querySelectorAll('[data-call] [data-cell="link"] a')].map((a) => ({ words: a.innerText.trim(), href: a.getAttribute("href"), tall: a.getBoundingClientRect().height }))`);
    check('each card has its "Details" link, at least 44 pixels tall, and there is no "Results"', detailLinks.length === 3 && detailLinks.every((link, at) => link.words === "Details" && link.href === `/calls/${[toRate.id, rated.id, cancelled.id][at]}/results?from=calls` && link.tall >= 44) && !(await said("Results")), detailLinks.map((link) => `${link.words} ${Math.round(link.tall)}`).join(", "));
    check('"Rate" is at least 44 pixels tall and leads to the call', (await inPage<boolean>(`(() => { const a = document.querySelector('[data-call="${toRate.id}"] [data-cell="rating"] a'); return Boolean(a) && a.innerText.trim() === "Rate" && a.getAttribute("href") === "/calls/${toRate.id}/results?from=calls" && a.getBoundingClientRect().height >= 44; })()`)));

    // ----------------------------------------------------------------------
    console.log("\n12. Signed in on a phone: the small links, and the price on the first screen");
    await open("/following", 'main a[href="/search"]');
    check('"Find a host" on the Following page is at least 44 pixels tall', (await inPage<boolean>(`(() => { const a = document.querySelector('main a[href="/search"]'); return a.innerText.trim() === "Find a host" && a.getBoundingClientRect().height >= 44; })()`)) && (await notWider()));
    await open("/account", "[data-account-photo]");
    check('"My account" no longer says the line about the email address (the founder, 15 December 2026), and is not wider than the phone', !(await said("To change your email address")) && !(await said(anna.email)) && (await notWider()));
    await open(page(mia.handle), times("ask"));
    const memberBar = await bar();
    check("on a host's page her bar is one line, and the heading is inside the first 667 pixels", oneLine(memberBar) && memberBar.length === 2 && (await endOf("[data-host-heading]")) <= PHONE.height, `the heading ends at ${Math.round(await endOf("[data-host-heading]"))}`);

    // ----------------------------------------------------------------------
    console.log('\n13. Asking right under the chosen time, on a phone: one line in view, the others under "Full details", no tick box (plans/120, 121, 122)');
    // (Mia's page is open, with her times for 30 minutes: $40.00.)
    check("there is no box and no button before a time is pressed", (await count("#ask [data-request-box]")) === 0 && (await count("#ask [data-reserve]")) === 0 && (await count(`${times("ask")}[aria-pressed="true"]`)) === 0);
    await inPage("window.__samePage = true");
    await press(times("ask"));
    const boxCame = await until(async () => (await count('#ask [data-request-box="ok"]')) > 0);
    const box = await inPage<{ pressed: number; go: string; here: string; under: boolean; same: boolean } | null>(`(() => { const box = document.querySelector('#ask [data-request-box="ok"]'); const chosen = [...document.querySelectorAll(${JSON.stringify(`${times("ask")}[aria-pressed="true"]`)})]; const all = [...document.querySelectorAll(${JSON.stringify(times("ask"))})]; return box && chosen.length > 0 ? { pressed: chosen.length, go: chosen[0].getAttribute("data-go"), here: location.pathname + location.search, under: all.every((time) => time.getBoundingClientRect().bottom <= box.getBoundingClientRect().top), same: window.__samePage === true } : null; })()`);
    check("a press on a time chooses that one time, and the request's box opens under the times: no other page, the time in the address, no \"Reserve\"", boxCame && box !== null && box.pressed === 1 && box.here === box.go && box.under && box.same && (await count("#ask [data-reserve]")) === 0 && (await notWider()), JSON.stringify(box));
    /** The points on the page, in the page's order: each with its words, and whether it can be seen as the page stands. */
    const pointsNow = () => inPage<Array<{ words: string; seen: boolean }>>(`[...document.querySelectorAll('[data-points="view"] p, [data-points="folded"] li')].map((li) => ({ words: li.textContent.replace(/\\s+/g, " ").trim(), seen: li.checkVisibility() }))`);
    const seenNow = async () => (await pointsNow()).filter((point) => point.seen).map((point) => point.words);
    const detailsOpen = () => inPage<boolean>(`document.querySelector("[data-full-details]")?.open === true`);
    const SEND = "#ask [data-request-send]";
    // Today's points, from the one list the page and the apps are written from. A moment in a sentence is written by
    // the browser in its own time zone, so any words may stand there; everything else must be there letter for letter.
    const letters = (words: string) => words.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    // The line in view ends with these words for a call that is close, and without them for one far ahead (the unit tests
    // hold that rule): built here for a close one, and read on the page with or without them.
    const SOONER = ", or immediately if the call is sooner";
    const today = bookPoints({ hostName: mia.name, totalCents: 4000, freeCancelMinutes: 1440, answerBy: now, payBy: { kind: "day_before", until: now }, hostToo: false }).map((point) => new RegExp(`^${point.map((part) => (typeof part === "string" ? letters(part) : "bold" in part ? letters(part.bold) : ".+")).join("").replace(letters(SOONER), `(${letters(SOONER)})?`)}$`));
    const CANCEL = "You can cancel for free until 24 hours before the call starts. After that, cancelling costs the full booked price.";
    const closed = await pointsNow();
    const inViewNow = closed.filter((point) => point.seen).map((point) => point.words);
    check(
      // (Anna has asked Mia for a call before: the money line is in view only at a person's first request, plans/157, part 3. A first request is held by app-booking-check and the unit tests.)
      "one line is in view for someone who has asked before: her cancelling rule, which costs something; the money line is under \"Full details\"",
      inViewNow.length === 1 && inViewNow[0] === CANCEL && closed.some((point) => !point.seen && /^Nothing is charged now\./.test(point.words)) && (await textOf('#ask [data-request-box="ok"] h3')) === `Request a call with ${mia.name}`,
      inViewNow.map((words) => words.slice(0, 40)).join(" | "),
    );
    const fold = await inPage<{ words: string; tall: number; seen: boolean } | null>(`(() => { const line = document.querySelector("[data-full-details] > summary"); return line ? { words: line.innerText.trim(), tall: line.getBoundingClientRect().height, seen: line.checkVisibility() } : null; })()`);
    check('"Full details" stands under them (right above the button since plans/157, part 3), at least 44 pixels tall, and it is closed: the other eight points are on the page and not in view', fold?.words === "Full details" && fold.seen && fold.tall >= 44 && !(await detailsOpen()) && closed.length === 9 && closed.filter((point) => !point.seen).length === 8 && (await placeOf("[data-full-details]"))!.top >= (await placeOf('[data-points="view"]'))!.bottom - 1, JSON.stringify(fold));
    // No tick box (plans/121-saved-cards.md): the card's field stands in the box, one grey line under it says it is saved, and
    // what pressing the button allows is one press away, right above the button.
    const card = await inPage<{ ticks: number; field: boolean; line: string; button: string } | null>(`(() => { const box = document.querySelector('#ask [data-request-box="ok"]'); return box ? { ticks: box.querySelectorAll('input[type="checkbox"]').length, field: box.querySelector("[data-card-field]") !== null, line: box.querySelector("[data-card-saved-line]")?.innerText.trim() ?? "", button: box.querySelector("[data-request-send]")?.innerText.trim() ?? "" } : null; })()`);
    check('there is no tick box: the card\'s field is in the box, with "Your card is saved for your next calls." under it and the one button "Request to book"', card !== null && card.ticks === 0 && card.field && card.line === "Your card is saved for your next calls." && card.button === "Request to book" && !(await detailsOpen()), JSON.stringify(card));
    const cardFold = await inPage<{ line: string; open: boolean; words: string; under: boolean; above: boolean } | null>(`(() => { const fold = document.querySelector("#ask [data-card-terms]"); const line = document.querySelector("#ask [data-card-saved-line]"); const send = document.querySelector("#ask [data-request-send]"); const whole = fold?.closest("[data-full-details]"); return fold && whole && line && send ? { line: fold.querySelector("p").textContent.trim(), open: whole.open, words: fold.querySelectorAll("p")[1].textContent.trim(), under: whole.getBoundingClientRect().top >= line.getBoundingClientRect().bottom - 1, above: whole.getBoundingClientRect().bottom <= send.getBoundingClientRect().top + 1 } : null; })()`);
    check('"Card terms" is inside "Full details" (the founder, 21 December 2026), which stands between that line and the button, closed, with the whole wording word for word', cardFold !== null && cardFold.line === "Card terms" && !cardFold.open && cardFold.under && cardFold.above && cardFold.words === cardTermsMore(4000, false, { button: "Request to book", card: "new" }), JSON.stringify(cardFold)?.slice(0, 120));
    const buttonClosed = await placeOf(SEND);
    await press("[data-full-details] > summary");
    const opened = await pointsNow();
    const once = today.map((point) => opened.filter((drawn) => point.test(drawn.words)).length);
    check('a press on "Full details" opens the other points in place, and no page is loaded', (await detailsOpen()) && opened.length === 9 && opened.every((point) => point.seen) && (await inPage<boolean>("window.__samePage === true")));
    check("every one of today's nine points is then on the page, word for word, each exactly once", today.length === 9 && once.every((times) => times === 1), once.join(","));
    // The folded ones keep the order they have today: today's list with the one in view taken out.
    const foldedNow = opened.slice(1).map((point) => point.words);
    const foldedToday = today.filter((point) => !inViewNow.some((words) => point.test(words)));
    check("the eight that were folded stand in the order they have today", foldedNow.length === 8 && foldedToday.length === 8 && foldedToday.every((point, at) => point.test(foldedNow[at])), foldedNow.map((words) => words.slice(0, 24)).join(" | "));
    const buttonOpen = await placeOf(SEND);
    // With every point in view, as it was before, the button stood where it stands now, less the line "Full details".
    const before = buttonOpen!.top - fold!.tall;
    check("the button is higher on the page than it was with every point in view", Boolean(buttonClosed && buttonOpen) && buttonClosed!.top < before, `${Math.round(buttonClosed!.top)} pixels from the top, ${Math.round(before)} before`);
    await press("[data-full-details] > summary");
    check("a second press folds them away again, and nothing on the page is wider than the screen", !(await detailsOpen()) && (await seenNow()).length === 1 && (await notWider()));
    // The page on which a member books with membership time takes the month's money at that moment: it is not folded.
    await open(`${page(cleo.handle)}?mlength=15`, times("member"));
    // Through "Reserve" itself: a press on a member's time, then the link that appears in the member's box.
    await press(times("member"));
    const memberReserve = await inPage<string | null>(`document.querySelector("#member [data-reserve]")?.getAttribute("href") ?? null`);
    check('a press on a member\'s time brings "Reserve", which leads to the member\'s booking page', memberReserve !== null && memberReserve.includes("as=member") && memberReserve.includes("start="), String(memberReserve));
    await open(memberReserve ?? "/", 'input[name="wordsVersion"]');
    const memberPoints = await inPage<{ all: number; seen: number }>(`(() => { const points = [...document.querySelectorAll("main section li")]; return { all: points.length, seen: points.filter((li) => li.checkVisibility()).length }; })()`);
    check('the member\'s booking page is not folded: all of its points are in view, and there is no "Full details"', memberPoints.all > 3 && memberPoints.seen === memberPoints.all && (await count("[data-full-details]")) === 0 && !(await said("Full details")), JSON.stringify(memberPoints));

    // ----------------------------------------------------------------------
    console.log("\n14. On a computer, 1280 pixels wide: the top bar and the table are as before");
    await chromeDo("Emulation.setDeviceMetricsOverride", { ...COMPUTER, deviceScaleFactor: 1, mobile: false });
    await open("/calls", "[data-call]");
    const wideBar = await bar();
    check('the bar is one row of every link, then "Sign out"; there is no "Menu"', named(wideBar) === [APP_NAME, ...LINKS.map((link) => link.words.replace(" (1)", "")), "Sign out"].join(" | ") && oneLine(wideBar) && wideBar.every((piece, at) => at === 0 || piece.left >= wideBar[at - 1].right), named(wideBar));
    const wide = await cardOf(toRate.id);
    const cells = Object.values(wide).filter((one) => one !== null);
    check("\"Past calls\" is a table: its heading row is drawn, and a call's cells stand side by side in one row", named(await drawnIn("[data-calls] th")).startsWith("Started | With | Status | Payment | My rating") && wide.role === null && cells.every((one) => one?.shown === "table-cell") && cells.every((one, at) => at === 0 || one!.left >= cells[at - 1]!.right - 1) && (await inPage<string>(`getComputedStyle(document.querySelector("[data-call]")).display`)) === "table-row");
    check('its cells say only their own words (nothing for an ordinary charge, "Rate"), and the link says "Details"', wide.payment!.words === "" && wide.payment!.before === "" && wide.rating!.words === "Rate" && wide.rating!.before === "" && wide.link!.words === "Details", `${wide.payment!.before}${wide.payment!.words} / ${wide.rating!.before}${wide.rating!.words} / ${wide.link!.words}`);
    // The magnifying glass on a computer (plans/201).
    const wideGlass = await glassPlace();
    const accountLink = wideBar.find((piece) => piece.words === "My account");
    const signOut = wideBar.at(-1);
    // The Tab key itself, from "My account": it lands on the speech bubble (plans/202), then on the glass, and from there on "Sign out".
    const focused = () => inPage<string>(`(() => { const at = document.activeElement; return at?.matches("[data-find-link]") ? "the glass" : at?.matches("[data-messages-link]") ? "the bubble" : (at?.innerText ?? "").trim(); })()`);
    await inPage(`document.querySelector('[data-site-header] nav a[href="/account"]').focus()`);
    await key("Tab", 9);
    const afterAccount = await focused();
    await key("Tab", 9);
    const afterBubble = await focused();
    await key("Tab", 9);
    const keyboardOrder = `${afterAccount} / ${afterBubble} / ${await focused()}`;
    const wideBubble = await placeNow("[data-messages-link]");
    check('the bubble and the glass stand between "My account" and "Sign out" on the same line, the bubble first, and the keyboard reaches them in that order', wideGlass !== null && wideBubble !== null && Boolean(accountLink && signOut) && wideBubble.left >= accountLink!.right && wideBubble.right <= wideGlass.left + 1 && wideGlass.right <= signOut!.left && oneLine([accountLink!, { ...wideGlass, words: "" }, signOut!]) && wideBubble.top < accountLink!.bottom && wideBubble.bottom > accountLink!.top && keyboardOrder === "the bubble / the glass / Sign out", `${JSON.stringify(wideGlass)}; ${keyboardOrder}`);
    const barEnds = async () => (await placeNow("[data-site-header]"))?.bottom ?? Infinity;
    const wideMain = await mainTop();
    await press("[data-find-link]");
    const wideBox = await boxPlace();
    check("a press opens the box under the bar, at its far end, with the cursor in it; the page does not move", wideBox !== null && (await cursorInBox()) && wideBox.top >= (await barEnds()) - 1 && wideBox.left > COMPUTER.width / 2 && wideBox.right <= COMPUTER.width && (await mainTop()) === wideMain && (await notWider()), JSON.stringify(wideBox));
    await key("Tab", 9);
    check("Tab closes it: the box does not stay open behind the keyboard", (await boxPlace()) === null);
    await press("[data-find-link]");
    const openedAgain = (await boxPlace()) !== null;
    await press("main h1");
    check("a press elsewhere on the page closes it, and so does a second press on the glass", openedAgain && (await boxPlace()) === null && (await (async () => { await press("[data-find-link]"); await press("[data-find-link]"); return (await boxPlace()) === null; })()));
    // Where the bar's links wrap, the glass can stand anywhere: the box is tied to the bar and stays on the screen.
    const offScreen: string[] = [];
    for (const width of [640, 700]) {
      await chromeDo("Emulation.setDeviceMetricsOverride", { width, height: COMPUTER.height, deviceScaleFactor: 1, mobile: false });
      await open("/calls", "[data-find-link]");
      await press("[data-find-link]");
      const box = await boxPlace();
      if (!box || box.left < 0 || box.right > width || !(await notWider()) || (await count("[data-site-menu] summary")) !== 1 || (await drawnIn("[data-site-menu] summary")).length !== 0) offScreen.push(`${width}: ${JSON.stringify(box)}`);
    }
    await chromeDo("Emulation.setDeviceMetricsOverride", { ...COMPUTER, deviceScaleFactor: 1, mobile: false });
    check("at 640 and 700 pixels wide, where the links wrap, the open box is wholly on the screen", offScreen.length === 0, offScreen.join("; "));
    // A page written from the right (Arabic): the bar is turned, and so are the glass and its box.
    await open("/calls", "[data-find-link]");
    await inPage(`document.documentElement.dir = "rtl"`);
    await press("[data-find-link]");
    const turnedGlass = await glassPlace();
    const turnedBox = await boxPlace();
    check("written from the right, the glass and its box stand at the left end, on the screen", turnedGlass !== null && turnedBox !== null && turnedGlass.right < COMPUTER.width / 2 && turnedBox.left >= 0 && turnedBox.right < COMPUTER.width / 2 && (await notWider()), `${JSON.stringify(turnedGlass)}; ${JSON.stringify(turnedBox)}`);
    // A host has "Available now" in a second line of her bar. For a moment Anna has an approved profile, which is all the slide needs.
    await db.insert(schema.hostProfiles).values({ userId: anna.id, handle: `ps${RUN}anna`, handleKey: `ps${RUN}anna`, displayName: "Anna Display", about: "", pricePer15Cents: 2000, status: "approved", hidden: true, usConfirmedAt: now });
    let slideSeen = "";
    try {
      await open("/calls", "[data-site-now]");
      await press("[data-find-link]");
      const slide = await placeNow("[data-site-now]");
      const hostBox = await boxPlace();
      if (!slide || !hostBox || hostBox.top < slide.bottom - 1) slideSeen = `the slide ${JSON.stringify(slide)}; the box ${JSON.stringify(hostBox)}`;
    } finally {
      await db.delete(schema.hostSettings).where(eq(schema.hostSettings.userId, anna.id));
      await db.delete(schema.hostProfiles).where(eq(schema.hostProfiles.userId, anna.id));
    }
    check('a host has "Available now" in a second line of her bar: the box opens under that line and covers none of it', slideSeen === "", slideSeen);
    await chromeDo("Network.clearBrowserCookies");
    await open(page(mia.handle), times("ask"));
    const wideVisitor = await bar();
    check('a visitor\'s bar has "Find a host" there, as before', named(wideVisitor) === `${APP_NAME} | Find a host | Sign in | Create an account` && oneLine(wideVisitor), named(wideVisitor));
    await open("/", '[data-site-header="visitor"]');
    check("and the front page's own bar is one line there too", named(await bar()) === `${APP_NAME} | Sign in | Create an account` && oneLine(await bar()));
    // ----------------------------------------------------------------------
    console.log('\n15. "Hosts to explore" on the visitor\'s front page: on a computer, then on a phone');
    // The database may hold other hosts too, so the cards are taken as the page draws them.
    const exploreCards = () =>
      inPage<Array<{ handle: string; href: string; top: number; bottom: number; left: number; right: number; linkTall: number; words: string; inside: boolean }>>(
        `[...document.querySelectorAll("[data-hosts-to-explore] [data-explore-host]")].map((card) => { const box = card.getBoundingClientRect(); const link = card.querySelector("a[data-host-heading]"); return { handle: card.dataset.exploreHost, href: link?.getAttribute("href") ?? "", top: box.top + window.scrollY, bottom: box.bottom + window.scrollY, left: box.left, right: box.right, linkTall: link?.getBoundingClientRect().height ?? 0, words: card.innerText, inside: card.scrollWidth <= card.clientWidth + 1 && [...card.querySelectorAll("a, p, span")].every((piece) => piece.getBoundingClientRect().right <= box.right + 1) }; })`,
      );
    /** Wanda's card: there, saying "Available now", with her 30-letter account as its heading, and no word of it outside the card. */
    const wandaFits = (cards: Awaited<ReturnType<typeof exploreCards>>) => {
      const card = cards.find((one) => one.handle === wanda.handle);
      return Boolean(card) && card!.words.includes(`Instagram @${longName}`) && card!.words.includes("Available now") && cards.every((one) => one.inside);
    };
    // (Nobody is signed in, and the window is 1280 pixels wide.)
    await wandaOnline();
    await open("/", '[data-site-header="visitor"]');
    const wideCards = await exploreCards();
    check('on a computer "Hosts to explore" is two cards across, equally wide, still under the search box', wideCards.length >= 2 && wideCards.length <= 6 && Math.abs(wideCards[0].top - wideCards[1].top) <= 1 && wideCards[1].left >= wideCards[0].right && Math.abs(wideCards[0].right - wideCards[0].left - (wideCards[1].right - wideCards[1].left)) <= 1 && ((await placeOf('main input[name="q"]'))?.bottom ?? Infinity) <= wideCards[0].top && (await notWider()), `${wideCards.length} cards`);
    check("a host with a 30-letter account name is in it as available now, and her name stays inside her card", wandaFits(wideCards), wideCards.map((card) => `${card.handle} ${card.inside ? "inside" : "RUNS OUT"}`).join(", "));
    await chromeDo("Emulation.setDeviceMetricsOverride", { ...PHONE, deviceScaleFactor: 1, mobile: true });
    await wandaOnline();
    await open("/", '[data-site-header="visitor"]');
    const phoneCards = await exploreCards();
    const searchPlace = await placeOf('main input[name="q"]');
    const hintPlace = await placeOf("#front-search-hint");
    const titlePlace = await placeOf("[data-hosts-to-explore] h2");
    check("the search box is still the first thing on the front page: on the first screen, with nothing to press or type in above it in the page's body", Boolean(searchPlace) && searchPlace!.bottom <= PHONE.height && (await inPage<boolean>(`(() => { const first = document.querySelector("main :is(a, button, input, select, textarea)"); return first === document.querySelector('main input[name="q"]'); })()`)), JSON.stringify(searchPlace));
    check('"Hosts to explore" stands under the search box and its hint, with one to six cards under it', Boolean(searchPlace && hintPlace && titlePlace) && (await textOf("[data-hosts-to-explore] h2")) === "Hosts to explore" && searchPlace!.bottom <= hintPlace!.top && hintPlace!.bottom <= titlePlace!.top && phoneCards.length >= 1 && phoneCards.length <= 6 && titlePlace!.bottom <= phoneCards[0].top, `${phoneCards.length} cards; ${JSON.stringify({ searchPlace, hintPlace, titlePlace })}`);
    check("on a phone the cards stand one under the other, none wider than the screen", phoneCards.every((card, at) => (at === 0 || card.top >= phoneCards[at - 1].bottom) && card.left >= 0 && card.right <= PHONE.width) && (await notWider()));
    check("the 30-letter account name stays inside its card on a phone too, on more than one line if need be", wandaFits(phoneCards), phoneCards.map((card) => `${card.handle} ${card.inside ? "inside" : "RUNS OUT"}`).join(", "));
    check("each card's heading is a link to its host's page, at least 44 pixels tall, and the card says her price, with no \"New on\" for a host nobody has rated", phoneCards.every((card) => card.href === `/@${card.handle}` && card.linkTall >= 44 && !card.words.includes("New on") && /(Free calls|\d for \d+ (minutes|hours?))/.test(card.words) && !card.words.includes("per 15 minutes")), phoneCards.map((card) => `${card.href} ${Math.round(card.linkTall)}`).join(", "));
    check("a card is short: no languages, no line of social accounts", phoneCards.every((card) => !card.words.includes("Languages:")) && (await count("[data-hosts-to-explore] [data-socials]")) === 0);
    if (phoneCards.length > 0) {
      await press(`[data-explore-host="${phoneCards[0].handle}"] a[data-host-heading]`);
      const led = await until(async () => (await pathNow()) === `/@${phoneCards[0].handle}` && (await count("[data-host-heading]")) > 0);
      check("a press on the first card leads to that host's page", led, await pathNow());
    }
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
    if (callIds.length) {
      await db.delete(schema.ratings).where(inArray(schema.ratings.callId, callIds));
      await db.delete(schema.attendanceEvents).where(inArray(schema.attendanceEvents.callId, callIds));
      await db.delete(schema.payments).where(inArray(schema.payments.callId, callIds));
      await db.delete(schema.bookings).where(inArray(schema.bookings.callId, callIds));
      await db.delete(schema.calls).where(inArray(schema.calls.id, callIds));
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
