/**
 * Testing tool: the row "Haven't called lately" on a host's home page (plans/158-check-in.md, part 3: the website).
 * It checks that
 *
 *   - the row holds the past customers who are overdue by their own rhythm (someone with one call after 45 days,
 *     a weekly caller after 21, someone who calls every two weeks not yet after 25), the one with the most calls
 *     first, and three at most;
 *   - nobody is on it who has a call coming with her, a request to her that is alive, a time she keeps or times
 *     proposed; across a block or a report either way; who switched her messages off or unfollowed her; whose last
 *     call has a refund asked for or a bank dispute, or with whom a call was ever ended with "End call and report"; who wrote or was
 *     written to in the last 30 days; about whom she has a reminder; or with her page hidden, her account paused,
 *     or messages switched off;
 *   - "×" takes someone off until his next call, and writes nothing for someone who was never her customer or
 *     whose account is closed;
 *   - in a real browser: the box with its heading and three people side by side with "Last call …", nothing wider
 *     than a phone's screen, "×" (she stays on her home page), and a press that opens her conversation with him;
 *   - a customer's own home page has none of it, and none of it writes an email, a message or a phone alert;
 *   - wiping either person's account deletes what "×" stored.
 *
 * It makes its own people (two sign up for real, to open pages; the rest are written straight to the database),
 * needs no Stripe, and removes what it made. It empties the attempt limits (it signs people up), so it only runs
 * against a database made for checking (its name must end in "_check"), never the one other work shares. The pages
 * are read from the running app, and pressed in a hidden Chrome (CHROME=/path/to/chrome when it is not in the usual place).
 *
 * Usage: DATABASE_URL=…/something_check npx tsx scripts/not-lately-check.ts [--app=http://localhost:3000]
 */
import { config } from "dotenv";
config({ path: ".env.local", quiet: true });

import { spawn } from "node:child_process";
import { randomBytes, randomUUID } from "node:crypto";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { and, count as rows, desc, eq, inArray, like, or, sql } from "drizzle-orm";
import { checkInToday } from "../src/lib/home/check-in";
import { FOLLOW_UP_WORDS } from "../src/lib/home/follow-up";
import { NOT_LATELY_WORDS } from "../src/lib/home/not-lately";
import { TERMS_VERSION } from "../src/lib/terms";
import { requireLocalDatabase } from "./local-only";

const BASE = process.argv.find((arg) => arg.startsWith("--app="))?.slice("--app=".length).replace(/\/$/, "") ?? "http://localhost:3000";
const CHROME = process.env.CHROME ?? "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";
const RUN = randomUUID().slice(0, 8);
const MINUTE = 60_000;
const DAY = 24 * 60 * MINUTE;
const PORT = 9300 + Math.floor(Math.random() * 600);
const ZONE = "America/New_York";

let failures = 0;
function check(label: string, ok: boolean, detail: unknown = "") {
  const shown = typeof detail === "string" ? detail : JSON.stringify(detail);
  console.log(`${ok ? "  ok  " : " FAIL "} ${label}${!ok && shown ? `  (${shown.slice(0, 400)})` : ""}`);
  if (!ok) failures++;
}
const pause = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));
type Jar = Map<string, string>;
const asCookie = (jar: Jar) => [...jar].map(([name, value]) => `${name}=${value}`).join("; ");

/** One request to the app, the way a browser would send it. Cookies are kept in the jar. Redirects are not followed. */
async function send(path: string, options: { body?: unknown; jar?: Jar } = {}): Promise<{ status: number; text: string }> {
  const headers: Record<string, string> = { origin: BASE };
  if (options.body !== undefined) headers["content-type"] = "application/json";
  if (options.jar?.size) headers.cookie = asCookie(options.jar);
  const response = await fetch(path.startsWith("http") ? path : `${BASE}${path}`, { method: options.body !== undefined ? "POST" : "GET", headers, body: options.body !== undefined ? JSON.stringify(options.body) : undefined, redirect: "manual" });
  for (const cookie of response.headers.getSetCookie()) {
    const [pair] = cookie.split(";");
    const at = pair.indexOf("=");
    options.jar?.set(pair.slice(0, at).trim(), pair.slice(at + 1));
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
  const N = await import("../src/lib/people/not-lately");
  const C = await import("../src/lib/people/check-ins");
  const { block, unblock } = await import("../src/lib/safety/blocks");
  const { setSwitches, switches } = await import("../src/lib/safety/switches");
  const closing = await import("../src/lib/profiles/closing");
  const Wiping = await import("../src/lib/profiles/wiping");
  const { removeTestsOf } = await import("../src/lib/connection/tests");
  if ((await send("/login").catch(() => ({ status: 0 }))).status !== 200) throw new Error(`The app is not running at ${BASE}. Start it first.`);

  const hidden = schema.notLatelyHidden;
  const now = new Date();
  const made: string[] = [];
  const callIds: string[] = [];
  const switchesBefore = await switches();
  const profile = mkdtempSync(join(tmpdir(), "not-lately-check-"));
  // A Chrome of its own, with its own empty profile: no login of anyone's browser is touched.
  const chrome = spawn(CHROME, ["--headless=new", `--remote-debugging-port=${PORT}`, `--user-data-dir=${profile}`, "--no-first-run", "--lang=en-US", "about:blank"], { stdio: "ignore" });

  try {
    await db.delete(schema.rateLimit);
    if (switchesBefore.conversationsOff) await setSwitches({ conversationsOff: false });
    type Person = { id: string; name: string; email: string; password: string; jar: Jar };
    /** Signs up the way the form does, and opens the link in the confirmation email. */
    const signUp = async (name: string): Promise<Person> => {
      const person: Person = { id: "", name: `${name} Lately ${RUN}`, email: `lately-${RUN}-${name.toLowerCase()}@example.test`, password: randomBytes(12).toString("base64url"), jar: new Map() };
      await send("/api/auth/sign-up/email", { body: { name: person.name, email: person.email, password: person.password, callbackURL: "/welcome" } });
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
      await db.update(schema.user).set({ adultConfirmedAt: now, termsAcceptedAt: now, termsVersion: TERMS_VERSION, timeZone: ZONE }).where(eq(schema.user.id, person.id));
      return person;
    };
    /** A person who never signs in here, written straight to the database. */
    const person = async (name: string) => {
      const id = `nl-${RUN}-${name.toLowerCase()}`;
      await db.insert(schema.user).values({ id, name: `${name} Lately ${RUN}`, email: `lately-${RUN}-${name.toLowerCase()}@example.test`, emailVerified: true, adultConfirmedAt: now, termsAcceptedAt: now, termsVersion: TERMS_VERSION, timeZone: ZONE });
      made.push(id);
      return { id, name: `${name} Lately ${RUN}` };
    };
    // A host with a real price: no call is ever free (the founder).
    const asHost = (userId: string, name: string) => db.insert(schema.hostProfiles).values({ userId, handle: `nl${RUN}${name}`, handleKey: `nl${RUN}${name}`, displayName: `${name} Display`, pricePer15Cents: 2000, status: "approved", usConfirmedAt: now });
    const bookingOf = (hostId: string, customerId: string, startsAt: Date) => ({ hostId, customerId, startsAt, endsAt: new Date(startsAt.getTime() + 30 * MINUTE), lengthMinutes: 30, breakMinutes: 5, pricePer15Cents: 2000, totalCents: 4000, freeCancelMinutes: 0, requestKey: randomUUID() });
    /** A call of 30 minutes that took place so many days ago at noon where the host is (about), with the request it came from: the two have talked. */
    const called = async (hostId: string, customerId: string, daysAgo: number) => {
      const startsAt = new Date(Math.floor((now.getTime() - daysAgo * DAY) / 1000) * 1000);
      const endsAt = new Date(startsAt.getTime() + 30 * MINUTE);
      const [row] = await db.insert(schema.calls).values({ hostId, customerId, startsAt, endsAt, roomName: `lately-${randomUUID()}` }).returning();
      callIds.push(row.id);
      await db.insert(schema.bookings).values({ ...bookingOf(hostId, customerId, startsAt), stage: "accepted", requestedAt: startsAt, decidedAt: startsAt, callId: row.id });
      await db.insert(schema.attendanceEvents).values([hostId, customerId].map((id) => ({ provider: "lately", providerEventId: randomUUID(), callId: row.id, type: "participant_joined", participantIdentity: id, providerTime: startsAt, payload: "{}" })));
      return row;
    };
    const rowOf = async (hostId: string) => (await N.notLately(hostId, ZONE, new Date())).map((one) => one.customerId);
    const same = (a: string[], b: string[]) => JSON.stringify(a) === JSON.stringify(b);

    const maria = await signUp("Maria");
    const cal = await signUp("Cal");
    await asHost(maria.id, "maria");
    const [ann, ben, dee, eve, fay] = [await person("Ann"), await person("Ben"), await person("Dee"), await person("Eve"), await person("Fay")];
    // Ann: one call, 50 days ago. Ben: one call, 40 days ago. Cal: weekly, the last 28 days ago. Dee: every two
    // weeks, the last 25 days ago. Eve: two calls, the last 70 days ago. Fay: one call, 60 days ago.
    await called(maria.id, ann.id, 50);
    await called(maria.id, ben.id, 40);
    for (const daysAgo of [49, 42, 35, 28]) await called(maria.id, cal.id, daysAgo);
    for (const daysAgo of [67, 53, 39, 25]) await called(maria.id, dee.id, daysAgo);
    for (const daysAgo of [80, 70]) await called(maria.id, eve.id, daysAgo);
    await called(maria.id, fay.id, 60);
    // Maria and Cal each have a phone registered: an alert written for either would have somewhere to go.
    await db.insert(schema.appPhones).values([maria, cal].map((one) => ({ userId: one.id, sessionId: `lately-${RUN}`, address: `ExponentPushToken[lately-${RUN}-${one.id}]`, platform: "ios" })));
    /** How much waits for this run's people in the three places something could be sent from. */
    const queues = async () => ({
      emails: (await db.select({ n: rows() }).from(schema.emailOutbox).where(like(schema.emailOutbox.to, `lately-${RUN}-%`)))[0].n,
      messages: (await db.select({ n: rows() }).from(schema.messages).where(inArray(schema.messages.userId, made)))[0].n,
      alerts: (await db.select({ n: rows() }).from(schema.phoneNotices).where(inArray(schema.phoneNotices.userId, made)))[0].n,
    });
    const queuesBefore = await queues();

    // ----------------------------------------------------------------------
    console.log("\n1. Who is on the row, and in which order");
    const first = await N.notLately(maria.id, ZONE, new Date());
    check("three people: the weekly caller first (most calls), then the one with two calls, then the one whose single call is the more recent", same(first.map((one) => one.customerId), [cal.id, eve.id, ann.id]), first.map((one) => one.name));
    check("each with their own name and the day of their last call where she is", first[0]?.name === cal.name && first[0]?.lastDay === checkInToday(ZONE, new Date(now.getTime() - 28 * DAY)), first[0]);
    check("not the one whose single call was 40 days ago, nor the one who calls every two weeks and last called 25 days ago", !first.some((one) => one.customerId === ben.id || one.customerId === dee.id));
    check("a customer has no row of their own, nor someone who is not a host", same(await rowOf(cal.id), []) && same(await rowOf(ann.id), []));

    // ----------------------------------------------------------------------
    console.log("\n2. Who is left out");
    // Hope hosted Gus once, 50 days ago: he is her row, alone. Each thing below takes him off, and undoing it brings him back.
    const hope = await person("Hope");
    const gus = await person("Gus");
    const ida = await person("Ida");
    await asHost(hope.id, "hope");
    const gusCall = await called(hope.id, gus.id, 50);
    const alone = [gus.id];
    check("to begin with, he is on her row", same(await rowOf(hope.id), alone));
    const soon = new Date(now.getTime() + 3 * DAY);
    /** Does something, looks at her row, undoes it, and looks again. */
    const leavesOut = async (label: string, doIt: () => Promise<unknown>, undo: () => Promise<unknown>) => {
      await doIt();
      const during = await rowOf(hope.id);
      await undo();
      const after = await rowOf(hope.id);
      check(label, same(during, []) && same(after, alone), { during, after });
    };
    let madeId = "";
    await leavesOut(
      "a call coming with her",
      async () => {
        const [row] = await db.insert(schema.calls).values({ hostId: hope.id, customerId: gus.id, startsAt: soon, endsAt: new Date(soon.getTime() + 30 * MINUTE), roomName: `lately-${randomUUID()}` }).returning();
        callIds.push(row.id);
        madeId = row.id;
      },
      () => db.delete(schema.calls).where(eq(schema.calls.id, madeId)),
    );
    await leavesOut(
      "a request he sent her that waits for her answer",
      async () => {
        madeId = (await db.insert(schema.bookings).values({ ...bookingOf(hope.id, gus.id, soon), stage: "waiting", requestedAt: now }).returning())[0].id;
      },
      () => db.delete(schema.bookings).where(eq(schema.bookings.id, madeId)),
    );
    const [atCard] = await db.insert(schema.bookings).values({ ...bookingOf(hope.id, gus.id, soon), stage: "card" }).returning();
    check("a request he gave up at the card step, which she never saw, changes nothing", same(await rowOf(hope.id), alone));
    await db.delete(schema.bookings).where(eq(schema.bookings.id, atCard.id));
    await leavesOut(
      "a time she keeps for him",
      async () => {
        madeId = (await db.insert(schema.keptTimes).values({ hostId: hope.id, customerId: gus.id, startsAt: soon, lengthMinutes: 30 }).returning())[0].id;
      },
      () => db.delete(schema.keptTimes).where(eq(schema.keptTimes.id, madeId)),
    );
    const [declined] = await db.insert(schema.bookings).values({ ...bookingOf(hope.id, gus.id, new Date(now.getTime() - 60 * DAY)), stage: "declined", requestedAt: new Date(now.getTime() - 61 * DAY), decidedAt: new Date(now.getTime() - 61 * DAY), endedAt: new Date(now.getTime() - 61 * DAY), endedReason: "declined by the host" }).returning();
    await leavesOut(
      "times proposed between the two",
      async () => {
        madeId = (await db.insert(schema.timeProposals).values({ hostId: hope.id, customerId: gus.id, proposedBy: "host", bookingId: declined.id, lengthMinutes: 30, expiresAt: soon, invitation: true }).returning())[0].id;
      },
      () => db.delete(schema.timeProposals).where(eq(schema.timeProposals.id, madeId)),
    );
    // Gus hosts too, and proposes times to Hope as his customer.
    await leavesOut(
      "times he proposed to her, as her host",
      async () => {
        madeId = (await db.insert(schema.timeProposals).values({ hostId: gus.id, customerId: hope.id, proposedBy: "host", bookingId: declined.id, lengthMinutes: 30, expiresAt: soon, invitation: true }).returning())[0].id;
      },
      () => db.delete(schema.timeProposals).where(eq(schema.timeProposals.id, madeId)),
    );
    await db.delete(schema.bookings).where(eq(schema.bookings.id, declined.id));
    const [lapsed] = await db.insert(schema.keptTimes).values({ hostId: hope.id, customerId: gus.id, startsAt: soon, lengthMinutes: 30, expiresAt: new Date(now.getTime() - DAY) }).returning();
    check("a time proposed to him that is no longer open changes nothing", same(await rowOf(hope.id), alone));
    await db.delete(schema.keptTimes).where(eq(schema.keptTimes.id, lapsed.id));
    await leavesOut("he blocked her", () => block({ blockerId: gus.id, blockedId: hope.id, now: new Date() }), () => unblock(gus.id, hope.id));
    await leavesOut("she blocked him", () => block({ blockerId: hope.id, blockedId: gus.id, now: new Date() }), () => unblock(hope.id, gus.id));
    // A block ends a follow; none was there, and none may be left behind as "unfollowed".
    await db.delete(schema.follows).where(or(eq(schema.follows.followerId, gus.id), eq(schema.follows.followerId, hope.id)));
    await leavesOut(
      "he reported her",
      async () => {
        madeId = (await db.insert(schema.reports).values({ reporterId: gus.id, reportedId: hope.id, context: "call", contextId: gusCall.id, reason: "other", text: "words" }).returning())[0].id;
      },
      () => db.delete(schema.reports).where(eq(schema.reports.id, madeId)),
    );
    await leavesOut(
      "she reported him",
      async () => {
        madeId = (await db.insert(schema.reports).values({ reporterId: hope.id, reportedId: gus.id, context: "call", contextId: gusCall.id, reason: "other", text: "words" }).returning())[0].id;
      },
      () => db.delete(schema.reports).where(eq(schema.reports.id, madeId)),
    );
    const [talk] = await db.insert(schema.conversations).values({ hostId: hope.id, customerId: gus.id }).returning();
    const talkIs = (values: Partial<typeof schema.conversations.$inferInsert>) => db.update(schema.conversations).set(values).where(eq(schema.conversations.id, talk.id));
    check("a conversation nobody wrote in changes nothing", same(await rowOf(hope.id), alone));
    await leavesOut("he switched her messages off", () => talkIs({ customerMutedAt: new Date() }), () => talkIs({ customerMutedAt: null }));
    await leavesOut("one of them wrote 5 days ago (40 days ago brings him back)", () => talkIs({ lastMessageAt: new Date(now.getTime() - 5 * DAY) }), () => talkIs({ lastMessageAt: new Date(now.getTime() - 40 * DAY), hostLastWroteAt: new Date(now.getTime() - 40 * DAY) }));
    await leavesOut(
      "he unfollowed her (a follow that stands brings him back)",
      () => db.insert(schema.follows).values({ followerId: gus.id, hostId: hope.id, how: "call", unfollowedAt: new Date() }),
      () => db.update(schema.follows).set({ unfollowedAt: null }).where(and(eq(schema.follows.followerId, gus.id), eq(schema.follows.hostId, hope.id))),
    );
    const lastCallIs = (values: Partial<typeof schema.calls.$inferInsert>) => db.update(schema.calls).set(values).where(eq(schema.calls.id, gusCall.id));
    await leavesOut('his last call was ended with the earlier button, "End call and report"', () => lastCallIs({ safetyEndedAt: gusCall.endsAt }), () => lastCallIs({ safetyEndedAt: null }));
    // An earlier call of theirs that was ended that way, with an ordinary call after it: the rule of messages still closes their conversation.
    const early = new Date(now.getTime() - 90 * DAY);
    await leavesOut(
      "an earlier call between the two was ended that way",
      async () => {
        const [row] = await db.insert(schema.calls).values({ hostId: hope.id, customerId: gus.id, startsAt: early, endsAt: new Date(early.getTime() + 30 * MINUTE), roomName: `lately-${randomUUID()}`, safetyEndedAt: new Date(early.getTime() + 10 * MINUTE) }).returning();
        callIds.push(row.id);
        madeId = row.id;
      },
      () => db.delete(schema.calls).where(eq(schema.calls.id, madeId)),
    );
    await lastCallIs({ safetyEndedAt: gusCall.endsAt, safetyEndedBy: hope.id, endedNowBy: "host" });
    check('a last call finished early with "End call now" changes nothing', same(await rowOf(hope.id), alone));
    await lastCallIs({ safetyEndedAt: null, safetyEndedBy: null, endedNowBy: null });
    await leavesOut(
      "a refund asked for about his last call",
      () => db.insert(schema.refundRequests).values({ callId: gusCall.id, customerId: gus.id, reason: "other", askedAt: new Date() }),
      () => db.delete(schema.refundRequests).where(eq(schema.refundRequests.callId, gusCall.id)),
    );
    const [paid] = await db.insert(schema.payments).values({ callId: gusCall.id, coversFrom: gusCall.startsAt, coversUntil: gusCall.endsAt, pricePer15Cents: 2000, bookedCents: 4000, feePercentBps: 490, feeFixedCents: 30, feeForeignCardBps: 150 }).returning();
    await leavesOut(
      "a bank dispute about his last call's payment",
      () => db.insert(schema.disputes).values({ id: `dp_lately_${RUN}`, paymentId: paid.id, hostId: hope.id, customerId: gus.id, amountCents: 4000, reason: "fraudulent", stage: "chargeback", status: "needs_response", openedAt: new Date() }),
      () => db.delete(schema.disputes).where(eq(schema.disputes.id, `dp_lately_${RUN}`)),
    );
    await db.delete(schema.payments).where(eq(schema.payments.id, paid.id));
    const today = checkInToday(ZONE, new Date());
    await leavesOut(
      "a reminder she has set about him",
      () => C.setCheckIn({ hostId: hope.id, customerId: gus.id, when: "month", today, now: new Date() }),
      () => db.delete(schema.checkIns).where(eq(schema.checkIns.hostId, hope.id)),
    );
    const pageIs = (values: Partial<typeof schema.hostProfiles.$inferInsert>) => db.update(schema.hostProfiles).set(values).where(eq(schema.hostProfiles.userId, hope.id));
    await leavesOut("her page is hidden", () => pageIs({ hidden: true }), () => pageIs({ hidden: false }));
    await leavesOut("her account is paused", () => db.update(schema.user).set({ pausedAt: new Date() }).where(eq(schema.user.id, hope.id)), () => db.update(schema.user).set({ pausedAt: null }).where(eq(schema.user.id, hope.id)));
    await leavesOut("messages are switched off", () => setSwitches({ conversationsOff: true }), () => setSwitches({ conversationsOff: false }));

    // ----------------------------------------------------------------------
    console.log('\n3. "×"');
    const pressed = await N.hideNotLately(hope.id, gus.id, new Date());
    check('"×": he is off her row, and one row is stored', pressed && same(await rowOf(hope.id), []) && (await db.select().from(hidden).where(eq(hidden.hostId, hope.id))).length === 1);
    await N.hideNotLately(hope.id, gus.id, new Date());
    check("a second press stores nothing more", (await db.select().from(hidden).where(eq(hidden.hostId, hope.id))).length === 1);
    // As if she had pressed it before his last call: he has called again since, and is overdue again.
    await db.update(hidden).set({ hiddenAt: new Date(now.getTime() - 100 * DAY) }).where(eq(hidden.hostId, hope.id));
    check("after another call with her he can be on the row again", same(await rowOf(hope.id), alone));
    const never = await N.hideNotLately(hope.id, ida.id, new Date());
    const ownself = await N.hideNotLately(hope.id, hope.id, new Date());
    check("for someone who was never her customer, and for herself, nothing is written", !never && !ownself && (await db.select().from(hidden).where(eq(hidden.hostId, hope.id))).length === 1);

    // ----------------------------------------------------------------------
    console.log("\n4. In a browser: the box on her home page");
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
    /** Waits until something is so in the page; false when it never is. */
    const until = async (expression: string, tries = 60) => {
      for (let i = 0; i < tries; i++) {
        if ((await inPage<boolean>(expression)) === true) return true;
        await pause(250);
      }
      return false;
    };
    /** Opens a page so many pixels wide, and waits until something is on it. */
    const open = async (width: number, path: string, selector: string) => {
      await chromeDo("Emulation.setDeviceMetricsOverride", { width, height: 2000, deviceScaleFactor: 1, mobile: width < 500 });
      await chromeDo("Page.navigate", { url: `${BASE}${path}` });
      if (!(await until(`document.readyState === "complete" && document.querySelectorAll(${JSON.stringify(selector)}).length > 0`, 80))) throw new Error(`"${selector}" never appeared on ${path} in the browser.`);
      // The page's buttons answer only once the page has woken up.
      await pause(1500);
    };
    const peopleShown = () => inPage<string[]>(`[...document.querySelectorAll("[data-not-lately-person]")].map((li) => li.getAttribute("data-not-lately-person"))`);
    await chromeDo("Page.enable");
    await chromeDo("Network.enable");
    for (const [name, value] of maria.jar) await chromeDo("Network.setCookie", { name, value, url: BASE });

    await open(1280, "/", "[data-follow-up]");
    const lastWords = (daysAgo: number) => NOT_LATELY_WORDS.last(checkInToday(ZONE, new Date(now.getTime() - daysAgo * DAY)), today);
    const boxWords = (await inPage<string>(`document.querySelector("[data-follow-up]").innerText`)).split("\n").map((line) => line.trim()).filter(Boolean);
    // (With no photo, a person's first letter stands in its place.)
    // One box with "Follow up" since 23 December 2026 (the founder): its title, the small "i", then the people.
    const expected = [FOLLOW_UP_WORDS.title, "i", "C", cal.name, lastWords(28), "Message", "×", "E", eve.name, lastWords(70), "Message", "×", "A", ann.name, lastWords(50), "Message", "×"];
    check('the box says "Follow up", the "i", and for each of the three, the name, "Last call …", "Message" and a "×": nothing else', same(boxWords, expected), boxWords);
    check("in the row's order", same(await peopleShown(), [cal.id, eve.id, ann.id]), await peopleShown());
    const sideBySide = `(() => { const tops = [...document.querySelectorAll("[data-not-lately-person]")].map((li) => Math.round(li.getBoundingClientRect().top)); return tops.length === 3 && tops.every((top) => top === tops[0]); })()`;
    check("the three stand side by side, directly under the calendar", (await inPage<boolean>(sideBySide)) === true && (await inPage<boolean>(`document.querySelector("[data-calendar]").nextElementSibling === document.querySelector("[data-follow-up]") && document.querySelector("[data-follow-up]").getBoundingClientRect().top > document.querySelector("[data-calendar]").getBoundingClientRect().top`)) === true);
    await open(390, "/", "[data-follow-up]");
    check("phone-sized: still side by side, and nothing is wider than the screen", (await inPage<boolean>(sideBySide)) === true && (await inPage<boolean>("document.documentElement.scrollWidth <= window.innerWidth")) === true);
    check('each "×" is large enough for a finger', (await inPage<boolean>(`[...document.querySelectorAll("[data-not-lately-person] form:last-child button")].every((b) => b.getBoundingClientRect().width >= 44 && b.getBoundingClientRect().height >= 44)`)) === true);

    await inPage(`document.querySelector('[data-not-lately-person="${cal.id}"] form:last-child button').click()`);
    const afterHide = await until(`document.querySelectorAll('[data-not-lately-person="${cal.id}"]').length === 0 && document.querySelectorAll("[data-not-lately-person]").length === 3`);
    check('"×" on the first: he is gone, the fourth person moves up, she is still on her home page, and it is stored', afterHide && same(await peopleShown(), [eve.id, ann.id, fay.id]) && (await inPage<string>("location.pathname")) === "/" && (await db.select().from(hidden).where(and(eq(hidden.hostId, maria.id), eq(hidden.customerId, cal.id)))).length === 1, await peopleShown());

    const calHome = await send("/", { jar: cal.jar });
    check("the customer's own home page has none of it: no box, no title, no \"i\"", calHome.status === 200 && !calHome.text.includes("data-follow-up") && !calHome.text.includes(`>${FOLLOW_UP_WORDS.title}<`) && !calHome.text.includes(FOLLOW_UP_WORDS.aboutLabel) && !calHome.text.includes("data-not-lately") && !calHome.text.includes(NOT_LATELY_WORDS.title.replace("'", "&#x27;")) && !calHome.text.includes(NOT_LATELY_WORDS.title), calHome.status);

    await inPage(`document.querySelector('[data-not-lately-person="${eve.id}"] form:first-child button').click()`);
    const opened = await until(`location.pathname.startsWith("/conversations/")`);
    const [conversation] = await db.select().from(schema.conversations).where(and(eq(schema.conversations.hostId, maria.id), eq(schema.conversations.customerId, eve.id)));
    check("a press on a person opens her conversation with him, with nothing written in it", opened && Boolean(conversation) && conversation.lastNumber === 0 && (await inPage<string>("location.pathname")) === `/conversations/${conversation?.id}`, await inPage<string>("location.href"));
    check("there she can write to him", (await until(`document.querySelectorAll("textarea").length > 0`, 20)) === true);
    socket.close();

    const queuesAfter = await queues();
    check("none of it wrote an email, a message or a phone alert for anyone here", same([JSON.stringify(queuesAfter)], [JSON.stringify(queuesBefore)]), { before: queuesBefore, after: queuesAfter });

    // ----------------------------------------------------------------------
    console.log("\n5. Wiping an account");
    // Three people who never sign in: Rosa hosted Wes and Vic, and took each off her row.
    const rosa = await person("Rosa");
    const wes = await person("Wes");
    const vic = await person("Vic");
    await asHost(rosa.id, "rosa");
    await called(rosa.id, wes.id, 50);
    await called(rosa.id, vic.id, 50);
    await N.hideNotLately(rosa.id, wes.id, new Date());
    await N.hideNotLately(rosa.id, vic.id, new Date());
    const pretendStripe = { idCheckRemoved: async () => "removed" as const, customerRemoved: async () => true };
    /** The person deletes their account, and the round that removes their details runs as if it were 30 days later. */
    const deleteAndWipe = async (who: { id: string }) => {
      await closing.closeAccount({ userId: who.id, by: who.id, byOwner: true });
      return Wiping.wipe(who.id, new Date(Date.now() + 30 * DAY), pretendStripe);
    };
    const hiddenBy = async (hostId: string) => (await db.select().from(hidden).where(eq(hidden.hostId, hostId))).map((one) => one.customerId);
    await closing.closeAccount({ userId: gus.id, by: gus.id, byOwner: true });
    await db.delete(hidden).where(eq(hidden.hostId, hope.id));
    check("someone who closed his account is on no row", same(await rowOf(hope.id), []));
    const tooLate = await N.hideNotLately(hope.id, gus.id, new Date());
    check('"×" from a page she left open, after he closed his account, writes nothing', !tooLate && (await hiddenBy(hope.id)).length === 0);
    const wipedWes = await deleteAndWipe(wes);
    const afterWes = await hiddenBy(rosa.id);
    check('the customer\'s account is wiped: what her "×" stored about him is deleted, and what it stored about someone else stays', wipedWes !== "not_due" && same(afterWes, [vic.id]), [wipedWes, afterWes]);
    const wipedRosa = await deleteAndWipe(rosa);
    check('the host\'s account is wiped: what her "×" stored is deleted', wipedRosa !== "not_due" && (await hiddenBy(rosa.id)).length === 0, wipedRosa);
  } finally {
    chrome.kill();
    const ids = made.length ? made : ["-"];
    const quietly = (work: PromiseLike<unknown>) => Promise.resolve(work).then(() => undefined, (error: Error) => console.log(`  (clean-up: ${error.message.slice(0, 160)})`));
    await quietly(setSwitches({ conversationsOff: switchesBefore.conversationsOff }));
    await quietly(db.delete(hidden).where(or(inArray(hidden.hostId, ids), inArray(hidden.customerId, ids))));
    await quietly(db.delete(schema.checkIns).where(or(inArray(schema.checkIns.hostId, ids), inArray(schema.checkIns.customerId, ids))));
    await quietly(db.delete(schema.disputes).where(inArray(schema.disputes.hostId, ids)));
    await quietly(db.delete(schema.refundRequests).where(inArray(schema.refundRequests.customerId, ids)));
    await quietly(db.delete(schema.reports).where(or(inArray(schema.reports.reporterId, ids), inArray(schema.reports.reportedId, ids))));
    await quietly(db.delete(schema.conversations).where(or(inArray(schema.conversations.hostId, ids), inArray(schema.conversations.customerId, ids))));
    await quietly(db.delete(schema.follows).where(or(inArray(schema.follows.followerId, ids), inArray(schema.follows.hostId, ids))));
    await quietly(db.delete(schema.blocks).where(or(inArray(schema.blocks.blockerId, ids), inArray(schema.blocks.blockedId, ids))));
    await quietly(db.delete(schema.timeProposals).where(or(inArray(schema.timeProposals.hostId, ids), inArray(schema.timeProposals.customerId, ids))));
    await quietly(db.delete(schema.keptTimes).where(or(inArray(schema.keptTimes.hostId, ids), inArray(schema.keptTimes.customerId, ids))));
    await quietly(db.delete(schema.bookings).where(or(inArray(schema.bookings.hostId, ids), inArray(schema.bookings.customerId, ids))));
    if (callIds.length) await quietly(db.delete(schema.payments).where(inArray(schema.payments.callId, callIds)));
    if (callIds.length) await quietly(db.delete(schema.attendanceEvents).where(inArray(schema.attendanceEvents.callId, callIds)));
    if (callIds.length) await quietly(db.delete(schema.calls).where(inArray(schema.calls.id, callIds)));
    await quietly(db.delete(schema.appPhones).where(inArray(schema.appPhones.userId, ids)));
    await quietly(db.delete(schema.hostSettings).where(inArray(schema.hostSettings.userId, ids)));
    await quietly(db.delete(schema.hostProfiles).where(inArray(schema.hostProfiles.userId, ids)));
    await quietly(db.delete(schema.emailOutbox).where(or(like(schema.emailOutbox.to, `lately-${RUN}-%`), ...ids.map((id) => eq(schema.emailOutbox.dedupeKey, `${Wiping.LAST_EMAIL_KEY}${id}`)))));
    await quietly(removeTestsOf(ids));
    await quietly(db.delete(schema.user).where(inArray(schema.user.id, ids)));
    await quietly(db.delete(schema.rateLimit));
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
