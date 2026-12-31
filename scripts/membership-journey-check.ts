/**
 * Testing tool: a membership as one journey through the real pages, from a host setting it up to
 * the founder's switch being turned off while a month is running.
 *
 * What is real and what is pretended:
 *   real       sign-up and the confirmation link; every page (fetched from the running app with
 *              that person's login) and every button: each form is taken as the page drew it, with
 *              the fields Next puts in it, and posted with that person's cookies; the month's
 *              payment (the app's own PaymentIntent, confirmed with one of Stripe's test cards, as a
 *              browser would, and then the app's own "sync" address); the emails written.
 *   pretended  the welcome step's tick boxes; the host's approval, payout account and first hours
 *              (written straight to the database, as the other check scripts do); that two people
 *              had a call before; the waiting (a month's end, a renewal and the reminder are run
 *              with a later clock, by the same functions the always-on helper runs).
 *
 * It needs the app running (npm run dev) and the Stripe test key. Stop the always-on helper first.
 * It works on this computer's test database only, sets the founder's memberships switch for its own
 * host and puts it back to off at the end, and removes everything it made (people whose email
 * starts "mjourney-"). The founder's page is skipped with a note if the test admin's login is not
 * set up (npx tsx scripts/secure-test-admin.ts).
 *
 * Usage: npx tsx scripts/membership-journey-check.ts [--app=http://localhost:3000]
 */
import { config } from "dotenv";
config({ path: ".env.local", quiet: true });

import { randomBytes, randomUUID } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";
import { and, desc, eq, inArray, like, or, sql } from "drizzle-orm";
import { TERMS_VERSION } from "../src/lib/terms";
import { requireLocalDatabase } from "./local-only";
import { staleMembershipsSwitch } from "./stale-switch";
import { totpCode } from "./totp";
import { APP_NAME } from "../src/lib/home/app-name";

const BASE = process.argv.find((arg) => arg.startsWith("--app="))?.slice("--app=".length).replace(/\/$/, "") ?? "http://localhost:3000";
const RUN = randomUUID().slice(0, 8);
const MIN = 60_000;
const DAY = 24 * 60 * MIN;

let failures = 0;
function check(label: string, ok: boolean, detail: unknown = "") {
  const shown = typeof detail === "string" ? detail : JSON.stringify(detail);
  console.log(`${ok ? "  ok  " : " FAIL "} ${label}${!ok && shown ? `  (${shown.slice(0, 500)})` : ""}`);
  if (!ok) failures++;
}

type Jar = Map<string, string>;
type Reply = { status: number; json: Record<string, unknown> | null; text: string; words: string; location: string };

const unescape = (text: string) => text.replace(/&amp;/g, "&").replace(/&quot;/g, '"').replace(/&#x27;/g, "'").replace(/&lt;/g, "<").replace(/&gt;/g, ">");
/** What a person reads on a page: the text, without the markup. */
const words = (html: string) => unescape(html.replace(/<script[\s\S]*?<\/script>/g, " ").replace(/<!--[\s\S]*?-->/g, "").replace(/<[^>]+>/g, " ")).replace(/\s+/g, " ");

/** One request to the app, the way a browser would send it: a page, a JSON message, or a form. Cookies are kept in the jar. Redirects are not followed. */
async function send(path: string, options: { json?: unknown; form?: FormData; jar?: Jar } = {}): Promise<Reply> {
  const headers: Record<string, string> = { origin: BASE };
  if (options.json !== undefined) headers["content-type"] = "application/json";
  if (options.jar?.size) headers.cookie = [...options.jar].map(([k, v]) => `${k}=${v}`).join("; ");
  const body = options.form ?? (options.json !== undefined ? JSON.stringify(options.json) : undefined);
  const response = await fetch(path.startsWith("http") ? path : `${BASE}${path}`, { method: body !== undefined ? "POST" : "GET", headers, body, redirect: "manual" });
  for (const cookie of response.headers.getSetCookie()) {
    const [pair, ...attributes] = cookie.split(";");
    const at = pair.indexOf("=");
    const name = pair.slice(0, at).trim();
    const value = pair.slice(at + 1);
    if (!value || attributes.some((a) => /^\s*max-age=0\s*$/i.test(a))) options.jar?.delete(name);
    else options.jar?.set(name, value);
  }
  const text = await response.text();
  let json: Record<string, unknown> | null = null;
  try {
    json = JSON.parse(text);
  } catch {
    // a page, not JSON
  }
  return { status: response.status, json, text, words: words(text), location: (response.headers.get("location") ?? "").replace(BASE, "") };
}

/** A form as a page drew it: its buttons' words and every field a browser would send (hidden ones, ticked boxes, chosen options), in order. */
type Form = { buttons: string[]; fields: Array<[string, string]>; words: string };
const attribute = (tag: string, name: string): string | null => {
  const found = tag.match(new RegExp(`(?:^|\\s)${name}="([^"]*)"`));
  return found ? unescape(found[1]) : null;
};
function formsOf(html: string): Form[] {
  return [...html.matchAll(/<form\b[^>]*>([\s\S]*?)<\/form>/g)].map(([, inner]) => {
    const fields: Array<[string, string]> = [];
    // In the order of the page, as a browser sends them.
    for (const [tag, , selectAttributes, options] of inner.matchAll(/<input\b[^>]*>|<(select)\b([^>]*)>([\s\S]*?)<\/select>/g)) {
      if (selectAttributes !== undefined) {
        const name = attribute(selectAttributes, "name");
        const all = [...options.matchAll(/<option\b([^>]*)>/g)].map((m) => m[1]);
        const chosen = all.find((o) => /(?:^|\s)selected(?:=|\s|$)/.test(o)) ?? all[0];
        if (name && chosen !== undefined) fields.push([name, attribute(chosen, "value") ?? ""]);
        continue;
      }
      const name = attribute(tag, "name");
      if (!name) continue;
      const type = attribute(tag, "type") ?? "text";
      if ((type === "checkbox" || type === "radio") && !/\schecked(?:=|\s|\/|>)/.test(tag)) continue;
      fields.push([name, attribute(tag, "value") ?? (type === "checkbox" ? "on" : "")]);
    }
    return { buttons: [...inner.matchAll(/<button\b[^>]*>([\s\S]*?)<\/button>/g)].map((m) => words(m[1]).trim()), fields, words: words(inner) };
  });
}

async function main() {
  requireLocalDatabase();
  if (!process.env.STRIPE_SECRET_KEY?.startsWith("sk_test_")) throw new Error("This script needs the Stripe test key (sk_test_...) in .env.local.");
  const { db, schema } = await import("../src/db");
  const { stripe } = await import("../src/lib/payments/stripe");
  const { stripeCustomerFor } = await import("../src/lib/payments/hold");
  const { reconcileOperations, settleFinishedCalls } = await import("../src/lib/payments/jobs");
  const { setSwitches } = await import("../src/lib/safety/switches");
  const J = await import("../src/lib/membership/join");
  const C = await import("../src/lib/membership/charge");
  const { closeMonth } = await import("../src/lib/membership/close");
  const { runMembershipJobs } = await import("../src/lib/membership/jobs");
  const { memberBookingView, memberOpenTimes } = await import("../src/lib/membership/book");
  const { MEMBERSHIP_WORDING_VERSION: WORDING, agreementSentences } = await import("../src/lib/membership/wording");
  const { writeMembershipReminders, membershipReminderProblem } = await import("../src/lib/notifications/membership-reminders");
  const { deliverEmails } = await import("../src/lib/notifications/delivery");
  const { saveHours, CalendarError } = await import("../src/lib/booking/calendar");
  const { cutAnswer } = await import("../src/lib/booking/cut-answer");
  /**
   * Her hours saved as one set, the way the calendar on "Available hours" sends them (plans/94): what the save
   * answered ("saved", the step for her members, or the sentence it was refused with). The page's own side, a real
   * press on Save and the step drawn on the page, is walked in scripts/hosting-browser-check.ts.
   */
  const noHours = { remove: [] as string[], add: [] as Array<{ weekday: number; startMinute: number; endMinute: number; membersOnly: boolean }>, dates: [] };
  const hoursSave = (hostId: string, set: Partial<typeof noHours>, choices?: { mark: string; members: Array<{ membershipId: string; choice: "keep" | "less" | "pause"; minutes?: number }> }) =>
    saveHours(hostId, { ...noHours, ...set }, choices).then(
      (answer) => ("ask" in answer ? { ask: answer.ask, said: "ask" } : { ask: null, said: "saved" }),
      (error: unknown) => {
        if (error instanceof CalendarError) return { ask: null, said: error.message };
        throw error;
      },
    );
  const months = schema.membershipMonths;

  const up = await send("/login").catch(() => null);
  if (!up || up.status !== 200) throw new Error("The app is not running. Start it with `npm run dev` first.");

  type Person = { id: string; name: string; email: string; jar: Jar };
  const pause = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));
  const M = async (id: string) => (await db.select().from(months).where(eq(months.id, id)))[0];
  const MS = async (id: string) => (await db.select().from(schema.memberships).where(eq(schema.memberships.id, id)))[0];
  const membershipOf = async (member: Person, host: Person) => (await db.select().from(schema.memberships).where(and(eq(schema.memberships.customerId, member.id), eq(schema.memberships.hostId, host.id))).orderBy(desc(schema.memberships.createdAt)))[0];
  const monthsOf = (membershipId: string) => db.select().from(months).where(eq(months.membershipId, membershipId)).orderBy(months.number);
  const page = (path: string, who?: Person) => send(path, { jar: who?.jar });

  /** The newest email to an address whose subject contains some words. Emails are written in the background, so wait a little. */
  async function emailTo(to: string, subject: string, tries = 25) {
    for (let i = 0; i < tries; i++) {
      const found = await db.select().from(schema.emailOutbox).where(and(eq(schema.emailOutbox.to, to), like(schema.emailOutbox.subject, `%${subject}%`))).orderBy(desc(schema.emailOutbox.createdAt));
      if (found.length > 0) return { subject: found[0].subject, body: found[0].body, facts: found[0].facts, link: (found[0].body.match(/https?:\/\/\S+/g) ?? []).pop()?.replace(/^https?:\/\/[^/]+/, "") ?? "", count: found.length };
      await pause(200);
    }
    return null;
  }

  /** Signs up the way the form does and opens the link in the confirmation email. The welcome step's tick boxes are pretended. */
  async function signUp(name: string): Promise<Person> {
    const person = { name: `Journey ${name} ${RUN}`, email: `mjourney-${RUN}-${name.toLowerCase()}@example.test`, password: randomBytes(12).toString("base64url"), jar: new Map() as Jar };
    await send("/api/auth/sign-up/email", { json: { name: person.name, email: person.email, password: person.password, callbackURL: "/welcome" }, jar: person.jar });
    const mail = await emailTo(person.email, "Confirm your email");
    if (!mail) throw new Error(`No confirmation email for ${person.email}`);
    const link = (await db.select().from(schema.emailOutbox).where(and(eq(schema.emailOutbox.to, person.email), like(schema.emailOutbox.subject, "%Confirm your email%"))))[0].body.match(/https?:\/\/\S+/)?.[0] ?? "";
    // The link names the app's own address; this run may reach the app at another one (`--app`).
    await send(link.replace(/^https?:\/\/[^/]+/, ""), { jar: person.jar });
    const [row] = await db.select().from(schema.user).where(eq(schema.user.email, person.email));
    const now = new Date();
    await db.update(schema.user).set({ adultConfirmedAt: now, termsAcceptedAt: now, termsVersion: TERMS_VERSION, timeZone: "America/New_York" }).where(eq(schema.user.id, row.id));
    return { id: row.id, name: person.name, email: person.email, jar: person.jar };
  }

  /**
   * Presses a button on a page as that person: the page is fetched, the form with that button is
   * taken as it was drawn, and posted back to the page's own address. `change` sets or (with null)
   * leaves out fields, as ticking, unticking or choosing would. `drawn` posts a form from a page
   * that was fetched earlier, or by someone else. Returns where the app sends the person.
   */
  async function press(who: Person, path: string, button: string | RegExp, change: Record<string, string | null> = {}, opts: { where?: (form: Form) => boolean; drawn?: string } = {}): Promise<Reply & { found: boolean }> {
    const html = opts.drawn ?? (await page(path, who)).text;
    const form = formsOf(html).find((f) => f.buttons.some((b) => (typeof button === "string" ? b === button : button.test(b))) && (opts.where?.(f) ?? true));
    if (!form) return { status: 0, json: null, text: "", words: "", location: "", found: false };
    const data = new FormData();
    for (const [name, value] of form.fields) if (!(name in change)) data.append(name, value);
    for (const [name, value] of Object.entries(change)) if (value !== null) data.append(name, value);
    return { ...(await send(path, { form: data, jar: who.jar })), found: true };
  }
  /** The sentence the app shows after an action (it travels, signed, in the address the person is sent to). */
  const noticeOf = (reply: Reply) => decodeURIComponent(reply.location.match(/[?&]notice=([^&#]*)/)?.[1] ?? "");

  /** Pretended: these two had a call two days ago (a host can invite the people she has talked to). */
  async function talked(host: Person, member: Person) {
    const startsAt = new Date(Date.now() - 2 * DAY);
    const [call] = await db.insert(schema.calls).values({ hostId: host.id, customerId: member.id, startsAt, endsAt: new Date(startsAt.getTime() + 30 * MIN), roomName: `mjourney-${randomUUID()}`, pricePer15Cents: 1000, closedAt: new Date(startsAt.getTime() + 31 * MIN) }).returning();
    await db.insert(schema.bookings).values({ hostId: host.id, customerId: member.id, startsAt, endsAt: call.endsAt, lengthMinutes: 30, breakMinutes: 5, pricePer15Cents: 1000, totalCents: 2000, freeCancelMinutes: 0, stage: "accepted", requestKey: randomUUID(), callId: call.id });
    for (const who of [host.id, member.id]) {
      await db.insert(schema.attendanceEvents).values({ provider: "livekit", providerEventId: `EV_${randomUUID()}`, callId: call.id, type: "participant_joined", roomSessionId: "RM_mjourney", participantIdentity: who, participantSessionId: `PA_${randomUUID().slice(0, 8)}`, providerTime: startsAt, payload: "{}" });
    }
  }
  /** What the member's browser does at the card step: confirms the payment THE APP made, with one of Stripe's test cards, then asks the app's own address what became of it. */
  async function payInBrowser(member: Person, membershipId: string, monthId: string, card = "pm_card_visa") {
    const intentId = (await M(monthId)).stripePaymentIntentId;
    if (!intentId) return { status: 0, json: null } as Pick<Reply, "status" | "json">;
    await stripe().paymentIntents.confirm(intentId, { payment_method: card, return_url: "https://example.com/return" }).catch(() => undefined);
    return send(`/api/memberships/${membershipId}/sync`, { json: { month: monthId }, jar: member.jar });
  }
  /** A member made through the functions of part one (not through the pages): invited, joined, the first month held. */
  async function memberOf(host: Person, name: string): Promise<{ person: Person; membershipId: string; monthId: string }> {
    const person = await signUp(name);
    await talked(host, person);
    const invitation = await J.invite({ hostId: host.id, customerId: person.id, now: new Date() });
    const started = await J.join({ customerId: person.id, inviteId: invitation.inviteId, requestId: randomUUID(), agreed: true, wordingVersion: WORDING, now: new Date() });
    await C.payNow({ monthId: started.monthId, memberId: person.id });
    await payInBrowser(person, started.membershipId, started.monthId);
    return { person, ...started };
  }
  /**
   * The test admin, signed in with the second step when that login is set up on this machine
   * (test-accounts.local.md). `setUp` says whether it is: only without it may the founder's view be skipped.
   */
  async function founderSignedIn(): Promise<Person & { setUp: boolean }> {
    const accounts = existsSync("test-accounts.local.md") ? readFileSync("test-accounts.local.md", "utf8").split("\n") : [];
    const adminSecret = accounts.find((l) => l.startsWith("admin TOTP secret:"))?.replace("admin TOTP secret:", "").trim();
    const adminPassword = accounts.find((l) => l.includes("admin@test.local"))?.split("|").map((c) => c.trim())[3];
    const admin = { id: "", name: "admin", email: "admin@test.local", jar: new Map() as Jar, setUp: Boolean(adminSecret && adminPassword) };
    if (adminSecret && adminPassword) {
      await send("/api/auth/sign-in/email", { json: { email: "admin@test.local", password: adminPassword }, jar: admin.jar });
      await send("/api/auth/two-factor/verify-totp", { json: { code: totpCode(adminSecret), trustDevice: false }, jar: admin.jar });
    }
    return admin;
  }
  /** The always-on helper's membership work, now: it finishes what a step left for it (a hold to let go, a clean-up). */
  async function helper() {
    for (let i = 0; i < 2; i++) {
      await reconcileOperations(new Date());
      await runMembershipJobs(new Date());
    }
  }

  /** Removes everything this script ever made: the people whose email starts "mjourney-", and all that hangs on them. */
  async function wipe() {
    const ids = (await db.select({ id: schema.user.id }).from(schema.user).where(like(schema.user.email, "mjourney-%"))).map((row) => row.id);
    if (ids.length === 0) return;
    const memberships = (await db.select({ id: schema.memberships.id }).from(schema.memberships).where(or(inArray(schema.memberships.hostId, ids), inArray(schema.memberships.customerId, ids)))).map((row) => row.id);
    const theirMonths = memberships.length > 0 ? await db.select().from(months).where(inArray(months.membershipId, memberships)) : [];
    const monthIds = theirMonths.map((month) => month.id);
    // Nothing stays held on a test card.
    for (const month of theirMonths) {
      if (!month.stripePaymentIntentId || (month.status !== "to_pay" && month.status !== "held")) continue;
      const intentId = month.stripePaymentIntentId;
      await stripe().paymentIntents.cancel(intentId).catch(async () => {
        // Already cancelled is fine. Anything else is said with the payment's id, since its month is about to be removed here.
        const left = await stripe().paymentIntents.retrieve(intentId).catch(() => null);
        if (left?.status !== "canceled") console.log(`   (clean-up: the test payment ${intentId} could not be cancelled and is "${left?.status ?? "unknown"}"; cancel it in Stripe's test dashboard)`);
      });
    }
    const bookings = (await db.select({ id: schema.bookings.id }).from(schema.bookings).where(or(inArray(schema.bookings.hostId, ids), inArray(schema.bookings.customerId, ids)))).map((row) => row.id);
    const calls = (await db.select({ id: schema.calls.id }).from(schema.calls).where(or(inArray(schema.calls.hostId, ids), inArray(schema.calls.customerId, ids)))).map((row) => row.id);
    const payments = [
      ...(monthIds.length > 0 ? await db.select({ id: schema.payments.id }).from(schema.payments).where(inArray(schema.payments.monthId, monthIds)) : []),
      ...(calls.length > 0 ? await db.select({ id: schema.payments.id }).from(schema.payments).where(inArray(schema.payments.callId, calls)) : []),
    ].map((row) => row.id);
    const steps: Array<() => Promise<unknown>> = [
      async () => payments.length > 0 && (await db.delete(schema.collectionItems).where(inArray(schema.collectionItems.paymentId, payments))),
      async () => payments.length > 0 && (await db.delete(schema.ledgerEntries).where(inArray(schema.ledgerEntries.paymentId, payments))),
      async () => payments.length > 0 && (await db.delete(schema.moneyOperations).where(inArray(schema.moneyOperations.paymentId, payments))),
      async () => monthIds.length > 0 && (await db.delete(schema.ledgerEntries).where(inArray(schema.ledgerEntries.monthId, monthIds))),
      async () => monthIds.length > 0 && (await db.delete(schema.moneyOperations).where(inArray(schema.moneyOperations.monthId, monthIds))),
      async () => monthIds.length > 0 && (await db.delete(schema.membershipRefunds).where(inArray(schema.membershipRefunds.monthId, monthIds))),
      async () => bookings.length > 0 && (await db.delete(schema.busyEntries).where(inArray(schema.busyEntries.bookingId, bookings))),
      async () => bookings.length > 0 && (await db.delete(schema.bookingCards).where(inArray(schema.bookingCards.bookingId, bookings))),
      async () => bookings.length > 0 && (await db.delete(schema.bookings).where(inArray(schema.bookings.id, bookings))),
      async () => payments.length > 0 && (await db.delete(schema.payments).where(inArray(schema.payments.id, payments))),
      async () => calls.length > 0 && (await db.delete(schema.attendanceEvents).where(inArray(schema.attendanceEvents.callId, calls))),
      async () => calls.length > 0 && (await db.delete(schema.calls).where(inArray(schema.calls.id, calls))),
      async () => memberships.length > 0 && (await db.update(schema.memberships).set({ currentMonthId: null, agreementId: null, offerMonthId: null }).where(inArray(schema.memberships.id, memberships))),
      async () => monthIds.length > 0 && (await db.delete(months).where(inArray(months.id, monthIds))),
      async () => memberships.length > 0 && (await db.delete(schema.membershipCards).where(inArray(schema.membershipCards.membershipId, memberships))),
      async () => memberships.length > 0 && (await db.delete(schema.membershipAgreements).where(inArray(schema.membershipAgreements.membershipId, memberships))),
      async () => memberships.length > 0 && (await db.delete(schema.membershipInvitations).where(inArray(schema.membershipInvitations.membershipId, memberships))),
      async () => memberships.length > 0 && (await db.delete(schema.memberships).where(inArray(schema.memberships.id, memberships))),
      () => db.delete(schema.weeklyHours).where(inArray(schema.weeklyHours.hostId, ids)),
      () => db.delete(schema.hostCalendars).where(inArray(schema.hostCalendars.userId, ids)),
      () => db.delete(schema.membershipOffers).where(inArray(schema.membershipOffers.hostId, ids)),
      () => db.delete(schema.hostSettings).where(inArray(schema.hostSettings.userId, ids)),
      () => db.delete(schema.hostProfiles).where(inArray(schema.hostProfiles.userId, ids)),
      () => db.delete(schema.stripeCustomers).where(inArray(schema.stripeCustomers.userId, ids)),
      () => db.delete(schema.emailOutbox).where(like(schema.emailOutbox.to, "mjourney-%")),
      () => db.delete(schema.session).where(inArray(schema.session.userId, ids)),
      () => db.delete(schema.account).where(inArray(schema.account.userId, ids)),
      () => db.delete(schema.identityChecks).where(inArray(schema.identityChecks.userId, ids)),
      () => db.delete(schema.user).where(inArray(schema.user.id, ids)),
    ];
    for (const step of steps) await step().catch((error) => console.log(`   (clean-up: ${error instanceof Error ? error.message.split("\n")[0] : error})`));
  }

  // Like the other membership scripts: whatever position the founder's switch is in (on for everyone is the default) is
  // remembered and put back at the end. The journey itself starts from "off" and sets the switch for its own host.
  const { switches } = await import("../src/lib/safety/switches");
  const atStart = await switches();
  console.log(`(The founder's memberships switch is "${atStart.memberships}"${atStart.membershipsHosts.length > 0 ? ` with ${atStart.membershipsHosts.length} named` : ""}; it is put back at the end.)`);

  try {
    // (Inside the step that puts the switch back: if even the first clean-up fails, the position found is restored.)
    await setSwitches({ memberships: "off", membershipsHosts: [] });
    await wipe();
    // Attempt limits are per network address, and every request here comes from the same one.
    await db.delete(schema.rateLimit);

    // ----------------------------------------------------------------------
    console.log("\n1. A host sets up her membership and sees her room");
    const host = await signUp("Host");
    const handle = `mj${RUN}`;
    const stamp = new Date();
    // Pretended: an approved host who can be paid, with 3 hours every Monday (12 hours in four weeks) at $10.00 per 15 minutes.
    await db.insert(schema.hostProfiles).values({ userId: host.id, handle, handleKey: handle, displayName: `Jo Journey ${RUN}`, pricePer15Cents: 1000, status: "approved", usConfirmedAt: stamp });
    // A host needs a passed ID check to accept a call, offer a membership or start a project (plans/82): pretended here.
    await db.insert(schema.identityChecks).values({ userId: host.id, stripeSessionId: `vs_mj_${host.id}`, status: "verified", adult: true, verifiedName: "Check Host", checkedAt: new Date() });
    await db.insert(schema.hostSettings).values({ userId: host.id, payoutsReady: true }).onConflictDoNothing();
    await db.insert(schema.hostCalendars).values({ userId: host.id, timeZone: "America/New_York", lengths: "30", noticeHours: 24, noticeMinutes: 1440, horizonWeeks: 2, breakMinutes: 5 });
    const [monday] = await db.insert(schema.weeklyHours).values({ hostId: host.id, weekday: 1, startMinute: 540, endMinute: 720 }).returning();
    const hostName = `Jo Journey ${RUN}`;

    check("with the founder's switch off, her Hosting page only says memberships are not open", (await page("/host", host)).words.includes("Memberships are not open yet."));
    check("and saving a membership is refused", /not open|cannot be saved/i.test((await page("/host?at=membership&memberPrice=30.00&memberMinutes=120&step=ask-on", host)).words));
    await setSwitches({ memberships: "named", membershipsHosts: [host.id] });

    const preview = await page("/host?at=membership&memberPrice=30.00&memberMinutes=120&step=ask-on", host);
    check("the Membership row shows, before saving, the monthly amount, and what the same time costs at her regular price", preview.words.includes("Members pay $60.00 a month for 2 hours") && preview.words.includes("$80.00"), preview.words.slice(0, 400));
    check("opening the row that way saved nothing", (await db.select().from(schema.membershipOffers).where(eq(schema.membershipOffers.hostId, host.id))).length === 0);
    const saved = await press(host, "/host?at=membership&memberPrice=30.00&memberMinutes=120&step=ask-on", "Save this change");
    check("\"Save this change\" saves it and sends her back to the Membership part", saved.found && saved.location.startsWith("/host?") && saved.location.endsWith("#membership"), `${saved.status} ${saved.location}`);
    const hosting = await page("/host", host);
    check("her Hosting page says the membership is on, and how much room her hours leave", hosting.words.includes("Your membership is on.") && hosting.words.includes("Your weekly hours offer 12 hours a month.") && hosting.words.includes("Room for 6 more members."), hosting.words.match(/Your weekly hours[^.]*\.[^.]*\.[^.]*\./)?.[0]);

    const added = await hoursSave(host.id, { add: [{ weekday: 2, startMinute: 540, endMinute: 600, membersOnly: true }] });
    check("she adds an hour on Tuesdays for members only", added.said === "saved" && (await page("/host/calendar", host)).words.includes("Members only") && (await page("/host", host)).words.includes("Room for 8 more members."), added.said);

    const extra = await hoursSave(host.id, { add: [{ weekday: 4, startMinute: 540, endMinute: 600, membersOnly: false }] });
    const [thursday] = await db.select().from(schema.weeklyHours).where(and(eq(schema.weeklyHours.hostId, host.id), eq(schema.weeklyHours.weekday, 4)));
    const quiet = await hoursSave(host.id, { remove: [thursday?.id ?? ""] });
    check("removing hours while she has no members and no invitations is saved at once, with nothing to choose", extra.said === "saved" && quiet.said === "saved" && (await db.select().from(schema.weeklyHours).where(eq(schema.weeklyHours.hostId, host.id))).length === 2, quiet.said);

    // ----------------------------------------------------------------------
    console.log("\n2. She invites a person she has had a call with");
    const alice = await signUp("Alice");
    const stranger = await signUp("Stranger");
    await talked(host, alice);
    // Since plans/164-we-talked.md the list is short rows, and the steps are on the page about that one person.
    const contacts = await page(`/contacts/${alice.id}`, host);
    check("the page about the person she talked to offers to invite them; nobody else is on her list or has a page", contacts.words.includes(`Invite ${alice.name} to my membership`) && !(await page("/contacts", host)).words.includes(stranger.name) && (await page(`/contacts/${stranger.id}`, host)).status === 404);
    // What the button asks first (plans/195-invite-with-a-message.md) is drawn by the page's script; the form under it is the same one, sent here with a few words.
    const rude = await press(host, `/contacts/${alice.id}`, `Invite ${alice.name} to my membership`, { message: "you are a whore" });
    check("a message with a word that is not allowed sends no invitation, and she is told why", rude.found && noticeOf(rude).startsWith("The invitation was not sent.") && (await membershipOf(alice, host)) === undefined, noticeOf(rude));
    // The founder's switch "No messages between hosts and customers": her own words do not go either.
    await db.update(schema.siteSwitches).set({ conversationsOff: true });
    const whileOff = await press(host, `/contacts/${alice.id}`, `Invite ${alice.name} to my membership`, { message: "Alice, I loved our talk." });
    await db.update(schema.siteSwitches).set({ conversationsOff: false });
    check("while messages between hosts and customers are switched off, an invitation with a message is not sent, and she is told", whileOff.found && noticeOf(whileOff).startsWith("The invitation was not sent. Messages are switched off") && (await membershipOf(alice, host)) === undefined, noticeOf(whileOff));
    const invitedReply = await press(host, `/contacts/${alice.id}`, `Invite ${alice.name} to my membership`, { message: "  Alice, I loved our talk.  " });
    const invitation = await emailTo(alice.email, "personally invited you to become a member");
    const [sentLine] = await db.select().from(schema.membershipInvitations).where(eq(schema.membershipInvitations.customerId, alice.id));
    check("the few words she wrote are kept with the invitation, tidied, and stand first in the email, signed with her name", sentLine?.message === "Alice, I loved our talk." && Boolean(invitation?.body.includes(`\u201cAlice, I loved our talk.\u201d \u2013 ${hostName}`)) && !invitation?.body.includes("Nothing is charged unless you join"), invitation?.body);
    const aliceHome = await page("/", alice);
    const onHerPage = await page(`/@${handle}`, alice);
    check("the invited person finds it on Home, with \"See the invitation\" that leads to the host's page; there it stands whole, with what she wrote and \"Accept\" and \"Decline\"", [aliceHome, onHerPage].every((shown) => shown.words.includes(`${hostName} personally invited you to become a member`)) && aliceHome.words.includes("See the invitation") && aliceHome.text.includes(`href="/@${handle}"`) && !aliceHome.words.includes("Decline") && onHerPage.words.includes("Accept") && onHerPage.words.includes("Decline") && onHerPage.words.includes("Alice, I loved our talk.") && onHerPage.words.includes("your bookings do not need approval"));
    // "(40% off the regular price)": how much less a member's time costs, on the page and as one line of the email.
    check("the invitation says how much cheaper a member's time is than her regular price, on her page and in the email", /\(\d+% off the regular price\), and your bookings/.test(onHerPage.words) && /\nThat is \d+% off the regular price\.\n/.test(invitation?.body ?? ""), invitation?.body);
    const invitedRow = await membershipOf(alice, host);
    check("the invitation is sent, with a link to the invitation's own page", invitedReply.found && invitedRow?.status === "invited" && Boolean(invitation?.link.startsWith(`/@${handle}/membership?invite=${invitedRow.inviteId}`)), `${noticeOf(invitedReply)} ${invitation?.link}`);
    const inviteLink = invitation?.link ?? "";
    check("that page now shows the open invitation, with a button to take it back, and her row on the list says \"Invited\"", (await page(`/contacts/${alice.id}`, host)).words.includes("Take the invitation back") && (await page("/contacts", host)).words.includes("· Invited"));

    // "Decline" (plans/195-invite-with-a-message.md): someone else she invites says no on the host's page.
    const gina = await signUp("Gina");
    await talked(host, gina);
    await press(host, `/contacts/${gina.id}`, `Invite ${gina.name} to my membership`);
    const ginaOpen = await membershipOf(gina, host);
    const emailsBefore = (await db.select().from(schema.emailOutbox).where(or(eq(schema.emailOutbox.to, gina.email), eq(schema.emailOutbox.to, host.email)))).length;
    const wrongPerson = await J.declineInvitation({ customerId: stranger.id, inviteId: ginaOpen?.inviteId ?? "", now: new Date() }).then(() => "declined", (error: Error) => error.message);
    const ginaDeclined = await press(gina, `/@${handle}`, "Decline");
    const [ginaLine] = await db.select().from(schema.membershipInvitations).where(eq(schema.membershipInvitations.customerId, gina.id));
    const [ginaRow] = await db.select().from(schema.memberships).where(eq(schema.memberships.customerId, gina.id));
    const emailsAfter = (await db.select().from(schema.emailOutbox).where(or(eq(schema.emailOutbox.to, gina.email), eq(schema.emailOutbox.to, host.email)))).length;
    check(
      "\"Decline\" ends the invitation for the invited person only: its line says \"declined\", nobody is written to, her page and Home no longer show it, and the host can invite again",
      wrongPerson === "Invitation not found." && ginaDeclined.found && ginaOpen?.status === "invited" && ginaLine?.outcome === "declined" && ginaRow?.status === "ended" && ginaRow.endedBy === "member" && emailsAfter === emailsBefore && !(await page(`/@${handle}`, gina)).words.includes("personally invited") && !(await page("/", gina)).words.includes("personally invited") && (await page(`/contacts/${gina.id}`, host)).words.includes(`Invite ${gina.name} to my membership`),
      `${wrongPerson} / ${ginaLine?.outcome} / ${ginaRow?.status} / ${emailsBefore}->${emailsAfter}`,
    );
    const ginaAgain = await J.declineInvitation({ customerId: gina.id, inviteId: ginaOpen?.inviteId ?? "", now: new Date() }).then(() => "declined", (error: Error) => error.message);
    check("an invitation that is over cannot be declined again", ginaAgain === "This invitation was already accepted, or is no longer open." || ginaAgain === "Invitation not found.", ginaAgain);
    // One whose 24 hours are over runs out; it is not declined (the clock is pretended, the invitation is Alice's open one).
    const lateDecline = await J.declineInvitation({ customerId: alice.id, inviteId: invitedRow?.inviteId ?? "", now: new Date(Date.now() + 2 * DAY) }).then(() => "declined", (error: Error) => error.message);
    check("an invitation whose 24 hours are over cannot be declined: it stays as it is, for the helper to run out", lateDecline === "This invitation was already accepted, or is no longer open." && (await membershipOf(alice, host))?.status === "invited", lateDecline);

    // ----------------------------------------------------------------------
    console.log("\n3. The invited person opens the invitation, reads it, and joins with a card");
    const otherHost = await signUp("Otherhost");
    const loggedOut = await page(inviteLink);
    check("someone who is not logged in is sent to log in, and comes back to the same invitation", loggedOut.status >= 300 && loggedOut.status < 400 && loggedOut.location.startsWith("/login?next=") && decodeURIComponent(loggedOut.location).includes(`membership?invite=${invitedRow.inviteId}`), `${loggedOut.status} ${loggedOut.location}`);
    check("a stranger and another host who open the link see \"not found\"", (await page(inviteLink, stranger)).status === 404 && (await page(inviteLink, otherHost)).status === 404 && (await page(inviteLink, host)).status === 404);
    const invitationPage = await page(inviteLink, alice);
    const sentences = agreementSentences({ hostName, monthlyCents: 6000, includedMinutes: 120 });
    check("the invited person sees the amount, the time, how much less it is than her regular price, and every sentence they agree to", invitationPage.status === 200 && invitationPage.words.includes("$60.00 a month for 2 hours of talk time with ") && invitationPage.words.includes("25% off ") && invitationPage.words.includes("you do not need approval to book calls with ") && !invitationPage.words.includes("per 15 minutes") && sentences.every((sentence) => invitationPage.words.includes(sentence)), String(invitationPage.status));
    check("the host's own page shows the invited person a box with a link to the invitation", (await page(`/@${handle}`, alice)).text.includes(`/@${handle}/membership?invite=${invitedRow.inviteId}`));
    check("opening the invitation started nothing", (await MS(invitedRow.id)).status === "invited" && (await monthsOf(invitedRow.id)).length === 0);

    const noTick = await press(alice, inviteLink, "Join", { agreed: null });
    check("\"Join\" without the tick is refused, and says why", noTick.found && /tick the box/.test(noticeOf(noTick)) && (await MS(invitedRow.id)).status === "invited", noticeOf(noTick));
    const asStranger = await press(stranger, inviteLink, "Join", { agreed: "on" }, { drawn: invitationPage.text });
    check("the same form posted by someone else joins nobody", asStranger.found && (await MS(invitedRow.id)).status === "invited" && (await db.select().from(schema.memberships).where(eq(schema.memberships.customerId, stranger.id))).length === 0, `${asStranger.status} ${noticeOf(asStranger)}`);
    const joined = await press(alice, inviteLink, "Join", { agreed: "on" }, { drawn: invitationPage.text });
    const aliceId = invitedRow.id;
    const [month1] = await monthsOf(aliceId);
    check("\"Join\" with the tick leads to the card step, with one month to pay and its payment made ready by the action", joined.location === `/@${handle}/membership` && (await MS(aliceId)).status === "joining" && month1?.status === "to_pay" && Boolean(month1.stripePaymentIntentId), `${joined.status} ${joined.location} ${noticeOf(joined)}`);
    await press(alice, inviteLink, "Join", { agreed: "on" }, { drawn: invitationPage.text });
    check("the same form pressed a second time joins once: still one month and one agreement", (await monthsOf(aliceId)).length === 1 && (await db.select().from(schema.membershipAgreements).where(eq(schema.membershipAgreements.membershipId, aliceId))).length === 1);
    const cardStep = await page(`/@${handle}/membership`, alice);
    check("the card step shows the amount and hands the payment's secret to its member's form only", cardStep.status === 200 && cardStep.words.includes("$60.00 a month for 2 hours") && cardStep.text.includes("_secret_") && (await page(`/@${handle}/membership`, stranger)).status === 404, String(cardStep.status));
    const before = (await M(month1.id)).stripePaymentIntentId;
    await page(`/@${handle}/membership`, alice);
    check("reloading the card step makes no second payment and moves no deadline", (await M(month1.id)).stripePaymentIntentId === before && (await M(month1.id)).cardStepExpiresAt?.getTime() === month1.cardStepExpiresAt?.getTime() && (await monthsOf(aliceId)).length === 1);
    check("the address the card form asks answers only the member", (await send(`/api/memberships/${aliceId}/sync`, { json: { month: month1.id }, jar: stranger.jar })).status === 404 && (await send(`/api/memberships/${aliceId}/sync`, { json: { month: month1.id } })).status === 401);
    // Pretended: the card step's 30 minutes ran out a moment ago, and the helper has not been by yet.
    await db.update(months).set({ cardStepExpiresAt: new Date(Date.now() - MIN) }).where(eq(months.id, month1.id));
    const tooLate = await page(`/@${handle}/membership`, alice);
    const asked = await send(`/api/memberships/${aliceId}/sync`, { json: { month: month1.id }, jar: alice.jar });
    check(
      "a card step whose time ran out still opens for its own member: no secret, no claim about the payment, a \"Check again\" button, and the address that button asks answers her with the month as it stands",
      tooLate.status === 200 && tooLate.words.includes("The time for the card step is over. We are checking with the bank") && !tooLate.text.includes("_secret_") && tooLate.words.includes("Check again") && asked.status === 200 && asked.json?.status === "to_pay" && (await page(`/@${handle}/membership`, stranger)).status === 404,
      `${tooLate.status} ${JSON.stringify(asked.json)} ${tooLate.words.slice(0, 200)}`,
    );
    await db.update(months).set({ cardStepExpiresAt: month1.cardStepExpiresAt }).where(eq(months.id, month1.id));
    const paid = await payInBrowser(alice, aliceId, month1.id);
    check("with a test card entered, the app finds the hold at Stripe itself: the month is held, and she is a member", paid.status === 200 && paid.json?.status === "held" && (await MS(aliceId)).status === "active", JSON.stringify(paid.json));
    const usedLink = await page(inviteLink, alice);
    check("the invitation's link, now used, only leads its own member on to her membership, and shows nobody a \"Join\"", usedLink.location === `/memberships/${aliceId}` && (await page(inviteLink, stranger)).status === 404, `${usedLink.status} ${usedLink.location}`);

    // ----------------------------------------------------------------------
    console.log("\n4. Her membership page and receipt; nobody else can open them");
    const afterJoin = await page(`/@${handle}/membership`, alice);
    check("the joining page now leads on to her membership", afterJoin.location === `/memberships/${aliceId}`, afterJoin.location);
    const mine = await page(`/memberships/${aliceId}`, alice);
    check("her page shows the time, that the amount is held and not yet taken, and \"Cancel now\"", mine.status === 200 && mine.words.includes("2 hours left this month") && mine.words.includes("held on your card, not yet taken") && mine.words.includes("Cancel now, nothing is charged") && mine.words.includes("Month 1"), mine.words.slice(0, 300));
    check("the monthly receipt was emailed", Boolean(await emailTo(alice.email, "$60.00 for this month")));
    check("\"My account\" lists the membership", (await page("/account", alice)).text.includes(`/memberships/${aliceId}`));
    check(
      "a stranger, another host and her own host all get \"not found\" for her page, her \"Pay now\" page and her payment",
      (await Promise.all([stranger, otherHost, host].flatMap((who) => [page(`/memberships/${aliceId}`, who), page(`/memberships/${aliceId}/pay`, who), send(`/api/memberships/${aliceId}/sync`, { json: { month: month1.id }, jar: who.jar })]))).every((reply) => reply.status === 404),
    );
    check("the host sees her in the member list", (await page("/host", host)).words.includes(alice.name) && /\bMember( since \S+)? Manage membership\b/.test((await page(`/contacts/${alice.id}`, host)).words) && (await page("/contacts", host)).words.includes("· Member"));
    check("her page also offers \"Cancel within 14 days\", and says that it ends the membership for good and that the held amount is let go", formsOf(mine.text).some((f) => f.buttons.includes("Cancel within 14 days")) && mine.words.includes("ends your membership at once, for good") && mine.words.includes("is still only held on your card at that moment, it is let go and nothing is charged"), mine.words.slice(0, 300));

    // ----------------------------------------------------------------------
    console.log("\n4b. Another new member cancels within 14 days, with her own button (plans/46, part 3c)");
    const fay = await memberOf(host, "Fay");
    const fayPath = `/memberships/${fay.membershipId}`;
    const fayDrawn = (await page(fayPath, fay.person)).text;
    const notHers = await press(stranger, fayPath, "Cancel within 14 days", {}, { drawn: fayDrawn });
    check("her button posted by a stranger changes nothing", notHers.found && notHers.status >= 300 && notHers.status < 400 && (await MS(fay.membershipId)).status === "active", `${notHers.status} ${notHers.location}`);
    const wrongMonth = await press(fay.person, fayPath, "Cancel within 14 days", { month: month1.id });
    check("a form that names another month cancels nothing", wrongMonth.found && /has moved on since this page was opened/.test(noticeOf(wrongMonth)) && (await MS(fay.membershipId)).status === "active", noticeOf(wrongMonth));
    const fayCancelled = await press(fay.person, fayPath, "Cancel within 14 days");
    await helper();
    const fayAfter = await page(fayPath, fay.person);
    check("her own press ends it at once: the page says why, nothing was charged, and the button is gone", fayCancelled.found && /Your membership is cancelled and has ended/.test(noticeOf(fayCancelled)) && (await MS(fay.membershipId)).status === "ended" && (await M(fay.monthId)).status === "given_up" && fayAfter.words.includes("it was cancelled within 14 days of joining, as the member asked") && fayAfter.words.includes("Nothing was charged") && !formsOf(fayAfter.text).some((f) => f.buttons.includes("Cancel within 14 days")), `${noticeOf(fayCancelled)} | ${fayAfter.words.slice(0, 200)}`);
    check("she and the host are told by email", Boolean(await emailTo(fay.person.email, "has ended")) && Boolean(await emailTo(host.email, "Fay")));
    const fayAgain = await press(fay.person, fayPath, "Cancel within 14 days", {}, { drawn: fayDrawn });
    check("the same form pressed again is refused: it has already ended", fayAgain.found && /already ended/.test(noticeOf(fayAgain)), noticeOf(fayAgain));

    // ----------------------------------------------------------------------
    console.log("\n4c. A press that was in time and could not be finished: the button stays after the 14 days");
    // (Sign-ups are limited to 10 an hour, and with Gus this journey has eleven. The counters are test data here,
    // emptied when the script starts and again when it ends.)
    await db.delete(schema.rateLimit);
    const gus = await memberOf(host, "Gus");
    const gusPath = `/memberships/${gus.membershipId}`;
    // Day 20 of his membership: the moment the bank said yes is moved back 20 days.
    await db.update(months).set({ authorisedAt: new Date(Date.now() - 20 * DAY) }).where(eq(months.id, gus.monthId));
    const gusLate = await page(gusPath, gus.person);
    check("on day 20 his page offers no \"Cancel within 14 days\"", gusLate.status === 200 && !formsOf(gusLate.text).some((f) => f.buttons.includes("Cancel within 14 days")) && !/data-fourteen-on-record/.test(gusLate.text));
    // His press of day 10, as the library writes it down when it passed every rule and could not be finished
    // (scripts/member-calls-check.ts plays that with a real press and a call the database will not cancel).
    const gusAsked = new Date(Date.now() - 10 * DAY);
    const gusDay = gusAsked.toISOString().slice(0, 10);
    await db.update(schema.memberships).set({ fourteenAskedAt: gusAsked, fourteenMonthId: gus.monthId }).where(eq(schema.memberships.id, gus.membershipId));
    const gusOpen = await page(gusPath, gus.person);
    check("with his press of day 10 on record, the button is there on day 20, and the page says it is on record and from which day", formsOf(gusOpen.text).some((f) => f.buttons.includes("Cancel within 14 days")) && gusOpen.words.includes(`You pressed "Cancel within 14 days" on ${gusDay} (UTC), in time, and it could not be finished yet.`) && gusOpen.words.includes("It is on record, so the 14 days cannot run out on it") && gusOpen.words.includes("ends your membership at once, for good"), gusOpen.words.slice(0, 400));
    const early = await founderSignedIn();
    const earlyPage = await page("/admin/memberships", early);
    if (!early.setUp) {
      console.log("   SKIPPED the founder's view of it: the test admin's login is not set up (npx tsx scripts/secure-test-admin.ts).");
    } else {
      check("the founder's page opens for the signed-in founder", earlyPage.status === 200, earlyPage.status);
      const gusForm = formsOf(earlyPage.text).find((f) => f.buttons.includes("Cancel this membership within the 14 days") && f.fields.some(([name, value]) => name === "membership" && value === gus.membershipId));
      check("the founder's page lists it under \"Cancelled within 14 days, not finished\", and his membership's form has the day filled in", earlyPage.words.includes("Cancelled within 14 days, not finished") && earlyPage.words.includes(`${gus.person.name} with ${host.name}: the member pressed their own button on ${gusDay}`) && earlyPage.words.includes("The helper is finishing it.") && gusForm !== undefined && gusForm.fields.some(([name, value]) => name === "day" && value === gusDay), `${JSON.stringify(gusForm?.fields)} ${earlyPage.words.match(/Cancelled within 14 days, not finished.{0,500}/)?.[0] ?? "(no such list)"}`);
      await send("/api/auth/sign-out", { json: {}, jar: early.jar });
    }
    // A rule that stops it for now (a payment with a problem): no button, but the page still says it is on record.
    await db.update(months).set({ problem: "Stripe took $20.00 of $60.00." }).where(eq(months.id, gus.monthId));
    const gusBlocked = await page(gusPath, gus.person);
    check("while a payment problem stops it, his page has no such button, and still says the request is on record and what stops it", gusBlocked.status === 200 && !formsOf(gusBlocked.text).some((f) => f.buttons.includes("Cancel within 14 days")) && /data-fourteen-on-record/.test(gusBlocked.text) && gusBlocked.words.includes(`You pressed "Cancel within 14 days" on ${gusDay} (UTC), in time, and it could not be finished yet.`) && gusBlocked.words.includes("It cannot be finished while there is a problem with this month's payment"), gusBlocked.words.slice(0, 400));
    await db.update(months).set({ problem: null }).where(eq(months.id, gus.monthId));
    const gusCancelled = await press(gus.person, gusPath, "Cancel within 14 days");
    await helper();
    const gusAfter = await page(gusPath, gus.person);
    check("his press on day 20 ends it, because the first one was in time; afterwards the button is gone", gusCancelled.found && /Your membership is cancelled and has ended/.test(noticeOf(gusCancelled)) && (await MS(gus.membershipId)).status === "ended" && (await MS(gus.membershipId)).endedBy === gus.person.id && gusAfter.words.includes("it was cancelled within 14 days of joining, as the member asked") && !formsOf(gusAfter.text).some((f) => f.buttons.includes("Cancel within 14 days")), `${noticeOf(gusCancelled)} | ${gusAfter.words.slice(0, 200)}`);

    // ----------------------------------------------------------------------
    console.log("\n5. She books a time that is for members only");
    const view = await memberBookingView(alice.id, host.id, new Date());
    const memberOnly = view ? (await memberOpenTimes(view, 30, new Date())).find((time) => time.membersOnly) : undefined;
    check("there is an open time for members only", Boolean(memberOnly));
    let callId = "";
    if (memberOnly) {
      const bookPath = `/@${handle}/book?as=member&length=30&start=${encodeURIComponent(memberOnly.startsAt.toISOString())}`;
      const summary = await page(bookPath, alice);
      check("the summary says what it uses of her membership", summary.status === 200 && summary.words.includes("Uses 30 minutes of your membership"), String(summary.status));
      check("a stranger cannot open a members-only time", !(await page(bookPath, stranger)).words.includes("Uses 30 minutes of your membership"));
      const booked = await press(alice, bookPath, "Book");
      const [booking] = await db.select().from(schema.bookings).where(and(eq(schema.bookings.customerId, alice.id), eq(schema.bookings.source, "member")));
      callId = booking?.callId ?? "";
      check("\"Book\" books the call at once, and this first booking takes the month's money", booked.location.startsWith("/bookings/") && Boolean(callId) && (await M(month1.id)).status === "running" && (await M(month1.id)).setAsideCents === 1500, `${booked.location} ${noticeOf(booked)}`);
      const now1 = await page(`/memberships/${aliceId}`, alice);
      check("her page now shows 1 hour 30 minutes left, the month as paid, and no \"Cancel now\"", now1.words.includes("1 hour 30 minutes left this month") && now1.words.includes("$60.00 paid") && !now1.words.includes("Cancel now, nothing is charged"));
    }

    // ----------------------------------------------------------------------
    console.log("\n6. The call, and the page after it");
    if (callId) {
      // Pretended: the call ended 20 minutes ago and both were in it the whole time.
      const endsAt = new Date(Math.floor((Date.now() - 20 * MIN) / 1000) * 1000);
      const startsAt = new Date(endsAt.getTime() - 30 * MIN);
      const [booking] = await db.select().from(schema.bookings).where(eq(schema.bookings.callId, callId));
      await db.delete(schema.busyEntries).where(eq(schema.busyEntries.bookingId, booking.id));
      await db.update(schema.bookings).set({ startsAt, endsAt }).where(eq(schema.bookings.id, booking.id));
      await db.update(schema.payments).set({ coversFrom: startsAt, coversUntil: endsAt }).where(eq(schema.payments.callId, callId));
      const [call] = await db.update(schema.calls).set({ startsAt, endsAt, closedAt: new Date(endsAt.getTime() + MIN) }).where(eq(schema.calls.id, callId)).returning();
      for (const identity of [call.hostId, call.customerId]) {
        const row = (type: string, providerTime: Date) => ({ provider: "livekit", providerEventId: `EV_${randomUUID()}`, callId, type, roomSessionId: `RM_mjourney_${RUN}`, participantIdentity: identity, participantSessionId: `PA_${identity.slice(-6)}_${RUN}`, providerTime, payload: "{}" });
        await db.insert(schema.attendanceEvents).values([row("participant_joined", startsAt), row("participant_left", endsAt)]);
      }
      await settleFinishedCalls(new Date());
      const results = await page(`/calls/${callId}/results`, alice);
      check("the page after the call opens for her and speaks of her membership time, not of a card", results.status === 200 && /membership/i.test(results.words), String(results.status));
      await settleFinishedCalls(new Date(startsAt.getTime() + 24 * 60 * MIN + 3 * MIN));
      check("a day later the 30 minutes are used, and the six places still add up to what she paid", (await M(month1.id)).usedCents === 1500 && (await M(month1.id)).setAsideCents === 0 && (await M(month1.id)).freeCents === 4500, JSON.stringify(await M(month1.id)).slice(0, 300));
    }

    // ----------------------------------------------------------------------
    console.log("\n7. The reminder, cancelling and \"Keep my membership\"");
    const ends1 = (await M(month1.id)).endsAt!;
    check("more than three days before the month ends, no reminder is written", (await writeMembershipReminders(new Date(ends1.getTime() - 4 * DAY))) === 0 && !(await emailTo(alice.email, "renews soon", 1)));
    await writeMembershipReminders(new Date(ends1.getTime() - 2 * DAY));
    const reminder = await emailTo(alice.email, "renews soon");
    check("inside the three days she gets one reminder: the time left, the next payment and how to cancel", Boolean(reminder) && reminder!.body.includes("As this is written you have 1 hour 30 minutes left") && reminder!.body.includes("Your next payment: $60.00 for 2 hours") && reminder!.body.includes(`/memberships/${aliceId}`) && !/unsubscribe/i.test(reminder!.body), reminder?.body);
    await writeMembershipReminders(new Date(ends1.getTime() - DAY));
    check("it is written once, and ends with the month", (await emailTo(alice.email, "renews soon"))?.count === 1 && (await db.select().from(schema.emailOutbox).where(eq(schema.emailOutbox.dedupeKey, `month-reminder:${month1.id}`)))[0]?.expiresAt?.getTime() === ends1.getTime());
    check("while nothing changed, the reminder is still true when its turn to be sent comes", (await membershipReminderProblem(month1.id, reminder!)) === null);
    // The facts are kept beside the email (plans/171, part 5): the question is answered by them, not by its words.
    check("the reminder keeps what it says as facts: a renewal, $60.00, 2 hours", reminder!.facts === JSON.stringify({ kind: "renewal", totalCents: 6000, minutes: 120, goesBack: false }), reminder!.facts);
    check("the same reminder in other words (as a translated one would be) is still true: no word of it is read", (await membershipReminderProblem(month1.id, { subject: "Deine Mitgliedschaft verlängert sich bald", body: "Andere Worte.", facts: reminder!.facts })) === null);
    check("a reminder from before the facts were kept (it has none) is still asked by its English words, and is true", (await membershipReminderProblem(month1.id, { ...reminder!, facts: null })) === null);

    const cancelPage = await page(`/memberships/${aliceId}`, alice);
    check("before she confirms, the page says what cancelling gives up", cancelPage.words.includes("If you cancel and come back later, you get ") && cancelPage.words.includes("'s membership rate at that time."));
    const cancelled = await press(alice, `/memberships/${aliceId}`, "Cancel at the end of the month");
    const afterCancel = await page(`/memberships/${aliceId}`, alice);
    check("\"Cancel at the end of the month\" stops the renewal: the page says when it ends, and offers \"Keep my membership\"", cancelled.found && (await MS(aliceId)).memberStoppedAt !== null && afterCancel.words.includes("You cancelled.") && afterCancel.words.includes("Keep my membership") && afterCancel.words.includes("It does not renew"), noticeOf(cancelled));
    check("a reminder that promised a renewal is no longer true", (await membershipReminderProblem(month1.id, reminder!)) !== null);
    check("and one from before the facts were kept is no longer true either", (await membershipReminderProblem(month1.id, { ...reminder!, facts: null })) === "the membership changed after this reminder was written");
    // The sender's own turn, with a pretend sending service: everything else to her goes out, the reminder is dropped.
    await deliverEmails(new Date(), async () => ({ ok: true, providerId: `mjourney-${randomUUID()}` }), { toLike: alice.email });
    const [dropped] = await db.select().from(schema.emailOutbox).where(eq(schema.emailOutbox.dedupeKey, `month-reminder:${month1.id}`));
    check("so when its turn to be sent comes it is dropped, while her other emails go out", dropped?.status === "failed" && /no longer wanted/.test(dropped.lastError ?? "") && (await db.select().from(schema.emailOutbox).where(and(eq(schema.emailOutbox.to, alice.email), eq(schema.emailOutbox.status, "sent")))).length > 0, `${dropped?.status} ${dropped?.lastError}`);
    check("the host is told, and sees that it does not renew", Boolean(await emailTo(host.email, "has cancelled their membership")) && (await page("/host", host)).words.includes("They cancelled: their membership is paused when this month ends."));
    const kept = await press(alice, `/memberships/${aliceId}`, "Keep my membership");
    const afterKeep = await page(`/memberships/${aliceId}`, alice);
    check("\"Keep my membership\" brings the renewal back and charges nothing; the page shows the next payment", kept.found && (await MS(aliceId)).memberStoppedAt === null && afterKeep.words.includes("My next payment") && /My next payment\s*\$60\.00 on /.test(afterKeep.words) && (await monthsOf(aliceId)).length === 1, noticeOf(kept));

    // ----------------------------------------------------------------------
    console.log("\n8. The renewal, and \"Cancel now\" in the new month");
    // (Closing the month writes the next one and tries the saved card. The helper is not run at that pretended moment: 30 days on, it would also take the money that is only held.)
    await closeMonth(month1.id, ends1);
    const month2 = (await monthsOf(aliceId))[1];
    check("when the month ends, the next one is written and held on her saved card", month2?.status === "held" && (await MS(aliceId)).currentMonthId === month2.id && (await M(month1.id)).expiredCents === 4500, `${month2?.status}`);
    const renewed = await page(`/memberships/${aliceId}`, alice);
    check("her page shows both receipts, what expired, and offers \"Cancel now\" again", renewed.words.includes("Month 2") && renewed.words.includes("Month 1") && renewed.words.includes("Expired: $45.00") && renewed.words.includes("Cancel now, nothing is charged"));
    const oldMonth = await press(alice, `/memberships/${aliceId}`, "Cancel now, nothing is charged", { month: month1.id });
    check("a \"Cancel now\" form that names an earlier month cancels nothing", oldMonth.found && /moved on to another month/.test(noticeOf(oldMonth)) && (await MS(aliceId)).status === "active" && (await M(month2.id)).status === "held", noticeOf(oldMonth));
    const cancelNow = await press(alice, `/memberships/${aliceId}`, "Cancel now, nothing is charged");
    const paused = await page(`/memberships/${aliceId}`, alice);
    check("\"Cancel now\" pauses her today and charges nothing for the new month", cancelNow.found && (await MS(aliceId)).status === "paused" && (await M(month2.id)).status === "given_up" && paused.words.includes("Paused, because you cancelled it") && paused.words.includes("Nothing was charged") && paused.words.includes("Resume membership"), noticeOf(cancelNow));
    check("the hold at Stripe is let go", (await stripe().paymentIntents.retrieve((await M(month2.id)).stripePaymentIntentId!)).status === "canceled");

    // ----------------------------------------------------------------------
    console.log("\n9. A member whose renewal fails, and \"Pay now\"");
    const bob = await memberOf(host, "Bob");
    check("a second member joined", (await MS(bob.membershipId)).status === "active" && (await M(bob.monthId)).status === "held");
    // Pretended: the card he saved stops working (one of Stripe's test cards that can be saved but not charged).
    const bobCustomer = await stripeCustomerFor(bob.person);
    const failing = await stripe().paymentMethods.attach("pm_card_chargeCustomerFail", { customer: bobCustomer });
    await db.update(schema.membershipCards).set({ retiredAt: new Date() }).where(and(eq(schema.membershipCards.membershipId, bob.membershipId), sql`${schema.membershipCards.retiredAt} is null`));
    await db.insert(schema.membershipCards).values({ membershipId: bob.membershipId, stripePaymentMethodId: failing.id, savedAt: new Date() });
    await C.takeNow(bob.monthId, new Date());
    const bobEnds = (await M(bob.monthId)).endsAt!;
    // He has switched reminder emails off. This one is the notice of a payment, so it is sent all the same.
    await db.update(schema.user).set({ reminderEmails: false }).where(eq(schema.user.id, bob.person.id));
    await writeMembershipReminders(new Date(bobEnds.getTime() - 2 * DAY));
    await deliverEmails(new Date(), async () => ({ ok: true, providerId: `mjourney-${randomUUID()}` }), { toLike: bob.person.email });
    const [bobReminder] = await db.select().from(schema.emailOutbox).where(eq(schema.emailOutbox.dedupeKey, `month-reminder:${bob.monthId}`));
    check("a member who switched reminder emails off still gets the reminder before a payment", bobReminder?.status === "sent" && bobReminder.body.includes("Your next payment: $60.00"), `${bobReminder?.status} ${bobReminder?.lastError}`);
    await closeMonth(bob.monthId, bobEnds);
    const bobMonth2 = (await monthsOf(bob.membershipId))[1];
    check("his renewal fails: he is not a paying member, and is told by email with the link to pay", (await MS(bob.membershipId)).status === "unpaid" && bobMonth2?.status === "to_pay" && Boolean((await emailTo(bob.person.email, "did not go through"))?.body.includes(`/memberships/${bob.membershipId}/pay`)), (await MS(bob.membershipId)).status);
    const unpaid = await page(`/memberships/${bob.membershipId}`, bob.person);
    check("his page says so, that he has no member time, until when, and offers \"Pay now\"", unpaid.words.includes("Your monthly payment did not go through.") && unpaid.words.includes("Pay now: $60.00") && unpaid.words.includes("your membership is paused") && !unpaid.words.includes("left this month"));
    check("he cannot book as a member meanwhile", (await memberBookingView(bob.person.id, host.id, new Date())) === null);
    const intentsOfBob = async () => (await stripe().paymentIntents.list({ customer: bobCustomer, limit: 100 })).data.length;
    const beforeOpening = { month: JSON.stringify(await M(bobMonth2.id)), intents: await intentsOfBob() };
    const payPage = await page(`/memberships/${bob.membershipId}/pay`, bob.person);
    check(
      "the \"Pay now\" page shows the amount and a button; opening it hands out no secret, writes nothing to the month, and makes no payment at Stripe",
      payPage.status === 200 && payPage.words.includes("$60.00 for 2 hours") && formsOf(payPage.text).some((f) => f.buttons.includes("Pay now")) && !payPage.text.includes("_secret_") && JSON.stringify(await M(bobMonth2.id)) === beforeOpening.month && (await intentsOfBob()) === beforeOpening.intents,
      String(payPage.status),
    );
    const otherMonth = await press(bob.person, `/memberships/${bob.membershipId}/pay`, "Pay now", { month: bob.monthId });
    check("a \"Pay now\" form that names another month than the one to pay starts nothing", otherMonth.found && /moved on since this page was opened/.test(noticeOf(otherMonth)) && JSON.stringify(await M(bobMonth2.id)) === beforeOpening.month, noticeOf(otherMonth));
    const payNow = await press(bob.person, `/memberships/${bob.membershipId}/pay`, "Pay now");
    const cardPage = await page(`/memberships/${bob.membershipId}/pay`, bob.person);
    check("\"Pay now\" makes the payment ready, and the page then shows the card form for the same payment", payNow.found && payNow.location.startsWith(`/memberships/${bob.membershipId}/pay`) && cardPage.text.includes("_secret_") && (await M(bobMonth2.id)).stripePaymentIntentId === bobMonth2.stripePaymentIntentId, `${payNow.location}`);
    // (plans/66-approve-the-membership-month.md. A card that only waits for approval is played in scripts/membership-check.ts and scripts/app-membership-check.ts.)
    check("his saved card was refused outright, so it is not offered for approval, and nothing of it is on the page", !cardPage.text.includes("Approve with my bank") && !cardPage.text.includes(failing.id));
    const bobPaid = await payInBrowser(bob.person, bob.membershipId, bobMonth2.id);
    const backToPage = await page(`/memberships/${bob.membershipId}/pay`, bob.person);
    check("with a working card the month is held, he is a member again, and the page leads back to his membership", bobPaid.json?.status === "held" && (await MS(bob.membershipId)).status === "active" && backToPage.location.split("?")[0] === `/memberships/${bob.membershipId}`, `${JSON.stringify(bobPaid.json)} ${backToPage.location}`);

    // ----------------------------------------------------------------------
    console.log("\n10. The host lowers her price; a paused member resumes on the membership as it is now");
    const resumeOld = await page(`/@${handle}/membership`, alice);
    check("a paused member's resume page shows the membership as it is now, with the sentences and the tick box", resumeOld.status === 200 && resumeOld.words.includes("$60.00 a month for 2 hours of talk time with ") && formsOf(resumeOld.text).some((f) => f.buttons.includes("Resume membership")));
    await writeMembershipReminders(new Date((await M(bobMonth2.id)).endsAt!.getTime() - 2 * DAY));
    const [bobSecond] = await db.select().from(schema.emailOutbox).where(eq(schema.emailOutbox.dedupeKey, `month-reminder:${bobMonth2.id}`));
    check("a reminder for his second month is waiting, and says $60.00", Boolean(bobSecond?.body.includes("Your next payment: $60.00 for 2 hours")) && (await membershipReminderProblem(bobMonth2.id, bobSecond)) === null);
    await db.update(schema.hostProfiles).set({ displayName: "Renamed Host" }).where(eq(schema.hostProfiles.userId, host.id));
    const renamed = await membershipReminderProblem(bobMonth2.id, bobSecond);
    await db.update(schema.hostProfiles).set({ displayName: hostName }).where(eq(schema.hostProfiles.userId, host.id));
    check("a host who changes her name does not lose her member the reminder: what it says about the payment is unchanged", renamed === null, renamed);
    const lower = await page("/host?at=membership&memberPrice=24.00&memberMinutes=120&step=ask-on", host);
    check("before she saves a lower price, the host is shown who pays less and what it costs her", lower.words.includes("1 member pays $30.00 per hour now") && lower.words.includes("Together they will pay $12.00 less a month"), lower.words.slice(0, 600));
    const lowered = await press(host, "/host?at=membership&memberPrice=24.00&memberMinutes=120&step=ask-on", "Save this change");
    check("she saves it", lowered.found && (await db.select().from(schema.membershipOffers).where(eq(schema.membershipOffers.hostId, host.id)))[0].pricePer15Cents === 600, noticeOf(lowered));
    const bobAfter = await page(`/memberships/${bob.membershipId}`, bob.person);
    check("the member who was paying more pays the lower price from his next month, and is told", (await MS(bob.membershipId)).ownPricePer15Cents === 600 && /My next payment\s*\$48\.00 on /.test(bobAfter.words) && Boolean(await emailTo(bob.person.email, "will cost less")), bobAfter.words.match(/My next payment[^.]*\./)?.[0]);
    check("the waiting reminder that still says $60.00 is no longer true, and would be dropped", /no longer so/.test((await membershipReminderProblem(bobMonth2.id, bobSecond)) ?? "") && /no longer so/.test((await membershipReminderProblem(bobMonth2.id, { ...bobSecond, facts: null })) ?? ""));
    const stale = await press(alice, `/@${handle}/membership`, "Resume membership", { agreed: "on" }, { drawn: resumeOld.text });
    check("a resume form drawn before the change is refused: nobody agrees to terms they did not see", stale.found && /changed the membership while this page was open/.test(noticeOf(stale)) && (await MS(aliceId)).status === "paused", noticeOf(stale));
    const resumeNew = await page(`/@${handle}/membership`, alice);
    check("the page now shows the new terms", resumeNew.words.includes("$48.00 a month for 2 hours of talk time with "));
    const resumed = await press(alice, `/@${handle}/membership`, "Resume membership", { agreed: "on" });
    const month3 = (await monthsOf(aliceId))[2];
    check("\"Resume membership\" leads to the card step for a new month at the new price", resumed.location === `/@${handle}/membership` && (await MS(aliceId)).status === "joining" && month3?.totalCents === 4800 && Boolean(month3.stripePaymentIntentId), `${resumed.location} ${noticeOf(resumed)}`);
    const resumePaid = await payInBrowser(alice, aliceId, month3.id);
    check("with her card entered she is a member again, at $6.00 per 15 minutes", resumePaid.json?.status === "held" && (await MS(aliceId)).status === "active" && (await MS(aliceId)).ownPricePer15Cents === 600);

    // ----------------------------------------------------------------------
    console.log("\n11. The host cuts her hours and chooses for each member; one accepts less time, one says no");
    const carol = await memberOf(host, "Carol");
    const dave = await memberOf(host, "Dave");
    const erin = await memberOf(host, "Erin");
    const frank = await signUp("Frank");
    await talked(host, frank);
    await press(host, `/contacts/${frank.id}`, `Invite ${frank.name} to my membership`);
    const frankOld = (await emailTo(frank.email, "personally invited you to become a member"))?.link ?? "";
    check("a sixth person has an open invitation", (await page(frankOld, frank)).status === 200 && (await membershipOf(frank, host))?.status === "invited");
    const mondayThere = async () => (await db.select().from(schema.weeklyHours).where(eq(schema.weeklyHours.id, monday.id))).length === 1;
    const removal = await hoursSave(host.id, { remove: [monday.id] });
    check("removing her Monday hours does not save: she is shown the step where she chooses for her members", removal.ask !== null && (await mondayThere()), removal.said);
    const cut = removal.ask!;
    // The step's own words, as the page and the app are both sent them.
    const step = await cutAnswer(host.id, "", cut);
    const stepWords = [...step.lines, ...step.members.map((member) => `${member.words} ${member.less?.label ?? ""}`)].join(" ");
    check("the step says what her members need and what she would offer, and lists every member with the three choices", stepWords.includes("Your members need 10 hours a month. Your new hours give 4 hours.") && [alice, bob.person, carol.person, dave.person, erin.person].every((p) => stepWords.includes(p.name)) && stepWords.includes("Offer less time"), stepWords.slice(0, 500));
    check("and it names the open invitation that would be taken back", stepWords.includes(`1 open invitation no longer fits and would be taken back: ${frank.name}.`));
    const notHerHours = await hoursSave(otherHost.id, { remove: [monday.id] });
    check("another host who sends the same change is refused: the hours are not hers, and she is shown nothing", notHerHours.ask === null && notHerHours.said !== "saved" && (await mondayThere()), notHerHours.said);
    const everyone = [aliceId, bob.membershipId, carol.membershipId, dave.membershipId, erin.membershipId];
    const tooMany = await hoursSave(host.id, { remove: [monday.id] }, { mark: cut.mark, members: everyone.map((membershipId) => ({ membershipId, choice: "keep" as const })) });
    check("keeping everyone does not fit, so nothing is saved and she is told", /need 10 hours a month/.test(tooMany.said) && (await mondayThere()), tooMany.said);
    const choices = {
      mark: cut.mark,
      members: [
        { membershipId: aliceId, choice: "keep" as const },
        { membershipId: bob.membershipId, choice: "pause" as const },
        { membershipId: carol.membershipId, choice: "less" as const, minutes: 60 },
        { membershipId: dave.membershipId, choice: "less" as const, minutes: 60 },
        { membershipId: erin.membershipId, choice: "pause" as const },
      ],
    };
    const cutSaved = await hoursSave(host.id, { remove: [monday.id] }, choices);
    check("with one kept, two offered an hour and two paused, the hours and the choices are saved together", cutSaved.said === "saved" && !(await mondayThere()) && (await MS(carol.membershipId)).offeredMinutes === 60 && (await MS(bob.membershipId)).hostStoppedAt !== null && (await MS(aliceId)).hostStoppedAt === null, cutSaved.said);
    const again = await hoursSave(host.id, { remove: [monday.id] }, choices);
    check("the same set sent a second time changes nothing more", (await MS(carol.membershipId)).offeredMinutes === 60 && again.said !== "saved", again.said);

    const frankGone = await page(frankOld, frank);
    check("the invitation that no longer fits was taken back: its link says so, and offers no \"Join\"", (await membershipOf(frank, host))?.status !== "invited" && frankGone.words.includes("This invitation is no longer open") && frankGone.words.includes("The host took it back.") && !formsOf(frankGone.text).some((f) => f.buttons.includes("Join")), `${frankGone.status} ${frankGone.words.slice(0, 200)}`);
    const offerMail = await emailTo(carol.person.email, "offers you less time");
    const carolOffer = (await MS(carol.membershipId)).offerId!;
    check("a member who was offered less time gets an email whose link opens the offer on her page", Boolean(offerMail?.link.startsWith(`/memberships/${carol.membershipId}?offer=${carolOffer}`)), offerMail?.link);
    const offerPage = await page(offerMail?.link ?? `/memberships/${carol.membershipId}`, carol.person);
    check("her page shows the offer with its numbers and both buttons", offerPage.words.includes("1 hour a month for $24.00, instead of 2 hours for $48.00, from your next month. This month does not change.") && offerPage.words.includes("Accept 1 hour a month") && offerPage.words.includes("No thanks"), offerPage.words.match(/offers you less time[^.]*\.[^.]*\./)?.[0]);
    const accepted = await press(carol.person, `/memberships/${carol.membershipId}`, "Accept 1 hour a month");
    check("she accepts: from her next month she has 1 hour for $24.00, and nothing is charged today", accepted.found && (await MS(carol.membershipId)).ownMinutes === 60 && (await MS(carol.membershipId)).offerId === null && /My next payment\s*\$24\.00 on /.test((await page(`/memberships/${carol.membershipId}`, carol.person)).words) && (await monthsOf(carol.membershipId)).length === 1, noticeOf(accepted));
    check("the link of the answered offer now says it is no longer open", (await page(`/memberships/${carol.membershipId}?offer=${carolOffer}`, carol.person)).words.includes("is no longer open"));
    const daveDrawn = await page(`/memberships/${dave.membershipId}`, dave.person);
    const declined = await press(dave.person, `/memberships/${dave.membershipId}`, "No thanks");
    const davePage = await page(`/memberships/${dave.membershipId}`, dave.person);
    check("another says \"No thanks\": he keeps his month and is set to pause when it ends", declined.found && (await MS(dave.membershipId)).pausedReason === "offer" && davePage.words.includes("You said \"No thanks\" to the smaller time") && !davePage.words.includes("Keep my membership"), noticeOf(declined));
    const late = await press(dave.person, `/memberships/${dave.membershipId}`, /^Accept/, {}, { drawn: daveDrawn.text });
    check("his old \"Accept\" button no longer works", late.found && /no longer open/.test(noticeOf(late)) && (await MS(dave.membershipId)).ownMinutes === 120, noticeOf(late));
    const list = await page("/host", host);
    check("the host's list shows each of them as they stand, and gives her no \"Undo\" for the \"No thanks\"", list.words.includes("They said \"No thanks\" to the smaller time you offered. That stands") && list.words.includes("You chose \"Pause after this month\".") && formsOf(list.text).filter((f) => f.buttons.includes("Undo")).every((f) => !f.fields.some(([, value]) => value === dave.membershipId)));
    check("a member she paused is told on his page that only she can take it back", (await page(`/memberships/${bob.membershipId}`, bob.person)).words.includes(`${hostName} has paused your membership after this month.`));

    // ----------------------------------------------------------------------
    console.log("\n12. The host ends a membership");
    const forErin = (form: Form) => form.fields.some(([name, value]) => name === "membershipId" && value === erin.membershipId);
    const unsure = await press(host, "/host", "End membership", { sure: null }, { where: forErin });
    check("\"End membership\" without the \"yes\" of its question ends nothing", unsure.found && (await MS(erin.membershipId)).status === "active", noticeOf(unsure));
    // The question's box for a few words to her (plans/196): one the word filter of messages refuses ends nothing.
    const rudeEnd = await press(host, "/host", "End membership", { sure: "1", message: "you are a whore" }, { where: forErin });
    check("a message with a word that is not allowed ends nothing, and says so", rudeEnd.found && /The membership was not ended\. Your message has words/.test(noticeOf(rudeEnd)) && (await MS(erin.membershipId)).status === "active", noticeOf(rudeEnd));
    const ended = await press(host, "/host", "End membership", { sure: "1", message: "Erin, thank you for these weeks." }, { where: forErin });
    await helper();
    const erinPage = await page(`/memberships/${erin.membershipId}`, erin.person);
    check("with the \"yes\" it ends at once: her page says \"Ended.\" with what the host wrote and no reason, offers no way back, and shows that nothing was charged for the month that was only held", ended.found && (await MS(erin.membershipId)).status === "ended" && erinPage.words.includes("Ended.") && !erinPage.words.includes("the host ended it") && erinPage.words.includes("\u201cErin, thank you for these weeks.\u201d") && !erinPage.words.includes("Resume membership") && !erinPage.words.includes("Keep my membership") && erinPage.words.includes("Nothing was charged"), noticeOf(ended));
    check("the ended member no longer reaches the joining page, and is no member on the host's page", (await page(`/@${handle}/membership`, erin.person)).status === 404 && !(await page(`/@${handle}`, erin.person)).words.includes("My membership"));
    const asOther = await press(carol.person, "/host", "End membership", { sure: "1" }, { drawn: list.text, where: (form) => form.fields.some(([name, value]) => name === "membershipId" && value === aliceId) });
    check("a host's button posted by someone else is refused, and ends nobody's membership", asOther.found && asOther.status >= 300 && asOther.status < 400 && noticeOf(asOther) !== "" && !/has ended/.test(noticeOf(asOther)) && (await MS(aliceId)).status === "active", `${asOther.found} ${asOther.status} ${noticeOf(asOther)}`);

    // Pretended: Carol's month ended a minute ago, and the helper has not been by yet to start the next one.
    await db.update(months).set({ endsAt: new Date(Date.now() - MIN) }).where(eq(months.id, carol.monthId));
    const between = await page(`/memberships/${carol.membershipId}`, carol.person);
    check("in the moment between a month's end and the next one, her page says so and still offers to cancel", between.words.includes("Your month has ended.") && between.words.includes("Your next month is being started.") && formsOf(between.text).some((f) => f.buttons.includes("Cancel membership")), between.words.slice(0, 300));
    const lastMoment = await press(carol.person, `/memberships/${carol.membershipId}`, "Cancel membership");
    check("cancelling in that moment stops the next month: the page then says she is being paused, and no new month is charged", lastMoment.found && (await MS(carol.membershipId)).memberStoppedAt !== null && (await page(`/memberships/${carol.membershipId}`, carol.person)).words.includes("Your membership is being paused, and no new month is charged."), noticeOf(lastMoment));

    // ----------------------------------------------------------------------
    console.log("\n13. The founder's page");
    const admin = await founderSignedIn();
    check("the founder's page is \"not found\" for a host and for a member", (await page("/admin/memberships", host)).status === 404 && (await page("/admin/memberships", alice)).status === 404);
    const founder = await page("/admin/memberships", admin);
    if (!admin.setUp) {
      console.log("   SKIPPED the founder's own view: the test admin's login is not set up (npx tsx scripts/secure-test-admin.ts).");
    } else {
      check("the founder's page opens for the signed-in founder", founder.status === 200, founder.status);
      check("the founder sees every membership of this journey with where it stands, and each month's six places", [alice, bob.person, carol.person, dave.person, erin.person].every((p) => founder.words.includes(`${p.name} with ${host.name}`)) && founder.words.includes("Ended: the host ended it.") && founder.words.includes("Set aside") && founder.words.includes("The host paused it after this month.") && !founder.words.includes("THE PLACES DO NOT ADD UP"), founder.words.slice(0, 400));
      // The one thing the page changes: a new membership cancelled within 14 days, for a member who wrote to us (plans/46, part 3c).
      const founderForms = formsOf(founder.text);
      const fourteen = founderForms.filter((f) => f.buttons.includes("Cancel this membership within the 14 days"));
      check("the page has nothing to press but the 14-day form of a new membership (and \"Settled by hand\" for a request that ran out of its month), and each such form asks for the day", founderForms.every((f) => fourteen.includes(f) || f.buttons.every((b) => /log out/i.test(b) || b === "Settled by hand" || b === "Search")) && fourteen.every((f) => f.fields.some(([name]) => name === "membership") && f.fields.some(([name]) => name === "day")) && (fourteen.length === 0 || founder.words.includes(`request reached ${APP_NAME}`)), JSON.stringify(founderForms.map((f) => f.buttons)));
      // Dave joined in this journey and is in his first month: his membership must have the form, with its three fields.
      const daveForm = fourteen.find((f) => f.fields.some(([name, value]) => name === "membership" && value === dave.membershipId));
      check("a new membership in its first month (Dave's) has the founder's 14-day form, with the membership, its month and the day", daveForm !== undefined && daveForm.fields.some(([name, value]) => name === "month" && value === dave.monthId) && /name="day"/.test(founder.text), JSON.stringify(fourteen.map((f) => f.fields)));
      if (daveForm) {
        // The founder's real form, posted: with another month's id, and with a day that cannot be. Neither changes anything.
        const itsMembership = dave.membershipId;
        const sameForm = (form: Form) => form.fields.some(([name, value]) => name === "membership" && value === itsMembership);
        const staleMonth = await press(admin, "/admin/memberships", "Cancel this membership within the 14 days", { month: randomUUID(), day: new Date().toISOString().slice(0, 10) }, { where: sameForm });
        const tomorrow = await press(admin, "/admin/memberships", "Cancel this membership within the 14 days", { day: new Date(Date.now() + DAY).toISOString().slice(0, 10) }, { where: sameForm });
        check("the founder's form, posted for another month or with a day in the future, is refused and changes nothing", staleMonth.found && /has moved on since this page was opened/.test(noticeOf(staleMonth)) && tomorrow.found && /cannot be later than today/.test(noticeOf(tomorrow)) && (await MS(itsMembership)).status !== "ended", `${noticeOf(staleMonth)} | ${noticeOf(tomorrow)}`);
      }
      check("no such form is drawn for a membership that has ended or is past its first month", !fourteen.some((f) => f.fields.some(([name, value]) => name === "membership" && [aliceId, erin.membershipId, fay.membershipId].includes(value))));
      await send("/api/auth/sign-out", { json: {}, jar: admin.jar });
    }

    // ----------------------------------------------------------------------
    console.log("\n14. The founder's switch is turned off while months are running");
    const moreHours = await hoursSave(host.id, { add: [{ weekday: 3, startMinute: 540, endMinute: 720, membersOnly: false }] });
    const invitedAgain = await press(host, `/contacts/${frank.id}`, `Invite ${frank.name} to my membership`);
    const frankLink = `/@${handle}/membership?invite=${(await membershipOf(frank, host))?.inviteId}`;
    const frankDrawn = await page(frankLink, frank);
    check("with hours added again, the person whose invitation was taken back is invited anew while memberships are still open", moreHours.said === "saved" && invitedAgain.found && frankLink !== frankOld && frankDrawn.status === 200 && formsOf(frankDrawn.text).some((f) => f.buttons.includes("Join")), `${moreHours.said} / ${noticeOf(invitedAgain)}`);
    const oldLink = await page(frankOld, frank);
    check("the old link still says it is no longer open, and never opens the newer invitation", oldLink.words.includes("This invitation is no longer open") && !formsOf(oldLink.text).some((f) => f.buttons.includes("Join")));
    // Someone with nothing between the two, so that the missing button below says something. (Astra's read of plans/164, part 2.)
    await db.delete(schema.rateLimit);
    const gail = await signUp("Gail");
    await talked(host, gail);
    const couldInvite = (await page(`/contacts/${gail.id}`, host)).words.includes(`Invite ${gail.name} to my membership`);
    await setSwitches({ memberships: "off", membershipsHosts: [] });
    const offHost = await page("/host", host);
    check("the host still sees her members and can look after them, and is told nothing new can start", offHost.words.includes("Memberships are not open at the moment.") && offHost.words.includes(alice.name) && formsOf(offHost.text).some((f) => f.buttons.includes("End membership")) && offHost.words.includes("It does not renew while memberships are not open."));
    check("she can no longer invite: the page of someone she could invite a moment ago has no \"Invite\" any more", couldInvite && !(await page(`/contacts/${gail.id}`, host)).words.includes(`Invite ${gail.name}`), String(couldInvite));
    const frankJoin = await press(frank, frankLink, "Join", { agreed: "on" }, { drawn: frankDrawn.text });
    check("the invited person can no longer join: nothing starts and nothing is charged", frankJoin.found && (await membershipOf(frank, host)).status === "invited" && (await monthsOf((await membershipOf(frank, host)).id)).length === 0, noticeOf(frankJoin));
    const offAlice = await page(`/memberships/${aliceId}`, alice);
    check("a member's running month goes on: her time is there, and the page promises no renewal", offAlice.words.includes("2 hours left this month") && offAlice.words.includes("Memberships are not being renewed at the moment.") && (await memberBookingView(alice.id, host.id, new Date())) !== null);
    const aliceMonth3 = (await monthsOf(aliceId))[2];
    await C.takeNow(aliceMonth3.id, new Date());
    await closeMonth(aliceMonth3.id, (await M(aliceMonth3.id)).endsAt!);
    check("when that month ends nothing renews: she is paused, and no new month is charged", (await MS(aliceId)).status === "paused" && (await monthsOf(aliceId)).filter((m) => m.status === "held" || m.status === "to_pay").length === 0, (await MS(aliceId)).status);
    const resumeOff = await page(`/@${handle}/membership`, alice);
    check("and she cannot resume while memberships are off: the page says so and has no button", resumeOff.words.includes("is not offering a membership at the moment") && !formsOf(resumeOff.text).some((f) => f.buttons.includes("Resume membership")));
  } finally {
    await setSwitches({ memberships: atStart.memberships, membershipsHosts: atStart.membershipsHosts });
    await wipe();
    await db.delete(schema.rateLimit);
  }

  const [left] = await db.select({ n: sql<number>`count(*)::int` }).from(schema.user).where(like(schema.user.email, "mjourney-%"));
  const atEnd = await switches();
  // (Looked at here, after the clean-up: a stopped run's own hosts are gone by now, so its leftover list shows at once.)
  const stale = await staleMembershipsSwitch(atEnd);
  check("afterwards: the memberships switch does not name only hosts that no longer exist (what a stopped check run leaves behind)", stale === "", stale);
  check("the script's own test data was cleaned up, and the founder's switch is as it was before the script", left.n === 0 && atEnd.memberships === atStart.memberships && atEnd.membershipsHosts.join(",") === atStart.membershipsHosts.join(","), `${left.n} people left; ${atEnd.memberships}`);
  console.log(failures === 0 ? "\nAll checks passed." : `\n${failures} check(s) FAILED.`);
  process.exit(failures === 0 ? 0 : 1);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
