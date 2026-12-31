/**
 * Testing tool: asks the app running on this computer about a host's own membership and her
 * members, the way the phone app does, and checks it (plans/45-phone-apps/13b-a-hosts-memberships.md):
 * who may ask at all (nobody signed in, a browser, someone who is no host, another host); her
 * membership and her members as the website's Hosting page shows them; what a change would do,
 * with the website's figures, and the limits of an offer; "Pause after this month", "Undo", and
 * "Pause now" asked once more and held to the month and the effect that were shown; an offer of
 * less time taken back both ways, and never without a clear choice; every address in each
 * position of the apps' switch, with the founder's switch for the host and her own offer on and
 * off, and with memberships off for everyone; "End membership" asked once more, never taking back
 * an invitation, with the hold let go or the unused time owed back; saving a change with its
 * mark; a membership paused with the member's account and one paused with the host's (the same
 * sentence for both), and a host whose own account is paused; a membership ended by a bank
 * dispute or cancelled within 14 days, which is simply gone from her list; and that no answer
 * holds an account id, an email address, a word about a bank dispute, or anything about a
 * project, a contribution, a diary or a tip.
 *
 * What it cannot cover is said at the end of that plan ("As built, second piece"): time really
 * passing, two presses in the same instant, an answer that is lost on its way to the phone (the
 * app's own tests play that), and the screens themselves.
 *
 * Money really moves, in Stripe's test mode only: months of test memberships are held with a
 * test card (and one is taken, by a first booking). It changes the founder's switches and puts
 * them back, and empties the attempt limits, so it only runs against a database made for
 * checking (its name must end in "_check"). Run it without the helper: it would settle what the
 * checks have just set up. It removes what it made, here and at Stripe. It never prints a
 * secret, and on a failure it prints an answer's code and sentence, never the answer itself.
 *
 * Usage: DATABASE_URL=…/something_check npx tsx scripts/app-host-membership-check.ts [--app=http://localhost:3000]
 */
import { config } from "dotenv";
config({ path: ".env.local", quiet: true });

import { randomBytes, randomUUID } from "node:crypto";
import http from "node:http";
import { and, desc, eq, gt, inArray, like, or, sql } from "drizzle-orm";
import { HOST_ID_WORDS } from "../src/lib/safety/identity-words";
import { APP_ORIGIN } from "../src/lib/auth-rules";
import { APP_HEADER, SIGN_IN_HEADER } from "../src/lib/app-door/rules";
import type { AppHostAsk, AppHostMember, AppHostMembership, AppHostOfferChange, AppHostPage, AppMemberBook, AppMemberBooked, AppPart, AppStart, Refusal } from "../src/lib/app-door/types";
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
/** Whether a website page says a sentence the app was sent: every piece of it between its moments, as the page writes them. */
const onSite = (page: string, parts: AppPart[] | null | undefined) => (parts ?? []).every((part) => typeof part !== "string" && !("bold" in part) ? true : (typeof part === "string" ? part : part.bold).trim().length < 4 || page.includes((typeof part === "string" ? part : part.bold).trim()));
/** Nothing in an answer is about a project, a contribution, a diary or a tip. */
const nothingForbidden = (text: string) => !/\btips?\b|tipped|project|contribut|diary/i.test(text);
/** An error's own words, for a failed check: never the error itself (one from Stripe can carry a whole payment). */
const why = (error: unknown) => (error instanceof Error ? error.message.slice(0, 160) : "something that is not an error");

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
  const F = await import("../src/lib/membership/fourteen-days");
  const { MEMBERSHIP_WORDING_VERSION } = await import("../src/lib/membership/wording");
  const { HOST_APP_WORDS, HOST_WORDS } = await import("../src/lib/membership/host-words");
  const { MembershipError, MembershipNotFound } = await import("../src/lib/membership/rules");
  const { setSwitches, switches } = await import("../src/lib/safety/switches");
  await db.delete(schema.rateLimit);

  const now = new Date();
  const made: string[] = [];
  const months = schema.membershipMonths;
  type Person = { id: string; name: string; email: string; jar: Jar };
  /** Signs up the app's way, confirms the email in a browser, finishes "18 and terms" (pretended), and signs in the app's way. */
  async function newPerson(name: string): Promise<Person> {
    const person = { name: `Hostcheck ${name} ${RUN}`, email: `apphost-${RUN}-${name}@example.test`, password: randomBytes(12).toString("base64url"), jar: new Map() as Jar };
    // This tool makes more accounts than one address may make in a row: the count of attempts is emptied before each.
    await db.delete(schema.rateLimit);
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
  const offerOf = async (hostId: string) => (await db.select().from(schema.membershipOffers).where(eq(schema.membershipOffers.hostId, hostId)))[0];
  /** The emails queued about a membership's ending, by whose copy it is. */
  /** Where two texts first differ, for a failed comparison's line: a few words of each from that place. */
  const firstDifference = (one: string | null, other: string | null, what: string): string => {
    if (one === other || one === null || other === null) return "";
    let at = 0;
    while (at < one.length && one[at] === other[at]) at++;
    return `; the ${what} copies differ at "${one.slice(Math.max(0, at - 20), at + 60)}" / "${other.slice(Math.max(0, at - 20), at + 60)}"`;
  };
  const endedEmails = async (membershipId: string) => {
    const found = await db.select().from(schema.emailOutbox).where(like(schema.emailOutbox.dedupeKey, `membership-ended:${membershipId}:%`));
    return { member: found.find((mail) => mail.dedupeKey?.endsWith(":member")) ?? null, host: found.find((mail) => mail.dedupeKey?.endsWith(":host")) ?? null };
  };

  /** The two have talked: a past call that both joined, with its booking, written straight into the database as our own record. Returns its payment's id. */
  async function talked(hostId: string, customer: Person): Promise<string> {
    const startsAt = new Date(Math.floor((Date.now() - 2 * DAY) / 1000) * 1000);
    const endsAt = new Date(startsAt.getTime() + 15 * MINUTE);
    return db.transaction(async (tx) => {
      const [call] = await tx.insert(schema.calls).values({ hostId, customerId: customer.id, startsAt, endsAt, roomName: `apphost-${randomUUID()}`, pricePer15Cents: PRICE, freeCancelMinutes: 0, closedAt: new Date(endsAt.getTime() + MINUTE) }).returning();
      await createPaymentForCall(tx, call);
      const [payment] = await tx.select().from(schema.payments).where(eq(schema.payments.callId, call.id));
      await tx.insert(schema.bookings).values({ hostId, customerId: customer.id, startsAt, endsAt, lengthMinutes: 15, breakMinutes: 5, pricePer15Cents: PRICE, totalCents: PRICE, freeCancelMinutes: 0, stage: "accepted", source: "customer", requestKey: randomUUID(), requestedAt: startsAt, decidedAt: startsAt, cardConsentVersion: CARD_CONSENT_VERSION, callId: call.id });
      for (const who of [hostId, customer.id]) {
        const session = `PA_${randomUUID().slice(0, 12)}`;
        for (const [type, at] of [["participant_joined", 0], ["participant_left", 900]] as const) {
          await tx.insert(schema.attendanceEvents).values({ provider: "livekit", providerEventId: `apphost-${randomUUID()}`, callId: call.id, type, roomSessionId: "RM_apphost", participantIdentity: who, participantSessionId: session, providerTime: new Date(startsAt.getTime() + at * 1000), payload: "{}" });
        }
      }
      return payment.id;
    });
  }
  /** What the phone's card sheet does with a month's payment: the same payment is confirmed at Stripe, with a test card. */
  const sheet = async (monthId: string) => stripe().paymentIntents.confirm((await monthOf(monthId)).stripePaymentIntentId!, { payment_method: "pm_card_visa", return_url: "https://example.com/return" });

  // ---- The app's addresses for a host. Every answer any of them gave is kept, as it was sent, for the last check.
  const answers: string[] = [];
  const HOSTS = "/api/app/host/membership";
  const get = async (who: Person | null, path = "") => {
    const reply = await asApp(`${HOSTS}${path}`, { jar: who?.jar });
    answers.push(reply.text);
    return reply;
  };
  const post = async (who: Person | null, path: string, body: unknown = {}) => {
    const reply = await asApp(`${HOSTS}${path}`, { jar: who?.jar, body });
    answers.push(reply.text);
    return reply;
  };
  /** One of a host's steps with a member, by the membership's own id. */
  const step = async (who: Person | null, membershipId: string, name: string, body: unknown = {}) => {
    // "Undo" goes with the moment of the pause its row showed. Where a check names none, the one on record is sent,
    // as her screen would send it (and a moment that is no pause's where there is none, so the step's own answer is seen).
    if (name === "undo-pause" && (body as { stopped?: unknown }).stopped === undefined) {
      const at = await db.select({ at: schema.memberships.hostStoppedAt }).from(schema.memberships).where(eq(schema.memberships.id, membershipId)).then((rows) => rows[0]?.at ?? null, () => null);
      body = { ...(body as Record<string, unknown>), stopped: (at ?? new Date(0)).toISOString() };
    }
    return post(who, `/members/${membershipId}/${name}`, body);
  };
  const pageOf = (reply: Reply) => (reply.status === 200 && (reply.json as { ask?: unknown }).ask === undefined && Array.isArray((reply.json as { lines?: unknown }).lines) ? (reply.json as AppHostMembership) : null);
  const askOf = (reply: Reply) => (reply.status === 200 && (reply.json as Partial<AppHostAsk>).ask ? (reply.json as AppHostAsk) : null);
  const changeOf = (reply: Reply) => (reply.status === 200 && typeof (reply.json as { kind?: unknown }).kind === "string" ? (reply.json as AppHostOfferChange) : null);
  const okOf = (reply: Reply) => {
    const change = changeOf(reply);
    return change?.kind === "ok" ? change : null;
  };
  const rowOf = (page: AppHostMembership | null, membershipId: string): AppHostMember | null => page?.members?.rows.find((row) => row.id === membershipId) ?? null;
  const linesOf = (page: AppHostMembership | null) => (page?.lines ?? []).map((line) => said(line.words));
  const rowLines = (row: AppHostMember | null) => (row?.lines ?? []).map(said).join(" | ");
  /** What "Save this change" hands back: the four values a reading gave, as they came. */
  const saving = (change: Extract<AppHostOfferChange, { kind: "ok" }> | null) => (change ? { on: change.save.on, priceCents: change.save.priceCents, minutes: change.save.minutes, mark: change.save.mark } : {});
  /** The website's own page as a person reads it, with the same sign-in, handed over the way a browser does. */
  const site = async (path: string, jar: Jar) => words((await asBrowser(path, { jar })).text);
  /**
   * An answer as it must be where the apps offer nothing: only the founder's-switch sentence and the short
   * sentence about how her offer stands, no form, and no row with "Undo" or a way to take an offer back.
   */
  const SHORT: string[] = [HOST_WORDS.notOpenNow, HOST_APP_WORDS.offerOn, HOST_APP_WORDS.offerOff, HOST_APP_WORDS.noOffer];
  const restricted = (page: AppHostMembership | null) =>
    page !== null && page.closed === null && page.change === null && linesOf(page).length > 0 && linesOf(page).every((line) => SHORT.includes(line)) && (page.members?.rows ?? []).every((row) => row.undo === null && row.offer === null) && !/\$|per 15 minutes|Room for|open invitation/i.test(JSON.stringify({ ...page, members: null }));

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
  // as in app-door-check.ts and app-membership-check.ts).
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
    const maya = await newPerson("maya"); // the host
    const nora = await newPerson("nora"); // another host, with a membership of her own and no members
    const sam = await newPerson("sam"); // signed in, and no host
    const ben = await newPerson("ben"); // a member whose month is paid, with a coming member call; ended from the app at the end
    const cleo = await newPerson("cleo"); // a member whose month is only held; cancels herself; is paused with her own account
    const dev = await newPerson("dev"); // a member whose monthly payment did not go through, and whose account name is an email address
    const gus = await newPerson("gus"); // a member with an offer of less time; paused with the host's account; ended by a bank dispute
    const hal = await newPerson("hal"); // a member whose month is only held, ended from the app while the apps' switch is "off"
    const tom = await newPerson("tom"); // hal's twin, ended by the website's own function
    const fay = await newPerson("fay"); // at her first card step
    const jay = await newPerson("jay"); // invited
    const kai = await newPerson("kai"); // invited later: the invitation no step of the app may touch
    const ivy = await newPerson("ivy"); // invited while a change to the offer is being looked at
    const kim = await newPerson("kim"); // a member who cancels within 14 days
    // A member can save an email address as their account's name. It must never reach a host through the app.
    const devsAddressAsName = `dev.${RUN}@example.test`;
    await db.update(schema.user).set({ name: devsAddressAsName }).where(eq(schema.user.id, dev.id));

    const handle = `hm${RUN}maya`;
    const hostName = `Maya Members ${RUN}`;
    const everyDay = (hostId: string) => [1, 2, 3, 4, 5, 6, 7].map((weekday) => ({ hostId, weekday, startMinute: 540, endMinute: 1020 }));
    /** A host with a page, who can be paid (marked so: a payout account cannot be made ready from a script), a calendar, and a membership of 2 hours at $7.50 per 15 minutes. */
    async function hostOf(person: Person, page: { handle: string; name: string }, hours: Array<{ hostId: string; weekday: number; startMinute: number; endMinute: number }>) {
      await db.insert(schema.hostProfiles).values({ userId: person.id, handle: page.handle, handleKey: page.handle, displayName: page.name, pricePer15Cents: PRICE, status: "approved", usConfirmedAt: now });
      // A host needs a passed ID check to accept a call or use "Available now", a membership, a kept time or a project (plans/82): pretended here.
      await db.insert(schema.identityChecks).values({ userId: person.id, stripeSessionId: `vs_host_${person.id}`, status: "verified", adult: true, verifiedName: "Check Host", checkedAt: new Date() });
      await db.insert(schema.hostSettings).values({ userId: person.id, payoutsReady: true }).onConflictDoUpdate({ target: schema.hostSettings.userId, set: { payoutsReady: true } });
      await db.insert(schema.hostCalendars).values({ userId: person.id, timeZone: "America/New_York", lengths: "30", noticeHours: 24, noticeMinutes: 1440, horizonWeeks: 2, breakMinutes: 5 });
      await db.insert(schema.weeklyHours).values(hours);
      await db.insert(schema.membershipOffers).values({ hostId: person.id, on: true, pricePer15Cents: MEMBER_PRICE, includedMinutes: MINUTES });
    }
    await hostOf(maya, { handle, name: hostName }, everyDay(maya.id)); // open every day, 9 to 5
    // Nora's weekly hours hold one hour in four weeks: less than one member's 2 hours. She has had her membership since before she cut them.
    await hostOf(nora, { handle: `hm${RUN}nora`, name: `Nora Members ${RUN}` }, [{ hostId: nora.id, weekday: 1, startMinute: 540, endMinute: 555 }]);
    const founderOn = () => setSwitches({ memberships: "named", membershipsHosts: [...new Set([...before.membershipsHosts, maya.id, nora.id])] });
    /** The founder's list without Maya: memberships are open, and not for her. */
    const founderOff = () => setSwitches({ memberships: "named", membershipsHosts: [...new Set([...before.membershipsHosts, nora.id])].filter((id) => id !== maya.id) });
    const offerOn = (on: boolean) => db.update(schema.membershipOffers).set({ on }).where(eq(schema.membershipOffers.hostId, maya.id));
    // (Messages are on for this run: an ending with a few words for the member is refused while they are off. The switches are put back at the end.)
    await setSwitches({ ...before, appMemberships: "on", conversationsOff: false });
    await founderOn();
    const payments = new Map<string, string>();
    for (const person of [ben, cleo, dev, gus, hal, tom, fay, jay, kai, ivy, kim]) payments.set(person.id, await talked(maya.id, person));
    const invite = (person: Person) => J.invite({ hostId: maya.id, customerId: person.id, now: new Date() });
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
    const bens = await member(ben);
    const cleos = await member(cleo);
    const devs = await member(dev);
    const guss = await member(gus);
    const hals = await member(hal);
    const toms = await member(tom);

    // Ben books a call as a member, through the app's own addresses: the booking takes his held month's money, so
    // his month is paid, 30 minutes of it are set aside, and he has a member call still to come.
    {
      const hostPage = await asApp(`/api/app/hosts/${handle}`, { jar: ben.jar });
      const first = hostPage.status === 200 ? (hostPage.json as AppHostPage).membership?.member?.times[0] : undefined;
      if (!first) throw new Error("The test member has no open times to book.");
      const read = await asApp(`/api/app/hosts/${handle}/member-book?length=30&start=${encodeURIComponent(first.startsAt)}`, { jar: ben.jar });
      const summary = read.status === 200 ? (read.json as AppMemberBook) : null;
      if (summary?.kind !== "ok") throw new Error(`The test member's booking summary could not be read (${told(read)}).`);
      const booked = await asApp(`/api/app/hosts/${handle}/member-book`, { jar: ben.jar, body: { start: first.startsAt, length: 30, seen: summary.seen, requestKey: summary.requestKey, wordsVersion: summary.wordsVersion } });
      if ((booked.json as AppMemberBooked | null)?.outcome !== "booked" || (await monthOf(bens.monthId)).status !== "running") throw new Error(`The test member's call could not be booked (${told(booked)}).`);
    }
    // Dev's monthly payment did not go through: his first month is over and paid, and the next one is written down
    // and still to be paid (written straight into the database: our own record only, with no payment at Stripe).
    const devsFirst = await C.takeMonth(devs.monthId, new Date());
    if (devsFirst.status !== "running") throw new Error(`A test month could not be taken at Stripe: it is "${devsFirst.status}".`);
    const [devsAgreement] = await db.select().from(schema.membershipAgreements).where(eq(schema.membershipAgreements.membershipId, devs.membershipId));
    const devsPeriod = (await membershipOf(devs.membershipId)).period;
    const [devsOpen] = await db.insert(months).values({ membershipId: devs.membershipId, period: devsPeriod, number: 2, agreementId: devsAgreement.id, originKey: `apphost:${RUN}:dev`, pricePer15Cents: MEMBER_PRICE, includedMinutes: MINUTES, totalCents: 6000, feePercentBps: 0, feeFixedCents: 0, feeForeignCardBps: 0, firstFailedAt: new Date(), giveUpAt: new Date(Date.now() + 7 * DAY) }).returning();
    await db.update(months).set({ endsAt: new Date(Date.now() - MINUTE) }).where(eq(months.id, devs.monthId));
    await db.update(schema.memberships).set({ status: "unpaid", currentMonthId: devsOpen.id }).where(eq(schema.memberships.id, devs.membershipId));
    // Fay is at her first card step: she pressed "Join" and has not entered a card. Jay is invited.
    const invitedFay = await invite(fay);
    const fays = await J.join({ customerId: fay.id, inviteId: invitedFay.inviteId, requestId: randomUUID(), agreed: true, wordingVersion: MEMBERSHIP_WORDING_VERSION, now: new Date() });
    const invitedJay = await invite(jay);

    /** A bank dispute of this customer's that is open, as a bank's message would record it (a made-up id; nothing at Stripe). */
    const disputeIds: string[] = [];
    async function openDispute(customer: Person): Promise<string> {
      const id = `du_made_up_${RUN}_${customer.id.slice(0, 6)}`;
      disputeIds.push(id);
      await db.insert(schema.disputes).values({ id, paymentId: payments.get(customer.id)!, hostId: maya.id, customerId: customer.id, amountCents: 1000, reason: "fraudulent", stage: "chargeback", status: "needs_response", openedAt: new Date(), stageBeganAt: new Date() });
      return id;
    }
    /** An offer of less time, as the step that cuts a host's hours writes it (written straight into the database here). Returns its id. */
    async function offerLessTime(membershipId: string, monthId: string): Promise<string> {
      const offerId = randomUUID();
      await db.update(schema.memberships).set({ offerId, offerMonthId: monthId, offeredMinutes: 60, offeredAt: new Date() }).where(eq(schema.memberships.id, membershipId));
      return offerId;
    }
    const noOffer = { offerId: null, offerMonthId: null, offeredMinutes: null, offeredAt: null };
    /** A member's row put back as a running membership that renews, with no stop of anyone's and no offer. */
    const plainAgain = (membershipId: string) => db.update(schema.memberships).set({ hostStoppedAt: null, memberStoppedAt: null, offerStoppedAt: null, pausedReason: null, ...noOffer }).where(eq(schema.memberships.id, membershipId));

    // ----------------------------------------------------------------------
    console.log("\n1. Who may ask");
    {
      const nobody = [await get(null), await get(null, "/change?on=1&price=28.00&minutes=120"), await post(null, "/change", {}), await step(null, bens.membershipId, "pause", {}), await step(null, bens.membershipId, "end", { sure: true })].map(refusal);
      const browser = [await asBrowser(HOSTS, { jar: maya.jar }), await asBrowser(`${HOSTS}/members/${bens.membershipId}/end`, { jar: maya.jar, body: { sure: true } })].map(refusal);
      check("nobody signed in, and a browser with the host's own sign-in, get nothing", nobody.every((code) => code === "not_signed_in") && browser.every((code) => code === "not_the_app"), `${nobody.join(",")} / ${browser.join(",")}`);

      // Sam is signed in and has no host profile. Every address of a host's is "not found" for him, whatever he names.
      const sams = [
        await get(sam),
        await get(sam, "/change?on=1&price=28.00&minutes=120"),
        await post(sam, "/change", { on: true, priceCents: 700, minutes: 120, mark: "a-made-up-mark" }),
        await step(sam, bens.membershipId, "pause", { month: bens.monthId, effect: "after_month" }),
        await step(sam, bens.membershipId, "undo-pause"),
        await step(sam, bens.membershipId, "end", { sure: true }),
        await step(sam, bens.membershipId, "take-back-offer", { offer: randomUUID(), keep: false }),
      ].map(refusal);
      check("someone who is no host gets \"not found\" at every address of a host's, and no settings were made for him by asking", sams.every((code) => code === "not_found") && (await db.select().from(schema.hostSettings).where(eq(schema.hostSettings.userId, sam.id))).length === 0 && (await db.select().from(schema.membershipOffers).where(eq(schema.membershipOffers.hostId, sam.id))).length === 0, sams.join(","));

      // Nora is a host. Maya's member is not hers: the same "not found" on every step, also before the question of "End membership".
      const noras = [
        await step(nora, bens.membershipId, "pause", { month: bens.monthId, effect: "after_month" }),
        await step(nora, bens.membershipId, "undo-pause"),
        await step(nora, bens.membershipId, "end"),
        await step(nora, bens.membershipId, "end", { sure: true }),
        await step(nora, bens.membershipId, "take-back-offer", { offer: randomUUID(), keep: false }),
      ].map(refusal);
      const untouched = await membershipOf(bens.membershipId);
      check("another host asking for this host's member gets the same \"not found\" on every step, also before a question, and nothing is done", noras.every((code) => code === "not_found") && untouched.status === "active" && untouched.hostStoppedAt === null, noras.join(","));
      const norasOwn = pageOf(await get(nora));
      check("that other host reads her own membership, with none of this host's members in it", norasOwn !== null && (norasOwn.members?.rows.length ?? 0) === 0 && !JSON.stringify(norasOwn).includes(bens.membershipId));

      const unknownStep = [await step(maya, bens.membershipId, "refund", { sure: true }), await step(sam, bens.membershipId, "refund")].map(refusal);
      const noSuch = [await step(maya, randomUUID(), "end", { sure: true }), await step(maya, randomUUID(), "pause", { month: randomUUID(), effect: "now", sure: true }), await step(maya, "nine", "end", { sure: true }), await step(maya, "nine", "undo-pause")].map(refusal);
      check("a step that does not exist, a membership that does not exist, and an id that is no id are all \"not found\"", [...unknownStep, ...noSuch].every((code) => code === "not_found"), `${unknownStep.join(",")} / ${noSuch.join(",")}`);
    }

    // ----------------------------------------------------------------------
    console.log("\n2. Reading, in \"on\": her offer, the room, and each kind of member, as the website's Hosting page says them");
    {
      // A host who has not passed the identity check (plans/82, part 2). While her membership is on she can still
      // change it and switch it off, so nothing stands beside the form. With it off, the form is still sent, to be
      // drawn greyed out, with the line and the button. Her check and her offer are put back as they were.
      await db.delete(schema.identityChecks).where(eq(schema.identityChecks.userId, maya.id));
      const onNoId = pageOf(await get(maya));
      check("a host who has not passed the identity check and whose membership is on is sent the form as usual", onNoId?.idNeeded === null && onNoId.change !== null);
      await db.update(schema.membershipOffers).set({ on: false }).where(eq(schema.membershipOffers.hostId, maya.id));
      const offNoId = pageOf(await get(maya));
      check("with her membership off, she is sent the line and the button beside the form", offNoId?.idNeeded?.line === HOST_ID_WORDS.toUse && offNoId.idNeeded.button === HOST_ID_WORDS.button && offNoId.change !== null, JSON.stringify(offNoId?.idNeeded));
      await db.insert(schema.identityChecks).values({ userId: maya.id, stripeSessionId: `vs_host_${maya.id}`, status: "verified" as const, adult: true, verifiedName: "Check Host", checkedAt: new Date() });
      check("once she has passed, nothing stands beside the form", pageOf(await get(maya))?.idNeeded === null);
      await db.update(schema.membershipOffers).set({ on: true }).where(eq(schema.membershipOffers.hostId, maya.id));
      const read = await get(maya);
      const page = pageOf(read);
      const web = await site("/host", maya.jar);
      const lines = linesOf(page);
      check("how her offer stands, with its price beside her regular one, and the room line", lines.includes("Your membership is on. Members pay $60.00 a month for 2 hours ($30.00 per hour). Your regular price for 2 hours is $80.00.") && lines.some((line) => /^Your weekly hours offer 224 hours a month\. Your members and invitations use \d+ hours\. Room for \d+ more members\.$/.test(line)) && !lines.some((line) => line.startsWith("You can offer a membership")), lines.join(" | ").slice(0, 300));
      check("her one open invitation is counted, and is not a row; the person at her first card step is a row", lines.includes("1 open invitation.") && rowOf(page, invitedJay.membershipId) === null && rowOf(page, fays.membershipId) !== null, lines.join(" | ").slice(-120));
      check("every sentence about her offer is on the website's Hosting page, word for word", page !== null && page.lines.length >= 3 && page.lines.every((line) => onSite(web, line.words)), lines.filter((_, index) => !onSite(web, page?.lines[index].words)).join(" | "));
      const form = page?.change ?? null;
      check("the form comes with the tick, the price and the time as they stand, the server's list of times, and the website's labels", form?.on.value === true && form.price.value === "30.00" && form.price.per === "per hour" && form.time.value === MINUTES && form.time.choices.length === 200 && form.time.choices[0].words === "30 minutes" && form.time.choices[199].words === "100 hours" && form.price.label === HOST_WORDS.formPrice(PRICE) && web.includes(form.price.label) && web.includes(form.button) && web.includes(form.small), `${form?.price.value} ${form?.time.choices.length}`);

      // Each kind of member's month, and the one button about pausing it has (Astra's table: held, paid, waiting for its payment, at the first card step).
      const paid = rowOf(page, bens.membershipId);
      const held = rowOf(page, cleos.membershipId);
      const unpaid = rowOf(page, devs.membershipId);
      const atCard = rowOf(page, fays.membershipId);
      check("a paid month: the time left after his booking, \"Pause after this month\" with no question, and \"End membership\" with its question", rowLines(paid).startsWith("1 hour 30 minutes left this month. The month ends on ") && rowLines(paid).endsWith(", and renews then.") && paid?.pause?.button === "Pause after this month" && paid.pause.effect === "after_month" && paid.pause.month === bens.monthId && paid.pause.sure === null && paid.end?.sure.title === HOST_WORDS.endAskTitle(ben.name) && paid.undo === null && paid.offer === null, rowLines(paid));
      check("a month whose money is only held is still whole: 2 hours left, and the same button", rowLines(held).startsWith("2 hours left this month. The month ends on ") && held?.pause?.effect === "after_month" && held.pause.sure === null, rowLines(held));
      check("a month still to be paid: the website's sentence, and \"Pause now\", which never comes without its question, its month and its effect", rowLines(unpaid) === HOST_WORDS.unpaid && unpaid?.pause?.button === "Pause now" && unpaid.pause.effect === "now" && unpaid.pause.month === devsOpen.id && unpaid.pause.sure?.title === "Pause now?" && unpaid.pause.sure.yes === "Pause now", rowLines(unpaid));
      check("at the first card step: said so, with no \"Pause\"", rowLines(atCard) === HOST_WORDS.atCardStep && atCard?.pause === null && atCard.undo === null && atCard.end !== null, rowLines(atCard));
      check("each row says since when, and the member's own time and price", said(paid?.terms).startsWith("Member since ") && said(paid?.terms).endsWith(". 2 hours a month at $30.00 per hour.") && [paid, held, unpaid].every((row) => onSite(web, row?.terms)));
      const rows = page?.members?.rows ?? [];
      check("every row's sentences are on the website's page, with its list's heading; the sentence about the two buttons is gone from both", rows.length === 7 && rows.every((row) => row.lines.every((line) => onSite(web, line))) && page?.members?.title === "My members" && web.includes("My members") && page.members.small === null && !web.includes("stops the renewal"), `${rows.length} rows`);
      check("a member who saved an email address as their name is \"A member\", in the row and in the question; the others are named", unpaid?.name === "A member" && said(unpaid.pause?.sure?.words).startsWith("A member. ") && unpaid.end?.sure.title === HOST_WORDS.endAskTitle(null) && paid?.name === ben.name && paid.end?.sure.title === HOST_WORDS.endAskTitle(ben.name) && !read.text.includes("@") && web.includes(devsAddressAsName), `${unpaid?.name} / ${paid?.name}`);
      check("no row has a photo, a rating, a note or a card, and the answer says how \"not known\" is said", rows.every((row) => Object.keys(row).sort().join() === "end,id,lines,more,name,offer,offerLess,offerMore,pause,paused,terms,undo") && (page?.notKnown ?? "").startsWith("We could not confirm what happened") && page?.lookAgain === "Look again" && page.notice === null);
      check("reading changed nothing: no member was paused, and her offer is as it was", (await membershipOf(bens.membershipId)).hostStoppedAt === null && (await offerOf(maya.id)).on === true && (await offerOf(maya.id)).pricePer15Cents === MEMBER_PRICE && (await membershipOf(invitedJay.membershipId)).status === "invited");
    }

    // ----------------------------------------------------------------------
    console.log("\n3. What a change would do, before it is saved; and the limits of an offer");
    {
      const same = changeOf(await get(maya, "/change?on=1&price=30.00&minutes=120"));
      check("her membership as it is now: there is nothing to save", same?.kind === "nothing" && same.words === HOST_WORDS.nothingToSave && same.title === "Change your membership?", same?.kind ?? "no answer");

      const lowerPath = "/change?on=1&price=28.00&minutes=120";
      const lower = okOf(await get(maya, lowerPath));
      const web = await site(`/host?at=membership&memberPrice=28.00&memberMinutes=120&step=ask-on`, maya.jar);
      const points = (lower?.points ?? []).map(said);
      check("a lower price with paying members: who pays less and by how much, with \"about … less for you\", and the invitations it takes back", lower?.title === "Change your membership?" && points.some((point) => /^6 members pay \$30\.00 per hour now\. From their next month they will pay \$28\.00, like new members, for good\. Together they will pay \$24\.00 less a month\. After our fee that is about \$\d+\.\d\d less for you\. They are told by email\.$/.test(point)) && points.some((point) => point.startsWith("2 open invitations are taken back")) && points[0] === "Members pay $56.00 a month for 2 hours ($28.00 per hour). Your regular price for 2 hours is $80.00.", points.join(" | ").slice(0, 400));
      check("the same points and figures as the website's page, with its two buttons", lower !== null && lower.points.every((point) => onSite(web, point)) && web.includes(lower.title) && lower.save.button === "Save this change" && web.includes("Save this change") && lower.back === "Do not change anything" && web.includes("Do not change anything"));
      check("\"Save this change\" would hand back the price in cents, the time, the switch and a mark; a price typed in whole cents is not remarked on", lower?.save.on === true && lower.save.priceCents === 700 && lower.save.minutes === 120 && /^[0-9a-f]{24}$/.test(lower.save.mark) && lower.takenAs === null, `${lower?.save.priceCents} ${lower?.save.minutes}`);

      // A phone's text field can send a price that is not in whole cents. The server says what it took it as, before anything is saved.
      const odd = okOf(await get(maya, "/change?on=1&price=28.004&minutes=120"));
      check("a price typed as 28.004 an hour is taken as $28.00, said before saving, and it is $7.00 for 15 minutes that would be saved", odd?.takenAs === "The price you typed is taken as $28.00 per hour." && odd.save.priceCents === 700 && said(odd.points[0]).includes("($28.00 per hour)") && odd.save.mark === lower?.save.mark, `${odd?.takenAs} / ${odd?.save.priceCents}`);

      const above = changeOf(await get(maya, "/change?on=1&price=48.00&minutes=120"));
      const notANumber = changeOf(await get(maya, "/change?on=1&price=abc&minutes=120"));
      const nothingTyped = changeOf(await get(maya, "/change?on=1"));
      const noTick = await get(maya, "/change?price=28.00&minutes=120");
      check("a price above her regular one, one that is not a number, and nothing typed at all: refused in the server's sentence, \"Nothing was changed.\"", above?.kind === "cannot_save" && above.problem === "The member price cannot be more than your regular price." && above.small === "Nothing was changed." && above.title === "This cannot be saved" && notANumber?.kind === "cannot_save" && notANumber.problem === HOST_WORDS.enterPriceAndTime && nothingTyped?.kind === "cannot_save" && nothingTyped.problem === HOST_WORDS.enterPriceAndTime, `${above?.kind} / ${notANumber?.kind} / ${nothingTyped?.kind}`);
      check("a reading that does not say whether the tick is on or off is refused, never read as \"switch it off\"", refusal(noTick) === "not_valid" && sentence(noTick) === HOST_APP_WORDS.lookAtChangeAgain, told(noTick));
      check("asking saved nothing", (await offerOf(maya.id)).pricePer15Cents === MEMBER_PRICE && (await offerOf(maya.id)).on === true && (await membershipOf(invitedJay.membershipId)).status === "invited");

      // ---- The limits of an offer (Astra's table), with Nora, whose hours hold one hour in four weeks and who has no member.
      const norasPrice = async () => (await offerOf(nora.id)).pricePer15Cents;
      const direct = (body: unknown) => post(nora, "/change", body);
      // More time than her hours hold: refused where it is shown, and where it is saved.
      const tooLong = changeOf(await get(nora, "/change?on=1&price=30.00&minutes=150"));
      const tooLongSaved = await direct({ on: true, priceCents: 750, minutes: 150, mark: "a-made-up-mark" });
      check("more time than her hours hold: refused at the reading and at saving, in the same sentence", tooLong?.kind === "cannot_save" && tooLong.problem.startsWith("Your weekly hours offer 1 hour a month. That is less than the 2 hours 30 minutes one member would get.") && refusal(tooLongSaved) === "not_valid" && sentence(tooLongSaved) === tooLong.problem && (await offerOf(nora.id)).includedMinutes === MINUTES, `${tooLong?.kind} / ${told(tooLongSaved)}`);
      // A price under her regular one that makes a month cost more than a month may: only a host with a top price of her own can get there.
      await db.update(schema.hostProfiles).set({ pricePer15Cents: 250_000, topPricePer15Cents: 250_000 }).where(eq(schema.hostProfiles.userId, nora.id));
      const tooDear = changeOf(await get(nora, "/change?on=1&price=8000.00&minutes=6000"));
      const tooDearSaved = await direct({ on: true, priceCents: 200_000, minutes: 6000, mark: "a-made-up-mark" });
      await db.update(schema.hostProfiles).set({ pricePer15Cents: PRICE, topPricePer15Cents: null }).where(eq(schema.hostProfiles.userId, nora.id));
      check("a price under her regular one that makes a month cost more than the most a month may: refused at the reading and at saving", tooDear?.kind === "cannot_save" && tooDear.problem.startsWith("A month can cost up to $400,000.00.") && refusal(tooDearSaved) === "not_valid" && sentence(tooDearSaved) === tooDear.problem && (await norasPrice()) === MEMBER_PRICE, `${tooDear?.kind === "cannot_save" ? tooDear.problem : tooDear?.kind} / ${told(tooDearSaved)}`);
      // A lower price promises nobody a new place: it can be saved with no room to spare. But only the terms the mark was made for.
      const cheaper = okOf(await get(nora, "/change?on=1&price=28.00&minutes=120"));
      const otherTerms = await direct({ ...saving(cheaper), priceCents: 650 });
      const afterOther = await norasPrice();
      const saved = await direct(saving(cheaper));
      check("a mark made for other terms saves nothing; with no room to spare, the lower price it was made for is saved", cheaper !== null && refusal(otherTerms) === "not_valid" && sentence(otherTerms).startsWith("Something about your membership or your members changed") && afterOther === MEMBER_PRICE && pageOf(saved)?.notice === "Your membership was saved." && (await norasPrice()) === 700, `${told(otherTerms)} / ${told(saved)}`);
    }

    // ----------------------------------------------------------------------
    console.log("\n4. \"Pause after this month\", \"Undo\", and \"Pause now\"");
    {
      const id = bens.membershipId;
      const bensPause = { month: bens.monthId, effect: "after_month" };
      // A press that does not say what it was shown is held to nothing.
      const bare = await step(maya, id, "pause");
      const otherMonth = await step(maya, id, "pause", { month: randomUUID(), effect: "after_month" });
      const otherEffect = await step(maya, id, "pause", { month: bens.monthId, effect: "now", sure: true });
      check("a pause that names no month, another month, or another effect than the member's month has: refused, and nothing is changed (the money function compares both under its locks)", refusal(bare) === "not_valid" && sentence(bare) === HOST_APP_WORDS.movedOn && refusal(otherMonth) === "not_valid" && sentence(otherMonth) === HOST_APP_WORDS.movedOn && refusal(otherEffect) === "not_valid" && sentence(otherEffect) === HOST_APP_WORDS.movedOn && (await membershipOf(id)).hostStoppedAt === null, `${told(bare)} / ${told(otherMonth)} / ${told(otherEffect)}`);
      // The same comparison, asked of the money function itself: it is the one that holds the locks.
      const lockedRefusals = await Promise.all(
        [{ monthId: randomUUID(), effect: "after_month" as const }, { monthId: bens.monthId, effect: "now" as const }].map((expected) =>
          E.stopRenewal({ membershipId: id, by: "host", actorId: maya.id, expected, now: new Date() }).then(
            () => "done",
            (error: unknown) => (error instanceof MembershipError ? error.message : `not a refusal: ${why(error)}`),
          ),
        ),
      );
      check("under its locks the money function refuses a pause for another month, and one with another effect, and changes nothing", lockedRefusals.every((answer) => answer === HOST_APP_WORDS.movedOn) && (await membershipOf(id)).hostStoppedAt === null, lockedRefusals.join(" / "));

      const paused = pageOf(await step(maya, id, "pause", bensPause));
      const after = await membershipOf(id);
      const row = rowOf(paused, id);
      check("\"Pause after this month\" needs no question: done, said in the short sentence, his paid month untouched", paused?.notice === "Their renewal is stopped. They are paused when this month ends." && after.hostStoppedAt !== null && after.status === "active" && (await monthOf(bens.monthId)).status === "running" && !/email|paid back|cancelled/i.test(paused.notice ?? ""), paused?.notice ?? "no answer");
      check("his row then says that she chose it, has \"Undo\", and no \"Pause\"", rowLines(row).includes("You chose \"Pause after this month\".") && rowLines(row).includes(", and does not renew.") && row?.undo?.button === "Undo" && row.undo.small === null && row.pause === null && row.end !== null, rowLines(row));
      const twice = await step(maya, id, "pause", bensPause);
      check("pressed again, it is the same pause: nothing new is written", pageOf(twice)?.notice === "Their renewal is stopped. They are paused when this month ends." && (await membershipOf(id)).hostStoppedAt?.getTime() === after.hostStoppedAt?.getTime(), told(twice));

      // "Undo" needs room for his next month.
      await db.delete(schema.weeklyHours).where(eq(schema.weeklyHours.hostId, maya.id));
      const noRoom = await step(maya, id, "undo-pause");
      await db.insert(schema.weeklyHours).values(everyDay(maya.id));
      check("\"Undo\" with no room in her hours: refused in the money function's sentence, the pause stands", refusal(noRoom) === "not_valid" && sentence(noRoom) === "Your weekly hours have no room for this member's next month." && (await membershipOf(id)).hostStoppedAt !== null, told(noRoom));
      // "Undo" is a new promise to pay: a member with an open bank dispute cannot be brought back. The host is never told why.
      const disputeId = await openDispute(ben);
      const disputed = await step(maya, id, "undo-pause");
      await db.delete(schema.disputes).where(eq(schema.disputes.id, disputeId));
      check("\"Undo\" while the member has an open bank dispute: a neutral sentence, with neither \"bank\" nor \"dispute\" in it, and the pause stands", refusal(disputed) === "not_valid" && sentence(disputed) === "This person's renewal cannot be switched back on at the moment." && !/bank|dispute/i.test(disputed.text) && (await membershipOf(id)).hostStoppedAt !== null, told(disputed));
      const undone = pageOf(await step(maya, id, "undo-pause"));
      check("\"Undo\": her pause is gone, said in the short sentence, and his row renews again", undone?.notice === "Your pause was undone." && (await membershipOf(id)).hostStoppedAt === null && rowLines(rowOf(undone, id)).endsWith(", and renews then.") && rowOf(undone, id)?.undo === null && (rowOf(undone, id)?.pause ?? null) !== null, undone?.notice ?? "no answer");

      // ---- Two members, one of whom cancelled herself (Astra's table): a step acts on the named row only, and "Undo" clears only the host's own stop.
      await E.stopRenewal({ membershipId: cleos.membershipId, by: "member", actorId: cleo.id, now: new Date() });
      const cleosStop = (await membershipOf(cleos.membershipId)).memberStoppedAt;
      const both = pageOf(await step(maya, cleos.membershipId, "pause", { month: cleos.monthId, effect: "after_month" }));
      const cleosRow = rowOf(both, cleos.membershipId);
      check("she pauses a member who has cancelled herself: only that member's row changes, and \"Undo\" says it will not bring the renewal back alone", (await membershipOf(cleos.membershipId)).hostStoppedAt !== null && (await membershipOf(id)).hostStoppedAt === null && (await membershipOf(guss.membershipId)).hostStoppedAt === null && rowLines(cleosRow).includes(HOST_WORDS.theyCancelled) && cleosRow?.undo?.small === HOST_WORDS.undoOtherStop && rowOf(both, id)?.undo === null, rowLines(cleosRow));
      const cleared = pageOf(await step(maya, cleos.membershipId, "undo-pause"));
      const cleosAfter = await membershipOf(cleos.membershipId);
      check("\"Undo\" clears her own stop and leaves the member's cancelling as it was", cleared?.notice === "Your pause was undone." && cleosAfter.hostStoppedAt === null && cleosAfter.memberStoppedAt?.getTime() === cleosStop?.getTime() && rowLines(rowOf(cleared, cleos.membershipId)).includes(HOST_WORDS.theyCancelled) && (rowOf(cleared, cleos.membershipId)?.pause ?? null) !== null, cleared?.notice ?? "no answer");
      await plainAgain(cleos.membershipId);
      // A member's own "No thanks" to a smaller time stands: no "Undo" is offered, and a direct press is refused.
      await db.update(schema.memberships).set({ hostStoppedAt: new Date(), pausedReason: "offer" }).where(eq(schema.memberships.id, guss.membershipId));
      const saidNoRow = rowOf(pageOf(await get(maya)), guss.membershipId);
      const undoNo = await step(maya, guss.membershipId, "undo-pause");
      check("a member's \"No thanks\" stands: no \"Undo\" and no \"Pause\" on the row, and \"Undo\" sent all the same is refused with nothing changed", rowLines(saidNoRow).includes(HOST_WORDS.saidNo) && saidNoRow?.undo === null && saidNoRow.pause === null && !rowLines(saidNoRow).includes("You chose") && refusal(undoNo) === "not_valid" && sentence(undoNo).startsWith("This member said \"No thanks\"") && (await membershipOf(guss.membershipId)).pausedReason === "offer", `${rowLines(saidNoRow)} / ${told(undoNo)}`);
      await plainAgain(guss.membershipId);

      // ---- "Pause now": for a member whose month is still to be paid. It cancels that payment and cannot be undone, so it is asked about first.
      const devsPause = { month: devsOpen.id, effect: "now" };
      const untouched = async () => (await membershipOf(devs.membershipId)).status === "unpaid" && (await monthOf(devsOpen.id)).endedHow === null;
      const asked = askOf(await step(maya, devs.membershipId, "pause", devsPause));
      const notAYes = [await step(maya, devs.membershipId, "pause", { ...devsPause, sure: "true" }), await step(maya, devs.membershipId, "pause", { ...devsPause, sure: 1 }), await step(maya, devs.membershipId, "pause", { sure: true }), await step(maya, devs.membershipId, "pause", { month: devs.monthId, effect: "now", sure: true }), await step(maya, devs.membershipId, "pause", { month: devsOpen.id, effect: "after_month", sure: true })].map((reply) => askOf(reply)?.pause);
      check("\"Pause now\" is asked once more first, with the month and the effect the yes must carry, the member named as the list names them, and nothing done", asked?.ask.title === "Pause now?" && asked.ask.yes === "Pause now" && asked.ask.no === "Not yet" && said(asked.ask.words) === `A member. ${HOST_WORDS.unpaid} ${HOST_APP_WORDS.pauseNowStands}` && asked.pause?.month === devsOpen.id && asked.pause.effect === "now" && (await untouched()), said(asked?.ask.words));
      check("anything but a real yes to exactly this month and this effect asks afresh, and does nothing", notAYes.length === 5 && notAYes.every((about) => about?.month === devsOpen.id && about.effect === "now") && (await untouched()), notAYes.map((about) => (about ? "asked" : "not asked")).join(","));
      const done = pageOf(await step(maya, devs.membershipId, "pause", { ...devsPause, sure: true }));
      const devsRow = rowOf(done, devs.membershipId);
      check("then done: paused at once, the open payment given up, said in the short sentence; his row is a paused one, with only \"End membership\"", done?.notice === "They are paused now." && (await membershipOf(devs.membershipId)).status === "paused" && (await monthOf(devsOpen.id)).endedHow === "given_up" && devsRow?.paused === "Paused" && rowLines(devsRow) === HOST_WORDS.memberPaused(false) && devsRow.pause === null && devsRow.undo === null && devsRow.end !== null, `${done?.notice} / ${rowLines(devsRow)}`);
      const again = await step(maya, devs.membershipId, "pause", { ...devsPause, sure: true });
      const undoPaused = await step(maya, devs.membershipId, "undo-pause");
      check("a paused member cannot be paused again or \"undone\": refused in the money function's sentences, never said as done", refusal(again) === "not_valid" && sentence(again) === "This membership is already paused." && refusal(undoPaused) === "not_valid" && sentence(undoPaused).startsWith("This membership can no longer be switched back on."), `${told(again)} / ${told(undoPaused)}`);
    }

    // ----------------------------------------------------------------------
    console.log("\n5. An offer of less time: taken back both ways, and never without a clear choice");
    {
      const id = guss.membershipId;
      const offerId = await offerLessTime(id, guss.monthId);
      const row = rowOf(pageOf(await get(maya)), id);
      check("the offer she made is on his row, with the two ways of taking it back, and what the month's end then depends on", rowLines(row).includes("You offered them 1 hour a month instead. They have not answered yet.") && rowLines(row).includes("It renews then only if they accept the smaller time you offered; otherwise it is paused.") && row?.offer?.offerId === offerId && row.offer.keep === HOST_WORDS.takeBackKeep && row.offer.pause === HOST_WORDS.takeBackPause, rowLines(row));
      check("\"Pause after this month\" on that row comes with a question: the pause takes the offer back, and \"Undo\" does not bring it back", row?.pause?.sure?.title === "Pause after this month?" && said(row.pause.sure.words) === `${gus.name}. ${HOST_APP_WORDS.pauseAfterMonth} ${HOST_APP_WORDS.pauseClosesOffer}` && row.pause.sure.yes === "Pause after this month", said(row?.pause?.sure?.words));

      const unclear = [await step(maya, id, "take-back-offer", { offer: offerId }), await step(maya, id, "take-back-offer", { offer: offerId, keep: "true" }), await step(maya, id, "take-back-offer", { offer: offerId, keep: 0 }), await step(maya, id, "take-back-offer", { offer: offerId, keep: null }), await step(maya, id, "take-back-offer", { keep: false }), await step(maya, id, "take-back-offer", { offer: "", keep: false }), await step(maya, id, "take-back-offer")];
      const stillOpen = await membershipOf(id);
      check("without a real true or false for \"keep\", or without the offer it is about: refused, never read as \"pause them\", and the offer stays open", unclear.every((reply) => refusal(reply) === "not_valid" && sentence(reply) === HOST_APP_WORDS.chooseHow) && stillOpen.offerId === offerId && stillOpen.hostStoppedAt === null, unclear.map(refusal).join(","));
      const wrong = await step(maya, id, "take-back-offer", { offer: randomUUID(), keep: false });
      check("with an id that is not the open offer's: refused in the money function's sentence, the offer stays open", refusal(wrong) === "not_valid" && sentence(wrong) === "This offer is no longer open." && (await membershipOf(id)).offerId === offerId, told(wrong));

      const kept = pageOf(await step(maya, id, "take-back-offer", { offer: offerId, keep: true }));
      const afterKept = await membershipOf(id);
      check("taken back, keeping him at his time: the offer is gone, nothing stops his renewal, said in the short sentence", kept?.notice === "The offer was taken back. They go on with the time they had." && afterKept.offerId === null && afterKept.hostStoppedAt === null && afterKept.ownMinutes === MINUTES && rowOf(kept, id)?.offer === null, kept?.notice ?? "no answer");
      const second = await offerLessTime(id, guss.monthId);
      const dropped = pageOf(await step(maya, id, "take-back-offer", { offer: second, keep: false }));
      const afterDropped = await membershipOf(id);
      check("taken back, pausing him after this month: the offer is gone and her stop is there, with \"Undo\"", dropped?.notice === "The offer was taken back. They are paused when this month ends." && afterDropped.offerId === null && afterDropped.hostStoppedAt !== null && (rowOf(dropped, id)?.undo ?? null) !== null, dropped?.notice ?? "no answer");
      const late = await step(maya, id, "take-back-offer", { offer: second, keep: false });
      check("pressed again, the offer is no longer open: refused, never said as done", refusal(late) === "not_valid" && sentence(late) === "This offer is no longer open.", told(late));
      await plainAgain(id);
    }

    console.log("\n5b. An offer of more time (plans/133): made from the row's list, and cancelled");
    {
      const id = guss.membershipId;
      const before = rowOf(pageOf(await get(maya)), id);
      const first = before?.offerMore?.choices[0];
      check("his row lists the times her hours have room for, each with its monthly amount, under \"Offer more time\"", before?.offerMore?.button === "Offer more time" && first !== undefined && first.value > MINUTES && / a month$/.test(first.words) && before.more === null, JSON.stringify(before?.offerMore));
      const notANumber = await step(maya, id, "offer-more", { minutes: "240" });
      check("a time that is no number: refused, nothing offered", refusal(notANumber) === "not_valid" && (await membershipOf(id)).moreOfferId === null, told(notANumber));
      const offered = pageOf(await step(maya, id, "offer-more", { minutes: first?.value }));
      const open = await membershipOf(id);
      const row = rowOf(offered, id);
      check("offered: the website's sentence; his row says what she offered, with \"Cancel offer\" and no second \"Offer more time\"", offered?.notice === HOST_WORDS.moreSent && open.moreOfferId !== null && open.moreOfferMinutes === first?.value && row?.more?.offerId === open.moreOfferId && row.more.cancel === "Cancel offer" && row.offerMore === null && rowLines(row).includes(HOST_WORDS.moreOffered(first?.value ?? 0, MINUTES)), offered?.notice ?? told(await get(maya)));
      check("\"Pause after this month\" on that row comes with a question: the pause cancels the offer, and \"Undo\" does not bring it back", said(row?.pause?.sure?.words) === `${gus.name}. ${HOST_APP_WORDS.pauseAfterMonth} ${HOST_APP_WORDS.pauseClosesMore}`, said(row?.pause?.sure?.words));
      const wrong = await step(maya, id, "cancel-more", { offer: randomUUID() });
      check("\"Cancel offer\" with an id that is not the open offer's: refused, the offer stays", refusal(wrong) === "not_valid" && sentence(wrong) === "This offer is no longer open." && (await membershipOf(id)).moreOfferId === open.moreOfferId, told(wrong));
      const cancelled = pageOf(await step(maya, id, "cancel-more", { offer: open.moreOfferId }));
      const after = await membershipOf(id);
      check("cancelled: the offer is gone, nothing else about him changed, and \"Offer more time\" is back", cancelled?.notice === HOST_WORDS.moreTookBack && after.moreOfferId === null && after.ownMinutes === MINUTES && (rowOf(cancelled, id)?.offerMore ?? null) !== null && rowOf(cancelled, id)?.more === null, cancelled?.notice ?? "no answer");
    }

    console.log("\n5c. \"Offer less time\" (plans/134): only for a member who has more than her membership's time");
    {
      const id = guss.membershipId;
      check("Gus has her membership's time: his row has no \"Offer less time\"", (rowOf(pageOf(await get(maya)), id)?.offerLess ?? null) === null);
      // Pretended: Gus accepted more time earlier, an hour more than her membership's.
      await db.update(schema.memberships).set({ ownMinutes: MINUTES + 60 }).where(eq(schema.memberships.id, id));
      const before = rowOf(pageOf(await get(maya)), id);
      const choices = before?.offerLess?.choices ?? [];
      check("now his row lists the smaller times, down to her membership's and no lower, with the sentence about the pause and \"Yes, offer\"", before?.offerLess?.button === "Offer less time" && choices.map((one) => one.value).join() === `${MINUTES + 30},${MINUTES}` && before.offerLess.send === "Yes, offer" && before.offerLess.what === HOST_WORDS.lessWhat, JSON.stringify(before?.offerLess));
      const notANumber = await step(maya, id, "offer-less", { minutes: String(MINUTES) });
      const tooLittle = await step(maya, id, "offer-less", { minutes: MINUTES - 30 });
      check("a time that is no number, and one below her membership's time: refused, nothing offered", refusal(notANumber) === "not_valid" && refusal(tooLittle) === "not_valid" && /that is your membership's time/.test(sentence(tooLittle)) && (await membershipOf(id)).offerId === null, `${told(notANumber)} / ${told(tooLittle)}`);
      const offered = pageOf(await step(maya, id, "offer-less", { minutes: MINUTES }));
      const open = await membershipOf(id);
      const row = rowOf(offered, id);
      check("offered: the website's sentence; his row has the two buttons that cancel it, and no second \"Offer less time\" or \"Offer more time\"", offered?.notice === HOST_WORDS.lessSent && open.offerId !== null && open.offeredMinutes === MINUTES && open.ownMinutes === MINUTES + 60 && row?.offer?.offerId === open.offerId && row.offerLess === null && row.offerMore === null, offered?.notice ?? "no answer");
      const again = await step(maya, id, "offer-less", { minutes: MINUTES });
      check("sent a second time: refused, the first offer stays", refusal(again) === "not_valid" && (await membershipOf(id)).offerId === open.offerId, told(again));
      await plainAgain(id);
      await db.update(schema.memberships).set({ ownMinutes: MINUTES }).where(eq(schema.memberships.id, id));
    }

    // ----------------------------------------------------------------------
    console.log("\n6. Every address in each position of the apps' switch, with the founder's switch for the host and her own offer on and off");
    {
      /** Before each round: Ben renews with no stop; Cleo has the host's own pause (her row has "Undo"); Gus has an offer of less time he has not answered. */
      async function fixture(): Promise<string> {
        await plainAgain(bens.membershipId);
        await plainAgain(cleos.membershipId);
        await db.update(schema.memberships).set({ hostStoppedAt: new Date() }).where(eq(schema.memberships.id, cleos.membershipId));
        await plainAgain(guss.membershipId);
        return offerLessTime(guss.membershipId, guss.monthId);
      }
      const bensPause = { month: bens.monthId, effect: "after_month" };
      /** Reading, pausing and ending, which must work however the switches stand. Pausing is really done, and put back; ending is asked about, and not answered. */
      async function alwaysWorks(label: string): Promise<AppHostMembership | null> {
        const read = pageOf(await get(maya));
        const bensRow = rowOf(read, bens.membershipId);
        const paused = await step(maya, bens.membershipId, "pause", bensPause);
        const stopped = (await membershipOf(bens.membershipId)).hostStoppedAt !== null;
        await plainAgain(bens.membershipId);
        const ending = await step(maya, bens.membershipId, "end");
        check(`${label}: she reads her members, pauses one (done), and is asked before ending one (nothing done)`, read !== null && (read.members?.rows.length ?? 0) >= 5 && (bensRow?.pause ?? null) !== null && (bensRow?.end ?? null) !== null && pageOf(paused)?.notice === "Their renewal is stopped. They are paused when this month ends." && stopped && askOf(ending)?.ask.title === HOST_WORDS.endAskTitle(ben.name) && (await membershipOf(bens.membershipId)).status === "active", `${told(paused)} / ${told(ending)}`);
        return read;
      }
      /** One round: what each address answers as the switches stand. */
      async function round(position: "on" | "use_only" | "off", founder: boolean, offer: boolean) {
        await setSwitches({ appMemberships: position });
        await (founder ? founderOn() : founderOff());
        await offerOn(offer);
        const offerId = await fixture();
        const label = `${position}, the founder's switch ${founder ? "on" : "off"} for her, her offer ${offer ? "on" : "off"}`;
        const read = await alwaysWorks(label);
        const preview = await get(maya, "/change?on=1&price=28.00&minutes=120");
        const save = await post(maya, "/change", { on: true, priceCents: 700, minutes: 120, mark: "not-the-mark" });
        const undo = await step(maya, cleos.membershipId, "undo-pause");
        const takeBack = await step(maya, guss.membershipId, "take-back-offer", { offer: offerId, keep: false });
        const codes = [preview, save, undo, takeBack].map(refusal);
        const priceKept = (await offerOf(maya.id)).pricePer15Cents === MEMBER_PRICE;
        if (position === "on") {
          // Nothing is switched off for the apps: each step is the money function's own to take or refuse (a mark that
          // is not the page's, memberships not open for her, her offer off).
          const cleosRow = rowOf(read, cleos.membershipId);
          const gussRow = rowOf(read, guss.membershipId);
          check(`${label}: nothing is refused as switched off; the form, "Undo" and the ways to take an offer back are there, and saving with a mark that is not the page's saves nothing`, !codes.includes("switched_off") && refusal(save) === "not_valid" && priceKept && read?.change !== null && (cleosRow?.undo ?? null) !== null && (gussRow?.offer ?? null) !== null && refusal(takeBack) === "an answer", codes.join(","));
          if (founder) check(`${label}: how her offer stands is the website's sentence`, linesOf(read).some((line) => (offer ? line.startsWith("Your membership is on. Members pay $60.00 a month") : line === HOST_WORDS.offerOff)) && !linesOf(read).includes(HOST_WORDS.notOpenNow), linesOf(read).join(" | ").slice(0, 200));
          else {
            // Left out of the founder's list while memberships are on for others: the apps are still "on" for her. She looks after what exists: a lower price can be shown, new terms cannot.
            const newTerms = changeOf(await get(maya, "/change?on=1&price=30.00&minutes=150"));
            check(`${label}: the founder's-switch sentence is there; a lower price can still be shown, and other terms are refused as "not open"`, linesOf(read).includes(HOST_WORDS.notOpenNow) && changeOf(preview)?.kind === "ok" && newTerms?.kind === "cannot_save" && newTerms.problem === "Memberships are not open at the moment.", `${changeOf(preview)?.kind} / ${newTerms?.kind === "cannot_save" ? newTerms.problem : newTerms?.kind}`);
          }
        } else {
          const cleosNow = await membershipOf(cleos.membershipId);
          const gussNow = await membershipOf(guss.membershipId);
          check(`${label}: what a change would do, saving it, "Undo" and taking an offer back are refused as switched off, and nothing is changed`, codes.every((code) => code === "switched_off") && priceKept && cleosNow.hostStoppedAt !== null && gussNow.offerId === offerId && gussNow.hostStoppedAt === null, codes.join(","));
          check(`${label}: the reading holds one short sentence about her offer with no price, no form, no "Undo", no way to take an offer back, and none of the sentences about offering`, restricted(read) && linesOf(read).includes(offer ? HOST_APP_WORDS.offerOn : HOST_APP_WORDS.offerOff) && linesOf(read).includes(HOST_WORDS.notOpenNow) === !founder && rowLines(rowOf(read, cleos.membershipId)).includes("You chose \"Pause after this month\".") && rowLines(rowOf(read, guss.membershipId)).includes("You offered them 1 hour a month instead.") && said(rowOf(read, bens.membershipId)?.terms).includes("$30.00 per hour"), linesOf(read).join(" | "));
        }
      }
      for (const position of ["on", "use_only", "off"] as const) {
        for (const [founder, offer] of [[true, true], [false, true], [true, false]] as const) await round(position, founder, offer);
      }
      await offerOn(true);

      // Memberships off for everyone (the founder's own switch), with the apps' switch saying "on": the apps are "off".
      await setSwitches({ memberships: "off", appMemberships: "on" });
      await fixture();
      {
        const label = "memberships off for everyone, the apps' switch \"on\"";
        const read = await alwaysWorks(label);
        const refused = [await get(maya, "/change?on=1&price=28.00&minutes=120"), await post(maya, "/change", { on: true, priceCents: 700, minutes: 120, mark: "not-the-mark" }), await step(maya, cleos.membershipId, "undo-pause")].map(refusal);
        const start = await asApp("/api/app/start", { jar: maya.jar });
        check(`${label}: the app is told "off", everything that sets what members pay is refused as switched off, and the reading is the short one`, (start.json as AppStart | null)?.switches.memberships === "off" && refused.every((code) => code === "switched_off") && restricted(read) && linesOf(read).includes(HOST_WORDS.notOpenNow), refused.join(","));
      }
      await founderOn();

      // ---- A page "what this change does" is open on her phone when the apps' switch is turned off, and Gus has an
      // unanswered offer of less time (Astra's table).
      await setSwitches({ appMemberships: "on" });
      const offerId = await fixture();
      const open = okOf(await get(maya, "/change?on=1&price=28.00&minutes=120"));
      await setSwitches({ appMemberships: "off" });
      const old = [await post(maya, "/change", saving(open)), await step(maya, cleos.membershipId, "undo-pause"), await step(maya, guss.membershipId, "take-back-offer", { offer: offerId, keep: true }), await step(maya, guss.membershipId, "take-back-offer", { offer: offerId, keep: false })].map(refusal);
      check("the page's \"Save\" with its true mark, \"Undo\" and both ways of taking the offer back are refused as switched off, and nothing is changed", open !== null && old.every((code) => code === "switched_off") && (await offerOf(maya.id)).pricePer15Cents === MEMBER_PRICE && (await membershipOf(cleos.membershipId)).hostStoppedAt !== null && (await membershipOf(guss.membershipId)).offerId === offerId, old.join(","));
      // A pause goes back with the offer of less time its row showed: pausing closes that offer for good.
      const gussPause = { month: guss.monthId, effect: "after_month", offer: offerId };
      const asked = askOf(await step(maya, guss.membershipId, "pause", gussPause));
      // A "yes" from a screen that showed no offer (read before the offer was made) is a yes to something else: asked again, nothing done.
      const unseen = askOf(await step(maya, guss.membershipId, "pause", { month: guss.monthId, effect: "after_month", sure: true }));
      check("a yes to \"Pause\" from a screen that showed no offer does not close the offer: the question comes again, with the offer it is about", unseen?.pause?.offer === offerId && (await membershipOf(guss.membershipId)).offerId === offerId && (await membershipOf(guss.membershipId)).hostStoppedAt === null);
      const notYet = await membershipOf(guss.membershipId);
      const paused = pageOf(await step(maya, guss.membershipId, "pause", { ...gussPause, sure: true }));
      const gussAfter = await membershipOf(guss.membershipId);
      check("\"Pause\" still works there: asked first because it takes his offer back for good (nothing done), then done", asked?.ask.title === "Pause after this month?" && said(asked.ask.words).endsWith(HOST_APP_WORDS.pauseClosesOffer) && asked.pause?.month === guss.monthId && asked.pause.effect === "after_month" && notYet.offerId === offerId && notYet.hostStoppedAt === null && paused?.notice === "Their renewal is stopped. They are paused when this month ends." && gussAfter.hostStoppedAt !== null && gussAfter.offerId === null, `${said(asked?.ask.words).slice(-80)} / ${paused?.notice}`);
      check("what \"Pause\" answers there is the short reading: her own pause is said on his row, with no \"Undo\"", restricted(paused) && rowLines(rowOf(paused, guss.membershipId)).includes("You chose \"Pause after this month\".") && rowOf(paused, guss.membershipId)?.undo === null && !JSON.stringify(paused).includes("Undoing your pause"), linesOf(paused).join(" | "));

      // "End membership" works there too, for Hal, whose month is only held: the hold is let go.
      const halsAsk = askOf(await step(maya, hals.membershipId, "end"));
      const ended = pageOf(await step(maya, hals.membershipId, "end", { sure: true }));
      const halsMonth = await monthOf(hals.monthId);
      const halsIntent = await stripe().paymentIntents.retrieve(halsMonth.stripePaymentIntentId!);
      check("\"End membership\" still works there: asked first, naming him; then ended, said in the short sentence, and the answer is the short reading without his row", halsAsk?.ask.title === HOST_WORDS.endAskTitle(hal.name) && halsAsk?.pause === null && ended?.notice === "The membership has ended." && restricted(ended) && rowOf(ended, hals.membershipId) === null && (await membershipOf(hals.membershipId)).status === "ended" && (await membershipOf(hals.membershipId)).endedBy === "host", `${ended?.notice} / ${linesOf(ended).join(" | ")}`);
      check("ending a member whose month was only held lets the hold go: nothing was charged", halsMonth.endedHow === "ending" && halsIntent.status === "canceled" && halsIntent.amount_received === 0, `${halsMonth.endedHow} / ${halsIntent.status}`);

      await setSwitches({ appMemberships: "on" });
      // "Undo" is for the pause its row showed: a screen left open since an older pause undoes nothing.
      const shownStop = rowOf(pageOf(await get(maya)), guss.membershipId)?.undo?.stopped ?? "";
      const stale = await step(maya, guss.membershipId, "undo-pause", { stopped: new Date(Date.parse(shownStop) - MINUTE).toISOString() });
      check("\"Undo\" from a screen that showed an older pause is refused, and her pause stands", shownStop !== "" && refusal(stale) === "not_valid" && sentence(stale) === HOST_APP_WORDS.movedOn && (await membershipOf(guss.membershipId)).hostStoppedAt !== null, `${refusal(stale)}: ${sentence(stale)}`);
      const unnamed = await post(maya, `/members/${guss.membershipId}/undo-pause`, {});
      check("\"Undo\" that names no pause is held to nothing: refused, and her pause stands", refusal(unnamed) === "not_valid" && (await membershipOf(guss.membershipId)).hostStoppedAt !== null, refusal(unnamed));
      const undone = pageOf(await step(maya, guss.membershipId, "undo-pause", { stopped: shownStop }));
      const gussBack = await membershipOf(guss.membershipId);
      check("back in \"on\", \"Undo\" takes her pause back and does not bring the offer back", undone?.notice === "Your pause was undone." && gussBack.hostStoppedAt === null && gussBack.offerId === null && rowOf(undone, guss.membershipId)?.offer === null && !rowLines(rowOf(undone, guss.membershipId)).includes("You offered them"), undone?.notice ?? "no answer");
      await plainAgain(cleos.membershipId);
    }

    // ----------------------------------------------------------------------
    console.log("\n7. \"End membership\": asked once more, for a member only, and what follows");
    const invitedKai = await invite(kai);
    {
      const id = bens.membershipId;
      const callOf = async () => (await db.select().from(schema.calls).where(and(eq(schema.calls.hostId, maya.id), eq(schema.calls.customerId, ben.id), gt(schema.calls.startsAt, new Date()))))[0];
      const before7 = await monthOf(bens.monthId);
      const asked = askOf(await step(maya, id, "end"));
      const notAYes = [await step(maya, id, "end", { sure: "true" }), await step(maya, id, "end", { sure: 1 }), await step(maya, id, "end", { sure: null })].map((reply) => askOf(reply)?.ask.title);
      check("without a real yes: the question, which names him and says it cannot be undone, and nothing is done", asked?.ask.title === HOST_WORDS.endAskTitle(ben.name) && said(asked.ask.words) === HOST_WORDS.endAsk && asked.ask.yes === "End membership" && asked.ask.no === "Not yet" && asked.ask.message?.hint === HOST_WORDS.endAskHint(ben.name) && asked.ask.message.max === 300 && asked.pause === null && notAYes.every((title) => title === HOST_WORDS.endAskTitle(ben.name)) && (await membershipOf(id)).status === "active" && (await callOf())?.cancelledAt === null, said(asked?.ask.words).slice(0, 80));
      // A few words for him go with the "yes" (plans/196). One that the word filter of messages refuses, or that is too long, ends nothing.
      const rude = await step(maya, id, "end", { sure: true, message: "you are a whore" });
      const tooLong = await step(maya, id, "end", { sure: true, message: "a".repeat(301) });
      check("a message with a word that is not allowed, or one that is too long, ends nothing and says so", pageOf(rude) === null && /^The membership was not ended\. Your message has words/.test(sentence(rude)) && pageOf(tooLong) === null && sentence(tooLong) === "The membership was not ended. Please keep your message under 300 characters." && (await membershipOf(id)).status === "active" && (await endedEmails(id)).member === null, `${sentence(rude)} / ${sentence(tooLong)}`);
      const ended = pageOf(await step(maya, id, "end", { sure: true, message: "  Ben, thank you.\nI am taking a break.  " }));
      const after = await membershipOf(id);
      const bensMail = await endedEmails(id);
      check("her words are kept with the ended membership, and stand in his email under \"has ended.\", signed with her name; her own copy holds none of them and no reason", after.endedNote === "Ben, thank you.\nI am taking a break." && bensMail.member !== null && /has ended\.\n\n\u201cBen, thank you\. I am taking a break\.\u201d \u2013 \S/.test(bensMail.member.body) && !bensMail.member.body.includes("the host ended it") && bensMail.host !== null && bensMail.host.body.includes("'s membership with you has ended.\n") && !bensMail.host.body.includes("thank you"), bensMail.member?.body.slice(0, 200) ?? "no email");
      // What he reads in the apps: his own membership screen, from the apps' address for it.
      const bensScreen = (await asApp(`/api/app/memberships/${id}`, { jar: ben.jar })).text;
      check("his own membership screen in the apps says \"Ended.\" and her words, signed with her name, and no reason", bensScreen.includes("\"Ended.\"") && bensScreen.includes("\u201cBen, thank you. I am taking a break.\u201d \u2013 ") && !bensScreen.includes("the host ended it"), bensScreen.slice(0, 300));
      const owed = await db.select().from(schema.membershipRefunds).where(eq(schema.membershipRefunds.monthId, bens.monthId));
      const owedCents = owed.reduce((sum, line) => sum + line.amountCents, 0);
      check("with it: ended at once by the host, said in the short sentence, and he is gone from her list", ended?.notice === "The membership has ended." && after.status === "ended" && after.endedBy === "host" && rowOf(ended, id) === null && !JSON.stringify(ended).includes(id), ended?.notice ?? "no answer");
      const coming = await db.select().from(schema.calls).where(and(eq(schema.calls.hostId, maya.id), eq(schema.calls.customerId, ben.id), gt(schema.calls.startsAt, new Date())));
      check("his coming member call is cancelled, and the paid time he had not used is owed back to his card", coming.length > 0 && coming.every((call) => call.cancelledAt !== null) && before7.status === "running" && owed.length > 0 && owedCents === before7.totalCents, `${coming.length} call(s); ${owed.length} line(s), ${owedCents} of ${before7.totalCents} cents (${before7.freeCents} were free)`);
      const again = [await step(maya, id, "end", { sure: true }), await step(maya, id, "end"), await step(maya, id, "pause", { month: bens.monthId, effect: "after_month" }), await step(maya, id, "undo-pause")].map(refusal);
      check("pressed again, and every other step for him: \"not found\", also before the question", again.every((code) => code === "not_found"), again.join(","));

      // (One email is written by the running app and one by this tool, which may know the website under another port: the address in a link is not compared.)
      // The same emails as when the website's own function ends a twin: Hal was ended from the app (part 6), Tom by the function the website's button calls.
      await E.endByHost({ membershipId: toms.membershipId, hostId: maya.id, now: new Date() });
      const [fromApp, fromSite] = [await endedEmails(hals.membershipId), await endedEmails(toms.membershipId)];
      const alike = (mail: { subject: string; body: string } | null, person: Person, membershipId: string) => (mail ? `${mail.subject}\n${mail.body}`.replaceAll(person.name, "NAME").replaceAll(membershipId, "ID").replace(/https?:\/\/localhost:\d+/g, "SITE") : null);
      check("ending from the app queues the same two emails, word for word, as the website's own function does for a twin", fromApp.member !== null && fromApp.host !== null && alike(fromApp.member, hal, hals.membershipId) === alike(fromSite.member, tom, toms.membershipId) && alike(fromApp.host, hal, hals.membershipId) === alike(fromSite.host, tom, toms.membershipId) && fromApp.host.body.includes("'s membership with you has ended.\n") && fromApp.member.body.includes("has ended.\n") && !`${fromApp.member.body}${fromApp.host.body}`.includes("the host ended it"), `${fromApp.member ? "member" : "no member"} ${fromApp.host ? "host" : "no host"} / ${fromSite.member ? "member" : "no member"} ${fromSite.host ? "host" : "no host"}${firstDifference(alike(fromApp.member, hal, hals.membershipId), alike(fromSite.member, tom, toms.membershipId), "member's")}${firstDifference(alike(fromApp.host, hal, hals.membershipId), alike(fromSite.host, tom, toms.membershipId), "host's")}`);

      // A first joining that never got its payment: she can end it, and nobody is written to about an ending.
      const faysEnded = pageOf(await step(maya, fays.membershipId, "end", { sure: true }));
      const faysMail = await endedEmails(fays.membershipId);
      check("ending someone at their first card step ends it, and queues no email about an ending (they were never a member)", faysEnded?.notice === "The membership has ended." && (await membershipOf(fays.membershipId)).status === "ended" && rowOf(faysEnded, fays.membershipId) === null && faysMail.member === null && faysMail.host === null);

      // An invitation is counted in her list and is no row: no step of the app's finds it, and "End membership" can never take it back.
      const kaisSteps = [await step(maya, invitedKai.membershipId, "end"), await step(maya, invitedKai.membershipId, "end", { sure: true }), await step(maya, invitedKai.membershipId, "pause", { month: randomUUID(), effect: "after_month" }), await step(maya, invitedKai.membershipId, "undo-pause"), await step(maya, invitedKai.membershipId, "take-back-offer", { offer: randomUUID(), keep: false })].map(refusal);
      check("an invitation, sent to each of a member's steps: \"not found\", also before the question, and the invitation stands", kaisSteps.every((code) => code === "not_found") && (await membershipOf(invitedKai.membershipId)).status === "invited", kaisSteps.join(","));
      // The same under the locks, where a first joining can have fallen back to an invitation after the list was read:
      // asked of the money function itself, with the app's "for a member only".
      const locked = await E.endByHost({ membershipId: invitedKai.membershipId, hostId: maya.id, memberOnly: true, now: new Date() }).then(
        () => "done",
        (error: unknown) => (error instanceof MembershipNotFound ? "not found" : `another refusal: ${why(error)}`),
      );
      const endedAgain = await E.endByHost({ membershipId: hals.membershipId, hostId: maya.id, memberOnly: true, now: new Date() }).then(
        () => "done",
        (error: unknown) => (error instanceof MembershipNotFound ? "not found" : `another refusal: ${why(error)}`),
      );
      const kais = await membershipOf(invitedKai.membershipId);
      const [openLine] = await db.select().from(schema.membershipInvitations).where(eq(schema.membershipInvitations.inviteId, invitedKai.inviteId));
      check("on the locked row, \"for a member only\" refuses an invitation and an ended membership as \"not found\": the invitation is still open, and nobody was written to", locked === "not found" && endedAgain === "not found" && kais.status === "invited" && kais.inviteId === invitedKai.inviteId && openLine?.outcome === "open" && (await db.select().from(schema.emailOutbox).where(like(schema.emailOutbox.dedupeKey, `membership-invite-over:${invitedKai.inviteId}:%`))).length === 0, `${locked} / ${endedAgain} / ${kais.status}`);
    }

    // ----------------------------------------------------------------------
    console.log("\n8. Saving a change: only with the mark of what was shown");
    {
      const offPath = "/change?on=0&price=30.00&minutes=120";
      const off = okOf(await get(maya, offPath));
      const offPoints = (off?.points ?? []).map(said);
      const web = await site("/host?at=membership&memberPrice=30.00&memberMinutes=120&step=ask-off", maya.jar);
      check("switching off is shown point by point, as on the website's page: whose renewal stops, and the invitations that are taken back", off?.title === "Switch your membership off?" && off.save.on === false && offPoints.some((point) => point.startsWith("2 open invitations are taken back")) && offPoints.some((point) => point.startsWith("2 members keep the month they paid for")) && off.points.every((point) => onSite(web, point)) && off.takenAs === null, offPoints.join(" | ").slice(0, 300));
      const stillOn = async () => (await offerOf(maya.id)).on === true && (await membershipOf(invitedKai.membershipId)).status === "invited" && (await membershipOf(cleos.membershipId)).offerStoppedAt === null;
      const malformed = [await post(maya, "/change", { ...saving(off), mark: undefined }), await post(maya, "/change", { ...saving(off), mark: "" }), await post(maya, "/change", { ...saving(off), on: "false" }), await post(maya, "/change", { ...saving(off), on: 0 }), await post(maya, "/change", { ...saving(off), on: undefined }), await post(maya, "/change", { ...saving(off), priceCents: "750" }), await post(maya, "/change", { ...saving(off), minutes: 120.5 }), await post(maya, "/change")];
      check("without the mark, without a real true or false for the switch, or with a value of another kind: refused, and nothing is saved", malformed.every((reply) => refusal(reply) === "not_valid" && sentence(reply) === HOST_APP_WORDS.lookAtChangeAgain) && (await stillOn()), malformed.map(refusal).join(","));
      // She invites someone while the page is open: what it showed is no longer true.
      const invitedIvy = await invite(ivy);
      const stale = await post(maya, "/change", saving(off));
      check("with a mark from before she invited someone: refused in the money function's sentence, and nothing is saved", refusal(stale) === "not_valid" && sentence(stale).startsWith("Something about your membership or your members changed while this page was open. Nothing was saved.") && (await stillOn()) && (await membershipOf(invitedIvy.membershipId)).status === "invited", told(stale));

      const cleosMonthBefore = await monthOf(cleos.monthId);
      const fresh = okOf(await get(maya, offPath));
      const saved = pageOf(await post(maya, "/change", saving(fresh)));
      const cleosNow = await membershipOf(cleos.membershipId);
      const cleosMonth = await monthOf(cleos.monthId);
      check("with the mark of what is shown now: saved, and said in the website's sentence", fresh !== null && fresh.save.mark !== off?.save.mark && saved?.notice === HOST_WORDS.savedSwitchedOff && (await offerOf(maya.id)).on === false, saved?.notice ?? "no answer");
      check("switching off took every open invitation back, stopped her members' renewals, and left a month that has started untouched", (await membershipOf(invitedKai.membershipId)).status !== "invited" && (await membershipOf(invitedIvy.membershipId)).status !== "invited" && (await membershipOf(invitedJay.membershipId)).status !== "invited" && cleosNow.offerStoppedAt !== null && (await membershipOf(guss.membershipId)).offerStoppedAt !== null && cleosNow.status === "active" && cleosMonth.status === cleosMonthBefore.status && cleosMonth.freeCents === cleosMonthBefore.freeCents && cleosMonth.endedHow === null, `${cleosNow.status} / ${cleosMonth.status}`);
      const hosting = await site("/host", maya.jar);
      check("the answer and the website's Hosting page both show it: switched off, and why her members' months do not renew", linesOf(saved).includes(HOST_WORDS.offerOff) && hosting.includes(HOST_WORDS.offerOff) && rowLines(rowOf(saved, cleos.membershipId)).includes(HOST_WORDS.offerSwitchedOff) && hosting.includes(HOST_WORDS.offerSwitchedOff), linesOf(saved).join(" | ").slice(0, 200));

      const on = okOf(await get(maya, "/change?on=1&price=30.00&minutes=120"));
      const back = pageOf(await post(maya, "/change", saving(on)));
      const twice = await post(maya, "/change", saving(on));
      check("switched on again with its own mark, under its own heading (plans/192): saved; the same press again is refused, because what it showed is no longer true", on?.title === "Switch your membership on?" && back?.notice === "Your membership was saved." && (await offerOf(maya.id)).on === true && linesOf(back).some((line) => line.startsWith("Your membership is on. Members pay $60.00 a month")) && (await site("/host", maya.jar)).includes("Your membership is on.") && refusal(twice) === "not_valid", `${back?.notice} / ${told(twice)}`);
      check("switching it on again charged nobody and brought no renewal back by itself", (await membershipOf(cleos.membershipId)).offerStoppedAt !== null && (await monthOf(cleos.monthId)).status === cleosMonthBefore.status);
      // (As "Keep my membership" would leave them, for what follows.)
      await plainAgain(cleos.membershipId);
      await plainAgain(guss.membershipId);
    }

    // ----------------------------------------------------------------------
    console.log("\n9. Paused with an account: the member's, and the host's; and a host whose own account is paused");
    {
      /** An account is paused as the founder's step pauses it, as far as memberships go: the account, its memberships in the same step, then their clean-up. */
      const pauseAccount = async (userId: string) => {
        const changed = await db.transaction(async (tx) => {
          await tx.update(schema.user).set({ pausedAt: new Date(), pausedReason: "a check" }).where(eq(schema.user.id, userId));
          return S.pauseMembershipsOf(tx, userId, new Date());
        });
        for (const changedId of changed) await E.cleanUpEnding(changedId, new Date());
      };
      const lift = (userId: string) => db.update(schema.user).set({ pausedAt: null, pausedReason: null }).where(eq(schema.user.id, userId));
      const withAccount = HOST_WORDS.memberPaused(true);

      await pauseAccount(cleo.id);
      const first = pageOf(await get(maya));
      const cleosRow = rowOf(first, cleos.membershipId);
      check("a membership paused with the member's account stays in her list: the mark, the one sentence, and only \"End membership\"", cleosRow?.paused === "Paused" && rowLines(cleosRow) === withAccount && cleosRow.pause === null && cleosRow.undo === null && cleosRow.offer === null && cleosRow.end?.button === "End membership", rowLines(cleosRow));
      const pauseIt = await step(maya, cleos.membershipId, "pause", { month: cleos.monthId, effect: "after_month" });
      const undoIt = await step(maya, cleos.membershipId, "undo-pause");
      check("\"Pause\" and \"Undo\" sent all the same are refused in the money function's sentences", refusal(pauseIt) === "not_valid" && sentence(pauseIt) === "This membership is already paused." && refusal(undoIt) === "not_valid" && sentence(undoIt).startsWith("This membership can no longer be switched back on."), `${told(pauseIt)} / ${told(undoIt)}`);

      await pauseAccount(maya.id);
      const hers = pageOf(await get(maya));
      const rows = hers?.members?.rows ?? [];
      const gussRow = rowOf(hers, guss.membershipId);
      check("paused with the host's account: the same sentence as for the member's, and neither row says whose account it was", rowLines(gussRow) === withAccount && rowLines(rowOf(hers, cleos.membershipId)) === withAccount && !/your account|their account|the host's account|the member's account|his account|her account/i.test(JSON.stringify(hers)), `${rowLines(gussRow)}`);
      check("a host whose own account is paused still reads her membership and her members, and is sent no button at all", hers !== null && rows.length >= 3 && hers.change === null && hers.members?.small === null && rows.every((row) => row.pause === null && row.undo === null && row.offer === null && row.end === null));
      const refused = [
        await get(maya, "/change?on=1&price=28.00&minutes=120"),
        await post(maya, "/change", { on: true, priceCents: 700, minutes: 120, mark: "a-made-up-mark" }),
        await step(maya, guss.membershipId, "pause", { month: guss.monthId, effect: "after_month" }),
        await step(maya, guss.membershipId, "undo-pause"),
        await step(maya, guss.membershipId, "end", { sure: true }),
        await step(maya, guss.membershipId, "take-back-offer", { offer: randomUUID(), keep: false }),
      ].map(refusal);
      check("every step refuses her as paused, and nothing is done", refused.every((code) => code === "paused") && (await membershipOf(guss.membershipId)).status === "paused", refused.join(","));

      await lift(maya.id);
      const lifted = rowOf(pageOf(await get(maya)), cleos.membershipId);
      const asked = askOf(await step(maya, cleos.membershipId, "end"));
      const ended = pageOf(await step(maya, cleos.membershipId, "end", { sure: true }));
      check("once her own pause is over she can end her member who is still paused with an account: asked first, then ended", (lifted?.end ?? null) !== null && lifted?.pause === null && asked?.ask.title === HOST_WORDS.endAskTitle(cleo.name) && ended?.notice === "The membership has ended." && (await membershipOf(cleos.membershipId)).status === "ended" && rowOf(ended, cleos.membershipId) === null, ended?.notice ?? "no answer");
      await lift(cleo.id);
    }

    // ----------------------------------------------------------------------
    console.log("\n10. Gone from her list: a membership a bank dispute ended, and one cancelled within 14 days");
    {
      // The member's bank disputes a membership payment: the membership the two have is ended at once. Gus's is still
      // there, paused. The host is never told the reason, on a page, in the app, or in her copy of the email.
      const gussBefore = rowOf(pageOf(await get(maya)), guss.membershipId);
      await E.recordMonthDispute(guss.monthId, "open", new Date());
      const after = pageOf(await get(maya));
      const mail = await endedEmails(guss.membershipId);
      check("a membership ended by a bank dispute is simply gone from her list, and nothing in the answer says why", gussBefore !== null && (await membershipOf(guss.membershipId)).status === "ended" && rowOf(after, guss.membershipId) === null && !JSON.stringify(after).includes(guss.membershipId) && !/bank|dispute/i.test(JSON.stringify(after)));
      check("the host's copy of the email about that ending says neutral words in place of the reason; the member's copy keeps it", mail.host !== null && mail.member !== null && !/bank|dispute/i.test(`${mail.host.subject} ${mail.host.body}`) && mail.host.body.includes("has ended: it could not go on.") && mail.member.body.includes("has ended: the member's bank disputed a membership payment."), `${mail.host ? "host copy" : "no host copy"} / ${mail.member ? "member copy" : "no member copy"}`);

      // A new member cancels within 14 days of joining.
      const kims = await member(kim);
      const there = rowOf(pageOf(await get(maya)), kims.membershipId) !== null;
      const cancelled = await F.cancelWithin14Days({ membershipId: kims.membershipId, by: { as: "member", memberId: kim.id }, now: new Date() }).then(
        () => "done",
        (error: unknown) => why(error),
      );
      const gone = pageOf(await get(maya));
      check("a member who cancelled within 14 days is gone from her list", there && cancelled === "done" && (await membershipOf(kims.membershipId)).status === "ended" && rowOf(gone, kims.membershipId) === null && !JSON.stringify(gone).includes(kims.membershipId), cancelled);
      const stillThere = (gone?.members?.rows ?? []).map((row) => row.id).filter((id) => id !== kims.membershipId);
      check("what is left in her list is the one member she paused, and no ended membership", stillThere.length === 1 && stillThere[0] === devs.membershipId && gone?.members?.none === null, `${stillThere.length} rows`);
    }

    // ----------------------------------------------------------------------
    console.log("\n11. Never sent, in any answer of this part");
    {
      const everything = answers.join("\n");
      const people = await db.select({ id: schema.user.id, email: schema.user.email }).from(schema.user).where(inArray(schema.user.id, made));
      const idsSent = people.filter((person) => everything.includes(person.id)).length;
      check("no account id of anyone", answers.length > 100 && people.length === made.length && idsSent === 0, `${answers.length} answers, ${idsSent} of ${people.length} ids found`);
      check("no email address: not a member's, not the host's, and not the one a member saved as their name", !everything.includes("@") && !everything.includes("example.test") && people.every((person) => !everything.includes(person.email)));
      check("no word about a bank or a dispute", !/\bbanks?\b|dispute/i.test(everything));
      check("nothing about a project, a contribution, a diary or a tip, and no word that points to the website", nothingForbidden(everything) && !/website|https?:/i.test(everything));
    }
  } finally {
    // The founder's switches go back first, whatever becomes of the rest.
    await switchesBack().catch(() => {
      failures++;
      console.log(" FAIL  could not put the founder's switches back as they were");
    });
    // An account of this run that was made but never noted (its confirmation email did not come, say) is removed too.
    for (const lost of await db.select({ id: schema.user.id }).from(schema.user).where(like(schema.user.email, `apphost-${RUN}-%`))) if (!made.includes(lost.id)) made.push(lost.id);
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
    await quietly(db.delete(schema.hostProfiles).where(inArray(schema.hostProfiles.userId, ids)));
    await quietly(db.delete(schema.emailOutbox).where(like(schema.emailOutbox.to, `apphost-${RUN}-%`)));
    await quietly(db.delete(schema.identityChecks).where(inArray(schema.identityChecks.userId, ids)));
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
