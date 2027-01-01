/**
 * Testing tool: messages between a host and a customer from the phone app
 * (plans/45-phone-apps/17b-messages-between-two-people.md), through the app's own addresses:
 *
 *   GET  /api/app/conversations                     the list
 *   GET  /api/app/conversations/count               the number on "Messages"
 *   POST /api/app/conversations                     "Write to …" from a call
 *   GET  /api/app/conversations/[id]                one conversation
 *   POST /api/app/conversations/[id]/send | shown | mute | block
 *   POST /api/app/conversations/alerts              a person's own switch for alerts
 *   GET  /api/app/messages, POST /api/app/messages/shown   Connect's own messages about calls (plans/142, rule D)
 *   /api/app/report (a fourth place: a message), and POST /api/app/report/saved/[reference]/block
 *
 * What is real and what is pretended:
 *   real       every reading and every step (the app's addresses, and through them the website's
 *              own functions); sign-up, the confirmation link and the app's sign-in for the people
 *              who ask.
 *   pretended  the two tick boxes of the welcome step; the other people, the hosts, calls, requests
 *              and "joined" lines, a member's month, and most messages, which are written straight
 *              to the database; and the passing of days, which is done by moving a time back.
 *
 * It makes its own people (email "appconv-<run>-<name>@example.test") and removes them and what
 * they made at the end; the founder's switches are put back exactly as they were found. Like the
 * other tools of this kind it empties the count of sign-in attempts, so it only runs against a
 * database made for checking (its name must end in "_check"), with the app running on that same
 * database. It needs no Stripe.
 *
 * What it does not cover: what only happens on a phone (the box keeping what was typed, asking
 * again every few seconds, "shown" only for a screen in front). Those are in the app's own tests
 * (mobile/src/lib/conversation-rules.test.ts) and in the walk on the phones. The four outcomes of
 * a report whose block failed cannot be forced from outside; their sentences are the website's
 * own function. The notification is in scripts/app-notices-check.ts.
 *
 * Usage: DATABASE_URL=…/something_check npx tsx scripts/app-conversations-check.ts [--app=http://localhost:3000]
 */
import { config } from "dotenv";
config({ path: ".env.local", quiet: true });

import { randomBytes, randomUUID } from "node:crypto";
import http from "node:http";
import { and, desc, eq, inArray, like, or, sql } from "drizzle-orm";
import { APP_ORIGIN } from "../src/lib/auth-rules";
import { APP_HEADER, SIGN_IN_HEADER } from "../src/lib/app-door/rules";
import type { AppBlocked, AppBooking, AppConnectMessages, AppContacts, AppConversation, AppConversationCount, AppConversationOpened, AppConversations, AppMessageSent, AppReportForm, AppReportSent, AppResults, AppStart, Refusal } from "../src/lib/app-door/types";
import { TERMS_VERSION } from "../src/lib/terms";
import { requireLocalDatabase } from "./local-only";
import { APP_NAME } from "../src/lib/home/app-name";

const BASE = process.argv.find((arg) => arg.startsWith("--app="))?.slice("--app=".length).replace(/\/$/, "") ?? "http://localhost:3000";
const RUN = randomUUID().slice(0, 8);
const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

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
/** Every answer the addresses for conversations gave in this run, a refusal too: read at the end for what no answer may hold. */
const answered: Array<{ path: string; status: number; json: unknown; text: string }> = [];
/** Every Send of the run, with the key it was sent under and what came back. */
const sends: Array<{ key: string; reply: Reply }> = [];
/** A request the way the phone app sends it: to the door with its sign-in in the app's own header, to the login tool as the kit does. */
async function asApp(path: string, options: { body?: unknown; jar?: Jar; version?: string } = {}): Promise<Reply> {
  const kept = options.jar?.size ? asCookie(options.jar) : null;
  const headers: Record<string, string> = { [APP_HEADER]: `android ${options.version ?? "1.0.0"}` };
  if (path.startsWith("/api/app/")) {
    if (kept) headers[SIGN_IN_HEADER] = kept;
  } else {
    headers["expo-origin"] = APP_ORIGIN;
    if (kept) headers.cookie = kept;
  }
  const reply = await plain(path, { body: options.body, jar: options.jar, headers });
  if (path.startsWith("/api/app/conversations") || path.startsWith("/api/app/contacts") || path.startsWith("/api/app/messages")) answered.push({ path, status: reply.status, json: reply.json, text: reply.text });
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
const keysOf = (value: unknown) => (value !== null && typeof value === "object" ? Object.keys(value).sort().join(",") : "not a thing");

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
  const { conversationsOf, newConversationCount, topBarCount, viewFor } = await import("../src/lib/conversations/read");
  const { CONVERSATION } = await import("../src/lib/conversations/rules");
  const { sendMessage } = await import("../src/lib/conversations/send");
  // The sentences of messages stand in three areas since plans/171, part 4, piece 4e; this check asks in English.
  const { limitWords, notAllowedWords, refusalWords, tooLongWords } = await import("../src/lib/conversations/words");
  const { MESSAGE_REFUSALS } = await import("../src/lib/conversations/refusal-words");
  const { MESSAGES_TERMS } = await import("../src/lib/conversations/terms-words");
  const { MESSAGES_WORDS } = await import("../src/lib/home/messages-words");
  const { say: filled } = await import("../src/lib/home/say");
  const { AREAS } = await import("../src/words/areas");
  const { END_WORDS } = await import("../src/lib/call-page/end-words");
  const { BLOCK_WORDS } = await import("../src/lib/safety/block-words");
  const { REPORT_WORDS } = await import("../src/lib/safety/report-words");
  const { REPORT_REASONS } = await import("../src/lib/safety/reports");
  const { setSwitches, switches } = await import("../src/lib/safety/switches");
  const { SUPPORT_EMAIL } = await import("../src/lib/terms");
  // The app's own readers, which decide whether an answer can be used at all.
  const { isStart } = await import("../mobile/src/lib/opening-rules");
  const { isBooking } = await import("../mobile/src/lib/book-rules");
  const { isResults } = await import("../mobile/src/lib/results-rules");
  const { isReportSent } = await import("../mobile/src/lib/room-rules");
  const { isContacts } = await import("../mobile/src/lib/people-rules");
  const { isConversation, isConversationCount, isConversationOpened, isConversations, isMessageSent } = await import("../mobile/src/lib/conversation-rules");

  const conversations = schema.conversations;
  const messages = schema.conversationMessages;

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
  const calls: string[] = [];
  type Person = { id: string; name: string; email: string; jar: Jar };
  type Known = { id: string; name: string };
  type Host = Known & { handle: string; displayName: string };

  /** Signs up the app's way, confirms the email in a browser, finishes "18 and terms" (pretended), and signs in the app's way. */
  async function newPerson(name: string): Promise<Person> {
    await db.delete(schema.rateLimit);
    const person = { name: `Talker ${name} ${RUN}`, email: `appconv-${RUN}-${name}@example.test`, password: randomBytes(12).toString("base64url"), jar: new Map() as Jar };
    await asApp("/api/auth/sign-up/email", { body: { name: person.name, email: person.email, password: person.password, callbackURL: `${BASE}/welcome` } });
    let link = "";
    for (let i = 0; i < 25 && !link; i++) {
      const found = await db.select().from(schema.emailOutbox).where(and(eq(schema.emailOutbox.to, person.email), like(schema.emailOutbox.subject, "%Confirm your email%"))).orderBy(desc(schema.emailOutbox.createdAt));
      link = found[0]?.body.match(/https?:\/\/\S+/)?.[0] ?? "";
      if (!link) await pause(200);
    }
    if (!link) throw new Error(`No confirmation email for ${person.email}`);
    // The link carries a secret: it is only ever opened on the app this script was pointed at.
    if (new URL(link).origin !== new URL(BASE).origin) throw new Error(`The confirmation link leads to ${new URL(link).origin}, not to ${BASE}. Start the app with its own address set to ${BASE}.`);
    await asBrowser(link, { jar: new Map() });
    const [row] = await db.select().from(schema.user).where(eq(schema.user.email, person.email));
    made.push(row.id);
    await db.update(schema.user).set({ adultConfirmedAt: now, termsAcceptedAt: now, termsVersion: TERMS_VERSION, timeZone: "America/New_York" }).where(eq(schema.user.id, row.id));
    const signIn = await asApp("/api/auth/sign-in/email", { body: { email: person.email, password: person.password }, jar: person.jar });
    if (signIn.status !== 200) throw new Error(`Could not sign in ${person.email} the app's way: ${signIn.status}`);
    return { id: row.id, name: person.name, email: person.email, jar: person.jar };
  }
  /** A person who never signs in here, written straight to the database. */
  async function known(name: string): Promise<Known> {
    const id = `ac-${RUN}-${name}`;
    await db.insert(schema.user).values({ id, name: `Account ${name} ${RUN}`, email: `appconv-${RUN}-${name}@example.test`, emailVerified: true, adultConfirmedAt: now, termsAcceptedAt: now, termsVersion: TERMS_VERSION, timeZone: "America/New_York" });
    made.push(id);
    return { id, name: `Account ${name} ${RUN}` };
  }
  /** Makes someone a host. With hours she can really be booked (the booking button asks for that); `hidden`: her page is hidden from the public. */
  async function asHost<T extends Known>(who: T, name: string, options: { hours?: boolean; hidden?: boolean } = {}): Promise<T & Host> {
    const handle = `ac${RUN}${name}`.toLowerCase();
    const displayName = `${name[0].toUpperCase()}${name.slice(1)} Host ${RUN}`;
    await db.insert(schema.hostProfiles).values({ userId: who.id, handle, handleKey: handle, displayName, pricePer15Cents: 0, status: "approved", hidden: options.hidden ?? false, usConfirmedAt: now });
    if (options.hours !== false) {
      await db.insert(schema.hostCalendars).values({ userId: who.id, timeZone: "America/New_York", lengths: "15,30", noticeHours: 24, noticeMinutes: 1440, horizonWeeks: 2, breakMinutes: 5 });
      await db.insert(schema.weeklyHours).values([1, 2, 3, 4, 5, 6, 7].map((weekday) => ({ hostId: who.id, weekday, startMinute: 0, endMinute: 1440 })));
    }
    return { ...who, handle, displayName };
  }
  /**
   * A call of 30 minutes between a host and a customer with the request it came from, as an agreed
   * call leaves them. `startsInDays` may be negative (it was that long ago). `joined`: the video
   * service says both joined it.
   */
  async function call(input: { hostId: string; customerId: string; startsInDays: number; joined?: boolean; cancelled?: boolean; oldStop?: boolean }) {
    const startsAt = new Date(Math.floor((Date.now() + input.startsInDays * DAY) / 1000) * 1000);
    const endsAt = new Date(startsAt.getTime() + 30 * MINUTE);
    const agreedAt = new Date(Math.min(Date.now(), startsAt.getTime()) - DAY);
    const begunAt = new Date(agreedAt.getTime() - HOUR);
    const [row] = await db
      .insert(schema.calls)
      .values({
        hostId: input.hostId,
        customerId: input.customerId,
        startsAt,
        endsAt,
        roomName: `appconv-${randomUUID()}`,
        closedAt: endsAt.getTime() < Date.now() ? new Date(endsAt.getTime() + 1000) : null,
        cancelledAt: input.cancelled ? new Date() : null,
        cancelledBy: input.cancelled ? "host" : null,
        // Ended with the earlier button, "End call and report" (the mark without "End call now").
        safetyEndedAt: input.oldStop ? new Date(startsAt.getTime() + 5 * MINUTE) : null,
        safetyEndedBy: input.oldStop ? input.hostId : null,
        createdAt: agreedAt,
      })
      .returning();
    calls.push(row.id);
    const [booking] = await db
      .insert(schema.bookings)
      .values({ hostId: input.hostId, customerId: input.customerId, startsAt, endsAt, lengthMinutes: 30, breakMinutes: 5, pricePer15Cents: 0, totalCents: 0, freeCancelMinutes: 0, note: "", stage: input.cancelled ? "cancelled" : "accepted", source: "customer", requestKey: randomUUID(), requestedAt: begunAt, decidedAt: agreedAt, callId: row.id, createdAt: begunAt })
      .returning({ id: schema.bookings.id });
    if (input.joined) {
      await db.insert(schema.attendanceEvents).values([input.hostId, input.customerId].map((id) => ({ provider: "appconv", providerEventId: randomUUID(), callId: row.id, type: "participant_joined", participantIdentity: id, providerTime: startsAt, payload: "{}" })));
    }
    return { callId: row.id, bookingId: booking.id };
  }
  /** A pair who talked ten days ago: the call is over, both joined it, and its 7 days have passed. */
  const talked = (hostId: string, customerId: string) => call({ hostId, customerId, startsInDays: -10, joined: true });
  /** A conversation's row written straight to the database. */
  async function conversation(hostId: string, customerId: string): Promise<string> {
    const [row] = await db.insert(conversations).values({ hostId, customerId }).returning({ id: conversations.id });
    return row.id;
  }
  /** Messages written straight to the database, `ago` before now (two hours, unless said). When the host is the writer, her "last wrote" moves with them. */
  async function raw(conversationId: string, senderId: string, howMany: number, ago = 2 * HOUR) {
    const [row] = await db.select().from(conversations).where(eq(conversations.id, conversationId));
    const at = new Date(Date.now() - ago);
    await db.insert(messages).values(Array.from({ length: howMany }, (_, i) => ({ conversationId, number: row.lastNumber + i + 1, senderId, body: `written ${row.lastNumber + i + 1}`, sendKey: randomUUID(), woke: false, createdAt: at })));
    await db
      .update(conversations)
      .set({ lastNumber: row.lastNumber + howMany, lastMessageAt: at, ...(senderId === row.hostId ? { hostLastWroteAt: at } : {}) })
      .where(eq(conversations.id, conversationId));
  }
  /** A pair who talked, with a conversation in which the host wrote `ago` before now. */
  async function quiet(host: Known, customer: Known, hostWroteAgo: number | null = DAY): Promise<string> {
    await talked(host.id, customer.id);
    const id = await conversation(host.id, customer.id);
    if (hostWroteAgo !== null) await raw(id, host.id, 1, hostWroteAgo);
    return id;
  }
  /** Moves every message of this run's people two hours back, so that the limit "ten in a minute" starts afresh for the next part. */
  const settleMinute = async () => {
    await db.update(messages).set({ createdAt: new Date(Date.now() - 2 * HOUR) }).where(and(inArray(messages.senderId, made), sql`${messages.createdAt} > now() - interval '2 hours'`));
  };
  const rowOf = async (id: string) => (await db.select().from(conversations).where(eq(conversations.id, id)))[0];
  const messagesIn = async (id: string) => db.select().from(messages).where(eq(messages.conversationId, id)).orderBy(messages.number);
  const blocksOf = async (blockerId: string, blockedId: string) => db.select().from(schema.blocks).where(and(eq(schema.blocks.blockerId, blockerId), eq(schema.blocks.blockedId, blockedId)));
  const reportsBy = async (reporterId: string) => db.select().from(schema.reports).where(eq(schema.reports.reporterId, reporterId));

  const CONV = "/api/app/conversations";
  const get = (who: Person | null, path = "") => asApp(`${CONV}${path}`, { jar: who?.jar });
  const post = (who: Person | null, path: string, body: unknown = {}) => asApp(`${CONV}${path}`, { jar: who?.jar, body });
  const pageOf = async (who: Person, id: string, from?: number) => (await get(who, `/${id}${from ? `?from=${from}` : ""}`)).json as AppConversation;
  const listOf = async (who: Person) => (await get(who)).json as AppConversations;
  const countOf = async (who: Person) => ((await get(who, "/count")).json as AppConversationCount).count;
  const send = async (who: Person, id: string, text: string, key: string = randomUUID()) => {
    const reply = await post(who, `/${id}/send`, { text, key });
    sends.push({ key, reply });
    return reply;
  };
  /** Every address for conversations, asked one after the other. Only ever called where each of them must be refused. */
  const everyAddress = async (who: Person | null, id: string, callId: string, more: { version?: string; browser?: boolean } = {}) => {
    const ask = (path: string, body?: unknown) => (more.browser ? asBrowser(`${CONV}${path}`, { jar: who?.jar, body }) : asApp(`${CONV}${path}`, { jar: who?.jar, body, version: more.version }));
    const replies = [await ask(""), await ask("/count"), await ask("", { call: callId }), await ask(`/${id}`), await ask(`/${id}/send`, { text: "never sent", key: randomUUID() }), await ask(`/${id}/shown`, { from: 1, to: 1 }), await ask(`/${id}/mute`, { on: true }), await ask(`/${id}/block`, {}), await ask("/alerts", { on: false })];
    return replies.map(refusal);
  };
  const allAre = (codes: string[], code: string) => codes.length === 9 && codes.every((one) => one === code);

  /**
   * One conversation as the app answers it, beside what the website's own page would show the same
   * person at the same moment: the box exactly when the website offers it, and the website's
   * sentence, but for the one sentence of decision 13 (a customer whose 7 days are over).
   * Only for a pair where the app and the website agree on whether he can book (an ordinary offer, or none).
   */
  async function asOnTheWebsite(who: Person, id: string): Promise<{ page: AppConversation; same: boolean; detail: string }> {
    const reply = await get(who, `/${id}`);
    const page = reply.json as AppConversation;
    const view = await viewFor(who.id, id, new Date());
    if (reply.status !== 200 || !view || !isConversation(page)) return { page, same: false, detail: `status ${reply.status}` };
    const name = view.other.name;
    const expected = view.verdict.ok ? null : view.shownRefusal === "book_again" ? filled(MESSAGE_REFUSALS.writeAgain, { name }, "en") : refusalWords(MESSAGE_REFUSALS, view.shownRefusal ?? "closed", name, "en");
    const same = (page.box !== null) === view.verdict.ok && page.closed === expected && page.name === name && (page.book !== null) === (view.bookHref !== null) && (page.book === null || `/@${page.book.handle}` === view.bookHref);
    return { page, same, detail: `app: ${page.closed ?? "open"} | website: ${expected ?? "open"}` };
  }

  try {
    await setSwitches({ ...before, memberships: "everyone", appMemberships: "on", appConversations: true, conversationsOff: false, appOldestVersion: "" });

    const hana = await asHost(await newPerson("hana"), "hana"); // a host, signed in on a phone
    const cory = await newPerson("cory"); // a customer, signed in on a phone
    const olga = await newPerson("olga"); // somebody else
    const nina = await newPerson("nina"); // nobody's host or customer
    const pat = await newPerson("pat"); // a customer whose account is paused
    const ben = await newPerson("ben"); // Hana's customer, signed in on a phone

    // ----------------------------------------------------------------------
    console.log("\n1. The gate, and \"Write to\" from a call");
    const first = await call({ hostId: hana.id, customerId: cory.id, startsInDays: 2 });
    const opened = await post(cory, "", { call: first.callId });
    const c1 = (opened.json as AppConversationOpened | null)?.id ?? "";
    check("\"Write to\" from a call of one's own opens the conversation of its two people, and answers its id and nothing else", opened.status === 200 && isConversationOpened(opened.json) && keysOf(opened.json) === "id" && (await rowOf(c1))?.hostId === hana.id && (await rowOf(c1))?.customerId === cory.id);
    check("the other person of the call gets the same conversation", ((await post(hana, "", { call: first.callId })).json as AppConversationOpened | null)?.id === c1);
    const strangers = await post(olga, "", { call: first.callId });
    check("from someone else's call: refused with the website's sentence, and nothing is made", strangers.status === 400 && refusal(strangers) === "not_valid" && sentence(strangers) === MESSAGE_REFUSALS.cannotWrite && (await db.select({ id: conversations.id }).from(conversations).where(or(eq(conversations.hostId, olga.id), eq(conversations.customerId, olga.id)))).length === 0);
    check("a call that is none, and no call at all: the same refusal", sentence(await post(cory, "", { call: randomUUID() })) === MESSAGE_REFUSALS.cannotWrite && sentence(await post(cory, "", { call: "abc" })) === MESSAGE_REFUSALS.cannotWrite && sentence(await post(cory, "", {})) === MESSAGE_REFUSALS.cannotWrite);

    check("a request that does not come the app's way (a browser's, with his sign-in) is refused at every address", allAre(await everyAddress(cory, c1, first.callId, { browser: true }), "not_the_app"));
    check("nobody signed in: every address says \"log in\"", allAre(await everyAddress(null, c1, first.callId), "not_signed_in"));
    await db.update(schema.user).set({ emailVerified: false }).where(eq(schema.user.id, nina.id));
    check("an email address that is not confirmed: every address says so", allAre(await everyAddress(nina, c1, first.callId), "confirm_email"));
    await db.update(schema.user).set({ emailVerified: true, termsVersion: "an-older-version" }).where(eq(schema.user.id, nina.id));
    check("the terms not accepted: every address says so", allAre(await everyAddress(nina, c1, first.callId), "welcome_needed"));
    await db.update(schema.user).set({ termsVersion: TERMS_VERSION, closedAt: new Date() }).where(eq(schema.user.id, nina.id));
    check("a closed account is nobody: every address says \"log in\"", allAre(await everyAddress(nina, c1, first.callId), "not_signed_in"));
    await db.update(schema.user).set({ closedAt: null }).where(eq(schema.user.id, nina.id));
    await setSwitches({ appOldestVersion: "9000.0.0" });
    check("a copy of the app that is too old: every address says \"update\"", allAre(await everyAddress(cory, c1, first.callId), "update_needed"));
    await setSwitches({ appOldestVersion: "" });

    // The apps' own switch.
    await setSwitches({ appConversations: false });
    const offCodes = await everyAddress(cory, c1, first.callId);
    const offSentence = sentence(await get(cory, `/${c1}`));
    check("messages off for the apps: every address is refused, in the door's sentence", allAre(offCodes, "switched_off") && offSentence === "This is not available in the app right now.", offCodes.join(" "));
    check("...and none of the refused steps did anything: no message, no block, no switch moved, the person's own alerts still on", (await messagesIn(c1)).length === 0 && (await blocksOf(cory.id, hana.id)).length === 0 && (await rowOf(c1))?.customerMutedAt === null && (await db.select({ on: schema.user.messageAlerts }).from(schema.user).where(eq(schema.user.id, cory.id)))[0]?.on === true);
    const startOff = (await asApp("/api/app/start", { jar: cory.jar })).json as AppStart;
    check("the app is told on opening that messages are off", startOff.switches.messages === false);
    const fromWebsite = await sendMessage({ conversationId: c1, senderId: hana.id, text: "Looking forward to our call", sendKey: randomUUID() });
    check("the website is untouched by the apps' switch: Hana can write there, and Cory may still write there", fromWebsite.ok && (await viewFor(cory.id, c1, new Date()))?.verdict.ok === true);
    const formOff = await asApp(`/api/app/report?message=${encodeURIComponent(`${c1}/1`)}`, { jar: cory.jar });
    check("the report form for a message still answers while messages are off for the apps", formOff.status === 200 && (formOff.json as AppReportForm).reasons.length > 0);
    await setSwitches({ appConversations: true });
    check("switched on again, the app is told so", ((await asApp("/api/app/start", { jar: cory.jar })).json as AppStart).switches.messages === true);

    // Someone else's conversation, and one that does not exist: the same answer, at every address that names one.
    {
      const nowhere = randomUUID();
      const pairs: Array<[Reply, Reply]> = [
        [await get(olga, `/${c1}`), await get(olga, `/${nowhere}`)],
        [await send(olga, c1, "hello"), await send(olga, nowhere, "hello")],
        [await post(olga, `/${c1}/shown`, { from: 1, to: 1 }), await post(olga, `/${nowhere}/shown`, { from: 1, to: 1 })],
        [await post(olga, `/${c1}/mute`, { on: true }), await post(olga, `/${nowhere}/mute`, { on: true })],
        [await post(olga, `/${c1}/block`), await post(olga, `/${nowhere}/block`)],
      ];
      check("someone else's conversation and one that does not exist get the same answer: not found", pairs.every(([theirs, none]) => theirs.status === 404 && refusal(theirs) === "not_found" && theirs.text === none.text));
      check("...and nothing was done in it: one message, no block of Olga's, the switch as it was", (await messagesIn(c1)).length === 1 && (await blocksOf(olga.id, hana.id)).length === 0 && (await blocksOf(olga.id, cory.id)).length === 0 && (await rowOf(c1))?.customerMutedAt === null);
      check("a step with an unknown name, and an id that is none: not found", refusal(await post(cory, `/${c1}/anything`)) === "not_found" && refusal(await get(cory, "/abc")) === "not_found");
    }

    // A conversation whose other person's account is closed: the rules' own sentence.
    const gone = await asHost(await known("gone"), "gone");
    const withGone = await quiet(gone, cory);
    await db.update(schema.user).set({ closedAt: new Date() }).where(eq(schema.user.id, gone.id));
    {
      const { page, same, detail } = await asOnTheWebsite(cory, withGone);
      check("a conversation with a closed account can be read, and says that it is closed", same && page.box === null && page.closed === "This conversation is closed." && page.messages.length === 1 && page.book === null, detail);
    }

    // A paused person is not refused by the gate: he reads, moves his switch and blocks; his Send is answered by the rules.
    const pam = await asHost(await known("pam"), "pam");
    const withPam = await quiet(pam, pat);
    await db.update(schema.user).set({ pausedAt: new Date(), pausedReason: "check" }).where(eq(schema.user.id, pat.id));
    {
      const { page, same, detail } = await asOnTheWebsite(pat, withPam);
      check("a paused Pat reads his conversation, with the website's sentence about his pause", same && page.closed === "Your account is paused, so you cannot write. You can still read this conversation." && page.messages.length === 1, detail);
      check("...he still has his switch for this host, and \"Block\"", page.mute !== null && page.block !== null);
      const tried = await send(pat, withPam, "Can I still write?");
      check("his Send is answered by the rules' own sentence, never by the gate's bare \"Your account is paused.\"", tried.status === 400 && refusal(tried) === "not_valid" && sentence(tried) === page.closed && (await messagesIn(withPam)).length === 1);
      const muted = await post(pat, `/${withPam}/mute`, { on: true });
      check("he can move his switch", muted.status === 200 && (muted.json as AppConversation).notice === MESSAGES_WORDS.muted && (await rowOf(withPam))?.customerMutedAt !== null);
      const blocked = await post(pat, `/${withPam}/block`);
      check("and he can block", blocked.status === 200 && (await blocksOf(pat.id, pam.id)).length === 1 && (blocked.json as AppConversation).closed === "You blocked this person.");
      check("his list and his number answer too", (await get(pat)).status === 200 && (await get(pat, "/count")).status === 200);
    }

    // ----------------------------------------------------------------------
    console.log("\n2. The list, and the number on \"Messages\"");
    {
      // Olga is the customer of three hosts and the host of one customer.
      const alma = await asHost(await known("alma"), "alma");
      const bea = await asHost(await known("bea"), "bea");
      const cleo = await asHost(await known("cleo"), "cleo");
      const dan = await known("dan");
      const olgaHost = await asHost(olga, "olga");
      const read = await quiet(alma, olga, 3 * HOUR);
      await db.update(conversations).set({ customerShownNumber: 1 }).where(eq(conversations.id, read));
      const older = await quiet(bea, olga, 2 * DAY);
      const hers = await quiet(olgaHost, dan, null);
      await raw(hers, dan.id, 1, HOUR);
      await talked(cleo.id, olga.id);
      const onlyOpened = await conversation(cleo.id, olga.id);
      // Bea's line gets words of its own; Alma has a photo anyone may see, Bea's photo is locked.
      await db.update(messages).set({ body: "from Bea" }).where(eq(messages.conversationId, older));
      const photoOf = async (userId: string, locked: boolean) => (await db.insert(schema.hostPhotos).values({ userId, network: "upload", sha256: `appconv-${RUN}-${userId}`, bytes: Buffer.from([255, 216, 255]), takenAt: now, checkedBy: "a check", rulesVersion: "a check", width: 1, height: 1, byteLength: 3, lockedAt: locked ? now : null }).returning({ id: schema.hostPhotos.id }))[0].id;
      const almaPhoto = await photoOf(alma.id, false);
      await photoOf(bea.id, true);
      const list = await listOf(olga);
      const website = await conversationsOf(olga.id);
      check("the list is whole, with these parts and no other", isConversations(list) && keysOf(list) === "alerts,connect,list,none,reach,title" && list.list.every((one) => keysOf(one) === "at,id,name,new,photoId,words") && keysOf(list.alerts) === "label,on" && keysOf(list.connect) === "at,count,label,name,new,words");
      // (plans/202, part 2: one list, newest first, as the website's list now is.)
      check("the newest comes first, read or not: the order of the website's list", list.list.map((one) => one.id).join() === [hers, read, older].join());
      check("a customer sees her host under the host name, a host sees her customer under his own name", list.list.map((one) => one.name).join("|") === [dan.name, alma.displayName, bea.displayName].join("|") && !JSON.stringify(list).includes(bea.name) && !JSON.stringify(list).includes(alma.name));
      check("\"New\" stands only beside those with something new, and the time is the latest message's", list.list.map((one) => one.new).join() === "New,,New" && list.list.every((one) => one.at === website.find((other) => other.id === one.id)?.lastMessageAt.toISOString()));
      const lineOf = (id: string) => list.list.find((one) => one.id === id);
      check("each line carries the first words of its own latest message", lineOf(hers)?.words === "written 1" && lineOf(read)?.words === "written 1" && lineOf(older)?.words === "from Bea", JSON.stringify(list.list));
      check("a host's open photo travels with her line; a locked photo and no photo do not", lineOf(read)?.photoId === almaPhoto && lineOf(older)?.photoId === null && lineOf(hers)?.photoId === null, JSON.stringify(list.list));
      check("with nothing from Connect the apps show, its entry says so: no moment and no words, so the app draws no line", list.connect?.name === APP_NAME && list.connect.at === null && list.connect.words === null, JSON.stringify(list.connect));
      check("a conversation that was only opened is not listed", !list.list.some((one) => one.id === onlyOpened) && list.none === null && list.title === "Messages");
      check("the number counts the conversations with something new, as the website's own count does", (await countOf(olga)) === 2 && (await newConversationCount(olga.id)) === 2 && keysOf((await get(olga, "/count")).json) === "connect,count");
      const empty = await listOf(nina);
      check("someone with no conversation reads the sentence for that, and the number is 0", empty.list.length === 0 && empty.none === "You have no conversations yet. You can write to someone from a call you have with them." && (await countOf(nina)) === 0);
      check("how to reach Connect stands under the list", list.reach === `To reach ${APP_NAME}, write to ${SUPPORT_EMAIL}.`);
      check("the person's own switch for alerts is on at first", list.alerts.on === true && list.alerts.label === "Tell me about new messages on my phone");
      const off = await post(olga, "/alerts", { on: false });
      const stored = async () => (await db.select({ on: schema.user.messageAlerts }).from(schema.user).where(eq(schema.user.id, olga.id)))[0]?.on;
      check("switched off: the answer is the list with the switch off, and it is saved", off.status === 200 && (off.json as AppConversations).alerts.on === false && (off.json as AppConversations).list.length === 3 && (await stored()) === false);
      check("off twice is still off; on again is on; only her own switch moved", (await post(olga, "/alerts", { on: false })).status === 200 && (await stored()) === false && ((await post(olga, "/alerts", { on: true })).json as AppConversations).alerts.on === true && (await stored()) === true && (await db.select({ on: schema.user.messageAlerts }).from(schema.user).where(eq(schema.user.id, cory.id)))[0]?.on === true);
      check("a position that is none is refused", refusal(await post(olga, "/alerts", { on: "yes" })) === "not_valid" && refusal(await post(olga, "/alerts", {})) === "not_valid" && (await stored()) === true);
      // Olga answers Alma: that line is now the newest, and its words say that she wrote them herself.
      await raw(read, olga.id, 1, 10 * MINUTE);
      const answered = await listOf(olga);
      check("a line whose latest message is her own begins with \"Me: \", and moves to the top without a \"New\"", answered.list[0].id === read && answered.list[0].words === "Me: written 2" && answered.list[0].new === null, JSON.stringify(answered.list[0]));
    }

    // ----------------------------------------------------------------------
    console.log("\n3. One conversation, in every state the rules know");
    // Cory with hosts who each stand for one state. Every host has hours, so the ordinary way to book is there, unless said.
    const ava = await asHost(await known("ava"), "ava"); // around a call
    await call({ hostId: ava.id, customerId: cory.id, startsInDays: 2 });
    const cAround = await conversation(ava.id, cory.id);
    await raw(cAround, ava.id, 1);
    const ines = await asHost(await known("ines"), "ines"); // she wrote 3 days ago: inside his 7 days
    const cInside = await quiet(ines, cory, 3 * DAY);
    const dora = await asHost(await known("dora"), "dora"); // she wrote 8 days ago: his 7 days are over
    const cOver = await quiet(dora, cory, 8 * DAY);
    const nell = await asHost(await known("nell"), "nell", { hours: false }); // 7 days over, and no way to book her
    const cNoWay = await quiet(nell, cory, 8 * DAY);
    const mira = await asHost(await known("mira"), "mira"); // he switched her off between calls
    const cMuted = await quiet(mira, cory, DAY);
    await db.update(conversations).set({ customerMutedAt: new Date() }).where(eq(conversations.id, cMuted));
    const bibi = await asHost(await known("bibi"), "bibi"); // he blocked her
    const cBlockedByMe = await quiet(bibi, cory, DAY);
    await db.insert(schema.blocks).values({ blockerId: cory.id, blockedId: bibi.id });
    const zoe = await asHost(await known("zoe"), "zoe"); // she blocked him
    const cBlockedByHer = await quiet(zoe, cory, DAY);
    await db.insert(schema.blocks).values({ blockerId: zoe.id, blockedId: cory.id });
    const stop = await asHost(await known("stop"), "stop"); // an old "End call and report" stands between them
    await call({ hostId: stop.id, customerId: cory.id, startsInDays: -10, joined: true, oldStop: true });
    const cStopped = await conversation(stop.id, cory.id);
    await raw(cStopped, stop.id, 1, 11 * DAY);
    {
      const a = await asOnTheWebsite(cory, cAround);
      check("around a call: the box is open, with its label and the longest length, and nothing written under it", a.same && a.page.box?.label === `Message ${ava.displayName}` && a.page.box.max === 2000 && a.page.box.send === "Send" && a.page.box.sending === "Sending…" && a.page.box.line === "" && a.page.closed === null, a.detail);
      check("...with the ordinary way to book her: the button, and her page in the app", a.page.book?.label === `Book a time with ${ava.displayName}` && a.page.book.handle === ava.handle);
      check("...and no switch yet: the two have not talked", a.page.mute === null);
      const b = await asOnTheWebsite(cory, cInside);
      check("she wrote 3 days ago: he may answer, and has his switch", b.same && b.page.box !== null && b.page.mute?.button === `Stop messages from ${ines.displayName} between calls` && b.page.mute.explanation === null && b.page.mute.set === true, b.detail);
      const c = await asOnTheWebsite(cory, cOver);
      const websiteSays = (await viewFor(cory.id, cOver, new Date()))?.shownRefusal;
      check("his 7 days are over: where the website says \"Book a call to write to … again\", the app says its own neutral sentence, with the ordinary button", c.same && websiteSays === "book_again" && c.page.closed === `You can write to ${dora.displayName} again around your next call.` && c.page.box === null && c.page.book?.label === `Book a time with ${dora.displayName}` && !JSON.stringify(c.page).includes("Book a call to write"), c.detail);
      const d = await asOnTheWebsite(cory, cNoWay);
      check("his 7 days are over and she cannot be booked: the conversation is closed, with no button", d.same && d.page.closed === "This conversation is closed." && d.page.book === null, d.detail);
      const e = await asOnTheWebsite(cory, cMuted);
      check("he switched her off: his own sentence, and the button that allows her again", e.same && e.page.closed === `You stopped messages from ${mira.displayName} between calls.` && e.page.mute?.button === `Allow messages from ${mira.displayName} again` && e.page.mute.explanation === null && e.page.mute.set === false, e.detail);
      const f = await asOnTheWebsite(cory, cBlockedByMe);
      check("he blocked her: said so, with no switch, no button to book, and no \"Block\" (nothing between them is still to come)", f.same && f.page.closed === "You blocked this person." && f.page.mute === null && f.page.book === null && f.page.block === null, f.detail);
      const g = await asOnTheWebsite(cory, cBlockedByHer);
      check("she blocked him: he reads only that the conversation is closed, and can still block her", g.same && g.page.closed === "This conversation is closed." && g.page.mute === null && g.page.book === null && g.page.block !== null, g.detail);
      const h = await asOnTheWebsite(cory, cStopped);
      check("an old \"End call and report\" between them: closed, with no way to book", h.same && h.page.closed === "This conversation is closed." && h.page.book === null, h.detail);
      await setSwitches({ conversationsOff: true });
      const i = await asOnTheWebsite(cory, cAround);
      check("messages off for everyone: reading stays, and the box is replaced by the website's sentence", i.same && i.page.closed === "Messages are switched off for the moment. You can still read this conversation." && i.page.box === null && i.page.messages.length === 1, i.detail);
      await setSwitches({ conversationsOff: false });
    }
    // Hana, a host, with customers who each stand for one state.
    const carl = await known("carl"); // they talked, and she has not written since
    const hQuiet = await quiet(hana, carl, null);
    await raw(hQuiet, carl.id, 1);
    const mute = await known("mute"); // he switched her off
    const hMuted = await quiet(hana, mute, null);
    await raw(hMuted, mute.id, 1);
    await db.update(conversations).set({ customerMutedAt: new Date() }).where(eq(conversations.id, hMuted));
    const bloc = await known("bloc"); // he blocked her
    const hBlocked = await quiet(hana, bloc, null);
    await raw(hBlocked, bloc.id, 1);
    await db.insert(schema.blocks).values({ blockerId: bloc.id, blockedId: hana.id });
    const none = await known("none"); // a call that nobody joined: they never talked
    await call({ hostId: hana.id, customerId: none.id, startsInDays: -10 });
    const hNever = await conversation(hana.id, none.id);
    {
      const a = await asOnTheWebsite(hana, hQuiet);
      check("a host may wake a quiet conversation with someone she talked with: the box is open, under his own name", a.same && a.page.box?.label === `Message ${carl.name}` && a.page.mute === null && a.page.book === null, a.detail);
      const b = await asOnTheWebsite(hana, hMuted);
      const c = await asOnTheWebsite(hana, hBlocked);
      check("a customer who switched her off, and one who blocked her: each \"is not taking messages right now\"", b.same && c.same && b.page.closed === `${mute.name} is not taking messages right now.` && c.page.closed === `${bloc.name} is not taking messages right now.`, `${b.detail} / ${c.detail}`);
      const d = await asOnTheWebsite(hana, hNever);
      check("someone she never talked with: closed, with the sentence for no messages", d.same && d.page.closed === "This conversation is closed." && d.page.messages.length === 0 && d.page.none === "No messages yet." && d.page.shown === null, d.detail);
      await db.update(schema.hostProfiles).set({ hidden: true }).where(eq(schema.hostProfiles.userId, hana.id));
      const e = await asOnTheWebsite(hana, hQuiet);
      check("her page hidden from the public: she can write only around a call, and reads so", e.same && e.page.closed === `Your page is not public right now, so you can write to ${carl.name} only around a call.`, e.detail);
      await db.update(schema.hostProfiles).set({ hidden: false }).where(eq(schema.hostProfiles.userId, hana.id));

      // What an answer may hold, and that the two refusals a host must not tell apart are alike field for field.
      const alike = (page: AppConversation, name: string) => JSON.stringify(page).split(page.id).join("ID").split(name).join("NAME").replace(/\d{4}-\d\d-\d\dT[0-9:.]+Z/g, "TIME");
      check("a host blocked by her customer and one switched off by him get answers that are alike field for field", alike(b.page, mute.name) === alike(c.page, bloc.name), `${alike(b.page, mute.name)} / ${alike(c.page, bloc.name)}`);
      const lateMuted = await send(hana, hMuted, "Are you there?");
      const lateBlocked = await send(hana, hBlocked, "Are you there?");
      check("...and so are the answers to a message sent a moment too late", lateMuted.status === 400 && lateBlocked.status === 400 && sentence(lateMuted).replace(mute.name, "NAME") === sentence(lateBlocked).replace(bloc.name, "NAME") && sentence(lateMuted) === `${mute.name} is not taking messages right now.` && keysOf(lateMuted.json) === keysOf(lateBlocked.json));
      await db.update(schema.user).set({ pausedAt: new Date(), pausedReason: "check" }).where(eq(schema.user.id, hana.id));
      const pausedMuted = await pageOf(hana, hMuted);
      const pausedBlocked = await pageOf(hana, hBlocked);
      check("...also while her own account is paused: both still read the same sentence, and not the one about her pause", alike(pausedMuted, mute.name) === alike(pausedBlocked, bloc.name) && pausedMuted.closed === `${mute.name} is not taking messages right now.` && (await pageOf(hana, hQuiet)).closed === "Your account is paused, so you cannot write. You can still read this conversation.");
      await db.update(schema.user).set({ pausedAt: null, pausedReason: null }).where(eq(schema.user.id, hana.id));

      const whole = await pageOf(cory, cInside);
      check("one conversation has these parts and no other; a message has four", keysOf(whole) === "block,book,box,closed,earlier,id,latest,messages,mute,name,none,notice,offline,refreshSeconds,report,shown,you" && whole.messages.every((one) => keysOf(one) === "at,mine,number,words") && keysOf(whole.box) === "label,line,max,send,sending" && keysOf(whole.book) === "handle,label" && keysOf(whole.mute) === "button,explanation,set" && keysOf(whole.block) === "label,no,sure,yes" && keysOf(whole.shown) === "from,to" && keysOf(whole.offline) === "kept,notConfirmed,old");
      check("the sentences for when the server cannot be reached come with the conversation, and it says how often to ask again", whole.offline.old === `This may be out of date. ${APP_NAME} cannot be reached right now.` && whole.offline.notConfirmed === "We could not confirm that this was sent. Press Send again: it will not be sent twice." && whole.offline.kept === "What you wrote was not sent. You can still copy it." && whole.refreshSeconds === 5 && whole.report === "Report" && whole.you === "Me" && whole.notice === null);
      check("a message says whether it is the reader's own, never who wrote it", whole.messages.length === 1 && whole.messages[0].mine === false && (await pageOf(hana, hQuiet)).messages[0].mine === false && !JSON.stringify(whole).includes(ines.id));
    }

    // A member's way to book (her page is hidden from the public), in each position of the apps' switch for memberships.
    console.log("\n4. The booking button for a member, and what it does to the sentence");
    {
      const mem = await asHost(await known("mem"), "mem", { hidden: true });
      const cMember = await quiet(mem, cory, 8 * DAY);
      const [membership] = await db.insert(schema.memberships).values({ hostId: mem.id, customerId: cory.id, status: "active", period: 1, since: new Date(Date.now() - 5 * DAY) }).returning({ id: schema.memberships.id });
      const [agreement] = await db.insert(schema.membershipAgreements).values({ membershipId: membership.id, requestId: randomUUID(), kind: "joined", offerVersion: 1, pricePer15Cents: 750, minutes: 120, firstMonthNumber: 1, at: new Date(Date.now() - 5 * DAY) }).returning({ id: schema.membershipAgreements.id });
      const [month] = await db
        .insert(schema.membershipMonths)
        .values({ membershipId: membership.id, period: 1, number: 1, agreementId: agreement.id, originKey: `appconv-${RUN}-month`, pricePer15Cents: 750, includedMinutes: 120, totalCents: 6000, feePercentBps: 0, feeFixedCents: 0, feeForeignCardBps: 0, status: "running", freeCents: 6000, startsAt: new Date(Date.now() - 5 * DAY), endsAt: new Date(Date.now() + 25 * DAY) } as typeof schema.membershipMonths.$inferInsert)
        .returning({ id: schema.membershipMonths.id });
      await db.update(schema.memberships).set({ currentMonthId: month.id, agreementId: agreement.id }).where(eq(schema.memberships.id, membership.id));
      const stand = async (position: "on" | "use_only" | "off", status: "running" | "held") => {
        await setSwitches({ appMemberships: position });
        // The table's own rule: a month whose money is taken has all of it in its places (here: all still free); one
        // that is only held has nothing in any place yet. So the free amount moves with the status.
        await db.update(schema.membershipMonths).set({ status, freeCents: status === "running" ? 6000 : 0, usedCents: 0 }).where(eq(schema.membershipMonths.id, month.id));
        return pageOf(cory, cMember);
      };
      const again = `You can write to ${mem.displayName} again around your next call.`;
      const closed = "This conversation is closed.";
      const websiteWay = (await viewFor(cory.id, cMember, new Date()))?.bookWay;
      check("the website finds only a member's way to book her (her page is hidden)", websiteWay?.way === "member" && websiteWay.handle === mem.handle);
      const onPaid = await stand("on", "running");
      const useOnlyPaid = await stand("use_only", "running");
      const onHeld = await stand("on", "held");
      check("a month that is paid for: the button is there with memberships \"on\" and with \"use only\"; with it, the neutral sentence", onPaid.book?.handle === mem.handle && onPaid.closed === again && useOnlyPaid.book?.handle === mem.handle && useOnlyPaid.closed === again);
      check("a month that is only held: the button is there where the app may take a monthly payment (\"on\")", onHeld.book?.handle === mem.handle && onHeld.closed === again);
      const useOnlyHeld = await stand("use_only", "held");
      check("...and not with \"use only\": no button, and, his 7 days being over, \"This conversation is closed.\"", useOnlyHeld.book === null && useOnlyHeld.closed === closed && useOnlyHeld.box === null);
      const lateNoWay = await send(cory, cMember, "Hello again");
      check("a message sent then gets the same sentence: the one decision answers both", lateNoWay.status === 400 && sentence(lateNoWay) === closed);
      const offPaid = await stand("off", "running");
      check("memberships off for the apps: no button and \"closed\", also for a paid month", offPaid.book === null && offPaid.closed === closed);
      // A month that is paid for and all used up: no length of call fits into what is left.
      await stand("on", "running");
      await db.update(schema.membershipMonths).set({ freeCents: 0, usedCents: 6000 }).where(eq(schema.membershipMonths.id, month.id));
      const spent = await pageOf(cory, cMember);
      check("a month with no time left in it: no button and \"closed\", though the website's lookup still finds a way", spent.book === null && spent.closed === closed && (await viewFor(cory.id, cMember, new Date()))?.bookWay?.way === "member");
      await stand("on", "running");
      const lateWithWay = await send(cory, cMember, "Hello again");
      check("with a way to book, a message sent too late gets the neutral sentence, never the website's", lateWithWay.status === 400 && sentence(lateWithWay) === again);
      // Astra's point 1: a missing button must not close a conversation that is still open.
      await db.update(conversations).set({ hostLastWroteAt: new Date(Date.now() - 3 * DAY) }).where(eq(conversations.id, cMember));
      const stillOpen = await stand("use_only", "held");
      check("she wrote 3 days ago, and the app has no way for him to book: the box is open all the same, and nothing says \"closed\"", stillOpen.book === null && stillOpen.box !== null && stillOpen.closed === null);
      const goesThrough = await send(cory, cMember, "Thank you, see you next month");
      check("...and his answer goes through", goesThrough.status === 200 && isMessageSent(goesThrough.json));
      await setSwitches({ appMemberships: "on" });
    }

    // ----------------------------------------------------------------------
    console.log("\n5. Sending");
    await settleMinute();
    {
      const name = ava.displayName;
      const key = randomUUID();
      const sent = await send(cory, cAround, "  Hello Ava,\r\nsee you on Tuesday.  ", key);
      const body = sent.json as AppMessageSent;
      check("a message goes through: the answer says \"sent\", names the very key that was sent, and the message's number", sent.status === 200 && isMessageSent(body) && keysOf(body) === "key,number,sent" && body.key === key && body.number === 2);
      check("it is kept as it is read: line ends made alike, the ends trimmed, nothing else changed", (await messagesIn(cAround))[1]?.body === "Hello Ava,\nsee you on Tuesday." && (await pageOf(cory, cAround)).messages[1]?.words === "Hello Ava,\nsee you on Tuesday." && (await pageOf(cory, cAround)).messages[1]?.mine === true);
      const again = await send(cory, cAround, "  Hello Ava,\r\nsee you on Tuesday.  ", key);
      check("an answer thrown away, and the same press again: the first answer again, and still one message", again.status === 200 && again.text === sent.text && (await messagesIn(cAround)).length === 2);
      const other = await send(cory, cAround, "Other words", key);
      check("the same key with other words is refused, and makes nothing", other.status === 400 && sentence(other) === MESSAGE_REFUSALS.wrong && (await messagesIn(cAround)).length === 2);
      check("too long, empty, and a key that is none: each refused with the website's sentence", sentence(await send(cory, cAround, "x".repeat(CONVERSATION.maxChars + 1))) === tooLongWords(MESSAGE_REFUSALS, "en") && sentence(await send(cory, cAround, "   ")) === AREAS["posts-refusals"].nothing && sentence(await send(cory, cAround, "Hello", "short")) === MESSAGE_REFUSALS.wrong);
      // The word filter (plans/60-message-word-filter.md): the app's door says the website's sentence, and nothing is saved.
      const listed = await send(cory, cAround, "Hello, you SLUT");
      check("a message with a word the filter refuses is not sent: refused with the website's sentence, and nothing is saved", listed.status === 400 && refusal(listed) === "not_valid" && sentence(listed) === notAllowedWords(MESSAGES_TERMS, "en") && (await messagesIn(cAround)).length === 2);
      check("words or a key that are missing altogether: refused", refusal(await post(cory, `/${cAround}/send`, { text: "Hello" })) === "not_valid" && refusal(await post(cory, `/${cAround}/send`, { key: randomUUID() })) === "not_valid" && (await messagesIn(cAround)).length === 2);

      // Five in a row.
      await raw(cAround, cory.id, 4);
      const sixth = await send(cory, cAround, "One more");
      check("after five in a row with no answer, the next is refused with the website's sentence", sixth.status === 400 && sentence(sixth) === limitWords(MESSAGE_REFUSALS, "in_a_row", name, "en") && sentence(sixth) === `You have sent 5 messages in a row. You can write again when ${name} has answered.`);
      await raw(cAround, ava.id, 1);
      check("once she has answered, he can write again", (await send(cory, cAround, "Thank you")).status === 200);

      // Ten in a minute, over all his conversations. And: a refusal of a later try does not prove that a try failed.
      await settleMinute();
      await raw(cInside, cory.id, CONVERSATION.perMinute, 30_000);
      const laterKey = randomUUID();
      const tooFast = await send(cory, cAround, "Are you bringing the notes?", laterKey);
      check("ten messages in a minute: the next is refused with the website's sentence", tooFast.status === 400 && sentence(tooFast) === limitWords(MESSAGE_REFUSALS, "minute", name, "en"));
      await settleMinute();
      const letThrough = await send(cory, cAround, "Are you bringing the notes?", laterKey);
      check("the very same try, let through a little later, is saved: a refusal says only why THAT try was not taken", letThrough.status === 200 && (letThrough.json as AppMessageSent).key === laterKey && (await messagesIn(cAround)).filter((one) => one.sendKey === laterKey).length === 1);

      // A hundred in a day.
      await db.delete(messages).where(and(eq(messages.conversationId, cInside), eq(messages.senderId, cory.id)));
      const [inside] = await db.select().from(conversations).where(eq(conversations.id, cInside));
      await db.insert(messages).values(Array.from({ length: CONVERSATION.perDay }, (_, i) => ({ conversationId: cInside, number: inside.lastNumber + i + 1, senderId: cory.id, body: `earlier today ${i}`, sendKey: randomUUID(), woke: false, createdAt: new Date(Date.now() - 3 * HOUR) })));
      const tooMany = await send(cory, cAround, "And one more");
      check("a hundred messages in a day: the next is refused with the website's sentence", tooMany.status === 400 && sentence(tooMany) === limitWords(MESSAGE_REFUSALS, "day", name, "en"));
      await db.delete(messages).where(and(eq(messages.conversationId, cInside), eq(messages.senderId, cory.id)));

      // The 7 days running out between reading and sending.
      const tess = await asHost(await known("tess"), "tess");
      const cEdge = await quiet(tess, cory, 7 * DAY - 6000);
      const beforeEdge = await pageOf(cory, cEdge);
      await pause(7000);
      const afterEdge = await send(cory, cEdge, "Just in time?");
      check("his 7 days run out between the reading and the press: the box was open, and the message is refused in the app's neutral sentence", beforeEdge.box !== null && afterEdge.status === 400 && sentence(afterEdge) === `You can write to ${tess.displayName} again around your next call.` && (await pageOf(cory, cEdge)).closed === sentence(afterEdge));

      // After the conversation has closed: the saved message still answers "sent", and a new one is refused.
      await db.insert(schema.blocks).values({ blockerId: ava.id, blockedId: cory.id });
      const afterClosed = await send(cory, cAround, "  Hello Ava,\r\nsee you on Tuesday.  ", key);
      const fresh = await send(cory, cAround, "Hello?");
      check("after the conversation has closed, the same press again still answers \"sent\"; a new message is refused by the rules", afterClosed.status === 200 && afterClosed.text === sent.text && fresh.status === 400 && sentence(fresh) === "This conversation is closed.");
      await db.delete(schema.blocks).where(and(eq(schema.blocks.blockerId, ava.id), eq(schema.blocks.blockedId, cory.id)));
    }

    // ----------------------------------------------------------------------
    console.log("\n6. \"Shown\"");
    await settleMinute();
    {
      const sue = await asHost(await known("sue"), "sue");
      const cShown = await quiet(sue, cory, null);
      await raw(cShown, sue.id, 3);
      const page = await pageOf(cory, cShown);
      const countBefore = await countOf(cory);
      check("the server says which stretch may be reported as shown", page.shown?.from === 1 && page.shown.to === 3 && (await listOf(cory)).list.find((one) => one.id === cShown)?.new === "New");
      // A fourth message arrives after the phone read the stretch and before it reports it.
      await raw(cShown, sue.id, 1, 1000);
      const marked = await post(cory, `/${cShown}/shown`, { from: 1, to: 3 });
      const count = (marked.json as AppConversationCount).count;
      check("reported: his own mark moves to the end of the stretch he was given, hers does not move", marked.status === 200 && isConversationCount(marked.json) && (await rowOf(cShown))?.customerShownNumber === 3 && (await rowOf(cShown))?.hostShownNumber === 0);
      const afterNew = await pageOf(cory, cShown);
      check("the message that arrived in between stays \"New\": the number does not drop, and it can be reported in its turn", count === countBefore && count === (await newConversationCount(cory.id)) && (await listOf(cory)).list.find((one) => one.id === cShown)?.new === "New" && afterNew.shown?.from === 1 && afterNew.shown.to === 4);
      const markedAll = await post(cory, `/${cShown}/shown`, { from: 1, to: 4 });
      check("reported in its turn: the number drops, the answer is the number for \"Messages\" as it now stands, and nothing is left to report", (markedAll.json as AppConversationCount).count === countBefore - 1 && (markedAll.json as AppConversationCount).count === (await newConversationCount(cory.id)) && (await pageOf(cory, cShown)).shown === null && (await listOf(cory)).list.find((one) => one.id === cShown)?.new === null);
      await post(cory, `/${cShown}/shown`, { from: 1, to: 2 });
      check("the mark never goes down", (await rowOf(cShown))?.customerShownNumber === 4);
      check("a B past the last message is refused, not cut down", refusal(await post(cory, `/${cShown}/shown`, { from: 1, to: 5 })) === "not_valid" && (await rowOf(cShown))?.customerShownNumber === 4);
      const bad = [{ from: 3, to: 2 }, { from: 0, to: 2 }, { from: "1", to: "3" }, { from: 1.5, to: 3 }, { from: 1 }, {}];
      const refused: string[] = [];
      for (const one of bad) refused.push(refusal(await post(cory, `/${cShown}/shown`, one)));
      check("A above B, zero, words in place of numbers, half a number, a part missing: each refused", refused.every((code) => code === "not_valid"), refused.join(" "));

      // A long conversation: more unshown messages than one stretch holds.
      const lena = await asHost(await known("lena"), "lena");
      const cLong = await quiet(lena, cory, null);
      await raw(cLong, lena.id, 560);
      const latest = await pageOf(cory, cLong);
      check("560 unshown messages: the latest stretch holds 500, and may not be reported as shown (unshown messages lie before it)", latest.messages.length === 500 && latest.messages[0].number === 61 && latest.shown === null && latest.earlier?.from === 11 && latest.earlier.label === "Show earlier messages" && latest.latest === null);
      const forced = await post(cory, `/${cLong}/shown`, { from: 61, to: 560 });
      check("a phone that reports it all the same marks nothing", forced.status === 200 && (await rowOf(cLong))?.customerShownNumber === 0);
      const earliest = await pageOf(cory, cLong, 1);
      check("\"Show earlier messages\" from the first one: an older stretch, which says that it stops short of the latest, and may be reported", earliest.messages.length === 500 && earliest.messages[0].number === 1 && earliest.latest === "These are older messages. Back to the latest" && earliest.earlier === null && earliest.shown?.from === 1 && earliest.shown.to === 500);
      await post(cory, `/${cLong}/shown`, { from: 1, to: 500 });
      const rest = await pageOf(cory, cLong);
      check("reported: the mark is at 500, and the latest stretch can now be reported too", (await rowOf(cLong))?.customerShownNumber === 500 && rest.shown?.to === 560 && rest.shown.from === rest.messages[0].number);
      const nothing = await pageOf(cory, cLong, 99999);
      check("a stretch that holds nothing is answered with the latest one", nothing.messages.length > 0 && nothing.messages[nothing.messages.length - 1].number === 560 && nothing.latest === null);
    }

    // ----------------------------------------------------------------------
    console.log("\n7. The customer's switch for one host");
    await settleMinute();
    const past = await talked(hana.id, ben.id);
    const withBen = ((await post(ben, "", { call: past.callId })).json as AppConversationOpened).id;
    {
      await sendMessage({ conversationId: withBen, senderId: hana.id, text: "Thank you for the call", sendKey: randomUUID() });
      const his = await pageOf(ben, withBen);
      const hers = await pageOf(hana, withBen);
      check("only the customer is told that the switch exists", his.mute?.set === true && his.mute.button === `Stop messages from ${hana.displayName} between calls` && hers.mute === null && !JSON.stringify(hers).includes("between calls"));
      check("the host and somebody else cannot move it: not found, and nothing moves", refusal(await post(hana, `/${withBen}/mute`, { on: true })) === "not_found" && refusal(await post(olga, `/${withBen}/mute`, { on: true })) === "not_found" && (await rowOf(withBen))?.customerMutedAt === null);
      const on = await post(ben, `/${withBen}/mute`, { on: true });
      const onPage = on.json as AppConversation;
      const since = (await rowOf(withBen))?.customerMutedAt;
      check("switched on: the conversation again, with what was done, and the button now allows her again", on.status === 200 && isConversation(onPage) && onPage.notice === "Done. They can write to you only around a call you booked with them." && onPage.mute?.set === false && onPage.mute.button === `Allow messages from ${hana.displayName} again` && onPage.mute.explanation === null && since instanceof Date);
      const onAgain = await post(ben, `/${withBen}/mute`, { on: true });
      check("the same press again ends in the same place, and keeps the first moment", onAgain.status === 200 && (onAgain.json as AppConversation).mute?.set === false && (await rowOf(withBen))?.customerMutedAt?.getTime() === since?.getTime());
      check("the host is refused in the sentence a blocked host reads", (await pageOf(hana, withBen)).closed === `${ben.name} is not taking messages right now.`);
      const off = await post(ben, `/${withBen}/mute`, { on: false });
      check("switched off, twice: she can write again", off.status === 200 && (off.json as AppConversation).notice === "Done. They can write to you again." && (await post(ben, `/${withBen}/mute`, { on: false })).status === 200 && (await rowOf(withBen))?.customerMutedAt === null && (await pageOf(hana, withBen)).box !== null);
      check("a position that is none is refused", refusal(await post(ben, `/${withBen}/mute`, { on: "1" })) === "not_valid" && refusal(await post(ben, `/${withBen}/mute`, {})) === "not_valid");
    }

    // ----------------------------------------------------------------------
    console.log("\n8. \"Write to\" on a request and on the page after a call");
    {
      const request = (await asApp(`/api/app/bookings/${first.bookingId}`, { jar: cory.jar })).json as AppBooking;
      const hers = (await asApp(`/api/app/bookings/${first.bookingId}`, { jar: hana.jar })).json as AppBooking;
      check("an accepted request that became a call: \"Write to\" for each of the two, under the name each knows the other by", request.write === `Message ${hana.displayName}` && hers.write === `Message ${cory.name}` && request.call?.id === first.callId);
      const startsAt = new Date(Date.now() + 3 * DAY);
      const [waiting] = await db.insert(schema.bookings).values({ hostId: hana.id, customerId: cory.id, startsAt, endsAt: new Date(startsAt.getTime() + 30 * MINUTE), lengthMinutes: 30, breakMinutes: 5, pricePer15Cents: 0, totalCents: 0, freeCancelMinutes: 0, note: "", stage: "waiting", requestKey: randomUUID(), requestedAt: now, respondBy: new Date(Date.now() + DAY) }).returning({ id: schema.bookings.id });
      check("a request that still waits for its answer has none", ((await asApp(`/api/app/bookings/${waiting.id}`, { jar: cory.jar })).json as AppBooking).write === null);
      const results = (await asApp(`/api/app/calls/${past.callId}/results`, { jar: ben.jar })).json as AppResults;
      const cancelled = await call({ hostId: hana.id, customerId: ben.id, startsInDays: -3, cancelled: true });
      const cancelledResults = (await asApp(`/api/app/calls/${cancelled.callId}/results`, { jar: ben.jar })).json as AppResults;
      const hersResults = (await asApp(`/api/app/calls/${past.callId}/results`, { jar: hana.jar })).json as AppResults;
      // (A customer has "Message" on her page instead: plans/157, part 3.)
      check("the page after a call has it for the host, and not for the customer; a cancelled call has none", hersResults.write === `Message ${ben.name}` && results.write === null && cancelledResults.write === null);
      // "Message" on her page (plans/157, part 3): the app names the host by her handle, and the asker is her customer.
      const fromPage = await post(ben, "", { host: hana.handle });
      check('"Message" on her page opens the conversation of a customer who has talked with her; someone who has not, and a host who names herself, are refused in the same sentence', fromPage.status === 200 && isConversationOpened(fromPage.json) && sentence(await post(olga, "", { host: hana.handle })) === MESSAGE_REFUSALS.cannotWrite && sentence(await post(hana, "", { host: hana.handle })) === MESSAGE_REFUSALS.cannotWrite && sentence(await post(ben, "", { host: "nobody-of-that-name" })) === MESSAGE_REFUSALS.cannotWrite, `${fromPage.status}`);
      await setSwitches({ appConversations: false });
      const requestOff = (await asApp(`/api/app/bookings/${first.bookingId}`, { jar: cory.jar })).json as AppBooking;
      const resultsOff = (await asApp(`/api/app/calls/${past.callId}/results`, { jar: ben.jar })).json as AppResults;
      check("with messages off for the apps neither has it, and everything else in the two answers is as it was", requestOff.write === null && resultsOff.write === null && JSON.stringify({ ...requestOff, write: "" }) === JSON.stringify({ ...request, write: "" }) && JSON.stringify({ ...resultsOff, write: "" }) === JSON.stringify({ ...results, write: "" }));
      await setSwitches({ appConversations: true, conversationsOff: true });
      check("with messages off for everyone neither has it, as on the website", ((await asApp(`/api/app/bookings/${first.bookingId}`, { jar: cory.jar })).json as AppBooking).write === null && ((await asApp(`/api/app/calls/${past.callId}/results`, { jar: ben.jar })).json as AppResults).write === null);
      await setSwitches({ conversationsOff: false });

      // What copies of the app already read: the app's own readers must still take the grown answers.
      const start = (await asApp("/api/app/start", { jar: cory.jar })).json;
      check("the app's readers of today still take the grown answers: on opening, a request, the page after a call", isStart(start) && isBooking(request) && isBooking(hers) && isResults(results) && isResults(cancelledResults));
      // (Part 19, deleting your own account, added two fields to the opening answer since: its switch, and the name of its button.
      // Plan 171, the app's languages, added "language".)
      check(
        "the new fields are only these: the switch on opening, and \"Write to\" on a request and after a call (and part 19's two on opening: its switch and its button's name)",
        typeof (start as AppStart).switches.messages === "boolean" && keysOf((start as AppStart).switches) === "accountDeletion,availableNow,memberships,messages,tips" && keysOf(start) === "deleteAccountLabel,language,me,supportEmail,switches,termsVersion,updateNeeded" && "write" in request && "write" in results,
        `${keysOf((start as AppStart).switches)} / ${keysOf(start)}`,
      );
    }

    // ----------------------------------------------------------------------
    console.log("\n9. Block from a conversation");
    {
      const future = await call({ hostId: hana.id, customerId: ben.id, startsInDays: 4 });
      const page = await pageOf(ben, withBen);
      const name = hana.displayName;
      check("\"Block\" asks first in the app's own words, and says only what stands between the two (plans/203, part D): that writing stops, and that she is not told", page.block?.label === `Block ${name}` && page.block.sure.startsWith(`You will have no more calls with ${name}, and ${name} can no longer write to you.`) && page.block.sure.endsWith(`${name} is not told that you blocked them.`) && page.block.yes === BLOCK_WORDS.yes && page.block.no === BLOCK_WORDS.no);
      await setSwitches({ appMemberships: "off" });
      const withoutMemberships = (await pageOf(ben, withBen)).block?.sure ?? "";
      check("with memberships off for the apps the question names no membership; it never names anything else that ends", withoutMemberships.startsWith(`You will have no more calls with ${name}, and ${name} can no longer write to you.`) && !withoutMemberships.includes("membership") && !/contribut/i.test(`${withoutMemberships} ${page.block?.sure}`));
      await setSwitches({ appMemberships: "on" });
      const blocked = await post(ben, `/${withBen}/block`);
      const after = blocked.json as AppConversation;
      const [callNow] = await db.select().from(schema.calls).where(eq(schema.calls.id, future.callId));
      check("blocked: the block is there, and the answer is the conversation as it now stands with what was done", blocked.status === 200 && isConversation(after) && (await blocksOf(ben.id, hana.id)).length === 1 && after.closed === "You blocked this person." && after.box === null && after.mute === null && after.book === null);
      // The call still to come is cancelled by the block. Should that fail, the answer must say so and keep the button.
      check("the call between the two that was still to come is cancelled, and the answer says what really happened", callNow.cancelledAt !== null ? after.notice === BLOCK_WORDS.done && after.block === null : after.notice === BLOCK_WORDS.notCancelled(1) && after.block !== null, `cancelled: ${callNow.cancelledAt !== null}, notice: ${after.notice}`);
      check("the host reads the sentence that gives no reason away", (await pageOf(hana, withBen)).closed === `${ben.name} is not taking messages right now.`);
      // A call that blocking could not cancel still stands between the two: the button comes back, on every reading.
      await call({ hostId: hana.id, customerId: ben.id, startsInDays: 5 });
      check("while a call between the two still stands, \"Block\" is offered again, on every reading", (await pageOf(ben, withBen)).block !== null && (await pageOf(ben, withBen)).block?.label === `Block ${name}`);
      const againBlocked = await post(ben, `/${withBen}/block`);
      check("blocking again is safe, and leaves one block", againBlocked.status === 200 && (await blocksOf(ben.id, hana.id)).length === 1);
      check("a conversation that exists is still opened by \"Write to\", though writing is no longer allowed", ((await post(ben, "", { call: past.callId })).json as AppConversationOpened | null)?.id === withBen && (await get(ben, `/${withBen}`)).status === 200);
    }

    // ----------------------------------------------------------------------
    console.log("\n10. A report from a message, and its receipt");
    await settleMinute();
    {
      const rita = await asHost(await known("rita"), "rita");
      const cReport = await quiet(rita, cory, null);
      await raw(cReport, rita.id, 3);
      await raw(cReport, cory.id, 2);
      const place = (id: string, number: number) => `${id}/${number}`;
      const form = await asApp(`/api/app/report?message=${encodeURIComponent(place(cReport, 2))}`, { jar: cory.jar });
      const formBody = form.json as AppReportForm;
      // ("Someone else took my call" is a reason for a call only: plans/62-stand-in-hosts.md, part 1.)
      check("the report form opens for a message, with the website's reasons, and names no rules page", form.status === 200 && formBody.rules === null && JSON.stringify(formBody.reasons) === JSON.stringify(REPORT_REASONS.filter((one) => one.key !== "stand_in").map((one) => ({ key: one.key, label: one.label }))) && formBody.words === REPORT_WORDS.aboutPerson && !/rules/i.test(formBody.words) && keysOf(formBody) === "choose,danger,more,picture,reasons,rules,send,stopped,textMax,title,what,words");
      const profileForm = (await asApp(`/api/app/report?profile=${rita.handle}`, { jar: cory.jar })).json as AppReportForm;
      const callForm = (await asApp(`/api/app/report?call=${first.callId}`, { jar: cory.jar })).json as AppReportForm;
      // The report form's reader as it was before this part: the rules sentence must be there, whole.
      const oldReader = (data: AppReportForm) => data.rules !== null && typeof data.rules === "object" && [data.rules.before, data.rules.link, data.rules.after].every((part) => typeof part === "string");
      check("the form opened from a host's page or a call is as it was: the rules sentence is there, and an older copy still takes it", oldReader(profileForm) && oldReader(callForm) && profileForm.rules?.link === REPORT_WORDS.rules && keysOf(profileForm) === keysOf(formBody));
      check("a place that is none is not found", refusal(await asApp("/api/app/report?message=abc", { jar: cory.jar })) === "not_found" && refusal(await asApp(`/api/app/report?message=${encodeURIComponent(place(cReport, 2))}&call=${first.callId}`, { jar: cory.jar })) === "not_found");
      const reason = REPORT_REASONS[0].key;
      const report = (who: Person, id: string, more: { version?: string } = {}) => asApp("/api/app/report", { jar: who.jar, body: { place: "message", id, reason, text: "Please look at this." }, ...more });
      const own = await report(cory, place(cReport, 4));
      const missing = await report(cory, place(cReport, 99));
      const notHis = await report(olga, place(cReport, 2));
      check("a message of one's own, one that is not there, and someone else's conversation are refused alike, and nothing is written", own.status === 400 && own.text === missing.text && own.text === notHis.text && sentence(own) === "That message is no longer there." && (await reportsBy(cory.id)).length === 0 && (await reportsBy(olga.id)).length === 0);
      const sent = await report(cory, place(cReport, 2));
      const sentBody = sent.json as AppReportSent;
      const [written] = await reportsBy(cory.id);
      const kept = written ? await db.select().from(schema.reportConversations).where(eq(schema.reportConversations.reportId, written.id)) : [];
      const copy = kept[0] ? (JSON.parse(kept[0].messages) as Array<{ number: number; from: string; body: string }>) : [];
      check("a report from a message is saved, about the writer, with the reason that was chosen", sent.status === 200 && written?.context === "message" && written.reportedId === rita.id && written.reason === reason && written.text === "Please look at this." && kept.length === 1);
      check("its kept copy holds the reported message and those around it, each with its number, its writer and its exact words", kept[0]?.conversationId === cReport && kept[0].reportedNumber === 2 && kept[0].keptCount === 5 && kept[0].olderLeftOut === 0 && copy.map((one) => `${one.number}:${one.from}:${one.body}`).join(" | ") === "1:reported:written 1 | 2:reported:written 2 | 3:reported:written 3 | 4:reporter:written 4 | 5:reporter:written 5");
      check("the reported person is blocked, and the thank-you is the website's, with the report's number and no receipt", (await blocksOf(cory.id, rita.id)).length === 1 && sentBody.notice === REPORT_WORDS.thanksPerson(written.reference) && sentBody.receipt === null && keysOf(sentBody) === "idChoice,notice,picture,receipt" && sentBody.picture?.href === `/report/saved/${written.reference}` && isReportSent(sentBody));
      check("the report's answer holds no message and no conversation", !sent.text.includes(cReport) && !sent.text.includes("written 2"));

      // The receipt's "Block": named by the report's number alone, for the person signed in now.
      const receiptBlock = (who: Person | null, reference: string, more: { version?: string } = {}) => asApp(`/api/app/report/saved/${reference}/block`, { jar: who?.jar, body: {}, ...more });
      // The receipt's button is for a report whose own block did not go through: so the block is taken away first.
      await db.delete(schema.blocks).where(and(eq(schema.blocks.blockerId, cory.id), eq(schema.blocks.blockedId, rita.id)));
      const pressed = await receiptBlock(cory, String(written.reference));
      check("\"Block\" on a report's receipt blocks the person that report was about (who was not blocked), answers one sentence, and makes no second report", pressed.status === 200 && (pressed.json as AppBlocked).notice === BLOCK_WORDS.done && keysOf(pressed.json) === "notice" && (await blocksOf(cory.id, rita.id)).length === 1 && (await reportsBy(cory.id)).length === 1);
      check("someone else's number, a number that is no report, and nobody signed in: not found, not found, \"log in\"", refusal(await receiptBlock(olga, String(written.reference))) === "not_found" && (await blocksOf(olga.id, rita.id)).length === 0 && refusal(await receiptBlock(cory, "999999999")) === "not_found" && refusal(await receiptBlock(cory, "abc")) === "not_found" && refusal(await receiptBlock(null, String(written.reference))) === "not_signed_in");

      // A paused person; messages off for everyone and for the apps; a copy of the app that has become too old.
      const patsReport = await report(pat, place(withPam, 1));
      check("a paused person can report a message", patsReport.status === 200 && (await reportsBy(pat.id)).length === 1);
      const una = await asHost(await known("una"), "una");
      const cSwitched = await quiet(una, cory, DAY);
      await setSwitches({ conversationsOff: true, appConversations: false, appOldestVersion: "9000.0.0" });
      const tooOldForm = await asApp(`/api/app/report?message=${encodeURIComponent(place(cSwitched, 1))}`, { jar: cory.jar });
      const underSwitches = await report(cory, place(cSwitched, 1));
      const receiptUnderSwitches = await receiptBlock(cory, String(written.reference));
      check("with messages off for everyone and for the apps, from a copy that has become too old: the form, the report and the receipt's \"Block\" still work", tooOldForm.status === 200 && underSwitches.status === 200 && (await reportsBy(cory.id)).length === 2 && (await blocksOf(cory.id, una.id)).length === 1 && receiptUnderSwitches.status === 200);
      await setSwitches({ conversationsOff: false, appConversations: true, appOldestVersion: "" });
    }

    // ----------------------------------------------------------------------
    console.log("\n11. A name with an email address in it, and \"Write to\" from Contacts");
    await settleMinute();
    {
      // Eve saved her email address as her name. Hana, her host, is never sent it by the app.
      const eve = await known("eve");
      const address = `eve.${RUN}@example.test`;
      await db.update(schema.user).set({ name: address }).where(eq(schema.user.id, eve.id));
      const evesCall = await talked(hana.id, eve.id);
      const withEve = await conversation(hana.id, eve.id);
      await raw(withEve, eve.id, 1);
      const page = await pageOf(hana, withEve);
      check("a customer whose name is her email address is \"A customer\" in the heading and \"this customer\" in every sentence", page.name === "A customer" && page.box?.label === "Message this customer" && page.block?.label === "Block this customer" && (page.block?.sure ?? "").startsWith("This customer can no longer request calls from you or write to you.") && (page.block?.sure ?? "").endsWith(" This customer is not told that you blocked them."));
      check("...and in her list", (await listOf(hana)).list.find((one) => one.id === withEve)?.name === "A customer");
      await raw(withEve, hana.id, 5);
      const limit = await send(hana, withEve, "One more");
      check("...and in a refusal by a limit", limit.status === 400 && sentence(limit) === "You have sent 5 messages in a row. You can write again when this customer has answered.");
      await db.update(conversations).set({ customerMutedAt: new Date() }).where(eq(conversations.id, withEve));
      const closedPage = await pageOf(hana, withEve);
      const late = await send(hana, withEve, "Are you there?");
      check("...and in the sentence why she cannot write, on the screen and for a message sent too late", closedPage.closed === "This customer is not taking messages right now." && late.status === 400 && sentence(late) === closedPage.closed);
      await db.update(conversations).set({ customerMutedAt: null }).where(eq(conversations.id, withEve));
      const evesResults = (await asApp(`/api/app/calls/${evesCall.callId}/results`, { jar: hana.jar })).json as AppResults;
      check("...and in \"Write to\" on the page after a call", evesResults.write === "Message this customer");

      // Contacts: "Write to" beside someone who was her customer, named by the mark her own list sent.
      const kit = await known("kit"); // a past customer she has no conversation with yet
      await talked(hana.id, kit.id);
      await call({ hostId: ava.id, customerId: hana.id, startsInDays: -10, joined: true }); // Ava was Hana's host, never her customer
      const contactsReply = await asApp("/api/app/contacts", { jar: hana.jar });
      const contacts = contactsReply.json as AppContacts;
      const entry = (name: string) => contacts.people.find((one) => one.name === name);
      check("her Contacts list offers \"Write to\" beside each past customer, and not beside someone who was only her host", contactsReply.status === 200 && isContacts(contacts) && entry(kit.name)?.write === `Message ${kit.name}` && entry(carl.name)?.write === `Message ${carl.name}` && entry("A customer")?.write === "Message this customer" && entry(ava.displayName)?.write === null && contacts.people.every((one) => keysOf(one) === "accounts,calls,checkIn,datedNotes,invite,inviteAsk,inviteHours,key,manage,memberSince,membership,message,name,note,page,pastCalls,photoId,row,talked,write"), isContacts(contacts) ? [...new Set(contacts.people.map((one) => `${keysOf(one)} ${one.write}`))].join(" | ") : "not a list");
      check("a customer's own list has none", ((await asApp("/api/app/contacts", { jar: cory.jar })).json as AppContacts).people.every((one) => one.write === null));
      const between = async (hostId: string, customerId: string) => db.select({ id: conversations.id }).from(conversations).where(and(eq(conversations.hostId, hostId), eq(conversations.customerId, customerId)));
      const fromContact = await post(hana, "", { contact: entry(kit.name)?.key });
      const withKit = (fromContact.json as AppConversationOpened | null)?.id ?? "";
      check("pressed: the conversation with that customer is opened, with her as its host", fromContact.status === 200 && isConversationOpened(fromContact.json) && (await between(hana.id, kit.id))[0]?.id === withKit);
      check("one that is there already is opened again, not made twice", ((await post(hana, "", { contact: entry(carl.name)?.key })).json as AppConversationOpened | null)?.id === hQuiet && (await between(hana.id, carl.id)).length === 1);
      const hostOnly = await post(hana, "", { contact: entry(ava.displayName)?.key });
      check("the mark of someone who was only her host: refused, and nothing is made", hostOnly.status === 400 && sentence(hostOnly) === MESSAGE_REFUSALS.cannotWrite && (await between(hana.id, ava.id)).length === 0);
      // Olga is Dan's host. Her mark for him means nothing on Hana's list.
      const olgasMark = ((await asApp("/api/app/contacts", { jar: olga.jar })).json as AppContacts).people.find((one) => one.write !== null)?.key;
      const anothers = await post(hana, "", { contact: olgasMark });
      check("another host's mark, a mark that is none, and a call and a mark together: refused, and nothing is made", typeof olgasMark === "string" && anothers.status === 400 && sentence(anothers) === MESSAGE_REFUSALS.cannotWrite && sentence(await post(hana, "", { contact: "not-a-mark" })) === MESSAGE_REFUSALS.cannotWrite && sentence(await post(hana, "", { contact: entry(kit.name)?.key, call: past.callId })) === MESSAGE_REFUSALS.cannotWrite && (await between(hana.id, `ac-${RUN}-dan`)).length === 0);
      // Kit blocks her: he is no longer on her list, so the mark she was sent is stale.
      await db.insert(schema.blocks).values({ blockerId: kit.id, blockedId: hana.id });
      const stale = await post(hana, "", { contact: entry(kit.name)?.key });
      check("a mark that has gone stale (he blocked her meanwhile) is refused; the conversation that is there stays readable", stale.status === 400 && sentence(stale) === MESSAGE_REFUSALS.cannotWrite && (await get(hana, `/${withKit}`)).status === 200);
      await setSwitches({ conversationsOff: true });
      const whileOff = ((await asApp("/api/app/contacts", { jar: hana.jar })).json as AppContacts).people;
      await setSwitches({ conversationsOff: false, appConversations: false });
      const whileAppsOff = ((await asApp("/api/app/contacts", { jar: hana.jar })).json as AppContacts).people;
      await setSwitches({ appConversations: true });
      check("with messages off for everyone, or off for the apps, the list offers no \"Write to\", and is otherwise the same list", whileOff.length > 0 && whileOff.every((one) => one.write === null) && whileAppsOff.every((one) => one.write === null) && JSON.stringify(whileAppsOff.map((one) => ({ ...one, write: null }))) === JSON.stringify(whileOff));
      check("no answer of this part holds her address", !answered.some((one) => one.text.includes(address)));
    }

    // ----------------------------------------------------------------------
    console.log("\n11b. Connect's own messages in the apps: only the kinds about a call (plans/142, rule D)");
    {
      const fromConnect = async (who: Person) => (await asApp("/api/app/messages", { jar: who.jar })).json as AppConnectMessages;
      const counted = async (who: Person) => (await get(who, "/count")).json as AppConversationCount;
      const entryOf = async (who: Person) => ((await get(who)).json as AppConversations).connect;
      const empty = await fromConnect(cory);
      check("someone with no message from Connect gets the sentence that says so, no number, and an entry without one", empty.title === `From ${APP_NAME}` && empty.list.length === 0 && typeof empty.none === "string" && empty.latest === null && (await counted(cory)).connect === 0 && JSON.stringify(await entryOf(cory)) === JSON.stringify({ label: `From ${APP_NAME}`, new: null, count: 0, name: APP_NAME, at: null, words: null }), JSON.stringify(empty));

      const proposalId = randomUUID();
      const at = (minutesAgo: number) => new Date(Date.now() - minutesAgo * MINUTE);
      const [no, proposed, money, kits] = await db
        .insert(schema.messages)
        .values([
          { userId: cory.id, subject: "Ines could not make Dec 22, 9:00 AM PST", body: "Ines could not make Dec 22, 9:00 AM PST. You are welcome to ask for another time.", path: null, key: `declined:${randomUUID()}:customer`, createdAt: at(30) },
          { userId: cory.id, subject: "Ines proposes another time for your 30-minute call", body: "Choose by Dec 20, 9:00 AM PST.", path: `/proposals/${proposalId}`, key: `proposal:${proposalId}:sent`, createdAt: at(20) },
          { userId: cory.id, subject: `About money ${RUN}`, body: `Money words ${RUN}.`, path: "/account", key: `takeback:appconv-${RUN}:host`, createdAt: at(10) },
          { userId: nina.id, subject: "Ines could not make Dec 23, 9:00 AM PST", body: "Ines could not make Dec 23, 9:00 AM PST.", path: null, key: `declined:${randomUUID()}:customer`, createdAt: at(5) },
        ])
        .returning({ id: schema.messages.id });
      const listed = await fromConnect(cory);
      check("the two about a call are listed, newest first, each marked New; the one about money is not", listed.list.map((one) => one.id).join() === [proposed.id, no.id].join() && listed.list.every((one) => one.new === "New") && listed.none === null && !JSON.stringify(listed).includes(RUN), JSON.stringify(listed.list.map((one) => one.subject)));
      check("a proposed time has a button to its screen; the \"no\" has none; nothing else travels with a message", JSON.stringify(listed.list[0].open) === JSON.stringify({ label: "Open", to: { kind: "proposal", id: proposalId } }) && listed.list[1].open === null && listed.list.every((one) => keysOf(one) === "at,id,new,open,subject,words"));
      check("the number counts those two, beside the conversations' own number, and the entry says \"2 new\"", (await counted(cory)).connect === 2 && (await entryOf(cory))?.new === "2 new" && (await entryOf(cory))?.count === 2);
      // (plans/202, part 2) As a line of the list: the moment and the subject of the newest message the apps show, never the newer one about money.
      const asLine = await entryOf(cory);
      check("as a line of the list, the entry carries the newest shown message's moment and subject, and nothing of the one about money", asLine?.name === APP_NAME && asLine.at === listed.list[0].at && asLine.words === listed.list[0].subject && !JSON.stringify(asLine).includes(RUN), JSON.stringify(asLine));

      const shown = (who: Person | null, body: unknown) => asApp("/api/app/messages/shown", { jar: who?.jar, body });
      const unread = async (ids: string[]) => (await db.select({ id: schema.messages.id }).from(schema.messages).where(and(inArray(schema.messages.id, ids), sql`${schema.messages.readAt} is null`))).length;
      const notHis = await shown(cory, { ids: [money.id, kits.id] });
      check("reporting the message about money, or someone else's message, as shown changes nothing", notHis.status === 200 && (await unread([money.id, kits.id, no.id, proposed.id])) === 4, `${notHis.status}`);
      check("a list that is no list of messages is refused, and so is anyone not signed in", (await shown(cory, { ids: [] })).status === 400 && (await shown(cory, { ids: ["x"] })).status === 400 && (await shown(cory, {})).status === 400 && (await shown(null, { ids: [no.id] })).status === 401 && (await unread([no.id])) === 1);
      const one = await shown(cory, { ids: [proposed.id] });
      check("reporting one as shown marks that one alone, and answers with both numbers as they now stand", one.status === 200 && keysOf(one.json) === "connect,count" && (one.json as AppConversationCount).connect === 1 && (await unread([proposed.id])) === 0 && (await unread([no.id, money.id])) === 2);
      const after = await fromConnect(cory);
      check("it stays on the list, without its New mark; the entry says \"1 new\"", after.list.length === 2 && after.list[0].new === null && after.list[1].new === "New" && (await entryOf(cory))?.new === "1 new");

      // The kinds are chosen before the latest fifty are taken: fifty newer messages about money push nothing out.
      await db.insert(schema.messages).values(Array.from({ length: 50 }, (_, index) => ({ userId: cory.id, subject: `About money ${RUN}`, body: `Money words ${RUN}.`, path: "/account", key: `takeback:appconv-${RUN}-${index}:host` })));
      const crowded = await fromConnect(cory);
      check("fifty newer messages about money push none of them off the list", crowded.list.map((one) => one.id).join() === [proposed.id, no.id].join() && crowded.latest === null && (await counted(cory)).connect === 1);
      check("someone else's list holds only their own", (await fromConnect(nina)).list.map((one) => one.id).join() === kits.id);

      // Fifty newer ones about a call, read already: the older unread one is no longer listed, and no longer counted.
      const newer = await db.insert(schema.messages).values(Array.from({ length: 50 }, () => ({ userId: cory.id, subject: "A call moved", body: "A call moved.", path: null, key: `proposal:${randomUUID()}:moved:customer`, readAt: new Date() }))).returning({ id: schema.messages.id });
      const full = await fromConnect(cory);
      check("past the latest fifty an unread message is not listed and not counted, so no number stays that cannot be cleared", full.list.length === 50 && !full.list.some((one) => one.id === no.id) && typeof full.latest === "string" && (await counted(cory)).connect === 0 && (await entryOf(cory))?.new === null);
      await db.delete(schema.messages).where(inArray(schema.messages.id, newer.map((one) => one.id)));

      await setSwitches({ appConversations: false });
      const off = await asApp("/api/app/messages", { jar: cory.jar });
      const offShown = await shown(cory, { ids: [no.id] });
      await setSwitches({ appConversations: true });
      check("with messages off for the apps both addresses are refused, and nothing is marked", refusal(off) === "switched_off" && refusal(offShown) === "switched_off" && (await unread([no.id])) === 1);
      // Cory's are taken away again: part 12 reads his numbers before and after a notice about a contribution.
      await db.delete(schema.messages).where(or(inArray(schema.messages.id, [no.id, proposed.id, kits.id]), like(schema.messages.key, `takeback:appconv-${RUN}%`)));
    }

    // ----------------------------------------------------------------------
    console.log("\n12. The rule of the apps: nothing about a project, a contribution, a diary or a tip");
    {
      // The same people and the same messages, read before and after Cory gets an unread notice from Connect about a
      // contribution, contributes to Ines's project, and gives her a tip. Everything those need (the call the tip
      // is for, her project) is made BEFORE the first reading, so that nothing but the three is new between the two.
      const projectName = `Garden Diary ${RUN}`;
      const tippedCall = await talked(ines.id, cory.id);
      const [project] = await db.insert(schema.projects).values({ hostId: ines.id, name: projectName, startedAt: new Date(Date.now() - 20 * DAY) }).returning({ id: schema.projects.id });
      const read = async () => ({ list: await listOf(cory), count: await countOf(cory), connect: JSON.stringify([(await get(cory, "/count")).json, (await asApp("/api/app/messages", { jar: cory.jar })).json]), one: await pageOf(cory, cInside), web: await topBarCount(cory.id) });
      const beforeNotice = await read();
      await db.insert(schema.messages).values({ userId: cory.id, subject: `Your contribution to ${projectName}`, body: `Your monthly contribution of $5.00 to the project ${projectName} could not be taken.`, path: "/account", key: `appconv-${RUN}-notice` });
      await db.insert(schema.contributions).values({ projectId: project.id, hostId: ines.id, contributorId: cory.id, kind: "once", amountCents: 500, status: "running", requestKey: `appconv-${RUN}-once` });
      await db.insert(schema.contributions).values({ callId: tippedCall.callId, hostId: ines.id, contributorId: cory.id, kind: "tip", amountCents: 530, tipCents: 500, status: "running", requestKey: `appconv-${RUN}-tip` });
      const afterNotice = await read();
      check("the website's number for Cory went up by one: the notice from Connect counts there", afterNotice.web === beforeNotice.web + 1);
      check("the app's number did not move, and the list and the time of each latest message are the same", afterNotice.count === beforeNotice.count && afterNotice.connect === beforeNotice.connect && JSON.stringify(afterNotice.list) === JSON.stringify(beforeNotice.list));
      check("one conversation is the same too", JSON.stringify(afterNotice.one) === JSON.stringify(beforeNotice.one));

      // Every answer of the run, refusals too. Only what people wrote themselves is taken out (each message's own
      // words): everything else is what Connect says, the fields beside a message and the sentence of a refusal included.
      const said = answered.map((one) => {
        const json = one.json as { messages?: unknown } | null;
        const messagesOf = json && Array.isArray(json.messages) ? (json.messages as Array<Record<string, unknown>>) : null;
        return JSON.stringify(messagesOf ? { ...json, messages: messagesOf.map((message) => ({ ...message, words: "" })) } : json);
      });
      const all = said.join("\n");
      const refused = answered.filter((one) => one.status !== 200);
      check(`the ${answered.length} answers that are read hold refusals too, each with its sentence`, refused.length > 20 && refused.every((one) => typeof (one.json as Refusal | null)?.error?.message === "string") && answered.some((one) => one.status === 200 && Array.isArray((one.json as { messages?: unknown[] } | null)?.messages) && ((one.json as { messages: unknown[] }).messages.length > 1)));
      const people = await db.select({ id: schema.user.id, email: schema.user.email, name: schema.user.name }).from(schema.user).where(inArray(schema.user.id, made));
      check("no answer holds the id or the email address of a person, also not one saved as a name", people.every((one) => !all.includes(one.id) && !all.includes(one.email)) && !all.includes("@example.test"));
      check("none holds the rules' own name for a refusal, or one of the facts the rules decide by", !/"(book_again|not_taking|you_blocked|you_muted|page_not_public|verdict|facts|shownRefusal|bookHref|bookWay|hostShownNumber|customerShownNumber|senderId|sendKey)"/.test(all) && !/book_again|not_taking|you_muted|page_not_public/.test(all));
      const good = sends.filter((one) => one.reply.status === 200);
      check(`each of the ${good.length} messages that went through was answered with the very key of its own request, and with no other`, good.length > 5 && good.every((one) => (one.reply.json as AppMessageSent).key === one.key && keysOf(one.reply.json) === "key,number,sent"));
      const keysSent = (await db.select({ key: messages.sendKey }).from(messages).where(inArray(messages.senderId, made))).map((one) => one.key);
      const notSends = answered.filter((one) => !(one.path.endsWith("/send") && one.status === 200)).map((one) => one.text).join("\n");
      check("no other answer holds a message's once-only key: not a reading, and not a refused Send", keysSent.length > 0 && keysSent.every((key) => !notSends.includes(key)));
      check("nothing Connect itself says in them is about a project, a contribution, a diary or a tip", !/project|contribut|diary|\btips?\b/i.test(all) && !all.includes(projectName));
    }
  } finally {
    await switchesBack();
    // Also a sign-up whose person was never written down here, because its confirmation failed.
    for (const row of await db.select({ id: schema.user.id }).from(schema.user).where(like(schema.user.email, `appconv-${RUN}-%`))) if (!made.includes(row.id)) made.push(row.id);
    const ids = made.length ? made : ["-"];
    const quietly = async (step: PromiseLike<unknown>) => {
      try {
        await step;
      } catch (error) {
        console.log(`   (clean-up: ${error instanceof Error ? error.message.slice(0, 160) : "a step failed"})`);
      }
    };
    const theirCalls = (await db.select({ id: schema.calls.id }).from(schema.calls).where(or(inArray(schema.calls.hostId, ids), inArray(schema.calls.customerId, ids)))).map((row) => row.id);
    const callIds = [...new Set([...calls, ...theirCalls])];
    const noCalls = callIds.length ? callIds : [randomUUID()];
    const mine = (await db.select({ id: conversations.id }).from(conversations).where(or(inArray(conversations.hostId, ids), inArray(conversations.customerId, ids)))).map((row) => row.id);
    const myReports = (await db.select({ id: schema.reports.id }).from(schema.reports).where(or(inArray(schema.reports.reporterId, ids), inArray(schema.reports.reportedId, ids)))).map((row) => row.id);
    const memberships = (await db.select({ id: schema.memberships.id }).from(schema.memberships).where(or(inArray(schema.memberships.hostId, ids), inArray(schema.memberships.customerId, ids)))).map((row) => row.id);
    if (myReports.length) await quietly(db.delete(schema.reportConversations).where(inArray(schema.reportConversations.reportId, myReports)));
    await quietly(db.delete(schema.adminActions).where(or(inArray(schema.adminActions.adminId, ids), inArray(schema.adminActions.targetUserId, ids))));
    if (myReports.length) await quietly(db.delete(schema.reports).where(inArray(schema.reports.id, myReports)));
    if (mine.length) await quietly(db.delete(messages).where(inArray(messages.conversationId, mine)));
    if (mine.length) await quietly(db.delete(conversations).where(inArray(conversations.id, mine)));
    await quietly(db.delete(schema.contributions).where(or(inArray(schema.contributions.hostId, ids), inArray(schema.contributions.contributorId, ids))));
    await quietly(db.delete(schema.projects).where(inArray(schema.projects.hostId, ids)));
    if (memberships.length) {
      await quietly(db.update(schema.memberships).set({ currentMonthId: null, agreementId: null }).where(inArray(schema.memberships.id, memberships)));
      await quietly(db.delete(schema.membershipMonths).where(inArray(schema.membershipMonths.membershipId, memberships)));
      await quietly(db.delete(schema.membershipAgreements).where(inArray(schema.membershipAgreements.membershipId, memberships)));
      await quietly(db.delete(schema.memberships).where(inArray(schema.memberships.id, memberships)));
    }
    await quietly(db.delete(schema.attendanceEvents).where(inArray(schema.attendanceEvents.callId, noCalls)));
    const bookings = (await db.select({ id: schema.bookings.id }).from(schema.bookings).where(or(inArray(schema.bookings.hostId, ids), inArray(schema.bookings.customerId, ids)))).map((row) => row.id);
    if (bookings.length) await quietly(db.delete(schema.busyEntries).where(inArray(schema.busyEntries.bookingId, bookings)));
    await quietly(db.delete(schema.bookings).where(or(inArray(schema.bookings.hostId, ids), inArray(schema.bookings.customerId, ids))));
    await quietly(db.delete(schema.follows).where(or(inArray(schema.follows.followerId, ids), inArray(schema.follows.hostId, ids))));
    await quietly(db.delete(schema.blocks).where(or(inArray(schema.blocks.blockerId, ids), inArray(schema.blocks.blockedId, ids))));
    await quietly(db.delete(schema.payments).where(inArray(schema.payments.callId, noCalls)));
    await quietly(db.delete(schema.calls).where(inArray(schema.calls.id, noCalls)));
    await quietly(db.delete(schema.messages).where(inArray(schema.messages.userId, ids)));
    await quietly(db.delete(schema.weeklyHours).where(inArray(schema.weeklyHours.hostId, ids)));
    await quietly(db.delete(schema.hostCalendars).where(inArray(schema.hostCalendars.userId, ids)));
    await quietly(db.delete(schema.hostSettings).where(inArray(schema.hostSettings.userId, ids)));
    // (Before the people themselves: a photo holds on to its owner.)
    await quietly(db.delete(schema.hostPhotos).where(inArray(schema.hostPhotos.userId, ids)));
    await quietly(db.delete(schema.hostProfiles).where(inArray(schema.hostProfiles.userId, ids)));
    await quietly(db.delete(schema.emailOutbox).where(like(schema.emailOutbox.to, `appconv-${RUN}-%`)));
    await quietly(db.delete(schema.session).where(inArray(schema.session.userId, ids)));
    await quietly(db.delete(schema.account).where(inArray(schema.account.userId, ids)));
    await quietly(db.delete(schema.user).where(inArray(schema.user.id, ids)));
    await db.delete(schema.rateLimit);
  }

  console.log(failures === 0 ? "\nAll checks passed." : `\n${failures} check(s) FAILED.`);
  process.exit(failures === 0 ? 0 : 1);
}

main().catch((error) => {
  // Only the error's own words: an error from the database can carry the values of a statement, which here are messages.
  console.error(error instanceof Error ? `${error.name}: ${error.message}` : "The script stopped on something that is not an error.");
  process.exit(1);
});
