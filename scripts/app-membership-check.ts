/**
 * Testing tool: asks the app running on this computer about memberships, the way the phone app
 * does, and checks it (plans/45-phone-apps/13-memberships.md): the apps' switch where it is born
 * ("off"); joining by invitation with the agreement the server sends, the box and the wording's
 * version; paying a month on the payment the server made; booking as a member, also the booking
 * that takes a held month's money, and a booking sent without the version of its words or with
 * an old one; cancelling both ways, "Keep my membership", a host's offer of less time accepted
 * and declined, each step that cannot be taken back asked once more first; a membership paused
 * with the member's account and one paused with the host's (the same sentence for both),
 * resuming refused while the pause lasts, then with the old time and the lower price, and refused
 * with terms that are no longer true; money on its way back to the card in each of its states;
 * joining and resuming refused for a customer with an open bank dispute, in the apps' sentence;
 * every address in each position of the apps' switch, with the founder's switch for the host and
 * the host's own offer on and off; a turn of the switch to a stricter position, which ends a
 * card step an app had begun and records one that was already sent; and "Cancel within 14 days"
 * (plans/45-phone-apps/13c-cancelling-within-14-days.md): the button with its month, its
 * sentences and its question only while the server says it is open, the same words as the
 * website's page, a press that was not confirmed never carried out, every case that has no
 * button refused in the money function's own sentence, a press that cannot be finished yet
 * answered as that and put on record, and the real press, which ends the membership once. And a
 * month whose bank wants the member's own approval (plans/66-approve-the-membership-month.md):
 * "Pay now" is answered with the offer to approve with the saved card, by its brand and last 4
 * digits only, again after an approval that was begun and left, and the card sheet still pays
 * the same payment. (The bank's own step cannot be taken by a tool: that is looked at by eye.)
 *
 * Not here: booking from a conversation (decision 12), which is not built yet. And of "Cancel
 * within 14 days": the helper finishing a request by itself, a call the database will not cancel,
 * and what stays paid for after used time (scripts/member-calls-check.ts, journey 11, plays those
 * against the same function).
 *
 * Money really moves, in Stripe's test mode only: months of test memberships are held with a
 * test card (and one is taken, by a first booking). Where the phone would show Stripe's card
 * sheet, this tool confirms the same payment at Stripe with a test card. It changes the
 * founder's switches and puts them back, and empties the attempt limits, so it only runs against
 * a database made for checking (its name must end in "_check"). Run it without the helper: it
 * would settle what the checks have just set up. It removes what it made, here and at Stripe.
 * It never prints a secret, and on a failure it prints an answer's code and sentence, never the
 * answer itself.
 *
 * Usage: DATABASE_URL=…/something_check npx tsx scripts/app-membership-check.ts [--app=http://localhost:3000]
 */
import { config } from "dotenv";
config({ path: ".env.local", quiet: true });

import { randomBytes, randomUUID } from "node:crypto";
import http from "node:http";
import { and, desc, eq, inArray, like, or, sql } from "drizzle-orm";
import { APP_ORIGIN } from "../src/lib/auth-rules";
import { APP_HEADER, SIGN_IN_HEADER } from "../src/lib/app-door/rules";
import type { AppBooking, AppHostPage, AppMemberBook, AppMemberBooked, AppMembership, AppMembershipAsk, AppMembershipList, AppMembershipPay, AppPart, AppStart, Refusal } from "../src/lib/app-door/types";
import { CARD_CONSENT_VERSION } from "../src/lib/booking/rules";
import { TERMS_VERSION } from "../src/lib/terms";
import { requireLocalDatabase } from "./local-only";

const BASE = process.argv.find((arg) => arg.startsWith("--app="))?.slice("--app=".length).replace(/\/$/, "") ?? "http://localhost:3000";
const RUN = randomUUID().slice(0, 8);
const MINUTE = 60_000;
const DAY = 24 * 60 * MINUTE;

let failures = 0;
function check(label: string, ok: boolean, detail = "") {
  console.log(`${ok ? "  ok  " : " FAIL "} ${label}${detail ? `  (${detail})` : ""}`);
  if (!ok) failures++;
}

type Jar = Map<string, string>;
type Reply = { status: number; json: unknown; text: string; headers: http.IncomingHttpHeaders };

/**
 * One request sent exactly as given, with nothing added. (The usual `fetch` of this tool adds a
 * browser-like mark of its own to every request, which a phone app does not send, and which the
 * door rightly refuses.)
 */
function plain(path: string, options: { body?: unknown; headers?: Record<string, string>; jar?: Jar } = {}): Promise<Reply> {
  const url = new URL(path.startsWith("http") ? path : `${BASE}${path}`);
  const payload = options.body !== undefined ? JSON.stringify(options.body) : undefined;
  const headers: Record<string, string> = { ...options.headers };
  if (payload !== undefined) {
    headers["content-type"] = "application/json";
    headers["content-length"] = String(Buffer.byteLength(payload));
  }
  return new Promise((resolve, reject) => {
    const request = http.request(url, { method: payload !== undefined ? "POST" : "GET", headers }, (response) => {
      const chunks: Buffer[] = [];
      response.on("error", reject);
      response.on("data", (chunk: Buffer) => chunks.push(chunk));
      response.on("end", () => {
        const text = Buffer.concat(chunks).toString("utf8");
        for (const cookie of response.headers["set-cookie"] ?? []) {
          const [pair, ...attributes] = cookie.split(";");
          const at = pair.indexOf("=");
          const name = pair.slice(0, at).trim();
          const value = pair.slice(at + 1);
          if (!value || attributes.some((a) => /^\s*max-age=0\s*$/i.test(a))) options.jar?.delete(name);
          else options.jar?.set(name, value);
        }
        let json: unknown = null;
        try {
          json = JSON.parse(text);
        } catch {
          // not JSON
        }
        resolve({ status: response.statusCode ?? 0, json, text, headers: response.headers });
      });
    });
    request.on("error", reject);
    // An answer that never comes, or never ends, does not hang the check (and so its clean-up) for good.
    request.setTimeout(60_000, () => request.destroy(new Error(`no answer from ${url.pathname} within a minute`)));
    if (payload !== undefined) request.write(payload);
    request.end();
  });
}
const asCookie = (jar: Jar) => [...jar].map(([name, value]) => `${name}=${value}`).join("; ");
/** A request the way the phone app sends it: to the door with its sign-in in the app's own header, to the login tool as the kit does. */
function asApp(path: string, options: { body?: unknown; jar?: Jar } = {}): Promise<Reply> {
  const kept = options.jar?.size ? asCookie(options.jar) : null;
  const headers: Record<string, string> = { [APP_HEADER]: "android 1.0.0" };
  if (path.startsWith("/api/app/")) {
    if (kept) headers[SIGN_IN_HEADER] = kept;
  } else {
    headers["expo-origin"] = APP_ORIGIN;
    if (kept) headers.cookie = kept;
  }
  return plain(path, { ...options, headers });
}
/** A request the way a browser on our own site sends it. */
function asBrowser(path: string, options: { body?: unknown; jar?: Jar } = {}): Promise<Reply> {
  const headers: Record<string, string> = { origin: BASE, "sec-fetch-site": "same-origin", "sec-fetch-mode": "cors", "sec-fetch-dest": "empty" };
  if (options.jar?.size) headers.cookie = asCookie(options.jar);
  return plain(path, { ...options, headers });
}
const pause = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));
const refusal = (reply: Reply) => (reply.status === 200 ? "an answer" : ((reply.json as Refusal | null)?.error?.code ?? `no code, status ${reply.status}`));
const sentence = (reply: Reply) => (reply.json as Refusal | null)?.error?.message ?? `no sentence, status ${reply.status}`;
/** What an answer said, for a failed check: its code and sentence, or that it was an answer. Never the answer itself. */
const told = (reply: Reply) => (reply.status === 200 ? "an answer" : `${refusal(reply)}: ${sentence(reply)}`);
/** A website page's words as a person reads them: no tags, the few marks React writes for quotes put back. */
const words = (html: string) => html.replace(/<!--.*?-->/g, "").replace(/<[^>]+>/g, " ").replace(/&quot;/g, '"').replace(/&#x27;/g, "'").replace(/&amp;/g, "&").replace(/\s+/g, " ");
/** A sentence the app is sent in parts, as plain words (a moment left out: the website writes it in the browser's zone). */
const said = (parts: AppPart[] | null | undefined) => (parts ?? []).map((part) => (typeof part === "string" ? part : "bold" in part ? part.bold : "")).join("");
/**
 * A sentence the app is sent in parts, as the website's page reads once `words` has taken its tags out: a space
 * stands where a tag was, so stressed words stand between spaces (and a colon after them has one before it).
 */
const asSite = (parts: AppPart[] | null | undefined) => (parts ?? []).map((part) => (typeof part === "string" ? part : "bold" in part ? ` ${part.bold} ` : "")).join("").replace(/\s+/g, " ");
/** Nothing in an answer is about a project, a contribution, a diary or a tip. */
const nothingForbidden = (text: string) => !/\btips?\b|tipped|project|contribut|diary/i.test(text);

async function main() {
  requireLocalDatabase();
  // Before anything is made anywhere: only ever Stripe's test mode.
  if (!process.env.STRIPE_SECRET_KEY?.startsWith("sk_test_")) throw new Error("This script only runs with a Stripe test key.");
  const setting = new URL(process.env.DATABASE_URL ?? "");
  for (const override of ["database", "dbname", "host", "hostaddr", "port", "service"]) {
    if (setting.searchParams.has(override)) throw new Error(`DATABASE_URL must name its database in the address itself, not with "?${override}=".`);
  }
  const { db, schema } = await import("../src/db");
  const [{ name: database }] = (await db.execute(sql`select current_database() as name`)) as unknown as { name: string }[];
  if (!database.endsWith("_check")) throw new Error(`This script changes the founder's switches and empties the attempt limits, so it only runs against a database made for checking (a name ending in "_check"), not "${database}".`);
  const up = await asBrowser("/login").catch(() => null);
  if (!up || up.status !== 200) throw new Error(`The app is not running at ${BASE}. Start it first.`);
  const { stripe } = await import("../src/lib/payments/stripe");
  const { createPaymentForCall } = await import("../src/lib/payments/hold");
  const J = await import("../src/lib/membership/join");
  const C = await import("../src/lib/membership/charge");
  const E = await import("../src/lib/membership/ending");
  const S = await import("../src/lib/membership/state");
  const { turnAppMemberships } = await import("../src/lib/membership/app-switch");
  const { agreementBox, agreementSentences, MEMBERSHIP_WORDING_VERSION } = await import("../src/lib/membership/wording");
  const F = await import("../src/lib/membership/fourteen-days");
  const { MEMBER_WORDS, MEMBER_BOOK_WORDS } = await import("../src/lib/membership/member-words");
  // The phone app's own check of a membership's screen: an answer it would not take is no answer for the app.
  const { isMembership, isMembershipPay } = await import("../mobile/src/lib/membership-rules");
  const { approveOf } = await import("../mobile/src/lib/call-rules");
  const { closeMonth } = await import("../src/lib/membership/close");
  const { STOPPED_IN_APP } = await import("../src/lib/disputes/paying");
  const { setSwitches, switches } = await import("../src/lib/safety/switches");
  await db.delete(schema.rateLimit);

  const now = new Date();
  const made: string[] = [];
  const disputeIds: string[] = [];
  const months = schema.membershipMonths;
  type Person = { id: string; name: string; email: string; jar: Jar };
  /** Signs up the app's way, confirms the email in a browser, finishes "18 and terms" (pretended), and signs in the app's way. */
  async function newPerson(name: string): Promise<Person> {
    const person = { name: `Member ${name} ${RUN}`, email: `appmember-${RUN}-${name}@example.test`, password: randomBytes(12).toString("base64url"), jar: new Map() as Jar };
    await asApp("/api/auth/sign-up/email", { body: { name: person.name, email: person.email, password: person.password, callbackURL: `${BASE}/welcome` } });
    let link = "";
    for (let i = 0; i < 25 && !link; i++) {
      const found = await db.select().from(schema.emailOutbox).where(and(eq(schema.emailOutbox.to, person.email), like(schema.emailOutbox.subject, "%Confirm your email%"))).orderBy(desc(schema.emailOutbox.createdAt));
      link = found[0]?.body.match(/https?:\/\/\S+/)?.[0] ?? "";
      if (!link) await pause(200);
    }
    if (!link) throw new Error(`No confirmation email for ${person.email}`);
    await asBrowser(link, { jar: new Map() });
    const [row] = await db.select().from(schema.user).where(eq(schema.user.email, person.email));
    made.push(row.id);
    await db.update(schema.user).set({ adultConfirmedAt: now, termsAcceptedAt: now, termsVersion: TERMS_VERSION, timeZone: "America/New_York" }).where(eq(schema.user.id, row.id));
    const signIn = await asApp("/api/auth/sign-in/email", { body: { email: person.email, password: person.password }, jar: person.jar });
    if (signIn.status !== 200) throw new Error(`Could not sign in ${person.email} the app's way: ${signIn.status}`);
    return { id: row.id, name: person.name, email: person.email, jar: person.jar };
  }

  const PRICE = 1000; // the host's regular price: $10 per 15 minutes
  const MEMBER_PRICE = 750; // $7.50 per 15 minutes
  const MINUTES = 120; // 2 hours a month: $60.00
  const monthOf = async (id: string) => (await db.select().from(months).where(eq(months.id, id)))[0];
  const membershipOf = async (id: string) => (await db.select().from(schema.memberships).where(eq(schema.memberships.id, id)))[0];
  const agreementsOf = async (id: string) => db.select().from(schema.membershipAgreements).where(eq(schema.membershipAgreements.membershipId, id));

  /** The two have talked: a past call that both joined, with its booking, written straight into the database as our own record. Returns its payment's id. */
  async function talked(hostId: string, customer: Person): Promise<string> {
    const startsAt = new Date(Math.floor((Date.now() - 2 * DAY) / 1000) * 1000);
    const endsAt = new Date(startsAt.getTime() + 15 * MINUTE);
    const paymentId = await db.transaction(async (tx) => {
      const [call] = await tx.insert(schema.calls).values({ hostId, customerId: customer.id, startsAt, endsAt, roomName: `appmember-${randomUUID()}`, pricePer15Cents: PRICE, freeCancelMinutes: 0, closedAt: new Date(endsAt.getTime() + MINUTE) }).returning();
      await createPaymentForCall(tx, call);
      const [payment] = await tx.select().from(schema.payments).where(eq(schema.payments.callId, call.id));
      await tx.insert(schema.bookings).values({ hostId, customerId: customer.id, startsAt, endsAt, lengthMinutes: 15, breakMinutes: 5, pricePer15Cents: PRICE, totalCents: PRICE, freeCancelMinutes: 0, stage: "accepted", source: "customer", requestKey: randomUUID(), requestedAt: startsAt, decidedAt: startsAt, cardConsentVersion: CARD_CONSENT_VERSION, callId: call.id });
      for (const who of [hostId, customer.id]) {
        const session = `PA_${randomUUID().slice(0, 12)}`;
        for (const [type, at] of [["participant_joined", 0], ["participant_left", 900]] as const) {
          await tx.insert(schema.attendanceEvents).values({ provider: "livekit", providerEventId: `appmember-${randomUUID()}`, callId: call.id, type, roomSessionId: "RM_appmember", participantIdentity: who, participantSessionId: session, providerTime: new Date(startsAt.getTime() + at * 1000), payload: "{}" });
        }
      }
      return payment.id;
    });
    return paymentId;
  }
  /** What the phone's card sheet does with a month's payment: the same payment is confirmed at Stripe, with a test card. */
  const sheet = async (monthId: string) => stripe().paymentIntents.confirm((await monthOf(monthId)).stripePaymentIntentId!, { payment_method: "pm_card_visa", return_url: "https://example.com/return" });

  // ---- The app's addresses.
  const list = async (jar?: Jar) => {
    const reply = await asApp("/api/app/memberships", { jar });
    return { reply, body: reply.status === 200 ? (reply.json as AppMembershipList) : null };
  };
  const screen = async (id: string, jar?: Jar) => {
    const reply = await asApp(`/api/app/memberships/${id}`, { jar });
    return { reply, body: reply.status === 200 ? (reply.json as AppMembership) : null };
  };
  const to = (id: string, step: string, jar: Jar | undefined, body: unknown = {}) => asApp(`/api/app/memberships/${id}/${step}`, { jar, body });
  const pageOf = (reply: Reply) => (reply.status === 200 && (reply.json as { ask?: unknown }).ask === undefined ? (reply.json as AppMembership) : null);
  const askOf = (reply: Reply) => (reply.status === 200 ? ((reply.json as Partial<AppMembershipAsk>).ask ?? null) : null);
  const payOf = (reply: Reply) => (reply.status === 200 && typeof (reply.json as Partial<AppMembershipPay>).clientSecret === "string" ? (reply.json as AppMembershipPay) : null);
  const lines = (page: AppMembership | null) => (page?.lines ?? []).map((line) => said(line.words)).join(" | ");
  const hostPage = async (handle: string, jar: Jar) => {
    const reply = await asApp(`/api/app/hosts/${handle}`, { jar });
    return reply.status === 200 ? (reply.json as AppHostPage) : null;
  };
  const summary = async (handle: string, jar: Jar, start: string, length = 30) => {
    const reply = await asApp(`/api/app/hosts/${handle}/member-book?length=${length}&start=${encodeURIComponent(start)}`, { jar });
    return { reply, body: reply.status === 200 ? (reply.json as AppMemberBook) : null };
  };
  const book = (handle: string, jar: Jar, body: unknown) => asApp(`/api/app/hosts/${handle}/member-book`, { jar, body });
  /** The website's own page as a person reads it, with the same sign-in, handed over the way a browser does. */
  const site = async (path: string, jar: Jar) => words((await asBrowser(path, { jar })).text);

  // The switches' row exactly as it is found, every column of it (or no row at all): that is what is put back.
  const [rowBefore] = await db.select().from(schema.siteSwitches).where(eq(schema.siteSwitches.id, 1));
  const before = await switches();
  /** Puts the switches' row back exactly as it was found: every column, or no row where there was none. */
  const switchesBack = async () => {
    if (!rowBefore) await db.delete(schema.siteSwitches).where(eq(schema.siteSwitches.id, 1));
    else await db.insert(schema.siteSwitches).values(rowBefore).onConflictDoUpdate({ target: schema.siteSwitches.id, set: rowBefore });
  };

  // Is the app that is running at BASE really working on this same database? A wrong port would otherwise let this
  // tool make accounts in one database and clean up in another. Before any account is made: a switch is turned
  // here, the app is asked whether it sees it, and the switches' row is put back as it was found (the same look
  // as in app-door-check.ts).
  {
    let sees = false;
    try {
      await setSwitches({ appOldestVersion: "9000.0.0" });
      const high = await asApp("/api/app/start");
      await setSwitches({ appOldestVersion: "" });
      const none = await asApp("/api/app/start");
      // Two plain answers, saying the opposite of each other, each as the switch stood. Nothing less counts.
      sees = high.status === 200 && none.status === 200 && (high.json as AppStart | null)?.updateNeeded === true && (none.json as AppStart | null)?.updateNeeded === false;
    } finally {
      await switchesBack();
    }
    if (!sees) throw new Error(`The app at ${BASE} does not see changes made in the database "${database}". It is running against another database; nothing was changed there.`);
  }

  try {
    const host = await newPerson("host");
    const alice = await newPerson("alice"); // joins in the app, books, cancels, answers an offer, is paused with her own account, resumes
    const bob = await newPerson("bob"); // joins (by this tool) and uses "Cancel now"
    const cara = await newPerson("cara"); // joins (by this tool), is paused with the host's account, and has a bank dispute when resuming
    const dan = await newPerson("dan"); // invited, with an open bank dispute
    const eve = await newPerson("eve"); // invited: her card steps are what a turn of the switch finds
    const stranger = await newPerson("stranger");
    const handle = `mb${RUN}host`;
    const hostName = `Mona Members ${RUN}`;
    // A host with a page, who can be paid (marked so: a payout account cannot be made ready from a script), a
    // calendar open every day, and a membership of 2 hours at $7.50 per 15 minutes.
    await db.insert(schema.hostProfiles).values({ userId: host.id, handle, handleKey: handle, displayName: hostName, pricePer15Cents: PRICE, status: "approved", usConfirmedAt: now });
    await db.insert(schema.hostSettings).values({ userId: host.id, payoutsReady: true }).onConflictDoUpdate({ target: schema.hostSettings.userId, set: { payoutsReady: true } });
    await db.insert(schema.hostCalendars).values({ userId: host.id, timeZone: "America/New_York", lengths: "30", noticeHours: 24, noticeMinutes: 1440, horizonWeeks: 2, breakMinutes: 5 });
    await db.insert(schema.weeklyHours).values([1, 2, 3, 4, 5, 6, 7].map((weekday) => ({ hostId: host.id, weekday, startMinute: 540, endMinute: 1020 })));
    await db.insert(schema.membershipOffers).values({ hostId: host.id, on: true, pricePer15Cents: MEMBER_PRICE, includedMinutes: MINUTES });
    const founderOn = () => setSwitches({ memberships: "named", membershipsHosts: [...new Set([...before.membershipsHosts, host.id])] });
    const founderOff = () => setSwitches({ memberships: "named", membershipsHosts: before.membershipsHosts.filter((id) => id !== host.id) });
    const offerOn = (on: boolean) => db.update(schema.membershipOffers).set({ on }).where(eq(schema.membershipOffers.hostId, host.id));
    await founderOn();
    const payments = new Map<string, string>();
    for (const person of [alice, bob, cara, dan, eve]) payments.set(person.id, await talked(host.id, person));
    const invite = (person: Person) => J.invite({ hostId: host.id, customerId: person.id, now: new Date() });
    /** A member made by this tool, not through the app: invited, joined, the month held with a test card. */
    async function member(person: Person): Promise<{ membershipId: string; monthId: string }> {
      const invitation = await invite(person);
      const started = await J.join({ customerId: person.id, inviteId: invitation.inviteId, requestId: randomUUID(), agreed: true, wordingVersion: MEMBERSHIP_WORDING_VERSION, now: new Date() });
      await C.payNow({ monthId: started.monthId, memberId: person.id });
      await sheet(started.monthId);
      const held = await C.syncMonth(started.monthId, new Date());
      if (held.status !== "held") throw new Error(`A test month could not be held at Stripe: it is "${held.status}".`);
      return started;
    }

    // ----------------------------------------------------------------------
    console.log("\n1. Where the switch is born: off");
    const invitedAlice = await invite(alice);
    {
      await db.delete(schema.siteSwitches).where(eq(schema.siteSwitches.id, 1));
      const none = await switches();
      await db.insert(schema.siteSwitches).values({ id: 1 });
      const [born] = await db.select().from(schema.siteSwitches).where(eq(schema.siteSwitches.id, 1));
      check("with no switch ever saved, and in a row the database makes by itself, memberships in the apps are off", none.appMemberships === "off" && born.appMemberships === "off", `${none.appMemberships} / ${born.appMemberships}`);
      // The row comes back at once as it was found, with the columns this tool does not know (the run goes on with
      // them as they were); then only the apps' memberships are set, to "off".
      await switchesBack();
      await setSwitches({ ...before, appMemberships: "off" });
      await founderOn();
      const mine = await list(alice.jar);
      const invitedPage = await screen(invitedAlice.membershipId, alice.jar);
      const joining = await to(invitedAlice.membershipId, "join", alice.jar, { invite: invitedAlice.inviteId, requestId: randomUUID(), agreed: true, wording: MEMBERSHIP_WORDING_VERSION });
      check("off: the list answers and is empty, an invitation is not shown, and joining is refused as switched off with nothing written", mine.body?.memberships.length === 0 && refusal(invitedPage.reply) === "not_found" && refusal(joining) === "switched_off" && (await membershipOf(invitedAlice.membershipId)).status === "invited" && (await agreementsOf(invitedAlice.membershipId)).length === 0, `${mine.body?.memberships.length} / ${told(invitedPage.reply)} / ${told(joining)}`);
      check("off: her page in the app says nothing of a membership", (await hostPage(handle, alice.jar))?.membership === null);
      check("nobody signed in, and a browser, get nothing", refusal((await list()).reply) === "not_signed_in" && refusal(await asBrowser("/api/app/memberships", { jar: alice.jar })) === "not_the_app");
    }

    // ----------------------------------------------------------------------
    console.log("\n2. On: joining by invitation, with the agreement the server sends, and paying the first month");
    await setSwitches({ appMemberships: "on" });
    // Bob is a member from here on (made by this tool): a second real member of the same host, with a real month,
    // for the checks of what is nobody else's. Part 5 uses his "Cancel now".
    const bobs = await member(bob);
    let aliceMonth = "";
    {
      const invited = (await screen(invitedAlice.membershipId, alice.jar)).body;
      const join = invited?.join ?? null;
      const sentences = agreementSentences({ hostName, monthlyCents: 6000, includedMinutes: MINUTES });
      check("the invitation is shown under the app's name for a membership", invited?.title === `Membership: monthly talk time with ${hostName}` && invited.status === "invited" && join?.title === MEMBER_WORDS.inviteTitle(hostName), `${invited?.title} / ${invited?.status}`);
      check("the agreement is the server's text, word for word, with its box and its wording's version", JSON.stringify(join?.sentences) === JSON.stringify(sentences) && join?.box === agreementBox(hostName) && join.wording === MEMBERSHIP_WORDING_VERSION && join.terms.headline === `$60.00 a month for 2 hours of talk time with ${hostName}` && join.terms.prices === `25% off ${hostName}'s regular price and you do not need approval to book calls with ${hostName}.`, `${join?.wording} / ${join?.terms.headline}`);
      check("no list of her open times comes with it (plans/195), and her page in the app leads to the invitation", join !== null && !("times" in join) && (await hostPage(handle, alice.jar))?.membership?.id === invitedAlice.membershipId);
      check("a stranger, and another member of the same host, get nothing of her invitation", refusal((await screen(invitedAlice.membershipId, stranger.jar)).reply) === "not_found" && refusal((await screen(invitedAlice.membershipId, bob.jar)).reply) === "not_found" && refusal(await to(invitedAlice.membershipId, "join", bob.jar, { invite: invitedAlice.inviteId, requestId: randomUUID(), agreed: true, wording: MEMBERSHIP_WORDING_VERSION })) === "not_found");
      const body = { invite: invitedAlice.inviteId, requestId: join?.requestId ?? randomUUID(), wording: join?.wording };
      const noTick = await to(invitedAlice.membershipId, "join", alice.jar, { ...body, agreed: false });
      const oldWords = await to(invitedAlice.membershipId, "join", alice.jar, { ...body, agreed: true, wording: "2020-01-01" });
      const noWords = await to(invitedAlice.membershipId, "join", alice.jar, { invite: body.invite, requestId: body.requestId, agreed: true });
      check("without the tick, with an older wording, and with no wording named: refused in the server's sentence, nothing written", refusal(noTick) === "not_valid" && sentence(noTick) === "Please tick the box to agree before you join." && refusal(oldWords) === "not_valid" && sentence(oldWords).startsWith("The wording of this page has changed") && refusal(noWords) === "not_valid" && (await agreementsOf(invitedAlice.membershipId)).length === 0 && (await membershipOf(invitedAlice.membershipId)).status === "invited", `${told(noTick)} / ${told(oldWords)} / ${told(noWords)}`);

      const joined = await to(invitedAlice.membershipId, "join", alice.jar, { ...body, agreed: true });
      const pay = payOf(joined);
      aliceMonth = pay?.month ?? "";
      const twice = payOf(await to(invitedAlice.membershipId, "join", alice.jar, { ...body, agreed: true }));
      const first = aliceMonth ? await monthOf(aliceMonth) : null;
      check('"Join" answers with what the card sheet needs, on the month\'s one payment, marked as begun in an app', pay !== null && pay.clientSecret.startsWith("pi_") && pay.publishableKey.startsWith("pk_test_") && pay.membershipId === invitedAlice.membershipId && first?.status === "to_pay" && first.appStartedAt !== null && first.totalCents === 6000, told(joined));
      check("the same press twice joins once: one agreement, one month, the same payment", twice?.month === aliceMonth && twice.clientSecret === pay?.clientSecret && (await agreementsOf(invitedAlice.membershipId)).length === 1);
      const atCard = (await screen(invitedAlice.membershipId, alice.jar)).body;
      check("at the card step the screen says so, and offers the card again", atCard?.status === "joining" && lines(atCard).includes(MEMBER_WORDS.joining) && atCard.pay?.button === "Hold $60.00 and start my membership" && atCard.pay.month === aliceMonth, lines(atCard));
      const tooEarly = await to(invitedAlice.membershipId, "cancel-14-days", alice.jar, { month: aliceMonth, sure: true });
      check("at the card step there is no \"Cancel within 14 days\": she is not a member yet, and a confirmed press is refused in the money function's sentence, with nothing changed", atCard !== null && atCard.cancel === null && refusal(tooEarly) === "not_valid" && sentence(tooEarly) === F.WHY_FOR_MEMBER.not_joined && (await membershipOf(invitedAlice.membershipId)).status === "joining" && (await monthOf(aliceMonth)).status === "to_pay", told(tooEarly));
      const early = pageOf(await to(invitedAlice.membershipId, "pay-check", alice.jar, { month: aliceMonth }));
      check("asked before the card was entered, the server says it is still to be paid (the app's word is never believed)", early?.status === "joining" && early.pay !== null);
      await sheet(aliceMonth);
      const after = pageOf(await to(invitedAlice.membershipId, "pay-check", alice.jar, { month: aliceMonth }));
      const held = await monthOf(aliceMonth);
      check("once the sheet has paid, the server asks Stripe and the membership runs: 2 hours left, the amount only held, and until when", after?.status === "active" && held.status === "held" && lines(after).includes("2 hours left this month") && lines(after).includes("held on your card, not yet taken") && after.pay === null && after.receipts.months.length === 1 && said(after.receipts.months[0].lines[0]).includes("Held on your card, not yet taken"), `${after?.status} / ${held.status} / ${lines(after)}`);
      check("both ways of cancelling are there, each with what it does, and \"Cancel now\" with its question and its month", after?.cancel?.atEnd?.button === MEMBER_WORDS.cancelAtEnd && after.cancel.atEnd.sure === null && after.cancel.now?.button === MEMBER_WORDS.cancelNow && after.cancel.now.month === aliceMonth && after.cancel.now.sure.title === MEMBER_WORDS.sureCancelNowTitle);
      check("a month of another membership cannot be asked about through this one", refusal(await to(invitedAlice.membershipId, "pay-check", alice.jar, { month: bobs.monthId })) === "not_found" && (await monthOf(bobs.monthId)).status === "held");
      const web = await site(`/memberships/${invitedAlice.membershipId}`, alice.jar);
      check("the website's own page says the same sentences", web.includes(`My membership with ${hostName}`) && web.includes("2 hours left this month") && web.includes("held on your card, not yet taken") && web.includes(MEMBER_WORDS.cancelAtEnd) && web.includes(MEMBER_WORDS.cancelNow) && web.includes("Monthly receipts"), web.slice(0, 200));
      check("nothing in the app's answers is about a project, a contribution, a diary or a tip, and no account id travels", nothingForbidden(JSON.stringify(after)) && nothingForbidden(JSON.stringify(invited)) && !JSON.stringify(after).includes(host.id) && !JSON.stringify(after).includes(alice.id));
    }

    // ----------------------------------------------------------------------
    console.log("\n3. Booking as a member: the words' version, and the booking that takes a held month");
    {
      const page = await hostPage(handle, alice.jar);
      const times = page?.membership?.member?.times ?? [];
      const [first, second] = times;
      if (!first || !second) throw new Error("The test member has no open times to book.");
      const read = (await summary(handle, alice.jar, first.startsAt)).body;
      const ok = read?.kind === "ok" ? read : null;
      const points = (ok?.points ?? []).map(said);
      check("the summary is the website's, with the sentence about \"End call now\" and that this booking takes the held month's money", ok?.title === MEMBER_BOOK_WORDS.title(hostName) && ok.wordsVersion === CARD_CONSENT_VERSION && points.some((point) => point.includes("End call now")) && points.some((point) => point.includes("$60.00 that is held on your card is taken now")) && ok.paid.words === "Uses 30 minutes of your membership ($15.00 of the $60.00 you have left)", points.join(" | ").slice(0, 200));
      // The host's heading in the member's summary too: her name, and her confirmed account below it (15 December 2026; plans/62-stand-in-hosts.md, decision 28).
      check("with no confirmed account the heading is the name she typed, with nothing below it", ok?.heading.main === hostName && ok.heading.below === null, JSON.stringify(ok?.heading));
      await db.insert(schema.socialAccounts).values({ userId: host.id, network: "youtube", nameTyped: `amhost${RUN}`, nameKey: `amhost${RUN}`, url: `https://example.test/youtube/amhost${RUN}`, code: "check", codeExpiresAt: new Date(Date.now() + DAY), claimedAt: new Date(), confirmedAt: new Date() });
      const headed = (await summary(handle, alice.jar, first.startsAt)).body;
      const memberPage = (await asBrowser(`/@${handle}/book?as=member&length=30&start=${encodeURIComponent(first.startsAt)}`, { jar: alice.jar })).text;
      check("with one, it is the typed name with that account below it in the app; the title keeps the typed name; and the website's page for booking as a member shows the account right under its title", headed?.kind === "ok" && headed.heading.main === hostName && headed.heading.below === `YouTube @amhost${RUN}` && headed.title === MEMBER_BOOK_WORDS.title(hostName) && new RegExp(`</h1><p[^>]*data-host-account[^>]*>YouTube @amhost${RUN}</p>`).test(memberPage), JSON.stringify(headed?.kind === "ok" ? headed.heading : headed?.kind));
      // A page she hides from the public still opens for her member, and shows none of her accounts: the typed name stands alone.
      await db.update(schema.hostProfiles).set({ hidden: true }).where(eq(schema.hostProfiles.userId, host.id));
      const whileHidden = await summary(handle, alice.jar, first.startsAt);
      const hiddenPage = (await asBrowser(`/@${handle}/book?as=member&length=30&start=${encodeURIComponent(first.startsAt)}`, { jar: alice.jar })).text;
      await db.update(schema.hostProfiles).set({ hidden: false }).where(eq(schema.hostProfiles.userId, host.id));
      check("on a page hidden from the public, her member still reads the summary, under the typed name alone and with none of her accounts", whileHidden.body?.kind === "ok" && whileHidden.body.heading.main === hostName && whileHidden.body.heading.below === null && !whileHidden.reply.text.includes(`amhost${RUN}`) && !hiddenPage.includes(`amhost${RUN}`) && !hiddenPage.includes("data-host-account"), JSON.stringify(whileHidden.body?.kind === "ok" ? whileHidden.body.heading : whileHidden.body?.kind));
      const sending = { start: first.startsAt, length: 30, seen: ok?.seen ?? { price: MEMBER_PRICE, freeCancel: 0 } };
      const countBookings = async () => (await db.select({ id: schema.bookings.id }).from(schema.bookings).where(and(eq(schema.bookings.customerId, alice.id), eq(schema.bookings.source, "member")))).length;
      const noVersion = await book(handle, alice.jar, { ...sending, requestKey: randomUUID() });
      const oldVersion = await book(handle, alice.jar, { ...sending, requestKey: randomUUID(), wordsVersion: "2020-01-01" });
      check("a booking without the version of its words, and with an old one: refused (\"the words changed\"), nothing written, the month still only held", refusal(noVersion) === "not_valid" && sentence(noVersion).startsWith("The words about this booking have changed") && refusal(oldVersion) === "not_valid" && (await countBookings()) === 0 && (await monthOf(aliceMonth)).status === "held", `${told(noVersion)} / ${told(oldVersion)}`);
      const key = ok?.requestKey ?? randomUUID();
      const done = await book(handle, alice.jar, { ...sending, requestKey: key, wordsVersion: ok?.wordsVersion });
      const booked = done.status === 200 ? (done.json as AppMemberBooked) : null;
      const again = await book(handle, alice.jar, { ...sending, requestKey: key, wordsVersion: ok?.wordsVersion });
      const taken = await monthOf(aliceMonth);
      check("with the version the summary gave: booked at once, the held month's money taken first, and the same press twice books once", booked?.outcome === "booked" && booked.notice === MEMBER_BOOK_WORDS.booked && taken.status === "running" && taken.setAsideCents === 1500 && (again.json as AppMemberBooked | null)?.id === booked.id && (await countBookings()) === 1, `${told(done)} / ${taken.status}`);
      const request = booked ? await asApp(`/api/app/bookings/${booked.id}`, { jar: alice.jar }) : null;
      check("the booking has its own screen, with its call, and no \"Finish booking\" once it is booked", request?.status === 200 && (request.json as AppBooking).call !== null && (request.json as AppBooking).finish === null);
      const next = (await summary(handle, alice.jar, second.startsAt)).body;
      check("the next booking is from time that is paid: nothing says a month's money is taken", next?.kind === "ok" && !next.points.map(said).some((point) => point.includes("taken now")));
      const gone = (await summary(handle, alice.jar, new Date(Date.now() - DAY).toISOString())).body;
      check("a time that is not open, and a person who is no member, get \"no longer open\"", gone?.kind === "gone" && (await summary(handle, stranger.jar, second.startsAt)).body?.kind === "gone");
      const mine = (await screen(invitedAlice.membershipId, alice.jar)).body;
      check("the membership's screen now says 1 hour 30 minutes left, the month paid, and no \"Cancel now\" any more (cancelling at the month's end is there)", lines(mine).includes("1 hour 30 minutes left this month") && said(mine?.receipts.months[0].lines[0]).includes("$60.00 paid") && mine?.cancel?.now === null && mine.cancel.atEnd !== null, lines(mine));
    }

    // ----------------------------------------------------------------------
    console.log("\n4. Cancelling, \"Keep my membership\", and a host's offer of less time");
    {
      const id = invitedAlice.membershipId;
      const cancelled = pageOf(await to(id, "cancel", alice.jar));
      check("cancelling at the month's end needs no question (it can be taken back), and says what the record says", cancelled?.notice === MEMBER_WORDS.cancelled && (await membershipOf(id)).memberStoppedAt !== null && cancelled.renewal?.title === "It does not renew" && cancelled.keep?.button === MEMBER_WORDS.keepButton, cancelled?.notice ?? "");
      // She is a new member, on her first day, and her month's money was taken by her booking: "Cancel at the end of
      // the month" is used up, "Cancel now" is over, and "Cancel within 14 days" is the only way to cancel that is left.
      const onlyWay = cancelled?.cancel ?? null;
      check(
        "\"Cancel within 14 days\" is then the only way left: the server still sends the card, with the sentence for a month that was taken, and the app's own check of the answer takes it",
        onlyWay !== null && onlyWay.atEnd === null && onlyWay.now === null && onlyWay.fourteen?.month === aliceMonth && onlyWay.fourteen.button === MEMBER_WORDS.fourteenButton && said(onlyWay.fourteen.words).includes("What you paid for this month goes back to your card, except for time you have used") && isMembership(cancelled),
        onlyWay === null ? "no way to cancel was sent" : `${onlyWay.atEnd ? "at the end" : "-"} / ${onlyWay.now ? "now" : "-"} / ${onlyWay.fourteen ? "within 14 days" : "-"}`,
      );
      const kept = pageOf(await to(id, "keep", alice.jar));
      check("\"Keep my membership\" takes it back, and nothing is charged", kept?.notice === MEMBER_WORDS.kept && (await membershipOf(id)).memberStoppedAt === null && kept.renewal?.title === "My next payment" && said(kept.renewal.lines[0]).startsWith("$60.00 on "), kept?.notice ?? "");

      // An offer of less time, as the step that cuts a host's hours writes it (written straight into the database here).
      const offered = async () => {
        const offerId = randomUUID();
        await db.update(schema.memberships).set({ offerId, offerMonthId: aliceMonth, offeredMinutes: 60, offeredAt: new Date() }).where(eq(schema.memberships.id, id));
        return offerId;
      };
      const firstOffer = await offered();
      const shown = (await screen(id, alice.jar)).body;
      check("the offer is shown with both answers, each with its question", shown?.offer?.offerId === firstOffer && /^1 hour a month for \$[0-9.]+, instead of 2 hours for \$[0-9.]+, from your next month\. This month does not change\. With "No thanks" or no answer before /.test(said(shown.offer.words)) && /^You can resume later/.test(shown.offer.small) && shown.offer.accept?.button === "Accept 1 hour a month" && shown.offer.decline?.button === "No thanks" && shown.offer.accept.sure.title === MEMBER_WORDS.sureAcceptTitle);
      const asked = await to(id, "accept-offer", alice.jar, { offer: firstOffer });
      const stillOpen = (await membershipOf(id)).offerId === firstOffer;
      const accepted = pageOf(await to(id, "accept-offer", alice.jar, { offer: firstOffer, sure: true }));
      const mine = await membershipOf(id);
      check("accepting is asked once more first (nothing done), then done: 1 hour from the next month, nothing charged today", askOf(asked)?.yes === "Accept 1 hour a month" && stillOpen && accepted?.notice === MEMBER_WORDS.accepted && mine.ownMinutes === 60 && mine.offerId === null && (await agreementsOf(id)).some((agreement) => agreement.kind === "less_time"), `${told(asked)} / ${accepted?.notice}`);
      const pressedAgain = await to(id, "accept-offer", alice.jar, { offer: firstOffer, sure: true });
      const declinedLate = await to(id, "decline-offer", alice.jar, { offer: firstOffer, sure: true });
      check("the same press twice agrees once, and the offer cannot be declined afterwards", pageOf(pressedAgain) !== null && (await agreementsOf(id)).filter((agreement) => agreement.kind === "less_time").length === 1 && sentence(declinedLate) === "This offer is no longer open.", `${told(pressedAgain)} / ${told(declinedLate)}`);
      await db.update(schema.memberships).set({ ownMinutes: MINUTES }).where(eq(schema.memberships.id, id));
      const secondOffer = await offered();
      const askedNo = await to(id, "decline-offer", alice.jar, { offer: secondOffer });
      const declined = pageOf(await to(id, "decline-offer", alice.jar, { offer: secondOffer, sure: true }));
      const after = await membershipOf(id);
      check("\"No thanks\" is asked once more first, then done: the month stays, and the membership is paused when it ends", askOf(askedNo)?.yes === "No thanks" && declined?.notice === MEMBER_WORDS.declined && after.pausedReason === "offer" && after.hostStoppedAt !== null && (declined.renewal?.lines ?? []).map(said).join(" ").includes("You said \"No thanks\""), `${told(askedNo)} / ${declined?.notice}`);
      // Put back as a running membership that renews, for what follows.
      await db.update(schema.memberships).set({ hostStoppedAt: null, pausedReason: null }).where(eq(schema.memberships.id, id));
    }

    console.log("\n4b. A host's offer of more time (plans/133): the amount goes with \"Accept\" and with \"Keep my membership\"");
    {
      const id = invitedAlice.membershipId;
      // As the host's "Offer more time" writes it (written straight into the database here).
      const offeredMore = async () => {
        const offerId = randomUUID();
        await db.update(schema.memberships).set({ moreOfferId: offerId, moreOfferMonthId: aliceMonth, moreOfferMinutes: 240, moreOfferedAt: new Date() }).where(eq(schema.memberships.id, id));
        return offerId;
      };
      const first = await offeredMore();
      const shown = (await screen(id, alice.jar)).body;
      check(
        "the offer is shown with its amount; \"Accept\" has its question with the amount and the day, \"No thanks\" has none; the app's own check of the answer takes it",
        shown?.more?.offerId === first && shown.more.amount === 12000 && said(shown.more.words).startsWith("4 hours a month for $120.00, instead of 2 hours for $60.00. It would start with your next month, on ") && shown.more.accept?.button === "Accept 4 hours a month" && said(shown.more.accept.sure.words).includes("you pay $120.00 a month for 4 hours") && shown.more.accept.sure.yes === "Yes, accept" && shown.more.decline?.button === "No thanks" && isMembership(shown),
        `the app takes it: ${isMembership(shown)}; accept: ${JSON.stringify(shown?.more?.accept ?? null)}; decline: ${JSON.stringify(shown?.more?.decline ?? null)}; amount: ${shown?.more?.amount}`,
      );
      const declined = pageOf(await to(id, "decline-more", alice.jar, { offer: first }));
      const afterNo = await membershipOf(id);
      check("\"No thanks\" changes nothing: her time and her renewal are as they were", declined?.notice === MEMBER_WORDS.moreDeclined && afterNo.moreOfferId === null && afterNo.ownMinutes === MINUTES && afterNo.hostStoppedAt === null && declined.more === null, declined?.notice ?? "");
      const second = await offeredMore();
      const asked = await to(id, "accept-more", alice.jar, { offer: second, amount: 12000 });
      const less = await to(id, "accept-more", alice.jar, { offer: second, amount: 6000, sure: true });
      const none = await to(id, "accept-more", alice.jar, { offer: second, sure: true });
      const untouched = await membershipOf(id);
      check("accepting is asked once more first; with a smaller amount than it costs, or with none, nothing is agreed", askOf(asked)?.yes === "Yes, accept" && sentence(less) === MEMBER_WORDS.moreAmountChanged && sentence(none) === MEMBER_WORDS.moreAmountChanged && untouched.ownMinutes === MINUTES && untouched.moreOfferId === second, `${told(asked)} / ${told(less)} / ${told(none)}`);
      const acceptedReply = await to(id, "accept-more", alice.jar, { offer: second, amount: 12000, sure: true });
      const accepted = pageOf(acceptedReply);
      const mine = await membershipOf(id);
      check("accepted with the amount shown: 4 hours from the next month, one new agreement, nothing charged today", accepted?.notice === MEMBER_WORDS.moreAccepted && mine.ownMinutes === 240 && mine.moreOfferId === null && (await agreementsOf(id)).filter((agreement) => agreement.kind === "more_time").length === 1 && said(accepted.renewal?.lines[0]).startsWith("$120.00 on "), told(acceptedReply));

      await to(id, "cancel", alice.jar);
      const cancelled = (await screen(id, alice.jar)).body;
      const oldKeep = await to(id, "keep", alice.jar, { amount: 6000 });
      const blindKeep = await to(id, "keep", alice.jar);
      check("\"Keep my membership\" is sent with what a next month costs; pressed with the old amount, or with none, it brings nothing back", cancelled?.keep?.amount === 12000 && sentence(oldKeep) === MEMBER_WORDS.keepAmountChanged && sentence(blindKeep) === MEMBER_WORDS.keepAmountUnseen && (await membershipOf(id)).memberStoppedAt !== null, `${cancelled?.keep?.amount} / ${told(oldKeep)} / ${told(blindKeep)}`);
      const keptReply = await to(id, "keep", alice.jar, { amount: 12000 });
      check("with the amount shown, it is kept", pageOf(keptReply)?.notice === MEMBER_WORDS.kept && (await membershipOf(id)).memberStoppedAt === null, told(keptReply));
      // Put back at her time, for what follows.
      await db.update(schema.memberships).set({ ownMinutes: MINUTES }).where(eq(schema.memberships.id, id));
    }

    // ----------------------------------------------------------------------
    console.log("\n5. \"Cancel now\", while a month's amount is only held");
    {
      const asked = await to(bobs.membershipId, "cancel-now", bob.jar, { month: bobs.monthId });
      const untouched = (await monthOf(bobs.monthId)).status === "held" && (await membershipOf(bobs.membershipId)).status === "active";
      const wrongMonth = await to(bobs.membershipId, "cancel-now", bob.jar, { month: randomUUID(), sure: true });
      const noMonth = await to(bobs.membershipId, "cancel-now", bob.jar, { sure: true });
      const done = pageOf(await to(bobs.membershipId, "cancel-now", bob.jar, { month: bobs.monthId, sure: true }));
      const month = await monthOf(bobs.monthId);
      const intent = await stripe().paymentIntents.retrieve(month.stripePaymentIntentId!);
      check("asked once more first, with nothing done; for another month, or for none, refused", askOf(asked)?.title === MEMBER_WORDS.sureCancelNowTitle && untouched && refusal(wrongMonth) === "not_valid" && sentence(wrongMonth) === MEMBER_WORDS.movedOnCancel && refusal(noMonth) === "not_valid", `${told(asked)} / ${told(wrongMonth)} / ${told(noMonth)}`);
      check("then done: paused today, nothing charged, the hold let go at Stripe, and the receipt says why", done?.notice === MEMBER_WORDS.cancelledNow && done.status === "paused" && month.endedHow === "cancel_now" && intent.status === "canceled" && lines(done).includes("Paused, because you cancelled it.") && said(done.receipts.months[0].lines[0]).includes("Nothing was charged, because you chose \"Cancel now\"."), `${done?.notice} / ${intent.status}`);
      const second = await to(bobs.membershipId, "cancel-now", bob.jar, { month: bobs.monthId, sure: true });
      check("a second press is refused in the server's sentence, never said as done", refusal(second) === "not_valid", told(second));
    }

    // ----------------------------------------------------------------------
    console.log("\n6. Paused with an account: the member's, and the host's; resuming");
    const caras = await member(cara);
    {
      const id = invitedAlice.membershipId;
      /** An account is paused as the founder's step pauses it, as far as memberships go: the account, its memberships in the same step, then their clean-up. */
      const pauseAccount = async (userId: string) => {
        const changed = await db.transaction(async (tx) => {
          await tx.update(schema.user).set({ pausedAt: new Date(), pausedReason: "a check" }).where(eq(schema.user.id, userId));
          return S.pauseMembershipsOf(tx, userId, new Date());
        });
        for (const changedId of changed) await E.cleanUpEnding(changedId, new Date());
      };
      const lift = (userId: string) => db.update(schema.user).set({ pausedAt: null, pausedReason: null }).where(eq(schema.user.id, userId));
      await pauseAccount(alice.id);
      const hers = (await screen(id, alice.jar)).body;
      const refusedPaused = await to(id, "resume", alice.jar, { requestId: randomUUID(), agreed: true, wording: MEMBERSHIP_WORDING_VERSION, offerVersion: 1, shown: { price: MEMBER_PRICE, minutes: MINUTES } });
      // "Cancel within 14 days" pressed from a screen left open, while her account is paused: the door lets a paused
      // person cancel, and the money function refuses, because the membership is paused with the account.
      const pausedPress = await to(id, "cancel-14-days", alice.jar, { month: aliceMonth, sure: true });
      check("while her account is paused there is no \"Cancel within 14 days\", and a confirmed press reaches the money function and is refused in its sentence for a paused membership", hers !== null && hers.cancel === null && refusal(pausedPress) === "not_valid" && sentence(pausedPress) === F.WHY_FOR_MEMBER.paused && (await membershipOf(id)).status === "paused" && (await membershipOf(id)).fourteenAskedAt === null, told(pausedPress));
      await pauseAccount(host.id);
      const carasPage = (await screen(caras.membershipId, cara.jar)).body;
      const sameSentence = "Paused, because one of the two accounts was paused.";
      check("paused with the member's account, and paused with the host's: the same sentence for both, never which account", lines(hers).includes(sameSentence) && lines(carasPage).includes(sameSentence) && hers?.status === "paused" && carasPage?.status === "paused" && !/your account|the host's account|her account/i.test(`${lines(hers)} ${lines(carasPage)}`), `${lines(hers)} // ${lines(carasPage)}`);
      const refusedHost = await to(caras.membershipId, "resume", cara.jar, { requestId: randomUUID(), agreed: true, wording: MEMBERSHIP_WORDING_VERSION, offerVersion: 1, shown: { price: MEMBER_PRICE, minutes: MINUTES } });
      check("resuming is refused while the pause lasts: a paused member at the door, a member of a paused host by the money function; and neither is offered it", refusal(refusedPaused) === "paused" && hers?.resume === null && refusal(refusedHost) === "not_valid" && carasPage?.resume === null && (await membershipOf(caras.membershipId)).status === "paused", `${told(refusedPaused)} / ${told(refusedHost)}`);
      check("a paused member can still see their membership and its receipts", hers !== null && hers.receipts.months.length === 1 && refusal((await list(alice.jar)).reply) === "an answer");

      // Money on its way back to the card (decision 11): the unused time of the paid month is owed back by the pause
      // (and so is the time of her coming call, which the pause cancelled). Every line of the month is moved together.
      const owed = await db.select().from(schema.membershipRefunds).where(eq(schema.membershipRefunds.monthId, aliceMonth));
      const move = (values: { status?: string; lastFailedAt?: Date | null; finishedAt?: Date | null }) => db.update(schema.membershipRefunds).set(values).where(eq(schema.membershipRefunds.monthId, aliceMonth));
      const linesNow = async () => (await screen(id, alice.jar)).body?.receipts.months.flatMap((month) => month.payBacks) ?? [];
      const all = (found: Awaited<ReturnType<typeof linesNow>>, state: string, words: string) => found.length === owed.length && found.every((line) => line.state === state && said(line.words).includes(words));
      const asOwed = await linesNow();
      await move({ lastFailedAt: new Date() });
      const asWaiting = await linesNow();
      const webWaiting = await site(`/memberships/${id}`, alice.jar);
      await move({ status: "at_stripe", lastFailedAt: null });
      const asOnItsWay = await linesNow();
      await move({ status: "done", finishedAt: new Date() });
      const asPaid = await linesNow();
      check(
        "the unused time is owed back line by line: owed, then waiting for a person after a failed try, on its way, and paid only once the books call it paid",
        owed.length > 0 && all(asOwed, "owed", "is being paid back to your card") && all(asWaiting, "waiting", "could not be sent yet") && all(asOnItsWay, "on_its_way", "is being paid back to your card") && all(asPaid, "paid", "paid back to your card") && ![...asOwed, ...asWaiting, ...asOnItsWay].some((line) => /\d paid back to your card/.test(said(line.words))),
        `${owed.length} lines: ${[asOwed, asWaiting, asOnItsWay, asPaid].map((found) => found.map((line) => line.state).join("+")).join(" / ")}`,
      );
      check("the website's page says the same new sentence for a pay-back that could not be sent", webWaiting.includes("is to be paid back to your card, and could not be sent yet."));
      // (Back to "owed", as the books had it: the lines are removed with everything else at the end.)
      await move({ status: "owed", finishedAt: null });

      // The pauses are lifted. The host has raised her member price meanwhile: the member comes back at the old one.
      await lift(alice.id);
      await lift(host.id);
      await db.update(schema.membershipOffers).set({ pricePer15Cents: 900, version: sql`${schema.membershipOffers.version} + 1` }).where(eq(schema.membershipOffers.hostId, host.id));
      const back = (await screen(id, alice.jar)).body;
      const resume = back?.resume ?? null;
      check("resuming shows the terms the server gives: the time she had, at the lower of her old price and the host's price today", resume?.shown.price === MEMBER_PRICE && resume.shown.minutes === MINUTES && resume.terms.headline === `$60.00 a month for 2 hours of talk time with ${hostName}` && said(resume.lines[0]).startsWith("Your membership was paused because one of the two accounts was paused, so you come back as you were") && resume.wording === MEMBERSHIP_WORDING_VERSION, `${resume?.shown.price} ${resume?.shown.minutes} / ${resume?.terms.headline}`);
      const sending = { requestId: resume?.requestId ?? randomUUID(), agreed: true, wording: resume?.wording, offerVersion: resume?.offerVersion };
      const untrue = await to(id, "resume", alice.jar, { ...sending, requestId: randomUUID(), shown: { price: 900, minutes: MINUTES } });
      const noTerms = await to(id, "resume", alice.jar, { ...sending, requestId: randomUUID() });
      check("terms that are no longer true, and no terms at all: refused, nothing started", refusal(untrue) === "not_valid" && sentence(untrue).startsWith("What you would come back with has changed") && refusal(noTerms) === "not_valid" && (await membershipOf(id)).status === "paused", `${told(untrue)} / ${told(noTerms)}`);
      const resumed = payOf(await to(id, "resume", alice.jar, { ...sending, shown: resume?.shown }));
      if (resumed) await sheet(resumed.month);
      const running = resumed ? pageOf(await to(id, "pay-check", alice.jar, { month: resumed.month })) : null;
      const newMonth = resumed ? await monthOf(resumed.month) : null;
      check("with the terms shown: a new month at the old price and time, held with the card sheet", running?.status === "active" && newMonth?.pricePer15Cents === MEMBER_PRICE && newMonth.includedMinutes === MINUTES && newMonth.status === "held" && newMonth.appStartedAt !== null, `${running?.status} / ${newMonth?.pricePer15Cents} ${newMonth?.status}`);
      if (resumed) aliceMonth = resumed.month;
      await db.update(schema.membershipOffers).set({ pricePer15Cents: MEMBER_PRICE, version: sql`${schema.membershipOffers.version} + 1` }).where(eq(schema.membershipOffers.hostId, host.id));
    }

    // ----------------------------------------------------------------------
    console.log("\n7. A customer with an open bank dispute: the apps' sentence, on every step that would start something new to pay");
    const invitedDan = await invite(dan);
    {
      const open = async (customer: Person) => {
        const id = `du_made_up_${RUN}_${customer.id.slice(0, 6)}`;
        disputeIds.push(id);
        await db.insert(schema.disputes).values({ id, paymentId: payments.get(customer.id)!, hostId: host.id, customerId: customer.id, amountCents: 1000, reason: "fraudulent", stage: "chargeback", status: "needs_response", openedAt: new Date(), stageBeganAt: new Date() });
      };
      await open(dan);
      await open(cara);
      const join = await to(invitedDan.membershipId, "join", dan.jar, { invite: invitedDan.inviteId, requestId: randomUUID(), agreed: true, wording: MEMBERSHIP_WORDING_VERSION });
      const carasResume = (await screen(caras.membershipId, cara.jar)).body?.resume ?? null;
      const resume = await to(caras.membershipId, "resume", cara.jar, { requestId: randomUUID(), agreed: true, wording: MEMBERSHIP_WORDING_VERSION, offerVersion: carasResume?.offerVersion, shown: carasResume?.shown });
      check("joining and resuming are refused in the sentence the server sends the apps (email and the website, never \"your messages\"), with nothing written", refusal(join) === "not_valid" && sentence(join) === STOPPED_IN_APP && refusal(resume) === "not_valid" && sentence(resume) === STOPPED_IN_APP && (await membershipOf(invitedDan.membershipId)).status === "invited" && (await membershipOf(caras.membershipId)).status === "paused" && !/your messages say|bank|dispute/i.test(STOPPED_IN_APP), `${told(join)} / ${told(resume)}`);
      check("seeing the membership is not stopped by it", (await screen(caras.membershipId, cara.jar)).body?.status === "paused");
      await db.delete(schema.disputes).where(inArray(schema.disputes.id, disputeIds));
    }

    // ----------------------------------------------------------------------
    console.log("\n8. Every address in each position of the apps' switch, with the founder's switch and the host's offer on and off");
    {
      const id = invitedAlice.membershipId; // Alice: active, her new month only held
      const paying = (step: string, body: unknown, who = alice, membershipId = id) => to(membershipId, step, who.jar, body);
      /** One round: what each address answers as the switches stand. */
      async function round(position: "on" | "use_only" | "off", founder: boolean, offer: boolean) {
        await setSwitches({ appMemberships: position });
        await (founder ? founderOn() : founderOff());
        await offerOn(offer);
        const label = `${position}, the founder's switch ${founder ? "on" : "off"}, her offer ${offer ? "on" : "off"}`;
        const hers = await screen(id, alice.jar);
        const mine = await list(alice.jar);
        // Cancelling and taking it back again, so that the next round finds the same membership.
        const cancelled = await to(id, "cancel", alice.jar);
        const stopped = (await membershipOf(id)).memberStoppedAt !== null;
        await db.update(schema.memberships).set({ memberStoppedAt: null }).where(eq(schema.memberships.id, id));
        check(`${label}: seeing and cancelling work`, hers.body?.status === "active" && hers.body.cancel?.atEnd !== null && hers.body.cancel?.now !== null && mine.body?.memberships.some((one) => one.id === id) === true && pageOf(cancelled)?.notice === MEMBER_WORDS.cancelled && stopped, `${told(hers.reply)} / ${told(cancelled)}`);
        // (The apps' position rules what the door refuses; the other two switches are the money functions' to refuse.)
        const invited = await screen(invitedDan.membershipId, dan.jar);
        const join = await paying("join", { invite: invitedDan.inviteId, requestId: randomUUID(), agreed: false, wording: MEMBERSHIP_WORDING_VERSION }, dan, invitedDan.membershipId);
        const resume = await paying("resume", { requestId: randomUUID(), agreed: false, wording: MEMBERSHIP_WORDING_VERSION, offerVersion: 1, shown: { price: MEMBER_PRICE, minutes: MINUTES } }, cara, caras.membershipId);
        const pay = await paying("pay", { month: aliceMonth });
        const payCheck = await paying("pay-check", { month: aliceMonth });
        const keep = await paying("keep", {});
        const accept = await paying("accept-offer", { offer: randomUUID(), sure: true });
        const decline = await paying("decline-offer", { offer: randomUUID(), sure: true });
        const page = await hostPage(handle, alice.jar);
        const start = page?.membership?.member?.times[0]?.startsAt ?? new Date(Date.now() + 3 * DAY).toISOString();
        const read = await summary(handle, alice.jar, start);
        // (Sent without the version of its words, so that where it is let through nothing is booked and no money taken.)
        const booking = await book(handle, alice.jar, { start, length: 30, requestKey: randomUUID(), seen: read.body?.kind === "ok" ? read.body.seen : { price: MEMBER_PRICE, freeCancel: 0 } });
        const codes = [join, resume, pay, payCheck, keep, accept].map(refusal);
        if (position === "on") {
          // Nothing is switched off for the apps: each step is the money function's own to take or refuse (an unticked
          // box, nothing to keep, an offer that is not open, memberships not open for this host).
          check(`${label}: no step is refused as switched off; each is the money function's own to take or refuse`, !codes.includes("switched_off") && refusal(decline) !== "switched_off" && invited.body?.status === "invited" && (founder && offer ? invited.body.join !== null : true) && refusal(read.reply) === "an answer" && refusal(booking) === "not_valid" && sentence(booking).startsWith("The words about this booking have changed"), `${codes.join(",")} / ${told(booking)}`);
        } else if (position === "use_only") {
          check(`${label}: joining, resuming, paying, asking about a payment, keeping and accepting are refused as switched off; "No thanks" is not; no invitation is shown`, codes.every((code) => code === "switched_off") && refusal(decline) === "not_valid" && refusal(invited.reply) === "not_found" && hers.body?.keep === null && hers.body.pay === null, `${codes.join(",")} / ${told(decline)} / ${told(invited.reply)}`);
          check(`${label}: a booking that would take the held month's money is refused, and its times are not offered`, read.body?.kind === "gone" && refusal(booking) === "switched_off" && page?.membership?.member?.canBook === false && hers.body?.book === null && (await monthOf(aliceMonth)).status === "held", `${read.body?.kind} / ${told(booking)}`);
        } else {
          check(`${label}: every membership address but seeing and cancelling is refused as switched off, and her page says nothing of a membership`, codes.every((code) => code === "switched_off") && refusal(decline) === "switched_off" && refusal(invited.reply) === "not_found" && refusal(read.reply) === "switched_off" && refusal(booking) === "switched_off" && page?.membership === null, `${codes.join(",")} / ${told(decline)} / ${told(read.reply)}`);
        }
      }
      for (const position of ["on", "use_only", "off"] as const) {
        for (const [founder, offer] of [[true, true], [false, true], [true, false]] as const) await round(position, founder, offer);
      }
      await founderOn();
      await offerOn(true);

      // The middle position with a month that is paid: booking from it is allowed.
      await setSwitches({ appMemberships: "on" });
      const before8 = (await hostPage(handle, alice.jar))?.membership?.member?.times ?? [];
      const firstTime = before8[0]?.startsAt ?? "";
      const firstSummary = (await summary(handle, alice.jar, firstTime)).body;
      const firstOk = firstSummary?.kind === "ok" ? firstSummary : null;
      const taking = await book(handle, alice.jar, { start: firstTime, length: 30, requestKey: firstOk?.requestKey ?? randomUUID(), wordsVersion: firstOk?.wordsVersion, seen: firstOk?.seen });
      await setSwitches({ appMemberships: "use_only" });
      const paidPage = await hostPage(handle, alice.jar);
      const nextTime = paidPage?.membership?.member?.times[0]?.startsAt ?? "";
      const nextSummary = (await summary(handle, alice.jar, nextTime)).body;
      const nextOk = nextSummary?.kind === "ok" ? nextSummary : null;
      const fromPaid = await book(handle, alice.jar, { start: nextTime, length: 30, requestKey: nextOk?.requestKey ?? randomUUID(), wordsVersion: nextOk?.wordsVersion, seen: nextOk?.seen });
      // Her ways of cancelling as the screen gives them now: there must be some, and "Cancel now" not among them.
      const cancelling = (await screen(id, alice.jar)).body?.cancel ?? null;
      check("in the middle position a booking from time that is already paid is made, and \"Cancel now\" is no longer there to offer", (taking.json as AppMemberBooked | null)?.outcome === "booked" && (await monthOf(aliceMonth)).status === "running" && paidPage?.membership?.member?.canBook === true && nextOk !== null && (fromPaid.json as AppMemberBooked | null)?.outcome === "booked" && cancelling !== null && cancelling.atEnd !== null && cancelling.now === null, `${told(taking)} / ${told(fromPaid)} / ${cancelling === null ? "no way to cancel" : cancelling.now === null ? "no Cancel now" : "Cancel now offered"}`);
      const unknown: string[] = [];
      for (const position of ["on", "use_only", "off"] as const) unknown.push(await setSwitches({ appMemberships: position }).then(async () => refusal(await to(id, "refund", alice.jar))));
      check("an address that does not exist is \"not found\" in every position", unknown.length === 3 && unknown.every((code) => code === "not_found"), unknown.join(","));
    }

    // ----------------------------------------------------------------------
    console.log("\n9. Turning the switch to a stricter position: what an app had begun");
    {
      await setSwitches({ appMemberships: "on" });
      // Two card steps begun in the app: Eve's is still open on her phone; Dan's sheet has already paid.
      const invitedEve = await invite(eve);
      const evePay = payOf(await to(invitedEve.membershipId, "join", eve.jar, { invite: invitedEve.inviteId, requestId: randomUUID(), agreed: true, wording: MEMBERSHIP_WORDING_VERSION }));
      const danPay = payOf(await to(invitedDan.membershipId, "join", dan.jar, { invite: invitedDan.inviteId, requestId: randomUUID(), agreed: true, wording: MEMBERSHIP_WORDING_VERSION }));
      if (!evePay || !danPay) throw new Error("The two test card steps could not be begun in the app.");
      check("the card step of someone who joins carries no offer to approve: there is no saved card yet (plans/66)", evePay.approve === undefined && danPay.approve === undefined);
      await sheet(danPay.month);
      // A month of a running membership that did not go through, which its member began to pay again in an app
      // (written straight into the database: our own record only, with no payment at Stripe).
      const [agreement] = await agreementsOf(bobs.membershipId);
      const [unpaid] = await db.insert(months).values({ membershipId: bobs.membershipId, period: 99, number: 99, agreementId: agreement.id, originKey: `appmember:${RUN}`, pricePer15Cents: MEMBER_PRICE, includedMinutes: MINUTES, totalCents: 6000, feePercentBps: 0, feeFixedCents: 0, feeForeignCardBps: 0, firstFailedAt: new Date(), giveUpAt: new Date(Date.now() + 7 * DAY), appStartedAt: new Date() }).returning();

      const turn = await turnAppMemberships("use_only");
      const eves = await monthOf(evePay.month);
      const dans = await monthOf(danPay.month);
      const evesIntent = await stripe().paymentIntents.retrieve(eves.stripePaymentIntentId!);
      check("the card step that was still open is ended: its payment cancelled at Stripe, nothing charged, and she is invited as before", turn.stricter && turn.ended === 1 && eves.endedHow === "app_switch" && evesIntent.status === "canceled" && (await membershipOf(invitedEve.membershipId)).status === "invited", `${JSON.stringify(turn)} / ${eves.endedHow} / ${evesIntent.status}`);
      check("the payment that was already sent is recorded as the bank shows it: held, and he is a member", turn.settled === 1 && dans.status === "held" && (await membershipOf(invitedDan.membershipId)).status === "active", `${dans.status}`);
      check("a member's paying again for a month that did not go through is not cancelled (that would pause the membership): it is counted as left open", turn.left === 1 && (await monthOf(unpaid.id)).endedHow === null, JSON.stringify(turn));
      const refusedAfter = await to(invitedEve.membershipId, "join", eve.jar, { invite: invitedEve.inviteId, requestId: randomUUID(), agreed: true, wording: MEMBERSHIP_WORDING_VERSION });
      // The mark itself is read: of her membership's months, only the card step that was ended carries one.
      const marked = (await db.select({ id: months.id, at: months.appStartedAt }).from(months).where(eq(months.membershipId, invitedEve.membershipId))).filter((month) => month.at !== null).map((month) => month.id);
      check("after the turn no app can begin a payment: the card step again is refused, and no further month is marked as begun in an app", refusal(refusedAfter) === "switched_off" && (await membershipOf(invitedEve.membershipId)).status === "invited" && marked.length === 1 && marked[0] === evePay.month, `${told(refusedAfter)} / ${marked.length} marked`);
      // What the turn does when a hold was recorded between its look at Stripe and its ending of the card step:
      // the ending step itself, sent to a month that is held in our record, leaves it alone and says so.
      const endedHeld = await C.abandonIfStillToPay(danPay.month, "app_switch", new Date());
      const dansAfter = await monthOf(danPay.month);
      const dansIntent = await stripe().paymentIntents.retrieve(dansAfter.stripePaymentIntentId!);
      check("a month whose hold is in our record when the turn's ending reaches it is left alone: still held, here and at Stripe, and he is still a member", endedHeld === false && dansAfter.status === "held" && dansAfter.endedHow === null && dansIntent.status === "requires_capture" && (await membershipOf(invitedDan.membershipId)).status === "active", `${endedHeld} / ${dansAfter.status} ${dansAfter.endedHow} / ${dansIntent.status}`);
      check("the sheet that was open can pay nothing: its payment is gone at Stripe", evesIntent.status === "canceled" && evesIntent.amount_received === 0);
      const again = await turnAppMemberships("use_only");
      check("saving the same position again goes on where it was left: nothing is ended twice", again.ended === 0 && again.settled === 0 && again.left === 1 && !again.stricter, JSON.stringify(again));
      await db.delete(months).where(eq(months.id, unpaid.id));
      const web = await site(`/memberships/${invitedDan.membershipId}`, dan.jar);
      check("on the website nothing has changed for either of them: his membership's page reads as any member's", web.includes("2 hours left this month") && web.includes("held on your card, not yet taken"));
    }

    // ----------------------------------------------------------------------
    console.log("\n10. \"Cancel within 14 days\": the button only while the server says it is open, its question, and the press");
    {
      // Dan joined in the app in part 9: a new member on his first day, his first month only held. (Alice's
      // membership was resumed, Bob's is paused by "Cancel now", Cara's is paused with an account.)
      const id = invitedDan.membershipId;
      const monthId = (await membershipOf(id)).currentMonthId ?? "";
      const first = await monthOf(monthId);
      if (!first?.authorisedAt) throw new Error("The test member's first month is not held, so \"Cancel within 14 days\" cannot be checked.");
      const joinedAt = first.authorisedAt;
      const press = (body: unknown, who: Person = dan, membershipId = id) => to(membershipId, "cancel-14-days", who.jar, body);
      const confirmed = { month: monthId, sure: true };
      /** What an answer said, for a failed check: a screen's notice, or a refusal's code and sentence. */
      const outcome = (reply: Reply) => pageOf(reply)?.notice ?? told(reply);
      const noButton = (page: AppMembership | null) => page !== null && (page.cancel?.fourteen ?? null) === null;
      /** The membership runs as before, and no request is on record. */
      const untouched = async () => {
        const mine = await membershipOf(id);
        return mine.status === "active" && mine.fourteenAskedAt === null && mine.fourteenMonthId === null;
      };
      /** Every answer of this part, for the last check: what the app was sent, as text. */
      const sentToApp: string[] = [];
      const kept = <T,>(answer: T): T => {
        sentToApp.push(JSON.stringify(answer));
        return answer;
      };

      const open = kept((await screen(id, dan.jar)).body);
      const button = open?.cancel?.fourteen ?? null;
      const explained = said(button?.words);
      check(
        "a new member's screen has the button beside the other two ways, with its month, the explanation that names the last day (UTC) and says a held amount is let go, and its question with \"Not yet\"",
        button !== null && button.button === MEMBER_WORDS.fourteenButton && button.month === monthId && explained.startsWith(`"Cancel within 14 days" is for a new membership, until the end of ${new Date(`${F.lastDayFor(joinedAt)}T00:00:00Z`).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" })} (UTC). It ends your membership at once, for good: to come back you would need a new invitation from ${hostName}.`) && explained.includes("is still only held on your card at that moment, it is let go and nothing is charged") && button.sure.title === MEMBER_WORDS.sureFourteenTitle && said(button.sure.words) === explained && button.sure.yes === MEMBER_WORDS.fourteenButton && button.sure.no === "Not yet" && open?.cancel?.atEnd != null && open.cancel.now != null && open.refreshSeconds === null && isMembership(open),
        explained.slice(0, 160),
      );
      const web = await site(`/memberships/${id}`, dan.jar);
      check("the website's page says the same explanation for him, word for word, beside the same button", button !== null && web.includes(asSite(button.words)) && web.includes(MEMBER_WORDS.fourteenButton), asSite(button?.words).slice(0, 160));

      const inEach: string[] = [];
      for (const position of ["on", "use_only", "off"] as const) {
        await setSwitches({ appMemberships: position });
        const shown = (await screen(id, dan.jar)).body?.cancel?.fourteen ?? null;
        const asked = await press({ month: monthId });
        const question = kept(askOf(asked));
        inEach.push(`${position}: ${shown?.month === monthId && question?.title === MEMBER_WORDS.sureFourteenTitle && said(question.words) === explained ? "as it should be" : `${shown ? "the button" : "no button"}, ${told(asked)}`}`);
      }
      check("in each position of the apps' switch the button is there, and the step sent without \"sure\" answers with the question, is never \"switched off\", and changes nothing", inEach.every((line) => line.endsWith(": as it should be")) && (await untouched()), inEach.join(" / "));

      const byStranger = await press(confirmed, stranger);
      const byAnotherMember = await press(confirmed, bob);
      const otherMonth = await press({ month: randomUUID(), sure: true });
      const noMonth = await press({ sure: true });
      check(
        "a stranger's press, and another member's, is \"not found\"; a confirmed press that names another month, or none, is refused; nothing changes and nothing is put on record",
        refusal(byStranger) === "not_found" && refusal(byAnotherMember) === "not_found" && refusal(otherMonth) === "not_valid" && sentence(otherMonth) === F.MOVED_ON && refusal(noMonth) === "not_valid" && sentence(noMonth) === F.MOVED_ON && (await untouched()),
        `${told(byStranger)} / ${told(byAnotherMember)} / ${told(otherMonth)} / ${told(noMonth)}`,
      );

      // A payment with a problem (played by the month's own mark), while no request exists.
      await db.update(months).set({ problem: "Stripe took $20.00 of $60.00." }).where(eq(months.id, monthId));
      const troubled = kept((await screen(id, dan.jar)).body);
      const troubledUnasked = await press({ month: monthId });
      const troubledPress = await press(confirmed);
      await db.update(months).set({ problem: null }).where(eq(months.id, monthId));
      check(
        "a payment with a problem, before any request exists: no button and nothing about a request on record; a press that was not confirmed never reaches the money function, and a confirmed one is refused in its sentence (\"please write to us\")",
        noButton(troubled) && !lines(troubled).includes("on record") && refusal(troubledUnasked) === "not_valid" && sentence(troubledUnasked) === F.MOVED_ON && refusal(troubledPress) === "not_valid" && sentence(troubledPress) === F.WHY_FOR_MEMBER.problem && (await untouched()),
        `${told(troubledUnasked)} / ${told(troubledPress)}`,
      );

      // The first month over (its end moved into the past, then put back).
      await db.update(months).set({ endsAt: new Date(Date.now() - MINUTE) }).where(eq(months.id, monthId));
      const over = (await screen(id, dan.jar)).body;
      const overPress = await press(confirmed);
      await db.update(months).set({ endsAt: first.endsAt }).where(eq(months.id, monthId));
      check("the first month over: no button, and a confirmed press is refused with the normal way of cancelling named", noButton(over) && refusal(overPress) === "not_valid" && sentence(overPress) === F.WHY_FOR_MEMBER.month_over && (await untouched()), told(overPress));

      // Day 20: the moment the bank said yes is moved back 20 days, as the website's check does.
      await db.update(months).set({ authorisedAt: new Date(joinedAt.getTime() - 20 * DAY) }).where(eq(months.id, monthId));
      const late = (await screen(id, dan.jar)).body;
      const latePress = await press(confirmed);
      check("day 20: no button, a confirmed press is refused with \"the 14 days are over\", and nothing is on record", noButton(late) && refusal(latePress) === "not_valid" && sentence(latePress) === F.DAYS_OVER_FOR_MEMBER && (await untouched()), told(latePress));

      // A request of day 10 on record, as the money function writes it down when a press passed every rule and could
      // not be finished (written into the database here; a real press that is put on record follows below).
      const day10 = new Date(Date.now() - 10 * DAY);
      const asked = { day: F.dayOf(day10), inWriting: false };
      await db.update(schema.memberships).set({ fourteenAskedAt: day10, fourteenMonthId: monthId }).where(eq(schema.memberships.id, id));
      const waiting = kept((await screen(id, dan.jar)).body);
      const waitingWeb = await site(`/memberships/${id}`, dan.jar);
      const again = waiting?.cancel?.fourteen ?? null;
      check(
        "with a request of day 10 on record the button is back on day 20, the explanation begins with the day it counts from, the screen asks again every 20 seconds, and the website says the same",
        again !== null && again.month === monthId && said(again.words).startsWith(`${MEMBER_WORDS.fourteenFor("", asked)} It ends your membership at once, for good`) && said(again.words).includes(`You pressed "Cancel within 14 days" on ${asked.day} (UTC), in time, and it could not be finished yet.`) && said(again.sure.words) === said(again.words) && waiting?.refreshSeconds === 20 && waitingWeb.includes(asSite(again.words)) && isMembership(waiting),
        `${said(again?.words).slice(0, 120)} / asks again: ${waiting?.refreshSeconds}`,
      );

      // That request, stopped by a payment problem, then by a bank's question (each played by the month's own mark).
      await db.update(months).set({ problem: "Stripe took $20.00 of $60.00." }).where(eq(months.id, monthId));
      const byProblem = kept((await screen(id, dan.jar)).body);
      const byProblemWeb = await site(`/memberships/${id}`, dan.jar);
      await db.update(months).set({ problem: null, dispute: "open" }).where(eq(months.id, monthId));
      const byBank = kept((await screen(id, dan.jar)).body);
      const bankPress = await press(confirmed);
      await db.update(months).set({ dispute: "none" }).where(eq(months.id, monthId));
      const problemLine = MEMBER_WORDS.fourteenBlocked(asked, F.BLOCKED_FOR_MEMBER.problem);
      const bankLine = MEMBER_WORDS.fourteenBlocked(asked, F.BLOCKED_FOR_MEMBER.bank);
      check(
        "stopped by a payment problem, then by a bank's question: no button, and a line that says the request is on record and what stops it (the website's paragraph, word for word); the screen does not ask again by itself, and a confirmed press is refused in the bank's sentence",
        noButton(byProblem) && lines(byProblem).includes(problemLine) && byProblemWeb.includes(problemLine) && byProblem?.refreshSeconds === null && noButton(byBank) && lines(byBank).includes(bankLine) && refusal(bankPress) === "not_valid" && sentence(bankPress) === F.WHY_FOR_MEMBER.bank && (await membershipOf(id)).status === "active",
        `${lines(byProblem).slice(0, 200)} // ${lines(byBank).slice(0, 200)} // ${told(bankPress)}`,
      );

      // Everything moved above is put back: day 1 again, and nothing on record.
      await db.update(months).set({ authorisedAt: joinedAt }).where(eq(months.id, monthId));
      await db.update(schema.memberships).set({ fourteenAskedAt: null, fourteenMonthId: null }).where(eq(schema.memberships.id, id));

      // His first booking, in the app with the switch on, takes the month's money.
      await setSwitches({ appMemberships: "on" });
      const start = (await hostPage(handle, dan.jar))?.membership?.member?.times[0]?.startsAt ?? "";
      const read = (await summary(handle, dan.jar, start)).body;
      const summed = read?.kind === "ok" ? read : null;
      const booking = await book(handle, dan.jar, { start, length: 30, requestKey: summed?.requestKey ?? randomUUID(), wordsVersion: summed?.wordsVersion, seen: summed?.seen });
      const booked = booking.status === 200 ? (booking.json as AppMemberBooked) : null;
      const paid = kept((await screen(id, dan.jar)).body);
      check(
        "once his first booking has taken the month's money, the explanation says what goes back to the card and what stays paid for",
        booked?.outcome === "booked" && (await monthOf(monthId)).status === "running" && said(paid?.cancel?.fourteen?.words).includes("What you paid for this month goes back to your card, except for time you have used and for a call you cancelled late or missed that was already charged; those stay paid for at the member price.") && paid?.cancel?.now === null,
        `${told(booking)} / ${said(paid?.cancel?.fourteen?.words).slice(0, 120)}`,
      );

      // "Not finished yet", with NO request on record: a mark that the month's money is being taken at this very
      // moment, written into the database. (The taking is only played: the month's money was taken by the booking.)
      const [taking] = await db.insert(schema.moneyOperations).values({ monthId, kind: "capture", label: `monthcapture:${monthId}:appmember-${RUN}`, params: JSON.stringify({ intentId: first.stripePaymentIntentId, amountCents: 6000 }) }).returning();
      const whileTaking = await press(confirmed);
      const pending = kept(pageOf(whileTaking));
      const recorded = await membershipOf(id);
      check(
        "pressed while the month's money is being taken, with nothing on record before: answered with the screen and \"not cancelled yet\", not with a refusal; the membership runs on, and this press is on record with its month",
        pending !== null && pending.notice === F.BEING_TAKEN && pending.status === "active" && pending.cancel?.fourteen?.month === monthId && recorded.fourteenAskedAt !== null && said(pending.cancel.fourteen.words).startsWith(`You pressed "Cancel within 14 days" on ${F.dayOf(recorded.fourteenAskedAt)} (UTC), in time,`) && pending.refreshSeconds === 20 && recorded.status === "active" && recorded.fourteenMonthId === monthId && isMembership(pending),
        outcome(whileTaking),
      );
      if (!recorded.fourteenAskedAt) throw new Error("The press was not put on record, so a later press that counts from it cannot be checked.");

      // Twenty days on: the day of joining and the moment on record are both moved back 20 days. The record is the
      // one the app's press made; only its clock is moved.
      await db.update(months).set({ authorisedAt: new Date(joinedAt.getTime() - 20 * DAY) }).where(eq(months.id, monthId));
      await db.update(schema.memberships).set({ fourteenAskedAt: new Date(recorded.fourteenAskedAt.getTime() - 20 * DAY) }).where(eq(schema.memberships.id, id));
      const retried = await press(confirmed);
      const stillPending = kept(pageOf(retried));
      check(
        "a confirmed press after day 14 counts from that record: \"not cancelled yet\" again while the money is being taken, never \"the 14 days are over\", and the button stays",
        stillPending !== null && stillPending.notice === F.BEING_TAKEN && stillPending.cancel?.fourteen?.month === monthId && (await membershipOf(id)).status === "active",
        outcome(retried),
      );
      // (The taking that was only played is taken away again.)
      await db.delete(schema.moneyOperations).where(eq(schema.moneyOperations.id, taking.id));

      // The real press, on that day 20, with the apps' switch off, sent twice at the same moment.
      await setSwitches({ appMemberships: "off" });
      const both = await Promise.all([press(confirmed), press(confirmed)]);
      const ended = await membershipOf(id);
      const saidDone = both.filter((reply) => pageOf(reply)?.notice === MEMBER_WORDS.fourteenDone && pageOf(reply)?.status === "ended");
      const saidEnded = both.filter((reply) => refusal(reply) === "not_valid" && sentence(reply) === F.WHY_FOR_MEMBER.ended);
      for (const reply of saidDone) kept(pageOf(reply));
      check(
        "the real press, with the switch off, sent twice at the same moment: each says done, or the later one \"already ended\"; the membership has ended once, by the member, as a cancelling within 14 days that was asked in time",
        saidDone.length >= 1 && saidDone.length + saidEnded.length === 2 && ended.status === "ended" && ended.endedReason === F.FOURTEEN_DAYS_REASON && ended.endedBy === dan.id,
        `${both.map(outcome).join(" / ")} / ${ended.status}`,
      );
      const [hisBooking] = booked ? await db.select({ callId: schema.bookings.callId }).from(schema.bookings).where(eq(schema.bookings.id, booked.id)) : [];
      const [hisCall] = hisBooking?.callId ? await db.select({ cancelledAt: schema.calls.cancelledAt }).from(schema.calls).where(eq(schema.calls.id, hisBooking.callId)) : [];
      const backLines = await db.select().from(schema.membershipRefunds).where(eq(schema.membershipRefunds.monthId, monthId));
      const endedEmails = await db.select({ body: schema.emailOutbox.body }).from(schema.emailOutbox).where(and(eq(schema.emailOutbox.to, dan.email), like(schema.emailOutbox.subject, "%has ended%")));
      check(
        "his coming call was cancelled first, so the whole month goes back to his card in one line, under the ending's own key; and he has one email that it ended, which says he cancelled within the 14 days",
        Boolean(hisCall?.cancelledAt) && backLines.length === 1 && backLines[0].sourceKey === `ending:${monthId}` && backLines[0].amountCents === 6000 && endedEmails.length === 1 && endedEmails[0].body.includes("You cancelled your new membership within 14 days of joining."),
        `the call ${hisCall?.cancelledAt ? "cancelled" : "not cancelled"} / ${backLines.map((line) => `${line.sourceKey === `ending:${monthId}` ? "the ending's key" : "another key"}: ${line.amountCents}`).join(", ") || "no line"} / ${endedEmails.length} email(s)`,
      );
      const after = kept((await screen(id, dan.jar)).body);
      check(
        "his screen shows it as ended, with the reason, no way to cancel any more, and the amount on its way back to his card",
        after?.status === "ended" && lines(after).includes(`Ended: ${F.FOURTEEN_DAYS_REASON}.`) && after.cancel === null && after.receipts.months.flatMap((month) => month.payBacks).length === 1 && isMembership(after),
        lines(after).slice(0, 200),
      );
      const pressedAgain = await press(confirmed);
      check("pressed again: refused with \"already ended\", and nothing is paid back twice", refusal(pressedAgain) === "not_valid" && sentence(pressedAgain) === F.WHY_FOR_MEMBER.ended && (await db.select({ id: schema.membershipRefunds.id }).from(schema.membershipRefunds).where(eq(schema.membershipRefunds.monthId, monthId))).length === 1, told(pressedAgain));

      // A second membership with the same host, really joined (its first month held): not "a new membership".
      const second = await member(dan);
      const secondPage = kept((await screen(second.membershipId, dan.jar)).body);
      const secondPress = await press({ month: second.monthId, sure: true }, dan, second.membershipId);
      const secondAfter = await membershipOf(second.membershipId);
      check(
        "a second membership with the same host, its first month held: the other two ways and no \"Cancel within 14 days\", and a confirmed press is refused as not his first membership with this host",
        secondPage?.status === "active" && secondPage.cancel?.atEnd != null && secondPage.cancel.now != null && secondPage.cancel.fourteen === null && refusal(secondPress) === "not_valid" && sentence(secondPress) === F.WHY_FOR_MEMBER.earlier && secondAfter.status === "active" && secondAfter.fourteenAskedAt === null,
        told(secondPress),
      );

      // The members of the earlier parts, as they stand now.
      const resumedPage = kept((await screen(invitedAlice.membershipId, alice.jar)).body);
      const resumedPress = await press({ month: aliceMonth, sure: true }, alice, invitedAlice.membershipId);
      const cancelledNow = (await screen(bobs.membershipId, bob.jar)).body;
      const withAccount = (await screen(caras.membershipId, cara.jar)).body;
      check(
        "no button for a membership that was resumed (a confirmed press is refused as resumed), for one paused by \"Cancel now\", or for one paused with an account",
        resumedPage?.status === "active" && resumedPage.cancel !== null && resumedPage.cancel.fourteen === null && refusal(resumedPress) === "not_valid" && sentence(resumedPress) === F.WHY_FOR_MEMBER.resumed && (await membershipOf(invitedAlice.membershipId)).status === "active" && cancelledNow?.status === "paused" && cancelledNow.cancel === null && withAccount?.status === "paused" && withAccount.cancel === null,
        `${told(resumedPress)} / ${cancelledNow?.status} / ${withAccount?.status}`,
      );
      check("none of these answers is about a project, a contribution, a diary or a tip, and no account id travels", sentToApp.length >= 10 && sentToApp.every((text) => nothingForbidden(text) && !text.includes(host.id) && !text.includes(dan.id) && !text.includes(alice.id)), `${sentToApp.length} answers`);
    }

    // ----------------------------------------------------------------------
    console.log("\n11. A month whose bank wants the member's own approval: \"Approve with my bank\" in place of the card sheet (plans/66-approve-the-membership-month.md)");
    {
      await setSwitches({ appMemberships: "on" });
      await founderOn();
      await offerOn(true);
      // Fay is a member (made by this tool) whose first month is paid. Then her saved card becomes Stripe's test
      // card 4000 0027 6000 3184, whose bank wants its owner to approve every payment, and her month ends.
      const fay = await newPerson("fay");
      payments.set(fay.id, await talked(host.id, fay));
      const fays = await member(fay);
      await C.takeNow(fays.monthId, new Date());
      const [customer] = await db.select().from(schema.stripeCustomers).where(eq(schema.stripeCustomers.userId, fay.id));
      const card = await stripe().paymentMethods.attach("pm_card_authenticationRequired", { customer: customer.stripeCustomerId });
      await db.update(schema.membershipCards).set({ retiredAt: new Date() }).where(and(eq(schema.membershipCards.membershipId, fays.membershipId), sql`${schema.membershipCards.retiredAt} is null`));
      await db.insert(schema.membershipCards).values({ membershipId: fays.membershipId, stripePaymentMethodId: card.id, savedAt: new Date() });
      await closeMonth(fays.monthId, (await monthOf(fays.monthId)).endsAt!);
      const renewalId = (await membershipOf(fays.membershipId)).currentMonthId ?? "";
      const renewal = await monthOf(renewalId);
      if (!renewal || renewal.id === fays.monthId || renewal.status !== "to_pay" || !renewal.needsAction || !renewal.stripePaymentIntentId) throw new Error("The test member's next month is not waiting for her bank's approval, so the offer to approve cannot be checked.");

      const unpaid = (await screen(fays.membershipId, fay.jar)).body;
      check("her screen says that the payment did not go through because her bank wants her approval, and offers to pay that month", unpaid?.pay?.month === renewal.id && lines(unpaid).includes("Your bank wants you to approve it yourself."), lines(unpaid).slice(0, 160));
      const pressed = await to(fays.membershipId, "pay", fay.jar, { month: renewal.id });
      const step = payOf(pressed);
      const offer = step ? approveOf(step) : null;
      // The secret of this month's own payment, as Stripe has it: what the app is handed must be exactly that one.
      const own = (await stripe().paymentIntents.retrieve(renewal.stripePaymentIntentId)).client_secret;
      if (!step || !own || step.clientSecret !== own) throw new Error("The app was not handed the secret of the renewal's own payment, so approving cannot be checked.");
      check(
        "\"Pay now\" is answered with the month's own payment and the offer to approve, as the app's own checks take them: which card in words, one button, and the way to the card sheet",
        step !== null && isMembershipPay(step) && step.month === renewal.id && step.clientSecret === own && offer?.paymentMethodId === card.id && offer.words === "Your bank wants you to approve this hold yourself. Your saved card: Visa ending 3184." && offer.button === "Approve with my bank" && offer.otherCard === "Use a different card" && offer.notApproved === "Your bank did not approve the hold. Please try again, or use a different card." && offer.givenUp === "You closed your bank's approval before the hold was placed. Nothing is held.",
        told(pressed),
      );
      check("of the card, nothing but its brand and last 4 digits travels: no number, no month, no year", step !== null && !/[0-9]{5,}/.test(JSON.stringify(step.approve ?? null).replace(card.id, "")) && !JSON.stringify(step).includes("exp_"));
      check("a stranger pressing for her month is told \"not found\"", refusal(await to(fays.membershipId, "pay", stranger.jar, { month: renewal.id })) === "not_found");

      // The press on "Approve with my bank", as far as a tool can go: the same payment is confirmed with the saved
      // card, the member being there. Stripe then waits for the bank's own step, which only a person can take.
      const begun = await stripe().paymentIntents.confirm(renewal.stripePaymentIntentId, { payment_method: card.id, return_url: "https://example.com/return" });
      const waiting = pageOf(await to(fays.membershipId, "pay-check", fay.jar, { month: renewal.id }));
      const second = payOf(await to(fays.membershipId, "pay", fay.jar, { month: renewal.id }));
      check(
        "approving is begun on that payment with the saved card: Stripe waits for the bank's own step, the month is still to pay, and the next press is offered the approval again",
        begun.status === "requires_action" && begun.payment_method === card.id && waiting?.pay?.month === renewal.id && (await monthOf(renewal.id)).status === "to_pay" && second?.clientSecret === own && (second ? approveOf(second) : null)?.paymentMethodId === card.id,
        `${begun.status} / ${(await monthOf(renewal.id)).status}`,
      );

      // "Use a different card": the card sheet, on the same payment.
      await sheet(renewal.id);
      const paid = pageOf(await to(fays.membershipId, "pay-check", fay.jar, { month: renewal.id }));
      const after = await monthOf(renewal.id);
      check(
        "with a different card in the sheet, the month is held on the same payment, and there is nothing left to pay or approve",
        paid !== null && paid.pay === null && after.status === "held" && after.stripePaymentIntentId === renewal.stripePaymentIntentId && (await membershipOf(fays.membershipId)).status === "active" && refusal(await to(fays.membershipId, "pay", fay.jar, { month: renewal.id })) === "not_valid",
        `${after.status} / ${(await membershipOf(fays.membershipId)).status}`,
      );
    }
  } finally {
    // The founder's switches go back first, whatever becomes of the rest.
    await switchesBack().catch(() => {
      failures++;
      console.log(" FAIL  could not put the founder's switches back as they were");
    });
    // An account of this run that was made but never noted (its confirmation email did not come, say) is removed too.
    for (const lost of await db.select({ id: schema.user.id }).from(schema.user).where(like(schema.user.email, `appmember-${RUN}-%`))) if (!made.includes(lost.id)) made.push(lost.id);
    const ids = made.length ? made : ["-"];
    // Whatever could not be removed is said, counts as a failure of the check, and the rest is still removed.
    const quietly = async (what: Promise<unknown>) =>
      what.catch((error: Error) => {
        failures++;
        console.log(` FAIL  could not remove something of this run: ${error.message.slice(0, 120)}`);
      });
    const mine = (await db.select({ id: schema.calls.id }).from(schema.calls).where(or(inArray(schema.calls.hostId, ids), inArray(schema.calls.customerId, ids)))).map((row) => row.id);
    const callIds = mine.length ? mine : [randomUUID()];
    const memberships = (await db.select({ id: schema.memberships.id }).from(schema.memberships).where(or(inArray(schema.memberships.hostId, ids), inArray(schema.memberships.customerId, ids)))).map((row) => row.id);
    const membershipIds = memberships.length ? memberships : [randomUUID()];
    const theirMonths = await db.select().from(months).where(inArray(months.membershipId, membershipIds));
    const monthIds = theirMonths.length ? theirMonths.map((month) => month.id) : [randomUUID()];
    const payments = await db.select({ id: schema.payments.id, intent: schema.payments.stripePaymentIntentId }).from(schema.payments).where(or(inArray(schema.payments.callId, callIds), inArray(schema.payments.monthId, monthIds)));
    // Nothing of this run stays open at Stripe: a hold that is still there is let go. (What was taken stays taken, in test money.)
    for (const payment of payments) if (payment.intent) await stripe().paymentIntents.cancel(payment.intent).catch(() => undefined);
    for (const month of theirMonths) if (month.stripePaymentIntentId && (month.status === "to_pay" || month.status === "held")) await stripe().paymentIntents.cancel(month.stripePaymentIntentId).catch(() => undefined);
    const paymentIds = payments.length ? payments.map((p) => p.id) : [randomUUID()];
    await quietly(db.delete(schema.disputes).where(or(inArray(schema.disputes.hostId, ids), inArray(schema.disputes.customerId, ids))));
    await quietly(db.delete(schema.membershipRefunds).where(inArray(schema.membershipRefunds.monthId, monthIds)));
    await quietly(db.delete(schema.ledgerEntries).where(or(inArray(schema.ledgerEntries.paymentId, paymentIds), inArray(schema.ledgerEntries.monthId, monthIds))));
    await quietly(db.delete(schema.moneyOperations).where(or(inArray(schema.moneyOperations.paymentId, paymentIds), inArray(schema.moneyOperations.monthId, monthIds))));
    await quietly(db.delete(schema.payments).where(inArray(schema.payments.id, paymentIds)));
    const bookings = (await db.select({ id: schema.bookings.id }).from(schema.bookings).where(or(inArray(schema.bookings.hostId, ids), inArray(schema.bookings.customerId, ids)))).map((row) => row.id);
    const bookingIds = bookings.length ? bookings : [randomUUID()];
    await quietly(db.delete(schema.busyEntries).where(inArray(schema.busyEntries.bookingId, bookingIds)));
    await quietly(db.delete(schema.bookingCards).where(inArray(schema.bookingCards.bookingId, bookingIds)));
    await quietly(db.delete(schema.bookings).where(inArray(schema.bookings.id, bookingIds)));
    await quietly(db.delete(schema.attendanceEvents).where(inArray(schema.attendanceEvents.callId, callIds)));
    await quietly(db.delete(schema.calls).where(inArray(schema.calls.id, callIds)));
    await quietly(db.update(schema.memberships).set({ currentMonthId: null, agreementId: null, offerMonthId: null, fourteenAskedAt: null, fourteenMonthId: null }).where(inArray(schema.memberships.id, membershipIds)));
    await quietly(db.delete(months).where(inArray(months.id, monthIds)));
    await quietly(db.delete(schema.membershipCards).where(inArray(schema.membershipCards.membershipId, membershipIds)));
    await quietly(db.delete(schema.membershipAgreements).where(inArray(schema.membershipAgreements.membershipId, membershipIds)));
    await quietly(db.delete(schema.membershipInvitations).where(inArray(schema.membershipInvitations.membershipId, membershipIds)));
    await quietly(db.delete(schema.memberships).where(inArray(schema.memberships.id, membershipIds)));
    await quietly(db.delete(schema.spentRequestKeys).where(inArray(schema.spentRequestKeys.customerId, ids)));
    for (const one of await db.select().from(schema.stripeCustomers).where(inArray(schema.stripeCustomers.userId, ids))) {
      const removed = await stripe()
        .customers.del(one.stripeCustomerId)
        .then(() => true)
        .catch((error: { code?: string }) => error?.code === "resource_missing");
      if (!removed) check(`the test customer ${one.stripeCustomerId} was removed at Stripe`, false, "remove it by hand in Stripe's test dashboard");
    }
    await quietly(db.delete(schema.stripeCustomers).where(inArray(schema.stripeCustomers.userId, ids)));
    await quietly(db.delete(schema.membershipOffers).where(inArray(schema.membershipOffers.hostId, ids)));
    await quietly(db.delete(schema.weeklyHours).where(inArray(schema.weeklyHours.hostId, ids)));
    await quietly(db.delete(schema.hostCalendars).where(inArray(schema.hostCalendars.userId, ids)));
    await quietly(db.delete(schema.hostSettings).where(inArray(schema.hostSettings.userId, ids)));
    await quietly(db.delete(schema.socialAccounts).where(inArray(schema.socialAccounts.userId, ids)));
    await quietly(db.delete(schema.hostProfiles).where(inArray(schema.hostProfiles.userId, ids)));
    await quietly(db.delete(schema.emailOutbox).where(like(schema.emailOutbox.to, `appmember-${RUN}-%`)));
    await quietly(db.delete(schema.user).where(inArray(schema.user.id, ids)));
    await db.delete(schema.rateLimit);
  }

  console.log(failures === 0 ? "\nAll checks passed." : `\n${failures} check(s) FAILED.`);
  process.exit(failures === 0 ? 0 : 1);
}

main().catch((error) => {
  // Only the error's own words: an error from Stripe can carry a whole payment with it, and that must not be printed.
  console.error(error instanceof Error ? `${error.name}: ${error.message}` : "The script stopped on something that is not an error.");
  process.exit(1);
});
