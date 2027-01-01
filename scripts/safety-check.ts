/**
 * Testing tool: runs the safety journeys against the local app, database and
 * Stripe's test area. It makes its own people, and removes them afterwards.
 *
 * Needs: the app running (npm run dev), the test accounts (npm run seed), and
 * the test admin's second step set up (npx tsx scripts/secure-test-admin.ts).
 * Usage: npx tsx scripts/safety-check.ts [--app=http://localhost:3000]
 */
import { config } from "dotenv";
config({ path: ".env.local", quiet: true });

import { randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";
import { and, eq, inArray, like, or } from "drizzle-orm";
import { TERMS_VERSION } from "../src/lib/terms";
import { requireLocalDatabase } from "./local-only";
import { totpCode } from "./totp";
import { cameIn } from "./room-visits";
import { APP_NAME } from "../src/lib/home/app-name";

const BASE = process.argv.find((arg) => arg.startsWith("--app="))?.slice("--app=".length).replace(/\/$/, "") ?? "http://localhost:3000";
const RUN = randomUUID().slice(0, 8);
const HOUR = 3_600_000;

let failures = 0;
function check(label: string, ok: boolean, detail = "") {
  console.log(`${ok ? "  ok  " : " FAIL "} ${label}${detail ? `  (${detail})` : ""}`);
  if (!ok) failures++;
}

type Jar = Map<string, string>;
async function send(path: string, options: { method?: string; body?: unknown; jar?: Jar } = {}) {
  const headers: Record<string, string> = { origin: BASE };
  if (options.body !== undefined) headers["content-type"] = "application/json";
  if (options.jar?.size) headers.cookie = [...options.jar].map(([k, v]) => `${k}=${v}`).join("; ");
  const response = await fetch(`${BASE}${path}`, { method: options.method ?? (options.body !== undefined ? "POST" : "GET"), headers, body: options.body !== undefined ? JSON.stringify(options.body) : undefined, redirect: "manual" });
  for (const cookie of response.headers.getSetCookie()) {
    const [pair, ...attrs] = cookie.split(";");
    const at = pair.indexOf("=");
    const name = pair.slice(0, at).trim();
    const value = pair.slice(at + 1);
    if (!value || attrs.some((a) => /max-age=0/i.test(a))) options.jar?.delete(name);
    else options.jar?.set(name, value);
  }
  const text = await response.text();
  let json: Record<string, unknown> | null = null;
  try {
    json = JSON.parse(text);
  } catch {
    // a page
  }
  return { status: response.status, json, text, location: response.headers.get("location") };
}
const api = (path: string, body: unknown, jar?: Jar) => send(`/api/auth${path}`, { body, jar });

async function main() {
  requireLocalDatabase();
  const { db, schema } = await import("../src/db");
  const B = await import("../src/lib/booking/bookings");
  const { block, blockedBy, unblock } = await import("../src/lib/safety/blocks");
  const { BLOCK_WORDS } = await import("../src/lib/safety/block-words");
  const { cancelCall, cancelOutcomeFor } = await import("../src/lib/payments/cancel");
  const { isBlockedEitherWay } = await import("../src/lib/safety/block-check");
  const R = await import("../src/lib/safety/reports");
  const { endCallNow } = await import("../src/lib/safety/calls");
  const { identityState, startIdentityCheck, refreshIdentity, saveIdentityResult } = await import("../src/lib/safety/identity");
  const { finishPausesAndClosures } = await import("../src/lib/profiles/closing");
  const { setSwitches, switches } = await import("../src/lib/safety/switches");
  const { decideProfile, ProfileError } = await import("../src/lib/profiles/profiles");
  const { startHold, syncHold } = await import("../src/lib/payments/hold");
  const { stripe } = await import("../src/lib/payments/stripe");

  const now = new Date();
  const refused = async (work: Promise<unknown>) => (await work.then(() => null).catch((e) => e)) instanceof Error;
  const made: string[] = [];
  async function person(name: string) {
    const id = `sf-${RUN}-${name}`;
    const email = `safetycheck-${RUN}-${name}@example.test`;
    await db.insert(schema.user).values({ id, name: `Check ${name}`, email, emailVerified: true, adultConfirmedAt: now, termsAcceptedAt: now, termsVersion: TERMS_VERSION, timeZone: "America/New_York" });
    made.push(id);
    return { id, name: `Check ${name}`, email };
  }
  async function makeHost(p: { id: string }, price: number) {
    await db.insert(schema.hostProfiles).values({ userId: p.id, handle: `sf${RUN}${p.id.slice(-4)}`, handleKey: `sf${RUN}${p.id.slice(-4)}`, displayName: `Host ${p.id.slice(-4)}`, pricePer15Cents: price, status: "approved", usConfirmedAt: now });
    await db.insert(schema.hostSettings).values({ userId: p.id }).onConflictDoNothing();
    await db.insert(schema.hostCalendars).values({ userId: p.id, timeZone: "America/New_York", lengths: "30", noticeHours: 24, noticeMinutes: 1440, horizonWeeks: 2, breakMinutes: 5 });
    await db.insert(schema.weeklyHours).values([1, 2, 3, 4, 5, 6, 7].map((weekday) => ({ hostId: p.id, weekday, startMinute: 0, endMinute: 1440 })));
  }
  const verified = (userId: string) => db.insert(schema.identityChecks).values({ userId, stripeSessionId: `vs_check_${randomUUID()}`, status: "verified", adult: true, verifiedName: "Checked Person", checkedAt: now });
  const ask = async (customer: { id: string; name: string; email: string }, hostId: string, startsAt: Date) => {
    const offer = await B.offerOf(hostId);
    return B.askForCall({ customer, hostId, startsAt, lengthMinutes: 30, note: "check", requestKey: randomUUID(), agreedToCardTerms: true, seen: { pricePer15Cents: offer?.pricePer15Cents ?? -1, freeCancelMinutes: offer?.freeCancelMinutes ?? -1 }, now });
  };
  const slotsOf = async (hostId: string) => {
    const offer = (await B.offerOf(hostId))!;
    return (await B.openTimes(offer, 30, now)).filter((t) => t.getTime() > now.getTime() + 72 * HOUR);
  };
  const emails = async (to: string, subject: string) => (await db.select().from(schema.emailOutbox).where(and(eq(schema.emailOutbox.to, to), like(schema.emailOutbox.subject, `%${subject}%`)))).length;
  const reloadUser = async (id: string) => (await db.select().from(schema.user).where(eq(schema.user.id, id)))[0];

  const [adminUser] = await db.select().from(schema.user).where(eq(schema.user.email, "admin@test.local"));
  const secretLine = readFileSync("test-accounts.local.md", "utf8").split("\n").find((l) => l.startsWith("admin TOTP secret:"));
  const adminPassword = readFileSync("test-accounts.local.md", "utf8").split("\n").find((l) => l.includes("admin@test.local"))?.split("|").map((c) => c.trim())[3];
  if (!adminUser || !secretLine || !adminPassword) throw new Error("Run npm run seed and npx tsx scripts/secure-test-admin.ts first.");
  const adminSecret = secretLine.replace("admin TOTP secret:", "").trim();

  try {
    // ----------------------------------------------------------------------
    console.log("\n1. The admin's second login step");
    {
      const jar: Jar = new Map();
      const first = await api("/sign-in/email", { email: "admin@test.local", password: adminPassword }, jar);
      check("the password alone does not log the admin in", first.status === 200 && first.json?.twoFactorRedirect === true && !jar.has("better-auth.session_token"), JSON.stringify(first.json));
      check("the admin pages are not reachable yet", (await send("/admin", { jar })).status !== 200);
      const wrong = await api("/two-factor/verify-totp", { code: "000000", trustDevice: false }, jar);
      check("a wrong code is refused", wrong.status !== 200);
      const right = await api("/two-factor/verify-totp", { code: totpCode(adminSecret), trustDevice: false }, jar);
      check("the right code logs the admin in", right.status === 200 && jar.has("better-auth.session_token"), String(right.status));
      check("now the admin pages open", (await send("/admin", { jar })).status === 200 && (await send("/admin/reports", { jar })).status === 200);
      const trust = await send("/api/auth/two-factor/disable", { body: { password: adminPassword }, jar });
      check("the second step cannot be switched off from the app", trust.status === 404, String(trust.status));

      // A login made before the second step was set up does not count as an admin login.
      const [adminRow] = await db.select().from(schema.admins).where(eq(schema.admins.userId, adminUser.id));
      const token = `old-${RUN}`;
      await db.insert(schema.session).values({ id: `old-${RUN}`, token, userId: adminUser.id, expiresAt: new Date(Date.now() + HOUR), createdAt: new Date(adminRow.securedAt!.getTime() - HOUR), updatedAt: new Date() });
      // (Session cookies are signed, so an old session is checked through the gate directly.)
      const { countsAsAdminLogin } = await import("../src/lib/admin-gate");
      const old = await countsAsAdminLogin({ id: adminUser.id, twoFactorEnabled: true, sessionCreatedAt: new Date(adminRow.securedAt!.getTime() - HOUR) });
      const fresh = await countsAsAdminLogin({ id: adminUser.id, twoFactorEnabled: true, sessionCreatedAt: new Date() });
      check("a login from before the second step was set up does not count; a new one does", old === false && fresh === true);
      await db.delete(schema.session).where(eq(schema.session.token, token));

      const stranger = await person("stranger");
      const notAdmin = await countsAsAdminLogin({ id: stranger.id, twoFactorEnabled: true, sessionCreatedAt: new Date() });
      check("someone who is not an admin never counts, second step or not", notAdmin === false);
    }

    // ----------------------------------------------------------------------
    console.log("\n2. The rules must be accepted again when they change");
    {
      const olivia = await person("olivia");
      await db.update(schema.user).set({ termsVersion: "an-old-version" }).where(eq(schema.user.id, olivia.id));
      const [row] = await db.select().from(schema.user).where(eq(schema.user.id, olivia.id));
      check("an account on an old version of the terms is treated as not yet welcomed", row.termsVersion !== TERMS_VERSION);
      // (The gate itself compares the version; the accounts journeys cover the welcome page.)
    }

    // ----------------------------------------------------------------------
    console.log("\n3. Pausing an account");
    {
      const host = await person("host3");
      await makeHost(host, 0);
      await verified(host.id);
      const cust = await person("cust3");
      await verified(cust.id);
      const [slot] = await slotsOf(host.id);
      // A call of theirs that has not started: pausing must cancel it, so nobody waits for (or pays for) a call they may not join.
      const other3 = await person("other3");
      const soon = new Date(Date.now() + 5 * 3_600_000);
      const upcoming = await B.createTestCall({ hostId: other3.id, customerId: cust.id, startsAt: soon, endsAt: new Date(soon.getTime() + 15 * 60_000), pricePer15Cents: 0, freeCancelMinutes: 0 });
      const paused = await R.pauseAccount({ adminId: adminUser.id, userId: cust.id, ruleKey: "harassment", note: "Check.", requestId: randomUUID() });
      const [cancelled] = await db.select().from(schema.calls).where(eq(schema.calls.id, upcoming.callId));
      check("pausing cancels their calls that have not started, at no charge", paused.callsNotEnded === 0 && cancelled.cancelledAt !== null && cancelled.cancelledBy === "admin" && cancelled.cancelledLate === false);
      check("a paused customer cannot ask", await refused(ask(cust, host.id, slot)));
      check("and is told by email, with the rule", (await emails(cust.email, "is paused")) === 1 && Boolean((await reloadUser(cust.id)).pausedReason?.startsWith("No threats")));
      await R.liftPause({ adminId: adminUser.id, userId: cust.id });
      const asked = await ask(cust, host.id, slot);
      check("after the pause is lifted they can", asked.booking.stage === "waiting");
      await R.pauseAccount({ adminId: adminUser.id, userId: host.id, ruleKey: "sexual", note: "", requestId: randomUUID() });
      check("pausing a host ends the requests waiting for them", (await db.select().from(schema.bookings).where(eq(schema.bookings.id, asked.booking.id)))[0].stage === "declined");
      check("a paused host cannot accept, and cannot be booked", (await refused(B.accept({ bookingId: asked.booking.id, hostId: host.id, now }))) && (await B.offerOf(host.id)) === null);
      check("an admin account cannot be paused", await refused(R.pauseAccount({ adminId: adminUser.id, userId: adminUser.id, ruleKey: "scam", note: "", requestId: randomUUID() })));
      check("pausing an account that is already paused is refused", await refused(R.pauseAccount({ adminId: adminUser.id, userId: host.id, ruleKey: "scam", note: "", requestId: randomUUID() })));
      const same = randomUUID();
      await R.warn({ adminId: adminUser.id, userId: host.id, ruleKey: "scam", note: "Once.", requestId: same });
      await R.warn({ adminId: adminUser.id, userId: host.id, ruleKey: "scam", note: "Once.", requestId: same });
      check("sending the same warning form twice warns once", (await emails(host.email, `reminder of the ${APP_NAME} rules`)) === 1);
      const actions = await db.select().from(schema.adminActions).where(eq(schema.adminActions.targetUserId, cust.id));
      check("each action is written down", actions.map((a) => a.action).sort().join() === "account paused,pause lifted", actions.map((a) => a.action).join());
    }

    // ----------------------------------------------------------------------
    console.log("\n4. Blocking");
    {
      const host = await person("host4");
      await makeHost(host, 0);
      await verified(host.id);
      const amy = await person("amy");
      const ben = await person("ben");
      await verified(amy.id);
      await verified(ben.id);
      const [s1, , s2, , s3] = await slotsOf(host.id);
      const waiting = await ask(amy, host.id, s1);
      const acceptedReq = await ask(amy, host.id, s2);
      await B.accept({ bookingId: acceptedReq.booking.id, hostId: host.id, now });
      const bens = await ask(ben, host.id, s3);

      await block({ blockerId: host.id, blockedId: amy.id, now });
      const [w, a, b] = await Promise.all([waiting.booking.id, acceptedReq.booking.id, bens.booking.id].map((id) => db.select().from(schema.bookings).where(eq(schema.bookings.id, id)).then((r) => r[0])));
      check("the host's block ends Amy's waiting request and cancels their future call, and leaves Ben's alone", w.stage === "ran_out" && a.stage === "cancelled" && b.stage === "waiting", `${w.stage} ${a.stage} ${b.stage}`);
      check("Amy's time is free again", (await db.select().from(schema.busyEntries).where(eq(schema.busyEntries.userId, amy.id))).length === 0);
      check("Amy is told the call was cancelled, but nothing about a block", (await emails(amy.email, "was cancelled")) === 1 && w.endedReason === "the request could not go ahead");
      check("Amy cannot ask again, and is told only that the time is not open", (await ask(amy, host.id, s1).catch((e) => e.message)) === "That time is no longer open. Please choose another.");
      check("the block works both ways", await isBlockedEitherWay(amy.id, host.id));
      const bensAgain = await ask(ben, host.id, (await slotsOf(host.id))[6]);
      await block({ blockerId: ben.id, blockedId: host.id, now });
      check("a customer's block stops the host accepting their request", (await refused(B.accept({ bookingId: bensAgain.booking.id, hostId: host.id, now }))) && (await db.select().from(schema.bookings).where(eq(schema.bookings.id, bensAgain.booking.id)))[0].stage === "ran_out");
      // Each list of blocked people shows a name its owner already knew: a host by their display name
      // (never their account name), a customer by their own name.
      const bensList = await blockedBy(ben.id);
      const hostsList = await blockedBy(host.id);
      check("a customer's blocked list shows the host by their display name; a host's shows the customer by their own name", bensList.length === 1 && bensList[0].name === `Host ${host.id.slice(-4)}` && hostsList.length === 1 && hostsList[0].name === amy.name, `${bensList[0]?.name} / ${hostsList[0]?.name}`);
      await unblock(host.id, amy.id);
      check("after unblocking, Amy can ask again, but what ended stays ended", (await ask(amy, host.id, s1)).booking.stage === "waiting" && (await db.select().from(schema.bookings).where(eq(schema.bookings.id, acceptedReq.booking.id)))[0].stage === "cancelled");
      check("nobody can block themselves", await refused(block({ blockerId: amy.id, blockedId: amy.id, now })));
    }

    // ----------------------------------------------------------------------
    console.log("\n4b. What a block's cancellations cost (plans/143-a-block-follows-the-cancelling-rule.md)");
    {
      const [hana] = await db.select().from(schema.user).where(eq(schema.user.email, "host@test.local"));
      const blockedHere: string[] = [];
      // A paid call with hana that starts in a few hours, its money held. `freeCancelMinutes`: 1440 puts it past its
      // free time (free until 24 hours before), 60 leaves it inside.
      const paidCall = async (name: string, hoursAhead: number, freeCancelMinutes: number) => {
        const cust = await person(name);
        blockedHere.push(cust.id);
        const startsAt = new Date(Date.now() + hoursAhead * HOUR);
        const { callId } = await B.createTestCall({ hostId: hana.id, customerId: cust.id, startsAt, endsAt: new Date(startsAt.getTime() + 30 * 60_000), pricePer15Cents: 2000, freeCancelMinutes });
        const call = async () => (await db.select().from(schema.calls).where(eq(schema.calls.id, callId)))[0];
        const payment = async () => (await db.select().from(schema.payments).where(eq(schema.payments.callId, callId)))[0];
        await startHold({ payment: await payment(), call: await call(), customer: cust, now: new Date() });
        await stripe().paymentIntents.confirm((await payment()).stripePaymentIntentId!, { payment_method: "pm_card_visa", return_url: "https://example.com/return" });
        await syncHold((await payment()).id, new Date());
        return { cust, call, payment };
      };
      try {
        const late = await paidCall("blk1", 5, 1440);
        const did = await block({ blockerId: late.cust.id, blockedId: hana.id, now: new Date() });
        const [c1, p1] = [await late.call(), await late.payment()];
        check(
          "a customer who blocks the host after the call's free time is charged the booked price, as if he had cancelled it himself",
          did.callsChargedLate === 1 && did.callsNotCancelled === 0 && c1.cancelledBy === "customer" && c1.cancelledLate === true && p1.status === "charged" && p1.chargeReason === "late_cancel" && p1.chargedCents === p1.bookedCents,
          `${JSON.stringify(did)} ${c1.cancelledBy} ${c1.cancelledLate} ${p1.status} ${p1.chargeReason} ${p1.chargedCents}/${p1.bookedCents}`,
        );
        check("and he is told so after the block", BLOCK_WORDS.after(did) === `${BLOCK_WORDS.done} One call was cancelled after its free cancellation time, so it is charged in full.`, BLOCK_WORDS.after(did));

        const inTime = await paidCall("blk2", 6, 60);
        const didInTime = await block({ blockerId: inTime.cust.id, blockedId: hana.id, now: new Date() });
        const [c2, p2] = [await inTime.call(), await inTime.payment()];
        check(
          "a customer who blocks inside the free time pays nothing: his own cancellation, in time",
          didInTime.callsChargedLate === 0 && didInTime.callsNotCancelled === 0 && c2.cancelledBy === "customer" && c2.cancelledLate === false && p2.status === "closed_uncharged" && BLOCK_WORDS.after(didInTime) === BLOCK_WORDS.done,
          `${JSON.stringify(didInTime)} ${c2.cancelledBy} ${c2.cancelledLate} ${p2.status}`,
        );

        const hostBlocks = await paidCall("blk3", 7, 1440);
        const didHost = await block({ blockerId: hana.id, blockedId: hostBlocks.cust.id, now: new Date() });
        const [c3, p3] = [await hostBlocks.call(), await hostBlocks.payment()];
        check(
          "when the host blocks, the customer pays nothing, however late",
          didHost.callsChargedLate === 0 && didHost.callsNotCancelled === 0 && c3.cancelledBy === "admin" && c3.cancelledLate === false && p3.status === "closed_uncharged",
          `${JSON.stringify(didHost)} ${c3.cancelledBy} ${c3.cancelledLate} ${p3.status}`,
        );

        // A report is what makes the block free: one made after the call was booked (the report form saves it, then blocks).
        const reportBy = (reporterId: string) => db.insert(schema.reports).values({ reporterId, reportedId: hana.id, context: "profile", contextId: hana.id, reason: "other", text: "Check." });
        const reported = await paidCall("blk4", 8, 1440);
        await reportBy(reported.cust.id);
        const didReport = await block({ blockerId: reported.cust.id, blockedId: hana.id, now: new Date() });
        const [c4, p4] = [await reported.call(), await reported.payment()];
        check(
          "the block that follows a customer's report cancels for free, however late",
          didReport.callsChargedLate === 0 && didReport.callsNotCancelled === 0 && c4.cancelledBy === "admin" && c4.cancelledLate === false && p4.status === "closed_uncharged",
          `${JSON.stringify(didReport)} ${c4.cancelledBy} ${c4.cancelledLate} ${p4.status}`,
        );

        // A call that still stands across a block (the block's own cancelling did not get to it): what cancelling it by hand costs.
        const stands = await paidCall("blk5", 9, 1440);
        await db.insert(schema.blocks).values({ blockerId: stands.cust.id, blockedId: hana.id });
        const own = await cancelOutcomeFor(db, { call: await stands.call(), by: "customer", now: new Date(), held: true });
        await db.insert(schema.blocks).values({ blockerId: hana.id, blockedId: stands.cust.id });
        const hers = await cancelOutcomeFor(db, { call: await stands.call(), by: "customer", now: new Date(), held: true });
        check("cancelling by hand after his own block costs the late charge; once the host has blocked him too, it is free", own === "late_charge" && hers === "free", `${own} ${hers}`);
        await cancelCall({ call: await stands.call(), payment: await stands.payment(), by: "host", now: new Date() });

        // The same call standing after a REPORT's block: cancelling it by hand is free, as the report's own step would have been.
        const standsReported = await paidCall("blk6", 10, 1440);
        await reportBy(standsReported.cust.id);
        await db.insert(schema.blocks).values({ blockerId: standsReported.cust.id, blockedId: hana.id });
        const afterReport = await cancelOutcomeFor(db, { call: await standsReported.call(), by: "customer", now: new Date(), held: true });
        check("cancelling by hand after his report's block is free", afterReport === "free", afterReport);
        await cancelCall({ call: await standsReported.call(), payment: await standsReported.payment(), by: "host", now: new Date() });

        // An old report covers nothing booked after it: he reported her, unblocked, booked again, and blocks late.
        const again = await person("blk7");
        blockedHere.push(again.id);
        await db.insert(schema.reports).values({ reporterId: again.id, reportedId: hana.id, context: "profile", contextId: hana.id, reason: "other", text: "Check.", createdAt: new Date(Date.now() - 24 * HOUR) });
        const laterStart = new Date(Date.now() + 11 * HOUR);
        const later = await B.createTestCall({ hostId: hana.id, customerId: again.id, startsAt: laterStart, endsAt: new Date(laterStart.getTime() + 30 * 60_000), pricePer15Cents: 2000, freeCancelMinutes: 1440 });
        const laterCall = async () => (await db.select().from(schema.calls).where(eq(schema.calls.id, later.callId)))[0];
        const laterPayment = async () => (await db.select().from(schema.payments).where(eq(schema.payments.callId, later.callId)))[0];
        await startHold({ payment: await laterPayment(), call: await laterCall(), customer: again, now: new Date() });
        await stripe().paymentIntents.confirm((await laterPayment()).stripePaymentIntentId!, { payment_method: "pm_card_visa", return_url: "https://example.com/return" });
        await syncHold((await laterPayment()).id, new Date());
        const didAgain = await block({ blockerId: again.id, blockedId: hana.id, now: new Date() });
        check("a report from before the call was booked does not make a later block free", didAgain.callsChargedLate === 1 && (await laterCall()).cancelledLate === true && (await laterPayment()).status === "charged", `${JSON.stringify(didAgain)} ${(await laterCall()).cancelledLate} ${(await laterPayment()).status}`);
      } finally {
        // hana is the shared test host: nothing of this part stays on her.
        if (blockedHere.length > 0) await db.delete(schema.blocks).where(or(and(eq(schema.blocks.blockerId, hana.id), inArray(schema.blocks.blockedId, blockedHere)), and(eq(schema.blocks.blockedId, hana.id), inArray(schema.blocks.blockerId, blockedHere))));
      }
    }

    // ----------------------------------------------------------------------
    console.log("\n5. End call now (the money is in scripts/end-now-check.ts)");
    {
      const [hana] = await db.select().from(schema.user).where(eq(schema.user.email, "host@test.local"));
      const cust = await person("cust5");
      const startsAt = new Date(Date.now() - 60_000);
      const { callId } = await B.createTestCall({ hostId: hana.id, customerId: cust.id, startsAt, endsAt: new Date(startsAt.getTime() + 10 * 60_000), pricePer15Cents: 2000, freeCancelMinutes: 0 });
      const [call] = await db.select().from(schema.calls).where(eq(schema.calls.id, callId));
      const payment = async () => (await db.select().from(schema.payments).where(eq(schema.payments.callId, callId)))[0];
      // The customer pays, as they would on the call page.
      await startHold({ payment: await payment(), call, customer: cust, now: new Date() });
      await stripe().paymentIntents.confirm((await payment()).stripePaymentIntentId!, { payment_method: "pm_card_visa", return_url: "https://example.com/return" });
      await syncHold((await payment()).id, new Date());
      check("the money is held before the call", (await payment()).status === "held");

      const pressed = await endCallNow({ call, by: cust.id, now: new Date(), otherWasIn: true });
      const [ended] = await db.select().from(schema.calls).where(eq(schema.calls.id, callId));
      check("the call is marked as ended, by the customer, in his role", pressed.state === "ended" && pressed.byMe && ended.safetyEndedAt !== null && ended.safetyEndedBy === cust.id && ended.endedNowBy === "customer");
      check("nothing goes to the founder's review list: the charge settles by itself", (await payment()).needsReview === false && (await payment()).status === "held");
      const second = await endCallNow({ call, by: hana.id, now: new Date() });
      check("pressing it again changes nothing, and the other person is told who ended it", second.state === "ended" && !second.byMe && second.by === "customer" && (await db.select().from(schema.calls).where(eq(schema.calls.id, callId)))[0].safetyEndedBy === cust.id);

      console.log("   …and the same through the app, with the clock and the door");
      const [cory] = await db.select().from(schema.user).where(eq(schema.user.email, "customer@test.local"));
      const coryPassword = readFileSync("test-accounts.local.md", "utf8").split("\n").find((l) => l.includes("customer@test.local"))?.split("|").map((c) => c.trim())[3] ?? "";
      const coryJar: Jar = new Map();
      await api("/sign-in/email", { email: "customer@test.local", password: coryPassword }, coryJar);
      const liveStart = new Date(Date.now() - 4 * 60_000);
      const liveHost = await person("livehost5");
      const live = await B.createTestCall({ hostId: liveHost.id, customerId: cory.id, startsAt: liveStart, endsAt: new Date(liveStart.getTime() + 10 * 60_000), pricePer15Cents: 0, freeCancelMinutes: 0 });
      const before = await send(`/api/calls/${live.callId}/token`, { method: "POST", jar: coryJar });
      check("before the stop, the customer can get into the call", before.status === 200, String(before.status));
      // With the host not in the call the press ends nothing (src/lib/safety/calls.ts); once she has been in it, it ends it.
      const aloneStop = await send(`/api/calls/${live.callId}/end-now`, { method: "POST", jar: coryJar });
      check("with the host not in the call, the button ends nothing and says so", aloneStop.status === 200 && aloneStop.json?.ended === "nobody" && (await db.select().from(schema.calls).where(eq(schema.calls.id, live.callId)))[0].safetyEndedAt === null, `${aloneStop.status} ${JSON.stringify(aloneStop.json)}`);
      await cameIn({ id: live.callId, startsAt: liveStart, hostId: liveHost.id, customerId: cory.id }, "host");
      const stop = await send(`/api/calls/${live.callId}/end-now`, { method: "POST", jar: coryJar });
      check("the button's request is accepted, and says he ended it", stop.status === 200 && stop.json?.ended === "you", String(stop.status));
      const after = await send(`/api/calls/${live.callId}/token`, { method: "POST", jar: coryJar });
      check("after it, nobody gets back in", after.status === 409, String(after.status));
      const strangerStop = await send(`/api/calls/${callId}/end-now`, { method: "POST", jar: coryJar });
      check("someone not on a call cannot stop it", strangerStop.status === 404, String(strangerStop.status));
      // Only a call that is going on can be ended this way: not one that has yet to open (that would dodge
      // the host's cancelling rule), and not one that is over (that would stop it being charged or rated as usual).
      const later = new Date(Date.now() + 3 * 3_600_000);
      const future = await B.createTestCall({ hostId: liveHost.id, customerId: cory.id, startsAt: later, endsAt: new Date(later.getTime() + 10 * 60_000), pricePer15Cents: 0, freeCancelMinutes: 0 });
      const early = await send(`/api/calls/${future.callId}/end-now`, { method: "POST", jar: coryJar });
      check("a call that has not opened yet cannot be ended this way", early.status === 409 && (await db.select().from(schema.calls).where(eq(schema.calls.id, future.callId)))[0].safetyEndedAt === null, String(early.status));
      const earlier = new Date(Date.now() - 30 * 60_000);
      const over = await B.createTestCall({ hostId: liveHost.id, customerId: cory.id, startsAt: earlier, endsAt: new Date(earlier.getTime() + 10 * 60_000), pricePer15Cents: 0, freeCancelMinutes: 0 });
      const late = await send(`/api/calls/${over.callId}/end-now`, { method: "POST", jar: coryJar });
      check("and a call that is already over is left as it is", late.status === 200 && late.json?.ended === "over" && (await db.select().from(schema.calls).where(eq(schema.calls.id, over.callId)))[0].safetyEndedAt === null, String(late.status));
      // The clock: the host was connected the whole booked time, but only the time before the stop counts.
      const [stopped] = await db.select().from(schema.calls).where(eq(schema.calls.id, live.callId));
      const row = (identity: string, type: string, at: Date) => ({ provider: "livekit", providerEventId: `EV_${randomUUID()}`, callId: live.callId, type, roomSessionId: "RM_safety", participantIdentity: identity, participantSessionId: `PA_${identity}`, providerTime: at, payload: "{}" });
      await db.insert(schema.attendanceEvents).values([row(liveHost.id, "participant_joined", liveStart), row(liveHost.id, "participant_left", stopped.endsAt), row(cory.id, "participant_joined", liveStart), row(cory.id, "participant_left", stopped.endsAt)]);
      await db.update(schema.calls).set({ closedAt: new Date(stopped.endsAt.getTime() + 60_000) }).where(eq(schema.calls.id, live.callId));
      const { loadAttendance } = await import("../src/lib/attendance/load");
      const counted = await loadAttendance({ ...stopped }, new Date(stopped.endsAt.getTime() + 10 * 60_000));
      // Whole seconds, the way the counting rule reads times.
      const expected = Math.floor(stopped.safetyEndedAt!.getTime() / 1000) - Math.floor(liveStart.getTime() / 1000);
      check("time after the stop is not counted", counted.result.totals?.hostSeconds === expected && counted.bookedSeconds === expected, `${counted.result.totals?.hostSeconds} vs ${expected}`);

      const { reference } = await R.createReport({ reporterId: cust.id, context: "call", contextId: callId, reason: "threats", text: "Check: shouting.", now: new Date() });
      const [report] = await db.select().from(schema.reports).where(eq(schema.reports.reference, reference));
      check("the report is about the other person on the call, worked out by the server", report.reportedId === hana.id && report.urgent === true);
      check("the admin is emailed at once because it is urgent", (await emails("admin@test.local", `Urgent report R-${reference}`)) === 1);
      check("reporting also blocks", await isBlockedEitherWay(cust.id, hana.id));
      // (plans/57-a-report-is-not-about-money.md: until 28 November 2026 such a report lowered the charge to the minutes.)
      check("his report after ending the call himself writes nothing about the money on the call, and leaves nothing for the founder to decide", (await db.select().from(schema.calls).where(eq(schema.calls.id, callId)))[0].endReportEffect === null && (await payment()).needsReview === false && (await payment()).status === "held");
      await unblock(cust.id, hana.id);

      // Both report each other about the same call (plans/51, decision 26): the founder's list says so on each report.
      check("with one report only, the founder's list says nothing about a report the other way", (await R.openReports()).find((o) => o.report.id === report.id)?.reportedBack.count === 0);
      // First from her page of the request, which is another place than his report's: counted, but not "the same".
      const [itsBooking] = await db.select({ id: schema.bookings.id }).from(schema.bookings).where(eq(schema.bookings.callId, callId));
      const fromRequest = await R.createReport({ reporterId: hana.id, context: "booking", contextId: itsBooking.id, reason: "other", text: "Check: from the request.", now: new Date() });
      await unblock(hana.id, cust.id);
      check("a report the other way from somewhere else is counted, and not called the same call", JSON.stringify((await R.openReports()).find((o) => o.report.id === report.id)?.reportedBack) === JSON.stringify({ count: 1, same: null }));
      const hers = await R.createReport({ reporterId: hana.id, context: "call", contextId: callId.toUpperCase(), reason: "other", text: "Check: the other side.", now: new Date() });
      await unblock(hana.id, cust.id);
      const listed = await R.openReports();
      const backOf = (ref: number) => JSON.stringify(listed.find((o) => o.report.reference === ref)?.reportedBack);
      check("when both reported each other from one call, each of the two reports says so (however the call's id was spelt)", backOf(reference) === JSON.stringify({ count: 2, same: "call" }) && backOf(hers.reference) === JSON.stringify({ count: 1, same: "call" }), `${backOf(reference)} ${backOf(hers.reference)}`);
      check("her report from the request says only that he reported her too, from somewhere else", backOf(fromRequest.reference) === JSON.stringify({ count: 1, same: null }), backOf(fromRequest.reference));
      const [callAfter] = await db.select().from(schema.calls).where(eq(schema.calls.id, callId));
      check("and her reports changed nothing about the call's money", callAfter.endReportEffect === null && (await payment()).needsReview === false);

      check("a report about a call you are not on is refused", await refused(R.createReport({ reporterId: (await person("nosy")).id, context: "call", contextId: callId, reason: "other", text: "", now: new Date() })));
      check("an unknown reason is refused", await refused(R.createReport({ reporterId: cust.id, context: "call", contextId: callId, reason: "made-up", text: "", now: new Date() })));
      const hidden = await person("hidden5");
      await makeHost(hidden, 0);
      await db.update(schema.hostProfiles).set({ hidden: true }).where(eq(schema.hostProfiles.userId, hidden.id));
      const [hiddenProfile] = await db.select().from(schema.hostProfiles).where(eq(schema.hostProfiles.userId, hidden.id));
      check("a page nobody can see cannot be reported by its address either", await refused(R.createReport({ reporterId: cust.id, context: "profile", contextId: hiddenProfile.handle, reason: "other", text: "", now: new Date() })));

      await R.closeReport({ reportId: report.id, adminId: adminUser.id, note: "Checked." });
      check("closing tells the reporter, with the reference and no more", (await emails(cust.email, `R-${reference} has been looked at`)) === 1);
      check("closing twice is refused", await refused(R.closeReport({ reportId: report.id, adminId: adminUser.id, note: "Again." })));
      await R.warn({ adminId: adminUser.id, userId: hana.id, ruleKey: "harassment", note: "Please be kind.", requestId: randomUUID() });
      check("a warning email names the rule", (await emails("host@test.local", `reminder of the ${APP_NAME} rules`)) >= 1);
      const open = await R.openReports();
      check("the founder's list no longer shows it", !open.some((o) => o.report.id === report.id));
      check("a report that is closed still counts as a report the other way", JSON.stringify(open.find((o) => o.report.reference === hers.reference)?.reportedBack) === JSON.stringify({ count: 1, same: "call" }));
    }

    // ----------------------------------------------------------------------
    console.log("\n6. The identity check");
    {
      const newHost = await person("host6");
      await makeHost(newHost, 0);
      await db.update(schema.hostProfiles).set({ status: "pending" }).where(eq(schema.hostProfiles.userId, newHost.id));
      const [profile] = await db.select().from(schema.hostProfiles).where(eq(schema.hostProfiles.userId, newHost.id));
      const approve = () => decideProfile({ userId: newHost.id, decision: "approved", by: adminUser.id, seen: { displayName: profile.displayName, about: profile.about } });
      // The host has a confirmed social media account already, so what stops the approval here is the identity check.
      await db.insert(schema.socialAccounts).values({ userId: newHost.id, network: "youtube", nameTyped: `sf-${RUN}`, nameKey: `sf-${RUN}`, url: `https://example.test/sf-${RUN}`, code: `connect-${randomUUID().slice(0, 10)}`, codeExpiresAt: now, claimedAt: now, confirmedAt: now });
      const before = await approve().catch((e) => e);
      check("staff cannot approve a profile before the identity check passes", before instanceof ProfileError && before.message.includes("identity check"));

      // As the app does it: the Identity Check Notice is agreed to first, and its version goes on the check's own line (plans/46).
      const legal = await import("../src/legal/accept");
      const noticeVersion = await legal.acceptIdentityNotice({ userId: newHost.id, shown: { "identity-check-notice": (await import("../src/legal/versions")).currentVersion("identity-check-notice", new Date()).version }, now: new Date() });
      const url = await startIdentityCheck(newHost, "https://example.com/return", noticeVersion);
      const [startedCheck] = await db.select().from(schema.identityChecks).where(eq(schema.identityChecks.userId, newHost.id));
      check("the check's own line keeps the version of the notice it was started under", Boolean(noticeVersion) && startedCheck?.noticeVersion === noticeVersion, String(startedCheck?.noticeVersion));
      check("a check can be started at Stripe and gives a page to go to", url.startsWith("https://"));
      const state = await refreshIdentity(newHost.id);
      // (A check that was opened and not sent in is no used try: plans/200-confirm-id-where-you-book.md, rule 1.)
      check("until Stripe has an answer, nothing counts as passed, and opening a check uses no try", state.passed === false && state.triesLeft === 3 && state.open && !state.checking, JSON.stringify(state));
      await db.update(schema.identityChecks).set({ status: "verified", adult: true, verifiedName: "Checked Host" }).where(eq(schema.identityChecks.userId, newHost.id));
      check("once passed, approval works", (await approve().then(() => true).catch(() => false)) && (await identityState(newHost.id)).verifiedName === "Checked Host");

      const minor = await person("minor6");
      await db.insert(schema.identityChecks).values({ userId: minor.id, stripeSessionId: `vs_check_${randomUUID()}`, status: "verified", adult: false, checkedAt: now });
      check("a verified person under 18 does not count as passed", (await identityState(minor.id)).passed === false);

      // Such a result pauses the account by itself (the legal review of 20 November 2026). What Stripe answers
      // cannot be made up here, so the step the app takes on that answer is called directly, with the same
      // "write the result" it is handed there.
      const openCheck = async (userId: string) => (await db.insert(schema.identityChecks).values({ userId, stripeSessionId: `vs_check_${randomUUID()}`, status: "processing" }).returning())[0];
      const checkNow = async (id: string) => (await db.select().from(schema.identityChecks).where(eq(schema.identityChecks.id, id)))[0];
      const underage = (userId: string, checkId: string) => R.pauseUnderage({ userId, checkId, save: (writer) => saveIdentityResult(writer, checkId, { status: "verified", adult: false, verifiedName: null, checkedAt: new Date() }) });
      const aheadCall = async (customerId: string, name: string) => {
        const other = await person(name);
        const soon = new Date(Date.now() + 5 * 3_600_000);
        return B.createTestCall({ hostId: other.id, customerId, startsAt: soon, endsAt: new Date(soon.getTime() + 15 * 60_000), pricePer15Cents: 0, freeCancelMinutes: 0 });
      };
      const callNow = async (callId: string) => (await db.select().from(schema.calls).where(eq(schema.calls.id, callId)))[0];

      const young = await person("young6");
      const youngCheck = await openCheck(young.id);
      const youngCall = await aheadCall(young.id, "younghost6");
      const toldBefore = await emails(adminUser.email, "age under 18");
      await underage(young.id, youngCheck.id);
      const youngNow = await reloadUser(young.id);
      check("an identity check that gives an age under 18 pauses the account by itself, and says why", youngNow.pausedAt !== null && Boolean(youngNow.pausedReason?.startsWith("Nobody under 18")), String(youngNow.pausedReason));
      check("the result is written in the same step as the pause", (await checkNow(youngCheck.id)).status === "verified" && (await checkNow(youngCheck.id)).adult === false);
      check("their call that has not started is cancelled at no charge", (await callNow(youngCall.callId)).cancelledAt !== null && (await callNow(youngCall.callId)).cancelledLate === false);
      check("they are told by email, and so is the founder", (await emails(young.email, "is paused")) === 1 && (await emails(adminUser.email, "age under 18")) === toldBefore + 1);
      await R.liftPause({ adminId: adminUser.id, userId: young.id });
      await underage(young.id, youngCheck.id);
      check("one check pauses once: a pause the founder lifted is not made again, and nothing is sent twice", (await reloadUser(young.id)).pausedAt === null && (await emails(young.email, "is paused")) === 1 && (await emails(adminUser.email, "age under 18")) === toldBefore + 1);

      const already = await person("already6");
      const alreadyCheck = await openCheck(already.id);
      await R.pauseAccount({ adminId: adminUser.id, userId: already.id, ruleKey: "scam", note: "", requestId: randomUUID() });
      await underage(already.id, alreadyCheck.id);
      check("an account paused already keeps its pause and its reason; the result is written and the founder is told", Boolean((await reloadUser(already.id)).pausedReason?.startsWith("No scams")) && (await checkNow(alreadyCheck.id)).adult === false && (await emails(already.email, "is paused")) === 1 && (await emails(adminUser.email, "age under 18")) === toldBefore + 2);

      // The test admin is everyone's: the line this check makes about it is taken away again, whatever happens.
      const adminCheck = await openCheck(adminUser.id);
      try {
        await underage(adminUser.id, adminCheck.id);
        check("an admin's own account is not paused by it; the result is still written", (await reloadUser(adminUser.id)).pausedAt === null && (await checkNow(adminCheck.id)).adult === false);
      } finally {
        await db.delete(schema.identityChecks).where(eq(schema.identityChecks.id, adminCheck.id));
      }

      // Both or neither: when the step fails after the result was written, neither the result nor the pause is there.
      const half = await person("half6");
      const halfCheck = await openCheck(half.id);
      await R.pauseUnderage({
        userId: half.id,
        checkId: halfCheck.id,
        save: async (writer) => {
          await saveIdentityResult(writer, halfCheck.id, { status: "verified", adult: false, verifiedName: null, checkedAt: new Date() });
          throw new Error("stopped in the middle, for the check");
        },
      }).catch(() => null);
      check("a step that fails after writing the result leaves neither the result nor a pause", (await checkNow(halfCheck.id)).status === "processing" && (await checkNow(halfCheck.id)).adult === null && (await reloadUser(half.id)).pausedAt === null);

      // A closed account is paused too, so that opening it again does not give back the use of the app. It is not written to.
      const shut = await person("shut6");
      const shutCheck = await openCheck(shut.id);
      await db.update(schema.user).set({ closedAt: new Date() }).where(eq(schema.user.id, shut.id));
      await underage(shut.id, shutCheck.id);
      check("a closed account is paused as well, and gets no email that says it can still log in", (await reloadUser(shut.id)).pausedAt !== null && (await emails(shut.email, "is paused")) === 0 && (await emails(adminUser.email, "age under 18")) === toldBefore + 3);

      // plans/82-id-check-before-the-first-call.md: a page can be live before the identity check, and the page of a
      // paused account is still shown. So a result under 18 takes a live page down in the same step as the pause,
      // and lifting the pause does not bring it back, although her account is proven.
      const youngHost = await person("younghost82");
      await makeHost(youngHost, 0);
      await db.insert(schema.socialAccounts).values({ userId: youngHost.id, network: "youtube", nameTyped: `sf82-${RUN}`, nameKey: `sf82-${RUN}`, url: `https://example.test/sf82-${RUN}`, code: `connect-${randomUUID().slice(0, 10)}`, codeExpiresAt: now, claimedAt: now, confirmedAt: now });
      const pageOf = async (userId: string) => (await db.select({ status: schema.hostProfiles.status }).from(schema.hostProfiles).where(eq(schema.hostProfiles.userId, userId)))[0]?.status;
      const youngHostCheck = await openCheck(youngHost.id);
      await underage(youngHost.id, youngHostCheck.id);
      check("for a host whose page was live before her check, the same step takes the page down", (await reloadUser(youngHost.id)).pausedAt !== null && (await pageOf(youngHost.id)) === "pending", String(await pageOf(youngHost.id)));
      await R.liftPause({ adminId: adminUser.id, userId: youngHost.id });
      check("and lifting the pause does not bring her page back", (await reloadUser(youngHost.id)).pausedAt === null && (await pageOf(youngHost.id)) === "pending", String(await pageOf(youngHost.id)));

      // A pause that was interrupted: the account is marked, but the server stopped before the call ahead was
      // cancelled. The helper finds it and finishes the pause.
      const cut = await person("cut6");
      const cutCall = await aheadCall(cut.id, "cuthost6");
      // A second call that was still ahead when the account was marked, and has reached its start since.
      const cutOther = await person("cuthost6b");
      const justStarted = new Date(Date.now() - 60_000);
      const startedCall = await B.createTestCall({ hostId: cutOther.id, customerId: cut.id, startsAt: justStarted, endsAt: new Date(justStarted.getTime() + 15 * 60_000), pricePer15Cents: 0, freeCancelMinutes: 0 });
      await db.update(schema.user).set({ pausedAt: new Date(Date.now() - 30_000), pausedReason: "Check." }).where(eq(schema.user.id, cut.id));
      // (Only this person: the helper's own look goes over every account, and the test database is shared.)
      await finishPausesAndClosures(new Date(), cut.id);
      check("a pause made a moment ago is left alone: it may still be at work", (await callNow(cutCall.callId)).cancelledAt === null);
      // Marked ten minutes ago: before the room of the call that has started was even open (a room opens five minutes early).
      const markedAt = new Date(Date.now() - 10 * 60_000);
      await db.update(schema.user).set({ pausedAt: markedAt }).where(eq(schema.user.id, cut.id));
      await finishPausesAndClosures(new Date(), cut.id);
      check("the helper ends what an interrupted pause left behind: the call ahead is cancelled at no charge", (await callNow(cutCall.callId)).cancelledAt !== null && (await callNow(cutCall.callId)).cancelledLate === false);
      const started = await callNow(startedCall.callId);
      check("a call that reached its start in the meantime is cancelled at no charge too, as of the moment of the pause", started.cancelledAt?.getTime() === markedAt.getTime() && started.cancelledLate === false && started.cancelledBy === "admin", String(started.cancelledAt));
      // But a call whose room was open already when the account was marked may really have been held: it is not
      // cancelled after the fact, and its record of who was there decides the money.
      const inRoom = await person("inroom6");
      const inRoomHost = await person("inroomhost6");
      const openedCall = await B.createTestCall({ hostId: inRoomHost.id, customerId: inRoom.id, startsAt: justStarted, endsAt: new Date(justStarted.getTime() + 15 * 60_000), pricePer15Cents: 0, freeCancelMinutes: 0 });
      await db.update(schema.user).set({ pausedAt: new Date(Date.now() - 3 * 60_000), pausedReason: "Check." }).where(eq(schema.user.id, inRoom.id));
      await finishPausesAndClosures(new Date(), inRoom.id);
      check("a call whose room was already open when the account was marked is not cancelled after the fact", (await callNow(openedCall.callId)).cancelledAt === null);
      await db.update(schema.user).set({ pausedAt: null, pausedReason: null }).where(eq(schema.user.id, cut.id));
      const afterLift = await aheadCall(cut.id, "cuthost6c");
      await finishPausesAndClosures(new Date(), cut.id);
      check("once the pause is lifted the helper leaves the person's calls alone", (await callNow(afterLift.callId)).cancelledAt === null);

      // The join step is one function for the website's address and the phone app's (plans/45-phone-apps/09-the-call.md).
      const joinStep = readFileSync("src/lib/video/enter.ts", "utf8");
      check("(read from the code) the join step reads the person again, holding their line, before it hands out a pass", /\.for\("share"\);[\s\S]*if \(me\.pausedAt\) throw[\s\S]*createEntryPass\(/.test(joinStep));

      const freeHost = await person("free6");
      await makeHost(freeHost, 0);
      await verified(freeHost.id);
      const fan = await person("fan6");
      const [slot] = await slotsOf(freeHost.id);
      check("a first free call needs the identity check", (await ask(fan, freeHost.id, slot).catch((e) => e.message))?.includes("confirm who you are"));
      await verified(fan.id);
      check("after it, the free call can be asked for", (await ask(fan, freeHost.id, slot)).booking.stage === "waiting");
      const paidHost = await person("paid6");
      await makeHost(paidHost, 2000);
      await verified(paidHost.id);
      await db.update(schema.hostSettings).set({ payoutsReady: true }).where(eq(schema.hostSettings.userId, paidHost.id));
      const unchecked = await person("unchecked6");
      const paidAsk = await ask(unchecked, paidHost.id, (await slotsOf(paidHost.id))[0]).catch((e) => e);
      check("a paid call does not need it", !(paidAsk instanceof Error) && paidAsk.booking.stage === "card", paidAsk instanceof Error ? paidAsk.message : "");
    }

    // ----------------------------------------------------------------------
    console.log("\n7. The stop switches");
    {
      const host = await person("host7");
      await makeHost(host, 0);
      await verified(host.id);
      const cust = await person("cust7");
      await verified(cust.id);
      // The memberships switch is not this script's to change: it must read back exactly as it was.
      const membershipsBefore = await switches();
      await setSwitches({ requestsOff: true, joiningOff: false });
      check("with new requests switched off, nobody can ask", (await ask(cust, host.id, (await slotsOf(host.id))[0]).catch((e) => e.message))?.includes("not taking new requests"));
      await setSwitches({ requestsOff: false, joiningOff: false });
      check("switched back on, asking works again", (await ask(cust, host.id, (await slotsOf(host.id))[0])).booking.stage === "waiting");
      check("the two stop switches read back as saved, and the memberships switch is as it was", JSON.stringify(await switches()) === JSON.stringify({ ...membershipsBefore, requestsOff: false, joiningOff: false }));
    }
  } finally {
    await setSwitches({ requestsOff: false, joiningOff: false });
    const ids = made.length ? made : ["-"];
    const bookings = await db.select({ id: schema.bookings.id }).from(schema.bookings).where(or(inArray(schema.bookings.customerId, ids), inArray(schema.bookings.hostId, ids)));
    const bookingIds = bookings.map((b) => b.id);
    if (bookingIds.length) {
      await db.delete(schema.busyEntries).where(inArray(schema.busyEntries.bookingId, bookingIds));
      await db.delete(schema.bookings).where(inArray(schema.bookings.id, bookingIds));
    }
    const calls = await db.select({ id: schema.calls.id }).from(schema.calls).where(or(inArray(schema.calls.hostId, ids), inArray(schema.calls.customerId, ids)));
    for (const call of calls) {
      const [payment] = await db.select().from(schema.payments).where(eq(schema.payments.callId, call.id));
      if (payment) continue; // paid test calls are left as test data, like the payments script does
      await db.delete(schema.attendanceEvents).where(eq(schema.attendanceEvents.callId, call.id));
      await db.delete(schema.calls).where(eq(schema.calls.id, call.id));
    }
    await db.delete(schema.reports).where(or(inArray(schema.reports.reporterId, ids), inArray(schema.reports.reportedId, ids)));
    await db.delete(schema.blocks).where(or(inArray(schema.blocks.blockerId, ids), inArray(schema.blocks.blockedId, ids)));
    await db.delete(schema.identityChecks).where(inArray(schema.identityChecks.userId, ids));
    await db.delete(schema.socialAccounts).where(inArray(schema.socialAccounts.userId, ids));
    await db.delete(schema.emailOutbox).where(like(schema.emailOutbox.to, `safetycheck-${RUN}-%`));
    for (const id of made) await db.update(schema.hostProfiles).set({ status: "suspended", hidden: true }).where(eq(schema.hostProfiles.userId, id));
  }

  console.log(failures === 0 ? "\nAll checks passed." : `\n${failures} check(s) FAILED.`);
  process.exit(failures === 0 ? 0 : 1);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
