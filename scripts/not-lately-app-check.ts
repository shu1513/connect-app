/**
 * Testing tool: the row "Haven't called lately" in the phone apps (plans/158-check-in.md, part 4). It checks that
 *
 *   - the app's home answer carries the row for a host: the title and up to three people in the row's order, each
 *     by the mark her People list names them by, with "Last call …" and the words a screen reader hears; never an
 *     account number;
 *   - a customer's home answer has no row, and nobody's has while the apps' messages are switched off;
 *   - a person's mark opens her conversation with him through the app's own address;
 *   - "×" (POST /api/app/contacts/[key]/not-lately-hide) takes him off and the next person moves up; it is
 *     refused for a mark that is not one of hers, for someone else using her mark, and when signed out;
 *   - none of it writes an email or a message.
 *
 * It makes its own people (two sign up for real, the app's way; the rest are written straight to the database),
 * needs no Stripe, and removes what it made. It empties the attempt limits (it signs people up), so it only runs
 * against a database made for checking (its name must end in "_check"), never the one other work shares.
 *
 * Usage: DATABASE_URL=…/something_check npx tsx scripts/not-lately-app-check.ts [--app=http://localhost:3000]
 */
import { config } from "dotenv";
config({ path: ".env.local", quiet: true });

import { randomBytes, randomUUID } from "node:crypto";
import http from "node:http";
import { and, count as rows, desc, eq, inArray, like, or, sql } from "drizzle-orm";
import { APP_ORIGIN } from "../src/lib/auth-rules";
import { APP_HEADER, SIGN_IN_HEADER } from "../src/lib/app-door/rules";
import type { AppContacts, AppConversationOpened, AppHome, AppNotLatelyHidden, Refusal } from "../src/lib/app-door/types";
import { checkInToday } from "../src/lib/home/check-in";
import { FOLLOW_UP_WORDS } from "../src/lib/home/follow-up";
import { RHYTHM } from "../src/lib/people/rhythm";
import { NOT_LATELY_WORDS } from "../src/lib/home/not-lately";
import { TERMS_VERSION } from "../src/lib/terms";
import { requireLocalDatabase } from "./local-only";

const BASE = process.argv.find((arg) => arg.startsWith("--app="))?.slice("--app=".length).replace(/\/$/, "") ?? "http://localhost:3000";
const RUN = randomUUID().slice(0, 8);
const MINUTE = 60_000;
const DAY = 24 * 60 * MINUTE;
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

  const { setSwitches, switches } = await import("../src/lib/safety/switches");
  const { removeTestsOf } = await import("../src/lib/connection/tests");
  const hidden = schema.notLatelyHidden;
  const now = new Date();
  const made: string[] = [];
  const callIds: string[] = [];
  const switchesBefore = await switches();

  try {
    await db.delete(schema.rateLimit);
    await setSwitches({ appConversations: true, conversationsOff: false });
    type Person = { id: string; name: string; email: string; jar: Jar };
    /** Signs up the app's way, confirms the email in a browser, finishes "18 and terms" (pretended), and signs in the app's way. */
    const newPerson = async (name: string): Promise<Person> => {
      const person = { id: "", name: `${name} Applately ${RUN}`, email: `applately-${RUN}-${name.toLowerCase()}@example.test`, jar: new Map() as Jar };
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
      const id = `anl-${RUN}-${name.toLowerCase()}`;
      await db.insert(schema.user).values({ id, name: `${name} Applately ${RUN}`, email: `applately-${RUN}-${name.toLowerCase()}@example.test`, emailVerified: true, adultConfirmedAt: now, termsAcceptedAt: now, termsVersion: TERMS_VERSION, timeZone: ZONE });
      made.push(id);
      return { id, name: `${name} Applately ${RUN}` };
    };
    // A host with a real price: no call is ever free (the founder).
    const asHost = async (userId: string, name: string) => {
      await db.insert(schema.hostProfiles).values({ userId, handle: `anl${RUN}${name}`, handleKey: `anl${RUN}${name}`, displayName: `${name} Display`, pricePer15Cents: 2000, status: "approved", usConfirmedAt: now });
      await db.insert(schema.hostSettings).values({ userId, payoutsReady: true }).onConflictDoNothing();
    };
    /** A call of 30 minutes that took place so many days ago, with the request it came from: the two have talked. */
    const called = async (hostId: string, customerId: string, daysAgo: number) => {
      const startsAt = new Date(Math.floor((now.getTime() - daysAgo * DAY) / 1000) * 1000);
      const endsAt = new Date(startsAt.getTime() + 30 * MINUTE);
      const [row] = await db.insert(schema.calls).values({ hostId, customerId, startsAt, endsAt, roomName: `applately-${randomUUID()}` }).returning();
      callIds.push(row.id);
      await db.insert(schema.bookings).values({ hostId, customerId, startsAt, endsAt, lengthMinutes: 30, breakMinutes: 5, pricePer15Cents: 2000, totalCents: 4000, freeCancelMinutes: 0, stage: "accepted", requestKey: randomUUID(), requestedAt: startsAt, respondBy: startsAt, callId: row.id });
      await db.insert(schema.attendanceEvents).values([hostId, customerId].map((id) => ({ provider: "applately", providerEventId: randomUUID(), callId: row.id, type: "participant_joined", participantIdentity: id, providerTime: startsAt, payload: "{}" })));
    };
    const maria = await newPerson("Maria");
    const cal = await newPerson("Cal");
    const [ann, eve, fay, nora] = [await person("Ann"), await person("Eve"), await person("Fay"), await person("Nora")];
    await asHost(maria.id, "maria");
    await asHost(nora.id, "nora");
    // Cal: weekly, the last 28 days ago. Eve: two calls, the last 70 days ago. Ann: one call, 50 days ago. Fay: one, 60 days ago.
    for (const daysAgo of [49, 42, 35, 28]) await called(maria.id, cal.id, daysAgo);
    for (const daysAgo of [80, 70]) await called(maria.id, eve.id, daysAgo);
    await called(maria.id, ann.id, 50);
    await called(maria.id, fay.id, 60);
    // Nora hosted Maria once, long ago: Nora is on Maria's People list, and was never her customer.
    await called(nora.id, maria.id, 90);

    const queues = async () => ({
      emails: (await db.select({ n: rows() }).from(schema.emailOutbox).where(and(like(schema.emailOutbox.to, `applately-${RUN}-%`), sql`${schema.emailOutbox.subject} not like '%Confirm your email%'`)))[0].n,
      messages: (await db.select({ n: rows() }).from(schema.messages).where(inArray(schema.messages.userId, made)))[0].n,
    });
    const before = await queues();
    const today = checkInToday(ZONE, now);
    const list = async (who: Person) => (await asApp("/api/app/contacts", { who })).json as AppContacts;
    const home = async (who: Person) => (await asApp("/api/app/home", { who })).json as AppHome;
    const hide = (who: Person | null, key: string) => asApp(`/api/app/contacts/${key}/not-lately-hide`, { who, body: {} });
    const names = (answer: AppHome) => (answer.lately?.people ?? []).map((one) => one.name);

    // ----------------------------------------------------------------------
    console.log("\n1. The row in the app's home answer");
    const people = (await list(maria)).people;
    const keyOf = (name: string) => people.find((one) => one.name === name)?.key ?? "";
    const first = await home(maria);
    check("a host's home answer has the row: its title, the word \"Message\" for the small button, and three people in the row's order", first.lately?.title === NOT_LATELY_WORDS.title && first.lately?.button === "Message" && JSON.stringify(names(first)) === JSON.stringify([cal.name, eve.name, ann.name]), first.lately);
    check('and for an app that knows it, the two rows as ONE box (the founder, 23 December 2026): the title "Follow up" and what its "i" says, also when only people of "Haven\'t seen lately" are on it', first.followUpRow?.title === FOLLOW_UP_WORDS.title && first.followUpRow?.about.label === FOLLOW_UP_WORDS.aboutLabel && first.followUpRow?.about.lead === FOLLOW_UP_WORDS.aboutLead && JSON.stringify(first.followUpRow?.about.lines) === JSON.stringify(FOLLOW_UP_WORDS.about(RHYTHM.fallbackDays)), first.followUpRow);
    const calRow = first.lately?.people[0];
    const lastWords = (daysAgo: number) => NOT_LATELY_WORDS.last(checkInToday(ZONE, new Date(now.getTime() - daysAgo * DAY)), today);
    check(
      "each person: exactly the mark her People list names them by, the name, no photo, \"Last call …\" and the two things a screen reader hears",
      Boolean(calRow) && Object.keys(calRow!).sort().join(",") === "hide,key,label,last,name,photoId,says" && calRow!.key === keyOf(cal.name) && calRow!.key.length >= 20 && calRow!.photoId === null && calRow!.last === lastWords(28) && calRow!.says === NOT_LATELY_WORDS.message(cal.name) && calRow!.hide === NOT_LATELY_WORDS.hide(cal.name),
      calRow,
    );
    const calHome = await home(cal);
    check("a customer's home answer has no row, and no box for the two", calHome.lately === null && calHome.followUpRow === null, calHome.lately);
    await setSwitches({ appConversations: false });
    const off = await home(maria);
    await setSwitches({ appConversations: true });
    check("while the apps' messages are switched off, nobody's has (a touch would open a conversation)", off.lately === null && off.followUpRow === null && (await home(maria)).lately !== null && (await home(maria)).followUpRow !== null, off);

    // ----------------------------------------------------------------------
    console.log("\n2. A touch on a person, and the cross");
    const opened = await asApp("/api/app/conversations", { who: maria, body: { contact: keyOf(eve.name) } });
    const [conversation] = await db.select().from(schema.conversations).where(and(eq(schema.conversations.hostId, maria.id), eq(schema.conversations.customerId, eve.id)));
    check("a person's mark opens her conversation with him, with nothing written in it", opened.status === 200 && (opened.json as AppConversationOpened).id === conversation?.id && conversation?.lastNumber === 0, opened.text);
    check("he stays on the row: nothing was written", JSON.stringify(names(await home(maria))) === JSON.stringify([cal.name, eve.name, ann.name]));

    const pressed = await hide(maria, keyOf(cal.name));
    const afterHide = await home(maria);
    check('"×": he is taken off, the next person moves up, and one row is stored', pressed.status === 200 && (pressed.json as AppNotLatelyHidden).hidden === true && JSON.stringify(names(afterHide)) === JSON.stringify([eve.name, ann.name, fay.name]) && (await db.select().from(hidden).where(eq(hidden.hostId, maria.id))).length === 1, pressed.text);
    const stored = () => db.select().from(hidden).where(inArray(hidden.hostId, made));
    // (Someone who was her host is on her list by the name of her page.)
    const noraKey = people.find((one) => one.page?.handle === `anl${RUN}nora`)?.key ?? "";
    const wasHost = await hide(maria, noraKey);
    check("for someone who was only ever her host: refused as not found, nothing stored", noraKey.length >= 20 && wasHost.status === 404 && refusal(wasHost) === "not_found" && (await stored()).length === 1, wasHost.text);
    const nonsense = await hide(maria, "x".repeat(43));
    check("for a mark that is not one of hers: refused as not found", nonsense.status === 404 && refusal(nonsense) === "not_found", nonsense.text);
    const borrowed = await hide(cal, keyOf(eve.name));
    check("someone else using her mark: refused as not found, nothing stored", borrowed.status === 404 && refusal(borrowed) === "not_found" && (await stored()).length === 1, borrowed.text);
    const signedOut = await hide(null, keyOf(eve.name));
    check("signed out: refused, nothing stored", signedOut.status === 401 && (await stored()).length === 1, signedOut.status);

    // ----------------------------------------------------------------------
    console.log('\n2b. The row "Follow up" (plans/168-follow-up.md)');
    check("with nobody a day or more after a first call, the answer has no such row", (await home(maria)).followUp === null);
    // Gil's first call with her was 2 days ago, Hal's 3 days ago.
    const [gil, hal] = [await person("Gil"), await person("Hal")];
    await called(maria.id, gil.id, 2);
    await called(maria.id, hal.id, 3);
    const withFollowUp = await home(maria);
    const gilRow = withFollowUp.followUp?.people[0];
    const gilKey = (await list(maria)).people.find((one) => one.name === gil.name)?.key ?? "";
    check('a host\'s home answer has the row: "Follow up", "Message", and the two people, the newest call first', withFollowUp.followUp?.title === FOLLOW_UP_WORDS.title && withFollowUp.followUp?.button === "Message" && JSON.stringify(withFollowUp.followUp?.people.map((one) => one.name)) === JSON.stringify([gil.name, hal.name]), withFollowUp.followUp);
    check(
      'each person: exactly the mark her People list names them by, the name, no photo, "First call …" and the two things a screen reader hears',
      Boolean(gilRow) && Object.keys(gilRow!).sort().join(",") === "hide,key,label,last,name,photoId,says" && gilRow!.hide === FOLLOW_UP_WORDS.hide(gil.name) && gilRow!.key === gilKey && gilKey.length >= 20 && gilRow!.photoId === null && gilRow!.last === FOLLOW_UP_WORDS.first(checkInToday(ZONE, new Date(now.getTime() - 2 * DAY)), today) && gilRow!.says === FOLLOW_UP_WORDS.message(gil.name),
      gilRow,
    );
    check('"Haven\'t called lately" is as it was', JSON.stringify(names(withFollowUp)) === JSON.stringify(names(afterHide)), names(withFollowUp));
    const oneBox = JSON.stringify({ title: FOLLOW_UP_WORDS.title, about: { label: FOLLOW_UP_WORDS.aboutLabel, lead: FOLLOW_UP_WORDS.aboutLead, lines: FOLLOW_UP_WORDS.about(RHYTHM.fallbackDays) } });
    check("with people on both rows the one box is sent too, the same title and \"i\"; the two lists come as before, for an app from before it", JSON.stringify(withFollowUp.followUpRow) === oneBox && withFollowUp.followUp !== null && withFollowUp.lately !== null, withFollowUp.followUpRow);
    check("a customer's home answer has no such row", (await home(cal)).followUp === null);
    await setSwitches({ appConversations: false });
    const followUpOff = await home(maria);
    await setSwitches({ appConversations: true });
    check("while the apps' messages are switched off, nobody's has, and the one box is not sent either", followUpOff.followUp === null && followUpOff.lately === null && followUpOff.followUpRow === null, followUpOff.followUpRow);
    const gilOpened = await asApp("/api/app/conversations", { who: maria, body: { contact: gilKey } });
    const [gilTalk] = await db.select().from(schema.conversations).where(and(eq(schema.conversations.hostId, maria.id), eq(schema.conversations.customerId, gil.id)));
    check("a person's mark opens her conversation with him; he stays on the row until she writes", gilOpened.status === 200 && Boolean(gilTalk) && (await home(maria)).followUp?.people.length === 2, gilOpened.text);
    // As if she had written to him there.
    if (gilTalk) await db.update(schema.conversations).set({ lastNumber: 1, lastMessageAt: new Date(), hostLastWroteAt: new Date() }).where(eq(schema.conversations.id, gilTalk.id));
    const afterWriting = await home(maria);
    check("when she has written to him, only the other is left", JSON.stringify(afterWriting.followUp?.people.map((one) => one.name)) === JSON.stringify([hal.name]), afterWriting.followUp);
    const halKey = afterWriting.followUp?.people[0]?.key ?? "";
    const borrowedFollowUp = await asApp(`/api/app/contacts/${halKey}/follow-up-hide`, { who: cal, body: {} });
    const followUpStored = () => db.select().from(schema.followUpHidden).where(inArray(schema.followUpHidden.hostId, made));
    check('"×" there by someone else using her mark: refused as not found, nothing stored', borrowedFollowUp.status === 404 && refusal(borrowedFollowUp) === "not_found" && (await followUpStored()).length === 0, borrowedFollowUp.text);
    const halHidden = await asApp(`/api/app/contacts/${halKey}/follow-up-hide`, { who: maria, body: {} });
    const afterFollowUpHide = await home(maria);
    check('"×" there: he is taken off, one row is stored, the row is gone with nobody left, and the other row\'s "×" stored nothing more', halHidden.status === 200 && (halHidden.json as AppNotLatelyHidden).hidden === true && afterFollowUpHide.followUp === null && (await followUpStored()).length === 1 && (await stored()).length === 1, halHidden.text);

    // ----------------------------------------------------------------------
    console.log("\n3. Nobody else, and nothing else");
    const mariaRead = answered.filter((one) => one.who === maria.id);
    check("nothing the door answered Maria contains a customer's account number", mariaRead.length >= 5 && mariaRead.every((one) => [cal.id, eve.id, ann.id, fay.id, gil.id, hal.id].every((id) => !one.text.includes(id))));
    const calRead = answered.filter((one) => one.who === cal.id);
    check("nothing the door answered Cal says he was on a row or taken off one", calRead.length >= 1 && calRead.every((one) => !one.text.includes(NOT_LATELY_WORDS.title) && !one.text.includes("Last call") && !one.text.includes(FOLLOW_UP_WORDS.title) && !one.text.includes("First call")), calRead.map((one) => one.path));
    const end = await queues();
    check("no email and no message was written for any of it", JSON.stringify(end) === JSON.stringify(before), { before, end });
  } finally {
    // A clean-up step that fails is a failure of the run: what it left behind would be met by the next one.
    const quietly = (work: PromiseLike<unknown>) =>
      Promise.resolve(work).then(
        () => undefined,
        (error: Error) => {
          failures++;
          console.log(`  (clean-up FAILED: ${error.message.slice(0, 160)})`);
        },
      );
    // Someone who signed up and then met an error before being noted is found by this run's email addresses.
    const signedUp = await db.select({ id: schema.user.id }).from(schema.user).where(like(schema.user.email, `applately-${RUN}-%`)).catch(() => []);
    const all = [...new Set([...made, ...signedUp.map((one) => one.id)])];
    const ids = all.length ? all : ["-"];
    await quietly(setSwitches({ appConversations: switchesBefore.appConversations, conversationsOff: switchesBefore.conversationsOff }));
    await quietly(db.delete(hidden).where(or(inArray(hidden.hostId, ids), inArray(hidden.customerId, ids))));
    await quietly(db.delete(schema.followUpHidden).where(or(inArray(schema.followUpHidden.hostId, ids), inArray(schema.followUpHidden.customerId, ids))));
    await quietly(db.delete(schema.conversations).where(or(inArray(schema.conversations.hostId, ids), inArray(schema.conversations.customerId, ids))));
    await quietly(db.delete(schema.bookings).where(or(inArray(schema.bookings.hostId, ids), inArray(schema.bookings.customerId, ids))));
    if (callIds.length) await quietly(db.delete(schema.attendanceEvents).where(inArray(schema.attendanceEvents.callId, callIds)));
    if (callIds.length) await quietly(db.delete(schema.calls).where(inArray(schema.calls.id, callIds)));
    await quietly(db.delete(schema.hostSettings).where(inArray(schema.hostSettings.userId, ids)));
    await quietly(db.delete(schema.hostProfiles).where(inArray(schema.hostProfiles.userId, ids)));
    await quietly(db.delete(schema.emailOutbox).where(like(schema.emailOutbox.to, `applately-${RUN}-%`)));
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
