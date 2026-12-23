/**
 * Testing tool: a host's hours and rules from the phone app
 * (plans/45-phone-apps/15-a-hosts-hours.md), through the app's own addresses:
 *
 *   GET  /api/app/hosting/calendar
 *   POST /api/app/hosting/calendar/choices | hours | set | off | off-remove
 *
 * and hours for several days at once (plans/75-easier-to-use.md, Part 5a).
 *
 * What is real and what is pretended:
 *   real       every reading and every step (the app's addresses, and through them the website's
 *              own functions); for the part about members: an invitation, joining, and a first
 *              month held with a test card at Stripe (test mode).
 *   pretended  the founder's approval and a ready payout account (written straight into the
 *              database); that a host and a customer once had a call; the phone's card sheet.
 *
 * It makes its own people (email "appcal-<run>-<name>@example.test") and removes them and what
 * they made at the end; the founder's switches are put back exactly as they were found. Like the
 * other tools of this kind it empties the count of sign-in attempts, so it only runs against a
 * database made for checking (its name must end in "_check"), with the app running on that same
 * database. The part about members needs a Stripe test key and is skipped without one.
 *
 * Usage: DATABASE_URL=…/something_check npx tsx scripts/app-calendar-check.ts [--app=http://localhost:3000]
 */
import { config } from "dotenv";
config({ path: ".env.local", quiet: true });

import { randomBytes, randomUUID } from "node:crypto";
import http from "node:http";
import { and, desc, eq, inArray, like, or, sql } from "drizzle-orm";
import { APP_ORIGIN } from "../src/lib/auth-rules";
import { APP_HEADER, SIGN_IN_HEADER } from "../src/lib/app-door/rules";
import type { AppCalendar, AppCalendarCut, AppKeepCard, AppStart, Refusal } from "../src/lib/app-door/types";
import { CARD_CONSENT_VERSION } from "../src/lib/booking/rules";
import { TERMS_VERSION } from "../src/lib/terms";
import { requireLocalDatabase } from "./local-only";
import { APP_NAME } from "../src/lib/home/app-name";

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
function plain(path: string, options: { body?: unknown; /** A body sent as it is (a file form), with its own kind. */ raw?: { bytes: Buffer; kind: string }; headers?: Record<string, string>; jar?: Jar } = {}): Promise<Reply> {
  const url = new URL(path.startsWith("http") ? path : `${BASE}${path}`);
  const payload = options.raw ? options.raw.bytes : options.body !== undefined ? JSON.stringify(options.body) : undefined;
  const headers: Record<string, string> = { ...options.headers };
  if (payload !== undefined) {
    headers["content-type"] = options.raw ? options.raw.kind : "application/json";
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
/** Everything the calendar's addresses answered in this run, a refusal too, to be read at the end for words the apps must not have. */
const answered: Array<{ path: string; text: string }> = [];
/** A request the way the phone app sends it: to the door with its sign-in in the app's own header, to the login tool as the kit does. */
async function asApp(path: string, options: { body?: unknown; raw?: { bytes: Buffer; kind: string }; jar?: Jar } = {}): Promise<Reply> {
  const kept = options.jar?.size ? asCookie(options.jar) : null;
  const headers: Record<string, string> = { [APP_HEADER]: "android 1.0.0" };
  if (path.startsWith("/api/app/")) {
    if (kept) headers[SIGN_IN_HEADER] = kept;
  } else {
    headers["expo-origin"] = APP_ORIGIN;
    if (kept) headers.cookie = kept;
  }
  const reply = await plain(path, { ...options, headers });
  if (path.startsWith("/api/app/hosting")) answered.push({ path, text: reply.text });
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


const MINUTE = 60_000;
const DAY = 24 * 60 * MINUTE;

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
  const { CALENDAR_WORDS, CUT_WORDS, cutInvitations, cutMember, zoneWords } = await import("../src/lib/booking/calendar-words");
  const { momentIn, inZone, dayInZone } = await import("../src/lib/booking/calendar");
  const { KEPT_WORDS } = await import("../src/lib/booking/kept-words");
  const { setSwitches, switches } = await import("../src/lib/safety/switches");
  const months = schema.membershipMonths;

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
  type Person = { id: string; name: string; email: string; jar: Jar };
  /** Signs up the app's way, confirms the email in a browser, finishes "18 and terms" (pretended), and signs in the app's way. */
  async function newPerson(name: string): Promise<Person> {
    await db.delete(schema.rateLimit);
    const person = { name: `Calcheck ${name} ${RUN}`, email: `appcal-${RUN}-${name}@example.test`, password: randomBytes(12).toString("base64url"), jar: new Map() as Jar };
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

  const CAL = "/api/app/hosting/calendar";
  const get = (who: Person | null) => asApp(CAL, { jar: who?.jar });
  const read = async (who: Person) => (await get(who)).json as AppCalendar;
  const post = (who: Person | null, step: string, body: unknown = {}) => asApp(`${CAL}/${step}`, { jar: who?.jar, body });
  const said = (reply: Reply) => (reply.status === 200 ? ((reply.json as { said?: string }).said ?? "asked to choose") : `refused: ${(reply.json as Refusal | null)?.error?.message ?? reply.status}`);
  const askOf = (reply: Reply) => (reply.status === 200 ? ((reply.json as { ask?: AppCalendarCut }).ask ?? null) : null);
  const calendarOf = async (who: Person) => (await db.select().from(schema.hostCalendars).where(eq(schema.hostCalendars.userId, who.id)))[0];
  const hoursOf = async (who: Person) => db.select().from(schema.weeklyHours).where(eq(schema.weeklyHours.hostId, who.id));
  const offOf = async (who: Person) => db.select().from(schema.timeOff).where(eq(schema.timeOff.hostId, who.id));
  const lines = (page: AppCalendar) => page.hours.list.map((one) => one.words).join(" | ");
  let membersTried = false;
  const PRICE = 1000;

  try {
    const maya = await newPerson("maya"); // the host
    const sam = await newPerson("sam"); // signed in, and no host
    const ben = await newPerson("ben"); // becomes Maya's member
    const jay = await newPerson("jay"); // is invited by Maya
    const olga = await newPerson("olga"); // another host, whom Maya books as a customer
    await db.insert(schema.hostProfiles).values({ userId: maya.id, handle: `ac${RUN}maya`, handleKey: `ac${RUN}maya`, displayName: `Maya Hours ${RUN}`, pricePer15Cents: PRICE, status: "approved", usConfirmedAt: now });
    // A host needs a passed ID check to accept a call or use "Available now", a membership, a kept time or a project (plans/82): pretended here.
    await db.insert(schema.identityChecks).values({ userId: maya.id, stripeSessionId: `vs_host_${maya.id}`, status: "verified", adult: true, verifiedName: "Check Host", checkedAt: new Date() });
    await db.insert(schema.hostProfiles).values({ userId: olga.id, handle: `ac${RUN}olga`, handleKey: `ac${RUN}olga`, displayName: `Olga Other ${RUN}`, pricePer15Cents: PRICE, status: "approved", usConfirmedAt: now });
    // A host needs a passed ID check to accept a call or use "Available now", a membership, a kept time or a project (plans/82): pretended here.
    await db.insert(schema.identityChecks).values({ userId: olga.id, stripeSessionId: `vs_host_${olga.id}`, status: "verified", adult: true, verifiedName: "Check Host", checkedAt: new Date() });
    // (And "Notify me" switched on, whatever this database had: one check below puts a waiting person on her week.)
    await setSwitches({ ...before, appMemberships: "on", timeWaitsOff: false });

    // ----------------------------------------------------------------------
    console.log("\n1. Reading the calendar");
    check("nobody, and someone with no host profile, are refused: for the reading and for every step", refusal(await get(null)) === "not_signed_in" && refusal(await get(sam)) === "not_found" && (await Promise.all(["choices", "hours", "set", "off", "off-remove"].map(async (step) => `${refusal(await post(sam, step, {}))} ${refusal(await post(null, step, {}))}`))).every((codes) => codes === "not_found not_signed_in"));
    check("a step that does not exist is not found", refusal(await post(maya, "anything", {})) === "not_found");
    const first = await read(maya);
    check("a host who never opened her calendar is shown what it starts with: her own time zone, calls of 15 minutes, 30 minutes and 1 hour, 10 minutes' notice (plans/101), 4 weeks ahead, a 5-minute break", first.choices.zone.saved === "America/New_York" && first.choices.lengths.offered?.join(",") === "15,30,60" && first.choices.lengths.shortest === 15 && first.choices.lengths.longest === 60 && first.choices.notice.saved === 10 && first.choices.horizon.saved === 4 && first.choices.break.saved === 5 && first.hours.zoneWords === zoneWords("America/New_York"));
    check("reading wrote nothing: no calendar was made", (await calendarOf(maya)) === undefined);
    check("no hours yet is said; no time off; none of her own bookings", first.hours.none === CALENDAR_WORDS.noHours && first.hours.list.length === 0 && first.off.list.length === 0 && first.own === null && first.paused === null);
    check("every list of choices is the server's: 72 call lengths in 5-minute steps, six notices in minutes, three horizons, five breaks, the time zones", first.choices.lengths.choices.length === 72 && first.choices.lengths.choices.every((one, index) => one.value === (index + 1) * 5) && first.choices.lengths.choices[0].words === "5 minutes" && first.choices.lengths.choices[71].words === "6 hours" && first.choices.notice.choices.map((one) => one.words).join(",") === "10 minutes,1 hour,4 hours,1 day,2 days,3 days" && first.choices.notice.choices.map((one) => one.value).join(",") === "10,60,240,1440,2880,4320" && first.choices.notice.label === CALENDAR_WORDS.noticeLabel && first.choices.notice.hint === "" && first.choices.zone.hint === "" && first.choices.break.hint === "" && first.off.words === "" && first.choices.horizon.choices.map((one) => one.value).join(",") === "2,4,8" && first.choices.break.choices.map((one) => one.value).join(",") === "2,5,10,15,30" && first.choices.zone.zones.length > 300 && first.choices.zone.zones.includes("UTC") && first.hours.days.join(",") === "Monday,Tuesday,Wednesday,Thursday,Friday,Saturday,Sunday");
    check("the answer has these parts and no other; nobody she can keep a time for yet, which is said", Object.keys(first).sort().join(",") === "choices,grid,hours,intro,kept,off,own,paused,title" && first.kept.none === KEPT_WORDS.noPeople && first.kept.people.length === 0 && first.kept.list.length === 0 && first.kept.title === KEPT_WORDS.title);
    check("no \"Members only\" tick for a host who offers no membership", first.hours.membersTick === null);

    // ----------------------------------------------------------------------
    console.log("\n2. Her choices");
    const good = { timeZone: "Europe/Berlin", shortest: 15, longest: 60, noticeHours: 48, horizonWeeks: 8, breakMinutes: 2 };
    check("a value missing, or of the wrong kind: refused, and still no calendar was made", said(await post(maya, "choices", { ...good, breakMinutes: undefined })) === `refused: ${CALENDAR_WORDS.needsAll}` && said(await post(maya, "choices", { ...good, shortest: "15" })) === `refused: ${CALENDAR_WORDS.needsAll}` && said(await post(maya, "choices", {})) === `refused: ${CALENDAR_WORDS.needsAll}` && (await calendarOf(maya)) === undefined);
    check("the shortest longer than the longest: refused, as an app installed before plan 146 is told", said(await post(maya, "choices", { ...good, shortest: 90 })) === `refused: ${CALENDAR_WORDS.lengthsEndsWrong}`);
    check("a time zone, a notice, a horizon or a break that is not on its list: each refused", said(await post(maya, "choices", { ...good, timeZone: "Mars/Olympus" })) === "refused: Choose your calendar's time zone from the list." && said(await post(maya, "choices", { ...good, noticeHours: 12 })) === "refused: Choose one of the listed notice periods." && said(await post(maya, "choices", { ...good, horizonWeeks: 52 })) === "refused: Choose how far ahead you can be booked from the list." && said(await post(maya, "choices", { ...good, breakMinutes: 1 })) === "refused: Choose one of the listed breaks.");
    const untouched = await calendarOf(maya);
    check("none of those changed her choices", untouched?.timeZone === "America/New_York" && untouched.lengths === "15,30,60" && untouched.noticeMinutes === 10, untouched?.lengths);
    // `good` carries the notice as an app installed before plan 101 sends it: under the old name, in hours.
    check("saved: the website's sentence (the notice sent the old way, as 48 hours)", said(await post(maya, "choices", good)) === CALENDAR_WORDS.choicesSaved);
    const savedRow = await calendarOf(maya);
    const afterChoices = await read(maya);
    check("and they are saved and shown: Berlin, her three lengths left as they were (the old app's two ends are the ones she has), 2 days, 8 weeks, the 2-minute break", savedRow?.timeZone === "Europe/Berlin" && savedRow.lengths === "15,30,60" && savedRow.noticeMinutes === 2880 && savedRow.horizonWeeks === 8 && savedRow.breakMinutes === 2 && afterChoices.choices.zone.saved === "Europe/Berlin" && afterChoices.choices.lengths.shortest === 15 && afterChoices.choices.lengths.longest === 60 && afterChoices.choices.notice.saved === 2880 && afterChoices.choices.horizon.saved === 8 && afterChoices.choices.break.saved === 2 && afterChoices.hours.zoneWords === zoneWords("Europe/Berlin"));
    // Her call lengths (plans/146-three-typed-call-lengths.md): one to three, typed as minutes, sent as a list.
    {
      const L = afterChoices.choices.lengths;
      check("the screen is given her lengths for typing: the limits, her price for the price beside each, the four words; and what an older app reads, with an empty note", L.label === "Call lengths" && L.offered?.join(",") === "15,30,60" && L.most === 3 && L.min === 5 && L.max === 360 && L.pricePer15Cents === PRICE && L.minutesLabel === "Minutes" && L.priceLabel === "Price" && L.add === "Add length" && L.remove === "Remove this length" && L.hint === "" && L.shortestLabel === "Shortest call" && L.longestLabel === "Longest call");
      const typed = (lengths: unknown) => post(maya, "choices", { ...good, lengths });
      const stored = async () => (await calendarOf(maya))?.lengths;
      check("refused, each in its own sentence: no length, a number that is not a length, four lengths, a length sent as words, lengths that are no list", said(await typed("15,30")) === `refused: ${CALENDAR_WORDS.needsAll}` && said(await typed([])) === `refused: ${CALENDAR_WORDS.lengthsNone}` && said(await typed([4, 30])) === `refused: ${CALENDAR_WORDS.lengthsWrong}` && said(await typed([30, 361])) === `refused: ${CALENDAR_WORDS.lengthsWrong}` && said(await typed([12.5])) === `refused: ${CALENDAR_WORDS.lengthsWrong}` && said(await typed([15, 30, 45, 60])) === `refused: ${CALENDAR_WORDS.lengthsTooMany}` && said(await typed(["15"])) === `refused: ${CALENDAR_WORDS.needsAll}` && (await stored()) === "15,30,60");
      check("16 minutes and 2 hours 15 minutes, typed longest first and one twice: saved shortest first, once each", said(await typed([135, 16, 16])) === CALENDAR_WORDS.choicesSaved && (await stored()) === "16,135");
      // The new app sends her lengths without the two old ends.
      const withoutEnds = Object.fromEntries(Object.entries(good).filter(([key]) => key !== "shortest" && key !== "longest"));
      check("typed lengths are saved without the old app's two ends beside them", said(await post(maya, "choices", { ...withoutEnds, lengths: [16, 135] })) === CALENDAR_WORDS.choicesSaved && (await stored()) === "16,135");
      const odd = (await read(maya)).choices.lengths;
      check("and shown: her two lengths; for an older app the two ends, and its list names 16 minutes too", odd.offered?.join(",") === "16,135" && odd.shortest === 16 && odd.longest === 135 && odd.choices.length === 73 && odd.choices.find((one) => one.value === 16)?.words === "16 minutes" && odd.choices.find((one) => one.value === 135)?.words === "2 hours 15 minutes");
      check("an older app that saves with the two ends as they are leaves her lengths alone", said(await post(maya, "choices", { ...good, shortest: 16, longest: 135 })) === CALENDAR_WORDS.choicesSaved && (await stored()) === "16,135");
      check("an older app that changes an end: the two ends and the step closest to 30 minutes between them", said(await post(maya, "choices", { ...good, shortest: 16, longest: 90 })) === CALENDAR_WORDS.choicesSaved && (await stored()) === "16,30,90");
      check("one length is enough", said(await typed([45])) === CALENDAR_WORDS.choicesSaved && (await stored()) === "45");
      check("back to 15 minutes, 30 minutes and 1 hour for what follows", said(await post(maya, "choices", good)) === CALENDAR_WORDS.choicesSaved && (await stored()) === "15,30,60");
    }
    // The notice in minutes (plans/101-booking-on-short-notice.md): under its new name, and under the old name with a
    // value from the new list, which is how an older app sends back a choice this server gave it.
    const rest: Partial<typeof good> = { ...good };
    delete rest.noticeHours;
    const noticeNow = async () => (await calendarOf(maya))?.noticeMinutes;
    check("the notice in minutes, under the new name: 1 hour is saved", said(await post(maya, "choices", { ...rest, noticeMinutes: 60 })) === CALENDAR_WORDS.choicesSaved && (await noticeNow()) === 60);
    check("an older app sends a new choice under the old name: 10 is 10 minutes, 240 is 4 hours", said(await post(maya, "choices", { ...rest, noticeHours: 10 })) === CALENDAR_WORDS.choicesSaved && (await noticeNow()) === 10 && said(await post(maya, "choices", { ...rest, noticeHours: 240 })) === CALENDAR_WORDS.choicesSaved && (await noticeNow()) === 240);
    check("and its old choices are still hours: 24 is 1 day, 72 is 3 days", said(await post(maya, "choices", { ...rest, noticeHours: 24 })) === CALENDAR_WORDS.choicesSaved && (await noticeNow()) === 1440 && said(await post(maya, "choices", { ...rest, noticeHours: 72 })) === CALENDAR_WORDS.choicesSaved && (await noticeNow()) === 4320);
    check("a notice on neither list is refused under either name, and none at all too", said(await post(maya, "choices", { ...rest, noticeMinutes: 24 })) === "refused: Choose one of the listed notice periods." && said(await post(maya, "choices", { ...rest, noticeHours: 30 })) === "refused: Choose one of the listed notice periods." && said(await post(maya, "choices", rest)) === `refused: ${CALENDAR_WORDS.needsAll}` && (await noticeNow()) === 4320);
    check("back to 2 days for what follows", said(await post(maya, "choices", good)) === CALENDAR_WORDS.choicesSaved && (await noticeNow()) === 2880);

    // ----------------------------------------------------------------------
    console.log("\n3. Weekly hours");
    const add = (weekday: number, from: string, to: string, more: Record<string, unknown> = {}) => post(maya, "hours", { add: { weekday, from, to, ...more } });
    check("hours added: the website's sentence, and the stretch is listed in the calendar's own time", said(await add(1, "18:00", "21:00")) === CALENDAR_WORDS.hoursAdded && lines(await read(maya)) === "Monday, 6:00 PM to 9:00 PM");
    check("to end at midnight, 00:00 is typed as the end: listed as midnight, and sent back as 00:00 for the form", said(await add(2, "22:00", "00:00")) === CALENDAR_WORDS.hoursAdded && lines(await read(maya)) === "Monday, 6:00 PM to 9:00 PM | Tuesday, 10:00 PM to midnight" && (await read(maya)).hours.list[1].to === "00:00" && (await read(maya)).hours.list[1].from === "22:00");
    check("a stretch past midnight is refused, with the way to enter it", said(await add(3, "22:00", "02:00")) === "refused: The end must be later than the start. To go past midnight, add the rest on the next day.");
    check("an overlap, a day that is none, a time that is none: each refused with the website's sentence", said(await add(1, "20:00", "22:00")) === "refused: Those hours overlap hours you already have on Monday. Nothing was saved." && said(await add(8, "09:00", "10:00")) === "refused: Choose a day of the week." && said(await add(4, "9 o'clock", "10:00")) === "refused: Enter both times, for example 18:00 and 21:00.");
    check("a field missing or of the wrong kind, and a request that is no change at all: refused, nothing added", said(await post(maya, "hours", { add: { weekday: 4, from: "09:00" } })) === `refused: ${CALENDAR_WORDS.needsAll}` && said(await post(maya, "hours", { add: "Thursday" })) === `refused: ${CALENDAR_WORDS.needsAll}` && said(await post(maya, "hours", { add: { weekday: "4", from: "09:00", to: "10:00" } })) === `refused: ${CALENDAR_WORDS.needsAll}` && said(await post(maya, "hours", {})) === `refused: ${CALENDAR_WORDS.needsAll}` && (await hoursOf(maya)).length === 2);
    check("\"Members only\" for a host who offers no membership: refused, nothing added", said(await add(4, "09:00", "10:00", { membersOnly: true })) === `refused: ${CALENDAR_WORDS.membersNotYetAdd}` && (await hoursOf(maya)).length === 2);
    const monday = (await read(maya)).hours.list[0];
    check("a stretch changed in one go: the website's sentence, the old one is gone and the new one is there", said(await post(maya, "hours", { remove: monday.id, add: { weekday: 3, from: "10:00", to: "12:30" } })) === CALENDAR_WORDS.hoursChanged && lines(await read(maya)) === "Tuesday, 10:00 PM to midnight | Wednesday, 10:00 AM to 12:30 PM");
    check("changing a stretch that is no longer there (or never was hers): refused, and nothing is added in its place", said(await post(maya, "hours", { remove: monday.id, add: { weekday: 5, from: "10:00", to: "11:00" } })) === `refused: ${CALENDAR_WORDS.hoursGone}` && said(await post(maya, "hours", { remove: randomUUID(), add: { weekday: 5, from: "10:00", to: "11:00" } })) === `refused: ${CALENDAR_WORDS.hoursGone}` && (await hoursOf(maya)).length === 2);
    // Olga has hours of her own. Maya can neither remove them nor put hers in their place.
    const [olgasHours] = await db.insert(schema.weeklyHours).values({ hostId: olga.id, weekday: 4, startMinute: 600, endMinute: 660 }).returning();
    const notHers = [await post(maya, "hours", { remove: olgasHours.id }), await post(maya, "hours", { remove: olgasHours.id, add: { weekday: 5, from: "10:00", to: "11:00" } })];
    const olgasNow = await db.select().from(schema.weeklyHours).where(eq(schema.weeklyHours.hostId, olga.id));
    check("another host's hours can be neither removed nor replaced", said(notHers[1]) === `refused: ${CALENDAR_WORDS.hoursGone}` && olgasNow.length === 1 && olgasNow[0].id === olgasHours.id && olgasNow[0].startMinute === 600 && (await hoursOf(maya)).length === 2);
    check("choices for members, or a look at the step for a cut, sent with hours that are only added: refused, nothing added", said(await post(maya, "hours", { add: { weekday: 5, from: "10:00", to: "11:00" }, cut: { mark: "x", members: [] } })) === `refused: ${CALENDAR_WORDS.hoursGone}` && said(await post(maya, "hours", { add: { weekday: 5, from: "10:00", to: "11:00" }, look: true })) === `refused: ${CALENDAR_WORDS.hoursGone}` && (await hoursOf(maya)).length === 2);
    // Olga never opened her calendar: she has no calendar row. Asking only to look makes none.
    const olgaLooks = await post(olga, "hours", { remove: randomUUID(), look: true });
    check("a look at the step for hours that are not there is refused, and makes no calendar for a host who has none", said(olgaLooks) === `refused: ${CALENDAR_WORDS.hoursGone}` && (await calendarOf(olga)) === undefined);
    const wednesday = (await read(maya)).hours.list[1];
    check("a stretch removed (a cut that touches nobody is saved directly): the website's sentence", said(await post(maya, "hours", { remove: wednesday.id })) === CALENDAR_WORDS.hoursRemoved && lines(await read(maya)) === "Tuesday, 10:00 PM to midnight");

    // Hours for several days at once (plans/75-easier-to-use.md, Part 5a): the same hours on every day sent, all or nothing.
    const addOn = (weekdays: unknown, from: string, to: string, more: Record<string, unknown> = {}) => post(maya, "hours", { add: { weekdays, from, to, ...more } });
    check(
      "hours added for five days in one go are five stretches, and the sentence names the days",
      said(await addOn([1, 2, 3, 4, 5], "09:00", "17:00")) === "Those hours were added on Monday, Tuesday, Wednesday, Thursday and Friday." &&
        lines(await read(maya)) === "Monday, 9:00 AM to 5:00 PM | Tuesday, 9:00 AM to 5:00 PM | Tuesday, 10:00 PM to midnight | Wednesday, 9:00 AM to 5:00 PM | Thursday, 9:00 AM to 5:00 PM | Friday, 9:00 AM to 5:00 PM",
    );
    // Monday is free at that time and comes first; Tuesday overlaps her hours from 10 PM. So Monday must be undone.
    check("if one of the days overlaps hours she has, nothing is saved for any day (the free day before it neither), and that day is named", said(await addOn([1, 2], "21:30", "22:30")) === "refused: Those hours overlap hours you already have on Tuesday. Nothing was saved." && (await hoursOf(maya)).length === 6);
    check("a day that is none among the days: refused, and the day before it in the list is not saved either", said(await addOn([6, 8], "10:00", "11:00")) === "refused: Choose a day of the week." && (await hoursOf(maya)).length === 6);
    check("no day ticked: refused with a plain sentence; a list that is no list of days, or longer than a week: refused", said(await addOn([], "10:00", "11:00")) === "refused: Choose a day of the week." && said(await addOn("Saturday", "10:00", "11:00")) === `refused: ${CALENDAR_WORDS.needsAll}` && said(await addOn([6, "7"], "10:00", "11:00")) === `refused: ${CALENDAR_WORDS.needsAll}` && said(await addOn([1, 2, 3, 4, 5, 6, 7, 1], "10:00", "11:00")) === `refused: ${CALENDAR_WORDS.needsAll}` && (await hoursOf(maya)).length === 6);
    check("\"Members only\" ticked for several days: refused for a host who offers no membership, as for one day; nothing added", said(await addOn([6, 7], "10:00", "11:00", { membersOnly: true })) === `refused: ${CALENDAR_WORDS.membersNotYetAdd}` && (await hoursOf(maya)).length === 6);
    check("a list of one day, and a day sent twice, are one stretch, with the sentence for one day", said(await addOn([6, 6], "10:00", "11:00")) === CALENDAR_WORDS.hoursAdded && (await hoursOf(maya)).filter((one) => one.weekday === 6).length === 1);
    check("one day sent the old way still works, beside the list", said(await add(7, "10:00", "11:00")) === CALENDAR_WORDS.hoursAdded && (await hoursOf(maya)).filter((one) => one.weekday === 7).length === 1);
    const saturday = (await hoursOf(maya)).find((one) => one.weekday === 6)!;
    check("several days are only for hours that are added: a stretch is changed one day at a time", said(await post(maya, "hours", { remove: saturday.id, add: { weekdays: [5, 6], from: "18:00", to: "19:00" } })) === `refused: ${CALENDAR_WORDS.needsAll}` && said(await post(maya, "hours", { remove: saturday.id, add: { weekdays: [6], from: "12:00", to: "13:00" } })) === CALENDAR_WORDS.hoursChanged && (await hoursOf(maya)).length === 8);
    // Back to the one stretch the parts below start from.
    await db.delete(schema.weeklyHours).where(and(eq(schema.weeklyHours.hostId, maya.id), or(sql`${schema.weeklyHours.weekday} <> 2`, eq(schema.weeklyHours.startMinute, 540))));
    check("(her week is back to the one stretch the parts below start from)", lines(await read(maya)) === "Tuesday, 10:00 PM to midnight");

    // ----------------------------------------------------------------------
    console.log("\n3b. The calendar she paints on: everything saved together (plans/94, part 3)");
    {
      const sendSet = (set: Record<string, unknown>) => post(maya, "set", set);
      const datesOf = async () => (await db.select().from(schema.dayHours).where(eq(schema.dayHours.hostId, maya.id))).sort((a, b) => a.day.localeCompare(b.day)).map((row) => `${row.day}:${row.hours.map((block) => `${block.startMinute}-${block.endMinute}`).join("+")}`).join(" | ");
      const grid = (await read(maya)).grid;
      const plus = (days: number) => new Date(Date.parse(`${grid.today}T12:00:00Z`) + days * DAY).toISOString().slice(0, 10);
      const [tuesday] = await hoursOf(maya);
      // (plans/162, part 2: what the numbers that stand out are worked out with. A host with no calendar row yet gets the shortest notice and four weeks.)
      const [ownCalendar] = await db.select().from(schema.hostCalendars).where(eq(schema.hostCalendars.userId, maya.id));
      check(
        "and the server's clock, her notice and how many weeks ahead she can be booked, for the numbers of the people who wait",
        grid.booking !== undefined && Math.abs(Date.parse(grid.booking.now) - Date.now()) < 60_000 && grid.booking.noticeMinutes === Math.max(ownCalendar?.noticeMinutes ?? 10, 10) && grid.booking.horizonWeeks === (ownCalendar?.horizonWeeks ?? 4) && JSON.stringify(grid.waiting) === "{}",
        JSON.stringify(grid.booking),
      );
      // One person waits for Tuesday 2 PM by her calendar's clock: the number is sent on that hour of the week, and what she is taken for comes with it.
      const [waits] = await db.insert(schema.timeWaits).values({ customerId: ben.id, hostId: maya.id, hours: [38], timeZone: grid.timeZone, lengthMinutes: 30, lookedUntil: new Date() }).returning();
      const waited = await read(maya);
      await db.delete(schema.timeWaits).where(eq(schema.timeWaits.id, waits.id));
      check("a person who waits is sent as a number on the hour of her week, never as a name, together with what she is taken for", JSON.stringify(waited.grid.waiting) === '{"38":1}' && waited.kept.week !== undefined && !JSON.stringify(waited.grid).includes(ben.id), JSON.stringify(waited.grid.waiting));
      check(
        "the screen is sent her usual week in minutes, today as her calendar's zone has it, no date with its own hours, and nothing locked",
        grid.timeZone === "Europe/Berlin" && grid.today === new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Berlin" }).format(new Date()) && JSON.stringify(grid.weekly) === JSON.stringify([{ id: tuesday.id, weekday: 2, startMinute: 1320, endMinute: 1440, membersOnly: false }]) && grid.dates.length === 0 && grid.off.length === 0 && grid.membersLocked === null,
        JSON.stringify(grid).slice(0, 200),
      );
      const whole = await sendSet({ remove: [tuesday.id], add: [{ weekday: 1, startMinute: 540, endMinute: 720 }], dates: [{ day: plus(3), hours: [{ startMinute: 600, endMinute: 660 }] }, { day: plus(4), hours: [] }] });
      check(
        "one Save: a stretch removed, one added, a date given its own hours and a date closed, all saved together, with the website's sentence",
        said(whole) === CALENDAR_WORDS.hoursSaved && lines(await read(maya)) === "Monday, 9:00 AM to 12:00 PM" && (await datesOf()) === `${plus(3)}:600-660 | ${plus(4)}:`,
        `${said(whole)} / ${await datesOf()}`,
      );
      const sentBack = (await read(maya)).grid.dates;
      check("the screen is then sent those two dates: one with its hours, one closed", JSON.stringify(sentBack) === JSON.stringify([{ day: plus(3), hours: [{ startMinute: 600, endMinute: 660, membersOnly: false }] }, { day: plus(4), hours: [] }]));
      const half = await sendSet({ remove: [], add: [{ weekday: 3, startMinute: 540, endMinute: 600 }], dates: [{ day: plus(-1), hours: [] }] });
      check("all or nothing: a set with a date that has passed is refused, and the hours sent with it are not added", said(half) === `refused: ${CALENDAR_WORDS.dayPast}` && (await hoursOf(maya)).length === 1, said(half));
      const notHers = await sendSet({ remove: [(await db.select().from(schema.weeklyHours).where(eq(schema.weeklyHours.hostId, olga.id)))[0].id], add: [], dates: [] });
      const shapeless = [await sendSet({}), await sendSet({ remove: "all", add: [], dates: [] }), await sendSet({ remove: [], add: [{ weekday: 3, startMinute: "540", endMinute: 600 }], dates: [] }), await sendSet({ remove: [], add: [], dates: [{ day: "tomorrow", hours: [] }] })];
      check(
        "another host's stretch cannot be removed by a set, and a set that is not of its shape is refused: nothing changes",
        said(notHers).startsWith("refused: ") && shapeless.every((reply) => said(reply).startsWith("refused: ")) && (await db.select().from(schema.weeklyHours).where(eq(schema.weeklyHours.hostId, olga.id))).length === 1 && (await hoursOf(maya)).length === 1 && (await datesOf()) === `${plus(3)}:600-660 | ${plus(4)}:`,
        `${said(notHers)} / ${shapeless.map(said).join(" / ")}`,
      );
      check('"Members only" in a set, on a stretch or in a date\'s list, for a host who offers no membership: refused, nothing saved', said(await sendSet({ remove: [], add: [{ weekday: 4, startMinute: 540, endMinute: 600, membersOnly: true }], dates: [] })) === `refused: ${CALENDAR_WORDS.membersNotYetKeep}` && said(await sendSet({ remove: [], add: [], dates: [{ day: plus(5), hours: [{ startMinute: 540, endMinute: 600, membersOnly: true }] }] })) === `refused: ${CALENDAR_WORDS.membersNotYetKeep}` && (await hoursOf(maya)).length === 1);
      const back = await sendSet({ remove: [(await hoursOf(maya))[0].id], add: [{ weekday: 2, startMinute: 1320, endMinute: 1440 }], dates: [{ day: plus(3), hours: null }, { day: plus(4), hours: null }] });
      check("both dates put back to her usual week, and her week moved back, in one Save", said(back) === CALENDAR_WORDS.hoursSaved && (await datesOf()) === "" && lines(await read(maya)) === "Tuesday, 10:00 PM to midnight", `${said(back)} / ${await datesOf()}`);
    }

    // ----------------------------------------------------------------------
    console.log("\n4. Time off, and her own bookings");
    const year = new Date().getUTCFullYear() + 1;
    const offFrom = `${year}-03-10T13:00`;
    const offTo = `${year}-03-10T17:30`;
    check("time off for part of a day: the website's sentence", said(await post(maya, "off", { from: offFrom, to: offTo })) === CALENDAR_WORDS.offAdded);
    const [savedOff] = await offOf(maya);
    const withOff = await read(maya);
    check("the times typed are read in her calendar's zone (Berlin), not the server's or the phone's, and listed in it", savedOff?.startsAt.getTime() === momentIn("Europe/Berlin", offFrom)?.getTime() && savedOff.endsAt.getTime() === momentIn("Europe/Berlin", offTo)?.getTime() && withOff.off.list.length === 1 && withOff.off.list[0].words === `${inZone("Europe/Berlin", savedOff.startsAt)} to ${inZone("Europe/Berlin", savedOff.endsAt)}` && /1:00 PM/.test(withOff.off.list[0].words), withOff.off.list[0]?.words);
    check("an end before the start, time off already over, a field missing: each refused", said(await post(maya, "off", { from: offTo, to: offFrom })) === "refused: The end must be later than the start." && said(await post(maya, "off", { from: "2020-01-01T10:00", to: "2020-01-02T10:00" })) === "refused: That time off is already over." && said(await post(maya, "off", { from: offFrom })) === `refused: ${CALENDAR_WORDS.needsAll}` && said(await post(maya, "off", { from: "soon", to: "later" })) === "refused: Enter when your time off starts and ends." && (await offOf(maya)).length === 1);
    // Olga has time off too. Maya cannot remove it.
    const [olgasOff] = await db.insert(schema.timeOff).values({ hostId: olga.id, startsAt: new Date(Date.now() + DAY), endsAt: new Date(Date.now() + 2 * DAY) }).returning();
    await post(maya, "off-remove", { id: olgasOff.id });
    check("another host's time off cannot be removed", (await offOf(olga)).length === 1);
    check("her own is removed: the website's sentence", said(await post(maya, "off-remove", { id: savedOff.id })) === CALENDAR_WORDS.offRemoved && (await offOf(maya)).length === 0 && said(await post(maya, "off-remove", {})) === `refused: ${CALENDAR_WORDS.needsAll}`);
    // Maya has asked Olga for a call: a request that waits takes Maya's own time (written straight into the database).
    {
      const startsAt = new Date(Math.floor((Date.now() + 3 * DAY) / 60_000) * 60_000);
      const endsAt = new Date(startsAt.getTime() + 30 * MINUTE);
      const [booking] = await db.insert(schema.bookings).values({ hostId: olga.id, customerId: maya.id, startsAt, endsAt, lengthMinutes: 30, breakMinutes: 5, pricePer15Cents: PRICE, totalCents: 2 * PRICE, freeCancelMinutes: 0, stage: "waiting", source: "customer", requestKey: randomUUID(), requestedAt: now, cardConsentVersion: CARD_CONSENT_VERSION }).returning();
      await db.insert(schema.busyEntries).values({ bookingId: booking.id, userId: maya.id, startsAt, endsAt: new Date(endsAt.getTime() + 5 * MINUTE) });
      const own = (await read(maya)).own;
      check("her own request to another host is listed as taking her time, in her calendar's zone, with the booking it belongs to", own?.title === CALENDAR_WORDS.ownTitle && own.list.length === 1 && own.list[0].bookingId === booking.id && own.list[0].words === `${inZone("Europe/Berlin", startsAt)} to ${inZone("Europe/Berlin", endsAt)}: your request to Olga Other ${RUN}, waiting for an answer. You can be booked again from ${inZone("Europe/Berlin", new Date(endsAt.getTime() + 5 * MINUTE))}.`, own?.list[0]?.words);
    }

    // ----------------------------------------------------------------------
    console.log("\n5. A paused account");
    await db.update(schema.user).set({ pausedAt: new Date(), pausedReason: "a check" }).where(eq(schema.user.id, maya.id));
    const pausedPage = await get(maya);
    const pausedSteps = [await post(maya, "choices", good), await add(4, "09:00", "10:00"), await post(maya, "off", { from: offFrom, to: offTo }), await post(maya, "off-remove", { id: randomUUID() })];
    check("can read her calendar, is told so, and every step is refused; nothing changed", pausedPage.status === 200 && (pausedPage.json as AppCalendar).paused === CALENDAR_WORDS.paused && pausedSteps.every((reply) => refusal(reply) === "paused") && (await hoursOf(maya)).length === 1 && (await offOf(maya)).length === 0);
    await db.update(schema.user).set({ pausedAt: null, pausedReason: null }).where(eq(schema.user.id, maya.id));

    // ----------------------------------------------------------------------
    console.log("\n6. A cut in hours, and her members (Stripe's test mode)");
    if (!process.env.STRIPE_SECRET_KEY?.startsWith("sk_test_")) console.log("  SKIPPED: this part needs a Stripe test key, and none is set here");
    else {
      const { stripe } = await import("../src/lib/payments/stripe");
      const { createPaymentForCall } = await import("../src/lib/payments/hold");
      const J = await import("../src/lib/membership/join");
      const C = await import("../src/lib/membership/charge");
      const { MEMBERSHIP_WORDING_VERSION } = await import("../src/lib/membership/wording");
      const { changeWeeklyHours, CalendarError } = await import("../src/lib/booking/calendar");
      membersTried = true;
      const membershipOf = async (id: string) => (await db.select().from(schema.memberships).where(eq(schema.memberships.id, id)))[0];
      /** The two have talked: a past call that both joined, written straight into the database as our own record. */
      async function talked(hostId: string, customer: Person): Promise<Date> {
        const startsAt = new Date(Math.floor((Date.now() - 2 * DAY) / 1000) * 1000);
        const endsAt = new Date(startsAt.getTime() + 15 * MINUTE);
        await db.transaction(async (tx) => {
          const [call] = await tx.insert(schema.calls).values({ hostId, customerId: customer.id, startsAt, endsAt, roomName: `appcal-${randomUUID()}`, pricePer15Cents: PRICE, freeCancelMinutes: 0, closedAt: new Date(endsAt.getTime() + MINUTE) }).returning();
          await createPaymentForCall(tx, call);
          await tx.insert(schema.bookings).values({ hostId, customerId: customer.id, startsAt, endsAt, lengthMinutes: 15, breakMinutes: 5, pricePer15Cents: PRICE, totalCents: PRICE, freeCancelMinutes: 0, stage: "accepted", source: "customer", requestKey: randomUUID(), requestedAt: startsAt, decidedAt: startsAt, cardConsentVersion: CARD_CONSENT_VERSION, callId: call.id });
          for (const who of [hostId, customer.id]) {
            const session = `PA_${randomUUID().slice(0, 12)}`;
            for (const [type, at] of [["participant_joined", 0], ["participant_left", 900]] as const) {
              await tx.insert(schema.attendanceEvents).values({ provider: "livekit", providerEventId: `appcal-${randomUUID()}`, callId: call.id, type, roomSessionId: "RM_appcal", participantIdentity: who, participantSessionId: session, providerTime: new Date(startsAt.getTime() + at * 1000), payload: "{}" });
            }
          }
        });
        return startsAt;
      }
      // Maya can be paid (marked so), offers a membership of 2 hours a month, and the founder's switch covers her.
      await db.insert(schema.hostSettings).values({ userId: maya.id, payoutsReady: true }).onConflictDoUpdate({ target: schema.hostSettings.userId, set: { payoutsReady: true } });
      await db.insert(schema.membershipOffers).values({ hostId: maya.id, on: true, pricePer15Cents: 750, includedMinutes: 120 });
      await setSwitches({ memberships: "named", membershipsHosts: [...new Set([...before.membershipsHosts, maya.id])] });
      // Her week: Monday 9 to 10 (4 hours in four weeks), Tuesday 9 to 9:30 (2 hours), and Wednesday 9 to 9:15 (1 hour).
      await db.delete(schema.weeklyHours).where(eq(schema.weeklyHours.hostId, maya.id));
      await db.insert(schema.weeklyHours).values([{ hostId: maya.id, weekday: 1, startMinute: 540, endMinute: 600 }, { hostId: maya.id, weekday: 2, startMinute: 540, endMinute: 570 }, { hostId: maya.id, weekday: 3, startMinute: 540, endMinute: 555 }]);
      const bensLastCall = await talked(maya.id, ben);
      const jaysLastCall = await talked(maya.id, jay);
      // Ben is her member, his first month held with a test card. Jay is invited.
      const invitedBen = await J.invite({ hostId: maya.id, customerId: ben.id, now: new Date() });
      const bens = await J.join({ customerId: ben.id, inviteId: invitedBen.inviteId, requestId: randomUUID(), agreed: true, wordingVersion: MEMBERSHIP_WORDING_VERSION, now: new Date() });
      await C.payNow({ monthId: bens.monthId, memberId: ben.id });
      const [bensMonth] = await db.select().from(months).where(eq(months.id, bens.monthId));
      await stripe().paymentIntents.confirm(bensMonth.stripePaymentIntentId!, { payment_method: "pm_card_visa", return_url: "https://example.com/return" });
      if ((await C.syncMonth(bens.monthId, new Date())).status !== "held") throw new Error("A test month could not be held at Stripe.");
      const jays = await J.invite({ hostId: maya.id, customerId: jay.id, now: new Date() });
      // ---- A time kept for one person (part 15b): Ben and Jay were her customers in a call, Sam was not.
      {
        const keptOf = async () => db.select().from(schema.keptTimes).where(eq(schema.keptTimes.hostId, maya.id));
        const dayIn = (days: number) => new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Berlin", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date(Date.now() + days * DAY));
        const start = `${dayIn(5)}T10:00`;
        const page = (await read(maya)).kept;
        // The day of the last call stands beside each name (plans/75-easier-to-use.md, choice U), so a person is found by how their line begins.
        const lineOf = (who: Person) => (one: { name: string }) => one.name.startsWith(`${who.name} (last call `);
        const bensKey = page.people.find(lineOf(ben))?.key ?? "";
        const jaysKey = page.people.find(lineOf(jay))?.key ?? "";
        check("beside each name stands the day of their last call, in her calendar's zone (Berlin)", page.people.find(lineOf(ben))?.name === KEPT_WORDS.personLine(ben.name, dayInZone("Europe/Berlin", bensLastCall)) && page.people.find(lineOf(jay))?.name === KEPT_WORDS.personLine(jay.name, dayInZone("Europe/Berlin", jaysLastCall)) && /\(last call [A-Z][a-z]{2} \d{1,2}, \d{4}\)$/.test(page.people[0]?.name ?? ""), page.people.map((one) => one.name).join(" | "));
        check("she is offered the two people who were her customers in a call, each as a choice that is no account id, with the lengths she offers", page.none === null && page.people.length === 2 && bensKey.length > 20 && jaysKey.length > 20 && bensKey !== jaysKey && !bensKey.includes(ben.id) && page.lengths.map((one) => one.value).join(",") === "15,30,60" && page.labels.start === KEPT_WORDS.start("Europe/Berlin"));
        const keep = (body: Record<string, unknown>) => post(maya, "kept", body);
        check("a choice she was never sent (a stranger, a made-up one), and a field missing: refused, nothing kept", said(await keep({ person: "not-a-choice", start, length: 30 })) === `refused: ${KEPT_WORDS.notThisPerson}` && said(await keep({ person: bensKey, start })) === `refused: ${CALENDAR_WORDS.needsAll}` && said(await keep({ person: bensKey, start: "soon", length: 30 })) === `refused: ${KEPT_WORDS.noStart}` && (await keptOf()).length === 0);
        // Olga is a host too, and Ben was her customer in a call as well. Each of the two hosts is sent a choice of her
        // own for him, and the other's is of no use to her.
        await db.insert(schema.hostSettings).values({ userId: olga.id, payoutsReady: true }).onConflictDoUpdate({ target: schema.hostSettings.userId, set: { payoutsReady: true } });
        await talked(olga.id, ben);
        const mayasAnswer = await get(maya);
        const olgasAnswer = await get(olga);
        const olgasKey = (olgasAnswer.json as AppCalendar).kept.people.find(lineOf(ben))?.key ?? "";
        // Olga has no calendar yet (she never saved one). A look at a card (plans/97, part 2) makes none.
        const olgaHadNone = (await calendarOf(olga)) === undefined;
        const olgasFirstLook = ((await post(olga, "kept-about", { person: olgasKey })).json as AppKeepCard).card;
        check("a look at a card makes no calendar for a host who has none", olgaHadNone && olgasFirstLook?.name === ben.name && (await calendarOf(olga)) === undefined, `${olgaHadNone} ${olgasFirstLook?.name}`);
        check("another host is sent her own choice for the same person, and neither host can use the other's", olgasKey.length > 20 && olgasKey !== bensKey && said(await post(olga, "kept", { person: bensKey, start, length: 30 })) === `refused: ${KEPT_WORDS.notThisPerson}` && said(await keep({ person: olgasKey, start, length: 30 })) === `refused: ${KEPT_WORDS.notThisPerson}` && (await keptOf()).length === 0);
        // With her own choice Olga is let past "who": she is then refused for the start she typed. (Maya's own choice is used for real below.)
        check("each can use her own", said(await post(olga, "kept", { person: olgasKey, start: "soon", length: 30 })) === `refused: ${KEPT_WORDS.noStart}`);
        check("no account id is anywhere in either host's calendar answer", [maya, olga, ben, jay].every((one) => !mayasAnswer.text.includes(one.id) && !olgasAnswer.text.includes(one.id)));
        check("too soon to be booked (5 minutes ahead: a kept time needs 10, plans/101), and a length she does not offer: the website's sentences", said(await keep({ person: bensKey, start: new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Berlin", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).format(new Date(Date.now() + 5 * MINUTE)).replace(" ", "T"), length: 30 })) === `refused: ${KEPT_WORDS.tooSoon(10)}` && said(await keep({ person: bensKey, start, length: 5 })) === `refused: ${KEPT_WORDS.notALength}` && (await keptOf()).length === 0);
        // Ben has the app on a phone (a made-up registration): what is written for it is looked at below.
        const { phoneProbe } = await import("./phone-probe");
        const bensPhone = await phoneProbe(ben.id);
        check("kept: the website's sentence", said(await keep({ person: bensKey, start, length: 30 })) === KEPT_WORDS.kept);
        const [kept] = await keptOf();
        const told = async (what: string) => (await db.select().from(schema.messages).where(and(eq(schema.messages.userId, ben.id), eq(schema.messages.key, `kept-time:${kept?.id}:${what}`)))).length;
        const listed = (await read(maya)).kept.list;
        check("the time is read in her calendar's zone, is for Ben, is on her list in her zone, and Ben was told once", kept?.customerId === ben.id && kept.lengthMinutes === 30 && kept.startsAt.getTime() === momentIn("Europe/Berlin", start)?.getTime() && listed.length === 1 && listed[0].id === kept.id && listed[0].words === KEPT_WORDS.line(inZone("Europe/Berlin", kept.startsAt), 30, ben.name) && (await told("kept")) === 1, listed[0]?.words);
        const [keptNotice] = await bensPhone.wrote();
        const handed = await bensPhone.sent();
        const leads = keptNotice ? await bensPhone.opened(keptNotice.id) : null;
        check("Ben's phone is told \"Connect has written to you.\" and nothing more; touched, it leads to that very kept time on her page", (await bensPhone.wrote()).length === 1 && keptNotice?.variant === "kept" && handed.join("|") === `${APP_NAME} has written to you.` && JSON.stringify(leads) === JSON.stringify({ screen: "kept", handle: `ac${RUN}maya`, id: kept.id }), `${handed.join("|")} ${JSON.stringify(leads)}`);
        check("she is taken at that time now: a second time kept then, for Jay, is refused", said(await keep({ person: jaysKey, start, length: 30 })) === `refused: ${KEPT_WORDS.taken}` && (await keptOf()).length === 1);
        check("another host cannot remove it", said(await post(olga, "kept-remove", { id: kept.id })) === `refused: ${KEPT_WORDS.notThere}` && (await keptOf())[0]?.endedAt === null);
        check("removed: the website's sentence; it is off her list, and Ben was told once", said(await post(maya, "kept-remove", { id: kept.id })) === KEPT_WORDS.removed && (await keptOf())[0]?.endedHow === "removed" && (await read(maya)).kept.list.length === 0 && (await told("removed")) === 1);
        const wrote = await bensPhone.wrote();
        const handedRemoved = await bensPhone.sent();
        const removedLeads = wrote[1] ? await bensPhone.opened(wrote[1].id) : null;
        check("Ben's phone is told once more, again \"Connect has written to you.\" and nothing more; the first notification now leads nowhere, the second to her page", wrote.length === 2 && wrote[1].variant === "kept_removed" && handedRemoved.join("|") === `${APP_NAME} has written to you.` && (await bensPhone.opened(keptNotice.id)) === null && JSON.stringify(removedLeads) === JSON.stringify({ screen: "host", handle: `ac${RUN}maya` }), `${handedRemoved.join("|")} ${JSON.stringify(removedLeads)}`);
        // Maya keeps another time for Ben and removes it. Before his phone is told, Ben blocks her. (The block is
        // written straight into the database and taken away again: only what his phone is told is looked at here.)
        const keptAgain = said(await keep({ person: bensKey, start: `${dayIn(6)}T10:00`, length: 30 }));
        await bensPhone.sent();
        const second = (await keptOf()).find((one) => one.endedAt === null);
        const removedAgain = said(await post(maya, "kept-remove", { id: second?.id }));
        await db.insert(schema.blocks).values({ blockerId: ben.id, blockedId: maya.id });
        const handedAfterBlock = await bensPhone.sent();
        const unsent = (await bensPhone.wrote()).find((one) => one.eventKey === `kept-time:${second?.id}:removed`);
        const unsentLeads = unsent ? await bensPhone.opened(unsent.id) : "no notice was written";
        check("a removal his phone had not been told about when he blocked her is never sent, and leads nowhere", keptAgain === KEPT_WORDS.kept && removedAgain === KEPT_WORDS.removed && unsent?.variant === "kept_removed" && handedAfterBlock.length === 0 && unsent.status === "not_wanted" && unsentLeads === null, `${keptAgain} / ${removedAgain} / ${handedAfterBlock.join("|")} ${unsent?.status} ${JSON.stringify(unsentLeads)}`);
        await db.delete(schema.blocks).where(and(eq(schema.blocks.blockerId, ben.id), eq(schema.blocks.blockedId, maya.id)));
        await bensPhone.remove();
        check("removing it again, or one that never was: refused", said(await post(maya, "kept-remove", { id: kept.id })) === `refused: ${KEPT_WORDS.notThere}` && said(await post(maya, "kept-remove", { id: randomUUID() })) === `refused: ${KEPT_WORDS.notThere}` && said(await post(maya, "kept-remove", {})) === `refused: ${CALENDAR_WORDS.needsAll}`);

        // ---- The person's card, and the calendar she chooses the time on (plans/97-keep-a-time-on-a-calendar.md, part 2).
        const { KEPT } = await import("../src/lib/booking/rules");
        const { WAITING_WORDS } = await import("../src/lib/booking/waiting-words");
        const about = (who: Person | null, body: unknown = {}) => post(who, "kept-about", body);
        const cardOf = async (who: Person, person: string) => ((await about(who, { person })).json as AppKeepCard).card;
        /** A moment as the day-and-time field holds it, on Berlin's clock: "2026-12-10T15:00". */
        const fieldIn = (at: Date) => new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Berlin", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).format(at).replace(" ", "T");
        const week = (await read(maya)).kept.week;
        check(
          "she is sent the calendar to choose the time on: her zone, today, a first start on a whole minute, a last start 90 days ahead, the break she saved, and the website's words",
          week !== undefined && week.timeZone === "Europe/Berlin" && week.today === dayIn(0) && Date.parse(week.earliest) % MINUTE === 0 && Date.parse(week.earliest) >= Date.now() + 9 * MINUTE && Date.parse(week.earliest) <= Date.now() + 11 * MINUTE && Math.abs(Date.parse(week.latest) - Date.now() - KEPT.daysAhead * DAY) < 5 * MINUTE && week.how === KEPT_WORDS.gridHowPhone && week.keys.taken === KEPT_WORDS.keyTaken && week.keys.shut === KEPT_WORDS.keyShut && week.keys.block === KEPT_WORDS.keyBlock && week.hints.taken === KEPT_WORDS.taken && week.hints.tooFar === KEPT_WORDS.tooFar && week.noCard === KEPT_WORDS.noCard && week.breakMinutes === (await calendarOf(maya))?.breakMinutes,
          JSON.stringify(week),
        );
        const bare = await about(maya, { person: bensKey });
        const bareCard = (bare.json as AppKeepCard).card;
        check(
          "the card of the person she chose: his name, their one call and its day in her zone, a new customer, no ID confirmed, no note; and no account id",
          bareCard?.name === ben.name && bareCard.line === KEPT_WORDS.cardLine(1, dayInZone("Europe/Berlin", bensLastCall)) && bareCard.rating === null && bareCard.ratingWords === WAITING_WORDS.newCustomer && bareCard.idConfirmed === false && bareCard.note === null && !bare.text.includes(ben.id) && !bare.text.includes(maya.id),
          bare.text,
        );
        await db.insert(schema.hostNotes).values({ hostId: maya.id, customerId: ben.id, text: "Likes to talk about sourdough." });
        await db.insert(schema.identityChecks).values({ userId: ben.id, stripeSessionId: `vs_customer_${ben.id}`, status: "verified", adult: true, verifiedName: ben.name, checkedAt: new Date() });
        const full = await cardOf(maya, bensKey);
        check("with her note about him and his ID confirmed, the card says both, in the words that stand beside a request", full?.idConfirmed === true && full.note?.title === WAITING_WORDS.noteTitle(ben.name) && full.note.hint === WAITING_WORDS.noteHint && full.note.text === "Likes to talk about sourdough.", JSON.stringify(full));
        // His connected account is on the card (plans/132), by its network, name and link, never the network's number.
        await db.insert(schema.socialAccounts).values({ userId: ben.id, network: "instagram", nameTyped: `ben.${RUN}`, nameKey: `ben.${RUN}`, url: `https://accounts.invalid/instagram/ben.${RUN}`, code: `connect-${RUN}`, codeExpiresAt: new Date(Date.now() + DAY), confirmedAt: new Date(), providerAccountId: `number-${RUN}` });
        const withAccount = await cardOf(maya, bensKey);
        check("the card carries the account he connected by signing in, and nothing of the network's number", JSON.stringify(withAccount?.accounts) === JSON.stringify([{ label: "Instagram", name: `ben.${RUN}`, url: `https://accounts.invalid/instagram/ben.${RUN}` }]) && JSON.stringify(full?.accounts) === "[]" && !JSON.stringify(withAccount).includes(`number-${RUN}`), JSON.stringify(withAccount));
        const olgasCard = await cardOf(olga, olgasKey);
        check("no card for a choice she was never sent, nor for another host's choice for the same person; the other host is shown him too, without Maya's note", (await cardOf(maya, "not-a-choice")) === null && (await cardOf(maya, olgasKey)) === null && (await cardOf(olga, bensKey)) === null && olgasCard?.name === ben.name && olgasCard.note === null, JSON.stringify(olgasCard));
        check("nobody, someone who is no host, and a choice left out: refused", refusal(await about(null, { person: bensKey })) === "not_signed_in" && refusal(await about(sam, { person: bensKey })) === "not_found" && said(await about(maya, {})) === `refused: ${CALENDAR_WORDS.needsAll}`);
        await db.insert(schema.blocks).values({ blockerId: ben.id, blockedId: maya.id });
        const acrossBlock = await cardOf(maya, bensKey);
        await db.delete(schema.blocks).where(and(eq(schema.blocks.blockerId, ben.id), eq(schema.blocks.blockedId, maya.id)));
        check("after he blocked her she is shown no card of his", acrossBlock === null, JSON.stringify(acrossBlock));
        await db.delete(schema.identityChecks).where(eq(schema.identityChecks.userId, ben.id));
        await db.delete(schema.hostNotes).where(eq(schema.hostNotes.hostId, maya.id));
        // The first start she is sent is the rule's own edge: a minute before it is refused, in the sentence she is sent as the hint, and that minute is kept.
        // (The minute may pass between the reading and the keeping: then the whole look is made once more, from a fresh reading.)
        const savedBreak = (await calendarOf(maya))?.breakMinutes ?? -1;
        let edge = new Date(0);
        let early = "";
        let atEdge = "";
        let hintSent: string | null = null;
        for (let tries = 0; tries < 2 && atEdge !== KEPT_WORDS.kept; tries++) {
          const fresh = (await read(maya)).kept.week;
          edge = new Date(fresh?.earliest ?? 0);
          hintSent = fresh?.hints.tooSoon ?? null;
          early = said(await keep({ person: bensKey, start: fieldIn(new Date(edge.getTime() - MINUTE)), length: 30 }));
          atEdge = said(await keep({ person: bensKey, start: fieldIn(edge), length: 30 }));
        }
        const edgeRow = (await keptOf()).find((one) => one.endedAt === null);
        const takenNow = (await read(maya)).kept.week?.taken ?? [];
        check(
          "a minute before the first start she is sent is too soon, in the very sentence she is sent as the hint; that minute is kept, and is then among what she is taken for, with the break she saved after it",
          hintSent !== null && early === `refused: ${hintSent}` && atEdge === KEPT_WORDS.kept && edgeRow?.startsAt.getTime() === edge.getTime() && savedBreak >= 0 && takenNow.some((one) => Date.parse(one.startsAt) === edge.getTime() && Date.parse(one.endsAt) === edge.getTime() + (30 + savedBreak) * MINUTE),
          `${early} / ${atEdge} / ${fieldIn(edge)} / break ${savedBreak} / ${JSON.stringify(takenNow)}`,
        );
        if (edgeRow) await post(maya, "kept-remove", { id: edgeRow.id });
      }
      const stretch = async (weekday: number) => (await hoursOf(maya)).find((one) => one.weekday === weekday)!;
      const state = async () => ({ hours: (await hoursOf(maya)).length, ben: await membershipOf(bens.membershipId), jay: await membershipOf(jays.membershipId) });
      const untouchedBy = async (reply: Reply, hours: number) => {
        const s = await state();
        return s.hours === hours && s.ben.hostStoppedAt === null && s.ben.offerId === null && s.jay.status === "invited" ? "" : `changed: ${reply.status} ${s.hours} hours, Jay is ${s.jay.status}`;
      };

      const withMembers = await read(maya);
      check("with memberships fully on for the apps she is offered the \"Members only\" tick, with the website's sentence", withMembers.hours.membersTick?.label === CALENDAR_WORDS.membersOnly && withMembers.hours.membersTick.hint === CALENDAR_WORDS.membersHint);
      // Wednesday's hour goes: 6 hours are left, Ben needs 2 and Jay's invitation 2. Nobody is touched.
      check("a cut that touches nobody is saved directly", said(await post(maya, "hours", { remove: (await stretch(3)).id })) === CALENDAR_WORDS.hoursRemoved && (await untouchedBy(await get(maya), 2)) === "");

      // Monday's 4 hours go: 2 hours are left. Ben's 2 hours fit; Jay's invitation no longer does.
      const mondayId = (await stretch(1)).id;
      const asked = await post(maya, "hours", { remove: mondayId });
      const ask = askOf(asked);
      check("a cut that would take an invitation back is not saved: the step is shown first, naming the invitation", ask !== null && ask.title === CUT_WORDS.title && ask.change === "The change: Monday, 9:00 AM to 10:00 AM is removed." && ask.lines.includes(cutInvitations(1, jay.name)) && ask.plain === true && ask.lines.includes(CUT_WORDS.nothingForMembers) && ask.save === CUT_WORDS.savePlain && (await untouchedBy(asked, 2)) === "", JSON.stringify(ask?.lines));
      check("Ben is listed with his time and what can be chosen for him: keep, less time (30 minutes to 1 hour 30 minutes), pause after this month", ask?.members.length === 1 && ask.members[0].membershipId === bens.membershipId && ask.members[0].words === cutMember(ben.name, 120) && ask.members[0].keep === CUT_WORDS.keep && ask.members[0].less?.choices.map((one) => one.value).join(",") === "30,60,90" && ask.members[0].less.start === 90 && ask.members[0].pause === CUT_WORDS.pauseLater && ask.members[0].suggested === "keep", JSON.stringify(ask?.members));
      const keepBen = { mark: ask?.mark ?? "", members: [{ membershipId: bens.membershipId, choice: "keep" }] };
      const stale = await post(maya, "hours", { remove: mondayId, cut: { ...keepBen, mark: "0000" } });
      check("her choices with a mark that is no longer right: nothing is saved, and she is told to look again", said(stale) === "refused: Something about your members changed while this page was open. Nothing was saved. Please look at it again." && (await untouchedBy(stale, 2)) === "");
      const noChoice = await post(maya, "hours", { remove: mondayId, cut: { mark: ask?.mark ?? "", members: [] } });
      check("without a choice for a member: nothing is saved", said(noChoice) === "refused: Choose for each member whether to keep them, offer less time or pause them after this month." && (await untouchedBy(noChoice, 2)) === "");
      const looked = await post(maya, "hours", { remove: mondayId, look: true });
      check("asking only to look at the step again shows it as things stand, and saves nothing", askOf(looked)?.mark === ask?.mark && askOf(looked)?.members.length === 1 && (await untouchedBy(looked, 2)) === "");
      // The same cut sent as a set from the calendar she paints on (plans/94, part 3): answered with the same step, and nothing saved.
      const setAsked = await post(maya, "set", { remove: [mondayId], add: [], dates: [] });
      check("Save on the painted calendar that would take the invitation back: answered with the step for her members, which names what goes; nothing is saved", askOf(setAsked)?.mark === ask?.mark && (askOf(setAsked)?.change ?? "").startsWith("The change to your usual week: Monday, ") && (await untouchedBy(setAsked, 2)) === "", askOf(setAsked)?.change ?? said(setAsked));
      const tuesdayLonger = await post(maya, "hours", { remove: (await stretch(2)).id, add: { weekday: 2, from: "09:00", to: "09:45" }, look: true });
      check("a look at a change that does not make her week shorter: the website's sentence, and nothing is changed", said(tuesdayLonger) === `refused: ${CUT_WORDS.notShorter}` && (await stretch(2)).endMinute === 570);
      // The saving itself, told that this change was worked out as touching nobody (as the app's address tells it when
      // her week did not look shorter): now that the calendar is held it would take Jay's invitation back, so nothing is saved.
      const unseen = await changeWeeklyHours(maya.id, { remove: mondayId }, undefined, new Date(), { unseen: "not unseen" }).then(() => "saved", (error: unknown) => (error instanceof CalendarError ? error.message : "another error"));
      check("a change saved as touching nobody that would take an invitation back after all: refused inside the saving, nothing saved", unseen === "not unseen" && (await untouchedBy(looked, 2)) === "", unseen);
      const notAChoice = await post(maya, "hours", { remove: mondayId, cut: { mark: ask?.mark ?? "", members: [{ membershipId: bens.membershipId, choice: "forget" }] } });
      check("a choice that is none, or choices that are no list: refused before anything is worked out", said(notAChoice) === `refused: ${CALENDAR_WORDS.needsAll}` && said(await post(maya, "hours", { remove: mondayId, cut: "keep everyone" })) === `refused: ${CALENDAR_WORDS.needsAll}` && (await untouchedBy(notAChoice, 2)) === "");

      // Decision 5: while memberships are not fully on for the apps, a change of hours made in the app touches no member.
      for (const position of ["use_only", "off"] as const) {
        await setSwitches({ appMemberships: position });
        const page = await read(maya);
        const cutNow = await post(maya, "hours", { remove: mondayId });
        const cutWithChoices = await post(maya, "hours", { remove: mondayId, cut: keepBen });
        const tick = await post(maya, "hours", { add: { weekday: 4, from: "09:00", to: "09:15", membersOnly: true } });
        const onlyLook = await post(maya, "hours", { remove: mondayId, look: true });
        check(`apps' switch "${position}": no "Members only" tick; the cut that would take Jay's invitation back is refused, with or without choices, and so is a look at its step; hours for members only cannot be added`, page.hours.membersTick === null && said(cutNow) === `refused: ${CALENDAR_WORDS.touchesMembers}` && said(cutWithChoices) === `refused: ${CALENDAR_WORDS.touchesMembers}` && said(onlyLook) === `refused: ${CALENDAR_WORDS.touchesMembers}` && said(tick) === `refused: ${CALENDAR_WORDS.touchesMembers}` && (await untouchedBy(cutNow, 2)) === "", `${said(cutNow)} / ${said(cutWithChoices)} / ${said(tick)}`);
        // The same on the calendar she paints on (plans/94, part 3): a set touches nothing of her members.
        const setCut = await post(maya, "set", { remove: [mondayId], add: [], dates: [] });
        const setChoices = await post(maya, "set", { remove: [mondayId], add: [], dates: [], cut: keepBen });
        const setTick = await post(maya, "set", { remove: [], add: [{ weekday: 4, startMinute: 540, endMinute: 555, membersOnly: true }], dates: [] });
        check(`apps' switch "${position}": Save on the painted calendar is refused when it would take the invitation back, with or without choices, or adds hours for members only; the screen is told that such hours are locked`, [setCut, setChoices, setTick].every((reply) => said(reply) === `refused: ${CALENDAR_WORDS.touchesMembers}`) && page.grid.membersLocked === CALENDAR_WORDS.touchesMembers && (await untouchedBy(setCut, 2)) === "", [setCut, setChoices, setTick].map(said).join(" / "));
        // Hours for members only that she already has (kept on the website): shown, said to be locked, and neither removed nor changed here.
        const [forMembers] = await db.insert(schema.weeklyHours).values({ hostId: maya.id, weekday: 6, startMinute: 600, endMinute: 615, membersOnly: true }).returning();
        {
          // A Saturday ahead, in her calendar's days. Closing it would take her members' hours on that date away; hours for everyone beside them leave them as they are.
          const zoneToday = page.grid.today;
          const saturday = [1, 2, 3, 4, 5, 6, 7].map((days) => new Date(Date.parse(`${zoneToday}T12:00:00Z`) + days * DAY)).find((day) => day.getUTCDay() === 6)!.toISOString().slice(0, 10);
          const setRemove = await post(maya, "set", { remove: [forMembers.id], add: [], dates: [] });
          const setClose = await post(maya, "set", { remove: [], add: [], dates: [{ day: saturday, hours: [] }] });
          const setBeside = await post(maya, "set", { remove: [], add: [], dates: [{ day: saturday, hours: [{ startMinute: 600, endMinute: 615, membersOnly: true }, { startMinute: 720, endMinute: 780, membersOnly: false }] }] });
          const kept = await db.select().from(schema.dayHours).where(eq(schema.dayHours.hostId, maya.id));
          check(
            `apps' switch "${position}": a set cannot remove her hours for members only, nor close a date that has them; a date that keeps them as they are and gets hours for everyone beside them is saved`,
            said(setRemove) === `refused: ${CALENDAR_WORDS.touchesMembers}` && said(setClose) === `refused: ${CALENDAR_WORDS.touchesMembers}` && said(setBeside) === CALENDAR_WORDS.hoursSaved && kept.length === 1 && kept[0].day === saturday && kept[0].hours.length === 2,
            [setRemove, setClose, setBeside].map(said).join(" / "),
          );
          const setLose = await post(maya, "set", { remove: [], add: [], dates: [{ day: saturday, hours: [{ startMinute: 720, endMinute: 780, membersOnly: false }] }] });
          check(`apps' switch "${position}": a date's own list cannot lose its block for members only either`, said(setLose) === `refused: ${CALENDAR_WORDS.touchesMembers}` && (await db.select().from(schema.dayHours).where(eq(schema.dayHours.hostId, maya.id)))[0]?.hours.length === 2, said(setLose));
          // Its id written in capitals is the same stretch to the database: it cannot be swapped for the same hours for everyone that way.
          const setCapitals = await post(maya, "set", { remove: [forMembers.id.toUpperCase()], add: [{ weekday: forMembers.weekday, startMinute: forMembers.startMinute, endMinute: forMembers.endMinute, membersOnly: false }], dates: [] });
          check(`apps' switch "${position}": nor can her hours for members only be swapped for the same hours for everyone by writing their id in capitals`, said(setCapitals) === `refused: ${CALENDAR_WORDS.touchesMembers}` && (await hoursOf(maya)).some((one) => one.id === forMembers.id && one.membersOnly), said(setCapitals));
          await db.delete(schema.dayHours).where(eq(schema.dayHours.hostId, maya.id));
        }
        const shown = (await read(maya)).hours.list.find((one) => one.id === forMembers.id);
        const removeIt = await post(maya, "hours", { remove: forMembers.id });
        const changeIt = await post(maya, "hours", { remove: forMembers.id, add: { weekday: 6, from: "10:00", to: "10:30" } });
        check(`apps' switch "${position}": her hours for members only are shown, said to be locked, and cannot be removed or changed here`, shown?.tag === CALENDAR_WORDS.membersOnly && shown.locked === CALENDAR_WORDS.touchesMembers && said(removeIt) === `refused: ${CALENDAR_WORDS.touchesMembers}` && said(changeIt) === `refused: ${CALENDAR_WORDS.touchesMembers}` && (await hoursOf(maya)).some((one) => one.id === forMembers.id && one.membersOnly));
        await db.delete(schema.weeklyHours).where(eq(schema.weeklyHours.id, forMembers.id));
        // Hours that touch no member are changed freely: added, and removed again (a cut that touches nobody).
        const plainAdd = await add(5, "09:00", "09:15");
        const added = await stretch(5);
        check(`apps' switch "${position}": hours that touch nobody are added and removed freely`, said(plainAdd) === CALENDAR_WORDS.hoursAdded && said(await post(maya, "hours", { remove: added.id })) === CALENDAR_WORDS.hoursRemoved && (await untouchedBy(plainAdd, 2)) === "");
      }
      await setSwitches({ appMemberships: "on" });

      // Tuesday's 2 hours go as well, in the app, with memberships fully on: 4 hours are left... no: first Monday goes, with Ben kept.
      const lessFirst = await post(maya, "hours", { remove: mondayId, cut: { mark: ask?.mark ?? "", members: [{ membershipId: bens.membershipId, choice: "less", minutes: 150 }] } });
      check("offering more time than he has (2 hours 30 minutes against his 2 hours) is refused with the website's sentence, and nothing is saved", said(lessFirst) === "refused: The time you offer must be less than the member has now." && (await untouchedBy(lessFirst, 2)) === "", said(lessFirst));
      const saved = await post(maya, "hours", { remove: mondayId, cut: { mark: ask?.mark ?? "", members: [{ membershipId: bens.membershipId, choice: "less", minutes: 60 }] } });
      const after = await state();
      check("saved with her choice: the website's sentence; Monday is gone, Ben has an offer of 1 hour, and Jay's invitation is taken back", said(saved) === CALENDAR_WORDS.cutSaved && after.hours === 1 && after.ben.offeredMinutes === 60 && after.ben.offerId !== null && after.jay.status === "ended" && after.jay.endedReason === "the invitation was taken back", `${said(saved)} ${after.hours} ${after.ben.offeredMinutes} ${after.jay.status}`);
      // Tuesday's stretch shrinks to 15 minutes (1 hour in four weeks): Ben, kept with his open offer of 1 hour, still fits... and needs a choice only if he does not.
      const tuesdayId = (await stretch(2)).id;
      const moved = { remove: tuesdayId, add: { weekday: 4, from: "09:00", to: "09:10" } };
      // No invitation is open any more. Moving Tuesday's stretch to Thursday and shortening it would leave Ben short.
      for (const position of ["use_only", "off"] as const) {
        await setSwitches({ appMemberships: position });
        const refusedMove = await post(maya, "hours", moved);
        const still = await hoursOf(maya);
        check(`apps' switch "${position}": a stretch moved and shortened so that her member no longer fits (no invitation involved) is refused, and nothing is saved`, said(refusedMove) === `refused: ${CALENDAR_WORDS.touchesMembers}` && still.length === 1 && still[0].id === tuesdayId && still[0].weekday === 2 && (await membershipOf(bens.membershipId)).hostStoppedAt === null);
      }
      await setSwitches({ appMemberships: "on" });
      const shrink = await post(maya, "hours", moved);
      const second = askOf(shrink);
      check("with the switch on, that same change is answered with the step: the change in words, his open offer said, and \"pause\" suggested", second !== null && second.change === "The change: Tuesday, 9:00 AM to 9:30 AM becomes Thursday, 9:00 AM to 9:10 AM." && second.intro === CUT_WORDS.notAllFit && second.members[0]?.notes.length === 1 && second.members[0].less === null && second.members[0].suggested === "pause" && (await hoursOf(maya)).some((one) => one.id === tuesdayId), JSON.stringify(second?.members));
    }

    // ----------------------------------------------------------------------
    console.log("\n7. What no answer holds");
    const all = answered.map((one) => one.text).join("\n");
    const people = await db.select({ id: schema.user.id, email: schema.user.email }).from(schema.user).where(inArray(schema.user.id, made));
    check("no answer of this run, a refusal included, says anything about a project, a contribution, a diary or a tip", answered.length > (membersTried ? 60 : 30) && !/project|contribut|diary|\btips?\b/i.test(all));
    check("and none holds an email address or anyone's account id", !all.includes("example.test") && people.length === made.length && people.every((person) => !all.includes(person.id) && !all.includes(person.email)));
  } finally {
    await switchesBack().catch(() => {
      failures++;
      console.log(" FAIL  could not put the founder's switches back as they were");
    });
    for (const lost of await db.select({ id: schema.user.id }).from(schema.user).where(like(schema.user.email, `appcal-${RUN}-%`))) if (!made.includes(lost.id)) made.push(lost.id);
    const ids = made.length ? made : ["-"];
    const quietly = async (what: Promise<unknown>) =>
      what.catch((error: Error) => {
        failures++;
        console.log(` FAIL  could not remove something of this run: ${error.message.slice(0, 120)}`);
      });
    const { stripe } = await import("../src/lib/payments/stripe");
    const testKey = process.env.STRIPE_SECRET_KEY?.startsWith("sk_test_") === true;
    const mine = (await db.select({ id: schema.calls.id }).from(schema.calls).where(or(inArray(schema.calls.hostId, ids), inArray(schema.calls.customerId, ids)))).map((row) => row.id);
    const callIds = mine.length ? mine : [randomUUID()];
    const memberships = (await db.select({ id: schema.memberships.id }).from(schema.memberships).where(or(inArray(schema.memberships.hostId, ids), inArray(schema.memberships.customerId, ids)))).map((row) => row.id);
    const membershipIds = memberships.length ? memberships : [randomUUID()];
    const theirMonths = await db.select().from(months).where(inArray(months.membershipId, membershipIds));
    const monthIds = theirMonths.length ? theirMonths.map((month) => month.id) : [randomUUID()];
    const payments = await db.select({ id: schema.payments.id, intent: schema.payments.stripePaymentIntentId }).from(schema.payments).where(or(inArray(schema.payments.callId, callIds), inArray(schema.payments.monthId, monthIds)));
    // Nothing of this run stays open at Stripe: a hold that is still there is let go (test mode only).
    // A hold that is already cancelled, or already collected, has nothing left to let go (Stripe refuses to cancel
    // it, which is fine). Anything else that goes wrong is a failed check: the hold may still be open. Only the
    // error's code and message are printed, never the whole error, which can carry payment details.
    const letGo = async (intent: string) => {
      try {
        await stripe().paymentIntents.cancel(intent);
      } catch (error) {
        const status = await stripe().paymentIntents.retrieve(intent).then(
          (found) => found.status,
          () => null,
        );
        if (status === "canceled" || status === "succeeded") return;
        const { code, message } = error as { code?: unknown; message?: unknown };
        check(`the hold ${intent} of this run is let go at Stripe`, false, `${typeof code === "string" ? code : "no code"}: ${typeof message === "string" ? message.slice(0, 200) : "no message"}`);
      }
    };
    if (testKey) {
      for (const payment of payments) if (payment.intent) await letGo(payment.intent);
      for (const month of theirMonths) if (month.stripePaymentIntentId && (month.status === "to_pay" || month.status === "held")) await letGo(month.stripePaymentIntentId);
    }
    const paymentIds = payments.length ? payments.map((p) => p.id) : [randomUUID()];
    await quietly(db.delete(schema.ledgerEntries).where(or(inArray(schema.ledgerEntries.paymentId, paymentIds), inArray(schema.ledgerEntries.monthId, monthIds))));
    await quietly(db.delete(schema.moneyOperations).where(or(inArray(schema.moneyOperations.paymentId, paymentIds), inArray(schema.moneyOperations.monthId, monthIds))));
    await quietly(db.delete(schema.payments).where(inArray(schema.payments.id, paymentIds)));
    const bookings = (await db.select({ id: schema.bookings.id }).from(schema.bookings).where(or(inArray(schema.bookings.hostId, ids), inArray(schema.bookings.customerId, ids)))).map((row) => row.id);
    const bookingIds = bookings.length ? bookings : [randomUUID()];
    await quietly(db.delete(schema.busyEntries).where(inArray(schema.busyEntries.bookingId, bookingIds)));
    await quietly(db.delete(schema.bookingCards).where(inArray(schema.bookingCards.bookingId, bookingIds)));
    await quietly(db.delete(schema.bookings).where(inArray(schema.bookings.id, bookingIds)));
    await quietly(db.delete(schema.keptTimes).where(or(inArray(schema.keptTimes.hostId, ids), inArray(schema.keptTimes.customerId, ids))));
    await quietly(db.delete(schema.messages).where(inArray(schema.messages.userId, ids)));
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
      const removed = !testKey
        ? false
        : await stripe()
            .customers.del(one.stripeCustomerId)
            .then(() => true)
            .catch((error: { code?: string }) => error?.code === "resource_missing");
      if (!removed) check(`the test customer ${one.stripeCustomerId} was removed at Stripe`, false, "remove it by hand in Stripe's test dashboard");
    }
    await quietly(db.delete(schema.stripeCustomers).where(inArray(schema.stripeCustomers.userId, ids)));
    await quietly(db.delete(schema.membershipOffers).where(inArray(schema.membershipOffers.hostId, ids)));
    await quietly(db.delete(schema.timeOff).where(inArray(schema.timeOff.hostId, ids)));
    await quietly(db.delete(schema.weeklyHours).where(inArray(schema.weeklyHours.hostId, ids)));
    await quietly(db.delete(schema.hostCalendars).where(inArray(schema.hostCalendars.userId, ids)));
    await quietly(db.delete(schema.hostSettings).where(inArray(schema.hostSettings.userId, ids)));
    await quietly(db.delete(schema.hostProfiles).where(inArray(schema.hostProfiles.userId, ids)));
    await quietly(db.delete(schema.emailOutbox).where(like(schema.emailOutbox.to, `appcal-${RUN}-%`)));
    await quietly(db.delete(schema.hostNotes).where(inArray(schema.hostNotes.hostId, ids)));
    await quietly(db.delete(schema.socialAccounts).where(inArray(schema.socialAccounts.userId, ids)));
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
