/**
 * Testing tool: "Remind me to check in" in the phone apps (plans/158-check-in.md, part 2), through the app's own
 * addresses and the helper's job. It checks that
 *
 *   - a host's list "People I have talked to" carries the bell for someone who was her customer, and nobody
 *     else's list carries one; "Next week", "Next month" and "Remove" answer with the reminder she has now; a
 *     second one takes the first one's place with a number of its own, so the old number removes nothing; a wrong
 *     choice, a mark that is not on her list and a customer about his host are refused;
 *     (the sentence "A reminder can only be about someone you have had a call with." is for someone who asked her
 *     and never talked to her: such a person is not on the app's list, so the app never meets it)
 *   - her home screen carries the row "Check in with …" from the reminder's day on, with the person's mark and no
 *     account id, and "Done" takes it away; the customer's home screen and list never carry a word of it;
 *   - the helper writes one notification for a setting, from 9 in the morning of its day where she is: not the
 *     evening before, not at half past eight, not while she is in a call, not while the two are blocked, and never
 *     twice; nothing is written for a host with no phone, and her setting is not looked at again;
 *   - the notification says "You have a reminder." and names nobody; touched, it leads her to that person on the
 *     People screen, and leads anyone else, and her after "Done", nowhere; one that waits when she presses "Done"
 *     is not handed over; one that is sent late waits while she is in a call; one that could not be sent for a
 *     day ends by itself;
 *   - a reminder with words of her own or with several people (plans/159-reminders-on-the-calendar.md, part 1) is
 *     not in the home screen's list an app of before that plan reads; each person's box carries it, and "Remove"
 *     there takes only that person off it; it is told to her phone once like any other;
 *   - on her calendar in the apps (plans/159, part 3): a host is handed "remind", the people she can add by their
 *     marks, and her reminders whole (the days in view, and the ones whose day has come); "Save" keeps one with
 *     words, people or both; a past day, nothing to keep, a mark that is not on her list, someone who is no host and
 *     anyone signed out are refused; "Remove" and "Done" take one away whole, and never somebody else's; a touched
 *     notification of a reminder about nobody or several people leads to the home screen;
 *   - none of it writes an email or a message "From Connect".
 *
 * It makes its own people (two sign up for real, to sign in the app's way), needs no Stripe, and removes what it
 * made. It empties the attempt limits, so it only runs against a database made for checking (its name must end in
 * "_check"), never the one other work shares. It needs the running app.
 *
 * Usage: DATABASE_URL=…/something_check npx tsx scripts/check-in-app-check.ts [--app=http://localhost:3000]
 */
import { config } from "dotenv";
config({ path: ".env.local", quiet: true });

import { randomBytes, randomUUID } from "node:crypto";
import http from "node:http";
import { and, count as rows, desc, eq, inArray, like, or, sql } from "drizzle-orm";
import { APP_ORIGIN } from "../src/lib/auth-rules";
import { APP_HEADER, SIGN_IN_HEADER } from "../src/lib/app-door/rules";
import type { AppCheckInSaved, AppContacts, AppHome, AppNoticeOpened, AppPhoneRegistered, AppReminderPeople, Refusal } from "../src/lib/app-door/types";
import { APP_NAME } from "../src/lib/home/app-name";
import { CHECK_IN_WORDS, checkInDay, checkInDayWords, checkInHour, checkInToday } from "../src/lib/home/check-in";
import { REMINDER_REFUSALS } from "../src/lib/people/reminder-refusals";
import { TERMS_VERSION } from "../src/lib/terms";
import { requireLocalDatabase } from "./local-only";

const BASE = process.argv.find((arg) => arg.startsWith("--app="))?.slice("--app=".length).replace(/\/$/, "") ?? "http://localhost:3000";
const RUN = randomUUID().slice(0, 8);
const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;
const ZONE = "America/New_York";

let failures = 0;
function check(label: string, ok: boolean, detail: unknown = "") {
  const shown = typeof detail === "string" ? detail : JSON.stringify(detail);
  console.log(`${ok ? "  ok  " : " FAIL "} ${label}${!ok && shown ? `  (${shown.slice(0, 400)})` : ""}`);
  if (!ok) failures++;
}
const pause = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));
type Jar = Map<string, string>;
type Reply = { status: number; json: unknown; text: string };

/** One request sent exactly as given, with nothing added (a phone app sends no browser's marks). */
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
        resolve({ status: response.statusCode ?? 0, json, text });
      });
    });
    request.on("error", reject);
    if (payload !== undefined) request.write(payload);
    request.end();
  });
}
const asCookie = (jar: Jar) => [...jar].map(([name, value]) => `${name}=${value}`).join("; ");
/** Everything the door answered a signed-in person with a yes, by whose sign-in: read at the end for words that are not theirs. */
const answered: Array<{ path: string; who: string; text: string }> = [];
/** A request the way the phone app sends it: to the door with its sign-in in the app's own header, to the login tool as the kit does. */
async function asApp(path: string, options: { body?: unknown; who?: { id: string; jar: Jar } | null } = {}): Promise<Reply> {
  const jar = options.who?.jar;
  const kept = jar?.size ? asCookie(jar) : null;
  const headers: Record<string, string> = { [APP_HEADER]: "android 1.0.0" };
  if (path.startsWith("/api/app/")) {
    if (kept) headers[SIGN_IN_HEADER] = kept;
  } else {
    headers["expo-origin"] = APP_ORIGIN;
    if (kept) headers.cookie = kept;
  }
  const reply = await plain(path, { body: options.body, headers, jar });
  if (path.startsWith("/api/app/") && reply.status === 200 && options.who) answered.push({ path, who: options.who.id, text: reply.text });
  return reply;
}
/** A request the way a browser on our own site sends it. */
function asBrowser(path: string, options: { jar?: Jar } = {}): Promise<Reply> {
  const headers: Record<string, string> = { origin: BASE, "sec-fetch-site": "same-origin", "sec-fetch-mode": "cors", "sec-fetch-dest": "empty" };
  if (options.jar?.size) headers.cookie = asCookie(options.jar);
  return plain(path, { ...options, headers });
}
const refusal = (reply: Reply) => (reply.json as Refusal | null)?.error?.code ?? `no code, status ${reply.status}`;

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

  const P = await import("../src/lib/notifications/phone-notices");
  const { writeCheckInNotices, checkInNoticeKey, CHECK_IN_NOTICE_LASTS_MS } = await import("../src/lib/notifications/check-in-notices");
  const { block, unblock } = await import("../src/lib/safety/blocks");
  const { removeTestsOf } = await import("../src/lib/connection/tests");
  type Outgoing = import("../src/lib/notifications/expo").Outgoing;
  type Taken = import("../src/lib/notifications/expo").Taken;
  type Receipt = import("../src/lib/notifications/expo").Receipt;
  const checkIns = schema.checkIns;
  const notices = schema.phoneNotices;
  const now = new Date();
  const made: string[] = [];
  const callIds: string[] = [];

  try {
    await db.delete(schema.rateLimit);
    type Person = { id: string; name: string; email: string; jar: Jar };
    /** Signs up the app's way, confirms the email in a browser, finishes "18 and terms" (pretended), and signs in the app's way. */
    const newPerson = async (name: string): Promise<Person> => {
      const person = { id: "", name: `${name} Appcheckin ${RUN}`, email: `appcheckin-${RUN}-${name.toLowerCase()}@example.test`, jar: new Map() as Jar };
      const password = randomBytes(12).toString("base64url");
      await asApp("/api/auth/sign-up/email", { body: { name: person.name, email: person.email, password, callbackURL: `${BASE}/welcome` } });
      let link = "";
      for (let i = 0; i < 25 && !link; i++) {
        const found = await db.select().from(schema.emailOutbox).where(and(eq(schema.emailOutbox.to, person.email), like(schema.emailOutbox.subject, "%Confirm your email%"))).orderBy(desc(schema.emailOutbox.createdAt));
        link = found[0]?.body.match(/https?:\/\/\S+/)?.[0] ?? "";
        if (!link) await pause(200);
      }
      if (!link) throw new Error(`No confirmation email for ${person.email}: is the app at ${BASE} working on the database "${database}"?`);
      await asBrowser(link, { jar: new Map() });
      const [row] = await db.select().from(schema.user).where(eq(schema.user.email, person.email));
      made.push(row.id);
      await db.update(schema.user).set({ adultConfirmedAt: now, termsAcceptedAt: now, termsVersion: TERMS_VERSION, timeZone: ZONE }).where(eq(schema.user.id, row.id));
      person.id = row.id;
      const signIn = await asApp("/api/auth/sign-in/email", { body: { email: person.email, password }, who: person });
      if (signIn.status !== 200) throw new Error(`Could not sign in ${person.email} the app's way: ${signIn.status}`);
      return person;
    };
    /** A person who never signs in here, written straight to the database. */
    const person = async (name: string) => {
      const id = `aci-${RUN}-${name.toLowerCase()}`;
      await db.insert(schema.user).values({ id, name: `${name} Appcheckin ${RUN}`, email: `appcheckin-${RUN}-${name.toLowerCase()}@example.test`, emailVerified: true, adultConfirmedAt: now, termsAcceptedAt: now, termsVersion: TERMS_VERSION, timeZone: ZONE });
      made.push(id);
      return { id, name: `${name} Appcheckin ${RUN}` };
    };
    // A host with a real price: no call is ever free (the founder).
    const asHost = async (userId: string, name: string) => {
      await db.insert(schema.hostProfiles).values({ userId, handle: `aci${RUN}${name}`, handleKey: `aci${RUN}${name}`, displayName: `${name} Display`, pricePer15Cents: 2000, status: "approved", usConfirmedAt: now });
      await db.insert(schema.hostSettings).values({ userId, payoutsReady: true }).onConflictDoNothing();
    };
    /** A call of 30 minutes that took place yesterday, with the request it came from: the two have talked. */
    const talked = async (hostId: string, customerId: string) => {
      const startsAt = new Date(Math.floor((now.getTime() - DAY) / 1000) * 1000);
      const endsAt = new Date(startsAt.getTime() + 30 * MINUTE);
      const [row] = await db.insert(schema.calls).values({ hostId, customerId, startsAt, endsAt, roomName: `appcheckin-${randomUUID()}` }).returning();
      callIds.push(row.id);
      await db.insert(schema.bookings).values({ hostId, customerId, startsAt, endsAt, lengthMinutes: 30, breakMinutes: 5, pricePer15Cents: 2000, totalCents: 4000, freeCancelMinutes: 0, stage: "accepted", requestKey: randomUUID(), requestedAt: startsAt, respondBy: startsAt, callId: row.id });
      await db.insert(schema.attendanceEvents).values([hostId, customerId].map((id) => ({ provider: "appcheckin", providerEventId: randomUUID(), callId: row.id, type: "participant_joined", participantIdentity: id, providerTime: startsAt, payload: "{}" })));
      return row;
    };
    const maria = await newPerson("Maria");
    const sam = await newPerson("Sam");
    const nora = await person("Nora");
    const tess = await person("Tess");
    await asHost(maria.id, "maria");
    await asHost(nora.id, "nora");
    await talked(maria.id, sam.id);
    await talked(maria.id, tess.id);
    await talked(nora.id, sam.id);

    const queues = async () => ({
      emails: (await db.select({ n: rows() }).from(schema.emailOutbox).where(and(like(schema.emailOutbox.to, `appcheckin-${RUN}-%`), sql`${schema.emailOutbox.subject} not like '%Confirm your email%'`)))[0].n,
      messages: (await db.select({ n: rows() }).from(schema.messages).where(inArray(schema.messages.userId, made)))[0].n,
    });
    const before = await queues();
    const today = checkInToday(ZONE, now);
    const rowsOf = (hostId: string) => db.select().from(checkIns).where(eq(checkIns.hostId, hostId)).orderBy(checkIns.createdAt);
    const peopleOn = async (id: string) => (await db.select().from(schema.checkInPeople).where(eq(schema.checkInPeople.checkInId, id))).map((one) => one.customerId).sort();
    const noticesOf = (userId: string) => db.select().from(notices).where(and(eq(notices.userId, userId), eq(notices.kind, "check_in"))).orderBy(notices.createdAt);
    const list = async (who: Person) => (await asApp("/api/app/contacts", { who })).json as AppContacts;
    const home = async (who: Person) => (await asApp("/api/app/home", { who })).json as AppHome;
    const step = (who: Person | null, key: string, name: string, body: unknown) => asApp(`/api/app/contacts/${key}/${name}`, { who, body });
    const saved = (reply: Reply) => (reply.json as AppCheckInSaved | null)?.set ?? null;

    // ----------------------------------------------------------------------
    console.log("\n1. The bell on the People screen");
    const mariasList = await list(maria);
    const samBox = mariasList.people.find((one) => one.name.startsWith("Sam"));
    const tessBox = mariasList.people.find((one) => one.name.startsWith("Tess"));
    if (!samBox || !tessBox) throw new Error("Maria's list does not name Sam and Tess.");
    check(
      "Maria's box for Sam carries the bell: what a screen reader hears, the two choices, \"Remove\", and no reminder yet",
      JSON.stringify(samBox.checkIn) === JSON.stringify({ says: CHECK_IN_WORDS.bell(samBox.name), week: "Next week", month: "Next month", remove: "Remove", set: null, any: null }),
      samBox.checkIn,
    );
    const samsList = await list(sam);
    check("Sam's own list has his two hosts, and no bell beside either", samsList.people.length === 2 && samsList.people.every((one) => one.checkIn === null && one.note === null), samsList.people.map((one) => one.checkIn));

    const week = await step(maria, samBox.key, "check-in", { when: "week" });
    const first = saved(week);
    const weekDay = checkInDay("week", today);
    check('"Next week" answers with the reminder: its number and "Reminder: …" for seven days on, by her own day', week.status === 200 && first !== null && first.words === `Reminder: ${checkInDayWords(weekDay)}`, week.text);
    check("it is stored for that day, once, about Sam", JSON.stringify(await Promise.all((await rowsOf(maria.id)).map(async (row) => [await peopleOn(row.id), row.dueDay, row.text, row.toldAt]))) === JSON.stringify([[[sam.id], weekDay, "", null]]));
    const month = await step(maria, samBox.key, "check-in", { when: "month" });
    const second = saved(month);
    check('"Next month" takes its place, with a number of its own', month.status === 200 && second !== null && second.id !== first?.id && second.words === `Reminder: ${checkInDayWords(checkInDay("month", today))}` && (await rowsOf(maria.id)).length === 1, month.text);
    const stale = await step(maria, samBox.key, "check-in-remove", { id: first?.id });
    check('"Remove" from a screen that still shows the first one removes nothing, and answers with the one she has', stale.status === 200 && saved(stale)?.id === second?.id && (await rowsOf(maria.id)).length === 1, stale.text);
    check("the list read again carries it in Sam's box, and not in Tess's", (await list(maria)).people.map((one) => one.checkIn?.set?.id ?? null).sort().join() === [second?.id, null].sort().join());

    const wrong = [
      await step(maria, samBox.key, "check-in", { when: "tomorrow" }),
      await step(maria, samBox.key, "check-in", {}),
      await step(maria, samBox.key, "check-in-remove", {}),
    ];
    check("a choice that is not one of the two, and a step with nothing in it, are refused as not valid", wrong.every((reply) => refusal(reply) === "not_valid"), wrong.map(refusal));
    const elsewhere = [await step(maria, "not-a-mark-on-her-list", "check-in", { when: "week" }), await step(sam, samBox.key, "check-in", { when: "week" }), await step(null, samBox.key, "check-in", { when: "week" })];
    check("a mark that is not on her list, her mark in Sam's hands, and nobody signed in: all refused", elsewhere.every((reply) => reply.status !== 200), elsewhere.map(refusal));
    // (A host is named to her customer by her page's name: she is found by her page.)
    const mariaForSam = samsList.people.find((one) => one.page?.handle === `aci${RUN}maria`);
    if (!mariaForSam) throw new Error("Sam's list does not name Maria.");
    const backwards = await step(sam, mariaForSam.key, "check-in", { when: "week" });
    check("Sam cannot set one about Maria, his host: for this step she is not on his list at all, and nothing is stored", refusal(backwards) === "not_found" && (await rowsOf(sam.id)).length === 0, backwards.text);
    const removed = await step(maria, samBox.key, "check-in-remove", { id: second?.id });
    check('"Remove" with its own number takes it away', removed.status === 200 && saved(removed) === null && (await rowsOf(maria.id)).length === 0, removed.text);

    // ----------------------------------------------------------------------
    console.log("\n2. The row on the home screen");
    const set = async (key: string, day: string) => {
      const reply = await step(maria, key, "check-in", { when: "week" });
      const id = saved(reply)!.id;
      await db.update(checkIns).set({ dueDay: day }).where(eq(checkIns.id, id));
      return id;
    };
    let samsId = await set(samBox.key, checkInDay("week", today));
    check("before its day, her home screen has no row", JSON.stringify((await home(maria)).checkIns) === "[]");
    await db.update(checkIns).set({ dueDay: today }).where(eq(checkIns.id, samsId));
    const tessId = await set(tessBox.key, checkInToday(ZONE, new Date(now.getTime() - 3 * DAY)));
    const mariasHome = await home(maria);
    check(
      "on its day: a row for each, the oldest first, with the reminder's number, the person's mark, \"Check in with …\" and \"Done\"",
      JSON.stringify(mariasHome.checkIns) ===
        JSON.stringify([
          { id: tessId, key: tessBox.key, words: `Check in with ${tessBox.name}`, done: "Done" },
          { id: samsId, key: samBox.key, words: `Check in with ${samBox.name}`, done: "Done" },
        ]),
      mariasHome.checkIns,
    );
    check("Sam's home screen has none", JSON.stringify((await home(sam)).checkIns) === "[]");
    const crossed = await step(maria, samBox.key, "check-in-remove", { id: tessId });
    check("Sam's mark with the number of her reminder about Tess removes nothing, and answers with Sam's", crossed.status === 200 && saved(crossed)?.id === samsId && (await rowsOf(maria.id)).length === 2, crossed.text);
    const done = await step(maria, tessBox.key, "check-in-remove", { id: tessId });
    check('"Done" takes that row away and leaves the other', done.status === 200 && JSON.stringify((await home(maria)).checkIns?.map((row) => row.id)) === JSON.stringify([samsId]), done.text);

    // ----------------------------------------------------------------------
    console.log("\n3. The notification: once, from 9 in the morning where she is");
    const address = (name: string) => `ExponentPushToken[made-up-${RUN}-${name}]`;
    const registered = async (who: Person, name: string) => {
      const reply = await asApp("/api/app/phones", { who, body: { address: address(name), platform: "android" } });
      if (reply.status !== 200) throw new Error(`Could not register the phone "${name}": ${refusal(reply)}`);
      return (reply.json as AppPhoneRegistered).phone;
    };
    const mariasPhone = await registered(maria, "maria");
    const samsPhone = await registered(sam, "sam");
    /** The moment a clock in her time zone shows this hour (and half past, when asked) on this day. */
    const at = (day: string, hour: number, half = false) => {
      const from = Date.parse(`${day}T00:00:00Z`) - 14 * HOUR;
      for (let t = from; t < from + 52 * HOUR; t += 30 * MINUTE) {
        const moment = new Date(t);
        if (checkInToday(ZONE, moment) === day && checkInHour(ZONE, moment) === hour && (moment.getUTCMinutes() === 30) === half) return moment;
      }
      throw new Error(`No moment for ${day} at ${hour}`);
    };
    const yesterday = checkInToday(ZONE, new Date(now.getTime() - DAY));
    check("setting, replacing, removing and \"Done\" wrote no notification by themselves", (await noticesOf(maria.id)).length === 0);
    const early = [await writeCheckInNotices(at(yesterday, 21)), await writeCheckInNotices(at(today, 8, true))];
    check("the evening before, and at half past eight on the day: nothing is written, and the setting still waits", early.join() === "0,0" && (await noticesOf(maria.id)).length === 0 && (await rowsOf(maria.id))[0].toldAt === null, early);

    // She is in a call at nine: left for a later round.
    const nine = at(today, 9);
    const [inCall] = await db.insert(schema.calls).values({ hostId: nora.id, customerId: maria.id, startsAt: new Date(nine.getTime() - 10 * MINUTE), endsAt: new Date(nine.getTime() + 20 * MINUTE), roomName: `appcheckin-${randomUUID()}` }).returning();
    callIds.push(inCall.id);
    const during = await writeCheckInNotices(nine);
    check("at nine, while she is in a call (as a customer, here): nothing is written, and the setting still waits", during === 0 && (await rowsOf(maria.id))[0].toldAt === null, during);
    await db.delete(schema.calls).where(eq(schema.calls.id, inCall.id));
    // Sam blocked her: hidden from her, and left for later.
    await block({ blockerId: sam.id, blockedId: maria.id, now: new Date() });
    const blocked = await writeCheckInNotices(nine);
    check("while Sam has blocked her: nothing is written, and the setting still waits", blocked === 0 && (await rowsOf(maria.id))[0].toldAt === null, blocked);
    await unblock(sam.id, maria.id);

    const wrote = await writeCheckInNotices(nine);
    const written = await noticesOf(maria.id);
    check(
      "at nine: one notification for her phone, about the reminder's own number (not Sam's), and the setting is marked",
      wrote === 1 && written.length === 1 && written[0].phoneId === mariasPhone && written[0].aboutId === samsId && written[0].eventKey === checkInNoticeKey(samsId) && written[0].aboutId !== sam.id && (await rowsOf(maria.id))[0].toldAt !== null,
      { wrote, written },
    );
    check("it is worth sending for a day, and no longer", written[0]?.expiresAt?.getTime() === nine.getTime() + CHECK_IN_NOTICE_LASTS_MS);
    const again = [await writeCheckInNotices(nine), await writeCheckInNotices(at(today, 15))];
    check("the helper's later rounds write no second one", again.join() === "0,0" && (await noticesOf(maria.id)).length === 1, again);
    check("nothing was written for Sam's phone", (await noticesOf(sam.id)).length === 0);

    // A host with no phone: her setting is marked, and nothing waits anywhere.
    const [norasRow] = await db.insert(checkIns).values({ hostId: nora.id, dueDay: today }).returning();
    await db.insert(schema.checkInPeople).values({ checkInId: norasRow.id, customerId: sam.id });
    const forNora = await writeCheckInNotices(nine);
    check("a host with no phone: her setting is marked once, and no notification is written", forNora === 1 && (await rowsOf(nora.id))[0].toldAt !== null && (await noticesOf(nora.id)).length === 0 && (await writeCheckInNotices(nine)) === 0, forNora);
    await db.delete(checkIns).where(eq(checkIns.id, norasRow.id));

    // ----------------------------------------------------------------------
    console.log("\n4. What the phone is handed, and where a touch leads");
    const handed: Outgoing[] = [];
    let ticket = 0;
    const standIn = {
      async send(messages: Outgoing[]): Promise<Taken[]> {
        handed.push(...messages);
        return messages.map(() => ({ kind: "taken", ticketId: `ticket-${RUN}-${++ticket}` }) as Taken);
      },
      async receipts(): Promise<Map<string, Receipt>> {
        return new Map();
      },
    };
    const deliver = async () => {
      handed.length = 0;
      await P.deliverPhoneNotices(new Date(), standIn, { userIds: made });
      return [...handed];
    };
    // The sending comes late, and she is in a call by then: it is put back, and handed over once the call is over.
    const [lateCall] = await db.insert(schema.calls).values({ hostId: maria.id, customerId: tess.id, startsAt: new Date(Date.now() - 5 * MINUTE), endsAt: new Date(Date.now() + 25 * MINUTE), roomName: `appcheckin-${randomUUID()}` }).returning();
    callIds.push(lateCall.id);
    const duringCall = await deliver();
    const putBack = (await noticesOf(maria.id))[0];
    check("sent late, while she is in a call: nothing is handed over, and it waits a little", duringCall.length === 0 && putBack.status === "queued" && putBack.nextAttemptAt > new Date(), { handed: duringCall.length, status: putBack.status });
    await db.delete(schema.calls).where(eq(schema.calls.id, lateCall.id));
    await db.update(notices).set({ nextAttemptAt: new Date(Date.now() - 1000) }).where(eq(notices.id, putBack.id));
    const sent = await deliver();
    check(
      `once the call is over, her phone is handed one message: "${APP_NAME}", "You have a reminder.", and only the notification's own number`,
      sent.length === 1 && sent[0].to === address("maria") && sent[0].title === APP_NAME && sent[0].body === "You have a reminder." && JSON.stringify(sent[0].data) === JSON.stringify({ notice: written[0].id }) && sent[0].urgent === false,
      sent,
    );
    check("nothing in it names Sam, or carries his account's number or the reminder's", sent.every((message) => !JSON.stringify(message).includes("Sam") && !JSON.stringify(message).includes(sam.id) && !JSON.stringify(message).includes(samsId)));
    const touch = (who: Person, notice: string, phone: string) => asApp("/api/app/phones/notice", { who, body: { notice, phone } });
    const touched = await touch(maria, written[0].id, mariasPhone);
    check("touched by Maria on her phone: the People screen, at Sam, by his mark on her list", touched.status === 200 && JSON.stringify(touched.json as AppNoticeOpened) === JSON.stringify({ screen: "people", key: samBox.key }), touched.text);
    const notHis = [await touch(sam, written[0].id, samsPhone), await touch(sam, written[0].id, mariasPhone)];
    check("touched from Sam's sign-in: it leads nowhere", notHis.every((reply) => refusal(reply) === "not_found"), notHis.map(refusal));
    await step(maria, samBox.key, "check-in-remove", { id: samsId });
    const after = await touch(maria, written[0].id, mariasPhone);
    check('after "Done": the old notification leads nowhere', refusal(after) === "not_found", after.text);

    // One that waits when she presses "Done" is not handed over.
    samsId = await set(samBox.key, today);
    const second2 = await writeCheckInNotices(nine);
    await step(maria, samBox.key, "check-in-remove", { id: samsId });
    const unsent = await deliver();
    const waiting = (await noticesOf(maria.id)).find((row) => row.aboutId === samsId);
    check('a notification that still waits when she presses "Done" is not handed over', second2 === 1 && unsent.length === 0 && waiting !== undefined && waiting.status !== "queued" && waiting.status !== "sent", { second2, unsent: unsent.length, status: waiting?.status });

    // One that could not be sent for a day ends by itself: nothing arrives late in a pile.
    samsId = await set(samBox.key, today);
    await writeCheckInNotices(nine);
    await db.update(notices).set({ expiresAt: new Date(Date.now() - 1000) }).where(and(eq(notices.userId, maria.id), eq(notices.aboutId, samsId)));
    const tooLate = await deliver();
    const ended = (await noticesOf(maria.id)).find((row) => row.aboutId === samsId);
    check("a notification that could not be sent for a day is not handed over any more", tooLate.length === 0 && ended?.status === "expired", { handed: tooLate.length, status: ended?.status });
    await step(maria, samBox.key, "check-in-remove", { id: samsId });

    // A reminder set afresh has a number of its own: it is told again on its own day.
    samsId = await set(samBox.key, today);
    const fresh = await writeCheckInNotices(nine);
    const freshSent = await deliver();
    check("a reminder set afresh is told on its own day, once", fresh === 1 && freshSent.length === 1 && freshSent[0].body === "You have a reminder.", { fresh, sent: freshSent.length });
    await step(maria, samBox.key, "check-in-remove", { id: samsId });

    // ----------------------------------------------------------------------
    console.log("\n5. Words of her own and several people (plans/159, part 1): what the apps are handed");
    const recipe = `Send the recipe ${RUN}`;
    const [shared] = await db.insert(checkIns).values({ hostId: maria.id, dueDay: today, text: recipe }).returning();
    await db.insert(schema.checkInPeople).values([sam.id, tess.id].map((customerId) => ({ checkInId: shared.id, customerId })));
    const sharedHome = await asApp("/api/app/home", { who: maria });
    check("the home screen's list of reminders, which an app of before plan 159 reads, does not carry it", JSON.stringify((sharedHome.json as AppHome).checkIns) === "[]", (sharedHome.json as AppHome).checkIns);
    check(
      "the list an app of today reads (part 3) carries it whole: its day, her words, and Sam and Tess by their marks and names",
      JSON.stringify((sharedHome.json as AppHome).reminders) === JSON.stringify([{ id: shared.id, day: today, text: recipe, people: [samBox, tessBox].map((one) => ({ key: one.key, name: one.name })).sort((a, b) => a.name.localeCompare(b.name)) }]) && sharedHome.text.split(recipe).length === 3,
      (sharedHome.json as AppHome).reminders,
    );
    const sharedList = await asApp("/api/app/contacts", { who: maria });
    check("nor do Sam's box and Tess's box in the list such an app reads: it could not show the words", JSON.stringify((sharedList.json as AppContacts).people.map((one) => one.checkIn?.set ?? null)) === "[null,null]" && !sharedList.text.includes(recipe), sharedList.text.slice(0, 300));
    check(
      'an app of today (part 3) is handed it for both boxes as "Reminder: …" with its number, never her words',
      JSON.stringify((sharedList.json as AppContacts).people.map((one) => one.checkIn?.any ?? null)) === JSON.stringify([shared.id, shared.id].map((id) => ({ id, words: CHECK_IN_WORDS.set(today) }))),
      (sharedList.json as AppContacts).people.map((one) => one.checkIn?.any),
    );
    // Sam opens his app while it exists.
    await home(sam);
    await list(sam);
    const sharedTold = await writeCheckInNotices(nine);
    const sharedNotice = (await noticesOf(maria.id)).find((row) => row.aboutId === shared.id);
    const sharedSent = await deliver();
    check(
      "it is told to her phone once, like any other, and what the phone is handed has none of her words and nobody's name",
      sharedTold === 1 && sharedNotice !== undefined && (await writeCheckInNotices(nine)) === 0 && sharedSent.length === 1 && sharedSent[0].to === address("maria") && sharedSent[0].body === "You have a reminder." && !JSON.stringify(sharedSent).includes(recipe) && !JSON.stringify(sharedSent).includes("Sam") && !JSON.stringify(sharedSent).includes("Tess"),
      { sharedTold, sharedSent },
    );
    const sharedTouch = await touch(maria, sharedNotice!.id, mariasPhone);
    check("touched: it has no one box to open, and leads to the home screen, where its row is (part 3)", sharedTouch.status === 200 && JSON.stringify(sharedTouch.json) === JSON.stringify({ screen: "home" }), sharedTouch.text);
    const sharedNotHis = await touch(sam, sharedNotice!.id, samsPhone);
    check("touched from Sam's sign-in: it leads nowhere", refusal(sharedNotHis) === "not_found", sharedNotHis.text);
    const samOff = await step(maria, samBox.key, "check-in-remove", { id: shared.id });
    check('"Remove" in Sam\'s box takes only Sam off it: it stays for Tess', samOff.status === 200 && saved(samOff) === null && (samOff.json as AppCheckInSaved).any === null && JSON.stringify(await peopleOn(shared.id)) === JSON.stringify([tess.id]) && (await rowsOf(maria.id)).length === 1, samOff.text);
    const samAgain = await step(maria, samBox.key, "check-in-remove", { id: shared.id });
    check("the same press again, from a screen that is out of date, changes nothing", samAgain.status === 200 && JSON.stringify(await peopleOn(shared.id)) === JSON.stringify([tess.id]), samAgain.text);
    const tessOff = await step(maria, tessBox.key, "check-in-remove", { id: shared.id });
    check('"Remove" in the box of the last person on it removes it', tessOff.status === 200 && saved(tessOff) === null && (await rowsOf(maria.id)).length === 0, tessOff.text);

    // ----------------------------------------------------------------------
    console.log("\n6. On her calendar in the apps (plans/159, part 3)");
    const reminder = (who: Person | null, name: string, body?: unknown) => asApp(`/api/app/reminders/${name}`, { who, body });
    const calendarOf = async (who: Person, day?: string) => ((await asApp(`/api/app/home${day ? `?day=${day}` : ""}`, { who })).json as AppHome).calendar;
    const inTwoDays = checkInToday(ZONE, new Date(now.getTime() + 2 * DAY));
    const empty = await calendarOf(maria);
    check('Maria, a host, can make a reminder on her calendar, and it holds none yet; Sam, who is no host, cannot', empty.remind === true && JSON.stringify(empty.reminders) === "[]" && (await calendarOf(sam)).remind === false, { remind: empty.remind, reminders: empty.reminders });
    const toAdd = await reminder(maria, "people");
    check(
      '"Add a person" hands her Sam and Tess, by their marks on her list and their names, and no account number',
      toAdd.status === 200 && JSON.stringify(((toAdd.json as AppReminderPeople).people ?? []).map((one) => [one.key, one.name]).sort()) === JSON.stringify([samBox, tessBox].map((one) => [one.key, one.name]).sort()) && !toAdd.text.includes(sam.id) && !toAdd.text.includes(tess.id),
      toAdd.text.slice(0, 300),
    );
    const samToAdd = await reminder(sam, "people");
    check("Sam is handed nobody to add", samToAdd.status === 200 && JSON.stringify(samToAdd.json) === JSON.stringify({ people: [] }), samToAdd.text);
    const dentist = `Call the dentist ${RUN}`;
    const kept = await reminder(maria, "add", { day: inTwoDays, text: `  ${recipe}  again `, people: [samBox.key, tessBox.key] });
    const keptRows = await rowsOf(maria.id);
    check(
      '"Save" with words and two people keeps one reminder for that day, her words tidied, about Sam and Tess',
      kept.status === 200 && JSON.stringify(kept.json) === JSON.stringify({ done: true }) && keptRows.length === 1 && keptRows[0].dueDay === inTwoDays && keptRows[0].text === `${recipe} again` && JSON.stringify(await peopleOn(keptRows[0].id)) === JSON.stringify([sam.id, tess.id].sort()),
      { reply: kept.text, rows: keptRows },
    );
    const withOne = await asApp("/api/app/home", { who: maria });
    const drawn = (withOne.json as AppHome).calendar.reminders ?? [];
    check(
      "her calendar is handed it whole on its day, with both people by their marks; it is no row on top yet, and no account number is in the answer",
      drawn.length === 1 && drawn[0].id === keptRows[0].id && drawn[0].day === inTwoDays && drawn[0].text === `${recipe} again` && JSON.stringify(drawn[0].people.map((one) => one.key).sort()) === JSON.stringify([samBox.key, tessBox.key].sort()) && JSON.stringify((withOne.json as AppHome).reminders) === "[]" && (withOne.json as AppHome).calendar.shown === true && !withOne.text.includes(sam.id) && !withOne.text.includes(tess.id),
      drawn,
    );
    const farAway = await calendarOf(maria, checkInToday(ZONE, new Date(now.getTime() + 60 * DAY)));
    check("days far from it are not handed it", JSON.stringify(farAway.reminders) === "[]", farAway.reminders);
    const wordsOnly = await reminder(maria, "add", { day: today, text: dentist, people: [] });
    const dueNow = (await home(maria)).reminders ?? [];
    check('words alone, for today: kept about nobody, and it is a row on top at once, which an app of before the plan is not handed', wordsOnly.status === 200 && dueNow.length === 1 && dueNow[0].text === dentist && dueNow[0].people.length === 0 && JSON.stringify((await home(maria)).checkIns) === "[]", dueNow);
    const said = (reply: Reply) => (reply.json as Refusal | null)?.error?.message ?? "";
    const refusals = [
      ["nothing written and nobody added", await reminder(maria, "add", { day: inTwoDays, text: "   ", people: [] }), CHECK_IN_WORDS.needsSomething],
      ["a day that has passed", await reminder(maria, "add", { day: checkInToday(ZONE, new Date(now.getTime() - 3 * DAY)), text: dentist, people: [] }), CHECK_IN_WORDS.notThisDay],
      ["a mark that is not on her list", await reminder(maria, "add", { day: inTwoDays, text: dentist, people: [samBox.key, "x".repeat(43)] }), REMINDER_REFUSALS.notAllowed],
      ["Sam, who is no host", await reminder(sam, "add", { day: inTwoDays, text: dentist, people: [] }), REMINDER_REFUSALS.hostsOnly],
    ] as const;
    for (const [what, reply, words] of refusals) check(`refused: ${what} ("${words}")`, refusal(reply) === "not_valid" && said(reply) === words, reply.text);
    const malformed = [await reminder(maria, "add", { day: inTwoDays, text: dentist, people: "Sam" }), await reminder(maria, "add", { day: inTwoDays, text: dentist }), await reminder(maria, "remove", { id: 7 }), await reminder(maria, "add", { day: "soon", text: dentist, people: [] })];
    check("refused: people that are no list of marks, a number that is no text, a day that is no day", malformed.every((reply) => refusal(reply) === "not_valid"), malformed.map(refusal));
    const otherSteps = [await reminder(maria, "edit", {}), await reminder(null, "add", { day: inTwoDays, text: dentist, people: [] }), await reminder(null, "people")];
    check("no other step exists, and nobody signed out gets anywhere", refusal(otherSteps[0]) === "not_found" && refusal(otherSteps[1]) === "not_signed_in" && refusal(otherSteps[2]) === "not_signed_in", otherSteps.map(refusal));
    check("none of the refusals kept anything: she has her two reminders", (await rowsOf(maria.id)).length === 2 && (await rowsOf(sam.id)).length === 0, (await rowsOf(maria.id)).length);
    const notHers = await reminder(sam, "remove", { id: keptRows[0].id });
    check('"Remove" from Sam\'s sign-in removes nothing, and says nothing about whose it is', notHers.status === 200 && JSON.stringify(notHers.json) === JSON.stringify({ done: true }) && (await rowsOf(maria.id)).length === 2, notHers.text);
    const takenAway = [await reminder(maria, "remove", { id: keptRows[0].id }), await reminder(maria, "remove", { id: keptRows[0].id }), await reminder(maria, "remove", { id: dueNow[0].id })];
    check('"Remove" on her calendar and "Done" on the row take each away whole, also for Sam and Tess; a second press changes nothing', takenAway.every((reply) => reply.status === 200) && (await rowsOf(maria.id)).length === 0 && (await db.select().from(schema.checkInPeople).where(eq(schema.checkInPeople.checkInId, keptRows[0].id))).length === 0, takenAway.map((reply) => reply.status));
    // The bell's kind is in both lists: an app of today draws the whole list, an app of before it the old one.
    samsId = await set(samBox.key, today);
    const both = await home(maria);
    check(
      "a reminder from the bell is in the new list (no words, Sam alone) and in the old one",
      JSON.stringify(both.reminders) === JSON.stringify([{ id: samsId, day: today, text: "", people: [{ key: samBox.key, name: samBox.name }] }]) && both.checkIns?.length === 1 && both.checkIns[0].id === samsId,
      both.reminders,
    );
    await reminder(maria, "remove", { id: samsId });
    check("and \"Done\" by the new step takes it away", (await rowsOf(maria.id)).length === 0);
    // Sam opens his app once more, after all of it.
    await home(sam);

    // ----------------------------------------------------------------------
    console.log("\n7. Nobody else, and nothing else");
    const samRead = answered.filter((one) => one.who === sam.id);
    check("nothing the door answered Sam contains a word of a reminder, or her words", samRead.length >= 5 && samRead.every((one) => !one.text.includes("Check in with") && !one.text.includes("Reminder:") && !one.text.includes('"set"') && !one.text.includes(recipe) && !one.text.includes(dentist) && !one.text.includes('"reminders":[{')), samRead.map((one) => one.path));
    const mariaRead = answered.filter((one) => one.who === maria.id);
    check("nothing the door answered Maria contains Sam's or Tess's account number", mariaRead.every((one) => !one.text.includes(sam.id) && !one.text.includes(tess.id)));
    const end = await queues();
    check("no email and no message \"From Connect\" was written for any of it", JSON.stringify(end) === JSON.stringify(before), { before, end });
  } finally {
    const ids = made.length ? made : ["-"];
    const quietly = (work: PromiseLike<unknown>) => Promise.resolve(work).then(() => undefined, (error: Error) => console.log(`  (clean-up: ${error.message.slice(0, 160)})`));
    await quietly(db.delete(notices).where(inArray(notices.userId, ids)));
    await quietly(db.delete(schema.appPhones).where(inArray(schema.appPhones.userId, ids)));
    // The people on a reminder go with it.
    await quietly(db.delete(checkIns).where(or(inArray(checkIns.hostId, ids), inArray(checkIns.customerId, ids), inArray(checkIns.id, db.select({ id: schema.checkInPeople.checkInId }).from(schema.checkInPeople).where(inArray(schema.checkInPeople.customerId, ids))))));
    await quietly(db.delete(schema.blocks).where(or(inArray(schema.blocks.blockerId, ids), inArray(schema.blocks.blockedId, ids))));
    await quietly(db.delete(schema.bookings).where(or(inArray(schema.bookings.hostId, ids), inArray(schema.bookings.customerId, ids))));
    if (callIds.length) await quietly(db.delete(schema.attendanceEvents).where(inArray(schema.attendanceEvents.callId, callIds)));
    if (callIds.length) await quietly(db.delete(schema.calls).where(inArray(schema.calls.id, callIds)));
    await quietly(db.delete(schema.hostSettings).where(inArray(schema.hostSettings.userId, ids)));
    await quietly(db.delete(schema.hostProfiles).where(inArray(schema.hostProfiles.userId, ids)));
    await quietly(db.delete(schema.emailOutbox).where(like(schema.emailOutbox.to, `appcheckin-${RUN}-%`)));
    await quietly(removeTestsOf(ids));
    await quietly(db.delete(schema.user).where(inArray(schema.user.id, ids)));
    await quietly(db.delete(schema.rateLimit));
  }

  console.log(failures === 0 ? "\nAll checks passed." : `\n${failures} check(s) FAILED.`);
  process.exit(failures === 0 ? 0 : 1);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
