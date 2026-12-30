/**
 * Testing tool: asks the app running on this computer for the home page the way the phone app
 * does, and checks it (plans/45-phone-apps/04-the-home-page.md): as someone new, as a customer,
 * as a host, and as someone who is both; the nine rules the home page's builders left for a phone
 * version, each by name; that nothing of a diary or a project is in the answer; the four steps of
 * "Suggested hosts"; and photos, for those who may see them and those who may not.
 *
 * And the home page in order (plans/69-home-page-in-order.md, part 5): the same person gets the same
 * urgent call, requests and calendar on the website and in the app; the member-time line follows the
 * apps' switch; the app's home says nothing about rating, and its past calls show a person's own
 * stars. For these it switches projects and memberships on for its own hosts only, moves the apps'
 * switch for memberships, and puts all three back.
 *
 * And a host's dated notes and kept times in the app (plans/69, part 6): a note written in the app
 * shows on the website's calendar and the other way round; nobody but its host is ever sent one, and
 * no email, message or notification carries one; every refusal is the website's own sentence; a
 * paused host can write one; her open kept times are on the app's calendar as on the website's.
 *
 * And the home rows that say what they are (plans/143-home-rows-say-what-they-are.md, part 2): a move
 * of a booked call is on its call for both people and in neither box of requests, also on a later
 * call; times a host proposed carry the time that was asked for; a waiting request reads "Pending",
 * opens, and is cancelled from its own screen; "Requests for me" is sent the very groups of the
 * host's list of requests.
 *
 * It empties the table of attempt limits as it goes, so it only runs against a database made for
 * checking (its name must end in "_check"), never the one other work shares. It removes what it
 * made.
 *
 * Usage: DATABASE_URL=…/something_check npx tsx scripts/app-home-check.ts [--app=http://localhost:3000]
 * (the app must be running against the same database)
 */
import { config } from "dotenv";
config({ path: ".env.local", quiet: true });

import { randomBytes, randomUUID } from "node:crypto";
import http from "node:http";
import { and, desc, eq, inArray, like, or, sql } from "drizzle-orm";
import { APP_ORIGIN } from "../src/lib/auth-rules";
import { APP_HEADER, SIGN_IN_HEADER } from "../src/lib/app-door/rules";
import { SUGGESTIONS_ON } from "../src/lib/suggestions/rules";
import type { AppBooking, AppCalls, AppContacts, AppHome, AppRequests, AppResults, Refusal } from "../src/lib/app-door/types";
import { TERMS_VERSION } from "../src/lib/terms";
import { requireLocalDatabase } from "./local-only";
import { APP_NAME } from "../src/lib/home/app-name";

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
type Reply = { status: number; json: unknown; text: string; bytes: Buffer; headers: http.IncomingHttpHeaders };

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
        const bytes = Buffer.concat(chunks);
        const text = bytes.toString("utf8");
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
        resolve({ status: response.statusCode ?? 0, json, text, bytes, headers: response.headers });
      });
    });
    request.on("error", reject);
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
const refusal = (reply: Reply) => (reply.json as Refusal | null)?.error?.code ?? `no code, status ${reply.status}`;
const unescape = (text: string) => text.replace(/&amp;/g, "&").replace(/&quot;/g, '"').replace(/&#x27;/g, "'").replace(/&lt;/g, "<").replace(/&gt;/g, ">");
/** A page of the website without its scripts (the data the browser part is given is in there a second time), and what a person reads on it. */
const markup = (html: string) => html.replace(/<script[\s\S]*?<\/script>/g, " ");
const words = (html: string) => unescape(markup(html).replace(/<!--[\s\S]*?-->/g, "").replace(/<[^>]+>/g, " ")).replace(/\s+/g, " ");
/** What the website's home page hands its calendar: the calls, the times asked for, and the person's own requests (as scripts/home-check.ts reads it). */
type Handed = { calls: Array<{ id: string }>; asks: unknown[]; own: unknown[]; notes?: Array<{ id: string; day: string; name: string; text: string }>; kept?: Array<{ id: string; name: string; startsAt: string; endsAt: string }> };
function handedTo(raw: string): Handed | null {
  const data = [...raw.matchAll(/self\.__next_f\.push\(\[1,("(?:[^"\\]|\\.)*")\]\)/g)].map((piece) => JSON.parse(piece[1]) as string).join("");
  // The calendar is handed its words first since plans/171, piece 2d (`"said":{…}`), then the calls.
  const calls = data.indexOf('"calls":[');
  const from = calls < 0 ? -1 : data[calls - 1] === "{" ? calls - 1 : data.lastIndexOf('{"said":{', calls);
  if (from < 0) return null;
  let depth = 0;
  let inWords = false;
  for (let at = from; at < data.length; at++) {
    const letter = data[at];
    if (inWords) {
      if (letter === "\\") at++;
      else if (letter === '"') inWords = false;
    } else if (letter === '"') inWords = true;
    else if (letter === "{" || letter === "[") depth++;
    else if ((letter === "}" || letter === "]") && --depth === 0) return JSON.parse(data.slice(from, at + 1)) as Handed;
  }
  return null;
}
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
/** The day, as the calendar names it, so many days from now on the world's clock. */
const dayFromNow = (days: number) => new Date(Date.now() + days * DAY).toISOString().slice(0, 10);

async function main() {
  requireLocalDatabase();
  const setting = new URL(process.env.DATABASE_URL ?? "");
  for (const override of ["database", "dbname", "host", "hostaddr", "port", "service"]) {
    if (setting.searchParams.has(override)) throw new Error(`DATABASE_URL must name its database in the address itself, not with "?${override}=".`);
  }
  const { db, schema } = await import("../src/db");
  const { setSwitches, switches } = await import("../src/lib/safety/switches");
  const [{ name: database }] = (await db.execute(sql`select current_database() as name`)) as unknown as { name: string }[];
  if (!database.endsWith("_check")) throw new Error(`This script empties the attempt limits, so it only runs against a database made for checking (a name ending in "_check"), not "${database}".`);
  const up = await asBrowser("/login").catch(() => null);
  if (!up || up.status !== 200) throw new Error(`The app is not running at ${BASE}. Start it first.`);
  await db.delete(schema.rateLimit);

  const now = new Date();
  const made: string[] = [];
  const calls: string[] = [];
  const projects: string[] = [];
  /** Made-up phones of this run (scripts/phone-probe.ts): taken away at the end, whatever happened. */
  const probes: Array<{ remove: () => Promise<void> }> = [];
  // The switches this script moves (projects and memberships for its own hosts, the apps' switch for memberships), as
  // it found them: put back at the end. Off keeps the founder's old lists of named hosts; they are only carried along
  // where a switch already stood at "named", so from Off nobody else's project or membership is opened.
  const switchBefore = await switches();
  const home = async (jar: Jar, day?: string) => {
    const reply = await asApp(`/api/app/home${day ? `?day=${day}` : ""}`, { jar });
    return { reply, body: reply.status === 200 ? (reply.json as AppHome) : null };
  };
  /** The same person in a browser on the website: signed in the website's way, with a cookie of its own. */
  async function inBrowser(who: { email: string; password: string }) {
    const jar: Jar = new Map();
    // (The website allows only a few sign-ins in a short while; this script makes many.)
    await db.delete(schema.rateLimit);
    const signIn = await asBrowser("/api/auth/sign-in/email", { body: { email: who.email, password: who.password }, jar });
    if (signIn.status !== 200) throw new Error(`Could not sign in ${who.email} the website's way: ${signIn.status}`);
    return async (path: string) => {
      const reply = await asBrowser(path, { jar });
      return { status: reply.status, text: reply.text, html: markup(reply.text), words: words(reply.text), handed: handedTo(reply.text) };
    };
  }
  /** Moves a call, with its 30 minutes, to start so many minutes from now. */
  async function moveTo(callId: string, startsInMinutes: number) {
    const startsAt = new Date(Math.floor((Date.now() + startsInMinutes * MINUTE) / 1000) * 1000);
    const endsAt = new Date(startsAt.getTime() + 30 * MINUTE);
    await db.update(schema.calls).set({ startsAt, endsAt, closedAt: endsAt.getTime() < Date.now() ? new Date(endsAt.getTime() + 1000) : null }).where(eq(schema.calls.id, callId));
  }

  /** Signs up the app's way, confirms the email in a browser, finishes "18 and terms" (pretended), and signs in the app's way. */
  async function newPerson(name: string) {
    const person = { name: `Home ${name} ${RUN}`, email: `apphome-${RUN}-${name}@example.test`, password: randomBytes(12).toString("base64url"), jar: new Map() as Jar };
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
    return { ...person, id: row.id };
  }
  /** A person who never signs in here, written straight to the database. */
  async function person(name: string) {
    const id = `ah-${RUN}-${name}`;
    const email = `apphome-${RUN}-${name}@example.test`;
    await db.insert(schema.user).values({ id, name: `Account ${name} ${RUN}`, email, emailVerified: true, adultConfirmedAt: now, termsAcceptedAt: now, termsVersion: TERMS_VERSION, timeZone: "America/New_York" });
    made.push(id);
    return { id, name: `Account ${name} ${RUN}`, email };
  }
  /** Makes someone a host whose page is open to everyone. */
  async function asHost<T extends { id: string }>(who: T, name: string, displayName: string) {
    const handle = `ah${RUN}${name}`.toLowerCase();
    await db.insert(schema.hostProfiles).values({ userId: who.id, handle, handleKey: handle, displayName, pricePer15Cents: 0, status: "approved", usConfirmedAt: now });
    return { ...who, handle, displayName };
  }
  /** A host who can be asked for a call right now: free calls, a calendar open all week, "Available now" on. */
  async function goOnline(hostId: string) {
    await db.insert(schema.hostCalendars).values({ userId: hostId, timeZone: "America/New_York", lengths: "15,30", noticeHours: 24, noticeMinutes: 1440, horizonWeeks: 2, breakMinutes: 5 });
    await db.insert(schema.weeklyHours).values([1, 2, 3, 4, 5, 6, 7].map((weekday) => ({ hostId, weekday, startMinute: 0, endMinute: 1440 })));
    const at = new Date();
    await db.update(schema.hostCalendars).set({ availableUntil: new Date(at.getTime() + 60 * MINUTE), availableSeenAt: at }).where(eq(schema.hostCalendars.userId, hostId));
  }
  /** A call of 30 minutes that starts so many minutes from now (a negative number: it started that long ago), with the request it came from. */
  async function call(input: { hostId: string; customerId: string; startsInMinutes: number; words?: string }) {
    const startsAt = new Date(Math.floor((Date.now() + input.startsInMinutes * MINUTE) / 1000) * 1000);
    const endsAt = new Date(startsAt.getTime() + 30 * MINUTE);
    const [row] = await db
      .insert(schema.calls)
      .values({ hostId: input.hostId, customerId: input.customerId, startsAt, endsAt, roomName: `apphome-${randomUUID()}`, closedAt: endsAt.getTime() < Date.now() ? new Date(endsAt.getTime() + 1000) : null })
      .returning();
    calls.push(row.id);
    await db.insert(schema.bookings).values({ hostId: row.hostId, customerId: row.customerId, startsAt, endsAt, lengthMinutes: 30, breakMinutes: 5, pricePer15Cents: 0, totalCents: 0, freeCancelMinutes: 0, note: input.words ?? "", stage: "accepted", requestKey: randomUUID(), source: "customer", requestedAt: now, decidedAt: now, callId: row.id });
    return row;
  }
  /** A request that waits for the host's answer. */
  async function waitingRequest(hostId: string, customerId: string, startsInMinutes: number, words: string) {
    const startsAt = new Date(Math.floor((Date.now() + startsInMinutes * MINUTE) / 1000) * 1000);
    const [row] = await db
      .insert(schema.bookings)
      .values({ hostId, customerId, startsAt, endsAt: new Date(startsAt.getTime() + 30 * MINUTE), lengthMinutes: 30, breakMinutes: 5, pricePer15Cents: 0, totalCents: 0, freeCancelMinutes: 0, note: words, stage: "waiting", requestKey: randomUUID(), requestedAt: now, respondBy: new Date(Date.now() + 2 * 60 * MINUTE) })
      .returning();
    return row;
  }
  const photoOf = async (userId: string) =>
    (await db.insert(schema.hostPhotos).values({ userId, network: "upload", width: 8, height: 8, byteLength: 5, sha256: randomUUID(), bytes: Buffer.from("photo"), takenAt: now, checkedBy: "apphomecheck", rulesVersion: "apphomecheck" }).returning({ id: schema.hostPhotos.id }))[0].id;

  try {
    // ----------------------------------------------------------------------
    console.log("\n1. Who may ask, and someone new");
    const cust = await newPerson("cust");
    {
      check("nobody signed in is refused", refusal(await asApp("/api/app/home")) === "not_signed_in");
      check("a browser is refused, signed in or not", refusal(await asBrowser("/api/app/home", { jar: cust.jar })) === "not_the_app");
      const { reply, body } = await home(cust.jar);
      check("a new person gets a home page with their first name", reply.status === 200 && body?.firstName === "Home", `${reply.status}`);
      check("it may not be kept by anything on the way", String(reply.headers["cache-control"]).includes("no-store"));
      check("nothing yet: no call, and no line for someone new", body?.next === null && body.noCall === null);
      check("nothing of what they do not have", body?.calls.length === 0 && body.calendar.shown === false && body.calendar.own.length === 0 && body.hosting === null && body.toAnswer.count === 0 && body.memberTime.length === 0 && body.followed.total === 0);
      check("the last line offers to take calls", body?.takeCalls === true);
      // (The heading of the member-time box is not sent while memberships are switched off for the apps, as no line is.)
      const memberTitle = switchBefore.memberships === "off" || switchBefore.appMemberships === "off" ? "" : "memberTimeTitle,";
      check(
        "the answer has exactly the parts the app knows",
        Object.keys(body ?? {}).sort().join(",") === `autoRefunds,calendar,calls,checkIns,dispute,feed,firstName,followUp,followUpRow,followed,hosting,lately,memberTime,${memberTitle}next,noCall,nowForYou,ownRequests,refreshSeconds,refundRequests,reminders,roomBack,serverNow,setAside,suggested,takeCalls,toAnswer,upcoming` && Object.keys(body?.calendar ?? {}).sort().join(",") === "allTimeCents,asks,cut,day,kept,most,notes,own,remind,reminders,shown" && body?.dispute === null,
        Object.keys(body ?? {}).sort().join(","),
      );
      // Someone who has not done "18 and terms" is sent to that step.
      await db.update(schema.user).set({ termsVersion: "older" }).where(eq(schema.user.id, cust.id));
      check("someone with '18 and terms' still to do is refused with that", refusal(await asApp("/api/app/home", { jar: cust.jar })) === "welcome_needed");
      await db.update(schema.user).set({ termsVersion: TERMS_VERSION }).where(eq(schema.user.id, cust.id));
    }

    // ----------------------------------------------------------------------
    console.log("\n2. A customer: a call booked, a request, a followed host");
    const hostA = await asHost(await person("hosta"), "hosta", `Host A ${RUN}`);
    const hostB = await asHost(await person("hostb"), "hostb", `Host B ${RUN}`);
    await goOnline(hostB.id);
    const hostAPhoto = await photoOf(hostA.id);
    const booked = await call({ hostId: hostA.id, customerId: cust.id, startsInMinutes: 30, words: "About my channel" });
    await db.insert(schema.payments).values({ callId: booked.id, coversFrom: booked.startsAt, coversUntil: booked.endsAt, pricePer15Cents: 2000, bookedCents: 4000, feePercentBps: 490, feeFixedCents: 30, feeForeignCardBps: 150 });
    const asked = await waitingRequest(hostB.id, cust.id, 3 * 24 * 60, "Could we talk?");
    await db.insert(schema.follows).values([hostA, hostB].map((h) => ({ followerId: cust.id, hostId: h.id, how: "self" })));
    {
      const { body } = await home(cust.jar);
      const one = body?.calls.find((c) => c.id === booked.id);
      check("the call is there, by the host's name on her page, as a call they booked", one?.name === hostA.displayName && one.hosting === false && one.finished === false && one.minutes === 30);
      check("with the host's photo, by its id", one?.photoId === hostAPhoto);
      check("it is the next call, with when its room opens; half an hour away it is not urgent, so the app shows no card; and no welcome line", body?.next?.id === booked.id && typeof body.next.opensAt === "string" && body.next.urgent === false && Object.keys(body.next).sort().join(",") === "id,notPaid,opensAt,urgent" && body.noCall === null, JSON.stringify(body?.next));
      check("rule 1: nothing about a customer on a call they booked", one !== undefined && !("about" in one));
      check("rule 3: a call they booked says what they pay, never what a host earned", one?.payment === "$40.00, not held yet" && !("earned" in one) && !("moneyOpen" in one), one?.payment);
      check("the calendar is shown, for today", body?.calendar.shown === true && body.calendar.day === null && body.calendar.cut === false);
      // The line over the calendar (plans/95-calendar-week-line.md): what is still to come is for the host of a call only.
      check("nothing scheduled on a call they booked, and an all-time total of nothing: they hosted no call", one !== undefined && !("scheduled" in one) && body?.calendar.allTimeCents === 0, `${body?.calendar.allTimeCents}`);
      const mine = body?.calendar.own.find((r) => r.id === asked.id);
      check("their own request is in the calendar: the host's name as on her page, the time, how it stands, and nothing else", mine?.name === hostB.displayName && mine.words === "waiting for the host's answer" && mine.startsAt === asked.startsAt.toISOString() && mine.endsAt === asked.endsAt.toISOString() && Object.keys(mine).sort().join(",") === "endsAt,id,name,standing,startsAt,words" && (mine as { standing?: string }).standing === "waiting", JSON.stringify(mine ?? null));
      // "Upcoming calls" and "My requests" (plans/141, part 3), field by field.
      const coming = body?.upcoming?.calls.find((c) => c.id === booked.id);
      check("\"Upcoming calls\" has the call: the host's name, her photo, the start, the length, not hosted, no move waiting, and nothing else", body?.upcoming?.title === "Upcoming calls" && body.upcoming.more === null && coming?.name === hostA.displayName && coming.startsAt === booked.startsAt.toISOString() && coming.photoId === hostAPhoto && coming.minutes === 30 && coming.hosting === false && coming.move === null && Object.keys(coming).sort().join(",") === "hosting,id,minutes,move,name,photoId,startsAt", JSON.stringify(body?.upcoming ?? null));
      const row = body?.ownRequests?.rows.find((r) => r.id === asked.id);
      {
        // The host's photo beside her name (the founder, 23 December 2026): the row carries it by its id, as a call of "Upcoming calls" does; before she has one, null.
        const hostBPhoto = await photoOf(hostB.id);
        const withPhoto = (await home(cust.jar)).body?.ownRequests?.rows.find((r) => r.id === asked.id);
        check("\"My requests\" carries the host's photo for the row, and none while she has no photo", row?.photoId === null && withPhoto?.photoId === hostBPhoto, JSON.stringify([row?.photoId, withPhoto?.photoId]));
        await db.delete(schema.hostPhotos).where(eq(schema.hostPhotos.id, hostBPhoto));
      }
      // plans/143, rules C1 and C2: "Pending" after its time, and "Open" where "Cancel request" stood. ("Cancel request" is still sent: an app built before the plan draws it.)
      check("\"My requests\" has the request that waits: \"Pending\" and \"Open\", no other line, not a call now; and still \"Cancel request\" with a question that names the host and says it is free, for an app built before", body?.ownRequests?.title === "My requests" && row?.name === hostB.displayName && row.pending === "Pending" && row.open === "Open" && row.line === null && row.now === false && row.card === null && row.finish === null && row.cancel?.label === "Cancel request" && row.cancel.title === "Cancel this request?" && row.cancel.words === `Are you sure you want to cancel this request with ${hostB.displayName}? Cancelling this request is free.` && row.cancel.no === "Keep it" && Object.keys(row).sort().join(",") === "cancel,card,finish,id,line,name,now,open,pending,photoId,startsAt", JSON.stringify(row ?? null));
      check("nothing has ended with a \"no\"", body?.ownRequests?.ended.length === 0);
      // plans/143, rule C1: what "Open" shows, which rows have no "Open", and cancelling from the request's own screen.
      {
        const pageOf = async (id: string, jar: Jar) => {
          const reply = await asApp(`/api/app/bookings/${id}`, { jar });
          return reply.status === 200 ? (reply.json as AppBooking) : null;
        };
        const rowOf = async (id: string) => (await home(cust.jar)).body?.ownRequests?.rows.find((r) => r.id === id);
        const sameWords = (a: object | null | undefined, b: object | null | undefined) => a != null && b != null && JSON.stringify(Object.entries(a).sort()) === JSON.stringify(Object.entries(b).sort());
        const shown = await pageOf(asked.id, cust.jar);
        check("the request's own screen is sent what \"Open\" shows: \"Pending\", and \"Cancel request\" with the home screen's own question, which names the host and says that cancelling is free", shown?.opened?.pending === "Pending" && shown.opened.cancel.label === "Cancel request" && shown.opened.cancel.words.includes(hostB.displayName) && shown.opened.cancel.words.includes("Cancelling this request is free") && sameWords(shown.opened.cancel, row?.cancel) && Object.keys(shown.opened).sort().join(",") === "cancel,pending", JSON.stringify(shown?.opened ?? null));
        check("with who, when, how long and the price beside it, and it still leads on as before for an app that was not told \"Open\": the request waits, with its old way to take it back", shown?.title === `Call request to ${hostB.displayName}` && shown.hostCard?.name === hostB.displayName && shown.startsAt === asked.startsAt.toISOString() && shown.minutes === 30 && typeof shown.price.words === "string" && shown.stage === "waiting" && shown.takeBack === "Cancel request", JSON.stringify({ title: shown?.title, price: shown?.price, stage: shown?.stage }));
        // A call asked for right now keeps "Cancel request" in its row: no "Pending", no "Open", and nothing to open.
        const [rightNow] = await db
          .insert(schema.bookings)
          .values({ hostId: hostB.id, customerId: cust.id, startsAt: new Date(Date.now() + 3 * MINUTE), endsAt: new Date(Date.now() + 33 * MINUTE), lengthMinutes: 30, breakMinutes: 5, pricePer15Cents: 0, totalCents: 0, freeCancelMinutes: 0, note: "", stage: "waiting", source: "now", requestKey: randomUUID(), requestedAt: new Date(), respondBy: new Date(Date.now() + 2 * MINUTE) })
          .returning();
        const nowRow = await rowOf(rightNow.id);
        const nowPage = await pageOf(rightNow.id, cust.jar);
        check("a call asked for right now keeps \"Cancel request\" in its row, with no \"Pending\" and no \"Open\"; its screen has the countdown and nothing to open", nowRow?.now === true && nowRow.cancel?.label === "Cancel request" && nowRow.pending === null && nowRow.open === null && nowPage?.opened === null && nowPage.countdown !== null, JSON.stringify(nowRow ?? null));
        await db.delete(schema.bookings).where(eq(schema.bookings.id, rightNow.id));
        // A request whose details are held back (the host's account is paused, written straight into the database) keeps the row it had.
        try {
          await db.update(schema.user).set({ pausedAt: new Date() }).where(eq(schema.user.id, hostB.id));
          const held = await rowOf(asked.id);
          const heldPage = await pageOf(asked.id, cust.jar);
          check("a request whose details are held back keeps its row: \"Cancel request\", no \"Pending\", no \"Open\"; and its screen names nobody and has nothing to open", held?.cancel?.label === "Cancel request" && held.pending === null && held.open === null && heldPage?.opened === null && heldPage.stageWords === "This request is no longer available." && heldPage.hostCard === null, JSON.stringify(held ?? null));
        } finally {
          await db.update(schema.user).set({ pausedAt: null }).where(eq(schema.user.id, hostB.id));
        }
        check("(with the pause lifted, \"Pending\" and \"Open\" are back)", (await rowOf(asked.id))?.open === "Open");
        // Cancelling, as the request's own screen does it: the step answers with the sentence the home screen then says.
        const toCancel = await waitingRequest(hostB.id, cust.id, 4 * 24 * 60, "");
        check("(a second request waits, with \"Open\")", (await rowOf(toCancel.id))?.open === "Open");
        const cancelled = await asApp(`/api/app/bookings/${toCancel.id}/take-back`, { body: {}, jar: cust.jar });
        const afterCancel = cancelled.status === 200 ? (cancelled.json as AppBooking) : null;
        const rowsAfter = (await home(cust.jar)).body?.ownRequests;
        check("cancelling from the request's own screen works: the home screen's sentence comes back, the request no longer waits and has nothing to open", afterCancel?.notice === "Your request was cancelled. Nothing was held or charged." && afterCancel.stage === "taken_back" && afterCancel.opened === null && afterCancel.takeBack === null, `${cancelled.status} ${cancelled.text.slice(0, 160)}`);
        check("and on the home screen it is gone, from the rows and from the ones that got a \"no\"; the other request still waits", rowsAfter !== undefined && !rowsAfter.rows.some((r) => r.id === toCancel.id) && !rowsAfter.ended.some((r) => r.id === toCancel.id) && rowsAfter.rows.some((r) => r.id === asked.id), JSON.stringify(rowsAfter?.rows.map((r) => r.id.slice(0, 4))));
        check("cancelling it a second time is refused in one sentence", refusal(await asApp(`/api/app/bookings/${toCancel.id}/take-back`, { body: {}, jar: cust.jar })) === "not_valid");
        await db.delete(schema.bookings).where(eq(schema.bookings.id, toCancel.id));
      }
      check("the hosts they follow, the one who is available first", body?.followed.total === 2 && body.followed.hosts[0]?.name === hostB.displayName && body.followed.hosts[0].available === true && body.followed.hosts[1]?.available === false);
      check("a followed host is a name, a page, 'available', a photo and her week, and nothing else", body?.followed.hosts.every((h) => Object.keys(h).sort().join(",") === "available,handle,name,photoId,week") === true);
      // The week bars (plans/154): none for a host who is available now, none for one with no hours; seven days for one with times to book.
      check("no week for the host who is available now, and none for the one with no hours", body?.followed.hosts[0]?.week === null && body.followed.hosts[1]?.week === null);
      {
        const hadCalendar = (await db.select({ userId: schema.hostCalendars.userId }).from(schema.hostCalendars).where(eq(schema.hostCalendars.userId, hostA.id))).length > 0;
        if (!hadCalendar) await db.insert(schema.hostCalendars).values({ userId: hostA.id, timeZone: "America/New_York", lengths: "15,30", noticeHours: 24, noticeMinutes: 1440, horizonWeeks: 2, breakMinutes: 5 });
        const hours = await db.insert(schema.weeklyHours).values([1, 2, 3, 4, 5, 6, 7].map((weekday) => ({ hostId: hostA.id, weekday, startMinute: 0, endMinute: 1440 }))).returning({ id: schema.weeklyHours.id });
        try {
          const week = (await home(cust.jar)).body?.followed.hosts.find((h) => h.name === hostA.displayName)?.week;
          check("a followed host who is not available now and has times to book has her week: seven days, the open ones marked, and the words for a screen reader", week !== null && week !== undefined && week.days.length === 7 && week.days.filter((day) => day.open).length >= 5 && week.days.every((day) => /^[MTWFS]$/.test(day.letter)) && week.label.startsWith("Open times: "), JSON.stringify(week));
        } finally {
          await db.delete(schema.weeklyHours).where(inArray(schema.weeklyHours.id, hours.map((row) => row.id)));
          if (!hadCalendar) await db.delete(schema.hostCalendars).where(eq(schema.hostCalendars.userId, hostA.id));
        }
      }
      check("they are not a host: no hosting line, nothing to answer", body?.hosting === null && body.toAnswer.count === 0 && body.takeCalls === false);
    }

    // ----------------------------------------------------------------------
    console.log("\n3. A host: what she is told about a customer, what she earned, requests");
    const hostC = await asHost(await newPerson("hostc"), "hostc", `Host C ${RUN}`);
    const other = await person("other");
    const custPhoto = await photoOf(cust.id);
    const coming = await call({ hostId: hostC.id, customerId: cust.id, startsInMinutes: 60, words: "A question about lighting" });
    const past = await call({ hostId: hostC.id, customerId: other.id, startsInMinutes: -3 * 60 });
    const fee = Math.round(4000 * 0.049) + 30;
    await db.insert(schema.payments).values({ callId: past.id, coversFrom: past.startsAt, coversUntil: past.endsAt, pricePer15Cents: 2000, bookedCents: 4000, feePercentBps: 490, feeFixedCents: 30, feeForeignCardBps: 150, status: "charged", chargedCents: 4000, chargedAt: past.endsAt, originalFeeCents: fee, originalHostShareCents: 4000 - fee });
    // Her own note about this customer, and another host's note about the same customer, which she must never be handed.
    await db.insert(schema.hostNotes).values([
      { hostId: hostC.id, customerId: cust.id, text: "My own note about this customer" },
      { hostId: hostA.id, customerId: cust.id, text: "Another host's private note" },
    ]);
    // The one green button for what she still needs before she can accept a call (plans/176-two-steps-to-start.md, part 3),
    // at the top of Home over her address, as on the website's home page (the founder, 29 December 2026). Nobody has asked her yet.
    {
      const acceptOf = async () => (await home(hostC.jar)).body?.hosting?.accept;
      const withStripe = Boolean(process.env.STRIPE_SECRET_KEY);
      // (Her page's address as the server writes it: see "Share my link" below.)
      const address = `${(process.env.PUBLIC_APP_URL || process.env.BETTER_AUTH_URL || "http://localhost:3000").replace(/\/$/, "")}/@${hostC.handle}`;
      const [checkBefore] = await db.select({ n: sql<number>`count(*)::int` }).from(schema.identityChecks).where(eq(schema.identityChecks.userId, hostC.id));
      try {
        const noId = await acceptOf();
        check(
          "a host whose page is showing and who has not confirmed who she is: the button \"Verify who I am\", with the notice its press agrees to",
          noId?.does === "identity" && noId.button === "Verify who I am" && Object.keys(noId).sort().join(",") === "agree,button,does" && noId.agree?.name === "identity-check-notice" && noId.agree.line.includes("Identity Check Notice") && noId.agree.version.length > 0 && noId.agree.href.includes(noId.agree.version) && checkBefore.n === 0,
          JSON.stringify(noId ?? null),
        );
        // A host who charges also needs a payout account Stripe has approved: one button for both, by the name the step has at the top of her Hosting page.
        await db.update(schema.hostProfiles).set({ pricePer15Cents: 2000 }).where(eq(schema.hostProfiles.userId, hostC.id));
        const both = await acceptOf();
        if (withStripe) check("with a price: one button for both, \"Verify who I am and set up payouts\", and the same notice", both?.does === "both" && both.button === "Verify who I am and set up payouts" && both.agree?.version === noId?.agree?.version, JSON.stringify(both ?? null));
        else check("with a price while payments are not set up here: still only the ID check", both?.does === "identity", JSON.stringify(both ?? null));
        await db.update(schema.user).set({ pausedAt: new Date() }).where(eq(schema.user.id, hostC.id));
        const whilePaused = (await home(hostC.jar)).body?.hosting;
        await db.update(schema.user).set({ pausedAt: null }).where(eq(schema.user.id, hostC.id));
        check("a paused account has no such button, and keeps her address to share", whilePaused?.accept === null && whilePaused.shareUrl === address, JSON.stringify(whilePaused ?? null));
        await db.update(schema.hostProfiles).set({ hidden: true }).where(eq(schema.hostProfiles.userId, hostC.id));
        const whileHidden = (await home(hostC.jar)).body?.hosting;
        await db.update(schema.hostProfiles).set({ hidden: false }).where(eq(schema.hostProfiles.userId, hostC.id));
        check("nor a host whose page is not showing", whileHidden?.accept === null && whileHidden.shareUrl === null, JSON.stringify(whileHidden ?? null));
        // Once she has passed the ID check, only her payouts are left; and with those approved, nothing is.
        await db.insert(schema.identityChecks).values({ userId: hostC.id, stripeSessionId: `vs_check_${RUN}_hostc_top`, status: "verified", adult: true, checkedAt: now });
        const idDone = await acceptOf();
        if (withStripe) check("after the ID check only \"Set up payouts\" is left, with no notice to agree to", idDone?.does === "payouts" && idDone.button === "Set up payouts" && idDone.agree === null, JSON.stringify(idDone ?? null));
        await db.insert(schema.hostSettings).values({ userId: hostC.id, payoutsReady: true }).onConflictDoUpdate({ target: schema.hostSettings.userId, set: { payoutsReady: true } });
        check("with nothing left to set up there is no button", (await acceptOf()) === null);
      } finally {
        // As she was: no price, no ID check, no settings of her own (opening Home writes none).
        await db.update(schema.user).set({ pausedAt: null }).where(eq(schema.user.id, hostC.id));
        await db.update(schema.hostProfiles).set({ pricePer15Cents: 0, hidden: false }).where(eq(schema.hostProfiles.userId, hostC.id));
        await db.delete(schema.identityChecks).where(eq(schema.identityChecks.stripeSessionId, `vs_check_${RUN}_hostc_top`));
        await db.delete(schema.hostSettings).where(eq(schema.hostSettings.userId, hostC.id));
      }
    }
    // Two people ask for the very same time.
    const first = await waitingRequest(hostC.id, other.id, 2 * 24 * 60, "First asker");
    const [second] = await db
      .insert(schema.bookings)
      .values({ hostId: hostC.id, customerId: cust.id, startsAt: first.startsAt, endsAt: first.endsAt, lengthMinutes: 30, breakMinutes: 5, pricePer15Cents: 0, totalCents: 0, freeCancelMinutes: 0, note: "Second asker, same time", stage: "waiting", requestKey: randomUUID(), requestedAt: now, respondBy: new Date(Date.now() + 2 * 60 * MINUTE) })
      .returning();
    const asks = [first, second];
    {
      const { reply, body } = await home(hostC.jar);
      const text = reply.text;
      const hosted = body?.calls.find((c) => c.id === coming.id);
      const finished = body?.calls.find((c) => c.id === past.id);
      check("she has hosting to do, and her page is named", body?.hosting?.page === hostC.handle);
      // "Share my link" (plans/70-open-times-calendar.md, part 3): the site's public address, which need not be the one this script was started with (choice N2).
      // It is read from `.env.local`, as the server reads it: a server started with another PUBLIC_APP_URL fails this line though its answer is right.
      const site = (process.env.PUBLIC_APP_URL || process.env.BETTER_AUTH_URL || "http://localhost:3000").replace(/\/$/, "");
      check("with her page's full address to share, the one the website's \"Share my link\" gives", body?.hosting?.shareUrl === `${site}/@${hostC.handle}` && Object.keys(body.hosting).sort().join(",") === "accept,callsPause,followers,hold,insights,page,shareUrl,visits,waiting,waitingLead,waitingParts" && body.hosting.hold === null, JSON.stringify(body?.hosting));
      // (She has not confirmed who she is: without the requests that wait, the button would be here.)
      const rowButtons = body?.toAnswer.groups?.flatMap((group) => group.requests.map((request) => request.answer.setup ?? null)) ?? [];
      check(
        "while a request waits on Home there is no button at the top: each request's row carries it, \"Verify who I am\" with its notice",
        body?.hosting?.accept === null && rowButtons.length === 2 && rowButtons.every((one) => one?.does === "identity" && one.button === "Verify who I am" && one.agree?.name === "identity-check-notice" && one.agree.version.length > 0),
        JSON.stringify({ top: body?.hosting?.accept ?? null, rows: rowButtons }).slice(0, 300),
      );
      // "1 person is waiting for a time with you" (plans/162, "The row on her Home"): the sentence, and how it begins for the row's bold; nothing of either while nobody waits (Astra, 24 December 2026).
      check("nobody waits for a time with her: no sentence, and nothing to draw in bold", body?.hosting?.waiting === null && body.hosting.waitingLead === null, JSON.stringify(body?.hosting));
      {
        const waitSwitchBefore = (await switches()).timeWaitsOff;
        const [waits] = await db.insert(schema.timeWaits).values({ customerId: other.id, hostId: hostC.id, hours: [10], timeZone: "America/New_York", lengthMinutes: 30, lookedUntil: now }).returning({ id: schema.timeWaits.id });
        try {
          await setSwitches({ timeWaitsOff: false });
          const one = (await home(hostC.jar)).body?.hosting;
          check("one person waits: the sentence, and its first words for the bold", one?.waiting === "1 person is waiting for a time with you" && one.waitingLead === "1 person" && one.waiting.startsWith(`${one.waitingLead} `), JSON.stringify(one));
        } finally {
          await db.delete(schema.timeWaits).where(eq(schema.timeWaits.id, waits.id));
          await setSwitches({ timeWaitsOff: waitSwitchBefore });
        }
      }
      // Not taking calls after missed calls (plans/99-host-misses-calls.md, part 2): the website's box, and its button's step.
      check("a host who is taking calls has no box about a pause", body?.hosting?.callsPause === null);
      const pauseOf = async () => (await home(hostC.jar)).body?.hosting?.callsPause;
      const liftStep = (jar: Jar) => asApp("/api/app/hosting/take-calls-again", { jar, body: {} });
      const profileNow = async () => (await db.select().from(schema.hostProfiles).where(eq(schema.hostProfiles.userId, hostC.id)))[0];
      try {
        await db.update(schema.hostProfiles).set({ callsPausedAt: new Date(), callsPauseLift: "host" }).where(eq(schema.hostProfiles.userId, hostC.id));
        const first = await pauseOf();
        check("paused for two missed calls: the box with its title, its sentences and the button", first?.title === "You are not taking calls at the moment." && first.button === "Take calls again" && first.paragraphs.length === 2 && JSON.stringify(first.paragraphs).includes(`only ${APP_NAME} can start it again`), JSON.stringify(first));
        // While memberships are switched off for the apps, the box says nothing about members, as every screen of the apps.
        const memberWords = JSON.stringify(first?.paragraphs ?? "").includes("your members cannot use their time");
        await setSwitches({ appMemberships: "off" });
        const quiet = JSON.stringify((await pauseOf())?.paragraphs ?? "");
        await setSwitches({ appMemberships: switchBefore.appMemberships });
        check("with memberships off for the apps the box does not name her members", (memberWords || switchBefore.appMemberships === "off" || switchBefore.memberships === "off") && quiet.includes("the calls you had coming were cancelled") && !quiet.includes("member"), quiet.slice(0, 200));
        const strangers = await liftStep(cust.jar);
        check("someone else's press lifts nothing of hers, and a person who is no host is told so", (await profileNow()).callsPausedAt !== null && strangers.status !== 200 && strangers.text.includes("You do not have a host profile yet."), `${strangers.status} ${strangers.text.slice(0, 120)}`);
        const lifted = await liftStep(hostC.jar);
        const after = await profileNow();
        check("her own press lifts it: the website's sentence, the box gone, and her next booked call decides", lifted.status === 200 && (lifted.json as { said?: string }).said === "You are taking calls again." && after.callsPausedAt === null && after.callsOnTrial && (await pauseOf()) === null, `${lifted.status} ${lifted.text.slice(0, 120)}`);
        await db.update(schema.hostProfiles).set({ callsPausedAt: new Date(), callsPauseLift: "admin", callsOnTrial: false }).where(eq(schema.hostProfiles.userId, hostC.id));
        const second = await pauseOf();
        check("paused again after starting again: the box has no button and says where to write", second?.button === null && JSON.stringify(second?.paragraphs).includes(`Only ${APP_NAME} can start your hosting again.`), JSON.stringify(second));
        const refusedLift = await liftStep(hostC.jar);
        check("her press is refused in the website's words, and she stays paused", refusedLift.status !== 200 && refusedLift.text.includes(`Only ${APP_NAME} can start your hosting again.`) && (await profileNow()).callsPausedAt !== null, `${refusedLift.status} ${refusedLift.text.slice(0, 120)}`);
      } finally {
        await db.update(schema.hostProfiles).set({ callsPausedAt: null, callsPauseLift: null, missedInARow: 0, callsOnTrial: false, callsCountFrom: null }).where(eq(schema.hostProfiles.userId, hostC.id));
        await setSwitches({ appMemberships: switchBefore.appMemberships });
      }
      // "5 followers", the way to her list (plans/98-your-followers.md, part 2): nothing while nobody follows her.
      await db.insert(schema.follows).values({ followerId: cust.id, hostId: hostC.id, how: "self" });
      const withFollower = (await home(hostC.jar)).body?.hosting;
      await db.delete(schema.follows).where(and(eq(schema.follows.followerId, cust.id), eq(schema.follows.hostId, hostC.id)));
      check("nobody follows her, so no number of followers; with one follower it is \"1 follower\"", body?.hosting?.followers === null && withFollower?.followers === "1 follower", JSON.stringify(withFollower));
      await db.update(schema.hostProfiles).set({ hidden: true }).where(eq(schema.hostProfiles.userId, hostC.id));
      const whileHidden = (await home(hostC.jar)).body?.hosting;
      check("while her page is hidden there is no page named and no address to share", whileHidden?.page === null && whileHidden.shareUrl === null, JSON.stringify(whileHidden));
      await db.update(schema.hostProfiles).set({ hidden: false }).where(eq(schema.hostProfiles.userId, hostC.id));
      check("rule 1: about the customer of a call she hosts that is not over", hosted?.hosting === true && hosted.about?.words === "A question about lighting" && typeof hosted.about.idConfirmed === "boolean" && typeof hosted.about.callsBefore === "number");
      // The six things of rule 1, and the four of "We talked 7 times" (plans/164, part 4): the first call's start, her own photo, the customer's mark and her latest note.
      check("rule 1: exactly these things, no more", Object.keys(hosted?.about ?? {}).sort().join(",") === "callsBefore,firstCallAt,idConfirmed,lastCallAt,latestNote,member,note,ownPhotoId,person,words", Object.keys(hosted?.about ?? {}).join(","));
      check("the customer is named by a mark at most, never by an account id", hosted?.about !== undefined && hosted.about.person !== cust.id && !JSON.stringify(hosted.about).includes(cust.id));
      check("the customer's photo, because she is handed one for a booked call", hosted?.photoId === custPhoto);
      check("rule 1: nothing about the customer of a call that is over", finished !== undefined && !("about" in finished) && finished.photoId === null);
      // With $20.00 held for the coming call, her share of it (less 4.9% and 30 cents) is handed over as "scheduled"; without, nothing is.
      const [heldFor] = await db.insert(schema.payments).values({ callId: coming.id, coversFrom: coming.startsAt, coversUntil: coming.endsAt, pricePer15Cents: 2000, bookedCents: 2000, feePercentBps: 490, feeFixedCents: 30, feeForeignCardBps: 150, status: "held" }).returning({ id: schema.payments.id });
      const withHeld = (await home(hostC.jar)).body?.calls.find((c) => c.id === coming.id);
      await db.delete(schema.payments).where(eq(schema.payments.id, heldFor.id));
      check('the line over the calendar (plans/95): her share of money held for a call she hosts is handed over as "scheduled", $18.72 of $20.00, and nothing for a free call', withHeld?.scheduled?.cents === 1872 && hosted !== undefined && !("scheduled" in hosted), JSON.stringify(withHeld?.scheduled ?? null));
      check("the all-time total is her share of the one charge for a call she hosted, $37.74; that call has nothing scheduled any more", body?.calendar.allTimeCents === 3774 && finished !== undefined && !("scheduled" in finished), `${body?.calendar.allTimeCents}`);
      check("rule 2: no customer's email anywhere in the answer", !text.includes(cust.email) && !text.includes(other.email));
      check("rule 2 and rule 5: her own note comes with the call (the app folds it in lists); another host's note never does", hosted?.about?.note === "My own note about this customer" && !text.includes("Another host's private note"), String(hosted?.about?.note));
      check("rule 2: no part named for an email, an ID's name, a card, or an account's id", ![...namesIn(body)].some((name) => /email|card|idName|legalName|customerId|hostId|userId/i.test(name)), [...namesIn(body)].filter((name) => /email|card|idName|legalName|customerId|hostId|userId/i.test(name)).join(","));
      check("rule 3: a finished call she hosted says what it earned, by the one rule", finished?.finished === true && finished.earned?.cents === 4000 - fee && finished.earned.soFar === false, JSON.stringify(finished?.earned));
      check("rule 3: a call that is not over has earned nothing yet", hosted !== undefined && !("earned" in hosted));
      check("rule 4: a time asked for is a start, an end and a count, and two people asking for one time are one", body?.calendar.asks.length === 1 && body.calendar.asks[0].count === 2 && Object.keys(body.calendar.asks[0]).sort().join(",") === "count,endsAt,startsAt");
      check("the requests to answer: how many, at how many times, each with a name, a length, a price and a time to answer by", body?.toAnswer.count === 2 && body.toAnswer.times === 1 && body.toAnswer.shown.length === 2 && body.toAnswer.shown.every((r) => asks.some((a) => a.id === r.id) && r.minutes === 30 && r.price === "free" && typeof r.respondBy === "string"));
      check("a request in the list carries nothing more about the person who asked than how often the two have talked: here never (the rest is the request's own screen)", body?.toAnswer.shown.every((r) => Object.keys(r).sort().join(",") === "callsBefore,endsAt,id,lastCallAt,minutes,name,price,respondBy,startsAt" && r.callsBefore === 0 && r.lastCallAt === null) === true);
      // plans/143, rule B: each request on the home screen has the answers of her list of requests. The home is sent the
      // very groups that list is sent, so a request has the same buttons, the same question and the same lines on both.
      {
        const [fresh, list] = [await home(hostC.jar), await asApp("/api/app/requests", { jar: hostC.jar })];
        const onList = list.status === 200 ? (list.json as AppRequests).groups : null;
        const onHome = fresh.body?.toAnswer.groups;
        check("\"Requests for me\" is sent the very groups of her list of requests: one time, both people", onList !== null && onList.length === 1 && onList[0].requests.length === 2 && JSON.stringify(onHome) === JSON.stringify(onList), `${JSON.stringify(onHome).length} / ${JSON.stringify(onList).length}`);
        check("each with \"Decline\"; and, for a host who still needs the ID check, that line in the place of \"Accept\" and no \"Propose another time\"", onHome?.[0]?.requests.every((r) => r.answer.kind === "booked" && r.answer.decline === "Decline" && r.answer.accept === null && r.answer.idNeeded !== null && r.answer.propose === null) === true, JSON.stringify(onHome?.[0]?.requests[0]?.answer ?? null).slice(0, 200));
        check("while every time is shown there is no link to her list, there is no row for a proposed time, and the old parts are still sent for an app built before", fresh.body?.toAnswer.all === "" && fresh.body.toAnswer.choices?.length === 0 && fresh.body.toAnswer.shown.length === 2 && Object.keys(fresh.body.toAnswer).sort().join(",") === "all,choices,count,groups,shown,times", Object.keys(fresh.body?.toAnswer ?? {}).sort().join(","));
        // Once she has passed the ID check: "Accept", with its question, and "Propose another time".
        const [passed] = await db.insert(schema.identityChecks).values({ userId: hostC.id, stripeSessionId: `vs_check_${RUN}_hostc`, status: "verified", adult: true, checkedAt: now }).returning({ id: schema.identityChecks.id });
        await db.insert(schema.hostCalendars).values({ userId: hostC.id, timeZone: "America/New_York", lengths: "15,30", noticeHours: 24, noticeMinutes: 1440, horizonWeeks: 2, breakMinutes: 5 }).onConflictDoNothing();
        try {
          const answers = (await home(hostC.jar)).body?.toAnswer.groups?.[0]?.requests.map((r) => r.answer) ?? [];
          check("once she has passed it: \"Accept\" with its question, \"Decline\" and \"Propose another time\" on each request", answers.length === 2 && answers.every((a) => a.accept === "Accept" && a.sure.length > 0 && a.yes.length > 0 && a.decline === "Decline" && a.propose?.label === "Propose another time" && a.idNeeded === null), JSON.stringify(answers[0] ?? null).slice(0, 240));
          // The person who asked reads her request as a customer; the host is never sent what "Open" shows.
          const hers = await asApp(`/api/app/bookings/${second.id}`, { jar: hostC.jar });
          check("the host of a request is sent nothing to open: \"Pending\" and \"Cancel request\" are the customer's", hers.status === 200 && (hers.json as AppBooking).role === "host" && (hers.json as AppBooking).opened === null);
          // A request for a call right now: no "Propose another time", the line that says where it is answered, and the server refuses an answer through these buttons.
          const [instant] = await db
            .insert(schema.bookings)
            .values({ hostId: hostC.id, customerId: other.id, startsAt: new Date(Date.now() + 3 * MINUTE), endsAt: new Date(Date.now() + 33 * MINUTE), lengthMinutes: 30, breakMinutes: 5, pricePer15Cents: 0, totalCents: 0, freeCancelMinutes: 0, note: "", stage: "waiting", source: "now", requestKey: randomUUID(), requestedAt: new Date(), respondBy: new Date(Date.now() + 2 * MINUTE) })
            .returning();
          const nowOne = (await home(hostC.jar)).body?.toAnswer.groups?.flatMap((group) => group.requests).find((r) => r.id === instant.id);
          const pressed = await asApp(`/api/app/bookings/${instant.id}/accept`, { body: {}, jar: hostC.jar });
          const pressedNo = await asApp(`/api/app/bookings/${instant.id}/decline`, { body: {}, jar: hostC.jar });
          const [still] = await db.select({ stage: schema.bookings.stage }).from(schema.bookings).where(eq(schema.bookings.id, instant.id));
          check("a request for a call right now is marked as one, says where it is answered, and has no \"Propose another time\"", nowOne?.kind === "now" && nowOne.answer.kind === "now" && typeof nowOne.answer.elsewhere === "string" && nowOne.answer.elsewhere.includes("Available now") && nowOne.answer.propose === null, JSON.stringify(nowOne?.answer ?? null).slice(0, 240));
          check("and \"Accept\" or \"Decline\" for it through these buttons is refused: it still waits", refusal(pressed) === "not_valid" && refusal(pressedNo) === "not_valid" && still?.stage === "waiting", `${refusal(pressed)} / ${refusal(pressedNo)} / ${still?.stage}`);
          await db.delete(schema.bookings).where(eq(schema.bookings.id, instant.id));
        } finally {
          await db.delete(schema.identityChecks).where(eq(schema.identityChecks.id, passed.id));
          await db.delete(schema.hostCalendars).where(eq(schema.hostCalendars.userId, hostC.id));
        }
      }
      // Newest first (plans/69-home-page-in-order.md, choice E), from the one function that groups them for the website too.
      // Six times asked for: the one above, four asked for earlier than it, and one asked for a minute ago, the latest by date.
      {
        const older = [];
        // In 3, 4, 5 and 6 days; asked for 4, 3, 2 and 1 minutes ago.
        for (const [days, minutesAgo] of [[3, 4], [4, 3], [5, 2], [6, 1]] as const) {
          const row = await waitingRequest(hostC.id, other.id, days * 24 * 60, "");
          await db.update(schema.bookings).set({ requestedAt: new Date(now.getTime() - minutesAgo * MINUTE) }).where(eq(schema.bookings.id, row.id));
          older.push(row);
        }
        const newest = await waitingRequest(hostC.id, other.id, 9 * 24 * 60, "");
        await db.update(schema.bookings).set({ requestedAt: new Date(now.getTime() + MINUTE) }).where(eq(schema.bookings.id, newest.id));
        const six = (await home(hostC.jar)).body?.toAnswer;
        const shown = six?.shown.map((r) => r.id) ?? [];
        check(
          "with six times asked for, the five sent are the newest: the time with the newest request first, though it is the latest by date, and the one asked for longest ago left out, though it is the soonest",
          six?.count === 7 && six.times === 6 && shown.length === 6 && shown[0] === newest.id && [...shown.slice(1, 3)].sort().join() === [first.id, second.id].sort().join() && shown.slice(3).join() === [older[3].id, older[2].id, older[1].id].join() && !shown.includes(older[0].id),
          `${six?.count} requests at ${six?.times} times, ${shown.length} sent`,
        );
        // plans/143, rule B: the same five times as groups, each request with its answers, and the way to all of them.
        check(
          "the groups with the buttons are those same five times, in the same order, and the link to the whole list counts every request: \"See all 7 requests\"",
          six?.groups?.length === 5 && six.groups.flatMap((group) => group.requests.map((r) => r.id)).join() === shown.join() && six.all === "See all 7 requests",
          `${six?.groups?.length} groups, ${six?.all}`,
        );
        await db.delete(schema.bookings).where(inArray(schema.bookings.id, [...older.map((row) => row.id), newest.id]));
      }
      // (plans/45-phone-apps/09a-what-is-built-put-right.md, decision 6.) The home page's own numbers, its calendar's
      // groups and the names on it follow the same rule as the list of requests: a request whose two people may no
      // longer act (an account paused or closed, or a block between them, written straight into the database here, so
      // nothing has been tidied up) is not counted, not grouped and not named.
      {
        const answerOf = async () => (await home(hostC.jar)).body;
        const only = (page: Awaited<ReturnType<typeof answerOf>>, kept: { id: string }, leftOut: { name: string }) =>
          page?.toAnswer.count === 1 && page.toAnswer.times === 1 && page.toAnswer.shown.length === 1 && page.toAnswer.shown[0].id === kept.id && !page.toAnswer.shown.some((r) => r.name === leftOut.name) && page.calendar.asks.length === 1 && page.calendar.asks[0].count === 1;
        try {
          await db.update(schema.user).set({ pausedAt: new Date() }).where(eq(schema.user.id, other.id));
          check("a customer paused a moment ago: his request is not in the number, not in the calendar's group, and not named", only(await answerOf(), second, other));
          await db.update(schema.user).set({ pausedAt: null, closedAt: new Date() }).where(eq(schema.user.id, other.id));
          check("the same for a customer whose account was closed a moment ago", only(await answerOf(), second, other));
          await db.update(schema.user).set({ closedAt: null }).where(eq(schema.user.id, other.id));
          await db.insert(schema.blocks).values({ blockerId: cust.id, blockedId: hostC.id });
          check("and across a block, whoever blocked whom", only(await answerOf(), first, cust));
          await db.delete(schema.blocks).where(and(eq(schema.blocks.blockerId, cust.id), eq(schema.blocks.blockedId, hostC.id)));
          await db.update(schema.user).set({ pausedAt: new Date() }).where(eq(schema.user.id, hostC.id));
          const hers = await answerOf();
          check("a host paused a moment ago has nothing to answer on her home page: no number, no group, no name", hers?.toAnswer.count === 0 && hers.toAnswer.times === 0 && hers.toAnswer.shown.length === 0 && hers.calendar.asks.length === 0);
        } finally {
          await db.update(schema.user).set({ pausedAt: null, closedAt: null }).where(inArray(schema.user.id, [other.id, hostC.id]));
          await db.delete(schema.blocks).where(and(eq(schema.blocks.blockerId, cust.id), eq(schema.blocks.blockedId, hostC.id)));
        }
        const back = await answerOf();
        check("with all of that lifted, both requests are counted, grouped and named again", back?.toAnswer.count === 2 && back.toAnswer.shown.length === 2 && back.calendar.asks[0]?.count === 2);
      }
      check("rule 6: no star rating beside any call", !body?.calls.some((c) => "rating" in c || "stars" in c));
      check("rule 9: nothing that opens a room: no room name, no key for the video service", !text.includes(coming.roomName) && !/roomName|token/i.test([...namesIn(body)].join(",")));
      // The customer of that call sees it as theirs, with nothing about themselves.
      const theirs = (await home(cust.jar)).body?.calls.find((c) => c.id === coming.id);
      check("the same call, asked for by its customer: booked, and nothing about a customer", theirs?.hosting === false && theirs !== undefined && !("about" in theirs) && theirs.name === hostC.displayName);
    }

    // ----------------------------------------------------------------------
    console.log("\n4. Someone who is both: one page");
    {
      const own = await call({ hostId: hostA.id, customerId: hostC.id, startsInMinutes: 5 * 60 });
      const { body } = await home(hostC.jar);
      const booked2 = body?.calls.find((c) => c.id === own.id);
      const hosted = body?.calls.find((c) => c.id === coming.id);
      check("a call she booked and a call she hosts are on the one page, each as what it is", booked2?.hosting === false && hosted?.hosting === true && !("about" in (booked2 ?? {})));
      check("the next call is the soonest of both kinds", body?.next?.id === coming.id);
    }

    // ----------------------------------------------------------------------
    console.log("\n5. The calendar: the day asked for, and never every call");
    {
      // She has six calls sooner than this one, so it is not one of the soonest six that always come along (five for "Upcoming calls" and one more, plans/141).
      for (const hours of [8, 11, 14, 17]) await call({ hostId: hostC.id, customerId: other.id, startsInMinutes: hours * 60 });
      const far = await call({ hostId: hostC.id, customerId: other.id, startsInMinutes: 40 * 24 * 60 });
      const today = (await home(hostC.jar)).body;
      check("rule 8: a call far ahead is not loaded with today's days", today?.calls.some((c) => c.id === far.id) === false);
      const there = (await home(hostC.jar, dayFromNow(40))).body;
      check("rule 7: it comes when the calendar asks for its day", there?.calls.some((c) => c.id === far.id) === true && there.calendar.day === dayFromNow(40));
      check("rule 8: and the soonest calls for the card come along whatever the day", there?.calls.some((c) => c.id === coming.id) === true && there.next?.id === coming.id);
      const nonsense = (await home(hostC.jar, "not-a-day")).body;
      check("a day that is not one is read as today", nonsense?.calendar.day === null && nonsense.calls.some((c) => c.id === far.id) === false);
      check("rule 7: times are moments on the world's clock, for the phone to lay out in its own zone", today?.calls.every((c) => /Z$/.test(c.startsAt) && /Z$/.test(c.endsAt)) === true && /Z$/.test(today.serverNow));
    }

    // ----------------------------------------------------------------------
    console.log("\n6. Nothing of a diary or a project, though a host they follow has written a post");
    {
      // With projects off, or with no post, this would pass whatever the app was sent (plans/69, part 5). So projects are
      // switched on for the one host with a diary here, she writes a post with words found nowhere else, and the
      // website's home page must show those words to the follower before the app's answer is searched for them.
      const [project] = await db.insert(schema.projects).values({ hostId: hostA.id, name: `Quillwork ${RUN}`, startedAt: new Date(now.getTime() - 60 * DAY) }).returning();
      projects.push(project.id);
      const secret = `Zebrafinch ${RUN} marmalade`;
      const writtenAt = new Date(now.getTime() - 5 * MINUTE);
      await db.insert(schema.projectPosts).values({ projectId: project.id, text: secret, createdAt: writtenAt, updatedAt: writtenAt });
      if (switchBefore.projects !== "everyone") await setSwitches({ projects: "named", projectsHosts: [...(switchBefore.projects === "named" ? switchBefore.projectsHosts : []), hostA.id] });
      const site = await (await inBrowser(cust))("/");
      const news = site.html.match(/<section[^>]*data-diary-news[\s\S]*?<\/section>/)?.[0] ?? "";
      check("on the website's home page the follower reads the post, under the project's name", words(news).includes(secret) && words(news).includes(`Quillwork ${RUN}`), words(news).slice(0, 120) || "no news on the website's home page");
      const { reply, body } = await home(cust.jar);
      check("the app is sent none of it: not the post's words, not the project's name, not its id", reply.status === 200 && !reply.text.includes("Zebrafinch") && !reply.text.includes("marmalade") && !reply.text.includes("Quillwork") && !reply.text.includes(project.id));
      await setSwitches({ projects: switchBefore.projects, projectsHosts: switchBefore.projectsHosts });
      const names = [...namesIn(body)];
      check("no part of the answer is named for a diary, a project, a post, news, a contribution or a tip", !names.some((name) => /diary|project|post|news|contribut|tip|tell/i.test(name)), names.filter((name) => /diary|project|post|news|contribut|tip|tell/i.test(name)).join(","));
      check("and none of those words is anywhere in it", !/diary|project|contribut/i.test(reply.text));
      check("the diary choice does not travel inside a followed host", !reply.text.includes("tellPosts") && !reply.text.includes("tellOnline") && !reply.text.includes("hoursFrom"));
    }

    // ----------------------------------------------------------------------
    console.log("\n7. Suggested hosts: the four steps");
    if (!SUGGESTIONS_ON) console.log("  suggested hosts are off (SUGGESTIONS_ON): skipped");
    else {
      const fresh = await newPerson("fresh");
      const sug = await asHost(await person("sug"), "sug", `Suggested ${RUN}`);
      await goOnline(sug.id);
      const before = (await home(fresh.jar)).body;
      check("reading the home page makes no suggestions", before?.suggested?.made === false && before.suggested.hosts.length === 0);
      check("reading it again still makes none", (await home(fresh.jar)).body?.suggested?.made === false);
      check("nobody signed in cannot ask for them to be made", refusal(await asApp("/api/app/suggestions/make", { body: {} })) === "not_signed_in");
      const make = await asApp("/api/app/suggestions/make", { body: {}, jar: fresh.jar });
      const after = (await home(fresh.jar)).body;
      check("the separate step makes today's", make.status === 200 && after?.suggested?.made === true, `${make.status}`);
      const shown = after?.suggested?.hosts.find((h) => h.handle === sug.handle);
      check("a host with an open time is among them, as a search result shows one", shown !== undefined && shown.name === sug.displayName && shown.price === "Free calls" && shown.seen === false && shown.availableNow === true, JSON.stringify(shown ?? after?.suggested?.hosts.map((h) => h.handle)));
      check("a suggested host says nothing of why, and carries no account id", after?.suggested?.hosts.every((h) => Object.keys(h).sort().join(",") === "availableNow,handle,heading,languages,name,nextOpen,photoId,place,price,rating,seen") === true);
      check("with no confirmed account, her heading is the name she typed, with nothing below it", shown?.heading.main === sug.displayName && shown.heading.below === null, JSON.stringify(shown?.heading));
      {
        // plans/62-stand-in-hosts.md, decision 28: two hosts who typed the very same name, told apart by the confirmed account in the heading.
        const { makeSuggestions } = await import("../src/lib/suggestions/suggestions");
        const one = await asHost(await person("twin1"), "twin1", `Twin ${RUN}`);
        const two = await asHost(await person("twin2"), "twin2", `Twin ${RUN}`);
        await goOnline(one.id);
        await goOnline(two.id);
        const proven = (userId: string, network: string, nameKey: string, confirmedAt: Date) => ({ userId, network, nameTyped: nameKey, nameKey, url: `https://example.test/${network}/${nameKey}`, code: "check", codeExpiresAt: new Date(Date.now() + DAY), claimedAt: confirmedAt, confirmedAt });
        const at = new Date();
        await db.insert(schema.socialAccounts).values([proven(one.id, "youtube", `aht1${RUN}`, at), proven(one.id, "tiktok", `aht1later${RUN}`, new Date(at.getTime() + 60_000)), proven(two.id, "instagram", `aht2${RUN}`, at)]);
        const looker = await newPerson("twinlooker");
        // (Among these two only, as the suggestions' own check does it: the row has six places, and this database holds other hosts.)
        await makeSuggestions(looker.id, new Date(), [one.id, two.id]);
        const row = (await home(looker.jar)).body?.suggested?.hosts ?? [];
        const headingOf = (handle: string) => row.find((h) => h.handle === handle)?.heading;
        check("two suggested hosts who typed the same name are told apart: under the typed name each has her own confirmed account, the one proven first", row.length === 2 && headingOf(one.handle)?.below === `YouTube @aht1${RUN}` && headingOf(two.handle)?.below === `Instagram @aht2${RUN}` && row.every((h) => h.heading.main === `Twin ${RUN}` && h.name === `Twin ${RUN}`), JSON.stringify(row.map((h) => h.heading)));
        // The hosts a person already follows keep the typed name (the plan's open point 2a).
        await db.insert(schema.follows).values({ followerId: looker.id, hostId: one.id, how: "self" });
        const followed = (await home(looker.jar)).body?.followed.hosts ?? [];
        check("the list of hosts a person already follows keeps the typed name, and carries no heading", followed.length === 1 && followed[0].name === `Twin ${RUN}` && Object.keys(followed[0]).sort().join(",") === "available,handle,name,photoId,week", JSON.stringify(followed));
      }
      if (shown && after?.suggested) {
        const day = after.suggested.day;
        check("'seen' needs a day and places", refusal(await asApp("/api/app/suggestions/seen", { body: { day }, jar: fresh.jar })) === "not_valid");
        const seen = await asApp("/api/app/suggestions/seen", { body: { day, places: [shown.place] }, jar: fresh.jar });
        check("'seen' marks the card as seen", seen.status === 200 && (await home(fresh.jar)).body?.suggested?.hosts.find((h) => h.handle === sug.handle)?.seen === true);
        const [line] = await db.select().from(schema.suggestionShows).where(and(eq(schema.suggestionShows.viewerId, fresh.id), eq(schema.suggestionShows.hostId, sug.id)));
        const opened = await asApp("/api/app/suggestions/opened", { body: { day, place: shown.place }, jar: fresh.jar });
        const [lineAfter] = await db.select().from(schema.suggestionShows).where(and(eq(schema.suggestionShows.viewerId, fresh.id), eq(schema.suggestionShows.hostId, sug.id)));
        check("'opened' is recorded on the person's own line", opened.status === 200 && line.openedAt === null && lineAfter.openedAt !== null);
        // Another person's steps cannot touch someone else's lines: a second person with an untouched line of her own,
        // and a stranger who sends "seen", "opened" and "hide" for every place and for that very host.
        const victim = await newPerson("victim");
        await asApp("/api/app/suggestions/make", { body: {}, jar: victim.jar });
        const hers = async () => (await db.select().from(schema.suggestionShows).where(and(eq(schema.suggestionShows.viewerId, victim.id), eq(schema.suggestionShows.hostId, sug.id))))[0];
        const untouched = await hers();
        const stranger = await newPerson("stranger");
        await asApp("/api/app/suggestions/seen", { body: { day, places: [1, 2, 3, 4, 5, 6] }, jar: stranger.jar });
        for (const place of [1, 2, 3, 4, 5, 6]) await asApp("/api/app/suggestions/opened", { body: { day, place }, jar: stranger.jar });
        await asApp("/api/app/suggestions/hide", { body: { handle: sug.handle }, jar: stranger.jar });
        const after2 = await hers();
        check("the second person has a line for that host, not seen and not opened", untouched !== undefined && untouched.seenAt === null && untouched.openedAt === null);
        check("a stranger's steps leave it exactly as it was, and the host is still suggested to her", after2 !== undefined && after2.seenAt === null && after2.openedAt === null && (await home(victim.jar)).body?.suggested?.hosts.some((h) => h.handle === sug.handle) === true);
        check("'hide' needs a handle", refusal(await asApp("/api/app/suggestions/hide", { body: {}, jar: fresh.jar })) === "not_valid");
        const hide = await asApp("/api/app/suggestions/hide", { body: { handle: sug.handle }, jar: fresh.jar });
        check("'hide' takes the host out of the row", hide.status === 200 && (await home(fresh.jar)).body?.suggested?.hosts.some((h) => h.handle === sug.handle) === false);
      }
      check("a step that does not exist is not found", refusal(await asApp("/api/app/suggestions/else", { body: {}, jar: fresh.jar })) === "not_found");
      check("a browser cannot take a step", refusal(await asBrowser("/api/app/suggestions/make", { body: {}, jar: fresh.jar })) === "not_the_app");
      // A paused person gets none, and none are made for them.
      const paused = await newPerson("paused");
      await db.update(schema.user).set({ pausedAt: new Date() }).where(eq(schema.user.id, paused.id));
      const pausedMake = await asApp("/api/app/suggestions/make", { body: {}, jar: paused.jar });
      const madeFor = await db.select().from(schema.suggestionDays).where(eq(schema.suggestionDays.viewerId, paused.id));
      check("a paused person may look at the home page, gets no suggestions, and none are made", (await home(paused.jar)).body?.suggested === null && pausedMake.status === 200 && madeFor.length === 0);
    }

    // ----------------------------------------------------------------------
    console.log("\n8. Photos: who may see which");
    {
      const stranger = await newPerson("looker");
      const open = await asApp(`/api/app/photos/${hostAPhoto}`);
      check("an approved, visible host's photo is open to anyone, signed in or not", open.status === 200 && open.headers["content-type"] === "image/jpeg" && open.bytes.toString() === "photo");
      check("nothing on the way, and nothing of the phone's own, may store it; the app may keep it in memory for five minutes", open.headers["cache-control"] === "private, no-store" && open.headers["x-connect-keep"] === "300");
      check("nothing in it may run", open.headers["x-content-type-options"] === "nosniff" && String(open.headers["content-security-policy"]).includes("sandbox"));
      const hidden = await asApp(`/api/app/photos/${custPhoto}`);
      check("a customer's photo is not for someone not signed in", hidden.status === 404 && refusal(hidden) === "not_found" && String(hidden.headers["cache-control"]).includes("no-store"));
      check("nor for a signed-in stranger", refusal(await asApp(`/api/app/photos/${custPhoto}`, { jar: stranger.jar })) === "not_found");
      const forHost = await asApp(`/api/app/photos/${custPhoto}`, { jar: hostC.jar });
      check("it is for a host the customer has asked, and is never kept, not even in the app's memory", forHost.status === 200 && forHost.bytes.toString() === "photo" && forHost.headers["cache-control"] === "private, no-store" && forHost.headers["x-connect-keep"] === undefined);
      // A host who has to accept the terms again is a guest to the photos, as on the website, until she has.
      await db.update(schema.user).set({ termsVersion: "older" }).where(eq(schema.user.id, hostC.id));
      check("a host with '18 and terms' to do again is not handed a customer's photo", refusal(await asApp(`/api/app/photos/${custPhoto}`, { jar: hostC.jar })) === "not_found");
      check("but still gets a photo anyone may see", (await asApp(`/api/app/photos/${hostAPhoto}`, { jar: hostC.jar })).status === 200);
      await db.update(schema.user).set({ termsVersion: TERMS_VERSION }).where(eq(schema.user.id, hostC.id));
      check("and for the customer themselves", (await asApp(`/api/app/photos/${custPhoto}`, { jar: cust.jar })).status === 200);
      // Rule from the plan: the founder's wider view is never given through the app.
      await db.insert(schema.admins).values({ userId: stranger.id });
      check("an admin gets no wider view through the app", refusal(await asApp(`/api/app/photos/${custPhoto}`, { jar: stranger.jar })) === "not_found");
      await db.delete(schema.admins).where(eq(schema.admins.userId, stranger.id));
      check("a photo that does not exist, and an id that is not one, are the same 'not found'", refusal(await asApp(`/api/app/photos/${randomUUID()}`, { jar: cust.jar })) === "not_found" && refusal(await asApp("/api/app/photos/not-an-id", { jar: cust.jar })) === "not_found");
      check("a browser cannot fetch a photo through the app's address", refusal(await asBrowser(`/api/app/photos/${hostAPhoto}`)) === "not_the_app");
      // A host whose page is hidden: her photo is no longer open.
      await db.update(schema.hostProfiles).set({ hidden: true }).where(eq(schema.hostProfiles.userId, hostA.id));
      check("once her page is hidden, a host's photo is no longer open to a stranger", refusal(await asApp(`/api/app/photos/${hostAPhoto}`, { jar: stranger.jar })) === "not_found");
      const followedNow = (await home(cust.jar)).body?.followed.hosts.find((h) => h.name === hostA.displayName);
      check("and a followed host whose page is hidden is listed by name only", followedNow !== undefined && followedNow.handle === null && followedNow.photoId === null && followedNow.available === false);
      await db.update(schema.hostProfiles).set({ hidden: false }).where(eq(schema.hostProfiles.userId, hostA.id));

      // (plans/45-phone-apps/09a-what-is-built-put-right.md, decision 6.) A customer paused while a call with this host
      // is under way: a pause cancels only calls that have not started, so the call stays on her home page and in her
      // Calls. Nothing about him goes with it any more: not what he wrote, not his ID mark, not his photo's id. And the
      // photo's own address refuses her, since a phone may still hold the id. (Last here: it puts a call under way.)
      const underWay = await call({ hostId: hostC.id, customerId: cust.id, startsInMinutes: -5, words: "Written when asking for the call under way" });
      const [idCheck] = await db.insert(schema.identityChecks).values({ userId: cust.id, stripeSessionId: `vs_check_${RUN}_underway`, status: "verified", adult: true, checkedAt: now }).returning({ id: schema.identityChecks.id });
      const onHome = async () => (await home(hostC.jar)).body?.calls.find((c) => c.id === underWay.id);
      const inCalls = async () => {
        const reply = await asApp("/api/app/calls?kind=coming&page=1", { jar: hostC.jar });
        return reply.status === 200 ? (reply.json as AppCalls).calls.find((c) => c.id === underWay.id) : undefined;
      };
      const photoFor = (jar: Jar) => asApp(`/api/app/photos/${custPhoto}`, { jar });
      type Row = Awaited<ReturnType<typeof onHome>>;
      const withDetails = (row: Row) => row !== undefined && row.hosting === true && row.about?.words === "Written when asking for the call under way" && row.about.idConfirmed === true && row.photoId === custPhoto;
      const bare = (row: Row) => row !== undefined && row.hosting === true && row.name === cust.name && !("about" in row) && row.photoId === null;
      // The note she keeps about him, as the call's own page hands it to her (null when it is withheld; undefined when the page could not be read).
      await db.insert(schema.hostNotes).values({ hostId: hostC.id, customerId: cust.id, text: "A note for the call under way" }).onConflictDoNothing();
      const noteOf = async () => {
        const reply = await asApp(`/api/app/calls/${underWay.id}`, { jar: hostC.jar });
        return reply.status === 200 ? ((reply.json as { about: { text: string } | null }).about?.text ?? null) : undefined;
      };
      try {
        const noteOnPage = await noteOf();
        check("(and the call's own page hands her the note she keeps about him)", typeof noteOnPage === "string" && noteOnPage.length > 0, String(noteOnPage));
        check("(as things stand, the call under way carries what he wrote, his ID mark and his photo's id, on Home and in Calls)", withDetails(await onHome()) && withDetails(await inCalls()) && (await photoFor(hostC.jar)).status === 200);
        await db.update(schema.user).set({ pausedAt: new Date() }).where(eq(schema.user.id, cust.id));
        const during = await home(hostC.jar);
        check("a customer paused during a call that is under way: the row stays on the host's home page, without his words, his ID mark or his photo", bare(during.body?.calls.find((c) => c.id === underWay.id)) && !during.reply.text.includes("Written when asking for the call under way") && !during.reply.text.includes(custPhoto), JSON.stringify(during.body?.calls.find((c) => c.id === underWay.id)).slice(0, 200));
        check("the same in her Calls", bare(await inCalls()));
        check("nor does the call's own page hand her the note she keeps about him", noteOnPage !== undefined && (await noteOf()) === null, String(await noteOf()));
        const refusedPhoto = await photoFor(hostC.jar);
        check("and the photo's own address refuses her, as for any photo that is not hers to see", refusedPhoto.status === 404 && refusal(refusedPhoto) === "not_found" && refusedPhoto.bytes.toString() !== "photo");
        check("(he still gets his own photo)", (await photoFor(cust.jar)).status === 200);
        await db.update(schema.user).set({ pausedAt: null }).where(eq(schema.user.id, cust.id));
        // A host whose own pause is the only thing in the way keeps what is hers.
        await db.update(schema.user).set({ pausedAt: new Date() }).where(eq(schema.user.id, hostC.id));
        check("a paused host keeps what is hers while her own pause is the only thing in the way: the details and the photo", withDetails(await onHome()) && withDetails(await inCalls()) && (await photoFor(hostC.jar)).status === 200);
        await db.update(schema.user).set({ pausedAt: new Date() }).where(eq(schema.user.id, cust.id));
        check("but not once the customer is paused as well", bare(await onHome()) && bare(await inCalls()) && refusal(await photoFor(hostC.jar)) === "not_found");
        await db.update(schema.user).set({ pausedAt: null }).where(inArray(schema.user.id, [cust.id, hostC.id]));
        check("with the pauses lifted, everything about him is back beside the call", withDetails(await onHome()) && withDetails(await inCalls()) && (await photoFor(hostC.jar)).status === 200);
      } finally {
        await db.update(schema.user).set({ pausedAt: null }).where(inArray(schema.user.id, [cust.id, hostC.id]));
        await db.delete(schema.identityChecks).where(eq(schema.identityChecks.id, idCheck.id));
      }
    }

    // ----------------------------------------------------------------------
    console.log("\n9. The home page in order (plans/69, part 5): the same on the website and in the app");
    {
      const both = await asHost(await newPerson("both"), "both", `Both ${RUN}`);
      const web = await inBrowser(both);
      const cardOn = (html: string) => html.match(/data-next-call="([^"]+)"/)?.[1] ?? null;
      const look = async () => {
        const [app, site] = await Promise.all([home(both.jar), web("/")]);
        return { app: app.body, text: app.reply.text, site };
      };

      // The urgent call: the server's yes or no, the same one that puts the card on the website's page.
      const hosted = await call({ hostId: both.id, customerId: other.id, startsInMinutes: 16, words: `Words for the urgent call ${RUN}` });
      let seen = await look();
      check("16 minutes before a call she hosts: the app is told it is next and not urgent, and the website has no card", seen.app?.next?.id === hosted.id && seen.app.next.urgent === false && cardOn(seen.site.html) === null, `${JSON.stringify(seen.app?.next)} / ${cardOn(seen.site.html)}`);
      check("with no card, the call still carries its customer's details, for its row in the calendar (choice F4)", seen.app?.calls.find((c) => c.id === hosted.id)?.about?.words === `Words for the urgent call ${RUN}`);
      await moveTo(hosted.id, 15);
      seen = await look();
      check("15 minutes before it: urgent in the app, and the website's card is about the same call", seen.app?.next?.id === hosted.id && seen.app.next.urgent === true && cardOn(seen.site.html) === hosted.id, `${JSON.stringify(seen.app?.next)} / ${cardOn(seen.site.html)}`);
      const sooner = await call({ hostId: hostA.id, customerId: both.id, startsInMinutes: 12 });
      seen = await look();
      check("with a call she booked that is sooner, both name the sooner one, and only one", seen.app?.next?.id === sooner.id && seen.app.next.urgent === true && cardOn(seen.site.html) === sooner.id && seen.site.html.split("data-next-call=").length === 2, `${seen.app?.next?.id === sooner.id} / ${cardOn(seen.site.html) === sooner.id}`);
      await moveTo(sooner.id, -3 * 60);
      await moveTo(hosted.id, -5);
      seen = await look();
      check("during the call it stays urgent, and the website's card stays", seen.app?.next?.id === hosted.id && seen.app.next.urgent === true && cardOn(seen.site.html) === hosted.id && seen.site.words.includes("It is time for your call"));
      await moveTo(hosted.id, -40);
      seen = await look();
      // She has never asked anyone for a call herself, so no line is said: the website shows the search box alone.
      const welcome = seen.site.html.match(/<section[^>]*data-welcome[\s\S]*?<\/section>/)?.[0] ?? "";
      check("after its booked end no call is next in the app and the website has no card; neither says a line, and the website has the search box", seen.app?.next === null && cardOn(seen.site.html) === null && seen.app.noCall === null && welcome.includes('action="/search"') && !welcome.includes("<p"), `${seen.app?.noCall} / ${words(welcome).slice(0, 80)}`);

      // The requests to her: the times newest first, in the same order on both. The two who share a time have never had a
      // call with her, so they stand in the order they asked (plans/100-regulars-first-on-requests.md): r1, then r2.
      const r1 = await waitingRequest(both.id, other.id, 2 * 24 * 60, "");
      const r2 = await waitingRequest(both.id, cust.id, 2 * 24 * 60, "");
      await db.update(schema.bookings).set({ startsAt: r1.startsAt, endsAt: r1.endsAt }).where(eq(schema.bookings.id, r2.id));
      const r3 = await waitingRequest(both.id, other.id, 5 * 24 * 60, "");
      for (const [row, minutesAgo] of [[r1, 3], [r2, 1], [r3, 2]] as const) await db.update(schema.bookings).set({ requestedAt: new Date(now.getTime() - minutesAgo * MINUTE) }).where(eq(schema.bookings.id, row.id));
      seen = await look();
      const listAt = seen.site.html.indexOf('data-request-list="home"');
      const onSite = listAt < 0 ? [] : [...seen.site.html.slice(listAt).matchAll(/data-request="([^"]+)"/g)].map((m) => m[1]);
      const inApp = seen.app?.toAnswer.shown.map((r) => r.id) ?? [];
      // (The website's sentence "You have 3 requests …" went with plans/143, part 1: the requests are right under the heading.)
      const inGroups = seen.app?.toAnswer.groups?.flatMap((group) => group.requests.map((r) => r.id)) ?? [];
      check("three requests at two times: the app lists them in the website's order, the time with the newest request first, and inside it whoever asked first; the rows with the buttons are the same ones", inApp.join() === [r1.id, r2.id, r3.id].join() && onSite.join() === inApp.join() && inGroups.join() === inApp.join() && seen.app?.toAnswer.count === 3 && !seen.site.words.includes("waiting for my answer"), `app ${inApp.length}, with buttons ${inGroups.length}, website ${onSite.length}`);
      check("no welcome line once she has requests to answer, on either", seen.app?.noCall === null && !seen.site.html.includes("data-welcome"));
      // Plans/100: the customer who asked last has had one call with her that both joined. He now stands first for the
      // time he shares, in the app and on the website, and his request says so; the other's says nothing.
      {
        const before = await call({ hostId: both.id, customerId: cust.id, startsInMinutes: -40 * 24 * 60 });
        await db.insert(schema.attendanceEvents).values([both.id, cust.id].map((identity) => ({ provider: "apphomecheck", providerEventId: randomUUID(), callId: before.id, type: "participant_joined", participantIdentity: identity, providerTime: before.startsAt, payload: "{}" })));
        const again = await look();
        const at = again.site.html.indexOf('data-request-list="home"');
        const siteOrder = at < 0 ? [] : [...again.site.html.slice(at).matchAll(/data-request="([^"]+)"/g)].map((m) => m[1]);
        const shown = again.app?.toAnswer.shown ?? [];
        check("someone she has had a call with stands first for the time he shares, in the app and on the website", shown.map((r) => r.id).join() === [r2.id, r1.id, r3.id].join() && siteOrder.join() === shown.map((r) => r.id).join(), shown.map((r) => r.id.slice(0, 4)).join());
        check("his request says how often they have talked and when last; the others say nothing", shown[0]?.callsBefore === 1 && shown[0].lastCallAt === before.startsAt.toISOString() && shown.slice(1).every((r) => r.callsBefore === 0 && r.lastCallAt === null), JSON.stringify(shown.map((r) => r.callsBefore)));
        // Taken away again: what follows was written without it.
        await db.delete(schema.attendanceEvents).where(eq(schema.attendanceEvents.callId, before.id));
        await db.delete(schema.bookings).where(eq(schema.bookings.callId, before.id));
        await db.delete(schema.calls).where(eq(schema.calls.id, before.id));
      }

      // The calendar: the calls, the times asked for, and her own requests that are alive.
      const mineSoon = await waitingRequest(hostB.id, both.id, 3 * 24 * 60, "");
      const mineFar = await waitingRequest(hostB.id, both.id, 20 * 24 * 60, "");
      const mineEnded = await waitingRequest(hostB.id, both.id, 4 * 24 * 60, "");
      await db.update(schema.bookings).set({ stage: "declined", endedAt: new Date(), endedReason: "declined by the host" }).where(eq(schema.bookings.id, mineEnded.id));
      seen = await look();
      const handed = seen.site.handed;
      const asLines = (list: unknown[] | undefined, parts: string[]) => (list ?? []).map((one) => parts.map((part) => String((one as Record<string, unknown>)[part])).join("|")).join("\n");
      check("the calendar holds the same calls on the website and in the app", handed !== null && seen.app !== null && seen.app.calls.length === 2 && seen.app.calls.map((c) => c.id).sort().join() === handed.calls.map((c) => c.id).sort().join(), `${seen.app?.calls.length} / ${handed?.calls.length}`);
      check("the same times asked for, each with how many asked", seen.app?.calendar.asks.length === 2 && asLines(seen.app.calendar.asks, ["startsAt", "endsAt", "count"]) === asLines(handed?.asks, ["startsAt", "endsAt", "count"]), asLines(handed?.asks, ["startsAt", "count"]));
      const ownParts = ["id", "name", "startsAt", "endsAt", "words"];
      check(
        "and the same requests of her own: the one in three days and the one far ahead, each with the host's name and how it stands; never the one that has ended",
        // (The ended one is in "My requests", among those that got a "no": checked below. It is never in the calendar.)
        seen.app?.calendar.own.length === 2 && seen.app.calendar.own.map((ask) => ask.id).sort().join() === [mineSoon.id, mineFar.id].sort().join() && asLines(seen.app.calendar.own, ownParts) === asLines(handed?.own, ownParts) && seen.app.calendar.own.every((ask) => ask.name === hostB.displayName && ask.words === "waiting for the host's answer") && !JSON.stringify(seen.app.calendar).includes(mineEnded.id),
        asLines(seen.app?.calendar.own, ["id", "words"]),
      );
      // plans/141, part 3: the one that got a "no" a moment ago is listed under her requests, with how it ended, and no host to open (plans/142: the link "Choose another time" is gone, also for apps built before).
      const gotNo = seen.app?.ownRequests?.ended ?? [];
      check("\"My requests\" lists the two that wait, soonest first, and the one that got a \"no\" with how it ended and no host to open", seen.app?.ownRequests?.rows.map((r) => r.id).join() === [mineSoon.id, mineFar.id].join() && gotNo.length === 1 && gotNo[0].id === mineEnded.id && gotNo[0].name === hostB.displayName && gotNo[0].words.length > 5 && gotNo[0].words[0] === gotNo[0].words[0].toUpperCase() && gotNo[0].handle === null && seen.app?.ownRequests?.chooseAnother === "Choose another time" && Object.keys(gotNo[0]).sort().join(",") === "handle,id,name,photoId,startsAt,words", JSON.stringify(gotNo));
      // plans/142, rule C, as plans/143 left it: what waits for a person's own choice is sent as the top rows of "Your
      // requests", and a move of a booked call is on its call.
      {
        const openAllWeek = async (hostId: string) => {
          await db.insert(schema.hostCalendars).values({ userId: hostId, timeZone: "America/New_York", lengths: "15,30", noticeHours: 24, noticeMinutes: 1440, horizonWeeks: 2, breakMinutes: 5 }).onConflictDoNothing();
          if ((await db.select({ id: schema.weeklyHours.id }).from(schema.weeklyHours).where(eq(schema.weeklyHours.hostId, hostId)).limit(1)).length === 0) await db.insert(schema.weeklyHours).values([1, 2, 3, 4, 5, 6, 7].map((weekday) => ({ hostId, weekday, startMinute: 0, endMinute: 1440 })));
        };
        await openAllWeek(hostB.id);
        await openAllWeek(both.id);
        // As a customer: times Host B proposed in place of the request that ended, and a time Host B keeps for her.
        const [keptOpen] = await db.insert(schema.keptTimes).values({ hostId: hostB.id, customerId: both.id, startsAt: new Date(Math.floor((Date.now() + 7 * 24 * 60 * MINUTE) / 1000) * 1000), lengthMinutes: 30 }).returning();
        const [proposal] = await db.insert(schema.timeProposals).values({ hostId: hostB.id, customerId: both.id, proposedBy: "host", bookingId: mineEnded.id, lengthMinutes: 30, expiresAt: new Date(Date.now() + 24 * 60 * MINUTE) }).returning();
        // A move of a booked call, both ways round (plans/143-home-rows-say-what-they-are.md, rule A). As a host: a customer
        // proposed other times (two hours, three days on) for a call she hosts, twelve days on. As a customer: Host B
        // proposed other times for a call she booked.
        const hosted = await call({ hostId: both.id, customerId: cust.id, startsInMinutes: 12 * 24 * 60 });
        const [toMove] = await db.insert(schema.timeProposals).values({ hostId: both.id, customerId: cust.id, proposedBy: "customer", callId: hosted.id, lengthMinutes: 30, expiresAt: new Date(hosted.startsAt.getTime() - 60 * MINUTE) }).returning();
        const marked = new Date(Math.ceil((Date.now() + 3 * 24 * 60 * MINUTE) / (15 * MINUTE)) * 15 * MINUTE);
        await db.insert(schema.timeProposalStretches).values({ proposalId: toMove.id, startsAt: marked, endsAt: new Date(marked.getTime() + 120 * MINUTE) });
        const bookedByHer = await call({ hostId: hostB.id, customerId: both.id, startsInMinutes: 13 * 24 * 60 });
        const [fromHost] = await db.insert(schema.timeProposals).values({ hostId: hostB.id, customerId: both.id, proposedBy: "host", callId: bookedByHer.id, lengthMinutes: 30, expiresAt: new Date(bookedByHer.startsAt.getTime() - 60 * MINUTE) }).returning();
        await db.insert(schema.timeProposalStretches).values({ proposalId: fromHost.id, startsAt: new Date(marked.getTime() + 24 * 60 * MINUTE), endsAt: new Date(marked.getTime() + 26 * 60 * MINUTE) });
        const listReply = await asApp("/api/app/requests", { jar: both.jar });
        const listBefore = listReply.json as AppRequests;
        const waitingListed = listReply.status === 200 ? listBefore.groups.flatMap((group) => group.requests).length : NaN;
        const top = (await home(both.jar)).body;
        const own = top?.ownRequests?.choices ?? [];
        const keys = (one: object | undefined) => Object.keys(one ?? {}).sort().join(",");
        // Rule C3: the row names the time the host cannot do, the one that was asked for, with its hour.
        check(
          "\"My requests\" has the proposed times first, with the time of the request they answer: the host's name, \"Cannot do \", that time, a full stop, the link \"Proposed other times\", and nothing else",
          own.length === 2 && own[0].id === proposal.id && own[0].kind === "proposal" && own[0].name === hostB.displayName && own[0].before === "Cannot do " && own[0].at === mineEnded.startsAt.toISOString() && own[0].after === "." && own[0].button === "Proposed other times" && own[0].handle === null && keys(own[0]) === "after,at,before,button,handle,id,kind,name,photoId",
          JSON.stringify(own),
        );
        check("then the time the host keeps for her: its moment, \"Book it\", and the host's page to book it on", own[1]?.id === keptOpen.id && own[1].kind === "kept" && own[1].name === hostB.displayName && own[1].before === "Keeping " && own[1].at === keptOpen.startsAt.toISOString() && own[1].after === " for you" && own[1].button === "Book it" && own[1].handle === hostB.handle, JSON.stringify(own[1] ?? null));
        // The same time as a row of its own near the top (the founder, 24 December 2026): an app of today draws it there only.
        const apart = top?.setAside ?? [];
        check(
          "and that time is sent as a row of its own too: the host's name, \" set aside \", its moment, \" just for you\", and the host's page to book it on; times she proposed are not among these",
          apart.length === 1 && apart[0].id === keptOpen.id && apart[0].name === hostB.displayName && apart[0].before === " set aside " && apart[0].at === keptOpen.startsAt.toISOString() && apart[0].after === " just for you" && apart[0].handle === hostB.handle && keys(apart[0]) === "after,at,before,handle,id,name,said",
          JSON.stringify(apart),
        );
        // Rule A: the move is on its call, for the one who has to choose, whichever of the two that is.
        const rows = top?.upcoming?.calls ?? [];
        const asHost = rows.find((c) => c.id === hosted.id);
        const asCustomer = rows.find((c) => c.id === bookedByHer.id);
        check(
          "a move of a call she hosts is on that call under \"Upcoming calls\": the customer's name, \"asks to move this call\" as the link, and the proposal to open",
          asHost?.hosting === true && asHost.move?.id === toMove.id && asHost.move.words === `${cust.name} asks to move this call` && keys(asHost.move) === "id,words" && keys(asHost) === "hosting,id,minutes,move,name,photoId,startsAt",
          JSON.stringify(asHost ?? null),
        );
        check("the same the other way round: a move her host proposed is on the call she booked, by the name on the host's page", asCustomer?.hosting === false && asCustomer.move?.id === fromHost.id && asCustomer.move.words === `${hostB.displayName} asks to move this call`, JSON.stringify(asCustomer ?? null));
        check("and in neither box of requests: not in \"My requests\", not in \"Requests for me\"", !own.some((one) => one.id === toMove.id || one.id === fromHost.id) && top?.toAnswer.choices?.length === 0 && !JSON.stringify(top.toAnswer).includes(toMove.id) && !JSON.stringify(top.ownRequests).includes(fromHost.id), JSON.stringify(top?.toAnswer.choices));
        const number = (title: string | undefined) => Number(title?.match(/\((\d+)\)/)?.[1] ?? NaN);
        check("nor on top of her list of requests, whose title counts only requests again", listReply.status === 200 && Array.isArray(listBefore.groups) && !("withChoices" in listBefore) && !listReply.text.includes(toMove.id) && number(listBefore.title) === waitingListed, `${waitingListed} | ${listBefore.title}`);
        // The one who proposed has no such line: the customer who asked to move the call sees the call, and nothing to choose.
        const proposer = (await home(cust.jar)).body;
        check("the one who proposed sees no such line on any call, and no row about it", proposer !== null && proposer.upcoming?.calls.every((c) => c.move === null) === true && !JSON.stringify(proposer.upcoming).includes(toMove.id) && !JSON.stringify(proposer.ownRequests).includes(toMove.id) && proposer.calls.some((c) => c.id === hosted.id), JSON.stringify(proposer?.upcoming?.calls.map((c) => c.move)));
        // A later call with a move waiting is among the rows. Six sooner calls: the home reads only the next six, and
        // the calendar's days are around today, so the two calls twelve and thirteen days on are read by their ids.
        const sooner = [];
        for (const hours of [20, 21, 22, 23, 24, 25]) sooner.push(await call({ hostId: both.id, customerId: other.id, startsInMinutes: hours * 60 }));
        const later = (await home(both.jar)).body?.upcoming;
        check(
          "with six sooner calls, the two calls with a move waiting are still among the rows, under the five soonest, each with its line; and \"more calls\" is said as before",
          later?.calls.length === 7 && later.calls.slice(0, 5).map((c) => c.id).join() === sooner.slice(0, 5).map((c) => c.id).join() && later.calls.slice(0, 5).every((c) => c.move === null) && later.calls[5].id === hosted.id && later.calls[5].move?.id === toMove.id && later.calls[6].id === bookedByHer.id && later.calls[6].move?.id === fromHost.id && later.more === "More calls are on your calendar.",
          JSON.stringify(later?.calls.map((c) => [c.id.slice(0, 4), c.move?.id.slice(0, 4) ?? null])),
        );
        // Over: the proposals are taken away and the kept time removed. Nothing is sent any more.
        await db.delete(schema.timeProposals).where(inArray(schema.timeProposals.id, [proposal.id, toMove.id, fromHost.id]));
        await db.delete(schema.keptTimes).where(eq(schema.keptTimes.id, keptOpen.id));
        const gone = (await home(both.jar)).body;
        check("once nothing waits for her choice, no row is sent, no call has such a line, and only the five soonest calls are rows", gone?.ownRequests?.choices?.length === 0 && gone.setAside?.length === 0 && gone.toAnswer.choices?.length === 0 && gone.upcoming?.calls.length === 5 && gone.upcoming.calls.every((c) => c.move === null), JSON.stringify(gone?.upcoming?.calls.map((c) => c.move)));
        const madeHere = [hosted.id, bookedByHer.id, ...sooner.map((one) => one.id)];
        await db.delete(schema.bookings).where(inArray(schema.bookings.callId, madeHere));
        await db.delete(schema.calls).where(inArray(schema.calls.id, madeHere));
      }
      check("the old list of a person's requests is gone from the app's answer", seen.app !== null && !("requests" in seen.app));

      // Someone who has nothing but a request of their own (choice F2).
      const asker = await newPerson("asker");
      const askerWeb = await inBrowser(asker);
      const only = await waitingRequest(hostB.id, asker.id, 2 * 24 * 60, "");
      const alone = { app: (await home(asker.jar)).body, site: await askerWeb("/") };
      check("someone with nothing but a request of their own has the calendar in the app, as on the website, and no welcome line", alone.app?.calendar.shown === true && alone.app.calls.length === 0 && alone.app.calendar.own.length === 1 && alone.app.calendar.own[0].id === only.id && alone.app.noCall === null && alone.site.html.includes("data-calendar") && !alone.site.html.includes("data-welcome"));
      await db.update(schema.bookings).set({ stage: "declined", endedAt: new Date(), endedReason: "declined by host" }).where(eq(schema.bookings.id, only.id));
      const after = { app: (await home(asker.jar)).body, site: await askerWeb("/") };
      const afterWelcome = words(after.site.html.match(/<section[^>]*data-welcome[\s\S]*?<\/section>/)?.[0] ?? "");
      check("once it was declined: no calendar, and the line for someone who has asked before, on both", after.app?.calendar.shown === false && after.app.calendar.own.length === 0 && after.app.noCall === "You have no call coming up. Find a host to ask for one." && !after.site.html.includes("data-calendar") && afterWelcome.includes(after.app.noCall), `${after.app?.noCall} / ${afterWelcome.slice(0, 80)}`);
    }

    // ----------------------------------------------------------------------
    console.log("\n10. My member time, by the apps' own rule (plans/69, choice X)");
    {
      const club = await asHost(await person("club"), "club", `Club ${RUN}`);
      await goOnline(club.id);
      const fan = await newPerson("fan");
      const fanWeb = await inBrowser(fan);
      const monthEnds = new Date(Math.floor((Date.now() + 25 * DAY) / 1000) * 1000);
      const [membership] = await db.insert(schema.memberships).values({ hostId: club.id, customerId: fan.id, status: "active", period: 1, since: new Date(Date.now() - 5 * DAY) }).returning({ id: schema.memberships.id });
      const [agreement] = await db.insert(schema.membershipAgreements).values({ membershipId: membership.id, requestId: randomUUID(), kind: "joined", offerVersion: 1, pricePer15Cents: 750, minutes: 120, firstMonthNumber: 1, at: new Date(Date.now() - 5 * DAY) }).returning({ id: schema.membershipAgreements.id });
      // A running month of $60.00 at $7.50 per 15 minutes, with $22.50 still free: 45 minutes.
      const [month] = await db
        .insert(schema.membershipMonths)
        .values({ membershipId: membership.id, period: 1, number: 1, agreementId: agreement.id, originKey: `apphome-${RUN}-month`, pricePer15Cents: 750, includedMinutes: 120, totalCents: 6000, feePercentBps: 0, feeFixedCents: 0, feeForeignCardBps: 0, status: "running", freeCents: 2250, usedCents: 3750, startsAt: new Date(Date.now() - 5 * DAY), endsAt: monthEnds } as typeof schema.membershipMonths.$inferInsert)
        .returning({ id: schema.membershipMonths.id });
      await db.update(schema.memberships).set({ currentMonthId: month.id, agreementId: agreement.id }).where(eq(schema.memberships.id, membership.id));
      // Memberships are on for this one host (unless they are on for everyone); the apps' switch is moved below. Both are put back.
      if (switchBefore.memberships !== "everyone") await setSwitches({ memberships: "named", membershipsHosts: [...(switchBefore.memberships === "named" ? switchBefore.membershipsHosts : []), club.id] });
      const setMonth = (values: Partial<typeof schema.membershipMonths.$inferInsert>) => db.update(schema.membershipMonths).set(values).where(eq(schema.membershipMonths.id, month.id));
      const paidFor = { status: "running", freeCents: 2250, usedCents: 3750 };
      // The table's own rule: a month that is only held has nothing in any place yet.
      const onlyHeld = { status: "held", freeCents: 0, usedCents: 0 };
      const stand = async (position: "on" | "use_only" | "off", values: Partial<typeof schema.membershipMonths.$inferInsert>) => {
        await setSwitches({ appMemberships: position });
        await setMonth(values);
        const site = await fanWeb("/");
        const section = site.html.match(/<section[^>]*data-member-time[\s\S]*?<\/section>/)?.[0] ?? "";
        const answer = (await home(fan.jar)).body;
        return { lines: answer?.memberTime ?? null, title: answer?.memberTimeTitle, section, said: words(section) };
      };
      const onPaid = await stand("on", paidFor);
      const line = onPaid.lines?.[0];
      check(
        "a member with 45 minutes left has one line in the app: the host by the name on her page, her page, the time left, the day the month ends, and a booking is offered",
        onPaid.lines?.length === 1 && line !== undefined && Object.keys(line).sort().join(",") === "book,bookSaid,handle,left,line,name,photoId,until" && line.name === club.displayName && line.handle === club.handle && line.left === "45 minutes left" && line.until === monthEnds.toISOString() && line.book === true &&
          // (The same line as one whole sentence, and the button's word, for an app that can say them in the reader's language: plans/171, piece 4c.)
          JSON.stringify(line.line) === JSON.stringify([{ bold: "45 minutes" }, " left until ", { time: monthEnds.toISOString() }]) && line.bookSaid === "Book",
        JSON.stringify(onPaid.lines),
      );
      check("the website's line says the same", onPaid.section.includes(`data-member-line="${club.handle}"`) && onPaid.said.includes("45 minutes left until") && onPaid.said.includes(club.displayName) && onPaid.said.trimEnd().endsWith(" Book"), onPaid.said.slice(0, 120));
      const useOnlyPaid = await stand("use_only", paidFor);
      check("with \"use only\", a month that is paid for still offers a booking", useOnlyPaid.lines?.length === 1 && useOnlyPaid.lines[0].book === true);
      const onHeld = await stand("on", onlyHeld);
      check("a month whose money is only held shows all of its time, and offers a booking where the app may take the payment (\"on\")", onHeld.lines?.length === 1 && onHeld.lines[0].left === "2 hours left" && onHeld.lines[0].book === true && onHeld.said.includes("2 hours left until"), JSON.stringify(onHeld.lines));
      const useOnlyHeld = await stand("use_only", onlyHeld);
      check("...and with \"use only\" the line stays without a booking: booking from that month would take the payment (the website still offers it)", useOnlyHeld.lines?.length === 1 && useOnlyHeld.lines[0].left === "2 hours left" && useOnlyHeld.lines[0].book === false && useOnlyHeld.said.trimEnd().endsWith(" Book"), JSON.stringify(useOnlyHeld.lines));
      const offPaid = await stand("off", paidFor);
      check("with memberships off for the apps there is no line in the app; the website keeps its own", offPaid.lines?.length === 0 && offPaid.section.includes(`data-member-line="${club.handle}"`), JSON.stringify(offPaid.lines));
      check("the box's heading is sent with \"on\" and with \"use only\", and not while memberships are off for the apps", onPaid.title === "My member time" && useOnlyPaid.title === "My member time" && offPaid.title === undefined, `${onPaid.title} / ${useOnlyPaid.title} / ${offPaid.title}`);
      // Where the website has no line, the app has none either: both read the one gathering.
      await db.insert(schema.blocks).values({ blockerId: fan.id, blockedId: club.id });
      const blocked = await stand("on", paidFor);
      await db.delete(schema.blocks).where(and(eq(schema.blocks.blockerId, fan.id), eq(schema.blocks.blockedId, club.id)));
      check("across a block there is no line, in the app or on the website", blocked.lines?.length === 0 && blocked.section === "");
      const tooLittle = await stand("on", { status: "running", freeCents: 700, usedCents: 5300 });
      check("nor when none of her lengths fits into what is left", tooLittle.lines?.length === 0 && tooLittle.section === "");
      const back = await stand("on", paidFor);
      check("with all of that put back the line is there again, and nobody else has one", back.lines?.length === 1 && back.lines[0].book === true && (await home(cust.jar)).body?.memberTime.length === 0);
      await setSwitches({ appMemberships: switchBefore.appMemberships, memberships: switchBefore.memberships, membershipsHosts: switchBefore.membershipsHosts });
    }

    // ----------------------------------------------------------------------
    console.log("\n11. Nothing about rating on the app's home; a person's own stars beside their past calls (plans/69, decision 5)");
    {
      const { rateCall } = await import("../src/lib/ratings/ratings");
      const rated = await asHost(await newPerson("rated"), "rated", `Rated ${RUN}`);
      const rater = await newPerson("rater");
      /** A call of theirs that happened: both were in it from its start to its end, and the room is closed. */
      const happened = async (startsInMinutes: number, more: { cancelled?: boolean } = {}) => {
        const row = await call({ hostId: rated.id, customerId: rater.id, startsInMinutes });
        if (more.cancelled) await db.update(schema.calls).set({ cancelledAt: new Date(row.startsAt.getTime() - 60 * MINUTE) }).where(eq(schema.calls.id, row.id));
        for (const identity of [rated.id, rater.id]) {
          const event = (type: string, providerTime: Date) => ({ provider: "livekit", providerEventId: `EV_${randomUUID()}`, callId: row.id, type, roomSessionId: `RM_apphome_${RUN}`, participantIdentity: identity, participantSessionId: `PA_${row.id.slice(0, 8)}_${identity.slice(-6)}`, providerTime, payload: "{}" });
          await db.insert(schema.attendanceEvents).values([event("participant_joined", row.startsAt), event("participant_left", row.endsAt)]);
        }
        return row;
      };
      const bothRated = await happened(-2 * 60);
      const onlyHost = await happened(-4 * 60);
      const open = await happened(-6 * 60);
      const cancelled = await happened(-8 * 60, { cancelled: true });
      const tooLate = await happened(-8 * 24 * 60);
      const past = async (jar: Jar) => {
        const answer = await asApp("/api/app/calls?kind=past&page=1", { jar });
        const list = answer.status === 200 ? (answer.json as AppCalls).calls : [];
        return { list, of: (id: string) => list.find((c) => c.id === id)?.ownRating };
      };
      await rateCall({ callId: bothRated.id, raterId: rater.id, stars: 5, now: new Date() });
      // What he is sent before the host rates anything: every part of his past calls, and of the calls on his home.
      const sentBefore = { past: JSON.stringify((await past(rater.jar)).list), home: JSON.stringify((await home(rater.jar)).body?.calls) };
      await rateCall({ callId: bothRated.id, raterId: rated.id, stars: 2, now: new Date() });
      await rateCall({ callId: onlyHost.id, raterId: rated.id, stars: 3, now: new Date() });

      const { reply, body } = await home(rater.jar);
      check(
        "the app's home says nothing about rating, though he has two calls he can still rate: no list of calls to rate, and no star or \"Rate\" beside any call",
        body !== null && !("toRate" in body) && body.calls.some((c) => c.id === open.id) && !body.calls.some((c) => "ownRating" in c || "rating" in c || "stars" in c) && !/\brate\b|your rating/i.test(reply.text),
      );
      const his = await past(rater.jar);
      // Not only the one part named for a rating: if the host's stars travelled in any part of a row, the row would have changed.
      check(
        "the host's two ratings changed nothing in what he is sent: his five past calls, and the calls on his home, are the same part for part",
        his.list.length === 5 && JSON.stringify(his.list) === sentBefore.past && JSON.stringify(body?.calls) === sentBefore.home,
        `${his.list.length} past calls`,
      );
      check("a past call he rated shows the 5 stars he gave, never the 2 the host gave him", his.of(bothRated.id) === 5);
      check("a call he can still rate is marked so, also the one only the host has rated; her 3 stars are nowhere", his.of(open.id) === "open" && his.of(onlyHost.id) === "open" && !his.list.some((c) => c.ownRating === 3 || c.ownRating === 2));
      check("a cancelled call, and one whose 7 days are over, carry no rating", his.of(cancelled.id) === null && his.of(tooLate.id) === null);
      const hers = await past(rated.jar);
      check("the host sees her own stars on the same calls, never his 5", hers.of(bothRated.id) === 2 && hers.of(onlyHost.id) === 3 && hers.of(open.id) === "open" && !hers.list.some((c) => c.ownRating === 5));
      const site = await (await inBrowser(rater))("/calls");
      const markOf = (id: string) => (site.html.match(new RegExp(`<tr[^>]*data-call="${id}"[\\s\\S]*?</tr>`))?.[0] ?? "").match(/data-own-rating="([^"]*)"/)?.[1];
      check('each of the five is what the website\'s "Past calls" shows in "My rating"', [bothRated, onlyHost, open, cancelled, tooLate].every((row) => markOf(row.id) === String(his.of(row.id) ?? "")), [bothRated, onlyHost, open, cancelled, tooLate].map((row) => `${markOf(row.id)}=${his.of(row.id)}`).join(" "));
      await rateCall({ callId: open.id, raterId: rater.id, stars: 1, now: new Date() });
      check('once he has rated it, "open" gives way to the star he gave', (await past(rater.jar)).of(open.id) === 1);
      const coming = await asApp("/api/app/calls?kind=coming&page=1", { jar: hostC.jar });
      check("a coming call never carries a rating", coming.status === 200 && (coming.json as AppCalls).calls.length > 0 && (coming.json as AppCalls).calls.every((c) => c.ownRating === null));
    }

    // ----------------------------------------------------------------------
    console.log("\n12. A host's dated notes and kept times, in the app (plans/69, part 6)");
    {
      const { writeDatedNote } = await import("../src/lib/people/dated-notes");
      // The words of the small form and of its two steps, in English, as this check signs in: the area "dated-notes",
      // with "Day" from the area "hours" and "Remove" from the area "cards" (plans/171, piece 3s).
      const { DATED_NOTES_WORDS } = await import("../src/lib/people/dated-note-words");
      const { HOURS_WORDS } = await import("../src/lib/home/hours-words");
      const { CARDS_WORDS } = await import("../src/lib/home/cards-words");
      const { say } = await import("../src/lib/home/say");
      const DATED_NOTE_WORDS = { ...DATED_NOTES_WORDS, day: HOURS_WORDS.day, remove: CARDS_WORDS.remove, text: (name: string) => say(DATED_NOTES_WORDS.text, { name }, "en") };
      const { NoteError } = await import("../src/lib/people/contacts");
      const { phoneProbe } = await import("./phone-probe");
      const nora = await asHost(await newPerson("nora"), "nora", `Nora Notes ${RUN}`);
      const sam = await newPerson("sam");
      const ben = await person("ben");
      const rival = await asHost(await newPerson("rival"), "rival", `Rival Host ${RUN}`);
      /** A call that happened: both were in it from its start to its end. Only such a call puts a person on "People I have talked to". */
      const tookPlace = async (hostId: string, customerId: string, startsInMinutes: number) => {
        const row = await call({ hostId, customerId, startsInMinutes });
        for (const identity of [hostId, customerId]) {
          const event = (type: string, providerTime: Date) => ({ provider: "livekit", providerEventId: `EV_${randomUUID()}`, callId: row.id, type, roomSessionId: `RM_apphome_${RUN}`, participantIdentity: identity, participantSessionId: `PA_${row.id.slice(0, 8)}_${identity.slice(-6)}`, providerTime, payload: "{}" });
          await db.insert(schema.attendanceEvents).values([event("participant_joined", row.startsAt), event("participant_left", row.endsAt)]);
        }
        return row;
      };
      const withSam = await tookPlace(nora.id, sam.id, -3 * 60);
      await tookPlace(nora.id, ben.id, -5 * 60);
      const rivals = await tookPlace(rival.id, sam.id, -7 * 60);
      const D = dayFromNow(2);
      const words = { app: `exam-${RUN}-written-in-the-app`, web: `birthday-${RUN}-written-on-the-website`, paused: `trip-${RUN}-written-while-paused`, far: `recital-${RUN}-thirty-days-ahead` };
      const all = Object.values(words);
      const results = async (callId: string, jar: Jar) => {
        const reply = await asApp(`/api/app/calls/${callId}/results`, { jar });
        return { reply, body: reply.status === 200 ? (reply.json as AppResults) : null };
      };
      const people = async (jar: Jar) => {
        const reply = await asApp("/api/app/contacts", { jar });
        return { reply, body: reply.status === 200 ? (reply.json as AppContacts) : null };
      };
      const said = (reply: Reply) => (reply.status === 200 ? (reply.json as { said?: string } | null)?.said : undefined);
      const sentence = (reply: Reply) => (reply.json as Refusal | null)?.error?.message;
      const stored = async (hostId: string) => (await db.select().from(schema.hostDatedNotes).where(eq(schema.hostDatedNotes.hostId, hostId))).map((note) => note.text).sort();
      const viaCall = `/api/app/calls/${withSam.id}`;
      // Both have the app on a phone (made-up registrations): what is written for a phone is counted below.
      const phones = [await phoneProbe(nora.id), await phoneProbe(sam.id)];
      probes.push(...phones);
      const rows = () => sql<number>`count(*)::int`;
      const queues = async () => ({
        emails: (await db.select({ n: rows() }).from(schema.emailOutbox).where(inArray(schema.emailOutbox.to, [nora.email, sam.email])))[0].n,
        messages: (await db.select({ n: rows() }).from(schema.messages).where(inArray(schema.messages.userId, [nora.id, sam.id])))[0].n,
        alerts: (await db.select({ n: rows() }).from(schema.phoneNotices).where(inArray(schema.phoneNotices.userId, [nora.id, sam.id])))[0].n,
      });
      const queuesBefore = await queues();

      const first = await results(withSam.id, nora.jar);
      check(
        "the call's results in the app have the small form beside the notepad, in the website's words, and no note yet",
        first.body?.note !== null && JSON.stringify(first.body?.datedNotes) === JSON.stringify({ title: DATED_NOTE_WORDS.title, hint: DATED_NOTE_WORDS.hint, day: DATED_NOTE_WORDS.day, text: DATED_NOTE_WORDS.text(sam.name), add: DATED_NOTE_WORDS.add, remove: DATED_NOTE_WORDS.remove, list: [] }),
        JSON.stringify(first.body?.datedNotes),
      );
      const wrote = await asApp(`${viaCall}/dated-note`, { body: { day: D, text: words.app }, jar: nora.jar });
      check("a note written in the app is saved, and the app is told so in the website's sentence", said(wrote) === "The note was saved. It will show on your calendar on that day." && said(wrote) === DATED_NOTE_WORDS.saved && Object.keys(wrote.json ?? {}).join(",") === "said", `${wrote.status} ${wrote.text.slice(0, 160)}`);
      const site = await inBrowser(nora);
      const onSite = await site(`/?day=${D}`);
      const siteNote = onSite.handed?.notes?.find((note) => note.text === words.app);
      check("it shows on the website's calendar on its day, about that customer; folded there (its text is not among the words of the page), and no account id is handed to the browser with it", siteNote?.day === D && siteNote.name === sam.name && Object.keys(siteNote).sort().join(",") === "day,id,name,text" && !onSite.words.includes(words.app), JSON.stringify(onSite.handed?.notes));
      // (Until plans/139-a-persons-box-and-notes.md, part 2, the website listed it under the notepad of that call's results page too.)
      const siteResults = await site(`/calls/${withSam.id}/results`);
      check("the website's results page of that call no longer lists notes with a date: her notes about the person are there, and this note is not", siteResults.text.includes("data-host-note") &&!siteResults.words.includes(words.app));

      // The other way round: written with the function the website's form calls.
      await writeDatedNote({ hostId: nora.id, customerId: sam.id, day: D, text: words.web, now: new Date() });
      const { reply: homeReply, body: homeBody } = await home(nora.jar, D);
      const appNotes = homeBody?.calendar.notes ?? [];
      const handedNow = (await site(`/?day=${D}`)).handed?.notes ?? [];
      check(
        "a note written on the website is on the app's calendar: both notes, each a day, the customer's name, the text and the person's mark, and nothing else",
        appNotes.length === 2 && appNotes.every((note) => Object.keys(note).sort().join(",") === "day,id,key,name,text" && note.day === D && note.name === sam.name && note.key !== "") && appNotes.map((note) => note.text).sort().join() === [words.app, words.web].sort().join() && homeBody?.calendar.shown === true,
        JSON.stringify(appNotes),
      );
      check("the same notes as the website's calendar is handed, part for part", handedNow.length === 2 && JSON.stringify(appNotes.map(({ id, day, name, text }) => ({ id, day, name, text }))) === JSON.stringify(handedNow), JSON.stringify(handedNow));
      check("no account id travels with them", !homeReply.text.includes(sam.id) && !homeReply.text.includes(nora.id));
      check("on another day's calendar they are not sent", (await home(nora.jar, dayFromNow(40))).body?.calendar.notes.length === 0);
      const listed = (await results(withSam.id, nora.jar)).body?.datedNotes?.list ?? [];
      check("the results screen lists both, each with its day written out", listed.length === 2 && listed.every((note) => note.day === D && /^[A-Z][a-z]{2}, [A-Z][a-z]{2} \d{1,2}, \d{4}$/.test(note.dayWords) && Object.keys(note).sort().join(",") === "day,dayWords,id,text") && listed.map((note) => note.text).sort().join() === [words.app, words.web].sort().join(), JSON.stringify(listed));
      const norasPeople = (await people(nora.jar)).body?.people ?? [];
      const samThere = norasPeople.find((one) => one.datedNotes?.list.length === 2);
      const benThere = norasPeople.find((one) => one !== samThere);
      check('"People I have talked to" has them under Sam, by the same mark the calendar sends; under Ben the form with no note', norasPeople.length === 2 && samThere !== undefined && appNotes.every((note) => note.key === samThere.key) && benThere?.datedNotes?.list.length === 0 && benThere.datedNotes.add === DATED_NOTE_WORDS.add && benThere.key !== samThere.key, JSON.stringify(norasPeople.map((one) => one.datedNotes?.list.length)));

      // Nobody but their host is ever sent a note.
      const others = await Promise.all([
        asApp(`/api/app/home?day=${D}`, { jar: sam.jar }),
        asApp("/api/app/contacts", { jar: sam.jar }),
        asApp(`/api/app/calls/${withSam.id}/results`, { jar: sam.jar }),
        asApp(`/api/app/home?day=${D}`, { jar: rival.jar }),
        asApp("/api/app/contacts", { jar: rival.jar }),
        asApp(`/api/app/calls/${rivals.id}/results`, { jar: rival.jar }),
      ]);
      check("the customer's home, people and results of that call, and another host's of her own call with him, hold no word of them", others.every((reply) => reply.status === 200 && all.every((one) => !reply.text.includes(one))), others.map((reply) => reply.status).join());
      check("the customer is sent no note, no form and no mark for one", (others[0].json as AppHome).calendar.notes.length === 0 && (others[2].json as AppResults).datedNotes === null && (others[2].json as AppResults).note === null && (others[1].json as AppContacts).people.every((one) => one.datedNotes === null));
      check("the other host has her own empty form about him, and nothing of Nora's", (others[3].json as AppHome).calendar.notes.length === 0 && (others[5].json as AppResults).datedNotes?.list.length === 0 && (others[4].json as AppContacts).people.every((one) => one.datedNotes?.list.length === 0));
      const noteId = appNotes.find((note) => note.text === words.app)?.id ?? "";
      const rivalsKey = (others[4].json as AppContacts).people[0]?.key ?? "none";
      const tries = await Promise.all([
        asApp(`${viaCall}/dated-note`, { body: { day: D, text: "not mine to write" }, jar: sam.jar }),
        asApp(`${viaCall}/dated-note-remove`, { body: { id: noteId }, jar: sam.jar }),
        asApp(`${viaCall}/dated-note-remove`, { body: { id: noteId }, jar: rival.jar }),
        asApp(`/api/app/calls/${rivals.id}/dated-note-remove`, { body: { id: noteId }, jar: rival.jar }),
        asApp(`/api/app/contacts/${rivalsKey}/dated-note-remove`, { body: { id: noteId }, jar: rival.jar }),
        asApp(`/api/app/contacts/${samThere?.key}/dated-note-remove`, { body: { id: noteId }, jar: rival.jar }),
        // Her own note, but through another person's mark, and through a made-up one.
        asApp(`/api/app/contacts/${benThere?.key}/dated-note-remove`, { body: { id: noteId }, jar: nora.jar }),
        asApp("/api/app/contacts/not-a-mark/dated-note-remove", { body: { id: noteId }, jar: nora.jar }),
      ]);
      check(
        'nobody else can write or remove one: the call\'s customer and a stranger to the call get "not found"; another host, by its id, "That note is no longer there."; and her own note only through the mark of the person it is about',
        tries.slice(0, 3).every((reply) => refusal(reply) === "not_found") && tries.slice(3).every((reply) => refusal(reply) === "not_valid" && sentence(reply) === "That note is no longer there.") && (await stored(nora.id)).length === 2,
        tries.map((reply) => `${reply.status} ${refusal(reply)}`).join(" | "),
      );

      // Every refusal is the sentence the website's form would show: asked of the function that form calls, then of the app.
      const websiteSays = async (day: string, text: string) => {
        try {
          await writeDatedNote({ hostId: nora.id, customerId: sam.id, day, text, now: new Date() });
          return "(the website saved it)";
        } catch (error) {
          return error instanceof NoteError ? say(DATED_NOTES_WORDS.notSaved, { refusal: error.message }, "en") : "(another error)";
        }
      };
      const refused: string[] = [];
      const cases: Array<[string, string, string]> = [
        ["a day that is past", dayFromNow(-3), "too late"],
        ["no day", "", "no day"],
        ["what is no day", "the twelfth", "no day"],
        ["no text", D, "   "],
        ["a note that is too long", D, "x".repeat(301)],
      ];
      for (const [what, day, text] of cases) {
        const expected = await websiteSays(day, text);
        const [onCall, onList] = await Promise.all([asApp(`${viaCall}/dated-note`, { body: { day, text }, jar: nora.jar }), asApp(`/api/app/contacts/${samThere?.key}/dated-note`, { body: { day, text }, jar: nora.jar })]);
        if (!(expected.endsWith(" Nothing was saved.") && refusal(onCall) === "not_valid" && sentence(onCall) === expected && refusal(onList) === "not_valid" && sentence(onList) === expected)) refused.push(`${what}: website "${expected}", app "${sentence(onCall)}" and "${sentence(onList)}"`);
      }
      check("a past day, no day, no text and a note that is too long are refused at both addresses in the website's own sentence, and nothing is saved", refused.length === 0 && (await websiteSays(dayFromNow(-3), "x")) === "The day of a note must be today or later. Nothing was saved." && (await stored(nora.id)).length === 2, refused.join(" / "));
      const nothingSent = await asApp(`${viaCall}/dated-note`, { body: { day: 7, text: null }, jar: nora.jar });
      check("what is no text at all is read as nothing typed", sentence(nothingSent) === "Choose the day for this note. Nothing was saved.");
      // Fifty notes that are not yet past: the 51st is refused.
      const fillers = await db.insert(schema.hostDatedNotes).values(Array.from({ length: 48 }, (_, index) => ({ hostId: nora.id, customerId: ben.id, day: dayFromNow(60 + index), text: `filler ${index}`, createdAt: now }))).returning({ id: schema.hostDatedNotes.id });
      const fullSays = await websiteSays(D, "one too many");
      const full = await asApp(`${viaCall}/dated-note`, { body: { day: D, text: "one too many" }, jar: nora.jar });
      check("with 50 notes kept, one more is refused in the website's sentence", fullSays === "You can keep 50 notes with a date at a time. Remove one first. Nothing was saved." && sentence(full) === fullSays && (await stored(nora.id)).length === 50, `${sentence(full)}`);
      await db.delete(schema.hostDatedNotes).where(inArray(schema.hostDatedNotes.id, fillers.map((filler) => filler.id)));
      // Across a block she may keep no note about him: nothing is written, nothing is shown, nothing can be removed; and all is back afterwards.
      await db.insert(schema.blocks).values({ blockerId: sam.id, blockedId: nora.id });
      const blockedSays = await websiteSays(D, "across a block");
      const [blockedWrite, blockedOnList, blockedRemove, blockedHome, blockedResults] = await Promise.all([
        asApp(`${viaCall}/dated-note`, { body: { day: D, text: "across a block" }, jar: nora.jar }),
        // From "People I have talked to", left open: he is no longer on her list, so that address answers as it does for her notepad about him.
        asApp(`/api/app/contacts/${samThere?.key}/dated-note`, { body: { day: D, text: "across a block" }, jar: nora.jar }),
        asApp(`/api/app/contacts/${samThere?.key}/dated-note-remove`, { body: { id: noteId }, jar: nora.jar }),
        home(nora.jar, D),
        results(withSam.id, nora.jar),
      ]);
      check(
        'across a block: writing from the call\'s screen is refused in the website\'s sentence, and from the list of people, where he no longer is, with "not found" (as her notepad there); the notes are not sent, and "Remove" from a screen left open says the note is no longer there; nothing was written or deleted',
        blockedSays.endsWith(" Nothing was saved.") && sentence(blockedWrite) === blockedSays && refusal(blockedOnList) === "not_found" && sentence(blockedRemove) === "That note is no longer there." && blockedHome.body?.calendar.notes.length === 0 && blockedResults.body?.datedNotes === null && all.every((one) => !blockedHome.reply.text.includes(one)) && (await stored(nora.id)).length === 2,
        `${sentence(blockedWrite)} / ${refusal(blockedOnList)} / ${sentence(blockedRemove)} / ${blockedHome.body?.calendar.notes.length}`,
      );
      await db.delete(schema.blocks).where(and(eq(schema.blocks.blockerId, sam.id), eq(schema.blocks.blockedId, nora.id)));
      check("with the block gone they are back", (await home(nora.jar, D)).body?.calendar.notes.length === 2);

      // A paused host can write a note, as she can write her notepad.
      await db.update(schema.user).set({ pausedAt: new Date() }).where(eq(schema.user.id, nora.id));
      const whilePaused = await asApp(`${viaCall}/dated-note`, { body: { day: dayFromNow(3), text: words.paused }, jar: nora.jar });
      const notepad = await asApp(`${viaCall}/note`, { body: { text: `notepad ${RUN}`, shown: null }, jar: nora.jar });
      const pausedHome = await home(nora.jar, D);
      check("a paused host can write a note with a date, as she can write her notepad, and sees it on her calendar", said(whilePaused) === DATED_NOTE_WORDS.saved && notepad.status === 200 && pausedHome.body?.calendar.notes.some((note) => note.text === words.paused) === true, `${whilePaused.status} ${notepad.status}`);
      await db.update(schema.user).set({ pausedAt: null }).where(eq(schema.user.id, nora.id));

      // "Remove": from the calendar (through the person's mark), from the results screen, and from the list of people.
      const removedOnCalendar = await asApp(`/api/app/contacts/${appNotes.find((note) => note.id === noteId)?.key}/dated-note-remove`, { body: { id: noteId }, jar: nora.jar });
      const afterRemove = (await site(`/?day=${D}`)).handed?.notes ?? [];
      check('"Remove" on the app\'s calendar removes it, and it is gone from the website\'s calendar too', said(removedOnCalendar) === "The note was removed." && !afterRemove.some((note) => note.id === noteId) && afterRemove.length === 2, JSON.stringify(afterRemove.map((note) => note.text)));
      const again = await asApp(`/api/app/contacts/${samThere?.key}/dated-note-remove`, { body: { id: noteId }, jar: nora.jar });
      check("a second press says that the note is no longer there", refusal(again) === "not_valid" && sentence(again) === DATED_NOTE_WORDS.gone);
      const webNote = (await home(nora.jar, D)).body?.calendar.notes.find((note) => note.text === words.web);
      const pausedNote = (await results(withSam.id, nora.jar)).body?.datedNotes?.list.find((note) => note.text === words.paused);
      const removedOnResults = await asApp(`${viaCall}/dated-note-remove`, { body: { id: webNote?.id }, jar: nora.jar });
      const removedOnList = await asApp(`/api/app/contacts/${samThere?.key}/dated-note-remove`, { body: { id: pausedNote?.id }, jar: nora.jar });
      check("and from the results screen and the list of people: none is left", said(removedOnResults) === DATED_NOTE_WORDS.removed && said(removedOnList) === DATED_NOTE_WORDS.removed && (await stored(nora.id)).length === 0, `${removedOnResults.status} ${removedOnList.status}`);

      // No email, no message "From Connect" and no notification was written for any of it, and none holds a note's words.
      const handedToPhones = (await Promise.all(phones.map((phone) => phone.sent()))).flat();
      const carrying = [
        ...(await db.select({ id: schema.emailOutbox.id }).from(schema.emailOutbox).where(or(...all.flatMap((one) => [like(schema.emailOutbox.body, `%${one}%`), like(schema.emailOutbox.subject, `%${one}%`)])))),
        ...(await db.select({ id: schema.messages.id }).from(schema.messages).where(or(...all.flatMap((one) => [like(schema.messages.body, `%${one}%`), like(schema.messages.subject, `%${one}%`)])))),
      ];
      check("no email, no message and no notification was written for a note, and none carries a note's words", JSON.stringify(await queues()) === JSON.stringify(queuesBefore) && handedToPhones.length === 0 && carrying.length === 0, `${JSON.stringify(queuesBefore)} -> ${JSON.stringify(await queues())}`);

      // A note about someone whose only call with her was cancelled: the call's own screen has the form, the person is on no list.
      const olga = await asHost(await newPerson("olga"), "olga", `Olga Alone ${RUN}`);
      const cancelled = await call({ hostId: olga.id, customerId: sam.id, startsInMinutes: 3 * 24 * 60 });
      await db.update(schema.calls).set({ cancelledAt: new Date() }).where(eq(schema.calls.id, cancelled.id));
      const olgaBefore = await home(olga.jar);
      const farDay = dayFromNow(30);
      const olgaWrote = await asApp(`/api/app/calls/${cancelled.id}/dated-note`, { body: { day: farDay, text: words.far }, jar: olga.jar });
      const olgaToday = await home(olga.jar);
      const olgaThen = await home(olga.jar, farDay);
      const olgasNote = olgaThen.body?.calendar.notes[0];
      check(
        "a host with nothing but a note 30 days ahead gets the calendar (before the note she had none); the note is on its day, with a mark, though the person is on no list of hers",
        olgaBefore.body?.calendar.shown === false && said(olgaWrote) === DATED_NOTE_WORDS.saved && olgaToday.body?.calendar.shown === true && olgaToday.body.calendar.notes.length === 0 && olgaThen.body?.calendar.notes.length === 1 && olgasNote?.text === words.far && olgasNote.day === farDay && (await people(olga.jar)).body?.people.length === 0,
        `${olgaBefore.body?.calendar.shown} ${olgaWrote.status} ${olgaToday.body?.calendar.shown} ${olgaThen.body?.calendar.notes.length}`,
      );
      const olgaRemoved = await asApp(`/api/app/contacts/${olgasNote?.key}/dated-note-remove`, { body: { id: olgasNote?.id }, jar: olga.jar });
      check('"Remove" on the calendar works for that note too, and the calendar is gone with it', said(olgaRemoved) === DATED_NOTE_WORDS.removed && (await stored(olga.id)).length === 0 && (await home(olga.jar)).body?.calendar.shown === false, `${olgaRemoved.status} ${olgaRemoved.text.slice(0, 120)}`);

      // Her open kept times, proposals included, on the app's calendar (choice H).
      const hour = 3_600_000;
      const keptAt = new Date(Math.floor(Date.now() / hour) * hour + 3 * DAY);
      const [ordinary, proposed] = await db
        .insert(schema.keptTimes)
        .values([
          { hostId: nora.id, customerId: sam.id, startsAt: keptAt, lengthMinutes: 30 },
          { hostId: nora.id, customerId: ben.id, startsAt: new Date(keptAt.getTime() + 2 * hour), lengthMinutes: 15, expiresAt: new Date(Date.now() + hour) },
          // A proposed time that has expired: no longer open, so no longer on anyone's calendar.
          { hostId: nora.id, customerId: ben.id, startsAt: new Date(keptAt.getTime() + 4 * hour), lengthMinutes: 15, expiresAt: new Date(Date.now() - MINUTE) },
        ])
        .returning();
      const withKept = await home(nora.jar);
      const keptSent = withKept.body?.calendar.kept ?? [];
      check(
        "the times she is keeping are on the app's calendar, a proposed one too and never an expired one: whom each is for, its start and its end, and nothing else",
        keptSent.length === 2 && keptSent.every((one) => Object.keys(one).sort().join(",") === "endsAt,id,name,startsAt") && keptSent[0].id === ordinary.id && keptSent[0].name === sam.name && keptSent[0].startsAt === keptAt.toISOString() && keptSent[0].endsAt === new Date(keptAt.getTime() + 30 * MINUTE).toISOString() && keptSent[1].id === proposed.id && keptSent[1].name === ben.name && !withKept.reply.text.includes(sam.id),
        JSON.stringify(keptSent),
      );
      check("the same as the website's calendar is handed, part for part", JSON.stringify(keptSent) === JSON.stringify((await site("/")).handed?.kept));
      check("nobody else's calendar holds them: not the person a time is kept for, not another host", (await home(sam.jar)).body?.calendar.kept.length === 0 && (await home(rival.jar)).body?.calendar.kept.length === 0);
      await db.insert(schema.keptTimes).values({ hostId: olga.id, customerId: sam.id, startsAt: keptAt, lengthMinutes: 30 });
      const olgaKeeps = await home(olga.jar);
      check("a host with nothing but a kept time gets the calendar", olgaKeeps.body?.calendar.shown === true && olgaKeeps.body.calendar.kept.length === 1 && olgaKeeps.body.calendar.notes.length === 0);
    }

    // ----------------------------------------------------------------------
    console.log('\n13. "Maya is available now": a host he asked about, in the hours he marked (plans/160, part 2)');
    {
      const vic = await newPerson("nowvic");
      const maya = await asHost(await person("nowmaya"), "nowmaya", `Maya Now ${RUN}`);
      // A call that is not paid for needs his passed ID check; he marked every hour of the week on her page.
      const rows = async () => (await home(vic.jar)).body?.nowForYou;
      const here = () => db.update(schema.hostCalendars).set({ availableUntil: new Date(Date.now() + 60 * MINUTE), availableSeenAt: new Date() }).where(eq(schema.hostCalendars.userId, maya.id));
      const switchBefore160 = await switches();
      try {
        await db.insert(schema.identityChecks).values({ userId: vic.id, stripeSessionId: `vs_check_${RUN}_nowvic`, status: "verified", adult: true, checkedAt: now });
        await db.insert(schema.timeWaits).values({ customerId: vic.id, hostId: maya.id, hours: Array.from({ length: 168 }, (_, mark) => mark), timeZone: "America/New_York", lengthMinutes: 30, lookedUntil: now });
        await setSwitches({ appAvailableNow: true, timeWaitsOff: false, requestsOff: false });
        check("she is not available: the app is sent no row", JSON.stringify(await rows()) === "[]");
        await goOnline(maya.id);
        const sent = await rows();
        check(
          "she is available now: one row, with her name, her page and the website's words, and nothing else",
          sent?.length === 1 && sent[0].handle === maya.handle && sent[0].name === maya.displayName && sent[0].photoId === null && sent[0].words === `${maya.displayName} is available now` && Object.keys(sent[0]).sort().join(",") === "handle,name,photoId,words",
          JSON.stringify(sent),
        );
        await here();
        // (This run's hand-made "on" has no stretch to remember, so there is nothing an "×" could put away.)
        check('with no stretch of hers to remember, the row has no "×": not in the app, not on the website', sent?.[0]?.hide === undefined && !(await (await inBrowser(vic))("/")).html.includes("data-available-for-you-hide"));
        // A stretch, as her switch makes one: from here on the row can be put away.
        await db.update(schema.hostCalendars).set({ availablePeriod: randomUUID() }).where(eq(schema.hostCalendars.userId, maya.id));
        const named = (await rows())?.[0]?.hide;
        check('with a stretch, the app is sent the name of the "×"', named === `Hide "${maya.displayName} is available now"`, String(named));
        // The website's row, whole: the link with her mark, to her page, and the very words the app was sent.
        const onSite = (await (await inBrowser(vic))("/")).html.match(new RegExp(`<a[^>]*data-available-for-you-host="${maya.handle}"[^>]*>[\\s\\S]*?</a>`))?.[0] ?? "";
        check("the website's home page has the same row: to her page, in the same words", onSite.includes(`href="/@${maya.handle}"`) && onSite.includes(sent?.[0]?.words ?? "no words"), onSite.slice(0, 300));
        // The small arrow of a row that is pressed whole is inside the link; the "×" is a button of its own beside it, called by the words the app was sent.
        const siteRows = (await (await inBrowser(vic))("/")).html.match(/<ul[^>]*data-available-for-you[\s\S]*?<\/ul>/)?.[0] ?? "";
        const afterLink = siteRows.slice(siteRows.indexOf("</a>"));
        check('the row ends in the small arrow, and has a "×" beside the link, named as in the app', onSite.includes("data-available-for-you-arrow") && !onSite.includes("data-available-for-you-hide") && /<button[^>]*data-available-for-you-hide/.test(afterLink) && afterLink.includes(`aria-label="${(named ?? "no words").replace(/"/g, "&quot;")}"`), afterLink.slice(0, 400));
        // "×" from the app (POST /api/app/hosts/[handle]/wait/hide-now): the row is put away for this stretch of hers, on the website too.
        const hideNow = (handle: string, jar?: Jar) => asApp(`/api/app/hosts/${handle}/wait/hide-now`, { jar, body: {} });
        const signedOut = await hideNow(maya.handle);
        check('"×" without a sign-in is refused, and puts nothing away', signedOut.status === 401 && (await rows())?.length === 1, String(signedOut.status));
        // (A handle that could be someone's, so the look for her is really made.)
        const nobody = await hideNow(`nobody${RUN}`, vic.jar);
        const pressed = await hideNow(maya.handle, vic.jar);
        check('"×": the same answer for her handle and for one nobody has', pressed.status === 200 && JSON.stringify(pressed.json) === '{"done":true}' && nobody.status === 200 && JSON.stringify(nobody.json) === JSON.stringify(pressed.json), `${pressed.status} / ${nobody.status} / ${JSON.stringify(pressed.json)}`);
        await here();
        check("the row is put away: the app is sent none, and the website draws none", JSON.stringify(await rows()) === "[]" && !(await (await inBrowser(vic))("/")).html.includes("data-available-for-you"));
        await db.update(schema.hostCalendars).set({ availablePeriod: randomUUID() }).where(eq(schema.hostCalendars.userId, maya.id));
        await here();
        check("she switches on again (a new stretch): the row is back", (await rows())?.length === 1);
        await setSwitches({ appAvailableNow: false });
        await here();
        check('"Available now" switched off for the apps: no row is sent', JSON.stringify(await rows()) === "[]");
        await setSwitches({ appAvailableNow: true });
        await db.insert(schema.blocks).values({ blockerId: maya.id, blockedId: vic.id });
        await here();
        check("she blocked him: no row", JSON.stringify(await rows()) === "[]");
        await db.delete(schema.blocks).where(eq(schema.blocks.blockedId, vic.id));
        await db.update(schema.hostCalendars).set({ availableUntil: null, availableSeenAt: null }).where(eq(schema.hostCalendars.userId, maya.id));
        check("she switches off: the row is gone", JSON.stringify(await rows()) === "[]");
      } finally {
        // (His ID check goes first: it would hold his account back when the people of this run are removed.)
        await db.delete(schema.identityChecks).where(eq(schema.identityChecks.userId, vic.id));
        await setSwitches({ appAvailableNow: switchBefore160.appAvailableNow, timeWaitsOff: switchBefore160.timeWaitsOff, requestsOff: switchBefore160.requestsOff });
      }
    }

    // ------------------------------------------------------------------------------------------------------------
    // "Sam requested and got an automatic refund" (plans/177-automatic-refund-row-and-my-calls.md, part 1): a notice
    // on the host's home, in the apps and on the website, for a request the app answered by itself. Shown on two
    // looks at most, put away with "×" or once the notice itself was on her screen. (That `askForRefund` marks such
    // an answer is checked where a real one is made: scripts/auto-refund-check.ts.)
    {
      const maya = await asHost(await newPerson("p177maya"), "p177maya", `Maya P177 ${RUN}`);
      const sam = await newPerson("p177sam");
      const other = await newPerson("p177other");
      const mine = await call({ hostId: maya.id, customerId: sam.id, startsInMinutes: -24 * 60 });
      const byHost = await call({ hostId: maya.id, customerId: sam.id, startsInMinutes: -48 * 60 });
      const old = await call({ hostId: maya.id, customerId: sam.id, startsInMinutes: -72 * 60 });
      const at = new Date();
      const answered = { customerId: sam.id, reason: "connection", askedAt: at, status: "answered", decidedAt: at };
      await db.insert(schema.refundRequests).values([
        // The app answered by itself, as `askForRefund` saves it.
        { ...answered, callId: mine.id, decidedAs: "admin", autoRecord: "{}", autoNoticeShown: 0 },
        // The host answered herself: never a notice.
        { ...answered, callId: byHost.id, decidedAs: "host", decidedBy: maya.id },
        // An automatic answer from before this row existed: never a notice.
        { ...answered, callId: old.id, decidedAs: "admin", autoRecord: "{}" },
      ]);
      const stateOf = async (callId: string) => (await db.select().from(schema.refundRequests).where(eq(schema.refundRequests.callId, callId)))[0];
      const longAgo = (minutes: number) => db.update(schema.refundRequests).set({ autoNoticeLastShownAt: new Date(Date.now() - minutes * MINUTE) }).where(eq(schema.refundRequests.callId, mine.id));
      const step = (jar: Jar, body: unknown) => asApp("/api/app/refund-notices", { body, jar });
      const rowsOf = async (jar: Jar) => (await home(jar)).body?.autoRefunds ?? null;
      try {
        const first = await rowsOf(maya.jar);
        check(
          'her home has one row, "… requested and got an automatic refund", for the call the app answered; not for her own answer, and not for an answer from before the row',
          first?.length === 1 && first[0].callId === mine.id && first[0].lead === `${sam.name} requested and got an automatic refund` && first[0].call === " call" && first[0].away === "Put this notice away" && new Date(first[0].callAt).getTime() === mine.startsAt.getTime(),
          JSON.stringify(first),
        );
        check('it is not among the rows that wait for her ("asked for a refund")', (await home(maya.jar)).body?.refundRequests?.every((row) => row.callId !== mine.id) === true);
        check("the customer and a stranger have no such row", JSON.stringify(await rowsOf(sam.jar)) === "[]" && JSON.stringify(await rowsOf(other.jar)) === "[]");
        check("reading her home counts nothing: drawing never writes", (await stateOf(mine.id)).autoNoticeShown === 0 && (await stateOf(mine.id)).autoNoticeLastShownAt === null);

        check("nobody signed in and a browser are refused; a step that names nothing is not valid", refusal(await step(maya.jar, { shown: [] })) === "not_valid" && refusal(await step(maya.jar, { away: "" })) === "not_valid" && refusal(await asApp("/api/app/refund-notices", { body: { shown: [mine.id] } })) === "not_signed_in" && refusal(await asBrowser("/api/app/refund-notices", { body: { shown: [mine.id] }, jar: maya.jar })) === "not_the_app" && refusal(await step(maya.jar, {})) === "not_valid");
        await step(sam.jar, { shown: [mine.id] });
        await step(other.jar, { shown: [mine.id] });
        await step(other.jar, { away: mine.id });
        await step(sam.jar, { away: mine.id });
        check("the customer and a stranger can neither count a showing nor put it away", (await stateOf(mine.id)).autoNoticeShown === 0 && (await stateOf(mine.id)).autoNoticePutAwayAt === null);

        await step(maya.jar, { shown: [mine.id, byHost.id, old.id, "not-a-call"] });
        check("her look is one showing, for the notice alone", (await stateOf(mine.id)).autoNoticeShown === 1 && (await stateOf(byHost.id)).autoNoticeShown === null && (await stateOf(old.id)).autoNoticeShown === null);
        const began = (await stateOf(mine.id)).autoNoticeLastShownAt?.getTime();
        await step(maya.jar, { shown: [mine.id] });
        await Promise.all([step(maya.jar, { shown: [mine.id] }), step(maya.jar, { shown: [mine.id] })]);
        check("a look within the hour is the same showing, also two at the same moment, and the hour does not begin again", (await stateOf(mine.id)).autoNoticeShown === 1 && began !== undefined && (await stateOf(mine.id)).autoNoticeLastShownAt?.getTime() === began && (await rowsOf(maya.jar))?.length === 1);
        await longAgo(61);
        check("shown once, however long ago, the row stays until her second look", (await rowsOf(maya.jar))?.length === 1 && (await stateOf(mine.id)).autoNoticeShown === 1);
        await Promise.all([step(maya.jar, { shown: [mine.id] }), step(maya.jar, { shown: [mine.id] })]);
        check("a look more than an hour later is the second showing, and the row is still there during it", (await stateOf(mine.id)).autoNoticeShown === 2 && (await rowsOf(maya.jar))?.length === 1);
        await longAgo(61);
        check("an hour after the second showing began, the row is gone", JSON.stringify(await rowsOf(maya.jar)) === "[]");
        await step(maya.jar, { shown: [mine.id] });
        check("and nothing counts a third", (await stateOf(mine.id)).autoNoticeShown === 2);

        // Back to a row that was never shown: the website, and "×".
        await db.update(schema.refundRequests).set({ autoNoticeShown: 0, autoNoticeLastShownAt: null }).where(eq(schema.refundRequests.callId, mine.id));
        const jar: Jar = new Map();
        await db.delete(schema.rateLimit);
        await asBrowser("/api/auth/sign-in/email", { body: { email: maya.email, password: maya.password }, jar });
        const site = (await asBrowser("/", { jar })).text;
        const row = site.match(new RegExp(`<div[^>]*data-auto-refund-row="${mine.id}"[\\s\\S]*?</form>`))?.[0] ?? "";
        check(
          'the website\'s home page has the row: the same words, the way to the notice on the call\'s page, and an "×"',
          words(row).includes(`${sam.name} requested and got an automatic refund`) && row.includes(`href="/calls/${mine.id}/results#refund"`) && row.includes("data-auto-refund-away") && row.includes('aria-label="Put this notice away"') && !site.includes(`data-refund-row="${mine.id}"`) && !site.includes(`data-auto-refund-row="${byHost.id}"`) && !site.includes(`data-auto-refund-row="${old.id}"`),
          words(row),
        );
        check("drawing the website's page counted nothing either", (await stateOf(mine.id)).autoNoticeShown === 0);
        // "×", sent the way a browser without scripts sends the form: its own hidden fields, to the page's own address.
        const form = new FormData();
        for (const [input] of row.matchAll(/<input[^>]*type="hidden"[^>]*>/g)) {
          const name = input.match(/ name="([^"]*)"/)?.[1];
          if (name) form.set(name.replaceAll("&amp;", "&"), (input.match(/ value="([^"]*)"/)?.[1] ?? "").replaceAll("&amp;", "&").replaceAll("&quot;", '"'));
        }
        const before = await stateOf(mine.id);
        const pressed = await fetch(`${BASE}/`, { method: "POST", headers: { origin: BASE, cookie: asCookie(jar) }, body: form, redirect: "manual" });
        await pressed.text();
        const after = await stateOf(mine.id);
        const siteAfter = await asBrowser("/", { jar });
        check(
          '"×" puts it away and leaves her on her home page: gone from the website and from the apps, and nothing else of the request is changed',
          (pressed.status === 200 || (pressed.status === 303 && new URL(pressed.headers.get("location") ?? "/", BASE).pathname === "/")) && after.autoNoticePutAwayAt !== null && JSON.stringify({ ...after, autoNoticePutAwayAt: null }) === JSON.stringify({ ...before, autoNoticePutAwayAt: null }) && siteAfter.status === 200 && siteAfter.text.includes("data-my-calls") && !siteAfter.text.includes("data-auto-refund-row") && JSON.stringify(await rowsOf(maya.jar)) === "[]",
          `${pressed.status} ${siteAfter.status}`,
        );

        // Out again: the apps' "×", which is also what the app sends once the answer was on her screen.
        await db.update(schema.refundRequests).set({ autoNoticePutAwayAt: null }).where(eq(schema.refundRequests.callId, mine.id));
        check("(the row is back for the next check)", (await rowsOf(maya.jar))?.length === 1);
        await step(maya.jar, { away: mine.id });
        check("the apps' step puts it away for good", (await stateOf(mine.id)).autoNoticePutAwayAt !== null && JSON.stringify(await rowsOf(maya.jar)) === "[]");
      } finally {
        await db.delete(schema.refundRequests).where(inArray(schema.refundRequests.callId, [mine.id, byHost.id, old.id]));
      }
    }

    // ------------------------------------------------------------------------------------------------------------
    // "Maya has new openings" (plans/191-members-when-dates-are-taken-off.md, rule 3): a row on
    // the member's home, in the apps and on the website, for a membership paused because the host's hours had no
    // room, while it could be resumed this very minute. "×" puts it away. (The email, and that the reading is what
    // "Resume" itself checks, are played where a real membership is made: scripts/membership-check.ts.)
    {
      const maya = await asHost(await person("p191maya"), "p191maya", `Maya P191 ${RUN}`);
      const sam = await newPerson("p191sam");
      const other = await newPerson("p191other");
      // A host a membership can be resumed with: a real price, payouts ready, a membership of 2 hours, Mondays 9 to 11 (8 hours in four weeks).
      await db.update(schema.hostProfiles).set({ pricePer15Cents: 1000 }).where(eq(schema.hostProfiles.userId, maya.id));
      await db.insert(schema.hostSettings).values({ userId: maya.id, payoutsReady: true }).onConflictDoNothing();
      await db.insert(schema.hostCalendars).values({ userId: maya.id, timeZone: "America/New_York", lengths: "30", noticeHours: 24, noticeMinutes: 1440, horizonWeeks: 2, breakMinutes: 5 });
      const [monday] = await db.insert(schema.weeklyHours).values({ hostId: maya.id, weekday: 1, startMinute: 540, endMinute: 660 }).returning();
      await db.insert(schema.membershipOffers).values({ hostId: maya.id, on: true, pricePer15Cents: 750, includedMinutes: 120 });
      const [paused] = await db.insert(schema.memberships).values({ hostId: maya.id, customerId: sam.id, status: "paused", pausedAt: now, pausedReason: "no_room", period: 1, ownPricePer15Cents: 750, ownMinutes: 120, since: new Date(now.getTime() - 40 * DAY) }).returning();
      const before = await switches();
      const step = (jar: Jar, body: unknown) => asApp("/api/app/room-back", { body, jar });
      const rowsOf = async (jar: Jar) => (await home(jar)).body?.roomBack ?? null;
      const stateOf = async () => (await db.select().from(schema.memberships).where(eq(schema.memberships.id, paused.id)))[0];
      try {
        await setSwitches({ memberships: "named", membershipsHosts: [...before.membershipsHosts, maya.id], appMemberships: "on" });
        const first = await rowsOf(sam.jar);
        check(
          'his home has one row, "… has new openings", with her name in bold, "Resume" and what the "×" is called',
          first?.length === 1 && first[0].membershipId === paused.id && JSON.stringify(first[0].said) === JSON.stringify([{ bold: maya.displayName }, " has new openings. Resume your membership while they are still available."]) && first[0].resume === "Resume" && first[0].away === "Put this notice away",
          JSON.stringify(first),
        );
        check("someone else's home has no such row", JSON.stringify(await rowsOf(other.jar)) === "[]");
        const site = await (await inBrowser(sam))("/");
        const at = site.html.indexOf(`data-room-back="${paused.id}"`);
        const row = at >= 0 ? site.html.slice(at, site.html.indexOf("data-room-back-resume", at) + 200) : "";
        check("the website's home page has the same row: it opens his membership's page, and has the \"×\" and \"Resume\"", at >= 0 && row.includes(`href="/memberships/${paused.id}"`) && row.includes("data-room-back-away") && site.words.includes(`${maya.displayName} has new openings`) && /Resume/.test(row), row.slice(0, 300));
        // No room: her hours are gone. The row is gone with them, and comes back with them.
        await db.delete(schema.weeklyHours).where(eq(schema.weeklyHours.id, monday.id));
        check("while her hours have no room, there is no row", JSON.stringify(await rowsOf(sam.jar)) === "[]");
        await db.insert(schema.weeklyHours).values({ hostId: maya.id, weekday: 1, startMinute: 540, endMinute: 660 });
        check("with her hours back, the row is back", (await rowsOf(sam.jar))?.length === 1);
        await setSwitches({ appMemberships: "off" });
        check("with memberships off for the apps, the apps get no row (the app could not resume)", JSON.stringify(await rowsOf(sam.jar)) === "[]");
        await setSwitches({ appMemberships: "on" });
        check(
          "nobody signed in and a browser are refused; a step that names nothing is not valid",
          refusal(await step(sam.jar, {})) === "not_valid" && refusal(await step(sam.jar, { away: "" })) === "not_valid" && refusal(await asApp("/api/app/room-back", { body: { away: paused.id } })) === "not_signed_in" && refusal(await asBrowser("/api/app/room-back", { body: { away: paused.id }, jar: sam.jar })) === "not_the_app",
        );
        await step(other.jar, { away: paused.id });
        check("someone else's \"×\" changes nothing", (await stateOf()).roomBackClosedAt === null && (await rowsOf(sam.jar))?.length === 1);
        await step(sam.jar, { away: paused.id });
        check("his own \"×\" puts the row away, in the apps and on the website", (await stateOf()).roomBackClosedAt !== null && JSON.stringify(await rowsOf(sam.jar)) === "[]" && !(await (await inBrowser(sam))("/")).html.includes("data-room-back="));
      } finally {
        await setSwitches({ memberships: before.memberships, membershipsHosts: before.membershipsHosts, appMemberships: before.appMemberships });
        await db.delete(schema.memberships).where(eq(schema.memberships.id, paused.id));
        await db.delete(schema.membershipOffers).where(eq(schema.membershipOffers.hostId, maya.id));
        await db.delete(schema.weeklyHours).where(eq(schema.weeklyHours.hostId, maya.id));
        await db.delete(schema.hostCalendars).where(eq(schema.hostCalendars.userId, maya.id));
        await db.delete(schema.hostSettings).where(eq(schema.hostSettings.userId, maya.id));
        await db.delete(schema.rateLimit);
      }
    }
  } finally {
    for (const probe of probes) await probe.remove().catch(() => undefined);
    await setSwitches({ projects: switchBefore.projects, projectsHosts: switchBefore.projectsHosts, memberships: switchBefore.memberships, membershipsHosts: switchBefore.membershipsHosts, appMemberships: switchBefore.appMemberships }).catch((error) => check("afterwards: the switches could be put back", false, String(error)));
    const ids = made.length ? made : ["-"];
    const callIds = calls.length ? calls : [randomUUID()];
    await db.delete(schema.attendanceEvents).where(inArray(schema.attendanceEvents.callId, callIds));
    await db.delete(schema.ratings).where(inArray(schema.ratings.callId, callIds));
    const membershipIds = (await db.select({ id: schema.memberships.id }).from(schema.memberships).where(or(inArray(schema.memberships.hostId, ids), inArray(schema.memberships.customerId, ids)))).map((m) => m.id);
    if (membershipIds.length) {
      await db.delete(schema.membershipMonths).where(inArray(schema.membershipMonths.membershipId, membershipIds));
      await db.delete(schema.membershipAgreements).where(inArray(schema.membershipAgreements.membershipId, membershipIds));
    }
    await db.delete(schema.memberships).where(or(inArray(schema.memberships.hostId, ids), inArray(schema.memberships.customerId, ids)));
    const projectIds = projects.length ? projects : [randomUUID()];
    await db.delete(schema.projectPosts).where(inArray(schema.projectPosts.projectId, projectIds));
    await db.delete(schema.projects).where(inArray(schema.projects.id, projectIds));
    await db.delete(schema.blocks).where(or(inArray(schema.blocks.blockerId, ids), inArray(schema.blocks.blockedId, ids)));
    await db.delete(schema.admins).where(inArray(schema.admins.userId, ids));
    await db.delete(schema.suggestionShows).where(or(inArray(schema.suggestionShows.viewerId, ids), inArray(schema.suggestionShows.hostId, ids)));
    await db.delete(schema.suggestionDays).where(inArray(schema.suggestionDays.viewerId, ids));
    // (A proposal for a booked call holds on to that call: it goes before the calls do.)
    await db.delete(schema.timeProposals).where(or(inArray(schema.timeProposals.hostId, ids), inArray(schema.timeProposals.customerId, ids)));
    await db.delete(schema.bookings).where(or(inArray(schema.bookings.hostId, ids), inArray(schema.bookings.customerId, ids)));
    await db.delete(schema.keptTimes).where(or(inArray(schema.keptTimes.hostId, ids), inArray(schema.keptTimes.customerId, ids)));
    await db.delete(schema.hostDatedNotes).where(or(inArray(schema.hostDatedNotes.hostId, ids), inArray(schema.hostDatedNotes.customerId, ids)));
    await db.delete(schema.hostNotes).where(or(inArray(schema.hostNotes.hostId, ids), inArray(schema.hostNotes.customerId, ids)));
    await db.delete(schema.hostPhotos).where(inArray(schema.hostPhotos.userId, ids));
    await db.delete(schema.follows).where(or(inArray(schema.follows.followerId, ids), inArray(schema.follows.hostId, ids)));
    await db.delete(schema.payments).where(inArray(schema.payments.callId, callIds));
    await db.delete(schema.calls).where(inArray(schema.calls.id, callIds));
    await db.delete(schema.weeklyHours).where(inArray(schema.weeklyHours.hostId, ids));
    await db.delete(schema.hostCalendars).where(inArray(schema.hostCalendars.userId, ids));
    await db.delete(schema.socialAccounts).where(inArray(schema.socialAccounts.userId, ids));
    await db.delete(schema.hostProfiles).where(inArray(schema.hostProfiles.userId, ids));
    await db.delete(schema.emailOutbox).where(like(schema.emailOutbox.to, `apphome-${RUN}-%`));
    await db.delete(schema.user).where(inArray(schema.user.id, ids));
    await db.delete(schema.rateLimit);
  }

  console.log(failures === 0 ? "\nAll checks passed." : `\n${failures} check(s) FAILED.`);
  process.exit(failures === 0 ? 0 : 1);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
