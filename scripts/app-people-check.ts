/**
 * Testing tool: a person's contacts and the hosts they follow, from the phone app
 * (plans/45-phone-apps/17-contacts-and-following.md), through the app's own addresses:
 *
 *   GET  /api/app/contacts
 *   POST /api/app/contacts/[key]/note | invite | take-back
 *   GET  /api/app/contacts/[key]/notes           her notes for each call with one person (plans/164, part 4)
 *   POST /api/app/calls/[id]/call-note           one call's own note
 *   GET  /api/app/following
 *   POST /api/app/following/[key]/unfollow | choices
 *
 * What is real and what is pretended:
 *   real       every reading and every step (the app's addresses, and through them the website's
 *              own functions): notes, invitations, taking one back, unfollowing, email choices.
 *   pretended  the founder's approval and a ready payout account (written straight into the
 *              database); that people have had calls, follow hosts, are a member, gave to a
 *              project or tipped (written as our own records, with no payment behind them); a
 *              block whose call could not be cancelled yet (the block's row alone).
 *
 * It makes its own people (email "apppeople-<run>-<name>@example.test") and removes them and what
 * they made at the end; the founder's switches are put back exactly as they were found. Like the
 * other tools of this kind it empties the count of sign-in attempts, so it only runs against a
 * database made for checking (its name must end in "_check"), with the app running on that same
 * database. Inviting needs Stripe to be set up for the app (a test key; nothing is asked of
 * Stripe), and that part is skipped without one. The always-on helper should be stopped: for a
 * while there is a member here with no month behind them.
 *
 * The part about emails follows the app as it is found: with emails to followers switched off
 * for the whole site (no postal address), or on.
 *
 * Usage: DATABASE_URL=…/something_check npx tsx scripts/app-people-check.ts [--app=http://localhost:3000]
 */
import { config } from "dotenv";
config({ path: ".env.local", quiet: true });

import { randomBytes, randomUUID } from "node:crypto";
import http from "node:http";
import { and, desc, eq, inArray, like, or, sql } from "drizzle-orm";
import { APP_ORIGIN } from "../src/lib/auth-rules";
import { APP_HEADER, SIGN_IN_HEADER } from "../src/lib/app-door/rules";
import type { AppCallNotes, AppContact, AppContacts, AppHostMembership, AppHostPage, AppFollowedHost, AppFollower, AppFollowers, AppFollowing, AppNoteSaved, AppPart, AppStart, Refusal } from "../src/lib/app-door/types";
import { TERMS_VERSION } from "../src/lib/terms";
import { requireLocalDatabase } from "./local-only";

const BASE = process.argv.find((arg) => arg.startsWith("--app="))?.slice("--app=".length).replace(/\/$/, "") ?? "http://localhost:3000";
const RUN = randomUUID().slice(0, 8);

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
    if (payload !== undefined) request.write(payload);
    request.end();
  });
}
const asCookie = (jar: Jar) => [...jar].map(([name, value]) => `${name}=${value}`).join("; ");
type Person = { id: string; name: string; email: string; jar: Jar };
/** Everything the two lists' addresses answered in this run, a refusal too, with who asked: read at the end for what the apps must not have. */
const answered: Array<{ path: string; who: string | null; text: string; json: unknown }> = [];
/** A request the way the phone app sends it: to the door with its sign-in in the app's own header, to the login tool as the kit does. */
async function asApp(path: string, options: { body?: unknown; jar?: Jar; who?: Person | null } = {}): Promise<Reply> {
  const jar = options.who?.jar ?? options.jar;
  const kept = jar?.size ? asCookie(jar) : null;
  const headers: Record<string, string> = { [APP_HEADER]: "android 1.0.0" };
  if (path.startsWith("/api/app/")) {
    if (kept) headers[SIGN_IN_HEADER] = kept;
  } else {
    headers["expo-origin"] = APP_ORIGIN;
    if (kept) headers.cookie = kept;
  }
  const reply = await plain(path, { body: options.body, jar, headers });
  if (path.startsWith("/api/app/contacts") || path.startsWith("/api/app/following") || path.startsWith("/api/app/hosting/followers")) answered.push({ path, who: options.who?.id ?? null, text: reply.text, json: reply.json });
  return reply;
}
/** A request the way a browser on our own site sends it. */
function asBrowser(path: string, options: { body?: unknown; jar?: Jar } = {}): Promise<Reply> {
  const headers: Record<string, string> = { origin: BASE, "sec-fetch-site": "same-origin", "sec-fetch-mode": "cors", "sec-fetch-dest": "empty" };
  if (options.jar?.size) headers.cookie = asCookie(options.jar);
  return plain(path, { ...options, headers });
}
const pause = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));
const refusal = (reply: Reply) => (reply.json as Refusal | null)?.error?.code ?? `no code, status ${reply.status}`;
const sentence = (reply: Reply) => (reply.json as Refusal | null)?.error?.message ?? `no sentence, status ${reply.status}`;
const keys = (value: unknown) => Object.keys((value ?? {}) as object).sort().join(",");
/** A sentence in parts as plain words, each moment as "[its exact value]". */
const words = (parts: AppPart[] | undefined) => (parts ?? []).map((part) => (typeof part === "string" ? part : "bold" in part ? part.bold : `[${part.time}]`)).join("");
/** Every name of a part anywhere in an answer, however deep. */
function namesIn(value: unknown, found = new Set<string>()): Set<string> {
  if (Array.isArray(value)) for (const item of value) namesIn(item, found);
  else if (value !== null && typeof value === "object") {
    for (const [name, inner] of Object.entries(value)) {
      found.add(name);
      namesIn(inner, found);
    }
  }
  return found;
}

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;
const C = "/api/app/contacts";
const F = "/api/app/following";

async function main() {
  requireLocalDatabase();
  const setting = new URL(process.env.DATABASE_URL ?? "");
  for (const override of ["database", "dbname", "host", "hostaddr", "port", "service"]) {
    if (setting.searchParams.has(override)) throw new Error(`DATABASE_URL must name its database in the address itself, not with "?${override}=".`);
  }
  const { db, schema } = await import("../src/db");
  const [{ name: database }] = (await db.execute(sql`select current_database() as name`)) as unknown as { name: string }[];
  if (!database.endsWith("_check")) throw new Error(`This script empties the attempt limits, so it only runs against a database made for checking (a name ending in "_check"), not "${database}".`);
  const up = await asBrowser("/login").catch(() => null);
  if (!up || up.status !== 200) throw new Error(`The app is not running at ${BASE}. Start it first.`);
  await db.delete(schema.rateLimit);
  const { CONTACTS_WORDS, FOLLOWERS_WORDS } = await import("../src/lib/people/people-words");
  const { appEmailNoteSaid, emailsAboutSaid, FOLLOWING_WORDS, hourLabels, hourNames, plainSaid } = await import("../src/lib/home/following-words");
  const { FOLLOW_REFUSALS } = await import("../src/lib/follows/refusal-words");
  const { EMAILS: EMAIL_NUMBERS } = await import("../src/lib/follows/rules");
  const { sentenceParts } = await import("../src/lib/home/sentence-parts");
  const HOUR_NAMES = hourNames("en");
  const { dayInZone } = await import("../src/lib/booking/calendar");
  const { followEmailsOn } = await import("../src/lib/follows/rules");
  const { WAITING_WORDS } = await import("../src/lib/booking/waiting-words");
  const { HOST_WORDS } = await import("../src/lib/membership/host-words");
  const { hasAskedHost } = await import("../src/lib/people/contacts");
  const { followedHosts } = await import("../src/lib/follows/follows");
  const { endInvitation, takeBackInvitation } = await import("../src/lib/membership/join");
  const { lockCalendar, lockMembership } = await import("../src/lib/membership/locks");
  const { setSwitches, switches } = await import("../src/lib/safety/switches");

  // The switches' row exactly as it is found (or no row at all): that is what is put back.
  const [rowBefore] = await db.select().from(schema.siteSwitches).where(eq(schema.siteSwitches.id, 1));
  const before = await switches();
  const switchesBack = async () => {
    if (!rowBefore) await db.delete(schema.siteSwitches).where(eq(schema.siteSwitches.id, 1));
    else await db.insert(schema.siteSwitches).values(rowBefore).onConflictDoUpdate({ target: schema.siteSwitches.id, set: rowBefore });
  };
  // Is the app at BASE really working on this same database? A switch is turned here, the app is asked whether it
  // sees it, and the row is put back. Nobody is signed up before this has passed.
  {
    let sees = false;
    try {
      await setSwitches({ appOldestVersion: "9000.0.0" });
      const high = await asApp("/api/app/start");
      await setSwitches({ appOldestVersion: "" });
      const none = await asApp("/api/app/start");
      sees = high.status === 200 && none.status === 200 && (high.json as AppStart | null)?.updateNeeded === true && (none.json as AppStart | null)?.updateNeeded === false;
    } finally {
      await switchesBack();
    }
    if (!sees) throw new Error(`The app at ${BASE} does not see changes made in the database "${database}". It is running against another database; nothing was changed there.`);
  }

  const now = new Date();
  const made: string[] = [];
  /** Signs up the app's way, confirms the email in a browser, finishes "18 and terms" (pretended), and signs in the app's way. */
  async function newPerson(name: string): Promise<Person> {
    await db.delete(schema.rateLimit);
    const person = { name: `Peoplecheck ${name} ${RUN}`, email: `apppeople-${RUN}-${name}@example.test`, password: randomBytes(12).toString("base64url"), jar: new Map() as Jar };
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
  /** Someone who never signs in here: an account written straight into the database. */
  async function account(name: string, shownAs?: string): Promise<Person> {
    const id = `ap-${RUN}-${name}`;
    const person = { id, name: shownAs ?? `Account ${name} ${RUN}`, email: `apppeople-${RUN}-${name}@example.test`, jar: new Map() as Jar };
    await db.insert(schema.user).values({ id, name: person.name, email: person.email, emailVerified: true, adultConfirmedAt: now, termsAcceptedAt: now, termsVersion: TERMS_VERSION, timeZone: "America/New_York" });
    made.push(id);
    return person;
  }
  /** Makes someone a host with a page (open to everyone unless `hidden`). */
  async function asHost(who: Person, name: string, displayName: string, options: { price?: number; hidden?: boolean } = {}) {
    const handle = `ap${RUN}${name}`.toLowerCase();
    await db.insert(schema.hostProfiles).values({ userId: who.id, handle, handleKey: handle, displayName, pricePer15Cents: options.price ?? 0, status: "approved", hidden: options.hidden ?? false, usConfirmedAt: now });
    return { ...who, handle, displayName };
  }
  /**
   * The two have talked: a past call, with the request it came from, written straight into the database as our own
   * record. `joined`: who was in it (both, unless said). `source` "admin" makes it a test call.
   */
  async function talked(hostId: string, customerId: string, daysAgo: number, options: { source?: string; joined?: string[] } = {}): Promise<{ id: string; startsAt: Date }> {
    const startsAt = new Date(Math.floor((Date.now() - daysAgo * DAY) / 1000) * 1000);
    const endsAt = new Date(startsAt.getTime() + 15 * MINUTE);
    const [call] = await db.insert(schema.calls).values({ hostId, customerId, startsAt, endsAt, roomName: `apppeople-${randomUUID()}`, pricePer15Cents: 0, freeCancelMinutes: 0, closedAt: new Date(endsAt.getTime() + MINUTE) }).returning();
    await db.insert(schema.bookings).values({ hostId, customerId, startsAt, endsAt, lengthMinutes: 15, breakMinutes: 5, pricePer15Cents: 0, totalCents: 0, freeCancelMinutes: 0, stage: "accepted", source: options.source ?? "customer", requestKey: randomUUID(), requestedAt: startsAt, decidedAt: startsAt, callId: call.id });
    for (const who of options.joined ?? [hostId, customerId]) {
      const session = `PA_${randomUUID().slice(0, 12)}`;
      for (const [type, at] of [["participant_joined", 0], ["participant_left", 900]] as const) {
        await db.insert(schema.attendanceEvents).values({ provider: "livekit", providerEventId: `apppeople-${randomUUID()}`, callId: call.id, type, roomSessionId: "RM_apppeople", participantIdentity: who, participantSessionId: session, providerTime: new Date(startsAt.getTime() + at * 1000), payload: "{}" });
      }
    }
    return { id: call.id, startsAt };
  }

  const contacts = async (who: Person | null) => {
    const reply = await asApp(C, { who });
    return { reply, body: reply.status === 200 ? (reply.json as AppContacts) : null };
  };
  const following = async (who: Person | null) => {
    const reply = await asApp(F, { who });
    return { reply, body: reply.status === 200 ? (reply.json as AppFollowing) : null };
  };
  const press = (who: Person | null, list: string, key: string, step: string, body: unknown = {}) => asApp(`${list}/${key}/${step}`, { who, body });
  const personOn = (page: AppContacts | null, name: string): AppContact | null => page?.people.find((one) => one.name === name) ?? null;
  const hostOn = (page: AppFollowing | null, name: string): AppFollowedHost | null => page?.hosts.find((one) => one.name === name) ?? null;
  const noteOf = async (hostId: string, customerId: string) => (await db.select().from(schema.hostNotes).where(and(eq(schema.hostNotes.hostId, hostId), eq(schema.hostNotes.customerId, customerId))))[0]?.text ?? null;
  const followOf = async (followerId: string, hostId: string) => (await db.select().from(schema.follows).where(and(eq(schema.follows.followerId, followerId), eq(schema.follows.hostId, hostId))))[0];
  const linksOf = async (hostId: string, customerId: string) => db.select().from(schema.memberships).where(and(eq(schema.memberships.hostId, hostId), eq(schema.memberships.customerId, customerId))).orderBy(schema.memberships.createdAt);
  /** What a person at Connect typed when pausing an account: never sent to the app. */
  const PAUSE_REASON = `Paused by the check script, reason ${RUN}`;
  const setPaused = async (who: Person, paused: boolean) => db.update(schema.user).set(paused ? { pausedAt: new Date(), pausedReason: PAUSE_REASON } : { pausedAt: null, pausedReason: null }).where(eq(schema.user.id, who.id));
  // Her note is hers: it may hold the word "tip" and an address she typed. Only what the server writes itself is looked through for such words.
  const NOTE = `Likes mornings, said run ${RUN}. Left a tip once. Writes from ben-${RUN}@example.test.`;
  const PROJECT = `Album ${RUN}`;
  const POST = `An entry ${RUN} about the album`;

  try {
    const maya = await asHost(await newPerson("maya"), "maya", `Maya Host ${RUN}`, { price: 1000 }); // the host
    const ben = await asHost(await newPerson("ben"), "ben", `Ben Hosting ${RUN}`); // her customer, who follows her; a host himself
    const olga = await asHost(await newPerson("olga"), "olga", `Olga Other ${RUN}`); // another host Ben called and follows
    const sam = await newPerson("sam"); // has talked to nobody and follows nobody
    const emma = await account("emma", `Emma <emma-${RUN}@example.test>`); // Maya's customer, whose name holds an email address
    const mona = await account("mona"); // Maya's customer and member
    const jay = await account("jay"); // only ever in a call with Maya that he did not join
    const hilda = await asHost(await account("hilda"), "hilda", `Hilda Hidden ${RUN}`, { hidden: true }); // a host Ben follows, whose page is hidden
    const clara = await asHost(await account("clara"), "clara", `Clara Closed ${RUN}`); // a host Ben follows, whose account is closed

    // Maya can offer a membership: payouts marked ready, her membership switched on, room in her week, and the founder's switch covering her.
    await db.insert(schema.hostSettings).values({ userId: maya.id, payoutsReady: true }).onConflictDoUpdate({ target: schema.hostSettings.userId, set: { payoutsReady: true } });
    await db.insert(schema.membershipOffers).values({ hostId: maya.id, on: true, pricePer15Cents: 750, includedMinutes: 120 });
    await db.insert(schema.hostCalendars).values({ userId: maya.id, timeZone: "America/New_York", lengths: "15,30", noticeHours: 24, noticeMinutes: 1440, horizonWeeks: 4, breakMinutes: 5 });
    await db.insert(schema.weeklyHours).values({ hostId: maya.id, weekday: 1, startMinute: 540, endMinute: 1020 });
    await setSwitches({ ...before, memberships: "named", membershipsHosts: [...new Set([...before.membershipsHosts, maya.id])], appMemberships: "on", appAvailableNow: true });

    // Who has talked with whom. Maya and Ben: two calls that count, a test call and one that only Ben joined.
    const firstWithBen = await talked(maya.id, ben.id, 9);
    const lastWithBen = await talked(maya.id, ben.id, 2);
    await talked(maya.id, ben.id, 4, { source: "admin" });
    await talked(maya.id, ben.id, 3, { joined: [ben.id] });
    const olgaWithBen = await talked(olga.id, ben.id, 5);
    await talked(maya.id, emma.id, 6);
    await talked(maya.id, mona.id, 7);
    await talked(maya.id, jay.id, 8, { joined: [maya.id] });
    // Maya once asked Ben, as a host, for a call that never took place. (Astra's point 1.)
    const asked = new Date(now.getTime() - 20 * DAY);
    await db.insert(schema.bookings).values({ hostId: ben.id, customerId: maya.id, startsAt: new Date(asked.getTime() + DAY), endsAt: new Date(asked.getTime() + DAY + 15 * MINUTE), lengthMinutes: 15, breakMinutes: 5, pricePer15Cents: 0, totalCents: 0, freeCancelMinutes: 0, stage: "declined", source: "customer", requestKey: randomUUID(), requestedAt: asked, decidedAt: asked });
    // Mona is her member (pretended: the row alone).
    await db.insert(schema.memberships).values({ hostId: maya.id, customerId: mona.id, status: "active", period: 1, since: now, ownPricePer15Cents: 750, ownMinutes: 120 });
    // Whom Ben follows. For Maya he ticked the diary email on the website.
    await db.insert(schema.follows).values([
      { followerId: ben.id, hostId: maya.id, how: "self", tellPosts: true },
      { followerId: ben.id, hostId: olga.id, how: "self" },
      { followerId: ben.id, hostId: hilda.id, how: "self" },
      { followerId: ben.id, hostId: clara.id, how: "self" },
      // Olga follows Maya too: a second follower of the same host.
      { followerId: olga.id, hostId: maya.id, how: "self" },
    ]);
    await db.update(schema.user).set({ closedAt: now }).where(eq(schema.user.id, clara.id));

    // ----------------------------------------------------------------------
    console.log("\n1. Who the seven addresses are for");
    const seven: Array<[string, unknown?]> = [[C], [`${C}/x/note`, {}], [`${C}/x/invite`, {}], [`${C}/x/take-back`, {}], [F], [`${F}/x/unfollow`, {}], [`${F}/x/choices`, {}]];
    check("nobody signed in is refused at each of the seven", (await Promise.all(seven.map(async ([path, body]) => refusal(await asApp(path, { body }))))).every((code) => code === "not_signed_in"));
    check("a browser is refused at each of them, signed in or not", (await Promise.all(seven.flatMap(([path, body]) => [asBrowser(path, { body, jar: ben.jar }), asBrowser(path, { body })]))).every((reply) => refusal(reply) === "not_the_app"));
    check("a step that does not exist is not found, on both lists", refusal(await press(maya, C, "x", "anything")) === "not_found" && refusal(await press(ben, F, "x", "anything")) === "not_found");
    check("a mark that is nobody's is not found, for every step", (await Promise.all([press(maya, C, "nobody", "note", { text: "x", shown: null }), press(maya, C, "nobody", "invite"), press(maya, C, "nobody", "take-back", { invitation: "x" }), press(ben, F, "nobody", "unfollow"), press(ben, F, "nobody", "choices", { tellOnline: false })])).every((reply) => refusal(reply) === "not_found"));

    // ----------------------------------------------------------------------
    console.log("\n2. People I have talked to, in both roles");
    const mayas = (await contacts(maya)).body;
    const bens = (await contacts(ben)).body;
    const benForMaya = personOn(mayas, ben.name);
    const mayaForBen = personOn(bens, maya.displayName);
    check("the list has its title, no line under it and nothing else around the people", keys(mayas) === "intro,none,ownPhotoId,people,said,title" && mayas?.title === CONTACTS_WORDS.title && mayas.intro === null && mayas.none === null && mayas.said === null, keys(mayas));
    check("each person is sent with exactly these parts", mayas !== null && mayas.people.length > 0 && mayas.people.every((one) => keys(one) === "accounts,calls,checkIn,datedNotes,invite,inviteAsk,inviteHours,key,manage,memberSince,membership,message,name,note,page,pastCalls,photoId,row,talked,write"), mayas?.people.map(keys).join(" | "));
    // A person's box (plans/139, part 3): the photo and account names a host is handed, "Message", and the past calls
    // one by one. The older parts ("calls", "write", the note's Save words) stay as they were, for an app from before.
    check(
      "Ben's box for Maya has \"Past calls (2)\" with the two calls that count, the last one first, each \"15 minutes\"; no photo and no account names, as he has none",
      benForMaya?.pastCalls?.label === CONTACTS_WORDS.pastCalls(2) && benForMaya.pastCalls.lines.length === 2 && benForMaya.pastCalls.lines[0].at === lastWithBen.startsAt.toISOString() && benForMaya.pastCalls.lines.every((line) => line.length === "15 minutes") && benForMaya.photoId === null && JSON.stringify(benForMaya.accounts) === "[]",
      JSON.stringify([benForMaya?.pastCalls, benForMaya?.photoId, benForMaya?.accounts]),
    );
    check(
      "\"Message\" comes exactly where \"Write to Ben\" does, and says who it is for; Ben, who was her customer, gets neither for Maya",
      (benForMaya?.message === null) === (benForMaya?.write === null) && (benForMaya?.message == null || (benForMaya.message.label === "Message" && benForMaya.message.says.includes(ben.name))) && mayaForBen?.message === null && mayaForBen.write === null && mayaForBen.pastCalls?.label === CONTACTS_WORDS.pastCalls(2),
      JSON.stringify([benForMaya?.message, benForMaya?.write, mayaForBen?.message]),
    );
    check("Maya sees Ben by his own name (that he is a host too is his to tell), most recent first", benForMaya !== null && mayas?.people[0]?.name === ben.name && !mayas.people.some((one) => one.name === ben.displayName), mayas?.people.map((one) => one.name).join(" | "));
    check("with \"2 calls\" and the exact moment of the last one: the test call and the call only he joined are not counted", words(benForMaya?.calls) === `2 calls, the last on [${lastWithBen.startsAt.toISOString()}]`, words(benForMaya?.calls));
    check("Ben sees Maya by her host name, with the same two calls", words(mayaForBen?.calls) === `2 calls, the last on [${lastWithBen.startsAt.toISOString()}]`, words(mayaForBen?.calls));
    check("only Ben gets the way to Maya's page; Maya gets none to his", mayaForBen?.page?.handle === maya.handle && mayaForBen.page.label === CONTACTS_WORDS.theirPage && benForMaya?.page === null);
    check("only Maya gets the note box, with its words; Ben gets no note, no invitation and no line about a membership", benForMaya?.note?.title === WAITING_WORDS.noteTitle(ben.name) && benForMaya.note.text === null && benForMaya.note.max === 5000 && benForMaya.note.save === WAITING_WORDS.noteSave && benForMaya.note.notSaved === WAITING_WORDS.noteNotSaved && mayaForBen?.note === null && mayaForBen.invite === null && mayaForBen.membership === null);
    check("someone who was in no call with her that both joined is not on her list", mayas !== null && mayas.people.length === 3 && !mayas.people.some((one) => one.name === jay.name), mayas?.people.map((one) => one.name).join(" | "));
    const emmaForMaya = personOn(mayas, "A customer");
    check("a customer whose name holds an email address is \"A customer\" in the heading, the button and the note's title", emmaForMaya !== null && emmaForMaya.invite === "Invite this customer to my membership" && emmaForMaya.note?.title === "My notes on this customer" && !JSON.stringify(mayas).includes("emma-"), JSON.stringify(emmaForMaya).slice(0, 200));
    check("she is offered to invite Ben, and reads that Mona is a member of hers", benForMaya?.invite === CONTACTS_WORDS.invite(ben.name) && benForMaya.membership === null && words(personOn(mayas, mona.name)?.membership?.words) === CONTACTS_WORDS.member && personOn(mayas, mona.name)?.invite === null);
    // "Manage membership" (plans/138, part 2): the member's row as her membership screen is sent it, in that person's box only.
    const monasPart = personOn(mayas, mona.name)?.manage ?? null;
    const hostScreen = ((await asApp("/api/app/host/membership", { who: maya })).json as AppHostMembership | null)?.members?.rows ?? [];
    check("Mona has \"Manage membership\" with the very row of Maya's membership screen, and \"End membership\" asks about Mona by name", monasPart?.button === CONTACTS_WORDS.manage && monasPart.close === CONTACTS_WORDS.manageClose && hostScreen.length === 1 && JSON.stringify(monasPart.row) === JSON.stringify(hostScreen[0]) && monasPart.row.end?.sure.title === HOST_WORDS.endAskTitle(mona.name), JSON.stringify(monasPart));
    check("nobody else has one: not Ben, whom she can only invite, and not Maya on Ben's own list", mayas !== null && mayas.people.every((one) => one.name === mona.name || one.manage === null) && mayaForBen?.manage === null);
    const sams = (await contacts(sam)).body;
    check("someone who has talked to nobody reads the website's sentence, and an empty list", sams?.none === CONTACTS_WORDS.none && sams.people.length === 0);
    // Maya runs a project with a diary. Ben gave to it and tipped her after their last call. Sam, who has never had a call
    // with her, gave to it too. (Records only, no payment.) The three lists are read before and after.
    const listed = (page: AppContacts | null) => (page === null ? "not read" : page.people.map((one) => `${one.name}: ${words(one.calls)}`).join(" | "));
    const beforeGiving = [listed(mayas), listed(bens), listed(sams)];
    const [project] = await db.insert(schema.projects).values({ hostId: maya.id, name: PROJECT, startedAt: new Date(now.getTime() - 30 * DAY) }).returning();
    await db.insert(schema.projectPosts).values({ projectId: project.id, text: POST, createdAt: now, updatedAt: now });
    const given = { hostId: maya.id, amountCents: 500, status: "ended", endedAt: now, endedHow: "paid" };
    await db.insert(schema.contributions).values({ ...given, contributorId: ben.id, kind: "once", projectId: project.id, requestKey: randomUUID() });
    await db.insert(schema.contributions).values({ ...given, contributorId: ben.id, kind: "tip", callId: lastWithBen.id, tipCents: 454, requestKey: randomUUID() });
    await db.insert(schema.contributions).values({ ...given, contributorId: sam.id, kind: "once", projectId: project.id, requestKey: randomUUID() });
    const afterGiving = [listed((await contacts(maya)).body), listed((await contacts(ben)).body), listed((await contacts(sam)).body)];
    check(
      "a tip and a contribution put nobody on a list and change no number and no date: not for Ben, who gave after their calls, and not for Sam, who gave and never had a call with her",
      !beforeGiving.includes("not read") && JSON.stringify(afterGiving) === JSON.stringify(beforeGiving) && afterGiving[2] === "" && !afterGiving[0].includes(sam.name) && afterGiving[0].includes(`${ben.name}: 2 calls, the last on [${lastWithBen.startsAt.toISOString()}]`),
      `${beforeGiving.join(" / ")} -> ${afterGiving.join(" / ")}`,
    );

    // ----------------------------------------------------------------------
    console.log("\n3. A host's note");
    const benKey = benForMaya?.key ?? "none";
    const mayaKey = mayaForBen?.key ?? "none";
    const saved = await press(maya, C, benKey, "note", { text: NOTE, shown: null });
    check("she saves a note, and is told so", saved.status === 200 && keys(saved.json) === "text,words" && (saved.json as AppNoteSaved).text === NOTE && (saved.json as AppNoteSaved).words === WAITING_WORDS.noteSaved && (await noteOf(maya.id, ben.id)) === NOTE, `${saved.status} ${saved.text.slice(0, 120)}`);
    check("it is read back in her list to the letter, the word \"tip\" and the address she typed included", personOn((await contacts(maya)).body, ben.name)?.note?.text === NOTE);
    const bensAfterNote = await contacts(ben);
    const olgasAfterNote = await contacts(olga);
    check("and it is in nobody else's: Ben's list and the list of another host who has also had him as a customer are both read, and neither holds it", personOn(bensAfterNote.body, maya.displayName) !== null && personOn(olgasAfterNote.body, ben.name) !== null && !bensAfterNote.reply.text.includes(NOTE) && !olgasAfterNote.reply.text.includes(NOTE));
    const changed = await press(maya, C, benKey, "note", { text: `${NOTE} And evenings.`, shown: NOTE });
    check("she changes it", changed.status === 200 && (changed.json as AppNoteSaved).text === `${NOTE} And evenings.`);
    const older = await press(maya, C, benKey, "note", { text: "From an older copy.", shown: NOTE });
    check("a save from an older copy is refused in the website's words, and the newer note stays", refusal(older) === "not_valid" && sentence(older) === `This note was changed somewhere else. Copy what you typed, then reload the page to see the newer note. ${WAITING_WORDS.noteNotSaved}` && (await noteOf(maya.id, ben.id)) === `${NOTE} And evenings.`, sentence(older));
    const long = await press(maya, C, benKey, "note", { text: "x".repeat(5001), shown: `${NOTE} And evenings.` });
    check("a note that is too long is refused, and nothing is changed", refusal(long) === "not_valid" && sentence(long) === `A note can be up to 5,000 characters. ${WAITING_WORDS.noteNotSaved}` && (await noteOf(maya.id, ben.id)) === `${NOTE} And evenings.`, sentence(long));
    check("a note sent in the wrong form is refused", (await Promise.all([press(maya, C, benKey, "note", { text: 5, shown: null }), press(maya, C, benKey, "note", { text: "x" }), press(maya, C, benKey, "note", {})])).every((reply) => refusal(reply) === "not_valid") && (await noteOf(maya.id, ben.id)) === `${NOTE} And evenings.`);
    await setPaused(maya, true);
    const pausedNote = await press(maya, C, benKey, "note", { text: NOTE, shown: `${NOTE} And evenings.` });
    const pausedList = (await contacts(maya)).body;
    check("a paused Maya can read her list and save a note, as on the website", pausedNote.status === 200 && (await noteOf(maya.id, ben.id)) === NOTE && personOn(pausedList, ben.name)?.note?.text === NOTE);
    check("and is offered no \"Invite\" while paused", pausedList !== null && pausedList.people.every((one) => one.invite === null));
    check("a paused Maya reads Mona's row and is sent no button in it", personOn(pausedList, mona.name)?.manage?.row.end === null && personOn(pausedList, mona.name)?.manage?.row.pause === null);
    check("inviting and taking back are refused as \"paused\"", refusal(await press(maya, C, benKey, "invite")) === "paused" && refusal(await press(maya, C, benKey, "take-back", { invitation: "x" })) === "paused" && (await linksOf(maya.id, ben.id)).length === 0);
    await setPaused(maya, false);

    // ----------------------------------------------------------------------
    console.log("\n4. Whose mark it is, and who hosted the call");
    const benForOlga = personOn((await contacts(olga)).body, ben.name);
    check("each host is sent her own mark for Ben", benForOlga !== null && benForOlga.key !== benKey && benForOlga.note !== null);
    check("another host cannot use Maya's mark for Ben, for any step", (await Promise.all([press(olga, C, benKey, "note", { text: "x", shown: null }), press(olga, C, benKey, "invite"), press(olga, C, benKey, "take-back", { invitation: "x" })])).every((reply) => refusal(reply) === "not_found") && (await noteOf(olga.id, ben.id)) === null);
    check("and her own mark for him works for her", (await press(olga, C, benForOlga?.key ?? "none", "note", { text: "Hers.", shown: null })).status === 200 && (await press(olga, C, benForOlga?.key ?? "none", "note", { text: "", shown: "Hers." })).status === 200 && (await noteOf(olga.id, ben.id)) === null);
    // Maya asked Ben for a call once, so the note function alone would let Ben keep a note about her. The website gives him no box for it.
    const benAsHost = [await press(ben, C, mayaKey, "note", { text: "About my host.", shown: null }), await press(ben, C, mayaKey, "invite"), await press(ben, C, mayaKey, "take-back", { invitation: "x" })];
    check("Ben cannot keep a note about Maya, invite her or take anything back with his mark for her: she was his host, never his customer in a call", (await hasAskedHost(ben.id, maya.id)) === true && benAsHost.every((reply) => refusal(reply) === "not_found" && reply.text === benAsHost[0].text) && (await noteOf(ben.id, maya.id)) === null && (await linksOf(ben.id, maya.id)).length === 0, benAsHost.map(refusal).join(" "));
    check("a mark of one list is of no use at the other", refusal(await press(ben, F, mayaKey, "unfollow")) === "not_found" && (await followOf(ben.id, maya.id)).unfollowedAt === null);

    // ----------------------------------------------------------------------
    console.log("\n4b. Short rows, and a note for each call (plans/164, part 4)");
    const monaForMaya = personOn(mayas, mona.name);
    check(
      "Ben's row says \"Talked twice\", with the days of their first and last call that count; Mona's says \"Member\", with the day she became one",
      benForMaya?.row === "Talked twice" && benForMaya.talked?.times === 2 && benForMaya.talked.firstAt === firstWithBen.startsAt.toISOString() && benForMaya.talked.lastAt === lastWithBen.startsAt.toISOString() && benForMaya.memberSince === null && monaForMaya?.row === `Talked once · ${CONTACTS_WORDS.member}` && monaForMaya.memberSince?.label === CONTACTS_WORDS.memberSince && monaForMaya.memberSince.at === now.toISOString(),
      `${benForMaya?.row} / ${JSON.stringify(benForMaya?.talked)} / ${monaForMaya?.row} / ${JSON.stringify(monaForMaya?.memberSince)}`,
    );
    check("Ben's own list has Maya as a short row too: only the count, nothing about a membership", mayaForBen?.row === "Talked twice" && mayaForBen.memberSince === null, mayaForBen?.row);
    const notesPath = (key: string) => `${C}/${key}/notes`;
    const callNote = (who: Person | null, callId: string, body: unknown) => asApp(`/api/app/calls/${callId}/call-note`, { who, body });
    const callNoteOf = async (hostId: string, callId: string) => (await db.select().from(schema.hostCallNotes).where(and(eq(schema.hostCallNotes.hostId, hostId), eq(schema.hostCallNotes.callId, callId))))[0]?.text ?? null;
    const readNotes = async (who: Person | null, key: string) => {
      const reply = await asApp(notesPath(key), { who });
      return { reply, body: reply.status === 200 ? (reply.json as AppCallNotes) : null };
    };
    // plans/164, part 5: what Ben is sent on Maya's page, and who is sent nothing.
    const herPage = async (who: Person | null) => {
      const reply = await asApp(`/api/app/hosts/${maya.handle}`, { who });
      return reply.status === 200 ? (reply.json as AppHostPage) : null;
    };
    const forBen = await herPage(ben);
    check(
      'on her page Ben is sent "We talked twice": the count, since when and when last, his own photo or none, and nothing else',
      forBen?.together?.times === 2 && forBen.together.firstAt === firstWithBen.startsAt.toISOString() && forBen.together.lastAt === lastWithBen.startsAt.toISOString() && keys(forBen.together) === "firstAt,lastAt,ownPhotoId,times" && forBen.together.ownPhotoId === null,
      JSON.stringify(forBen?.together),
    );
    const [forGuest, forHerself] = [await herPage(null), await herPage(maya)];
    check("someone not signed in, and she herself, are sent none of it", forGuest !== null && forGuest.together === null && forHerself !== null && forHerself.together === null, JSON.stringify([forGuest?.together, forHerself?.together]));
    await db.insert(schema.blocks).values({ blockerId: ben.id, blockedId: maya.id });
    const whileHeBlocks = await herPage(ben);
    await db.delete(schema.blocks).where(and(eq(schema.blocks.blockerId, ben.id), eq(schema.blocks.blockedId, maya.id)));
    check("once Ben has blocked her, her page still answers him, without it", whileHeBlocks !== null && whileHeBlocks.together === null, JSON.stringify(whileHeBlocks?.together));
    await db.insert(schema.blocks).values({ blockerId: maya.id, blockedId: ben.id });
    const whileSheBlocks = await herPage(ben);
    await db.delete(schema.blocks).where(and(eq(schema.blocks.blockerId, maya.id), eq(schema.blocks.blockedId, ben.id)));
    check("her block of Ben takes nothing of it away: his own history never gives a block away", whileSheBlocks?.together?.times === 2, JSON.stringify(whileSheBlocks?.together));
    const empty = await readNotes(maya, benKey);
    check(
      "Maya reads her notes for each call with Ben: the two calls that count, the last one first, each hers to write under, none written yet",
      keys(empty.body) === "calls,max,paid" && empty.body?.paid === null && empty.body?.max === 5000 && empty.body.calls.length === 2 && empty.body.calls[0].id === lastWithBen.id && empty.body.calls[0].at === lastWithBen.startsAt.toISOString() && empty.body.calls[1].id === firstWithBen.id && empty.body.calls.every((one) => keys(one) === "at,hosted,id,text,words" && one.hosted && one.text === null),
      empty.reply.text.slice(0, 300),
    );
    check("nobody signed in is refused there, and a browser too", refusal(await asApp(notesPath(benKey), {})) === "not_signed_in" && refusal(await asBrowser(notesPath(benKey), { jar: maya.jar })) === "not_the_app" && refusal(await asApp(`/api/app/calls/${lastWithBen.id}/call-note`, { body: { text: "x", shown: null } })) === "not_signed_in");
    const others = [await readNotes(olga, benKey), await readNotes(ben, benKey), await readNotes(ben, mayaKey), await readNotes(maya, "nobody")];
    check("another host with Maya's mark, Ben with either mark, and a mark that is nobody's are all the same \"not found\"", others.every((one) => refusal(one.reply) === "not_found" && one.reply.text === others[0].reply.text), others.map((one) => refusal(one.reply)).join(" "));
    // plans/164, rule 23: "Ben supported me with $40.00 in total", read with her notes about him. (A record only, no payment at Stripe.)
    const [benPaid] = await db
      .insert(schema.payments)
      .values({ callId: lastWithBen.id, coversFrom: lastWithBen.startsAt, coversUntil: new Date(lastWithBen.startsAt.getTime() + 30 * 60_000), pricePer15Cents: 2000, bookedCents: 4000, feePercentBps: 0, feeFixedCents: 0, feeForeignCardBps: 0, status: "charged", chargedCents: 4000, chargedAt: new Date(lastWithBen.startsAt.getTime() + 30 * 60_000), originalFeeCents: 0, originalHostShareCents: 4000 })
      .returning({ id: schema.payments.id });
    // A tip is part of that sum, so the apps are sent it only while their own tip switch is on.
    let whileOff: Awaited<ReturnType<typeof readNotes>>, withPaid: Awaited<ReturnType<typeof readNotes>>, forOlga: Awaited<ReturnType<typeof readNotes>>;
    let switchesBefore: Awaited<ReturnType<typeof switches>> | null = null;
    try {
      switchesBefore = await switches();
      await setSwitches({ tipsOff: false, appTips: false });
      whileOff = await readNotes(maya, benKey);
      await setSwitches({ tipsOff: false, appTips: true });
      withPaid = await readNotes(maya, benKey);
      forOlga = await readNotes(olga, benForOlga?.key ?? "none");
    } finally {
      // Whatever happened above: the payment gone before its call is removed, and then the switches as they were.
      await db.delete(schema.payments).where(eq(schema.payments.id, benPaid.id));
      if (switchesBefore) await setSwitches({ tipsOff: switchesBefore.tipsOff, appTips: switchesBefore.appTips });
    }
    check(
      "once Ben has paid for a call, Maya is sent the one sentence of what he paid her; Olga, another host of his, is sent nothing of it",
      withPaid.body?.paid === `${ben.name} supported me with $40.00 in total` && forOlga.reply.status === 200 && forOlga.body?.paid === null && !forOlga.reply.text.includes("$40.00"),
      `${withPaid.body?.paid} / ${forOlga.reply.status} ${forOlga.body?.paid}`,
    );
    check("while the apps' tip switch is off she is sent none of it: a tip is part of that sum", whileOff.reply.status === 200 && whileOff.body?.paid === null && !whileOff.reply.text.includes("$40.00"), String(whileOff.body?.paid));
    const CALL_NOTE = `Knee is better, run ${RUN}.`;
    const lastingBefore = await noteOf(maya.id, ben.id);
    const savedCall = await callNote(maya, lastWithBen.id, { text: CALL_NOTE, shown: null });
    check("she saves a note for their last call, and is told so", savedCall.status === 200 && keys(savedCall.json) === "text,words" && (savedCall.json as AppNoteSaved).text === CALL_NOTE && (await callNoteOf(maya.id, lastWithBen.id)) === CALL_NOTE, `${savedCall.status} ${savedCall.text.slice(0, 160)}`);
    const afterSave = await readNotes(maya, benKey);
    check("it is read back under that call alone, and her lasting note is as it was", afterSave.body?.calls[0].text === CALL_NOTE && afterSave.body.calls[1].text === null && (await noteOf(maya.id, ben.id)) === lastingBefore);
    check("nobody else is sent it: not Ben in his list, not Olga in hers or in her notes with him", !(await contacts(ben)).reply.text.includes(CALL_NOTE) && !(await contacts(olga)).reply.text.includes(CALL_NOTE) && !(await readNotes(olga, benForOlga?.key ?? "none")).reply.text.includes(CALL_NOTE));
    const olderCall = await callNote(maya, lastWithBen.id, { text: "From an older copy.", shown: null });
    check("a save from an older copy is refused, and the newer note stays", refusal(olderCall) === "not_valid" && sentence(olderCall).endsWith(WAITING_WORDS.noteNotSaved) && (await callNoteOf(maya.id, lastWithBen.id)) === CALL_NOTE, sentence(olderCall));
    const notHers = [await callNote(ben, lastWithBen.id, { text: "His.", shown: null }), await callNote(maya, olgaWithBen.id, { text: "Not her call.", shown: null }), await callNote(olga, lastWithBen.id, { text: "Not her call.", shown: null })];
    check(
      "only the call's host keeps its note: Ben in the same call, Maya for Olga's call and Olga for Maya's are refused, and nothing is written",
      notHers.every((reply) => reply.status !== 200) && (await callNoteOf(ben.id, lastWithBen.id)) === null && (await callNoteOf(maya.id, olgaWithBen.id)) === null && (await callNoteOf(olga.id, lastWithBen.id)) === null && (await callNoteOf(maya.id, lastWithBen.id)) === CALL_NOTE,
      notHers.map((reply) => `${reply.status} ${refusal(reply)}`).join(" / "),
    );
    check("a note sent in the wrong form is refused", (await Promise.all([callNote(maya, lastWithBen.id, { text: 5, shown: null }), callNote(maya, lastWithBen.id, { text: "x" }), callNote(maya, "not-a-call", { text: "x", shown: null })])).every((reply) => reply.status !== 200) && (await callNoteOf(maya.id, lastWithBen.id)) === CALL_NOTE);
    // An app from before this plan saves at the call's older address: that is still her lasting note, never the call's own.
    const oldAddress = await asApp(`/api/app/calls/${lastWithBen.id}/note`, { who: maya, body: { text: `${lastingBefore ?? ""}\nFrom an older app.`.trim(), shown: lastingBefore } });
    check("the older address of an installed app still saves her lasting note, and leaves the call's own note alone", oldAddress.status === 200 && (await noteOf(maya.id, ben.id)) === `${lastingBefore ?? ""}\nFrom an older app.`.trim() && (await callNoteOf(maya.id, lastWithBen.id)) === CALL_NOTE, `${oldAddress.status} ${oldAddress.text.slice(0, 160)}`);
    await asApp(`/api/app/calls/${lastWithBen.id}/note`, { who: maya, body: { text: lastingBefore ?? "", shown: `${lastingBefore ?? ""}\nFrom an older app.`.trim() } });
    const cleared = await callNote(maya, lastWithBen.id, { text: "", shown: CALL_NOTE });
    check("emptying the call's note takes it away", cleared.status === 200 && (cleared.json as AppNoteSaved).text === null && (await callNoteOf(maya.id, lastWithBen.id)) === null);

    // ----------------------------------------------------------------------
    console.log("\n5. Inviting, and taking an invitation back");
    for (const position of ["use_only", "off"] as const) {
      await setSwitches({ appMemberships: position });
      const page = (await contacts(maya)).body;
      check(`apps' switch "${position}": no "Invite" is sent, and Mona is still "Member"`, page !== null && page.people.every((one) => one.invite === null) && words(personOn(page, mona.name)?.membership?.words) === CONTACTS_WORDS.member);
      check(`apps' switch "${position}": "Manage membership" is still there for Mona, with "End membership" and nothing that sells`, personOn(page, mona.name)?.manage?.row.end?.button === HOST_WORDS.end && personOn(page, mona.name)?.manage?.row.offerMore === null);
      check(`apps' switch "${position}": inviting and taking back are refused as "switched off", for a mark that is nobody's too, and nothing is written`, (await Promise.all([press(maya, C, benKey, "invite"), press(maya, C, benKey, "take-back", { invitation: "x" }), press(maya, C, "nobody", "invite")])).every((reply) => refusal(reply) === "switched_off") && (await linksOf(maya.id, ben.id)).length === 0);
    }
    await setSwitches({ appMemberships: "on" });
    /** Whether the part that really invites was run: then there are invitations whose ids are looked for at the end. */
    let invitesTried = false;
    if (!process.env.STRIPE_SECRET_KEY?.startsWith("sk_test_")) console.log("  SKIPPED: inviting needs Stripe set up for the app (a test key), and none is set here");
    else {
      await db.update(schema.membershipOffers).set({ on: false }).where(eq(schema.membershipOffers.hostId, maya.id));
      const offOffer = await press(maya, C, benKey, "invite");
      check("with her own membership switched off: no \"Invite\" in her list, and the address refuses in the website's sentence", refusal(offOffer) === "not_valid" && sentence(offOffer) === "Switch your membership on first." && personOn((await contacts(maya)).body, ben.name)?.invite === null && (await linksOf(maya.id, ben.id)).length === 0, sentence(offOffer));
      await db.update(schema.membershipOffers).set({ on: true }).where(eq(schema.membershipOffers.hostId, maya.id));

      const emailsBefore = (await db.select().from(schema.emailOutbox).where(eq(schema.emailOutbox.to, ben.email))).length;
      const invited = await press(maya, C, benKey, "invite");
      const afterInvite = invited.status === 200 ? (invited.json as AppContacts) : null;
      const [first] = await linksOf(maya.id, ben.id);
      const benInvited = personOn(afterInvite, ben.name);
      check("Maya invites Ben: the website's sentence, the list read again, the invitation written, and Ben emailed", afterInvite?.said === CONTACTS_WORDS.invited && first?.status === "invited" && (await db.select().from(schema.emailOutbox).where(eq(schema.emailOutbox.to, ben.email))).length > emailsBefore, `${invited.status} ${invited.text.slice(0, 160)}`);
      check("her list says \"Invited…\" with the exact moment it runs out, and offers to take it back instead of inviting", words(benInvited?.membership?.words) === `${CONTACTS_WORDS.invitedBefore} [${first?.inviteExpiresAt?.toISOString()}]${CONTACTS_WORDS.invitedAfter}` && benInvited?.membership?.takeBack?.label === CONTACTS_WORDS.takeBack && benInvited.invite === null, words(benInvited?.membership?.words));
      check("Ben's own list says nothing about it", personOn((await contacts(ben)).body, maya.displayName)?.membership === null);
      const firstMark = benInvited?.membership?.takeBack?.invitation ?? "none";

      // Monday's invitation runs out; on Wednesday she invites him again. Monday's screen must not take Wednesday's back. (Astra's point 2.)
      await db.update(schema.memberships).set({ inviteExpiresAt: new Date(Date.now() - MINUTE) }).where(eq(schema.memberships.id, first.id));
      check("an invitation that has run out reads as none: she is offered to invite again", personOn((await contacts(maya)).body, ben.name)?.invite === CONTACTS_WORDS.invite(ben.name));
      // What the always-on helper does with an invitation that ran out, for this one invitation only.
      await db.transaction(async (tx) => {
        await lockCalendar(tx, maya.id);
        await endInvitation(tx, await lockMembership(tx, first.id), "ran_out", new Date());
      });
      const again = await press(maya, C, benKey, "invite");
      const links = await linksOf(maya.id, ben.id);
      const second = links.find((link) => link.status === "invited");
      const secondMark = personOn(again.status === 200 ? (again.json as AppContacts) : null, ben.name)?.membership?.takeBack?.invitation ?? "none";
      check("she invites him again: another invitation, with another mark", links.length === 2 && links[0].status === "ended" && second !== undefined && second.id !== first.id && secondMark !== "none" && secondMark !== firstMark, `${again.status} ${links.map((link) => link.status).join(",")}`);
      const stale = await press(maya, C, benKey, "take-back", { invitation: firstMark });
      const noMark = await press(maya, C, benKey, "take-back", {});
      check("the first invitation's button cannot take the second one back; nor can a press with no mark", refusal(stale) === "not_valid" && sentence(stale) === CONTACTS_WORDS.invitationNotOpen && noMark.text === stale.text && (await linksOf(maya.id, ben.id)).some((link) => link.id === second?.id && link.status === "invited"), sentence(stale));
      const taken = await press(maya, C, benKey, "take-back", { invitation: secondMark });
      const afterTaken = taken.status === 200 ? (taken.json as AppContacts) : null;
      const ended = (await linksOf(maya.id, ben.id)).find((link) => link.id === second?.id);
      check("its own button takes it back: the website's sentence, the place free again, and \"Invite\" is back", afterTaken?.said === CONTACTS_WORDS.takenBack && ended?.status === "ended" && ended.endedReason === "the invitation was taken back" && personOn(afterTaken, ben.name)?.invite === CONTACTS_WORDS.invite(ben.name) && personOn(afterTaken, ben.name)?.membership === null, `${taken.status} ${taken.text.slice(0, 160)}`);
      check("pressed again, it is refused: there is nothing open to take back", sentence(await press(maya, C, benKey, "take-back", { invitation: secondMark })) === CONTACTS_WORDS.invitationNotOpen);

      // The same, where the invitation that ran out was not tidied away yet: the new one is written into the same row.
      const emmaKey = emmaForMaya?.key ?? "none";
      const one = await press(maya, C, emmaKey, "invite");
      const oneMark = personOn(one.status === 200 ? (one.json as AppContacts) : null, "A customer")?.membership?.takeBack?.invitation ?? "none";
      const [emmasRow] = await linksOf(maya.id, emma.id);
      await db.update(schema.memberships).set({ inviteExpiresAt: new Date(Date.now() - MINUTE) }).where(eq(schema.memberships.id, emmasRow.id));
      const two = await press(maya, C, emmaKey, "invite");
      const twoMark = personOn(two.status === 200 ? (two.json as AppContacts) : null, "A customer")?.membership?.takeBack?.invitation ?? "none";
      const emmasRows = await linksOf(maya.id, emma.id);
      const staleSameRow = await press(maya, C, emmaKey, "take-back", { invitation: oneMark });
      check("invited again in the same row: the mark is another one all the same, and the older button takes nothing back", emmasRows.length === 1 && emmasRows[0].id === emmasRow.id && emmasRows[0].status === "invited" && emmasRows[0].inviteId !== emmasRow.inviteId && oneMark !== "none" && twoMark !== "none" && twoMark !== oneMark && sentence(staleSameRow) === CONTACTS_WORDS.invitationNotOpen && (await linksOf(maya.id, emma.id))[0].status === "invited", `${one.status} ${two.status} ${sentence(staleSameRow)}`);

      // The taking back itself looks once more, with the row locked: handed the first invitation's id for this row (as when a
      // newer invitation takes its place while the phone's request waits), it refuses and the newer one stays open.
      const replaced = await takeBackInvitation({ hostId: maya.id, membershipId: emmasRow.id, inviteId: emmasRow.inviteId, now: new Date() }).then(
        () => "taken back",
        (error: Error) => error.message,
      );
      check("the taking back itself refuses an invitation that was replaced in its row, and the newer one stays open", replaced === CONTACTS_WORDS.invitationNotOpen && (await linksOf(maya.id, emma.id))[0].status === "invited", replaced);

      // An open invitation, in the two other positions of the apps' switch, and for a paused host.
      for (const position of ["use_only", "off"] as const) {
        await setSwitches({ appMemberships: position });
        const page = (await contacts(maya)).body;
        const shut = await press(maya, C, emmaKey, "take-back", { invitation: twoMark });
        check(`apps' switch "${position}": the open invitation is not shown, taking it back is refused as "switched off", and it stays open`, personOn(page, "A customer")?.membership === null && personOn(page, "A customer")?.invite === null && refusal(shut) === "switched_off" && (await linksOf(maya.id, emma.id))[0].status === "invited");
      }
      await setSwitches({ appMemberships: "on" });
      await setPaused(maya, true);
      const pausedPage = (await contacts(maya)).body;
      check("a paused Maya reads that the invitation is open, gets no button for it, and cannot take it back", words(personOn(pausedPage, "A customer")?.membership?.words).startsWith(CONTACTS_WORDS.invitedBefore) && personOn(pausedPage, "A customer")?.membership?.takeBack === null && refusal(await press(maya, C, emmaKey, "take-back", { invitation: twoMark })) === "paused" && (await linksOf(maya.id, emma.id))[0].status === "invited");
      await setPaused(maya, false);
      const emmaTaken = await press(maya, C, emmaKey, "take-back", { invitation: twoMark });
      check("with the switch on and her account not paused, the newest button takes it back", (emmaTaken.json as AppContacts | null)?.said === CONTACTS_WORDS.takenBack && (await linksOf(maya.id, emma.id))[0].status === "ended", `${emmaTaken.status}`);

      invitesTried = true;
    }

    // ----------------------------------------------------------------------
    console.log("\n6. Hosts I follow");
    // Olga is available now (free calls, open all week, "Available now" on). Ben has a call with Maya in five hours.
    await db.insert(schema.hostCalendars).values({ userId: olga.id, timeZone: "America/New_York", lengths: "15,30", noticeHours: 24, noticeMinutes: 1440, horizonWeeks: 2, breakMinutes: 5 });
    await db.insert(schema.weeklyHours).values([1, 2, 3, 4, 5, 6, 7].map((weekday) => ({ hostId: olga.id, weekday, startMinute: 0, endMinute: 1440 })));
    // A host stays "available now" only while her page says "still here" every few seconds: said again before each reading of Ben's list.
    const olgaIsHere = () => db.update(schema.hostCalendars).set({ availableUntil: new Date(Date.now() + HOUR), availableSeenAt: new Date() }).where(eq(schema.hostCalendars.userId, olga.id));
    const bensList = async () => {
      await olgaIsHere();
      return (await following(ben)).body;
    };
    const nextStart = new Date(Math.ceil((Date.now() + 5 * HOUR) / 1000) * 1000);
    const [coming] = await db.insert(schema.calls).values({ hostId: maya.id, customerId: ben.id, startsAt: nextStart, endsAt: new Date(nextStart.getTime() + 30 * MINUTE), roomName: `apppeople-${randomUUID()}`, pricePer15Cents: 0, freeCancelMinutes: 0 }).returning();
    const namesOf = (page: AppFollowing | null) => (page?.hosts ?? []).map((host) => host.name).join(" | ");
    const list = await bensList();
    // Whether emails to followers are on for the whole site is read from the setting itself (the postal address), not from the answer under test.
    const emailsOn = followEmailsOn();
    check(`emails to followers are switched ${emailsOn ? "ON" : "OFF"} for the whole site here, and the list agrees: for the list and for every host`, list !== null && (list.emails !== null) === emailsOn && list.hosts.every((host) => (host.emails !== null) === emailsOn));
    check("the list has its title, its intro, how often to ask again, and the words of its buttons", keys(list) === "emails,hosts,intro,labels,none,refreshSeconds,said,title,waiting" && list?.title === FOLLOWING_WORDS.title && list.intro === "" && list.none === null && list.said === null && list.refreshSeconds === 60 && JSON.stringify(list.labels) === JSON.stringify({ available: FOLLOWING_WORDS.available, callNow: FOLLOWING_WORDS.callNow, unfollow: FOLLOWING_WORDS.unfollow, contacts: FOLLOWING_WORDS.toContacts }));
    check("each host is sent with exactly these parts", list !== null && list.hosts.every((host) => keys(host) === "available,emails,handle,key,name,nextCall,notTaking,week"), list?.hosts.map(keys).join(" | "));
    check("in the website's order: available now first, then a call coming up, then the rest; a host with a closed account is not listed", namesOf(list) === [olga.displayName, maya.displayName, hilda.displayName].join(" | "), namesOf(list));
    const olgaShown = hostOn(list, olga.displayName);
    const mayaShown = hostOn(list, maya.displayName);
    const hildaShown = hostOn(list, hilda.displayName);
    check("Olga is available now, with her page for \"Call now\"", olgaShown?.available === true && olgaShown.handle === olga.handle && olgaShown.notTaking === null && olgaShown.nextCall === null);
    check("Maya has Ben's next call: the exact moment, and the way to that call", mayaShown?.available === false && mayaShown.handle === maya.handle && mayaShown.nextCall?.id === coming.id && JSON.stringify(mayaShown.nextCall.words) === JSON.stringify(sentenceParts(FOLLOWING_WORDS.nextCall, {}, { when: nextStart.toISOString() }, "en")) && words(mayaShown.nextCall.words) === `My next call: [${nextStart.toISOString()}].` && mayaShown.nextCall.label === FOLLOWING_WORDS.goToCall, JSON.stringify(mayaShown?.nextCall));
    check("a host whose page is hidden is a name only, with the website's sentence, and her page's name is nowhere in the answer", hildaShown?.handle === null && hildaShown.notTaking === FOLLOWING_WORDS.notTaking && hildaShown.available === false && !JSON.stringify(list).includes(hilda.handle));
    const samsList = (await following(sam)).body;
    check("someone who follows nobody reads the website's sentence, with the way to find a host, and no email part", samsList?.none?.words === FOLLOWING_WORDS.none && samsList.none.find === FOLLOWING_WORDS.findHost && samsList.hosts.length === 0 && samsList.emails === null);
    check("another person cannot use Ben's mark for Maya", refusal(await press(sam, F, mayaShown?.key ?? "none", "unfollow")) === "not_found" && refusal(await press(maya, F, mayaShown?.key ?? "none", "choices", { tellOnline: false })) === "not_found" && (await followOf(ben.id, maya.id)).unfollowedAt === null);
    const olgasMaya = hostOn((await following(olga)).body, maya.displayName);
    const usedByOlga = [await press(olga, F, mayaShown?.key ?? "none", "unfollow"), await press(olga, F, mayaShown?.key ?? "none", "choices", { tellOnline: false })];
    check("another follower of Maya is sent her own mark for her, and cannot use Ben's: both still follow her", olgasMaya !== null && mayaShown !== null && olgasMaya.key !== mayaShown.key && usedByOlga.every((reply) => refusal(reply) === "not_found") && (await followOf(ben.id, maya.id)).unfollowedAt === null && (await followOf(olga.id, maya.id)).unfollowedAt === null);
    await setSwitches({ appAvailableNow: false });
    const noNow = await bensList();
    check("with \"available now\" switched off for the apps nobody is shown as available, and the order follows what is shown", noNow !== null && noNow.hosts.every((host) => !host.available) && namesOf(noNow) === [maya.displayName, hilda.displayName, olga.displayName].join(" | "), namesOf(noNow));
    await setSwitches({ appAvailableNow: true });

    // ----------------------------------------------------------------------
    console.log("\n7. A block, and a pause: nothing about a call that can no longer take place");
    // Maya blocks Ben, and their call could not be cancelled yet: the block's row alone. (Astra's point 3.)
    await db.insert(schema.blocks).values({ blockerId: maya.id, blockedId: ben.id });
    const blocked = await bensList();
    const stillOnSite = (await followedHosts(ben.id, new Date())).find((host) => host.hostId === maya.id);
    check("Maya has blocked Ben: he still follows her, as before, and the website's own reading still holds the call", hostOn(blocked, maya.displayName) !== null && stillOnSite?.nextCall?.id === coming.id);
    check("the app is sent no next call with her, and she is in the list where a host with nothing coming up stands", hostOn(blocked, maya.displayName)?.nextCall === null && hostOn(blocked, maya.displayName)?.available === false && !JSON.stringify(blocked).includes(coming.id) && namesOf(blocked) === [olga.displayName, hilda.displayName, maya.displayName].join(" | "), namesOf(blocked));
    const bensBlocked = (await contacts(ben)).body;
    const mayasBlocked = (await contacts(maya)).body;
    check("and each is off the other's list of people, as on the website (both lists were read, with the others still on them)", personOn(bensBlocked, olga.displayName) !== null && personOn(mayasBlocked, mona.name) !== null && personOn(bensBlocked, maya.displayName) === null && personOn(mayasBlocked, ben.name) === null && refusal(await press(maya, C, benKey, "note", { text: "x", shown: NOTE })) === "not_found" && (await noteOf(maya.id, ben.id)) === NOTE);
    await db.delete(schema.blocks).where(and(eq(schema.blocks.blockerId, maya.id), eq(schema.blocks.blockedId, ben.id)));
    await setPaused(maya, true);
    const hostPaused = await bensList();
    check("Maya's account is paused: no next call with her is sent", hostOn(hostPaused, maya.displayName)?.nextCall === null && !JSON.stringify(hostPaused).includes(coming.id));
    await setPaused(maya, false);
    await setPaused(ben, true);
    const selfPaused = await bensList();
    check("Ben's own account is paused: he reads both lists, with no next call and nobody to call now", (await contacts(ben)).body?.people.length === 2 && selfPaused !== null && selfPaused.hosts.length === 3 && selfPaused.hosts.every((host) => host.nextCall === null && !host.available));
    await setPaused(ben, false);
    check("with all of that lifted, the call and the order are back", namesOf(await bensList()) === [olga.displayName, maya.displayName, hilda.displayName].join(" | "));

    // ----------------------------------------------------------------------
    console.log("\n8. The choice of emails about a host");
    const mayaFollowKey = mayaShown?.key ?? "none";
    const choose = (body: unknown, who: Person = ben) => press(who, F, mayaFollowKey, "choices", body);
    for (const [label, body] of [
      ["nothing in it", {}],
      ["a tick that is not yes or no", { tellOnline: "yes" }],
      ["a choice named for the diary and nothing else", { tellPosts: false }],
    ] as const) {
      check(`a choice with ${label} is refused, and nothing is changed`, refusal(await choose(body)) === "not_valid" && (await followOf(ben.id, maya.id)).tellPosts === true && (await followOf(ben.id, maya.id)).tellOnline === false);
    }
    for (const [label, hours] of [
      ["the same hour twice", { from: 540, to: 540 }],
      ["an hour that is not a whole hour", { from: 545, to: 600 }],
      ["an hour past the end of the day", { from: 0, to: 1440 }],
      ["one hour without the other", { from: 540, to: null }],
    ] as const) {
      const wrong = await choose({ tellOnline: true, hours });
      check(`hours with ${label} are refused in the website's sentence`, refusal(wrong) === "not_valid" && sentence(wrong) === FOLLOW_REFUSALS.hoursWrong && (await followOf(ben.id, maya.id)).hoursFrom === null, sentence(wrong));
    }
    if (!emailsOn) {
      const off = await choose({ tellOnline: true, hours: { from: 540, to: 1020 } });
      const line = await followOf(ben.id, maya.id);
      check("saving a choice says so, and changes nothing: not the tick, not the hours, not the diary tick he made on the website", refusal(off) === "not_valid" && sentence(off) === "These emails are not available at the moment. Nothing was changed." && line.tellOnline === false && line.hoursFrom === null && line.tellPosts === true, sentence(off));
    } else {
      const part = list?.emails;
      check("the app's own sentence about how many emails there can be, with the website's two numbers and Ben's time zone", part?.note === appEmailNoteSaid(FOLLOWING_WORDS, "America/New_York", EMAIL_NUMBERS, "en") && part.note.includes("no more than once every 20 hours") && part.note.includes("no more than 5 emails") && part.accountOff === null, part?.note);
      check("the words of the form, and the 24 hours by name", part?.online === FOLLOWING_WORDS.whenAvailable && part.between === hourLabels(FOLLOWING_WORDS).between && part.and === hourLabels(FOLLOWING_WORDS).and && part.between === "only between" && part.and === "and" && part.anyTime === FOLLOWING_WORDS.anyTime && part.save === FOLLOWING_WORDS.save && part.hours.length === 24 && JSON.stringify(part.hours) === JSON.stringify(HOUR_NAMES.map(({ hour, label }) => ({ value: hour * 60, words: label }))) && part.hours[0].words === "12 am" && part.hours[13].words === "1 pm" && part.hours[23].words === "11 pm");
      check("each host has the tick and the hours as they stand, and nothing else of the line", keys(mayaShown?.emails) === "from,tellOnline,title,to" && mayaShown?.emails?.title === emailsAboutSaid(FOLLOWING_WORDS, maya.displayName, "en") && mayaShown.emails.tellOnline === false && mayaShown.emails.from === null && hildaShown?.emails != null);
      const on = await choose({ tellOnline: true, hours: { from: 540, to: 1020 } });
      const onPage = on.status === 200 ? (on.json as AppFollowing) : null;
      let line = await followOf(ben.id, maya.id);
      check("Ben saves the tick with hours: the website's sentence, the list read again with his choice", onPage?.said === FOLLOWING_WORDS.choicesSaved && line.tellOnline === true && line.hoursFrom === 540 && line.hoursTo === 1020 && hostOn(onPage, maya.displayName)?.emails?.tellOnline === true && hostOn(onPage, maya.displayName)?.emails?.from === 540 && hostOn(onPage, maya.displayName)?.emails?.to === 1020, `${on.status} ${on.text.slice(0, 120)}`);
      check("the diary tick he made on the website is still on after a Save in the app", line.tellPosts === true);
      const beside = await choose({ tellOnline: true, tellPosts: false, posts: "off" });
      line = await followOf(ben.id, maya.id);
      check("a diary field beside a real choice is not read: the save goes through and the diary tick stays", beside.status === 200 && line.tellPosts === true && line.tellOnline === true);
      const anyTime = await choose({ hours: null });
      line = await followOf(ben.id, maya.id);
      check("\"any time\" clears the hours and nothing else", anyTime.status === 200 && line.hoursFrom === null && line.hoursTo === null && line.tellOnline === true && line.tellPosts === true);
      // His own switch for all such emails: its sentence is added, and the choices stay there to change.
      await db.update(schema.user).set({ followEmails: false }).where(eq(schema.user.id, ben.id));
      const ownOff = (await following(ben)).body;
      const stillSaves = await choose({ hours: { from: 600, to: 660 } });
      check("with his own account's switch off: the website's sentence about it, and each host's choice is still there and can still be changed", ownOff?.emails?.accountOff === plainSaid(FOLLOWING_WORDS.accountOff) && hostOn(ownOff, maya.displayName)?.emails?.tellOnline === true && stillSaves.status === 200 && (await followOf(ben.id, maya.id)).hoursFrom === 600, ownOff?.emails?.accountOff ?? "none");
      await db.update(schema.user).set({ followEmails: true }).where(eq(schema.user.id, ben.id));
      // A paused person can switch an email off, not on.
      await setPaused(ben, true);
      const pausedOff = await choose({ tellOnline: false });
      const pausedOn = await choose({ tellOnline: true });
      line = await followOf(ben.id, maya.id);
      check("a paused Ben can switch the email off but not on", pausedOff.status === 200 && refusal(pausedOn) === "not_valid" && sentence(pausedOn) === "Your account is paused, so emails can be switched off but not on. Nothing was changed." && line.tellOnline === false && line.tellPosts === true, sentence(pausedOn));
      await setPaused(ben, false);
    }

    // ----------------------------------------------------------------------
    console.log("\n8b. My followers: a host's own list (plans/98, part 2)");
    {
      const W = "/api/app/hosting/followers";
      const followers = async (who: Person | null, page?: string) => {
        const reply = await asApp(page === undefined ? W : `${W}?page=${page}`, { who });
        return { reply, body: reply.status === 200 ? (reply.json as AppFollowers) : null };
      };
      const on = (page: AppFollowers | null, name: string): AppFollower | null => page?.people.find((one) => one.name === name) ?? null;
      const day = (moment: Date) => dayInZone("America/New_York", moment);
      // Three more people follow Maya: Sam, who never asked her for a call; Mona, her member; Emma, whose name holds an
      // email address. Each follow gets its own day, so the order is known: Sam the newest, Ben the oldest.
      await db.insert(schema.follows).values([sam, mona, emma].map((who) => ({ followerId: who.id, hostId: maya.id, how: "self" })));
      const began = new Map<string, Date>();
      for (const [at, who] of [sam, mona, emma, olga, ben].entries()) {
        began.set(who.id, new Date(now.getTime() - (at + 1) * DAY));
        await db.update(schema.follows).set({ createdAt: began.get(who.id) }).where(and(eq(schema.follows.followerId, who.id), eq(schema.follows.hostId, maya.id)));
      }
      const since = (who: Person) => `${FOLLOWERS_WORDS.since} ${day(began.get(who.id)!)}`;

      check("nobody signed in is refused, and a browser is refused, signed in or not", refusal(await asApp(W)) === "not_signed_in" && refusal(await asBrowser(W, { jar: maya.jar })) === "not_the_app" && refusal(await asBrowser(W)) === "not_the_app");
      const mayas = (await followers(maya)).body;
      check("Maya's list has its title, \"5 followers\", the website's intro, and exactly these parts", keys(mayas) === "count,intro,labels,newer,none,older,page,people,title" && mayas?.title === FOLLOWERS_WORDS.title && mayas.count === "5 followers" && mayas.intro === "" && mayas.none === null && mayas.page === 1 && mayas.newer === null && mayas.older === null && keys(mayas.labels) === "closeNote,note", JSON.stringify(mayas).slice(0, 300));
      check("each follower is sent with exactly these six parts, and no mark or id of theirs", mayas !== null && mayas.people.every((one) => keys(one) === "accounts,asked,hostPage,name,photoId,since"), mayas?.people.map(keys).join(" | "));
      check("the newest first: Sam, Mona, the one whose name holds an email address as \"A follower\", Olga, Ben", mayas?.people.map((one) => one.name).join(" | ") === [sam.name, mona.name, FOLLOWERS_WORDS.nameless, olga.name, ben.name].join(" | "), mayas?.people.map((one) => one.name).join(" | "));
      check("each with the day the follow began, written out in the time zone of Maya's account", mayas !== null && [sam, mona, olga, ben].every((who) => on(mayas, who.name)?.since === since(who)) && on(mayas, FOLLOWERS_WORDS.nameless)?.since === since(emma), mayas?.people.map((one) => one.since).join(" | "));
      check("Sam, who never asked her for a call, is a name and a day and nothing more", on(mayas, sam.name)?.asked === null && on(mayas, sam.name)?.hostPage === null && on(mayas, sam.name)?.photoId === null);
      // Part 3 (the founder, 7 December 2026): Olga's own host page is open to everyone, so Maya is sent the way to it.
      const olgasPage = on(mayas, olga.name)?.hostPage ?? null;
      check("Olga never asked her either, and her own host page is open to everyone: its handle and the words of the link, and these two parts only", on(mayas, olga.name)?.asked === null && keys(olgasPage) === "handle,label" && olgasPage?.handle === olga.handle && olgasPage.label === `${FOLLOWERS_WORDS.alsoHost} ${olga.displayName}`, JSON.stringify(olgasPage));
      check("Ben, who did ask her, is a host with a page open to everyone too, and has the same line", on(mayas, ben.name)?.hostPage?.handle === ben.handle && on(mayas, ben.name)?.hostPage?.label === `${FOLLOWERS_WORDS.alsoHost} ${ben.displayName}`);
      check("Sam, Mona and the one without a name to show have no host page, and none is sent for them", mayas !== null && mayas.people.every((one) => one.name === olga.name || one.name === ben.name || one.hostPage === null));
      await db.update(schema.hostProfiles).set({ hidden: true }).where(eq(schema.hostProfiles.userId, olga.id));
      const olgaHidden = (await followers(maya)).body;
      check("when Olga hides her page, she is still a follower, and nothing says she is a host", on(olgaHidden, olga.name)?.hostPage === null && !JSON.stringify(olgaHidden).includes(olga.displayName) && !JSON.stringify(olgaHidden).includes(olga.handle));
      await db.update(schema.hostProfiles).set({ hidden: false }).where(eq(schema.hostProfiles.userId, olga.id));
      const benCard = on(mayas, ben.name)?.asked ?? null;
      check("Ben, who asked her, comes with what stands beside a request of his: the two calls that count and the day of the last, the rating words, and these parts only", keys(benCard) === "idConfirmed,line,member,note,rating,ratingWords" && benCard?.line === `${FOLLOWERS_WORDS.calls(2)} ${day(lastWithBen.startsAt)}` && benCard.rating === null && benCard.ratingWords === WAITING_WORDS.newCustomer && benCard.idConfirmed === false && benCard.member === null, JSON.stringify(benCard));
      const kept = await noteOf(maya.id, ben.id);
      check("and with her own note about him, to read, under its own title", kept !== null && benCard?.note?.text === kept && benCard.note.title === WAITING_WORDS.noteTitle(ben.name) && benCard.note.hint === WAITING_WORDS.noteHint && keys(benCard.note) === "hint,text,title");
      check("Mona is \"My member\"; Emma, without a name to show, has her one call and no note", on(mayas, mona.name)?.asked?.member === FOLLOWERS_WORDS.member && on(mayas, FOLLOWERS_WORDS.nameless)?.asked?.line === `${FOLLOWERS_WORDS.calls(1)} ${day(new Date(Math.floor((now.getTime() - 6 * DAY) / 1000) * 1000))}` && on(mayas, FOLLOWERS_WORDS.nameless)?.asked?.note === null, JSON.stringify(on(mayas, FOLLOWERS_WORDS.nameless)));
      await setSwitches({ appMemberships: "off" });
      const membersOff = (await followers(maya)).body;
      await setSwitches({ appMemberships: "on" });
      check("while memberships are off for the apps nobody is called a member, and the list is otherwise the same", membersOff?.people.length === 5 && on(membersOff, mona.name)?.asked !== null && on(membersOff, mona.name)?.asked?.member === null && !JSON.stringify(membersOff).includes(FOLLOWERS_WORDS.member));

      // Whose list it is: the sign-in's, and nothing in the address.
      const olgas = (await followers(olga)).body;
      check("another host reads her own list and nothing of Maya's: Olga has one follower, Ben, with his one call with her", olgas?.count === "1 follower" && olgas.people.length === 1 && olgas.people[0].name === ben.name && olgas.people[0].asked?.line === `${FOLLOWERS_WORDS.calls(1)} ${day(new Date(Math.floor((now.getTime() - 5 * DAY) / 1000) * 1000))}` && olgas.people[0].asked.note === null, JSON.stringify(olgas).slice(0, 300));
      const sams = (await followers(sam)).body;
      check("someone nobody follows is told so, with no number", sams?.count === null && sams.people.length === 0 && sams.none === FOLLOWERS_WORDS.none && sams.page === 1);

      // Pages go by number.
      const second = (await followers(maya, "2")).body;
      check("a second page that holds nobody says nothing untrue: no \"nobody follows you\", the number still there, and the way back", second?.page === 2 && second.people.length === 0 && second.none === null && second.count === "5 followers" && second.newer?.page === 1 && second.newer.label === FOLLOWERS_WORDS.newer && second.older === null, JSON.stringify(second).slice(0, 300));
      const odd = await Promise.all(["abc", "0", "-3", "1.5", "99999999999", ""].map(async (page) => (await followers(maya, page)).body));
      check("a page number that is no page number is the first page, never an error", odd.every((one) => one?.page === 1 && one.people.length === 5));

      // A block either way, a pause and an unfollow take a follower off the list and out of the number.
      await db.insert(schema.blocks).values({ blockerId: maya.id, blockedId: sam.id });
      const blocked = (await followers(maya)).body;
      await db.delete(schema.blocks).where(and(eq(schema.blocks.blockerId, maya.id), eq(schema.blocks.blockedId, sam.id)));
      await db.insert(schema.blocks).values({ blockerId: sam.id, blockedId: maya.id });
      const blockedBy = (await followers(maya)).body;
      await db.delete(schema.blocks).where(and(eq(schema.blocks.blockerId, sam.id), eq(schema.blocks.blockedId, maya.id)));
      check("a follower she blocked, or who blocked her, is not on her list and not in her number", [blocked, blockedBy].every((page) => page?.count === "4 followers" && page.people.length === 4 && on(page, sam.name) === null));
      await setPaused(sam, true);
      const samPaused = (await followers(maya)).body;
      await setPaused(sam, false);
      check("nor is a follower whose account is paused", samPaused?.count === "4 followers" && on(samPaused, sam.name) === null);
      await setPaused(maya, true);
      const mayaPaused = (await followers(maya)).body;
      await setPaused(maya, false);
      check("a paused Maya still reads her whole list, as on the website", mayaPaused?.count === "5 followers" && mayaPaused.people.length === 5);
      // The three follows of this section end here, so the sections after it find Maya's followers as before.
      await db.update(schema.follows).set({ unfollowedAt: new Date() }).where(and(eq(schema.follows.hostId, maya.id), inArray(schema.follows.followerId, [sam.id, mona.id, emma.id])));
      const afterLeaving = (await followers(maya)).body;
      check("followers who unfollowed are gone: two are left, Olga and Ben", afterLeaving?.count === "2 followers" && afterLeaving.people.map((one) => one.name).join(" | ") === [olga.name, ben.name].join(" | "));
    }

    // ----------------------------------------------------------------------
    console.log("\n9. Unfollow");
    const beforeUnfollow = await followOf(ben.id, maya.id);
    check("up to here every step of the app has left the diary tick as he made it on the website", beforeUnfollow.tellPosts === true && beforeUnfollow.unfollowedAt === null);
    await setPaused(ben, true);
    const hiddenGone = await press(ben, F, hildaShown?.key ?? "none", "unfollow");
    await setPaused(ben, false);
    check("a paused Ben can stop following; the host whose page is hidden can be taken off the list by her mark", (hiddenGone.json as AppFollowing | null)?.said === null && hostOn(hiddenGone.json as AppFollowing | null, hilda.displayName) === null && (await followOf(ben.id, hilda.id)).unfollowedAt !== null, `${hiddenGone.status}`);
    // Both ticks and both hours are set (written straight into his line), so that each is seen to end with the follow.
    await db.update(schema.follows).set({ tellOnline: true, tellPosts: true, hoursFrom: 540, hoursTo: 1020 }).where(and(eq(schema.follows.followerId, ben.id), eq(schema.follows.hostId, maya.id)));
    const gone = await press(ben, F, mayaFollowKey, "unfollow");
    const gonePage = gone.status === 200 ? (gone.json as AppFollowing) : null;
    const after = await followOf(ben.id, maya.id);
    check("Ben unfollows Maya: the website's sentence, and she is off the list read again", gonePage?.said === null && hostOn(gonePage, maya.displayName) === null && namesOf(gonePage) === olga.displayName && after.unfollowedAt !== null, `${gone.status} ${namesOf(gonePage)}`);
    check("unfollowing ends every choice about her, the diary tick too, exactly as unfollowing on the website does", after.tellPosts === false && after.tellOnline === false && after.hoursFrom === null && after.hoursTo === null);
    check("her mark now stands for nobody on his list", refusal(await press(ben, F, mayaFollowKey, "unfollow")) === "not_found" && refusal(await press(ben, F, mayaFollowKey, "choices", { tellOnline: false })) === "not_found");
    check("and they are still on each other's list of people: following and having talked are two things", personOn((await contacts(ben)).body, maya.displayName) !== null && personOn((await contacts(maya)).body, ben.name) !== null);

    // ----------------------------------------------------------------------
    console.log("\n9b. A host who has no membership yet: the way to her first one, beside a person (plans/199)");
    // (Without Stripe nobody can offer a membership, so there is no such button to look for.)
    if (!process.env.STRIPE_SECRET_KEY?.startsWith("sk_test_")) console.log("  SKIPPED: a membership can only be offered with Stripe set up for the app (a test key), and none is set here");
    else {
      // Nora could offer a membership (a page with a price, paid out, her ID confirmed, memberships open for her) and has never made one.
      const nora = await asHost(await newPerson("nora"), "nora", `Nora New ${RUN}`, { price: 2000 });
      const cody = await account("cody");
      const others = [await account("o1"), await account("o2"), await account("o3"), await account("o4")];
      await db.insert(schema.hostSettings).values({ userId: nora.id, payoutsReady: true }).onConflictDoUpdate({ target: schema.hostSettings.userId, set: { payoutsReady: true } });
      await db.insert(schema.hostCalendars).values({ userId: nora.id, timeZone: "America/New_York", lengths: "30", noticeHours: 24, noticeMinutes: 1440, horizonWeeks: 4, breakMinutes: 5 });
      await db.insert(schema.weeklyHours).values([1, 2, 3, 4, 5].map((weekday) => ({ hostId: nora.id, weekday, startMinute: 540, endMinute: 1020 })));
      await db.insert(schema.identityChecks).values({ userId: nora.id, stripeSessionId: `vs_apppeople_${RUN}`, status: "verified", adult: true, checkedAt: now });
      await setSwitches({ membershipsHosts: [...new Set([...(await switches()).membershipsHosts, nora.id])] });
      await talked(nora.id, cody.id, 2);
      // Eleven other calls: with Cody's, twelve calls she has given no stars so far.
      const otherCalls: { id: string; customerId: string }[] = [];
      for (let at = 0; at < 11; at++) otherCalls.push({ ...(await talked(nora.id, others[at % others.length].id, 3 + at)), customerId: others[at % others.length].id });
      const first = async () => personOn((await contacts(nora)).body, cody.name)?.createMembership ?? null;
      const web = async (query = "") => (await asBrowser(`/contacts/${cody.id}${query}`, { jar: nora.jar })).text;

      const shown = personOn((await contacts(nora)).body, cody.name);
      check('beside her customer: the one button "Offer … a membership", the form\'s heading and "Not now", and no "Invite"', JSON.stringify(shown?.createMembership) === JSON.stringify({ button: `Offer ${cody.name} a membership`, title: "My membership", notNow: "Not now" }) && shown?.invite === null, JSON.stringify(shown?.createMembership));
      check("a host who has a membership is sent none, and neither is a customer about his host", (await contacts(maya)).body?.people.every((one) => !("createMembership" in one)) === true && (await contacts(ben)).body?.people.every((one) => !("createMembership" in one)) === true);
      const closed = await web();
      check("the website's page about him has the same one button, and the form is not drawn until it is asked for", closed.includes("data-first-membership") && closed.includes("data-create-ask") && closed.includes(`>Offer ${cody.name} a membership<`) && !closed.includes("data-create-membership"));
      const opened = await web("?member=open");
      check('asked for, the form stands there: "My membership", her regular price per hour in the field, "Add members-only hours", "Create membership" and "Not now"', opened.includes("data-create-membership") && opened.includes(">My membership<") && opened.includes('value="80.00"') && opened.includes(">Add members-only hours<") && opened.includes(">Create membership<") && opened.includes("data-create-not-now"));

      await setSwitches({ appMemberships: "off" });
      const appOff = await first();
      await setSwitches({ appMemberships: "on" });
      check("with memberships off for the apps her list has none; the website's page still has it", appOff === null && (await web()).includes("data-first-membership"));
      await setPaused(cody, true);
      const codyPaused = await first();
      const pageWhilePaused = await web();
      await setPaused(cody, false);
      check("not beside a customer whose account is paused: she could not invite them afterwards", codyPaused === null && !pageWhilePaused.includes("data-first-membership") && (await first()) !== null);

      // A host who gives no stars: through twelve calls left without stars (all of hers so far), and not after.
      const thirteenth = { ...(await talked(nora.id, others[0].id, 20)), customerId: others[0].id };
      check("with a thirteenth call left without stars it is gone, in the app's answer and on the website's page", (await first()) === null && !(await web()).includes("data-first-membership"));
      await db.insert(schema.ratings).values({ callId: thirteenth.id, raterId: nora.id, ratedId: thirteenth.customerId, ratedAs: "customer", stars: 3 });
      check("given stars, that call no longer counts, and it is back", (await first()) !== null && (await web()).includes("data-first-membership"));

      // Through her first ten good calls, then never again: counted by the calls she gave 4 or 5 stars as their host.
      await db.insert(schema.ratings).values(otherCalls.map((call, at) => ({ callId: call.id, raterId: nora.id, ratedId: call.customerId, ratedAs: "customer" as const, stars: at === 10 ? 3 : 5 })));
      check("after ten good calls it is still there (3 stars are no good call)", (await first()) !== null && (await web()).includes("data-first-membership"));
      await db.update(schema.ratings).set({ stars: 4 }).where(and(eq(schema.ratings.callId, otherCalls[10].id), eq(schema.ratings.raterId, nora.id)));
      check("after an eleventh it is gone, in the app's answer and on the website's page", (await first()) === null && !(await web()).includes("data-first-membership"));
      await db.update(schema.ratings).set({ stars: 3 }).where(and(eq(schema.ratings.callId, otherCalls[10].id), eq(schema.ratings.raterId, nora.id)));

      // She makes it, the way the app's box does: the Membership screen's own two steps.
      const asked = await asApp("/api/app/host/membership/change?on=1&price=60&minutes=60", { who: nora });
      const change = asked.json as { kind?: string; atOnce?: boolean; save?: { on: boolean; priceCents: number; minutes: number; mark: string } } | null;
      const saved = change?.save ? await asApp("/api/app/host/membership/change", { who: nora, body: { on: change.save.on, priceCents: change.save.priceCents, minutes: change.save.minutes, mark: change.save.mark } }) : null;
      const [made1] = await db.select().from(schema.membershipOffers).where(eq(schema.membershipOffers.hostId, nora.id));
      check("a first membership touches nobody: the server says it may be saved at once, and it is", change?.kind === "ok" && change.atOnce === true && saved?.status === 200 && made1?.on === true && made1.pricePer15Cents === 1500 && made1.includedMinutes === 60, `${asked.status} ${saved?.status}`);
      const after = personOn((await contacts(nora)).body, cody.name);
      check('then the button is gone and "Invite …" stands in its place, with its question', after !== null && !("createMembership" in after) && after.invite !== null && Boolean(after.inviteAsk), JSON.stringify(after?.invite));
      const invitePage = await web("?invite=1");
      check('the website\'s page, come back from "Create membership", has the question before an invitation open and no form of a first membership', invitePage.includes('data-invite-confirm="open"') && !invitePage.includes("data-first-membership"));
    }

    // ----------------------------------------------------------------------
    console.log("\n10. What no answer holds");
    const all = answered.map((one) => one.text).join("\n");
    // What the server wrote itself: every answer without the text of a note. (A note's text is the only part named "text"; Maya typed it, and it is looked at on its own below.)
    const authored = answered.map((one) => (one.json === null ? one.text : JSON.stringify(one.json, (name, inner: unknown) => (name === "text" ? null : inner)))).join("\n");
    const people = await db.select({ id: schema.user.id, email: schema.user.email }).from(schema.user).where(inArray(schema.user.id, made));
    const names = [...new Set(answered.flatMap((one) => [...namesIn(one.json)]))];
    check("no part of any answer is named for a project, a diary, a post, a contribution or a tip", answered.length > 60 && !names.some((name) => /project|diary|post|contribut|tip/i.test(name)), names.filter((name) => /project|diary|post|contribut|tip/i.test(name)).join(","));
    check("no answer, a refusal included, holds a word of them, the project's name or the diary's text", !/project|contribut|diary|\btips?\b/i.test(authored) && !all.includes(PROJECT) && !all.includes(POST) && !all.includes("tellPosts"));
    check("none holds an account id or an email address of anyone", people.length === made.length && !authored.includes("example.test") && people.every((person) => !all.includes(person.id) && !all.includes(person.email)));
    const rows = await db.select({ id: schema.memberships.id }).from(schema.memberships).where(eq(schema.memberships.hostId, maya.id));
    const invitations = await db.select({ inviteId: schema.membershipInvitations.inviteId }).from(schema.membershipInvitations).where(eq(schema.membershipInvitations.hostId, maya.id));
    // But for the one place a host is sent a membership's id on her own membership screen too: her member's row under "Manage membership" (plans/138, part 2).
    const butManage = answered.map((one) => (one.json === null ? one.text : JSON.stringify(one.json, (name, inner: unknown) => (name === "manage" ? null : inner)))).join("\n");
    check("none holds a membership's id or an invitation's id (Mona's membership, and every invitation of this run), but for a member's row under \"Manage membership\"", rows.length >= (invitesTried ? 4 : 1) && invitations.length === (invitesTried ? 4 : 0) && rows.every((row) => !butManage.includes(row.id)) && invitations.every((row) => !all.includes(row.inviteId)), `${rows.length} ${invitations.length}`);
    check("and such a row is only ever in Maya's own answers", answered.some((one) => one.who === maya.id && rows.some((row) => one.text.includes(row.id))) && !answered.some((one) => one.who !== maya.id && rows.some((row) => one.text.includes(row.id))));
    check("none holds what a person at Connect typed when pausing an account", !all.includes(PAUSE_REASON) && !all.includes(`reason ${RUN}`) && !/paused by the check script/i.test(all));
    check("Maya's note, with the word and the address she typed, is in her own answers and in nobody else's", answered.some((one) => one.who === maya.id && one.text.includes(NOTE)) && !answered.some((one) => one.who !== maya.id && (one.text.includes(NOTE) || one.text.includes(`ben-${RUN}@example.test`))));
    // plans/164, part 5 (Astra's point 1), last because it adds a call: Olga was once Maya's customer. On Olga's own
    // page Maya is sent nothing (that her customer has a page is Olga's to tell); on Maya's page Olga is sent the call.
    await talked(maya.id, olga.id, 1);
    const olgasPageForMaya = await asApp(`/api/app/hosts/${olga.handle}`, { who: maya });
    check("a host who was only ever someone's host is sent none of it on that customer's own page", olgasPageForMaya.status === 200 && (olgasPageForMaya.json as AppHostPage).together === null, String(olgasPageForMaya.status));
    check("and that customer is sent it on her page", (await herPage(olga))?.together?.times === 1);
  } finally {
    await switchesBack().catch(() => {
      failures++;
      console.log(" FAIL  could not put the founder's switches back as they were");
    });
    for (const lost of await db.select({ id: schema.user.id }).from(schema.user).where(like(schema.user.email, `apppeople-${RUN}-%`))) if (!made.includes(lost.id)) made.push(lost.id);
    const ids = made.length ? made : ["-"];
    const quietly = async (what: Promise<unknown>) =>
      what.catch((error: Error) => {
        failures++;
        console.log(` FAIL  could not remove something of this run: ${error.message.slice(0, 120)}`);
      });
    const mine = (await db.select({ id: schema.calls.id }).from(schema.calls).where(or(inArray(schema.calls.hostId, ids), inArray(schema.calls.customerId, ids)))).map((row) => row.id);
    const callIds = mine.length ? mine : [randomUUID()];
    const memberships = (await db.select({ id: schema.memberships.id }).from(schema.memberships).where(or(inArray(schema.memberships.hostId, ids), inArray(schema.memberships.customerId, ids)))).map((row) => row.id);
    const membershipIds = memberships.length ? memberships : [randomUUID()];
    const projects = (await db.select({ id: schema.projects.id }).from(schema.projects).where(inArray(schema.projects.hostId, ids))).map((row) => row.id);
    const projectIds = projects.length ? projects : [randomUUID()];
    const bookings = (await db.select({ id: schema.bookings.id }).from(schema.bookings).where(or(inArray(schema.bookings.hostId, ids), inArray(schema.bookings.customerId, ids)))).map((row) => row.id);
    const bookingIds = bookings.length ? bookings : [randomUUID()];
    await quietly(db.delete(schema.hostNotes).where(or(inArray(schema.hostNotes.hostId, ids), inArray(schema.hostNotes.customerId, ids))));
    await quietly(db.delete(schema.hostCallNotes).where(inArray(schema.hostCallNotes.hostId, ids)));
    await quietly(db.delete(schema.follows).where(or(inArray(schema.follows.followerId, ids), inArray(schema.follows.hostId, ids))));
    await quietly(db.delete(schema.blocks).where(or(inArray(schema.blocks.blockerId, ids), inArray(schema.blocks.blockedId, ids))));
    await quietly(db.delete(schema.contributions).where(or(inArray(schema.contributions.hostId, ids), inArray(schema.contributions.contributorId, ids))));
    await quietly(db.delete(schema.projectPosts).where(inArray(schema.projectPosts.projectId, projectIds)));
    await quietly(db.delete(schema.projects).where(inArray(schema.projects.id, projectIds)));
    await quietly(db.delete(schema.busyEntries).where(inArray(schema.busyEntries.bookingId, bookingIds)));
    await quietly(db.delete(schema.bookingCards).where(inArray(schema.bookingCards.bookingId, bookingIds)));
    await quietly(db.delete(schema.bookings).where(inArray(schema.bookings.id, bookingIds)));
    await quietly(db.delete(schema.messages).where(inArray(schema.messages.userId, ids)));
    await quietly(db.delete(schema.ratings).where(inArray(schema.ratings.raterId, ids)));
    await quietly(db.delete(schema.identityChecks).where(inArray(schema.identityChecks.userId, ids)));
    await quietly(db.delete(schema.attendanceEvents).where(inArray(schema.attendanceEvents.callId, callIds)));
    await quietly(db.delete(schema.calls).where(inArray(schema.calls.id, callIds)));
    await quietly(db.delete(schema.membershipInvitations).where(inArray(schema.membershipInvitations.membershipId, membershipIds)));
    await quietly(db.delete(schema.memberships).where(inArray(schema.memberships.id, membershipIds)));
    await quietly(db.delete(schema.membershipOffers).where(inArray(schema.membershipOffers.hostId, ids)));
    await quietly(db.delete(schema.weeklyHours).where(inArray(schema.weeklyHours.hostId, ids)));
    await quietly(db.delete(schema.hostCalendars).where(inArray(schema.hostCalendars.userId, ids)));
    await quietly(db.delete(schema.hostSettings).where(inArray(schema.hostSettings.userId, ids)));
    await quietly(db.delete(schema.hostProfiles).where(inArray(schema.hostProfiles.userId, ids)));
    await quietly(db.delete(schema.emailOutbox).where(like(schema.emailOutbox.to, `apppeople-${RUN}-%`)));
    await quietly(db.delete(schema.user).where(inArray(schema.user.id, ids)));
    await db.delete(schema.rateLimit);
  }

  console.log(failures === 0 ? "\nAll checks passed." : `\n${failures} check(s) FAILED.`);
  process.exit(failures === 0 ? 0 : 1);
}

main().catch((error) => {
  // Only the error's own words: a database error can carry a note that was typed, and that must not be printed.
  console.error(error instanceof Error ? `${error.name}: ${error.message}` : "The script stopped on something that is not an error.");
  process.exit(1);
});
