/**
 * Testing tool: the row "Follow up" on a host's home page (plans/168-follow-up.md: the rule and the website; the
 * phone apps' answer is checked by scripts/not-lately-app-check.ts). It checks that
 *
 *   - the row holds the people whose first call with her ended at least 24 hours and less than 7 days ago, the
 *     newest call first, and three at most: not someone whose call ended 20 hours ago or 8 days ago, and not
 *     someone who has had two calls with her;
 *   - nobody is on it to whom she has written since the call (what she wrote before it, or what he wrote, changes
 *     nothing); who has a call coming with her, a request to her that is alive, a time she keeps or times proposed;
 *     across a block or a report either way; who switched her messages off or unfollowed her; whose call has a
 *     refund asked for or a bank dispute, or was ended with "End call and report"; or with her page hidden, her
 *     account paused, or messages switched off;
 *   - "×" takes someone off the row for good, without touching "Haven't seen lately", and writes nothing for
 *     someone who was never her customer or whose account is closed; wiping either account deletes what it stored;
 *   - in a real browser: the box with its heading and three people side by side with "First call …",
 *     "Message" and a "×", directly over "Haven't seen lately", nothing wider than a phone's screen, and a press
 *     that opens her conversation with him; when she has written, he is gone and the fourth person moves up;
 *   - a customer's own home page has none of it, and none of it writes an email, a message or a phone alert.
 *
 * It makes its own people (two sign up for real, to open pages; the rest are written straight to the database),
 * needs no Stripe, and removes what it made. It empties the attempt limits (it signs people up), so it only runs
 * against a database made for checking (its name must end in "_check"), never the one other work shares. The pages
 * are read from the running app, and pressed in a hidden Chrome (CHROME=/path/to/chrome when it is not in the usual place).
 *
 * Usage: DATABASE_URL=…/something_check npx tsx scripts/follow-up-check.ts [--app=http://localhost:3000]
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
import { RHYTHM } from "../src/lib/people/rhythm";
import { TERMS_VERSION } from "../src/lib/terms";
import { requireLocalDatabase } from "./local-only";

const BASE = process.argv.find((arg) => arg.startsWith("--app="))?.slice("--app=".length).replace(/\/$/, "") ?? "http://localhost:3000";
const CHROME = process.env.CHROME ?? "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";
const RUN = randomUUID().slice(0, 8);
const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;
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
  const F = await import("../src/lib/people/follow-up");
  const N = await import("../src/lib/people/not-lately");
  const { block, unblock } = await import("../src/lib/safety/blocks");
  const { setSwitches, switches } = await import("../src/lib/safety/switches");
  const { removeTestsOf } = await import("../src/lib/connection/tests");
  const closing = await import("../src/lib/profiles/closing");
  const Wiping = await import("../src/lib/profiles/wiping");
  const hidden = schema.followUpHidden;
  if ((await send("/login").catch(() => ({ status: 0 }))).status !== 200) throw new Error(`The app is not running at ${BASE}. Start it first.`);

  const now = new Date();
  const made: string[] = [];
  const callIds: string[] = [];
  const switchesBefore = await switches();
  const profile = mkdtempSync(join(tmpdir(), "follow-up-check-"));
  // A Chrome of its own, with its own empty profile: no login of anyone's browser is touched.
  const chrome = spawn(CHROME, ["--headless=new", `--remote-debugging-port=${PORT}`, `--user-data-dir=${profile}`, "--no-first-run", "--lang=en-US", "about:blank"], { stdio: "ignore" });

  try {
    await db.delete(schema.rateLimit);
    if (switchesBefore.conversationsOff) await setSwitches({ conversationsOff: false });
    type Person = { id: string; name: string; email: string; password: string; jar: Jar };
    /** Signs up the way the form does, and opens the link in the confirmation email. */
    const signUp = async (name: string): Promise<Person> => {
      const person: Person = { id: "", name: `${name} Follow ${RUN}`, email: `followup-${RUN}-${name.toLowerCase()}@example.test`, password: randomBytes(12).toString("base64url"), jar: new Map() };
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
      const id = `fu-${RUN}-${name.toLowerCase()}`;
      await db.insert(schema.user).values({ id, name: `${name} Follow ${RUN}`, email: `followup-${RUN}-${name.toLowerCase()}@example.test`, emailVerified: true, adultConfirmedAt: now, termsAcceptedAt: now, termsVersion: TERMS_VERSION, timeZone: ZONE });
      made.push(id);
      return { id, name: `${name} Follow ${RUN}` };
    };
    // A host with a real price: no call is ever free (the founder).
    const asHost = async (userId: string, name: string) => {
      await db.insert(schema.hostProfiles).values({ userId, handle: `fu${RUN}${name}`, handleKey: `fu${RUN}${name}`, displayName: `${name} Display`, pricePer15Cents: 2000, status: "approved", usConfirmedAt: now });
      await db.insert(schema.hostSettings).values({ userId, payoutsReady: true }).onConflictDoNothing();
    };
    const bookingOf = (hostId: string, customerId: string, startsAt: Date) => ({ hostId, customerId, startsAt, endsAt: new Date(startsAt.getTime() + 30 * MINUTE), lengthMinutes: 30, breakMinutes: 5, pricePer15Cents: 2000, totalCents: 4000, freeCancelMinutes: 0, requestKey: randomUUID() });
    /** A call of 30 minutes that took place and ENDED so many hours ago, with the request it came from: the two have talked. */
    const called = async (hostId: string, customerId: string, endedHoursAgo: number) => {
      const endsAt = new Date(Math.floor((now.getTime() - endedHoursAgo * HOUR) / 1000) * 1000);
      const startsAt = new Date(endsAt.getTime() - 30 * MINUTE);
      const [row] = await db.insert(schema.calls).values({ hostId, customerId, startsAt, endsAt, roomName: `followup-${randomUUID()}` }).returning();
      callIds.push(row.id);
      await db.insert(schema.bookings).values({ ...bookingOf(hostId, customerId, startsAt), stage: "accepted", requestedAt: startsAt, decidedAt: startsAt, callId: row.id });
      await db.insert(schema.attendanceEvents).values([hostId, customerId].map((id) => ({ provider: "followup", providerEventId: randomUUID(), callId: row.id, type: "participant_joined", participantIdentity: id, providerTime: startsAt, payload: "{}" })));
      return row;
    };
    const rowOf = async (hostId: string) => (await F.followUp(hostId, ZONE, new Date())).map((one) => one.customerId);
    const same = (a: string[], b: string[]) => JSON.stringify(a) === JSON.stringify(b);

    const maria = await signUp("Maria");
    const cal = await signUp("Cal");
    await asHost(maria.id, "maria");
    const [ann, ben, dee, eve, fay, gil, zed] = [await person("Ann"), await person("Ben"), await person("Dee"), await person("Eve"), await person("Fay"), await person("Gil"), await person("Zed")];
    // First calls that ended: Ben's 30 hours ago, Ann's 2 days, Cal's 3 days, Dee's 5 days; Eve's 20 hours (too
    // soon), Fay's 8 days (too late). Gil has had two calls. Zed's one call was 50 days ago: he is "Haven't seen lately".
    const benCall = await called(maria.id, ben.id, 30);
    await called(maria.id, ann.id, 2 * 24);
    await called(maria.id, cal.id, 3 * 24);
    await called(maria.id, dee.id, 5 * 24);
    await called(maria.id, eve.id, 20);
    await called(maria.id, fay.id, 8 * 24);
    await called(maria.id, gil.id, 10 * 24);
    await called(maria.id, gil.id, 2 * 24);
    await called(maria.id, zed.id, 50 * 24);
    // Maria and Cal each have a phone registered: an alert written for either would have somewhere to go.
    await db.insert(schema.appPhones).values([maria, cal].map((one) => ({ userId: one.id, sessionId: `followup-${RUN}`, address: `ExponentPushToken[followup-${RUN}-${one.id}]`, platform: "ios" })));
    /** How much waits for this run's people in the three places something could be sent from. */
    const queues = async () => ({
      emails: (await db.select({ n: rows() }).from(schema.emailOutbox).where(like(schema.emailOutbox.to, `followup-${RUN}-%`)))[0].n,
      messages: (await db.select({ n: rows() }).from(schema.messages).where(inArray(schema.messages.userId, made)))[0].n,
      alerts: (await db.select({ n: rows() }).from(schema.phoneNotices).where(inArray(schema.phoneNotices.userId, made)))[0].n,
    });
    const queuesBefore = await queues();

    // ----------------------------------------------------------------------
    console.log("\n1. Who is on the row, and in which order");
    const first = await F.followUp(maria.id, ZONE, new Date());
    check("three people, the newest first call first: 30 hours ago, 2 days ago, 3 days ago", same(first.map((one) => one.customerId), [ben.id, ann.id, cal.id]), first.map((one) => one.name));
    check("each with their own name and the day of that call where she is", first[0]?.name === ben.name && first[0]?.callDay === checkInToday(ZONE, benCall.startsAt) && first[0]?.photoId === null, first[0]);
    // (Further down, when one of the three leaves, the fourth who moves up is Dee: never one of these four.)
    check("not the one whose call ended 20 hours ago, nor 8 days ago, nor the one who has had two calls, nor the one of 50 days ago", !first.some((one) => [eve.id, fay.id, gil.id, zed.id].includes(one.customerId)));
    check("a customer has no row of their own, nor someone who is not a host", same(await rowOf(cal.id), []) && same(await rowOf(ann.id), []));
    const lately = (await N.notLately(maria.id, ZONE, new Date())).map((one) => one.customerId);
    check('"Haven\'t seen lately" is as before: the one of 50 days ago, and none of these', same(lately, [zed.id]), lately);

    // ----------------------------------------------------------------------
    console.log("\n2. Who is left out");
    // Hope hosted Gus once; the call ended 2 days ago: he is her row, alone. Each thing below takes him off, and undoing it brings him back.
    const hope = await person("Hope");
    const gus = await person("Gus");
    await asHost(hope.id, "hope");
    const gusCall = await called(hope.id, gus.id, 2 * 24);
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
    const [talk] = await db.insert(schema.conversations).values({ hostId: hope.id, customerId: gus.id }).returning();
    const talkIs = (values: Partial<typeof schema.conversations.$inferInsert>) => db.update(schema.conversations).set(values).where(eq(schema.conversations.id, talk.id));
    check("a conversation nobody wrote in changes nothing", same(await rowOf(hope.id), alone));
    await leavesOut("she wrote to him after the call", () => talkIs({ lastMessageAt: new Date(), hostLastWroteAt: new Date() }), () => talkIs({ lastMessageAt: null, hostLastWroteAt: null }));
    await talkIs({ lastMessageAt: new Date(now.getTime() - 3 * DAY), hostLastWroteAt: new Date(now.getTime() - 3 * DAY) });
    check("what she wrote before the call changes nothing", same(await rowOf(hope.id), alone));
    await talkIs({ lastMessageAt: new Date() });
    check("what he wrote after the call changes nothing: she has not answered", same(await rowOf(hope.id), alone));
    await talkIs({ lastMessageAt: null, hostLastWroteAt: null });
    await leavesOut("he switched her messages off", () => talkIs({ customerMutedAt: new Date() }), () => talkIs({ customerMutedAt: null }));
    await leavesOut(
      "a call coming with her: he has booked again",
      async () => {
        const [row] = await db.insert(schema.calls).values({ hostId: hope.id, customerId: gus.id, startsAt: soon, endsAt: new Date(soon.getTime() + 30 * MINUTE), roomName: `followup-${randomUUID()}` }).returning();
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
    await db.delete(schema.bookings).where(eq(schema.bookings.id, declined.id));
    await leavesOut(
      "a second call with her that took place",
      async () => {
        madeId = (await called(hope.id, gus.id, 26)).id;
      },
      async () => {
        await db.delete(schema.bookings).where(eq(schema.bookings.callId, madeId));
        await db.delete(schema.attendanceEvents).where(eq(schema.attendanceEvents.callId, madeId));
        await db.delete(schema.calls).where(eq(schema.calls.id, madeId));
      },
    );
    await leavesOut(
      "a second booked call that he missed: he booked her again",
      async () => {
        const startsAt = new Date(now.getTime() - 20 * HOUR);
        const [row] = await db.insert(schema.calls).values({ hostId: hope.id, customerId: gus.id, startsAt, endsAt: new Date(startsAt.getTime() + 30 * MINUTE), roomName: `followup-${randomUUID()}` }).returning();
        callIds.push(row.id);
        madeId = row.id;
        await db.insert(schema.bookings).values({ ...bookingOf(hope.id, gus.id, startsAt), stage: "accepted", requestedAt: startsAt, decidedAt: startsAt, callId: row.id });
        await db.insert(schema.attendanceEvents).values({ provider: "followup", providerEventId: randomUUID(), callId: row.id, type: "participant_joined", participantIdentity: hope.id, providerTime: startsAt, payload: "{}" });
      },
      async () => {
        await db.delete(schema.bookings).where(eq(schema.bookings.callId, madeId));
        await db.delete(schema.attendanceEvents).where(eq(schema.attendanceEvents.callId, madeId));
        await db.delete(schema.calls).where(eq(schema.calls.id, madeId));
      },
    );
    await leavesOut(
      'a second call going on now that was finished early with "End call now": not on the row for the rest of its booked time',
      async () => {
        const startsAt = new Date(now.getTime() - 10 * MINUTE);
        const [row] = await db.insert(schema.calls).values({ hostId: hope.id, customerId: gus.id, startsAt, endsAt: new Date(startsAt.getTime() + 30 * MINUTE), roomName: `followup-${randomUUID()}`, safetyEndedAt: new Date(), safetyEndedBy: hope.id, endedNowBy: "host" }).returning();
        callIds.push(row.id);
        madeId = row.id;
      },
      () => db.delete(schema.calls).where(eq(schema.calls.id, madeId)),
    );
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
    await leavesOut(
      "he unfollowed her (a follow that stands brings him back)",
      () => db.insert(schema.follows).values({ followerId: gus.id, hostId: hope.id, how: "call", unfollowedAt: new Date() }),
      () => db.update(schema.follows).set({ unfollowedAt: null }).where(and(eq(schema.follows.followerId, gus.id), eq(schema.follows.hostId, hope.id))),
    );
    const callIs = (values: Partial<typeof schema.calls.$inferInsert>) => db.update(schema.calls).set(values).where(eq(schema.calls.id, gusCall.id));
    await leavesOut('the call was ended with the earlier button, "End call and report"', () => callIs({ safetyEndedAt: gusCall.endsAt }), () => callIs({ safetyEndedAt: null }));
    await callIs({ safetyEndedAt: gusCall.endsAt, safetyEndedBy: hope.id, endedNowBy: "host" });
    check('a call finished early with "End call now" changes nothing', same(await rowOf(hope.id), alone));
    await callIs({ safetyEndedAt: null, safetyEndedBy: null, endedNowBy: null });
    await leavesOut(
      "a refund asked for about the call",
      () => db.insert(schema.refundRequests).values({ callId: gusCall.id, customerId: gus.id, reason: "other", askedAt: new Date() }),
      () => db.delete(schema.refundRequests).where(eq(schema.refundRequests.callId, gusCall.id)),
    );
    const [paid] = await db.insert(schema.payments).values({ callId: gusCall.id, coversFrom: gusCall.startsAt, coversUntil: gusCall.endsAt, pricePer15Cents: 2000, bookedCents: 4000, feePercentBps: 490, feeFixedCents: 30, feeForeignCardBps: 150 }).returning();
    await leavesOut(
      "a bank dispute about the call's payment",
      () => db.insert(schema.disputes).values({ id: `dp_followup_${RUN}`, paymentId: paid.id, hostId: hope.id, customerId: gus.id, amountCents: 4000, reason: "fraudulent", stage: "chargeback", status: "needs_response", openedAt: new Date() }),
      () => db.delete(schema.disputes).where(eq(schema.disputes.id, `dp_followup_${RUN}`)),
    );
    await db.delete(schema.payments).where(eq(schema.payments.id, paid.id));
    const pageIs = (values: Partial<typeof schema.hostProfiles.$inferInsert>) => db.update(schema.hostProfiles).set(values).where(eq(schema.hostProfiles.userId, hope.id));
    await leavesOut("her page is hidden", () => pageIs({ hidden: true }), () => pageIs({ hidden: false }));
    await leavesOut("her account is paused", () => db.update(schema.user).set({ pausedAt: new Date() }).where(eq(schema.user.id, hope.id)), () => db.update(schema.user).set({ pausedAt: null }).where(eq(schema.user.id, hope.id)));
    await leavesOut("messages are switched off", () => setSwitches({ conversationsOff: true }), () => setSwitches({ conversationsOff: false }));
    await leavesOut("his account is closed", () => db.update(schema.user).set({ closedAt: new Date() }).where(eq(schema.user.id, gus.id)), () => db.update(schema.user).set({ closedAt: null }).where(eq(schema.user.id, gus.id)));

    // ----------------------------------------------------------------------
    console.log('\n3. "×"');
    const ida = await person("Ida");
    const pressed = await F.hideFollowUp(hope.id, gus.id, new Date());
    const storedBy = async (hostId: string) => (await db.select().from(hidden).where(eq(hidden.hostId, hostId))).map((one) => one.customerId);
    check('"×": he is off her row, and one row is stored', pressed && same(await rowOf(hope.id), []) && same(await storedBy(hope.id), [gus.id]));
    await F.hideFollowUp(hope.id, gus.id, new Date());
    check("a second press stores nothing more", (await storedBy(hope.id)).length === 1);
    check('nothing is stored for "Haven\'t seen lately": he can still come onto that row one day', (await db.select().from(schema.notLatelyHidden).where(eq(schema.notLatelyHidden.hostId, hope.id))).length === 0);
    const never = await F.hideFollowUp(hope.id, ida.id, new Date());
    const ownself = await F.hideFollowUp(hope.id, hope.id, new Date());
    check("for someone who was never her customer, and for herself, nothing is written", !never && !ownself && (await storedBy(hope.id)).length === 1);
    await db.delete(hidden).where(eq(hidden.hostId, hope.id));
    check("without what was stored he is back on the row", same(await rowOf(hope.id), alone));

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
    const peopleShown = () => inPage<string[]>(`[...document.querySelectorAll("[data-follow-up-person]")].map((li) => li.getAttribute("data-follow-up-person"))`);
    await chromeDo("Page.enable");
    await chromeDo("Network.enable");
    for (const [name, value] of maria.jar) await chromeDo("Network.setCookie", { name, value, url: BASE });

    await open(1280, "/", "[data-follow-up]");
    const today = checkInToday(ZONE, new Date());
    const firstWords = (endedHoursAgo: number) => FOLLOW_UP_WORDS.first(checkInToday(ZONE, new Date(now.getTime() - endedHoursAgo * HOUR - 30 * MINUTE)), today);
    const boxWords = (await inPage<string>(`document.querySelector("[data-follow-up]").innerText`)).split("\n").map((line) => line.trim()).filter(Boolean);
    // (With no photo, a person's first letter stands in its place.)
    // One box since 23 December 2026 (the founder): after the title comes the small "i", and after the three the one of "Haven't seen lately" (Zed), with his own line.
    const expected = [FOLLOW_UP_WORDS.title, "i", "B", ben.name, firstWords(30), "Message", "×", "A", ann.name, firstWords(48), "Message", "×", "C", cal.name, firstWords(72), "Message", "×"];
    const [mine, rest] = [boxWords.slice(0, expected.length), boxWords.slice(expected.length)];
    check('the box says "Follow up", the "i", and for each of the three the name, "First call …", "Message" and a "×"', same(mine, expected), boxWords);
    check('after them, in the same box, the one of "Haven\'t seen lately" with "Last call …": and nothing else', same(rest, ["Z", zed.name, NOT_LATELY_WORDS.last(checkInToday(ZONE, new Date(now.getTime() - 50 * 24 * HOUR - 30 * MINUTE)), today), "Message", "×"]), rest);
    check("in the row's order", same(await peopleShown(), [ben.id, ann.id, cal.id]), await peopleShown());
    const sideBySide = `(() => { const tops = [...document.querySelectorAll("[data-follow-up-person]")].map((li) => Math.round(li.getBoundingClientRect().top)); return tops.length === 3 && tops.every((top) => top === tops[0]); })()`;
    check('the three stand side by side; the one of "Haven\'t seen lately" stands under them in the same box, and there is no second box', (await inPage<boolean>(sideBySide)) === true && (await inPage<boolean>(`(() => { const box = document.querySelector("[data-follow-up]"); const late = box.querySelectorAll("[data-not-lately-person]"); const first = box.querySelector("[data-follow-up-person]"); return late.length === 1 && late[0].getBoundingClientRect().top > first.getBoundingClientRect().bottom - 1 && document.querySelectorAll("[data-not-lately-person]").length === 1 && document.querySelector("[data-not-lately]") === null; })()`)) === true);
    // The "i" opens a LITTLE box right under it with the two lines that say who is here (the founder, 23 December
    // 2026: no box in the middle of the screen, nothing greyed out), and it closes again.
    const mark = `document.querySelector("[data-follow-up] [data-about-pop]")`;
    const aboutBox = `document.querySelector("[data-follow-up] [data-about-box]")`;
    await inPage(`${mark}.click()`);
    const aboutWords = await inPage<string>(`${aboutBox}?.innerText ?? ""`);
    check('the "i" says who is on the list: the line that leads in ("Suggested people to follow up with:"), then two short points and nothing else', same(aboutWords.split("\n").map((line) => line.trim()).filter((line) => line !== "" && line !== "✕"), [FOLLOW_UP_WORDS.aboutLead, ...FOLLOW_UP_WORDS.about(RHYTHM.fallbackDays)]) && same(await inPage<string[]>(`[...${aboutBox}.querySelectorAll("ul > li")].map((li) => li.textContent.trim())`), [...FOLLOW_UP_WORDS.about(RHYTHM.fallbackDays)]) && (await inPage<boolean>(`(() => { const lead = ${aboutBox}.querySelector("[data-about-lead]"); return lead !== null && lead.textContent.trim() === ${JSON.stringify(FOLLOW_UP_WORDS.aboutLead)} && Number(getComputedStyle(lead).fontWeight) >= 600 && lead.closest("ul") === null; })()`)) === true, aboutWords);
    check("it is a little box right under the \"i\", inside the same box of the page: no dialog, nothing over the page, and the people can still be pressed", (await inPage<boolean>(`(() => { document.querySelector("[data-follow-up]").scrollIntoView({ block: "center" }); const box = ${aboutBox}.getBoundingClientRect(); const i = ${mark}.getBoundingClientRect(); const card = document.querySelector("[data-follow-up]").getBoundingClientRect(); const late = document.querySelector("[data-follow-up] [data-not-lately-person] button").getBoundingClientRect(); const under = document.elementFromPoint(late.left + late.width / 2, late.top + late.height / 2); return document.querySelector("dialog[open]") === null && document.querySelector(":modal") === null && box.top >= i.top && box.top - i.bottom < 24 && box.left >= card.left && box.right <= card.right && box.height < 200 && Boolean(under?.closest("[data-not-lately-person]")); })()`)) === true);
    // Closed by its own "✕", as she would.
    await inPage(`${aboutBox}.querySelector('button[aria-label="Close"]').click()`);
    check("its own ✕ closes it again", await until(`${aboutBox} === null`));
    await inPage(`${mark}.click()`);
    await until(`${aboutBox} !== null`);
    await inPage(`document.querySelector("[data-follow-up] > ul").dispatchEvent(new PointerEvent("pointerdown", { bubbles: true }))`);
    check("a press anywhere else closes it too", await until(`${aboutBox} === null`));
    await inPage(`${mark}.click()`);
    await until(`${aboutBox} !== null`);
    await inPage(`${mark}.click()`);
    check('and so does the "i" again', await until(`${aboutBox} === null`));
    await open(390, "/", "[data-follow-up]");
    check("phone-sized: still side by side, and nothing is wider than the screen", (await inPage<boolean>(sideBySide)) === true && (await inPage<boolean>("document.documentElement.scrollWidth <= window.innerWidth")) === true);
    await inPage(`${mark}.click()`);
    await until(`${aboutBox} !== null`);
    check('phone-sized: the little box of the "i" stays inside the screen and inside its own box of the page', (await inPage<boolean>(`(() => { const box = ${aboutBox}.getBoundingClientRect(); const card = document.querySelector("[data-follow-up]").getBoundingClientRect(); return box.left >= card.left && box.right <= card.right && box.right <= window.innerWidth && box.bottom <= card.bottom && document.documentElement.scrollWidth <= window.innerWidth && document.querySelector(":modal") === null; })()`)) === true);
    await inPage(`${aboutBox}.querySelector('button[aria-label="Close"]').click()`);
    await until(`${aboutBox} === null`);

    check('each "×" is large enough for a finger', (await inPage<boolean>(`[...document.querySelectorAll("[data-follow-up-person] form:last-child button")].every((b) => b.getBoundingClientRect().width >= 44 && b.getBoundingClientRect().height >= 44)`)) === true);
    await inPage(`document.querySelector('[data-follow-up-person="${cal.id}"] form:last-child button').click()`);
    const afterHide = await until(`document.querySelectorAll('[data-follow-up-person="${cal.id}"]').length === 0 && document.querySelectorAll("[data-follow-up-person]").length === 3`);
    check('"×" on the third: he is gone, the fourth person moves up, she is still on her home page, and it is stored', afterHide && same(await peopleShown(), [ben.id, ann.id, dee.id]) && (await inPage<string>("location.pathname")) === "/" && same(await storedBy(maria.id), [cal.id]), await peopleShown());

    const calHome = await send("/", { jar: cal.jar });
    check("the customer's own home page has none of it", calHome.status === 200 && !calHome.text.includes("data-follow-up") && !calHome.text.includes(`>${FOLLOW_UP_WORDS.title}<`), calHome.status);

    await inPage(`document.querySelector('[data-follow-up-person="${ben.id}"] form:first-child button').click()`);
    const opened = await until(`location.pathname.startsWith("/conversations/")`);
    const [conversation] = await db.select().from(schema.conversations).where(and(eq(schema.conversations.hostId, maria.id), eq(schema.conversations.customerId, ben.id)));
    check("a press on a person opens her conversation with him, with nothing written in it", opened && Boolean(conversation) && conversation.lastNumber === 0 && (await inPage<string>("location.pathname")) === `/conversations/${conversation?.id}`, await inPage<string>("location.href"));
    check("there she can write to him", (await until(`document.querySelectorAll("textarea").length > 0`, 20)) === true);
    await open(1280, "/", "[data-follow-up]");
    check("opening the conversation without writing leaves him on the row", same(await peopleShown(), [ben.id, ann.id, dee.id]), await peopleShown());
    // As if she had written to him there.
    if (conversation) await db.update(schema.conversations).set({ lastNumber: 1, lastMessageAt: new Date(), hostLastWroteAt: new Date() }).where(eq(schema.conversations.id, conversation.id));
    await open(1280, "/", "[data-follow-up]");
    check("when she has written to him he is gone too", same(await peopleShown(), [ann.id, dee.id]), await peopleShown());
    socket.close();

    const queuesAfter = await queues();
    check("none of it wrote an email, a message or a phone alert for anyone here", same([JSON.stringify(queuesAfter)], [JSON.stringify(queuesBefore)]), { before: queuesBefore, after: queuesAfter });

    // ----------------------------------------------------------------------
    console.log("\n5. Closed and wiped accounts");
    // Three people who never sign in: Rosa hosted Wes and Vic two days ago, and took each off her row.
    const rosa = await person("Rosa");
    const wes = await person("Wes");
    const vic = await person("Vic");
    await asHost(rosa.id, "rosa");
    await called(rosa.id, wes.id, 2 * 24);
    await called(rosa.id, vic.id, 2 * 24);
    await F.hideFollowUp(rosa.id, wes.id, new Date());
    await F.hideFollowUp(rosa.id, vic.id, new Date());
    const pretendStripe = { idCheckRemoved: async () => "removed" as const, customerRemoved: async () => true };
    /** The person deletes their account, and the round that removes their details runs as if it were 30 days later. */
    const deleteAndWipe = async (who: { id: string }) => {
      await closing.closeAccount({ userId: who.id, by: who.id, byOwner: true });
      return Wiping.wipe(who.id, new Date(Date.now() + 30 * DAY), pretendStripe);
    };
    await closing.closeAccount({ userId: gus.id, by: gus.id, byOwner: true });
    const tooLate = await F.hideFollowUp(hope.id, gus.id, new Date());
    check('"×" from a page she left open, after he closed his account, writes nothing; and he is on no row', !tooLate && (await storedBy(hope.id)).length === 0 && same(await rowOf(hope.id), []));
    const wipedWes = await deleteAndWipe(wes);
    const afterWes = await storedBy(rosa.id);
    check('the customer\'s account is wiped: what her "×" stored about him is deleted, and what it stored about someone else stays', wipedWes !== "not_due" && same(afterWes, [vic.id]), [wipedWes, afterWes]);
    const wipedRosa = await deleteAndWipe(rosa);
    check('the host\'s account is wiped: what her "×" stored is deleted', wipedRosa !== "not_due" && (await storedBy(rosa.id)).length === 0, wipedRosa);
  } finally {
    chrome.kill();
    const ids = made.length ? made : ["-"];
    const quietly = (work: PromiseLike<unknown>) => Promise.resolve(work).then(() => undefined, (error: Error) => console.log(`  (clean-up: ${error.message.slice(0, 160)})`));
    await quietly(setSwitches({ conversationsOff: switchesBefore.conversationsOff }));
    await quietly(db.delete(hidden).where(or(inArray(hidden.hostId, ids), inArray(hidden.customerId, ids))));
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
    await quietly(db.delete(schema.emailOutbox).where(or(like(schema.emailOutbox.to, `followup-${RUN}-%`), ...ids.map((id) => eq(schema.emailOutbox.dedupeKey, `${Wiping.LAST_EMAIL_KEY}${id}`)))));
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
