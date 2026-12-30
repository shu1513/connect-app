/**
 * Real check: "Collect earnings" on a host's Home page (plans/186-collect-on-home.md).
 *
 * It makes a host, Maya, and a customer, Sam, in a database made for checking, signs Maya in in a hidden Chrome and
 * looks at the real pages of the running app:
 *
 *   1. Nothing ready: her Home page has no box.
 *   2. Money ready, payout account not ready: still no box (her Hosting page says why).
 *   3. Money ready and the account ready: the box, with what a press would do and "2 calls" as a link.
 *   4. The link opens the page of what is ready: the two calls, her share of each, "All my calls".
 *   5. A press asks first: "Collect $…?" with "Yes, collect" and "Cancel". "Cancel" puts the button back, and
 *      nothing was collected. The earnings box on her Hosting page asks the same.
 *   6. With --payouts, real test money: a call paid on a test card, the press, "Yes, collect", and her Home page
 *      says what was sent; the books hold one collection whose transfer Stripe accepted; the box is gone.
 *
 * It needs: the app running on the same database (a name ending in "_check"), Google Chrome (CHROME=/path
 * otherwise), and Stripe's TEST key. Collecting moves real test money, so --payouts needs a real test payout
 * account: Maya borrows the one of host@test.local and gives it back at the end. What it made at Stripe stays
 * there as test history. It removes its people and what they made.
 *
 * Usage: DATABASE_URL=…/something_check npx tsx scripts/home-collect-check.ts [--payouts] --app=http://localhost:3000
 */
import { config } from "dotenv";
config({ path: ".env.local", quiet: true });

import { spawn } from "node:child_process";
import { randomBytes, randomUUID } from "node:crypto";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { and, desc, eq, inArray, like, sql } from "drizzle-orm";
import { DEFAULT_FEE_TERMS, splitCharge } from "../src/lib/payments/pricing";
import { TERMS_VERSION } from "../src/lib/terms";
import { requireLocalDatabase } from "./local-only";

const arg = (name: string) => process.argv.find((one) => one.startsWith(`--${name}=`))?.slice(name.length + 3);
const BASE = (arg("app") ?? "http://localhost:3000").replace(/\/$/, "");
const WITH_PAYOUTS = process.argv.includes("--payouts");
const CHROME = process.env.CHROME ?? "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";
const RUN = randomUUID().slice(0, 8);
const MINUTE = 60_000;
const DAY = 24 * 60 * MINUTE;
const PORT = 9300 + Math.floor(Math.random() * 600);
const ZONE = "America/New_York";
const RETURN = "https://example.com/return";

let failed = 0;
function check(name: string, ok: boolean, detail?: unknown) {
  if (!ok) failed++;
  console.log(`  ${ok ? "ok  " : "FAIL"} ${name}${!ok && detail !== undefined ? `  (${typeof detail === "string" ? detail : JSON.stringify(detail)})` : ""}`);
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
  requireLocalDatabase();
  const database = new URL(process.env.DATABASE_URL ?? "").pathname.slice(1);
  if (!database.endsWith("_check")) throw new Error(`This check puts made-up people into the database, so it only runs against one made for checking (a name ending in "_check"), not "${database}".`);
  const { db, schema } = await import("../src/db");
  const [{ name: connected }] = (await db.execute(sql`select current_database() as name`)) as unknown as { name: string }[];
  if (connected !== database || !connected.endsWith("_check")) throw new Error(`Connected to "${connected}", not to "${database}". Nothing was touched.`);
  if ((await send("/login").catch(() => 0)) !== 200) throw new Error(`The app is not running at ${BASE}. Start it first, on the same database.`);
  if (WITH_PAYOUTS && !process.env.STRIPE_SECRET_KEY?.startsWith("sk_test_")) throw new Error("With --payouts this check needs the Stripe test key (sk_test_...) in .env.local.");
  const { stripe } = await import("../src/lib/payments/stripe");
  const { createPaymentForCall, startHold, syncHold } = await import("../src/lib/payments/hold");
  const { capturePayment } = await import("../src/lib/payments/actions");

  const now = new Date();
  const addresses = [`homecollect-${RUN}-maya@example.test`, `homecollect-${RUN}-sam@example.test`];
  const pricePer15Cents = 2000;
  // The test payout account, lent to Maya for the real part and given back at the end.
  const [seeded] = await db.select().from(schema.user).where(eq(schema.user.email, "host@test.local"));
  const [seededSettings] = seeded ? await db.select().from(schema.hostSettings).where(eq(schema.hostSettings.userId, seeded.id)) : [];
  const testAccount = seededSettings?.stripeAccountId ?? null;
  const testAccountReady = seededSettings?.payoutsReady ?? false;
  let lent = false;

  /** Removes the made-up people and every row that hangs on them, and nobody else. */
  const removePeople = async (ids: string[]) => {
    if (ids.length === 0) return;
    const calls = (await db.select({ id: schema.calls.id }).from(schema.calls).where(inArray(schema.calls.hostId, ids))).map((row) => row.id);
    const collections = (await db.select({ id: schema.collections.id }).from(schema.collections).where(inArray(schema.collections.hostId, ids))).map((row) => row.id);
    if (collections.length > 0) {
      await db.delete(schema.collectionItems).where(inArray(schema.collectionItems.collectionId, collections));
      await db.delete(schema.collections).where(inArray(schema.collections.id, collections));
    }
    if (calls.length > 0) {
      const payments = (await db.select({ id: schema.payments.id }).from(schema.payments).where(inArray(schema.payments.callId, calls))).map((row) => row.id);
      if (payments.length > 0) {
        await db.delete(schema.ledgerEntries).where(inArray(schema.ledgerEntries.paymentId, payments));
        await db.delete(schema.moneyOperations).where(inArray(schema.moneyOperations.paymentId, payments));
        await db.delete(schema.payments).where(inArray(schema.payments.id, payments));
      }
      await db.delete(schema.attendanceEvents).where(inArray(schema.attendanceEvents.callId, calls));
    }
    await db.delete(schema.bookings).where(inArray(schema.bookings.hostId, ids));
    if (calls.length > 0) await db.delete(schema.calls).where(inArray(schema.calls.id, calls));
    for (const one of await db.select().from(schema.stripeCustomers).where(inArray(schema.stripeCustomers.userId, ids))) await stripe().customers.del(one.stripeCustomerId).catch(() => undefined);
    await db.delete(schema.stripeCustomers).where(inArray(schema.stripeCustomers.userId, ids));
    await db.delete(schema.hostCalendars).where(inArray(schema.hostCalendars.userId, ids));
    await db.delete(schema.hostSettings).where(inArray(schema.hostSettings.userId, ids));
    await db.delete(schema.identityChecks).where(inArray(schema.identityChecks.userId, ids));
    await db.delete(schema.socialAccounts).where(inArray(schema.socialAccounts.userId, ids));
    await db.delete(schema.hostProfiles).where(inArray(schema.hostProfiles.userId, ids));
    await db.delete(schema.session).where(inArray(schema.session.userId, ids));
    await db.delete(schema.account).where(inArray(schema.account.userId, ids));
    await db.delete(schema.user).where(inArray(schema.user.id, ids));
  };
  const profile = mkdtempSync(join(tmpdir(), "home-collect-check-"));
  const chrome = spawn(CHROME, ["--headless=new", `--remote-debugging-port=${PORT}`, `--user-data-dir=${profile}`, "--no-first-run", "--lang=en-US", "about:blank"], { stdio: "ignore" });

  try {
    await db.delete(schema.rateLimit);
    // Maya signs up the way the form does, and opens the link in the confirmation email: her own sign-in is what the pages are opened with.
    const maya = { email: addresses[0], jar: new Map() as Jar, id: "" };
    await send("/api/auth/sign-up/email", { body: { name: "Maya Chen", email: maya.email, password: randomBytes(12).toString("base64url"), callbackURL: "/welcome" } });
    let link = "";
    for (let i = 0; i < 25 && !link; i++) {
      const found = await db.select().from(schema.emailOutbox).where(and(eq(schema.emailOutbox.to, maya.email), like(schema.emailOutbox.subject, "%Confirm your email%"))).orderBy(desc(schema.emailOutbox.createdAt));
      link = found[0]?.body.match(/https?:\/\/\S+/)?.[0] ?? "";
      if (!link) await pause(200);
    }
    if (!link) throw new Error("No confirmation email for Maya.");
    await send(link, { jar: maya.jar });
    maya.id = (await db.select().from(schema.user).where(eq(schema.user.email, maya.email)))[0].id;
    const welcomed = { adultConfirmedAt: now, termsAcceptedAt: now, termsVersion: TERMS_VERSION, timeZone: ZONE };
    await db.update(schema.user).set(welcomed).where(eq(schema.user.id, maya.id));
    const samId = `homecollect-${RUN}-sam`;
    await db.insert(schema.user).values({ id: samId, name: "Sam", email: addresses[1], emailVerified: true, ...welcomed });
    const handle = `homecollect${RUN}`;
    await db.insert(schema.hostProfiles).values({ userId: maya.id, handle, handleKey: handle, displayName: "Maya Chen", about: "I make cooking videos.", pricePer15Cents, status: "approved", sellerKind: "private", languages: ["en"], usConfirmedAt: now });
    await db.insert(schema.socialAccounts).values({ userId: maya.id, network: "youtube", nameTyped: handle, nameKey: handle, url: `https://www.youtube.com/@${handle}`, code: `homecollect-${RUN}`, codeExpiresAt: now, confirmedAt: now, isHeading: true });
    await db.insert(schema.identityChecks).values({ userId: maya.id, stripeSessionId: `vs_homecollect_${RUN}`, status: "verified", adult: true, verifiedName: "Maya Chen", checkedAt: now });
    const pretended = `acct_homecollect${RUN}`;
    const account = (stripeAccountId: string | null, payoutsReady: boolean) => db.insert(schema.hostSettings).values({ userId: maya.id, stripeAccountId, payoutsReady, payoutsCheckedAt: now }).onConflictDoUpdate({ target: schema.hostSettings.userId, set: { stripeAccountId, payoutsReady, payoutsCheckedAt: now } });
    await account(pretended, false);
    await db.insert(schema.hostCalendars).values({ userId: maya.id, timeZone: ZONE, lengths: "15,30,45,60", noticeHours: 24, horizonWeeks: 4, breakMinutes: 5 });

    /** A call that happened and was paid (pretended: Stripe does not know its charge), ready to collect. */
    const pretendCall = async (daysBack: number, minutes: number) => {
      const totalCents = pricePer15Cents * (minutes / 15);
      const startsAt = new Date(Math.floor((Date.now() - daysBack * DAY) / (60 * MINUTE)) * 60 * MINUTE);
      const endsAt = new Date(startsAt.getTime() + minutes * MINUTE);
      const [call] = await db.insert(schema.calls).values({ hostId: maya.id, customerId: samId, startsAt, endsAt, roomName: `homecollect-${randomUUID()}`, pricePer15Cents, closedAt: new Date(endsAt.getTime() + MINUTE) }).returning();
      await db.insert(schema.bookings).values({ hostId: maya.id, customerId: samId, startsAt, endsAt, lengthMinutes: minutes, breakMinutes: 5, pricePer15Cents, totalCents, freeCancelMinutes: 0, stage: "accepted", requestKey: randomUUID(), requestedAt: new Date(startsAt.getTime() - DAY), decidedAt: new Date(startsAt.getTime() - DAY), callId: call.id });
      await db.insert(schema.attendanceEvents).values([maya.id, samId].map((id) => ({ provider: "homecollect", providerEventId: randomUUID(), callId: call.id, type: "participant_joined", participantIdentity: id, providerTime: startsAt, payload: "{}" })));
      const split = splitCharge(totalCents, DEFAULT_FEE_TERMS, false);
      const [payment] = await db
        .insert(schema.payments)
        .values({ callId: call.id, coversFrom: startsAt, coversUntil: endsAt, pricePer15Cents, bookedCents: totalCents, feePercentBps: DEFAULT_FEE_TERMS.percentBps, feeFixedCents: DEFAULT_FEE_TERMS.fixedCents, feeForeignCardBps: DEFAULT_FEE_TERMS.foreignCardBps, status: "charged", chargedCents: totalCents, chargedAt: endsAt, originalFeeCents: split.feeCents, originalHostShareCents: split.hostShareCents, transferDueAt: new Date(endsAt.getTime() + DAY) })
        .returning();
      return { call, payment, shareCents: split.hostShareCents };
    };

    // The hidden Chrome, steered over its debugging port (as scripts/home-browser-check.ts does).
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
        const givenUp = setTimeout(() => {
          waiting.delete(id);
          reject(new Error(`Chrome did not answer "${method}" within 30 seconds.`));
        }, 30_000);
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
    await chromeDo("Emulation.setDeviceMetricsOverride", { width: 1100, height: 900, deviceScaleFactor: 1, mobile: false });
    const open = async (path: string, ready: string) => {
      await chromeDo("Page.navigate", { url: `${BASE}${path}` });
      for (let i = 0; i < 120; i++) {
        await pause(250);
        if (await inPage<boolean>(`document.readyState === "complete" && Boolean(document.querySelector(${JSON.stringify(ready)}))`)) {
          // The mark that a test server draws in the corner of every page is not part of Connect.
          await inPage(`(() => { const style = document.createElement("style"); style.textContent = "nextjs-portal { display: none !important; }"; document.head.append(style); })()`);
          await pause(900);
          return;
        }
      }
      throw new Error(`"${ready}" never appeared on ${path}.`);
    };
    await chromeDo("Network.clearBrowserCookies");
    for (const [name, value] of maya.jar) await chromeDo("Network.setCookie", { name, value, url: BASE });
    /** The words of one part of the page, or null when it is not there. */
    const text = (selector: string) => inPage<string | null>(`(() => { const part = document.querySelector(${JSON.stringify(selector)}); return part ? part.innerText.replace(/\\s+/g, " ").trim() : null; })()`);
    const click = (selector: string) => inPage<boolean>(`(() => { const part = document.querySelector(${JSON.stringify(selector)}); if (!part) return false; part.click(); return true; })()`);
    const until = async (expression: string, tries = 80) => {
      for (let i = 0; i < tries; i++) {
        if (await inPage<boolean>(`!!(${expression})`)) return true;
        await pause(250);
      }
      return false;
    };
    /** Her Home page, with its last part drawn (the box comes in after the page itself). */
    const home = async (path = "/") => {
      await open(path, "footer");
      // (Her numbers' part is no longer always there: a host with no numbers has none since 29 December 2026.)
      await until(`document.querySelector("[data-home-main]")`);
      await pause(1500);
    };
    const dollars = (cents: number) => `$${(cents / 100).toFixed(2)}`;
    const collectionsOfMaya = () => db.select().from(schema.collections).where(eq(schema.collections.hostId, maya.id));

    // ----------------------------------------------------------------------
    console.log("1. Nothing ready");
    await home();
    check("with nothing to collect her Home page has no box", (await text("[data-home-collect]")) === null && (await text("[data-home-collected]")) === null);

    console.log("\n2. Money ready, payout account not ready");
    const first = await pretendCall(2, 30);
    const second = await pretendCall(4, 45);
    const readyCents = first.shareCents + second.shareCents;
    await home();
    check("with her payout account not ready there is still no box", (await text("[data-home-collect]")) === null);

    console.log("\n3. Money ready and the account ready");
    await account(pretended, true);
    await home();
    const box = (await text("[data-home-collect]")) ?? "";
    check("the box says what is ready, what it is from, and what a press would send", box.includes(`Ready to collect: ${dollars(readyCents)} (from 2 calls)`) && box.includes(`${dollars(readyCents - 25)} to your Stripe account after the $0.25 payout fee.`) && box.includes("Collect earnings"), box);
    check("it stands right after her calendar", await inPage<boolean>(`(() => { const box = document.querySelector("[data-home-collect]"); const calendar = document.querySelector("[data-calendar]"); const numbers = document.querySelector("[data-home-numbers]"); return !!box && !!calendar && !!(calendar.compareDocumentPosition(box) & Node.DOCUMENT_POSITION_FOLLOWING) && (!numbers || !!(box.compareDocumentPosition(numbers) & Node.DOCUMENT_POSITION_FOLLOWING)); })()`));
    check('"2 calls" is a link to the page of what is ready, and the box lists no call', (await inPage<string | null>(`document.querySelector("[data-home-collect-from]")?.getAttribute("href") ?? null`)) === "/host/ready" && (await text("[data-home-collect-from]")) === "2 calls" && !box.includes("Sam"));

    console.log("\n4. The page of what is ready");
    await open("/host/ready", "[data-ready-title]");
    const rows = await inPage<string[]>(`[...document.querySelectorAll("[data-ready-row]")].map((row) => row.innerText.replace(/\\s+/g, " ").trim())`);
    check("its heading is the ready amount, not \"My calls\"", (await text("[data-ready-title]")) === `Ready to collect: ${dollars(readyCents)}`, await text("[data-ready-title]"));
    const links = await inPage<string[]>(`[...document.querySelectorAll('[data-ready-row] [data-cell="link"] a')].map((a) => a.getAttribute("href"))`);
    check("it lists the two calls, each with Sam, her own share of it and the way to that call", rows.length === 2 && rows.every((row) => row.includes("Sam") && row.includes("Details")) && [first, second].every((one) => rows.some((row) => row.includes(dollars(one.shareCents))) && links.includes(`/calls/${one.call.id}/results`)) && first.shareCents !== second.shareCents, { rows, links });
    check('the column is headed "My share", and "All my calls" leads to the whole list', ((await text("[data-ready-list] thead")) ?? "").includes("My share") && (await inPage<boolean>(`[...document.querySelectorAll("a")].some((a) => a.innerText.trim() === "All my calls" && a.getAttribute("href") === "/calls")`)));

    console.log("\n5. A press asks first");
    await home();
    await click("[data-collect]");
    await until(`document.querySelector("[data-collect-ask]")`);
    // A second tap that follows the first at once falls on a button that cannot be pressed yet.
    const tooSoon = await inPage<boolean>(`(() => { const yes = document.querySelector("[data-collect-yes]"); if (!yes) return false; const off = yes.disabled; yes.click(); return off; })()`);
    await pause(1200);
    check('"Yes, collect" cannot be pressed in the first moment: a double tap collects nothing', tooSoon && (await collectionsOfMaya()).length === 0 && (await inPage<string>("location.pathname + location.search")) === "/");
    const asked = (await text("[data-collect-ask]")) ?? "";
    check('the button turns into "Collect $…?" with "Yes, collect" and "Cancel", in the box itself', asked.includes(`Collect ${dollars(readyCents - 25)}?`) && asked.includes("Yes, collect") && asked.includes("Cancel") && (await text("[data-collect]")) === null, asked);
    check("nothing was collected by the first press", (await collectionsOfMaya()).length === 0);
    await click("[data-collect-cancel]");
    await until(`document.querySelector("[data-collect]")`);
    check('"Cancel" puts the button back, and nothing was collected', (await text("[data-collect-ask]")) === null && (await text("[data-collect]")) === "Collect earnings" && (await collectionsOfMaya()).length === 0);
    await open("/host?at=paid", "[data-earnings]");
    await click("[data-earnings] [data-collect]");
    await until(`document.querySelector("[data-earnings] [data-collect-ask]")`);
    check("the earnings box on her Hosting page asks the same question", ((await text("[data-earnings] [data-collect-ask]")) ?? "").includes(`Collect ${dollars(readyCents - 25)}?`) && (await collectionsOfMaya()).length === 0);

    // ----------------------------------------------------------------------
    if (!WITH_PAYOUTS) console.log("\n6. (skipped without --payouts: collecting real test money)");
    else {
      console.log("\n6. Real test money: the press, and what her Home page says afterwards");
      if (!testAccount || !seeded) throw new Error("There is no test payout account to lend (host@test.local has none).");
      // The pretended shares are put out of the way: a share with a made-up charge number cannot be sent.
      await db.update(schema.payments).set({ transferDueAt: new Date(Date.now() + 2 * DAY) }).where(inArray(schema.payments.id, [first.payment.id, second.payment.id]));
      await db.transaction(async (tx) => {
        await tx.update(schema.hostSettings).set({ stripeAccountId: null, payoutsReady: false }).where(eq(schema.hostSettings.userId, seeded.id));
        await tx.update(schema.hostSettings).set({ stripeAccountId: testAccount, payoutsReady: true }).where(eq(schema.hostSettings.userId, maya.id));
      });
      lent = true;
      // Real: a call paid on a test card. Its money is taken now; that a day has passed since is pretended.
      const startsAt = new Date(Math.ceil((Date.now() + 10 * MINUTE) / 1000) * 1000);
      const realCall = await db.transaction(async (tx) => {
        const [row] = await tx.insert(schema.calls).values({ hostId: maya.id, customerId: samId, startsAt, endsAt: new Date(startsAt.getTime() + 10 * MINUTE), roomName: `homecollect-${randomUUID()}`, pricePer15Cents }).returning();
        await createPaymentForCall(tx, row);
        return row;
      });
      const paymentOf = async () => (await db.select().from(schema.payments).where(eq(schema.payments.callId, realCall.id)))[0];
      const realPayment = await paymentOf();
      const [samRow] = await db.select().from(schema.user).where(eq(schema.user.id, samId));
      const begun = await startHold({ payment: realPayment, call: realCall, customer: samRow, now: new Date() });
      if (!("alreadyHeld" in begun)) await stripe().paymentIntents.confirm((await paymentOf()).stripePaymentIntentId!, { payment_method: "pm_card_visa", return_url: RETURN });
      await syncHold(realPayment.id, new Date());
      await capturePayment({ paymentId: realPayment.id, amountCents: realPayment.bookedCents, reason: "attendance", frozen: null, callEndsAt: realCall.endsAt });
      await db.update(schema.payments).set({ transferDueAt: new Date(Date.now() - 60 * MINUTE) }).where(eq(schema.payments.id, realPayment.id));
      const share = (await paymentOf()).originalHostShareCents ?? 0;

      await home();
      const real = (await text("[data-home-collect]")) ?? "";
      check("the box offers the real call's share", real.includes(`Ready to collect: ${dollars(share)} (from 1 call)`), real);
      await click("[data-collect]");
      await until(`document.querySelector("[data-collect-yes]") && !document.querySelector("[data-collect-yes]").disabled`);
      await click("[data-collect-yes]");
      const arrived = await until(`location.search.includes("collected=") && document.querySelector("[data-home-collected]")`, 240);
      await pause(1500);
      const done = (await text("[data-home-collected]")) ?? "";
      check('after "Yes, collect" she is on her Home page again, which says what was sent', arrived && (await inPage<string>("location.pathname")) === "/" && done.includes(`${dollars(share - 25)} sent to your Stripe payout account`) && done.includes("After the $0.25 payout fee. Stripe then pays your bank."), done);
      check("the line is the green one of a collection sent whole, and the box with the button is gone", (await inPage<string | null>(`document.querySelector("[data-home-collected]")?.getAttribute("data-home-collected") ?? null`)) === "whole" && (await text("[data-home-collect]")) === null);
      const made = await collectionsOfMaya();
      const items = made.length === 1 ? await db.select().from(schema.collectionItems).where(eq(schema.collectionItems.collectionId, made[0].id)) : [];
      const operations = items.length === 1 ? await db.select().from(schema.moneyOperations).where(eq(schema.moneyOperations.id, items[0].operationId)) : [];
      check("the books hold one collection of that one share, with the fee, and Stripe accepted its transfer", made.length === 1 && items.length === 1 && items[0].paymentId === realPayment.id && items[0].amountCents === share - 25 && items[0].payoutFeeCents === 25 && operations[0]?.status === "succeeded", { collections: made.length, items: items.map((one) => [one.amountCents, one.payoutFeeCents]), status: operations[0]?.status });
      await home();
      check("opened again without the press, her Home page has no box: nothing is ready", (await text("[data-home-collect]")) === null && (await text("[data-home-collected]")) === null);
      await home(`/?collected=${randomUUID()}`);
      check("an address that names another collection says nothing", (await text("[data-home-collected]")) === null);
      await home(`/?collected=${made[0]?.id}`);
      const again = await text("[data-home-collected]");
      await db.update(schema.collections).set({ acceptedAt: new Date(Date.now() - 20 * MINUTE) }).where(eq(schema.collections.hostId, maya.id));
      await home(`/?collected=${made[0]?.id}`);
      check("the same address says it again for a few minutes, and no longer twenty minutes later", again !== null && (await text("[data-home-collected]")) === null, again);
    }

    socket.close();
  } finally {
    chrome.kill();
    await pause(300);
    rmSync(profile, { recursive: true, force: true });
    const ids = (await db.select({ id: schema.user.id }).from(schema.user).where(inArray(schema.user.email, addresses))).map((row) => row.id);
    // The test payout account goes back to its own host before Maya is removed.
    if (lent && seeded && testAccount)
      await db.transaction(async (tx) => {
        await tx.update(schema.hostSettings).set({ stripeAccountId: null, payoutsReady: false }).where(inArray(schema.hostSettings.userId, ids));
        await tx.update(schema.hostSettings).set({ stripeAccountId: testAccount, payoutsReady: testAccountReady }).where(eq(schema.hostSettings.userId, seeded.id));
      });
    await removePeople(ids);
    await db.delete(schema.emailOutbox).where(inArray(schema.emailOutbox.to, addresses));
  }
  console.log(failed === 0 ? "\nAll checks passed." : `\n${failed} check(s) FAILED.`);
  if (failed > 0) process.exit(1);
}

main().then(
  () => process.exit(0),
  (error) => {
    console.error(error instanceof Error ? error.message : error);
    process.exit(1);
  },
);
