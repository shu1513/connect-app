/**
 * Testing tool: the account page from the phone app (plans/45-phone-apps/18-the-account-page.md),
 * through the app's own addresses:
 *
 *   GET  /api/app/account
 *   POST /api/app/account/details | reminders | calendar | unblock
 *   POST /api/app/account/photo    and    /api/app/account/photo/remove
 *   POST /api/app/account/accounts/[id]/disconnect   (plans/137-disconnect-an-account.md)
 *
 * and a new password, asked of the login tool the way the app's kit asks it.
 *
 * What is real and what is pretended:
 *   real       every reading and every step (the app's addresses, and through them the website's
 *              own functions); the report that blocks a host (the app's own report address); the
 *              new password and what it does to the person's sign-ins (the login tool itself);
 *              registering a phone for notifications.
 *   pretended  the founder's approval of a host; calls that were held and rated a while ago; a
 *              confirmed ID; a photo, and a photo Connect locked (rows written straight into the
 *              database: no picture is really sent, since it would go to an outside checking
 *              service; the checking itself is photo-check's); a monthly contribution and a tip
 *              (rows only, no money); a pause with a reason typed by "a person at Connect"; the
 *              outside service that passes notifications on (a stand-in in this script).
 *
 * It makes its own people (email "appacct-<run>-<name>@example.test") and removes them and what
 * they made at the end. Like the other tools of this kind it empties the count of sign-in
 * attempts, so it only runs against a database made for checking (its name must end in "_check"),
 * with the app running on that same database.
 *
 * Usage: DATABASE_URL=…/something_check npx tsx scripts/app-account-check.ts [--app=http://localhost:3000]
 */
import { config } from "dotenv";
config({ path: ".env.local", quiet: true });

import { randomBytes, randomUUID } from "node:crypto";
import http from "node:http";
import { and, desc, eq, inArray, like, or, sql } from "drizzle-orm";
import { APP_ORIGIN } from "../src/lib/auth-rules";
import { APP_HEADER, SIGN_IN_HEADER } from "../src/lib/app-door/rules";
import type { AppAccount, AppPhoneRegistered, AppStart, Refusal } from "../src/lib/app-door/types";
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
/**
 * Everything the account's addresses answered in this run, a refusal too, to be read at the end for what the apps
 * must not have. With each: the sign-in it was asked with (so the sweep knows whose answer it is), and whether
 * Hana's block of Maya stood at that moment (the one place and time another person's account id may be in an answer).
 */
const answered: Array<{ path: string; status: number; text: string; json: unknown; jar: Jar | undefined; blockStood: boolean }> = [];
let blockStands = false;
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
  const blockStood = blockStands;
  const reply = await plain(path, { ...options, headers });
  if (path.startsWith("/api/app/account")) answered.push({ path, status: reply.status, text: reply.text, json: reply.json, jar: options.jar, blockStood });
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
const refusedWith = (reply: Reply) => (reply.json as Refusal | null)?.error?.message ?? `no sentence, status ${reply.status}`;
const keys = (value: unknown) => Object.keys((value ?? {}) as object).sort().join(",");
/** Every number anywhere in a parsed answer. */
const numbersIn = (value: unknown): number[] => (typeof value === "number" ? [value] : value !== null && typeof value === "object" ? Object.values(value).flatMap(numbersIn) : []);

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
  const { ACCOUNT_WORDS, emailWords } = await import("../src/lib/account/account-words");
  const { calendarConnectOpenFor } = await import("../src/lib/calendar/google");
  const { SUPPORT_EMAIL } = await import("../src/lib/terms");
  const { PHOTO_WORDS, photoNotice } = await import("../src/lib/profiles/photo-words");
  const { supportedBy } = await import("../src/lib/contributions/views");
  const { tipsBy } = await import("../src/lib/contributions/tips");
  const P = await import("../src/lib/notifications/phone-notices");
  const { setSwitches, switches } = await import("../src/lib/safety/switches");
  // The "Language" part is in the answer only while there is a language to choose (plans/171): this script asks in
  // English, so it is there exactly while the founder has a language open. Both are right; the list follows the switch.
  const accountParts = `blocked,close,details,identity,${(await switches()).openLanguages.length > 0 ? "language," : ""}notifications,password,photo,ratings`;
  type Outgoing = import("../src/lib/notifications/expo").Outgoing;
  type Taken = import("../src/lib/notifications/expo").Taken;
  type Receipt = import("../src/lib/notifications/expo").Receipt;
  const pays = schema.contributionPayments;

  // The switches' row exactly as it is found (or no row at all): that is what is put back.
  const [rowBefore] = await db.select().from(schema.siteSwitches).where(eq(schema.siteSwitches.id, 1));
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
  type Person = { id: string; name: string; email: string; password: string; jar: Jar };
  const signInAs = (who: { email: string }, password: string, jar: Jar) => asApp("/api/auth/sign-in/email", { body: { email: who.email, password }, jar });
  /** Signs up the app's way, confirms the email in a browser, finishes "18 and terms" (pretended), and signs in the app's way. */
  async function newPerson(name: string): Promise<Person> {
    await db.delete(schema.rateLimit);
    const person = { name: `Acctcheck ${name} ${RUN}`, email: `appacct-${RUN}-${name}@example.test`, password: randomBytes(12).toString("base64url"), jar: new Map() as Jar };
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
    const signIn = await signInAs(person, person.password, person.jar);
    if (signIn.status !== 200) throw new Error(`Could not sign in ${person.email} the app's way: ${signIn.status}`);
    return { id: row.id, name: person.name, email: person.email, password: person.password, jar: person.jar };
  }
  /** Pretended: a person who only ever appears as the other side of a call held a while ago. Never signs in. */
  async function bystander(name: string): Promise<string> {
    const id = `appacct-${RUN}-${name}`;
    await db.insert(schema.user).values({ id, name: `Acctcheck ${name} ${RUN}`, email: `appacct-${RUN}-${name}@example.test`, emailVerified: true, adultConfirmedAt: now, termsAcceptedAt: now, termsVersion: TERMS_VERSION, timeZone: "America/New_York" });
    made.push(id);
    return id;
  }

  const ACCOUNT = "/api/app/account";
  const get = (who: Person | null) => asApp(ACCOUNT, { jar: who?.jar });
  const read = async (who: Person): Promise<AppAccount> => {
    const reply = await get(who);
    if (reply.status !== 200) throw new Error(`The account of ${who.name} could not be read: ${reply.status} ${reply.text.slice(0, 200)}`);
    return reply.json as AppAccount;
  };
  const post = (who: Person | null, step: string, body: unknown = {}) => asApp(`${ACCOUNT}/${step}`, { jar: who?.jar, body });
  /** What a step answered: the sentence, or "refused: " and the refusal's sentence. */
  const said = (reply: Reply) => (reply.status === 200 ? ((reply.json as { said?: string } | null)?.said ?? "no sentence") : `refused: ${refusedWith(reply)}`);
  const rowOf = async (who: { id: string }) => (await db.select().from(schema.user).where(eq(schema.user.id, who.id)))[0];
  const blocksOf = (who: Person) => db.select().from(schema.blocks).where(eq(schema.blocks.blockerId, who.id));
  const photosOf = (who: Person) => db.select().from(schema.hostPhotos).where(eq(schema.hostPhotos.userId, who.id));
  const triesOf = (who: Person) => db.select().from(schema.hostPhotoTries).where(eq(schema.hostPhotoTries.userId, who.id));
  const upload = (who: Person | null, options: { body?: unknown; raw?: { bytes: Buffer; kind: string } }) => asApp(`${ACCOUNT}/photo`, { jar: who?.jar, ...options });
  const form = (field: string, bytes = Buffer.from("not a picture")) => {
    const boundary = `----check${RUN}`;
    return { bytes: Buffer.concat([Buffer.from(`--${boundary}\r\nContent-Disposition: form-data; name="${field}"; filename="picture"\r\nContent-Type: image/jpeg\r\n\r\n`), bytes, Buffer.from(`\r\n--${boundary}--\r\n`)]), kind: `multipart/form-data; boundary=${boundary}` };
  };
  /** Pretended: a call between two people that ended this long ago. */
  const callBetween = async (hostId: string, customerId: string, endedAgo: number) => {
    const endsAt = new Date(now.getTime() - endedAgo);
    const [call] = await db.insert(schema.calls).values({ hostId, customerId, startsAt: new Date(endsAt.getTime() - 30 * MINUTE), endsAt, roomName: `appacct-${randomUUID()}`, pricePer15Cents: 0, closedAt: new Date(endsAt.getTime() + MINUTE) }).returning();
    return call;
  };

  const PROJECT = `Moonlight Garden ${RUN}`;
  const REASON = `About the diary of the project ${PROJECT}, and a tip that was asked for.`;

  try {
    const hana = await newPerson("hana"); // a customer with no host profile: the person of the plan's example
    const ben = await newPerson("ben"); // somebody else
    const maya = await newPerson("maya"); // a host, whom Hana blocks
    const olga = await newPerson("olga"); // a host with a project, whom Hana supports and once tipped
    /** Hana's second sign-in, somewhere else (made in part 9). */
    const elsewhere: Jar = new Map();
    const DISPLAY = `Maya Page ${RUN}`;
    await db.insert(schema.hostProfiles).values({ userId: maya.id, handle: `aa${RUN}maya`, handleKey: `aa${RUN}maya`, displayName: DISPLAY, pricePer15Cents: 2000, status: "approved", usConfirmedAt: now });
    await db.insert(schema.hostProfiles).values({ userId: olga.id, handle: `aa${RUN}olga`, handleKey: `aa${RUN}olga`, displayName: `Olga Page ${RUN}`, pricePer15Cents: 2000, status: "approved", usConfirmedAt: now });

    // Pretended, before anything is read: Hana pays $10.00 a month to Olga's project and once gave Olga a $5.00 tip.
    {
      const takenAt = new Date(now.getTime() - 3 * DAY);
      const [project] = await db.insert(schema.projects).values({ hostId: olga.id, name: PROJECT, startedAt: new Date(now.getTime() - 20 * DAY) }).returning({ id: schema.projects.id });
      const [monthly] = await db.insert(schema.contributions).values({ projectId: project.id, hostId: olga.id, contributorId: hana.id, kind: "monthly", amountCents: 1000, status: "running", requestKey: `appacct-${randomUUID()}` }).returning({ id: schema.contributions.id });
      await db.insert(pays).values({ contributionId: monthly.id, number: 1, originKey: `appacct-${randomUUID()}`, amountCents: 1000, feePercentBps: 0, feeFixedCents: 0, feeForeignCardBps: 0, status: "taken", takenAt, takenCents: 1000 });
      const tipped = await callBetween(olga.id, hana.id, 4 * DAY);
      const [tip] = await db.insert(schema.contributions).values({ callId: tipped.id, hostId: olga.id, contributorId: hana.id, kind: "tip", amountCents: 546, tipCents: 500, status: "ended", endedAt: takenAt, endedHow: "paid", requestKey: `appacct-${randomUUID()}` }).returning({ id: schema.contributions.id });
      await db.insert(pays).values({ contributionId: tip.id, number: 1, originKey: `appacct-${randomUUID()}`, amountCents: 546, feePercentBps: 0, feeFixedCents: 0, feeForeignCardBps: 0, status: "taken", takenAt, takenCents: 546 });
      const [supported, tips] = [await supportedBy(hana.id), await tipsBy(hana.id)];
      check("(the fixture) the website's own account page would list Hana's monthly contribution and her tip", supported.length === 1 && supported[0].projectName === PROJECT && supported[0].contribution.amountCents === 1000 && tips.length === 1 && tips[0].tipCents === 500, `${supported.length} contribution(s), ${tips.length} tip(s)`);
    }

    // ----------------------------------------------------------------------
    console.log("\n1. Who may ask");
    const steps = ["details", "reminders", "calendar", "unblock"];
    check("signed out, the answer is refused with \"Please sign in.\"", refusal(await get(null)) === "not_signed_in" && refusedWith(await get(null)) === "Please sign in.");
    check("signed out, every step is refused the same way, the photo's two addresses too", (await Promise.all([...steps.map((step) => post(null, step, {})), upload(null, { raw: form("picture") }), post(null, "photo/remove")])).every((reply) => refusal(reply) === "not_signed_in" && refusedWith(reply) === "Please sign in."));
    check("a step that does not exist is not found", refusal(await post(hana, "anything", {})) === "not_found");
    // "My calendar" (plans/145-calls-in-your-own-calendar, part 3): its three steps have an address of their own.
    check("signed out, the three steps of \"My calendar\" are refused the same way", (await Promise.all(["start", "done", "unlink"].map((step) => post(null, `google-calendar/${step}`, {})))).every((reply) => refusal(reply) === "not_signed_in"));
    check("there is no step for the emails about hosts a person follows: not found, whatever is sent", refusal(await post(hana, "follow-emails", { on: false })) === "not_found" && refusal(await post(hana, "follows", { on: false })) === "not_found" && (await rowOf(hana)).followEmails === true);

    // ----------------------------------------------------------------------
    console.log("\n2. Reading the account");
    const before = await rowOf(hana);
    const first = await read(hana);
    check("the answer has these parts and no other", keys(first) === accountParts, keys(first));
    check("her details: her own email address with how it is changed, her name with its two limits, her time zone, the list of time zones", keys(first.details) === "email,name,save,title,zone" && first.details.title === ACCOUNT_WORDS.detailsTitle && first.details.email === emailWords(hana.email, SUPPORT_EMAIL) && first.details.email === `Email: ${hana.email}. To change your email address, write to ${SUPPORT_EMAIL}.` && keys(first.details.name) === "label,max,min,value" && first.details.name.value === hana.name && first.details.name.min === 2 && first.details.name.max === 50 && keys(first.details.zone) === "common,label,saved,zones" && first.details.zone.saved === "America/New_York" && first.details.zone.zones.length > 300 && first.details.zone.zones.includes("UTC") && first.details.save === "Save");
    check("the password form's words and its two limits; the three sentences the form says", keys(first.password) === "button,changed,current,max,min,next,notKnown,title,wrong" && first.password.notKnown === ACCOUNT_WORDS.passwordNotKnown && first.password.min === 12 && first.password.max === 128 && first.password.current === "Current password" && first.password.next === "New password (at least 12 characters)" && first.password.button === "Change password" && first.password.wrong === ACCOUNT_WORDS.passwordWrong && first.password.changed === ACCOUNT_WORDS.passwordChanged);
    check("notifications: no sentence, the app's own label that names the phone too, and the switch as it stands", keys(first.notifications) === "calendar,reminders,save,title,words" && keys(first.notifications.reminders) === "also,label,on" && first.notifications.words === "" && first.notifications.reminders.label === ACCOUNT_WORDS.remindersApp && first.notifications.reminders.also === "" && first.notifications.reminders.on === true);
    check("nobody is blocked, which is said; the closing sentence", keys(first.blocked) === "list,none,title,unblock" && first.blocked.none === null && first.blocked.list.length === 0 && first.blocked.unblock === "Unblock" && first.close === `To close your account, write to ${SUPPORT_EMAIL}.`);
    // The second switch (plans/145-calls-in-your-own-calendar, part 1): on for everybody from the first day.
    check("the second switch, \"Email me calendar invitations for my calls\": its label, and on to begin with", keys(first.notifications.calendar ?? {}) === "label,on" && first.notifications.calendar?.label === "Email me calendar invitations for my calls" && first.notifications.calendar.label === ACCOUNT_WORDS.calendar && first.notifications.calendar.on === true && before.calendarEmails === true);
    const after = await rowOf(hana);
    // "My calendar" (plans/145, part 3). Whether connecting is open for her is read from this script's own settings,
    // which are the website's own when both read the same settings file: closed, unless the founder switched it on.
    {
      const open = calendarConnectOpenFor(hana.email);
      const part = first.yourCalendar;
      check(open ? "\"My calendar\": connecting is open, so the answer has the part with its button and nothing connected" : "\"My calendar\": connecting is not open for her, so the answer has no such part", open ? JSON.stringify(part) === JSON.stringify({ title: "My calendar", line: null, connect: "Connect Google Calendar", unlink: null, notOpened: ACCOUNT_WORDS.calendarNotOpened }) : part === undefined, JSON.stringify(part));
      if (!open) check("and the step that starts connecting is refused", refusal(await post(hana, "google-calendar/start", {})) === "not_found");
      const asked = await post(hana, "google-calendar/done", { tryId: randomUUID() });
      const unlinked = await post(hana, "google-calendar/unlink", {});
      check("asking about a try that is not hers says nothing, and \"Unlink\" with nothing connected does nothing", JSON.stringify(asked.json) === JSON.stringify({ said: "", again: false }) && unlinked.status === 200 && JSON.stringify(unlinked.json) === JSON.stringify({ said: "" }));
      check("none of this left a row about a calendar", (await db.select().from(schema.calendarConnections).where(eq(schema.calendarConnections.userId, hana.id))).length === 0 && (await db.select().from(schema.calendarConnectTries).where(eq(schema.calendarConnectTries.userId, hana.id))).length === 0);
    }
    check("reading wrote nothing: her row is as it was, and no photo, try, calendar or settings were made", JSON.stringify(after) === JSON.stringify(before) && (await photosOf(hana)).length === 0 && (await triesOf(hana)).length === 0 && (await db.select().from(schema.hostCalendars).where(eq(schema.hostCalendars.userId, hana.id))).length === 0 && (await db.select().from(schema.hostSettings).where(eq(schema.hostSettings.userId, hana.id))).length === 0);

    // ----------------------------------------------------------------------
    console.log("\n3. Her details");
    const details = (who: Person, body: unknown) => post(who, "details", body);
    check("a name of one letter, and one of 51: refused with the website's sentence", said(await details(hana, { name: "H", timeZone: "Europe/Berlin" })) === `refused: ${ACCOUNT_WORDS.nameWrong}` && said(await details(hana, { name: "x".repeat(51), timeZone: "Europe/Berlin" })) === `refused: ${ACCOUNT_WORDS.nameWrong}` && ACCOUNT_WORDS.nameWrong === "Your name must be 2 to 50 characters long.");
    check("a name that is only spaces around one letter is one letter: refused", said(await details(hana, { name: "   H   ", timeZone: "Europe/Berlin" })) === `refused: ${ACCOUNT_WORDS.nameWrong}`);
    check("a time zone that is not on the list: refused with the website's sentence", said(await details(hana, { name: "Hana Sato", timeZone: "Mars/Olympus" })) === `refused: ${ACCOUNT_WORDS.zoneWrong}` && ACCOUNT_WORDS.zoneWrong === "Please choose your time zone from the list.");
    check("a value of the wrong kind, or missing: refused, never read as empty", said(await details(hana, { name: 5, timeZone: "Europe/Berlin" })) === `refused: ${ACCOUNT_WORDS.nameWrong}` && said(await details(hana, { name: "Hana Sato", timeZone: null })) === `refused: ${ACCOUNT_WORDS.zoneWrong}` && said(await details(hana, { name: "Hana Sato" })) === `refused: ${ACCOUNT_WORDS.zoneWrong}` && said(await details(hana, {})) === `refused: ${ACCOUNT_WORDS.nameWrong}` && said(await details(hana, ["Hana Sato", "Europe/Berlin"])) === `refused: ${ACCOUNT_WORDS.nameWrong}`);
    const untouched = await rowOf(hana);
    check("none of those changed her name or her time zone", untouched.name === hana.name && untouched.timeZone === "America/New_York");
    const NEW_NAME = `Hana Sato ${RUN}`;
    check("saved: the website's sentence", said(await details(hana, { name: `  Hana   Sato  ${RUN} `, timeZone: "Europe/Berlin" })) === "Your details were saved.");
    const renamed = await rowOf(hana);
    const readBack = await read(hana);
    check("a name with double spaces is saved tidied, with the time zone, and read back", renamed.name === NEW_NAME && renamed.timeZone === "Europe/Berlin" && readBack.details.name.value === NEW_NAME && readBack.details.zone.saved === "Europe/Berlin");
    const opening = (await asApp("/api/app/start", { jar: hana.jar })).json as AppStart;
    check("(the server's side) the app's opening answer has the new name and time zone the next time the app opens", opening.me?.name === NEW_NAME && opening.me.timeZone === "Europe/Berlin");
    check("nobody else was renamed", (await rowOf(ben)).name === ben.name && (await rowOf(maya)).name === maya.name);
    // One display name, and the name she signed up with kept beside it (plans/204-one-display-name.md).
    check("the name she signed up with is kept the first time her display name changes, and is never sent to the app", renamed.signupName === hana.name && (await rowOf(ben)).signupName === null && !JSON.stringify(readBack).includes("signupName") && !JSON.stringify(opening).includes("signupName"));
    await details(hana, { name: `Hana Again ${RUN}`, timeZone: "Europe/Berlin" });
    check("a second change keeps the first name she had, not the one in between", (await rowOf(hana)).signupName === hana.name && (await rowOf(hana)).name === `Hana Again ${RUN}`);
    await details(hana, { name: NEW_NAME, timeZone: "Europe/Berlin" });
    const nina = await newPerson("nina"); // a host: her profile carries the same name
    await db.insert(schema.hostProfiles).values({ userId: nina.id, handle: `aa${RUN}nina`, handleKey: `aa${RUN}nina`, displayName: nina.name, pricePer15Cents: 2000, status: "approved", usConfirmedAt: now });
    const ninaProfile = async () => (await db.select().from(schema.hostProfiles).where(eq(schema.hostProfiles.userId, nina.id)))[0];
    check("a host's display name with an \"@\": refused with her host profile's sentence, and nothing is changed", said(await details(nina, { name: "@nina", timeZone: "Europe/Berlin" })) === 'refused: Your display name cannot contain "@". Your social media accounts are shown with it once you connect them.' && (await rowOf(nina)).name === nina.name && (await ninaProfile()).displayName === nina.name);
    check("a host's new display name is written to her account and to her profile in one step, with the name she signed up with kept", said(await details(nina, { name: `Nina Page ${RUN}`, timeZone: "Europe/Berlin" })) === "Your details were saved." && (await rowOf(nina)).name === `Nina Page ${RUN}` && (await ninaProfile()).displayName === `Nina Page ${RUN}` && (await rowOf(nina)).signupName === nina.name);

    // ----------------------------------------------------------------------
    console.log("\n4. Reminders");
    const reminders = (who: Person, body: unknown) => post(who, "reminders", body);
    check("switched off: the website's sentence, saved, and read back", said(await reminders(hana, { on: false })) === "Your notification choice was saved." && (await rowOf(hana)).reminderEmails === false && (await read(hana)).notifications.reminders.on === false);
    check("a value that is neither yes nor no, or none at all: refused, and the switch stays off", (await Promise.all([{ on: "on" }, { on: 1 }, { on: null }, {}, { reminders: true }].map((body) => reminders(hana, body)))).every((reply) => refusal(reply) === "not_valid") && (await rowOf(hana)).reminderEmails === false);
    check("switched on again", said(await reminders(hana, { on: true })) === "Your notification choice was saved." && (await rowOf(hana)).reminderEmails === true && (await read(hana)).notifications.reminders.on === true);
    check("her switch for emails about hosts she follows was never touched by any of it", (await rowOf(hana)).followEmails === true);

    // ----------------------------------------------------------------------
    console.log("\n4b. Calendar invitations by email (plans/145, part 1)");
    const calendar = (who: Person, body: unknown) => post(who, "calendar", body);
    check("switched off: the website's sentence, saved, and read back", said(await calendar(hana, { on: false })) === "Your notification choice was saved." && (await rowOf(hana)).calendarEmails === false && (await read(hana)).notifications.calendar?.on === false);
    check("the reminder switch was not touched by it, nor the one for hosts she follows", (await rowOf(hana)).reminderEmails === true && (await read(hana)).notifications.reminders.on === true && (await rowOf(hana)).followEmails === true);
    check("a value that is neither yes nor no, or none at all: refused, and the switch stays off", (await Promise.all([{ on: "on" }, { on: 1 }, { on: null }, {}, { calendar: true }].map((body) => calendar(hana, body)))).every((reply) => refusal(reply) === "not_valid") && (await rowOf(hana)).calendarEmails === false);
    check("the reminder step does not switch it: each switch has its own step", said(await reminders(hana, { on: true })) === "Your notification choice was saved." && (await rowOf(hana)).calendarEmails === false);
    check("nobody else's switch moved", (await rowOf(ben)).calendarEmails === true && (await rowOf(maya)).calendarEmails === true);
    check("switched on again", said(await calendar(hana, { on: true })) === "Your notification choice was saved." && (await rowOf(hana)).calendarEmails === true && (await read(hana)).notifications.calendar?.on === true);

    // ----------------------------------------------------------------------
    console.log("\n5. People she blocked");
    // Hana reports Maya's page through the app's own report address. A report about a person blocks them.
    const reported = await asApp("/api/app/report", { jar: hana.jar, body: { place: "profile", id: `aa${RUN}maya`, reason: "other", text: "A check." } });
    blockStands = (await blocksOf(hana)).length === 1;
    check("(the fixture) Hana reported Maya's page from the app, which blocked her", reported.status === 200 && (await blocksOf(hana)).length === 1 && (await blocksOf(hana))[0].blockedId === maya.id, `status ${reported.status}`);
    const withBlock = await read(hana);
    check("the list shows Maya under the name on her page, not her account's name, with the id that \"Unblock\" sends back, and nothing else of her", withBlock.blocked.none === null && withBlock.blocked.list.length === 1 && withBlock.blocked.list[0].name === DISPLAY && withBlock.blocked.list[0].name !== maya.name && withBlock.blocked.list[0].id === maya.id && keys(withBlock.blocked.list[0]) === "id,name", JSON.stringify(withBlock.blocked.list));
    check("an id of the wrong kind, an empty one, or none: refused, and the block stands", (await Promise.all([{ id: 5 }, { id: "" }, {}, { userId: maya.id }].map((body) => post(hana, "unblock", body)))).every((reply) => refusal(reply) === "not_valid") && (await blocksOf(hana)).length === 1);
    // Ben sends the same id. He is answered as the website answers (it never says whether there was a block), and Hana's block stands.
    const bens = await post(ben, "unblock", { id: maya.id });
    check("another person sending the same id changes nothing of Hana's", said(bens) === ACCOUNT_WORDS.unblocked && (await blocksOf(hana)).length === 1 && (await read(hana)).blocked.list.length === 1);
    check("\"Unblock\": the website's sentence, and the block is gone", said(await post(hana, "unblock", { id: maya.id })) === "Unblocked. You can have calls with each other again." && (await blocksOf(hana)).length === 0);
    blockStands = false;
    const unblocked = await read(hana);
    check("then nobody is blocked, and no sentence says so (the part is not drawn)", unblocked.blocked.none === null && unblocked.blocked.list.length === 0);

    // ----------------------------------------------------------------------
    console.log("\n6. Her photo");
    // (No picture is really taken here: a picture that reaches the checking would be sent to an outside service.
    // What is played is everything before that, and what the answer says. The checking itself is photo-check's, and
    // so is "a customer's photo is not shown to a host they never asked".)
    const shown = first.photo;
    check("someone with no host profile: her own photo part, in a customer's words, with the yes that is asked first and the way to its screen", keys(shown) === "onHosting,open,own,title" && shown.onHosting === null && shown.open === PHOTO_WORDS.openOwn && shown.own !== null && shown.own.intro === "" && shown.own.id === null && shown.own.locked === null && shown.own.from.length === 1 && shown.own.from[0] === "You have no photo yet. Hosts see the first letter of your name." && shown.own.upload?.fromPictures === PHOTO_WORDS.fromPictures && shown.own.remove === null && shown.own.after === null && shown.own.consent.words === PHOTO_WORDS.consent);
    // (plans/129, part 2.) Which sign-ins are set up is read from this run's own settings, as the server reads its own.
    const { bioSettings } = await import("../src/lib/profiles/bio-check");
    const { tiktokSignInOn, tiktokSettings } = await import("../src/lib/profiles/tiktok");
    const { youtubePhotoOn } = await import("../src/lib/profiles/youtube-photo");
    const profilesLib = await import("../src/lib/profiles/profiles");
    const anyOn = Boolean(bioSettings().instagram) || tiktokSignInOn() || youtubePhotoOn();
    // Who sees it (plans/132): once an account can be connected, the sentence names the connected accounts too, before she connects one.
    check("no sentence stands above the photo in the app, whether or not an account can be connected (the founder, 16 December 2026)", shown.own?.intro === "", shown.own?.intro);
    const photoStep = (who: Person | null, step: string, body: unknown = {}) => asApp(`/api/app/hosting/photo/${step}`, { jar: who?.jar, body });
    check("with no account connected: no button for one, and while a sign-in is set up the one line that connecting is done on the website", shown.own?.instagram === null && shown.own.youtube === null && shown.own.tiktok === null && JSON.stringify(shown.own.elsewhere) === JSON.stringify(anyOn ? [PHOTO_WORDS.connectOnWebsite] : []), JSON.stringify(shown.own?.elsewhere));
    // A press that comes anyway, from someone with no host profile and no connected account: answered, nothing taken.
    const pressYouTube = said(await photoStep(hana, "youtube"));
    const pressInstagram = said(await photoStep(hana, "instagram"));
    const pressTikTok = said(await photoStep(hana, "tiktok"));
    check("the steps for a picture from an account serve someone with no host profile: each says to connect the account first (or that it is not switched on), and no try is counted", pressYouTube === photoNotice({ outcome: youtubePhotoOn() ? "no_account" : "not_fetched" }, "youtube") && pressInstagram === photoNotice({ outcome: "no_account" }, "instagram") && pressTikTok === (tiktokSettings() ? photoNotice({ outcome: "no_account" }, "tiktok") : "refused: Connecting with TikTok is not switched on yet.") && (await triesOf(hana)).length === 0, [pressYouTube, pressInstagram, pressTikTok].join(" / "));
    check("asking about a try that is not hers, or is none, says nothing; a step that is none is not found; nobody is refused", said(await photoStep(hana, "tiktok-done", { tryId: "00000000-0000-4000-8000-000000000000" })) === "" && said(await photoStep(hana, "tiktok-done", {})) === "" && refusal(await photoStep(hana, "nothing")) === "not_found" && refusal(await photoStep(null, "youtube")) === "not_signed_in");
    // She connects a YouTube channel and a TikTok account (as a sign-in on the website leaves them).
    const channel = `UC${RUN.replace(/[^0-9a-zA-Z]/g, "").padEnd(22, "a").slice(0, 22)}`;
    await profilesLib.confirmSocialByLogin({ userId: hana.id, network: "youtube", accountId: channel, username: `acctyt${RUN}`.toLowerCase().replace(/[^0-9a-z]/g, ""), now });
    await profilesLib.confirmSocialByLogin({ userId: hana.id, network: "tiktok", accountId: `tt-number-${RUN}`, username: `accttt${RUN}`.toLowerCase().replace(/[^0-9a-z]/g, ""), now });
    const connected = (await read(hana)).photo.own;
    check("with accounts connected: a button for each one that can give a picture now, only the line about TikTok that an app from before its button needs, and still no sentence above the photo", connected?.youtube === (youtubePhotoOn() ? "Use my YouTube photo" : null) && connected?.tiktok === (tiktokSignInOn() ? "Use my TikTok photo" : null) && connected?.instagram === null && JSON.stringify(connected?.elsewhere) === JSON.stringify(tiktokSignInOn() ? [PHOTO_WORDS.tiktokOnWebsiteAccount] : []) && connected?.intro === "", JSON.stringify(connected));
    // "Unlink" beside each connected account (plans/137-disconnect-an-account.md).
    const accountsOf = (who: Person) => db.select().from(schema.socialAccounts).where(eq(schema.socialAccounts.userId, who.id));
    const disconnect = (who: Person | null, id: string) => asApp(`${ACCOUNT}/accounts/${id}/disconnect`, { jar: who?.jar, body: {} });
    const [hanaYouTube] = (await accountsOf(hana)).filter((one) => one.network === "youtube");
    const [hanaTikTok] = (await accountsOf(hana)).filter((one) => one.network === "tiktok");
    const listed = [...(connected?.accounts ?? [])].sort((a, b) => a.name.localeCompare(b.name));
    check(
      "each connected account is listed as the website writes it, with \"Unlink\" and the question that names its network",
      // (The slide "Show my newest videos to hosts I book" beside a channel is plans/166's, checked by scripts/app-customer-videos-check.ts.)
      JSON.stringify(listed.map((one) => ({ id: one.id, name: one.name, disconnect: one.disconnect, ask: one.ask }))) ===
        JSON.stringify([
          { id: hanaTikTok.id, name: `TikTok @${hanaTikTok.nameKey}`, disconnect: "Unlink", ask: "Unlink TikTok?" },
          { id: hanaYouTube.id, name: `YouTube @${hanaYouTube.nameKey}`, disconnect: "Unlink", ask: "Unlink YouTube?" },
        ]),
      JSON.stringify(listed),
    );
    check("signed out, \"Unlink\" is refused; what is no id is not found; and nothing was taken away", refusal(await disconnect(null, hanaYouTube.id)) === "not_signed_in" && refusal(await disconnect(hana, "nothing")) === "not_found" && (await accountsOf(hana)).length === 2);
    check("another person sending her account's id, or an id that is nobody's, takes nothing away and is answered the same", said(await disconnect(maya, hanaYouTube.id)) === "" && said(await disconnect(hana, randomUUID())) === "" && (await accountsOf(hana)).length === 2);
    // With an account connected whose picture cannot be taken just now, "connect the account first" would be untrue.
    check("\"Unlink\" takes her YouTube channel away and says nothing: its line is gone", said(await disconnect(hana, hanaYouTube.id)) === "" && (await accountsOf(hana)).map((one) => one.network).join() === "tiktok");
    const onlyTikTok = (await read(hana)).photo.own;
    check("with an account connected, the line that connecting is done on the website is never said, whatever is switched on", onlyTikTok?.youtube === null && !onlyTikTok.elsewhere.includes(PHOTO_WORDS.connectOnWebsite) && onlyTikTok.accounts?.length === 1 && onlyTikTok.accounts[0].id === hanaTikTok.id, JSON.stringify(onlyTikTok?.elsewhere));
    // Her photo came from the TikTok account (a row as a passed check leaves it): it goes with the account, and that is said.
    await db.insert(schema.hostPhotos).values({ userId: hana.id, network: "tiktok", sourceNameKey: hanaTikTok.nameKey, sourceAccountId: hanaTikTok.providerAccountId, sha256: `tiktok-${RUN}`, bytes: Buffer.from([255, 216, 255]), takenAt: new Date(now.getTime() - DAY), checkedBy: "a check", rulesVersion: "a check", width: 1, height: 1, byteLength: 3 });
    const withTikTokPhoto = said(await disconnect(hana, hanaTikTok.id));
    const nothingLeft = (await read(hana)).photo.own;
    check("\"Unlink\" on the account her photo came from: the photo goes with it, which is the one thing said", withTikTokPhoto === "Your photo came from that account, so it was removed too." && (await accountsOf(hana)).length === 0 && (await photosOf(hana)).length === 0 && nothingLeft?.id === null && nothingLeft.accounts?.length === 0, withTikTokPhoto);
    await db.delete(schema.socialAccounts).where(eq(schema.socialAccounts.userId, hana.id));
    await db.delete(schema.bioChecks).where(eq(schema.bioChecks.userId, hana.id));
    check("what is no file form is refused before anything is read, and no try is counted", said(await upload(hana, { body: { picture: "x" } })) === `refused: ${PHOTO_WORDS.choosePicture}` && (await triesOf(hana)).length === 0);
    check("a form that says it is larger than a picture may be is refused, and no try is counted", said(await upload(hana, { raw: form("picture", Buffer.alloc(10 * 1024 * 1024 + 70 * 1024)) })) === `refused: ${PHOTO_WORDS.tooLarge}` && (await triesOf(hana)).length === 0);
    check("\"Remove\" with no photo says so", said(await post(hana, "photo/remove")) === PHOTO_WORDS.noneToRemove && PHOTO_WORDS.noneToRemove === "You have no photo to remove.");
    // A photo, written straight into the database as one that passed the check.
    const [own] = await db.insert(schema.hostPhotos).values({ userId: hana.id, network: "upload", sha256: `own-${RUN}`, bytes: Buffer.from([255, 216, 255]), takenAt: new Date(now.getTime() - DAY), checkedBy: "a check", rulesVersion: "a check", width: 1, height: 1, byteLength: 3 }).returning({ id: schema.hostPhotos.id, takenAt: schema.hostPhotos.takenAt });
    const withPhoto = (await read(hana)).photo.own;
    check("with a photo she uploaded: its id, no words and no date beside it, \"Remove\", \"Upload another picture\", and no sentence under them", withPhoto?.id === own.id && withPhoto.from.length === 0 && withPhoto.remove === "Remove" && withPhoto.upload?.label === "Upload another picture (JPEG, PNG or WebP, up to 10 MB)" && withPhoto.after === null);
    check("\"Remove\": the website's sentence, and the photo is gone", said(await post(hana, "photo/remove")) === "Your photo was removed." && (await photosOf(hana)).length === 0 && (await read(hana)).photo.own?.id === null);
    // A photo Connect removed and locked: said as that, with no button at all.
    await db.insert(schema.hostPhotos).values({ userId: hana.id, network: "upload", sha256: `locked-${RUN}`, bytes: Buffer.from([255, 216, 255]), takenAt: new Date(), checkedBy: "a check", rulesVersion: "a check", width: 1, height: 1, byteLength: 3, lockedAt: new Date() });
    const locked = (await read(hana)).photo;
    check("a locked photo: its sentence, no picture, no button, and no way to the photo's screen", locked.own?.locked === PHOTO_WORDS.locked && locked.own.id === null && locked.own.upload === null && locked.own.remove === null && locked.own.after === null && locked.open === null);
    // Who sees her connected accounts is still said with the photo locked (plans/132): hosts are shown them all the same.
    await profilesLib.confirmSocialByLogin({ userId: hana.id, network: "youtube", accountId: channel, username: `acctyt${RUN}`.toLowerCase().replace(/[^0-9a-z]/g, ""), now });
    const lockedWithAccount = (await read(hana)).photo.own;
    check("and the Account screen still leads to no photo screen: an account is unlinked on \"My social media accounts\", a screen of its own (plans/206)", (await read(hana)).photo.open === null);
    check("beside a locked photo her connected account is still in the answer, with \"Unlink\", for that screen", lockedWithAccount?.accounts?.length === 1 && lockedWithAccount.accounts[0].disconnect === "Unlink" && lockedWithAccount.accounts[0].ask === "Unlink YouTube?", JSON.stringify(lockedWithAccount?.accounts));
    check("a locked photo: no sentence above it, with or without an account connected", locked.own?.intro === "" && lockedWithAccount?.intro === "", JSON.stringify({ before: locked.own?.intro, after: lockedWithAccount?.intro }));
    await db.delete(schema.socialAccounts).where(eq(schema.socialAccounts.userId, hana.id));
    await db.delete(schema.bioChecks).where(eq(schema.bioChecks.userId, hana.id));
    const lockedTry = said(await upload(hana, { raw: form("picture") }));
    check("an upload is then answered with \"removed by Connect\", and \"Remove\" takes nothing away", lockedTry === photoNotice({ outcome: "locked" }, "upload") && said(await post(hana, "photo/remove")) === PHOTO_WORDS.noneToRemove && (await photosOf(hana)).length === 1, lockedTry);
    await db.delete(schema.hostPhotos).where(eq(schema.hostPhotos.userId, hana.id));
    await db.delete(schema.hostPhotoTries).where(eq(schema.hostPhotoTries.userId, hana.id));
    // An approved host who sends her own last confirmed account to this address meets the rule of her Hosting screens.
    await profilesLib.confirmSocialByLogin({ userId: maya.id, network: "tiktok", accountId: `tt-maya-${RUN}`, username: `mayatt${RUN}`.toLowerCase().replace(/[^0-9a-z]/g, ""), now });
    const [mayaOnly] = await accountsOf(maya);
    const lastOne = await disconnect(maya, mayaOnly.id);
    check("an approved host's last confirmed account is not taken away here either: refused with the server's sentence", refusal(lastOne) === "not_valid" && refusedWith(lastOne) === "Your page needs one confirmed Instagram, TikTok or YouTube account. Connect another one first, or write to us." && (await accountsOf(maya)).length === 1, refusedWith(lastOne));
    await db.delete(schema.socialAccounts).where(eq(schema.socialAccounts.userId, maya.id));
    await db.delete(schema.bioChecks).where(eq(schema.bioChecks.userId, maya.id));
    // A host has here what her Hosting screens have (the founder, 15 December 2026).
    const hosts = (await read(maya)).photo;
    check("a host gets the photo part of her Hosting screens, with no words of explanation, and the way to its screen", keys(hosts) === "onHosting,open,own,title" && hosts.onHosting === null && hosts.open === PHOTO_WORDS.openOwn && hosts.own !== null && hosts.own.intro === "" && hosts.own.from.length === 1 && hosts.own.from[0] === PHOTO_WORDS.none && hosts.own.upload?.fromPictures === PHOTO_WORDS.fromPictures && hosts.own.remove === null && hosts.own.accounts?.length === 0, JSON.stringify(hosts));
    check("and both of the Account screen's photo addresses take her steps as anyone's", said(await upload(maya, { body: { picture: "x" } })) === `refused: ${PHOTO_WORDS.choosePicture}` && said(await post(maya, "photo/remove")) === PHOTO_WORDS.noneToRemove && (await triesOf(maya)).length === 0);

    // ----------------------------------------------------------------------
    console.log("\n7. Her ratings and her ID");
    check("no ratings yet: said once, as a customer, since she has no host profile (plans/61)", JSON.stringify(first.ratings.lines) === JSON.stringify(["As a customer: not enough ratings yet"]) && first.ratings.words === ACCOUNT_WORDS.ratings && keys(first.ratings) === "lines,title,words");
    check("a host reads both lines, as a host first", JSON.stringify((await read(maya)).ratings.lines) === JSON.stringify(["As a host: not enough ratings yet", "As a customer: not enough ratings yet"]));
    // Five different hosts rated Hana as a customer, for calls that ended more than a week ago: 5, 5, 5, 4, 4.
    const stars = [5, 5, 5, 4, 4];
    for (const [index, given] of stars.entries()) {
      const rater = await bystander(`rater${index}`);
      const call = await callBetween(rater, hana.id, (10 + index) * DAY);
      await db.insert(schema.ratings).values({ callId: call.id, raterId: rater, ratedId: hana.id, ratedAs: "customer", stars: given });
    }
    const rated = (await read(hana)).ratings.lines;
    check("an average that can be shown: \"As a customer: ★ 4.6 from 5 ratings\", and still no line as a host", JSON.stringify(rated) === JSON.stringify(["As a customer: ★ 4.6 from 5 ratings"]), JSON.stringify(rated));
    check("her ID is not confirmed: two words, with the button that leads to the ID screen", keys(first.identity) === "button,confirmed,small,title,words" && first.identity.confirmed === false && first.identity.words === "Not confirmed." && first.identity.button === "Confirm my ID" && first.identity.small === "");
    await db.insert(schema.identityChecks).values({ userId: hana.id, stripeSessionId: `vs_check_${RUN}_hana`, status: "verified", adult: true, checkedAt: now });
    const confirmed = (await read(hana)).identity;
    check("marked confirmed: \"Confirmed.\", and no button", confirmed.confirmed === true && confirmed.words === "Confirmed." && confirmed.button === null);

    // ----------------------------------------------------------------------
    console.log("\n8. A paused account");
    // Hana has a photo and has blocked Maya again when she is paused, with a reason "a person at Connect" typed.
    await db.insert(schema.blocks).values({ blockerId: hana.id, blockedId: maya.id });
    blockStands = true;
    await db.insert(schema.hostPhotos).values({ userId: hana.id, network: "upload", sha256: `paused-${RUN}`, bytes: Buffer.from([255, 216, 255]), takenAt: new Date(now.getTime() - DAY), checkedBy: "a check", rulesVersion: "a check", width: 1, height: 1, byteLength: 3 });
    // (And an account connected, to see that a paused person is offered no "Unlink" and cannot send one.)
    await profilesLib.confirmSocialByLogin({ userId: hana.id, network: "tiktok", accountId: `tt-number-${RUN}`, username: `accttt${RUN}`.toLowerCase().replace(/[^0-9a-z]/g, ""), now });
    const [pausedAccount] = await db.select().from(schema.socialAccounts).where(eq(schema.socialAccounts.userId, hana.id));
    await db.update(schema.user).set({ pausedAt: new Date(), pausedReason: REASON }).where(eq(schema.user.id, hana.id));
    const pausedReply = await get(hana);
    const paused = pausedReply.json as AppAccount;
    check("a paused account can read its account", pausedReply.status === 200 && keys(paused) === accountParts);
    check("its photo is shown, with no button and no way to the photo's screen", paused.photo.own !== null && paused.photo.own.id !== null && paused.photo.own.upload === null && paused.photo.own.remove === null && paused.photo.own.after === null && paused.photo.open === null);
    const pausedUpload = await upload(hana, { raw: form("picture") });
    const pausedRemove = await post(hana, "photo/remove");
    const pausedDisconnect = await asApp(`${ACCOUNT}/accounts/${pausedAccount.id}/disconnect`, { jar: hana.jar, body: {} });
    check("it is offered no \"Unlink\", and one sent anyway is refused with \"Your account is paused.\": the account stays", paused.photo.own?.accounts?.length === 0 && refusal(pausedDisconnect) === "paused" && refusedWith(pausedDisconnect) === "Your account is paused." && (await db.select().from(schema.socialAccounts).where(eq(schema.socialAccounts.userId, hana.id))).length === 1);
    check("its upload and its \"Remove\" are refused with \"Your account is paused.\", and the photo stays", refusal(pausedUpload) === "paused" && refusedWith(pausedUpload) === "Your account is paused." && refusal(pausedRemove) === "paused" && refusedWith(pausedRemove) === "Your account is paused." && (await photosOf(hana)).length === 1);
    const PAUSED_NAME = `Hana Paused ${RUN}`;
    check("the steps the website leaves a paused person go through: details, reminders, unblock", said(await details(hana, { name: PAUSED_NAME, timeZone: "America/New_York" })) === ACCOUNT_WORDS.saved && (await rowOf(hana)).name === PAUSED_NAME && said(await reminders(hana, { on: false })) === ACCOUNT_WORDS.remindersSaved && (await rowOf(hana)).reminderEmails === false && said(await post(hana, "unblock", { id: maya.id })) === ACCOUNT_WORDS.unblocked && (await blocksOf(hana)).length === 0);
    blockStands = false;
    check("the reason typed at the pause is in no answer", !answered.some((one) => one.text.includes(REASON) || /reason/i.test(one.text)));
    await db.update(schema.user).set({ pausedAt: null, pausedReason: null, reminderEmails: true }).where(eq(schema.user.id, hana.id));
    await db.delete(schema.hostPhotos).where(eq(schema.hostPhotos.userId, hana.id));
    await db.delete(schema.socialAccounts).where(eq(schema.socialAccounts.userId, hana.id));
    await db.delete(schema.bioChecks).where(eq(schema.bioChecks.userId, hana.id));

    // ----------------------------------------------------------------------
    console.log("\n9. A new password, asked of the login tool as the app asks it");
    {
      // (Hana signs in several times in this part: the count of attempts starts afresh.)
      await db.delete(schema.rateLimit);
      // The stand-in for the outside service that passes notifications on: it remembers what it is handed.
      const handed: Outgoing[] = [];
      let ticket = 0;
      const standIn = {
        async send(messages: Outgoing[]): Promise<Taken[]> {
          handed.push(...messages);
          return messages.map(() => ({ kind: "taken", ticketId: `ticket-${RUN}-${++ticket}` }));
        },
        async receipts(): Promise<Map<string, Receipt>> {
          return new Map();
        },
      };
      const deliver = async () => {
        handed.length = 0;
        // Only this run's own people: anything else that waits in this database is not touched.
        await P.deliverPhoneNotices(new Date(), standIn, { userIds: made });
        return [...handed];
      };
      const ADDRESS = `ExponentPushToken[made-up-${RUN}-hana]`;
      const register = (jar: Jar, phone?: string) => asApp("/api/app/phones", { jar, body: { address: ADDRESS, platform: "android", ...(phone ? { phone } : {}) } });
      const phoneOf = async (id: string) => (await db.select().from(schema.appPhones).where(eq(schema.appPhones.id, id)))[0];
      // A call of Hana's that is about to start, with one of the hosts from before: what her reminders are about.
      const [coming] = await db.insert(schema.calls).values({ hostId: olga.id, customerId: hana.id, startsAt: new Date(Date.now() + 45 * MINUTE), endsAt: new Date(Date.now() + 75 * MINUTE), roomName: `appacct-${randomUUID()}`, pricePer15Cents: 0 }).returning();
      let reminder = 0;
      const remind = () => P.queueNotice(db, { to: hana.id, kind: "reminder", key: `appacct-${RUN}-${++reminder}`, aboutId: coming.id, variant: "hour" });

      // Hana is signed in twice: on her phone (the sign-in she has had all along) and somewhere else.
      check("(the fixture) Hana is signed in a second time, somewhere else", (await signInAs(hana, hana.password, elsewhere)).status === 200 && (await asApp(ACCOUNT, { jar: elsewhere })).status === 200);
      const firstPhone = ((await register(hana.jar)).json as AppPhoneRegistered | null)?.phone ?? "";
      await remind();
      const beforeChange = await deliver();
      check("(the fixture) her phone is registered, and a reminder reaches it", firstPhone !== "" && beforeChange.length === 1 && beforeChange[0].to === ADDRESS && beforeChange[0].body === "You have a call soon.", `${beforeChange.length} handed over`);

      const NEW_PASSWORD = randomBytes(12).toString("base64url");
      const change = (jar: Jar, body: unknown) => asApp("/api/auth/change-password", { jar, body });
      const wrong = await change(hana.jar, { currentPassword: `${hana.password}x`, newPassword: NEW_PASSWORD, revokeOtherSessions: true });
      check("a wrong current password is refused, and nothing changes: both sign-ins still stand", wrong.status === 400 && (wrong.json as { code?: string } | null)?.code === "INVALID_PASSWORD" && (await get(hana)).status === 200 && (await asApp(ACCOUNT, { jar: elsewhere })).status === 200, `status ${wrong.status}`);
      check("signed out, a new password cannot be asked for at all", (await change(new Map(), { currentPassword: hana.password, newPassword: NEW_PASSWORD })).status === 401);
      // (11 characters made up by chance, so that it is refused for its length and not as a password known from a leak.)
      const short = await change(hana.jar, { currentPassword: hana.password, newPassword: randomBytes(8).toString("base64url").slice(0, 11) });
      check("a new password of 11 characters is refused as too short, and nothing changes", short.status === 400 && (short.json as { code?: string } | null)?.code === "PASSWORD_TOO_SHORT" && (await get(hana)).status === 200, `status ${short.status}, ${(short.json as { code?: string } | null)?.code}`);
      const sessionsOf = () => db.select({ id: schema.session.id, token: schema.session.token }).from(schema.session).where(eq(schema.session.userId, hana.id));
      const sessionsBefore = await sessionsOf();
      const keptBefore = asCookie(hana.jar);
      // The app's request, but saying "leave my other sign-ins alone": the server signs them out whatever is sent.
      const changed = await change(hana.jar, { currentPassword: hana.password, newPassword: NEW_PASSWORD, revokeOtherSessions: false });
      check("changed", changed.status === 200, `status ${changed.status}`);
      const sessionsAfter = await sessionsOf();
      check("every sign-in from before is gone, and there is exactly one new one", sessionsBefore.length >= 2 && sessionsAfter.length === 1 && !sessionsBefore.some((one) => one.id === sessionsAfter[0].id || one.token === sessionsAfter[0].token), `${sessionsBefore.length} before, ${sessionsAfter.length} after`);
      check("the phone was handed that fresh sign-in, and holds none of the old ones", asCookie(hana.jar) !== keptBefore && sessionsAfter.length === 1 && asCookie(hana.jar).includes(sessionsAfter[0].token) && !sessionsBefore.some((one) => asCookie(hana.jar).includes(one.token)));
      check("with it, the phone still reads the account", (await get(hana)).status === 200);
      check("her other sign-in is out, whatever the request said about it", refusal(await asApp(ACCOUNT, { jar: elsewhere })) === "not_signed_in");
      const oldOne = await signInAs(hana, hana.password, new Map());
      check("the new password signs in, and the old one is refused like any wrong password", (await signInAs(hana, NEW_PASSWORD, new Map())).status === 200 && oldOne.status === 401 && (oldOne.json as { code?: string } | null)?.code === "INVALID_EMAIL_OR_PASSWORD", `status ${oldOne.status}, ${(oldOne.json as { code?: string } | null)?.code}`);

      // Her phone's registration named the sign-in that is gone. Left alone, the next reminder is dropped.
      await remind();
      const dropped = await deliver();
      check("(why the app must act) the old registration no longer gets a reminder: it names a sign-in that is gone", dropped.length === 0 && (await phoneOf(firstPhone))?.endedAt === null, `${dropped.length} handed over`);
      // What the app does after a password change: it makes up a fresh id for the registration, writes it down, and
      // only then asks the server, with the fresh sign-in. Here the first answer is "lost": the script does not read it.
      const freshId = randomUUID();
      const openOnes = () => db.select().from(schema.appPhones).where(and(eq(schema.appPhones.address, ADDRESS), sql`${schema.appPhones.endedAt} is null`));
      await register(hana.jar, freshId);
      const afterLost = await openOnes();
      const ended = await phoneOf(firstPhone);
      check("registered again with the fresh sign-in under the id the phone made up: the old registration is ended", afterLost.length === 1 && afterLost[0].id === freshId && afterLost[0].userId === hana.id && ended?.endedAt !== null && ended?.endedHow === "registered_again", `${afterLost.length} open`);
      // A reminder is written while the phone still waits for that lost answer.
      await remind();
      // The phone asks again, under the same id it wrote down.
      const again = await register(hana.jar, freshId);
      const afterAgain = await openOnes();
      check("asked again under the same id after the lost answer: it is the same registration, not another one", again.status === 200 && (again.json as AppPhoneRegistered | null)?.phone === freshId && afterAgain.length === 1 && afterAgain[0].id === freshId && afterAgain[0].endedAt === null, `status ${again.status}, ${afterAgain.length} open`);
      const afterChange = await deliver();
      check("the reminder written in between was not thrown away: her phone gets it, while her other sign-in is out", afterChange.length === 1 && afterChange[0].to === ADDRESS && afterChange[0].body === "You have a call soon." && refusal(await asApp(ACCOUNT, { jar: elsewhere })) === "not_signed_in", `${afterChange.length} handed over`);
    }

    // ----------------------------------------------------------------------
    console.log("\n10. What no answer holds");
    const all = answered.map((one) => one.text).join("\n");
    check("this run read and pressed often enough for the sweep to mean something", answered.length > 50 && answered.some((one) => one.text.includes(DISPLAY)), `${answered.length} answers`);
    check("no answer, and no refusal, holds the project's name or any amount of money", !all.includes(PROJECT) && !all.includes("Moonlight") && !all.includes("$") && !/(?<![\d.:])(10\.00|5\.00|5\.46)(?!\d)/.test(all));
    const words = /project|contribut|diary|diaries|\btips?\b|tipped|donat/i;
    check("none holds the words project, contribution, diary or tip", !words.test(all), all.match(words)?.[0] ?? "");
    // The sentence about who sees a customer's photo names "hosts you follow" (plans/98-your-followers.md): those words are set aside, and nothing else may speak of following.
    const noPhotoWords = all.replaceAll("and so do hosts you follow", "");
    check("none holds a membership, or anything about hosts a person follows", !/membership|follow/i.test(noPhotoWords), noPhotoWords.match(/membership|follow/i)?.[0] ?? "");
    const numbers = [...new Set(answered.flatMap((one) => numbersIn(one.json)))];
    check("the only numbers in any answer are the four limits of the two forms: no amount in cents either (1000, 500, 546)", numbers.length > 0 && numbers.every((one) => [2, 50, 12, 128].includes(one)), numbers.join(","));
    // Email addresses and account ids, answer by answer, by who asked. A person's own email address may stand in
    // one place, the sentence about it in their own details. Another person's account id may stand in one place,
    // the list of people Hana blocked, and only Maya's, and only while that block stood. Everything else in every
    // answer, a refusal too, must hold neither. (Every email address of this run starts "appacct-<run>-".)
    const people = [hana, ben, maya, olga];
    const strays: string[] = [];
    let ownEmails = 0;
    let mayasId = 0;
    for (const one of answered) {
      const asker = one.jar === elsewhere ? hana : (people.find((person) => person.jar === one.jar) ?? null);
      let rest = one.text;
      const body = one.json as AppAccount | null;
      if (one.path === ACCOUNT && one.status === 200 && asker && body?.details && body.blocked) {
        if (body.details.email === emailWords(asker.email, SUPPORT_EMAIL)) ownEmails++;
        else strays.push(`${asker.name}: the email sentence is not their own`);
        const allowed = asker === hana && one.blockStood ? [maya.id] : [];
        const listed = body.blocked.list.map((person) => person.id);
        if (JSON.stringify(listed) !== JSON.stringify(allowed)) strays.push(`${asker.name}: the ids in the blocked list are not the ones expected`);
        mayasId += listed.length;
        // The answer without those two places.
        rest = JSON.stringify({ ...body, details: { ...body.details, email: "" }, blocked: { ...body.blocked, list: body.blocked.list.map(({ name }) => ({ name })) } });
      }
      if (rest.includes(`appacct-${RUN}-`) || made.some((id) => rest.includes(id))) strays.push(`${one.path} (${one.status}): an email address or an account id outside its place`);
    }
    check("an email address is only ever a person's own, in the sentence about it in their own details", ownEmails > 10 && !strays.some((one) => one.includes("email")), strays.join("; "));
    check("an account id is only ever Maya's, in the list of people Hana blocked, while that block stood", mayasId > 0 && strays.length === 0, strays.join("; "));
  } finally {
    await switchesBack().catch(() => {
      failures++;
      console.log(" FAIL  could not put the founder's switches back as they were");
    });
    for (const lost of await db.select({ id: schema.user.id }).from(schema.user).where(like(schema.user.email, `appacct-${RUN}-%`))) if (!made.includes(lost.id)) made.push(lost.id);
    const ids = made.length ? made : ["-"];
    const quietly = async (what: Promise<unknown>) =>
      what.catch((error: Error) => {
        failures++;
        console.log(` FAIL  could not remove something of this run: ${error.message.slice(0, 120)}`);
      });
    const calls = (await db.select({ id: schema.calls.id }).from(schema.calls).where(or(inArray(schema.calls.hostId, ids), inArray(schema.calls.customerId, ids)))).map((row) => row.id);
    const callIds = calls.length ? calls : [randomUUID()];
    const given = (await db.select({ id: schema.contributions.id }).from(schema.contributions).where(or(inArray(schema.contributions.hostId, ids), inArray(schema.contributions.contributorId, ids)))).map((row) => row.id);
    const contributionIds = given.length ? given : [randomUUID()];
    await quietly(db.delete(schema.phoneNotices).where(inArray(schema.phoneNotices.userId, ids)));
    await quietly(db.delete(schema.appPhones).where(inArray(schema.appPhones.userId, ids)));
    await quietly(db.delete(schema.ratings).where(inArray(schema.ratings.callId, callIds)));
    await quietly(db.delete(pays).where(inArray(pays.contributionId, contributionIds)));
    await quietly(db.delete(schema.contributions).where(inArray(schema.contributions.id, contributionIds)));
    await quietly(db.delete(schema.projects).where(inArray(schema.projects.hostId, ids)));
    await quietly(db.delete(schema.calls).where(inArray(schema.calls.id, callIds)));
    await quietly(db.delete(schema.reports).where(or(inArray(schema.reports.reporterId, ids), inArray(schema.reports.reportedId, ids))));
    await quietly(db.delete(schema.blocks).where(or(inArray(schema.blocks.blockerId, ids), inArray(schema.blocks.blockedId, ids))));
    await quietly(db.delete(schema.identityChecks).where(inArray(schema.identityChecks.userId, ids)));
    // (Hana's connected accounts are removed where they are checked, too. Here for a run that stopped before that.)
    await quietly(db.delete(schema.socialAccounts).where(inArray(schema.socialAccounts.userId, ids)));
    await quietly(db.delete(schema.bioChecks).where(inArray(schema.bioChecks.userId, ids)));
    await quietly(db.delete(schema.hostPhotoTries).where(inArray(schema.hostPhotoTries.userId, ids)));
    await quietly(db.delete(schema.hostPhotos).where(inArray(schema.hostPhotos.userId, ids)));
    await quietly(db.delete(schema.hostSettings).where(inArray(schema.hostSettings.userId, ids)));
    await quietly(db.delete(schema.hostProfiles).where(inArray(schema.hostProfiles.userId, ids)));
    await quietly(db.delete(schema.emailOutbox).where(like(schema.emailOutbox.to, `appacct-${RUN}-%`)));
    await quietly(db.delete(schema.user).where(inArray(schema.user.id, ids)));
    await db.delete(schema.rateLimit);
  }

  console.log(failures === 0 ? "\nAll checks passed." : `\n${failures} check(s) FAILED.`);
  process.exit(failures === 0 ? 0 : 1);
}

main().catch((error) => {
  // The error's own words, never the whole error: it can carry what was sent, or a line of the database's.
  console.error(error instanceof Error ? `${error.name}: ${error.message}` : "The script stopped on something that is not an error.");
  process.exit(1);
});
