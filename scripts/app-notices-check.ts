/**
 * Testing tool: notifications for phones (plans/45-phone-apps/12-notifications.md), the base and
 * the one kind built first, "someone is asking for a call now". It asks the app running on this
 * computer the way the phone app does (registering a phone, ending it, a touched notification),
 * and plays the helper's sending loop itself, against a stand-in for the outside service: nothing
 * leaves this computer, and no real phone is involved.
 *
 * It checks: who may register and how a registration is tied to its sign-in; another person
 * signing in on the same phone; an instant request writing two alerts for each of the host's
 * phones and none for anyone else; what is handed to the service (the fixed words, nothing of the
 * event); each look before sending (answered, switched off, the sign-in gone, past its time, the
 * apps' switch, the phone ended); the service's answers (taken, a dead address, another refusal,
 * busy, and its later word on each); and where a touched notification leads, and for whom.
 * Its last part is the alert about a new message from a host or a customer
 * (plans/45-phone-apps/17b-messages-between-two-people.md): one row for each saved message and
 * phone, only the newest handed over, each look before sending, and what a touch opens.
 *
 * It empties the table of attempt limits and rewrites the founder's switches as it goes, so it
 * only runs against a database made for checking (its name must end in "_check"). It removes what
 * it made, and puts the switches back. It cannot cover: a notification that really arrives, a
 * locked screen, the sound.
 *
 * Usage: DATABASE_URL=…/something_check npx tsx scripts/app-notices-check.ts [--app=http://localhost:3000]
 */
import { config } from "dotenv";
config({ path: ".env.local", quiet: true });

import { randomBytes, randomUUID } from "node:crypto";
import http from "node:http";
import { and, desc, eq, inArray, isNotNull, like, or, sql } from "drizzle-orm";
import { APP_ORIGIN } from "../src/lib/auth-rules";
import { APP_HEADER, SIGN_IN_HEADER } from "../src/lib/app-door/rules";
import type { AppNoticeOpened, AppPhoneRegistered, AppStart, Refusal } from "../src/lib/app-door/types";
import { TERMS_VERSION } from "../src/lib/terms";
import { requireLocalDatabase } from "./local-only";
import { APP_NAME } from "../src/lib/home/app-name";

const BASE = process.argv.find((arg) => arg.startsWith("--app="))?.slice("--app=".length).replace(/\/$/, "") ?? "http://localhost:3000";
const RUN = randomUUID().slice(0, 8);
const MINUTE = 60_000;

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
/** Everything the door answered with a yes in this run, to be read at the end for words the apps must not have. */
const answered: Array<{ path: string; text: string }> = [];
/** A request the way the phone app sends it: to the door with its sign-in in the app's own header, to the login tool as the kit does. */
async function asApp(path: string, options: { body?: unknown; jar?: Jar } = {}): Promise<Reply> {
  const kept = options.jar?.size ? asCookie(options.jar) : null;
  const headers: Record<string, string> = { [APP_HEADER]: "android 1.0.0" };
  if (path.startsWith("/api/app/")) {
    if (kept) headers[SIGN_IN_HEADER] = kept;
  } else {
    headers["expo-origin"] = APP_ORIGIN;
    if (kept) headers.cookie = kept;
  }
  const reply = await plain(path, { ...options, headers });
  if (path.startsWith("/api/app/") && reply.status === 200) answered.push({ path, text: reply.text });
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
const keys = (value: unknown) => Object.keys((value ?? {}) as object).sort().join(",");
const isUuid = (value: unknown) => typeof value === "string" && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(value);

async function main() {
  requireLocalDatabase();
  if (!process.env.STRIPE_SECRET_KEY?.startsWith("sk_test_")) throw new Error("This script only runs with a Stripe test key.");
  const setting = new URL(process.env.DATABASE_URL ?? "");
  for (const override of ["database", "dbname", "host", "hostaddr", "port", "service"]) {
    if (setting.searchParams.has(override)) throw new Error(`DATABASE_URL must name its database in the address itself, not with "?${override}=".`);
  }
  const { db, schema } = await import("../src/db");
  const [{ name: database }] = (await db.execute(sql`select current_database() as name`)) as unknown as { name: string }[];
  if (!database.endsWith("_check")) throw new Error(`This script empties the attempt limits and rewrites the switches, so it only runs against a database made for checking (a name ending in "_check"), not "${database}".`);
  const up = await asBrowser("/login").catch(() => null);
  if (!up || up.status !== 200) throw new Error(`The app is not running at ${BASE}. Start it first.`);
  const { stripe } = await import("../src/lib/payments/stripe");
  await db.delete(schema.rateLimit);

  const B = await import("../src/lib/booking/bookings");
  const N = await import("../src/lib/booking/now");
  const { setSwitches } = await import("../src/lib/safety/switches");
  // The founder's switches exactly as they were, to put back at the end.
  const [saved] = (await db.execute(sql`select row_to_json(s)::text as row from site_switches s where id = 1`)) as unknown as { row: string }[];
  async function restoreSwitches() {
    await db.transaction(async (tx) => {
      await tx.delete(schema.siteSwitches).where(eq(schema.siteSwitches.id, 1));
      if (saved) await tx.execute(sql`insert into site_switches select * from json_populate_record(null::site_switches, ${saved.row}::json)`);
    });
  }

  // Is the app that is running at BASE really working on this same database? A wrong port would otherwise let
  // this script make accounts in one database and clean up in another. A switch is turned here, the app is asked
  // whether it sees it, and the switch is put back. Nobody is signed up before this has passed.
  {
    let sees = false;
    try {
      await setSwitches({ appOldestVersion: "9000.0.0" });
      const high = await asApp("/api/app/start");
      await setSwitches({ appOldestVersion: "" });
      const none = await asApp("/api/app/start");
      sees = high.status === 200 && none.status === 200 && (high.json as AppStart | null)?.updateNeeded === true && (none.json as AppStart | null)?.updateNeeded === false;
  
  } finally {
      await restoreSwitches();
    }
    if (!sees) throw new Error(`The app at ${BASE} does not see changes made in the database "${database}". It is running against another database; nothing was changed there.`);
  }

  const now = new Date();
  const made: string[] = [];
  /** Signs up the app's way, confirms the email in a browser, finishes "18 and terms" (pretended), and signs in the app's way. */
  async function newPerson(name: string) {
    const person = { name: `Noticer ${name} ${RUN}`, email: `appnotice-${RUN}-${name}@example.test`, password: randomBytes(12).toString("base64url"), jar: new Map() as Jar };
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
  /** Marks someone as having passed the identity check (pretended: no check at Stripe stands behind it). */
  const passId = (userId: string) => db.insert(schema.identityChecks).values({ userId, stripeSessionId: `vs_check_${RUN}_${randomUUID().slice(0, 8)}`, status: "verified", adult: true, checkedAt: now });
  /** A person who never signs in here, written straight to the database, with a passed identity check (pretended). */
  async function person(name: string) {
    const id = `nt-${RUN}-${name}`;
    const email = `appnotice-${RUN}-${name}@example.test`;
    await db.insert(schema.user).values({ id, name: `Person ${name} ${RUN}`, email, emailVerified: true, adultConfirmedAt: now, termsAcceptedAt: now, termsVersion: TERMS_VERSION, timeZone: "America/Chicago" });
    await passId(id);
    made.push(id);
    return { id, name: `Person ${name} ${RUN}`, email };
  }
  /**
   * Makes someone a host with a page open to everyone and a calendar open all week. A host who charges is marked
   * as able to be paid straight in the database (this check never pays anyone and holds nothing).
   */
  async function asHost<T extends { id: string }>(who: T, name: string, displayName: string, price = 0) {
    const handle = `nt${RUN}${name}`.toLowerCase();
    await db.insert(schema.hostProfiles).values({ userId: who.id, handle, handleKey: handle, displayName, pricePer15Cents: price, status: "approved", usConfirmedAt: now });
    // A host needs a passed ID check to accept a call or use "Available now", a membership, a kept time or a project (plans/82): pretended here.
    await db.insert(schema.identityChecks).values({ userId: who.id, stripeSessionId: `vs_host_${who.id}`, status: "verified", adult: true, verifiedName: "Check Host", checkedAt: new Date() });
    await db.insert(schema.hostCalendars).values({ userId: who.id, timeZone: "America/Chicago", lengths: "15,30", noticeHours: 24, noticeMinutes: 1440, horizonWeeks: 2, breakMinutes: 5 });
    await db.insert(schema.weeklyHours).values([1, 2, 3, 4, 5, 6, 7].map((weekday) => ({ hostId: who.id, weekday, startMinute: 0, endMinute: 1440 })));
    await db.insert(schema.hostSettings).values({ userId: who.id, payoutsReady: price > 0 });
    return { ...who, handle, displayName };
  }
  /** Pretends the last sign of life of this host's period was so many seconds ago. */
  const seenAgo = async (hostId: string, seconds: number) => {
    const at = new Date(Date.now() - seconds * 1000);
    await db.update(schema.hostCalendars).set({ availableSeenAt: at }).where(eq(schema.hostCalendars.userId, hostId));
    return at;
  };
  /**
   * Hosts whose place is "still here" while the cases run: an open app or page says so every few seconds, and this
   * script takes longer than the server's 15 seconds. For them the sign of life is written every 2 seconds, only
   * onto a period that is on. (The cases about the sign of life itself, and about silence, do not use this.)
   */
  const staying = new Set<string>();
  let beat: Promise<unknown> = Promise.resolve();
  const beating = setInterval(() => {
    if (staying.size === 0) return;
    beat = db
      .update(schema.hostCalendars)
      .set({ availableSeenAt: new Date() })
      .where(and(inArray(schema.hostCalendars.userId, [...staying]), isNotNull(schema.hostCalendars.availableUntil)))
      .catch(() => undefined);
  }, 2000);
  /** Stops writing a host's sign of life, and waits for one that is being written. */
  const stopStaying = async (hostId: string) => {
    staying.delete(hostId);
    await beat;
  };
  /** Switches a host off and ends whatever waits for her, by the website's own function, so the next case starts clean. */
  const offClean = (hostId: string) => N.setAvailableNow({ hostId, on: false, now: new Date() });

  // The names the two phones and the browser tab made up for themselves, as the app and the page send them.

  const P = await import("../src/lib/notifications/phone-notices");
  const R = await import("../src/lib/notifications/reminders");
  const { runBookingJobs } = await import("../src/lib/booking/jobs");
  const RE = await import("../src/lib/refunds/emails");
  const ME = await import("../src/lib/membership/emails");
  type MembershipMonth = import("../src/db/schema").MembershipMonth;
  const { ServiceBusy } = await import("../src/lib/notifications/expo");
  type Outgoing = import("../src/lib/notifications/expo").Outgoing;
  type Taken = import("../src/lib/notifications/expo").Taken;
  type Receipt = import("../src/lib/notifications/expo").Receipt;
  const phones = schema.appPhones;
  const notices = schema.phoneNotices;

  /** The stand-in for the outside service: it takes what it is handed and remembers it; a case can make it answer otherwise. */
  const handed: Outgoing[] = [];
  let answerWith: ((message: Outgoing, index: number) => Taken) | "busy" | null = null;
  const said = new Map<string, Receipt>();
  let ticket = 0;
  const standIn = {
    async send(messages: Outgoing[]): Promise<Taken[]> {
      if (answerWith === "busy") throw new ServiceBusy("the stand-in is busy");
      handed.push(...messages);
      const how = answerWith;
      return messages.map((message, index) => (how ? how(message, index) : { kind: "taken", ticketId: `ticket-${RUN}-${++ticket}` }));
    },
    async receipts(ids: string[]): Promise<Map<string, Receipt>> {
      return new Map(ids.flatMap((id) => (said.has(id) ? [[id, said.get(id)!] as const] : [])));
    },
  };
  const deliver = async () => {
    handed.length = 0;
    // Only this run's own people: another run's rows, or anything else that waits in this database, is not touched.
    const taken = await P.deliverPhoneNotices(new Date(), standIn, { userIds: made });
    return { taken, handed: [...handed] };
  };

  const address = (name: string) => `ExponentPushToken[made-up-${RUN}-${name}]`;
  const register = (jar: Jar | undefined, body: Record<string, unknown>) => asApp("/api/app/phones", { jar, body });
  const registered = async (jar: Jar, name: string) => {
    const reply = await register(jar, { address: address(name), platform: "android" });
    if (reply.status !== 200) throw new Error(`Could not register the phone "${name}": ${refusal(reply)}`);
    return (reply.json as AppPhoneRegistered).phone;
  };
  const phoneOf = async (id: string) => (await db.select().from(phones).where(eq(phones.id, id)))[0];
  const noticesFor = (bookingId: string) => db.select().from(notices).where(eq(notices.aboutId, bookingId)).orderBy(notices.alert);
  const noticeOf = async (id: string) => (await db.select().from(notices).where(eq(notices.id, id)))[0];
  /** Makes every waiting alert of a request due now (the second one is written for a minute on). */
  const dueNow = (bookingId: string) => db.update(notices).set({ notBefore: new Date(Date.now() - 1000), nextAttemptAt: new Date(Date.now() - 1000) }).where(and(eq(notices.aboutId, bookingId), eq(notices.status, "queued")));
  const touch = (jar: Jar | undefined, notice: unknown, phone?: unknown) => asApp("/api/app/phones/notice", { jar, body: { notice, phone } });
  /** Every one of at least `least` rows has this state: a check on "all of them" must not pass on none. */
  const allAre = (rows: { status: string }[], status: string, least = 2) => rows.length >= least && rows.every((row) => row.status === status);
  const on = async (host: { id: string }, place: string) => {
    await N.setAvailableNow({ hostId: host.id, on: true, now: new Date(), place: `app:${place}` });
    staying.add(host.id);
  };
  const ask = async (customer: { id: string; name: string; email: string }, hostId: string) => (await B.askNow({ customer, hostId, lengthMinutes: 15, requestKey: randomUUID(), agreedToCardTerms: true, seen: { pricePer15Cents: 0 }, now: new Date() })).booking;

  try {
    const hana = await asHost(await newPerson("hana"), "hana", `Hana Notice ${RUN}`);
    const other = await asHost(await newPerson("other"), "other", `Other Notice ${RUN}`);
    const cust = await newPerson("cust");
    await passId(cust.id);
    // (Each asks once: a customer she declined cannot ask her again for a quarter of an hour.)
    const [ann, ben, cy, dee, eve, fay, gus, hal, ivy, jon, kai] = await Promise.all(["ann", "ben", "cy", "dee", "eve", "fay", "gus", "hal", "ivy", "jon", "kai"].map((name) => person(name)));
    // A second customer with the app, for the call that is booked and reminded of at the end.
    const lee = await newPerson("lee");
    await passId(lee.id);
    const PLACE = `phone-one-${RUN}`;
    await setSwitches({ appAvailableNow: true, requestsOff: false });

    // ----------------------------------------------------------------------
    console.log("\n1. Registering a phone, and whose it is");
    const hanasPhone = await registered(hana.jar, "hana");
    {
      const nobody = await register(undefined, { address: address("nobody"), platform: "ios" });
      const badAddress = await register(hana.jar, { address: "not-an-address", platform: "ios" });
      const badPlatform = await register(hana.jar, { address: address("hana"), platform: "windows" });
      check("someone who is not signed in, an address that is none, and a kind of phone that is none: refused, nothing written", nobody.status !== 200 && refusal(badAddress) === "not_valid" && refusal(badPlatform) === "not_valid" && (await db.select().from(phones).where(eq(phones.address, address("nobody")))).length === 0, `${refusal(nobody)} / ${refusal(badAddress)} / ${refusal(badPlatform)}`);
      const row = await phoneOf(hanasPhone);
      const [signIn] = await db.select().from(schema.session).where(eq(schema.session.id, row.sessionId));
      // The sign-in her app holds, as the login tool names it in its cookie (the part before the signature).
      const signInOfJar = decodeURIComponent([...hana.jar.entries()].find(([name]) => name.includes("session_token"))?.[1] ?? "").split(".")[0];
      check("a registration is the signed-in person's, in the very sign-in the request came with", isUuid(hanasPhone) && row.userId === hana.id && row.platform === "android" && row.endedAt === null && signIn?.userId === hana.id && signInOfJar !== "" && signIn.token === signInOfJar, [...hana.jar.keys()].join(","));
      const again = await registered(hana.jar, "hana");
      check("the same phone in the same sign-in registers once", again === hanasPhone && (await db.select().from(phones).where(eq(phones.address, address("hana")))).length === 1);
      const answer = JSON.stringify((await register(hana.jar, { address: address("hana"), platform: "android" })).json);
      check("the answer is the registration's own id and nothing else: no account id, no sign-in", keys(JSON.parse(answer)) === "phone" && !answer.includes(hana.id) && !answer.includes(row.sessionId));

      // The phone names its registration's id itself, and keeps it before it asks: if the answer never arrives,
      // it can still end what it registered.
      const named = randomUUID();
      const asNamed = await register(hana.jar, { address: address("named"), platform: "ios", phone: named });
      const asNamedAgain = await register(hana.jar, { address: address("named"), platform: "ios", phone: named });
      check("a phone that names its registration's id gets that very id, also when it asks again", (asNamed.json as AppPhoneRegistered | null)?.phone === named && (asNamedAgain.json as AppPhoneRegistered | null)?.phone === named && (await db.select().from(phones).where(eq(phones.address, address("named")))).length === 1);
      const taken = await register(hana.jar, { address: address("named-2"), platform: "ios", phone: named });
      const notAnId = await register(hana.jar, { address: address("named-3"), platform: "ios", phone: "mine" });
      check("an id another registration already has is not used, and one that is no id is refused", isUuid((taken.json as AppPhoneRegistered | null)?.phone) && (taken.json as AppPhoneRegistered).phone !== named && (await phoneOf(named)).address === address("named") && refusal(notAnId) === "not_valid");
      await asApp("/api/app/phones/end", { body: { phone: named, address: address("named") } });
      check("ended by the id the phone made up, without ever having read an answer", (await phoneOf(named)).endedHow === "signed_out");
      // (The second one goes too, so that she has one phone again for what follows.)
      await asApp("/api/app/phones/end", { body: { phone: (taken.json as AppPhoneRegistered).phone, address: address("named-2") } });

      // Another person signs in on the same phone: the address moves, and what waited for the first person is not sent.
      const shared = await registered(hana.jar, "shared");
      await on(hana, PLACE);
      const waiting = await ask(ann, hana.id);
      const others = await registered(other.jar, "shared");
      const [was, now2] = [await phoneOf(shared), await phoneOf(others)];
      const left = (await noticesFor(waiting.id)).filter((row) => row.phoneId === shared);
      check("another person signing in on the same phone ends the first registration, and what waited for it is no longer wanted", others !== shared && was.endedHow === "another_person" && now2.userId === other.id && now2.endedAt === null && left.length === 2 && left.every((row) => row.status === "not_wanted"), `${was.endedHow} / ${left.map((row) => row.status).join(",")}`);
      await N.answerNow({ hostId: hana.id, bookingId: waiting.id, answer: "decline", now: new Date() });
      await db.delete(notices).where(eq(notices.aboutId, waiting.id));
    }

    // ----------------------------------------------------------------------
    console.log("\n2. Someone asks for a call now: two alerts for each of the host's phones");
    let firstNotice = "";
    {
      const request = await ask(cust, hana.id);
      const rows = await noticesFor(request.id);
      const mine = rows.filter((row) => row.phoneId === hanasPhone);
      firstNotice = mine[0]?.id ?? "";
      check("two rows for her phone, written with the request: the first due at once, the second a minute on, both ending with the time to answer", mine.length === 2 && mine[0].alert === 1 && mine[1].alert === 2 && mine.every((row) => row.kind === "now_request" && row.userId === hana.id && row.status === "queued" && row.expiresAt?.getTime() === request.respondBy?.getTime()) && Math.round((mine[1].notBefore.getTime() - mine[0].notBefore.getTime()) / 1000) === 60, mine.map((row) => `${row.alert}:${row.status}`).join(","));
      check("none for the customer, none for a registration that has ended, and no words are kept in a row", rows.every((row) => row.userId === hana.id) && rows.every((row) => row.phoneId === hanasPhone) && !JSON.stringify(rows).includes(cust.name));

      const first = await deliver();
      const message = first.handed[0];
      const sent = JSON.stringify(first.handed);
      check("the first alert is handed over, to her phone's address, with the fixed words", first.taken === 1 && first.handed.length === 1 && message.to === address("hana") && message.title === APP_NAME && message.body === "Someone is asking for a call now.", `${first.taken} taken`);
      check("what is handed over gives nothing away: only the notice's own id travels, no name, no amount, no request", keys(message.data) === "notice" && message.data.notice === firstNotice && !sent.includes(cust.name) && !sent.includes(cust.id) && !sent.includes(request.id) && !sent.includes(hana.name) && !/[$@]|\d+ ?minutes/.test(sent));
      check("it is the urgent kind: its own sound and channel, and a lifetime no longer than the time to answer", message.urgent === true && message.sound === "call_now.wav" && message.channelId === "calls-now" && message.expiresAt?.getTime() === request.respondBy?.getTime());
      const taken = await noticeOf(firstNotice);
      check("the row says the service took it, with its ticket and when to ask what became of it", taken.status === "taken" && Boolean(taken.ticketId) && taken.receiptAfter !== null && taken.receiptAfter > new Date());
      check("the second alert is not sent before its minute, and nothing is handed over twice", (await deliver()).handed.length === 0);
      await dueNow(request.id);
      const second = await deliver();
      check("a minute on, with the request still waiting, the second alert goes", second.handed.length === 1 && second.handed[0].data.notice === mine[1].id && (await deliver()).handed.length === 0);

      // ------------------------------------------------------------------
      console.log("\n3. A touched notification: where it leads, and for whom");
      const hers = await touch(hana.jar, firstNotice, hanasPhone);
      check("for her, while the request waits: the screen of \"available now\", and nothing of the request", hers.status === 200 && keys(hers.json) === "screen" && (hers.json as AppNoticeOpened).screen === "now" && !hers.text.includes(request.id));
      const others = [await touch(cust.jar, firstNotice, hanasPhone), await touch(other.jar, firstNotice, hanasPhone), await touch(hana.jar, randomUUID(), hanasPhone), await touch(hana.jar, "not-an-id", hanasPhone), await touch(undefined, firstNotice, hanasPhone)];
      check("for the customer, another host, a made-up id, something that is no id, and nobody signed in: not found (or not let in)", others.slice(0, 4).every((reply) => refusal(reply) === "not_found") && others[4].status !== 200, others.map(refusal).join(","));
      const otherPhone = await registered(hana.jar, "elsewhere");
      const wrongPhone = [await touch(hana.jar, firstNotice, otherPhone), await touch(hana.jar, firstNotice, randomUUID()), await touch(hana.jar, firstNotice)];
      check("for her own other phone, a made-up registration, and no registration named: not found. A notification is for the phone it was sent to", wrongPhone.every((reply) => refusal(reply) === "not_found"), wrongPhone.map(refusal).join(","));
      await asApp("/api/app/phones/end", { body: { phone: otherPhone, address: address("elsewhere") } });
      await N.answerNow({ hostId: hana.id, bookingId: request.id, answer: "decline", now: new Date() });
      check("once the request is answered, the same notification leads nowhere", refusal(await touch(hana.jar, firstNotice, hanasPhone)) === "not_found");
    }

    // ----------------------------------------------------------------------
    console.log("\n4. The look before sending: what is over is not sent");
    {
      const answered = await ask(ben, hana.id);
      await N.answerNow({ hostId: hana.id, bookingId: answered.id, answer: "decline", now: new Date() });
      await dueNow(answered.id);
      const afterAnswer = await deliver();
      check("a request she answered meanwhile: neither alert is sent", afterAnswer.handed.length === 0 && allAre(await noticesFor(answered.id), "not_wanted"), (await noticesFor(answered.id)).map((row) => row.status).join(","));

      const switchedOff = await ask(cy, hana.id);
      await stopStaying(hana.id);
      await offClean(hana.id);
      await dueNow(switchedOff.id);
      check("she switched \"available now\" off: not sent", (await deliver()).handed.length === 0 && allAre(await noticesFor(switchedOff.id), "not_wanted"));
      await on(hana, PLACE);

      const silent = await ask(dee, hana.id);
      await stopStaying(hana.id);
      await seenAgo(hana.id, 60);
      await dueNow(silent.id);
      check("her period is no longer alive (no sign of life): not sent", (await deliver()).handed.length === 0 && allAre(await noticesFor(silent.id), "not_wanted"));
      await offClean(hana.id);
      await on(hana, PLACE);

      const forApps = await ask(eve, hana.id);
      await setSwitches({ appAvailableNow: false });
      await dueNow(forApps.id);
      check("\"available now\" switched off for the apps: not sent", (await deliver()).handed.length === 0 && allAre(await noticesFor(forApps.id), "not_wanted"));
      await setSwitches({ appAvailableNow: true });
      await N.answerNow({ hostId: hana.id, bookingId: forApps.id, answer: "decline", now: new Date() });

      const late = await ask(fay, hana.id);
      await db.update(notices).set({ expiresAt: new Date(Date.now() - 1000) }).where(eq(notices.aboutId, late.id));
      await dueNow(late.id);
      check("past its time: closed as expired, not sent", (await deliver()).handed.length === 0 && allAre(await noticesFor(late.id), "expired"));
      await N.answerNow({ hostId: hana.id, bookingId: late.id, answer: "decline", now: new Date() });

      // The sign-in the phone was registered in is gone (a password reset, a sign-in that ran out): nothing is sent,
      // although the phone never said a word.
      const othersPhone = await registered(other.jar, "other");
      await on(other, `phone-two-${RUN}`);
      const orphan = await ask(gus, other.id);
      await db.delete(schema.session).where(eq(schema.session.userId, other.id));
      await dueNow(orphan.id);
      const gone = await deliver();
      check("the sign-in the phone was registered in no longer stands: not sent, to either of her registrations", gone.handed.length === 0 && allAre(await noticesFor(orphan.id), "not_wanted", 4) && (await phoneOf(othersPhone)).endedAt === null, `${gone.handed.length} handed over`);
      await stopStaying(other.id);
      await offClean(other.id);
    }

    // ----------------------------------------------------------------------
    console.log("\n5. Ending a registration: \"stop sending here\"");
    {
      const extra = await registered(hana.jar, "second");
      const request = await ask(hal, hana.id);
      const wrong = [await asApp("/api/app/phones/end", { body: { phone: randomUUID(), address: address("second") } }), await asApp("/api/app/phones/end", { body: { phone: extra, address: address("hana") } }), await asApp("/api/app/phones/end", { body: {} })];
      check("an end that names another registration's id, or another address, or nothing: the same answer, and nothing ends", wrong.every((reply) => reply.status === 200 && JSON.stringify(reply.json) === JSON.stringify({ ended: true })) && (await phoneOf(extra)).endedAt === null && (await phoneOf(hanasPhone)).endedAt === null);
      const ended = await asApp("/api/app/phones/end", { body: { phone: extra, address: address("second") } });
      const rows = await noticesFor(request.id);
      check("with its own id and address, also when nobody is signed in: that registration ends, what waited for it is no longer wanted, and her other phone still gets its alerts", ended.status === 200 && (await phoneOf(extra)).endedHow === "signed_out" && rows.filter((row) => row.phoneId === extra).every((row) => row.status === "not_wanted") && rows.filter((row) => row.phoneId === hanasPhone).every((row) => row.status === "queued") && rows.length === 4, rows.map((row) => row.status).join(","));
      const back = await registered(hana.jar, "second");
      check("the same address can register again afterwards, as a new registration", back !== extra && (await phoneOf(back)).endedAt === null);
      await asApp("/api/app/phones/end", { body: { phone: back, address: address("second") } });

      // ------------------------------------------------------------------
      console.log("\n6. What the outside service answers");
      answerWith = "busy";
      const busy = await deliver();
      const waited = (await noticesFor(request.id)).find((row) => row.phoneId === hanasPhone && row.alert === 1)!;
      const retryIn = waited.nextAttemptAt.getTime() - Date.now();
      check("busy: nothing counts as sent, and the row is tried again within seconds, well inside the time to answer", busy.taken === 0 && waited.status === "queued" && waited.attempts === 1 && retryIn > 0 && retryIn <= 6000 && waited.lastError === "the service was busy", `${waited.status} / ${waited.attempts} / in ${retryIn} ms`);
      check("before that moment it is not tried", (await deliver()).handed.length === 0 && (await noticeOf(waited.id)).attempts === 1);
      // At its own scheduled time, with the service still not well: refused this time, for a reason of its own.
      answerWith = () => ({ kind: "refused", reason: "MessageTooBig" });
      await pause(Math.max(0, waited.nextAttemptAt.getTime() - Date.now()) + 300);
      await deliver();
      check("refused for a reason that says nothing against the phone: the row is closed, and the phone stays", (await noticeOf(waited.id)).status === "refused" && (await noticeOf(waited.id)).lastError === "MessageTooBig" && (await phoneOf(hanasPhone)).endedAt === null);
      answerWith = null;

      // Its later word on what it took: accepted, never heard of again, and a dead address.
      const spare = await registered(hana.jar, "spare");
      await N.answerNow({ hostId: hana.id, bookingId: request.id, answer: "decline", now: new Date() });
      const next = await ask(ivy, hana.id);
      await dueNow(next.id);
      const both = await deliver();
      const tickets = (await noticesFor(next.id)).filter((row) => row.status === "taken");
      const early = await P.checkPhoneReceipts(new Date(), standIn, { userIds: made });
      check("what became of a message is not asked before its quarter of an hour", both.taken === 4 && tickets.length === 4 && early === 0, `${both.taken} taken, ${early} asked`);
      await db.update(notices).set({ receiptAfter: new Date(Date.now() - 1000) }).where(eq(notices.aboutId, next.id));
      const [accepted, silent, dead, old] = [tickets.find((row) => row.phoneId === hanasPhone && row.alert === 1)!, tickets.find((row) => row.phoneId === hanasPhone && row.alert === 2)!, tickets.find((row) => row.phoneId === spare && row.alert === 1)!, tickets.find((row) => row.phoneId === spare && row.alert === 2)!];
      said.set(accepted.ticketId!, { kind: "accepted" });
      said.set(dead.ticketId!, { kind: "dead" });
      await db.update(notices).set({ takenAt: new Date(Date.now() - 25 * 60 * MINUTE) }).where(eq(notices.id, old.id));
      await P.checkPhoneReceipts(new Date(), standIn, { userIds: made });
      check("accepted by Apple or Google: the row says so, and nothing more is claimed", (await noticeOf(accepted.id)).status === "accepted");
      check("no word yet: asked again later; no word after a day: left as unknown", (await noticeOf(silent.id)).status === "taken" && (await noticeOf(silent.id)).receiptAfter! > new Date() && (await noticeOf(old.id)).status === "unknown");
      check("the address is dead: that registration ends, and her other phone stays", (await noticeOf(dead.id)).status === "refused" && (await phoneOf(spare)).endedHow === "dead_address" && (await phoneOf(hanasPhone)).endedAt === null);

      // A dead address said at once, on the handing over.
      const doomed = await registered(hana.jar, "doomed");
      await N.answerNow({ hostId: hana.id, bookingId: next.id, answer: "decline", now: new Date() });
      const last = await ask(jon, hana.id);
      answerWith = (message) => (message.to === address("doomed") ? { kind: "dead" } : { kind: "taken", ticketId: `ticket-${RUN}-${++ticket}` });
      await deliver();
      answerWith = null;
      check("a dead address said at the handing over ends that registration too, with what still waited for it", (await phoneOf(doomed)).endedHow === "dead_address" && (await noticesFor(last.id)).filter((row) => row.phoneId === doomed).every((row) => row.status === "refused" || row.status === "not_wanted"));

      // Without the setting for the outside service, and without a stand-in, nothing is sent and the rows wait.
      await dueNow(last.id);
      const before = (await noticesFor(last.id)).filter((row) => row.status === "queued").length;
      const unset = process.env.PHONE_NOTICES === undefined ? await P.deliverPhoneNotices(new Date(), undefined, { userIds: made }) : -1;
      check("with no setting for the outside service, nothing is sent and the rows wait", unset === 0 && before > 0 && (await noticesFor(last.id)).filter((row) => row.status === "queued").length === before, `${unset} sent, ${before} waiting`);
    }

    // ----------------------------------------------------------------------
    console.log("\n7. The other kinds: requests waiting, about to run out, answered; and reminders");
    {
      answerWith = null;
      await stopStaying(hana.id);
      await offClean(hana.id);
      const custsPhone = await registered(cust.jar, "cust");
      const times = await B.openTimes((await B.offerOf(hana.id))!, 30, new Date());
      const leesPhone = await registered(lee.jar, "lee");
      const booked = async (startsAt: Date, customer: { id: string; name: string; email: string } = cust) => (await B.askForCall({ customer, hostId: hana.id, startsAt, lengthMinutes: 30, note: "", requestKey: randomUUID(), agreedToCardTerms: false, seen: { pricePer15Cents: 0, freeCancelMinutes: 0 }, now: new Date() })).booking;
      const rowsOf = (userId: string, kind: string) => db.select().from(notices).where(and(eq(notices.userId, userId), eq(notices.kind, kind))).orderBy(notices.createdAt);
      const bodies = (messages: Outgoing[]) => messages.map((message) => message.body);

      // A booked request: the host hears with her gathered email, once.
      const first = await booked(times[0]);
      await runBookingJobs(new Date());
      await runBookingJobs(new Date());
      const waitingRows = await rowsOf(hana.id, "requests_waiting");
      check("the gathered email about new requests comes with one alert for her phone, and a second round writes no other", waitingRows.length === 1 && waitingRows[0].phoneId === hanasPhone && waitingRows[0].status === "queued" && (await rowsOf(cust.id, "requests_waiting")).length === 0, `${waitingRows.length} row(s)`);
      const told = await deliver();
      const plain = told.handed.find((message) => message.data.notice === waitingRows[0].id);
      check("it is handed over as an ordinary alert, with its own words and nothing of the request", plain?.body === "You have a new request for a call." && plain.urgent === false && plain.channelId === "your-calls" && plain.sound === "default" && !JSON.stringify(told.handed).includes(first.id) && !JSON.stringify(told.handed).includes(cust.name));
      const toList = await touch(hana.jar, waitingRows[0].id, hanasPhone);
      check("touched, it leads to her list of requests", toList.status === 200 && JSON.stringify(toList.json) === JSON.stringify({ screen: "requests" }));

      // About to run out: the reminder for the host, with the request's own end.
      await R.writeRequestReminders(new Date(first.respondBy!.getTime() - 90 * MINUTE));
      await R.writeRequestReminders(new Date(first.respondBy!.getTime() - 90 * MINUTE));
      const expiring = await rowsOf(hana.id, "request_expiring");
      check("a request about to run out: one alert for the host, ending when the request does", expiring.length === 1 && expiring[0].aboutId === first.id && expiring[0].expiresAt?.getTime() === first.respondBy?.getTime());
      check("handed over with its words", bodies((await deliver()).handed).includes("A request for a call runs out soon."));

      // Answered with a no: the customer hears, and the locked screen does not say which answer it is.
      await B.decline({ bookingId: first.id, hostId: hana.id, now: new Date() });
      const noRows = await rowsOf(cust.id, "request_answered");
      check("a declined request: one alert for the customer's phone, none for the host", noRows.length === 1 && noRows[0].phoneId === custsPhone && noRows[0].variant === "declined" && (await rowsOf(hana.id, "request_answered")).length === 0);
      const answeredOut = await deliver();
      check("it says only that there is an answer", bodies(answeredOut.handed).includes("Your request for a call has an answer.") && !/declin|accept|sorry/i.test(JSON.stringify(answeredOut.handed)));
      const toBooking = await touch(cust.jar, noRows[0].id, custsPhone);
      check("touched by the customer, it leads to that request's own screen; the host cannot open it", JSON.stringify(toBooking.json) === JSON.stringify({ screen: "booking", id: first.id }) && refusal(await touch(hana.jar, noRows[0].id, hanasPhone)) === "not_found");

      // A batch she answered before her alert went out: the alert is not sent.
      const second = await booked(times[1], kai);
      // (She is told of new requests once an hour at most: her earlier email is made two hours old, so this one counts as the next.)
      await db.update(schema.emailOutbox).set({ createdAt: new Date(Date.now() - 120 * MINUTE) }).where(like(schema.emailOutbox.dedupeKey, `requests:${hana.id}:%`));
      await runBookingJobs(new Date());
      await B.decline({ bookingId: second.id, hostId: hana.id, now: new Date() });
      const late = await deliver();
      const batches = await rowsOf(hana.id, "requests_waiting");
      check("requests she answered before the alert went out: the alert about them is not sent", batches.length === 2 && batches[1].status === "not_wanted" && !bodies(late.handed).includes("You have a new request for a call."), batches.map((row) => row.status).join(","));

      // Answered with a yes, and the reminders of the call it made.
      const third = await booked(times[2], lee);
      await runBookingJobs(new Date());
      const { callId } = await B.accept({ bookingId: third.id, hostId: hana.id, now: new Date() });
      const [call] = await db.select().from(schema.calls).where(eq(schema.calls.id, callId));
      const yeses = (await rowsOf(lee.id, "request_answered")).filter((row) => row.aboutId === third.id);
      const yes = yeses[0];
      check("an accepted request: one alert for the customer, worth sending until the call starts", yeses.length === 1 && yes?.variant === "accepted" && yes.expiresAt?.getTime() === call.startsAt.getTime());
      await deliver();
      await R.writeCallReminders(new Date(call.startsAt.getTime() - 45 * MINUTE));
      await R.writeCallReminders(new Date(call.startsAt.getTime() - 45 * MINUTE));
      const reminders = [...(await rowsOf(hana.id, "reminder")), ...(await rowsOf(lee.id, "reminder"))];
      check("a reminder an hour before: one alert for each of the two, on their own phones, once", reminders.length === 2 && reminders.every((row) => row.variant === "hour" && row.aboutId === callId) && reminders.some((row) => row.phoneId === hanasPhone) && reminders.some((row) => row.phoneId === leesPhone), `${reminders.length} row(s)`);
      const reminded = await deliver();
      check("each says which reminder it is, and nothing of the call", bodies(reminded.handed).filter((body) => body === "You have a call in an hour.").length === 2 && !JSON.stringify(reminded.handed).includes(callId) && !JSON.stringify(reminded.handed).includes(hana.name));
      const leesReminder = reminders.find((row) => row.phoneId === leesPhone)!;
      check("touched, it leads to the call's own page", JSON.stringify((await touch(lee.jar, leesReminder.id, leesPhone)).json) === JSON.stringify({ screen: "call", id: callId }));

      // "The room is open": not written for someone who switched reminders off; and not sent once the call is cancelled.
      await db.update(schema.user).set({ reminderEmails: false }).where(eq(schema.user.id, lee.id));
      await R.writeCallReminders(new Date(call.startsAt.getTime() - 2 * MINUTE));
      const open = [...(await rowsOf(hana.id, "reminder")), ...(await rowsOf(lee.id, "reminder"))].filter((row) => row.variant === "open");
      check("someone who switched reminders off gets no reminder on their phone either", open.length === 1 && open[0].userId === hana.id);
      await db.update(schema.calls).set({ cancelledAt: new Date() }).where(eq(schema.calls.id, callId));
      const afterCancel = await deliver();
      check("a reminder for a call that was cancelled meanwhile is not sent, and a touched one leads nowhere", !bodies(afterCancel.handed).includes("The room for your call is open.") && (await noticeOf(open[0].id)).status === "not_wanted" && refusal(await touch(lee.jar, leesReminder.id, leesPhone)) === "not_found");

      // A card that needs attention: only while the booked call still stands and its own payment waits for a card.
      await P.queueNotice(db, { to: lee.id, kind: "card_failed", key: `card_problem:${third.id}:customer`, aboutId: third.id, expiresAt: new Date(Date.now() + 60 * MINUTE) });
      const card = await rowsOf(lee.id, "card_failed");
      await deliver();
      check("an alert about a card is not sent for a booked call that was cancelled meanwhile (one that is sent needs a real failed hold, and is not played here)", card.length === 1 && (await noticeOf(card[0].id)).status === "not_wanted");

      // What a customer owes for a call now that was paid for afterwards (plans/85-call-now-pay-after.md, decision 8):
      // the same kind of alert, his for as long as the debt is not paid, though the call is over. (Pretended: the
      // request is marked as such a call, and a payment the bank refused is written by hand.)
      await db.update(schema.bookings).set({ payAfter: true }).where(eq(schema.bookings.id, third.id));
      const [debt] = await db
        .insert(schema.payments)
        .values({ callId, coversFrom: call.startsAt, coversUntil: new Date(call.startsAt.getTime() + 15 * MINUTE), pricePer15Cents: 2000, bookedCents: 1600, feePercentBps: 490, feeFixedCents: 30, feeForeignCardBps: 150, status: "awaiting_payment", payAfter: true, unpaidAt: new Date() })
        .returning();
      await P.queueNotice(db, { to: lee.id, kind: "card_failed", key: `owed:${third.id}:customer`, aboutId: third.id });
      const owedRow = (await rowsOf(lee.id, "card_failed")).find((row) => row.id !== card[0].id);
      const owedOut = await deliver();
      check("an alert about what is owed for a call now is sent, though the call is over, and names nothing", Boolean(owedRow) && bodies(owedOut.handed).includes("Your card needs your attention for one of your calls.") && !JSON.stringify(owedOut.handed).includes(callId));
      const owedTouched = owedRow ? await touch(lee.jar, owedRow.id, leesPhone) : null;
      check("touched, it leads to the call's page, where the debt is paid", JSON.stringify(owedTouched?.json) === JSON.stringify({ screen: "call", id: callId }), JSON.stringify(owedTouched?.json));
      await db.update(schema.payments).set({ status: "held" }).where(eq(schema.payments.id, debt.id));
      check("once the debt is paid, the alert leads nowhere", Boolean(owedRow) && refusal(await touch(lee.jar, owedRow!.id, leesPhone)) === "not_found");
      // (Put back, so that what follows meets the call as it was.)
      await db.delete(schema.payments).where(eq(schema.payments.id, debt.id));
      await db.update(schema.bookings).set({ payAfter: false }).where(eq(schema.bookings.id, third.id));

      // ------------------------------------------------------------------
      console.log("\n8. A refund asked for, and answered");
      // (The emails' own writers are called as the refund steps call them; the money itself is app-refunds-check's.)
      const refundCall = { id: callId, hostId: hana.id, customerId: lee.id, startsAt: call.startsAt };
      // Money was taken for the call (pretended: a payment written by hand, with nothing behind it at Stripe).
      const charged = (id: string, from: Date) => db.insert(schema.payments).values({ callId: id, coversFrom: from, coversUntil: new Date(from.getTime() + 15 * MINUTE), pricePer15Cents: 2000, bookedCents: 2000, feePercentBps: 490, feeFixedCents: 30, feeForeignCardBps: 150, status: "charged" });
      await charged(callId, call.startsAt);
      const [request] = await db.insert(schema.refundRequests).values({ callId, customerId: lee.id, reason: "connection", note: "", askedAt: new Date() }).returning();
      await db.transaction((tx) => RE.queueRequestEmail(tx, refundCall, request, "taken"));
      await db.transaction((tx) => RE.queueRequestEmail(tx, refundCall, request, "taken"));
      const askedRows = await rowsOf(hana.id, "refund_asked");
      check("a refund asked for: one alert for the host's phone, none for the customer", askedRows.length === 1 && askedRows[0].phoneId === hanasPhone && askedRows[0].aboutId === request.id && (await rowsOf(lee.id, "refund_asked")).length === 0);
      const askedOut = await deliver();
      check("it says that a refund was asked for, and nothing of the call, the person or the reason", bodies(askedOut.handed).includes("A refund was asked for after one of your calls.") && !JSON.stringify(askedOut.handed).includes(lee.name) && !/connection/i.test(JSON.stringify(askedOut.handed)));
      check("touched by her, it leads to that call's results; the customer cannot open it", JSON.stringify((await touch(hana.jar, askedRows[0].id, hanasPhone)).json) === JSON.stringify({ screen: "results", id: callId }) && refusal(await touch(lee.jar, askedRows[0].id, leesPhone)) === "not_found");

      // Her "no", and then Connect closing it: the customer is told once that there is an answer.
      await db.update(schema.refundRequests).set({ status: "declined", decidedAt: new Date() }).where(eq(schema.refundRequests.id, request.id));
      await db.transaction((tx) => RE.queueClosedEmail(tx, refundCall, request, { how: "declined", by: "host", message: null }));
      await db.transaction((tx) => RE.queueClosedEmail(tx, refundCall, request, { how: "closed", by: "admin", message: null }));
      const answeredRows = await rowsOf(lee.id, "refund_answered");
      check("an answer to a refund request: one alert for the customer, however many ways the answer is told", answeredRows.length === 1 && answeredRows[0].phoneId === leesPhone && (await rowsOf(hana.id, "refund_answered")).length === 0, `${answeredRows.length} row(s)`);
      const answeredOnce = await deliver();
      check("it says only that there is an answer, and leads to the call's results for the customer alone", bodies(answeredOnce.handed).includes("Your refund request has an answer.") && JSON.stringify((await touch(lee.jar, answeredRows[0].id, leesPhone)).json) === JSON.stringify({ screen: "results", id: callId }) && refusal(await touch(hana.jar, answeredRows[0].id, hanasPhone)) === "not_found");
      check("once answered, the host's alert about that request leads nowhere", refusal(await touch(hana.jar, askedRows[0].id, hanasPhone)) === "not_found");

      // A request that was answered before the host's alert went out: the alert is not sent.
      // (A call has one request at most, so this one is about a call of its own, made far ahead of every other.)
      const farStart = new Date(Date.now() + 20 * 24 * 60 * MINUTE);
      const { callId: otherCallId } = await B.createTestCall({ hostId: hana.id, customerId: lee.id, startsAt: farStart, endsAt: new Date(farStart.getTime() + 15 * MINUTE), pricePer15Cents: 0, freeCancelMinutes: 0 });
      const [quick] = await db.insert(schema.refundRequests).values({ callId: otherCallId, customerId: lee.id, reason: "other", note: "", askedAt: new Date() }).returning();
      await charged(otherCallId, farStart);
      await db.transaction((tx) => RE.queueRequestEmail(tx, { ...refundCall, id: otherCallId, startsAt: farStart }, quick, "taken"));
      await db.update(schema.refundRequests).set({ status: "declined", decidedAt: new Date() }).where(eq(schema.refundRequests.id, quick.id));
      await deliver();
      const quickRow = (await rowsOf(hana.id, "refund_asked")).find((row) => row.aboutId === quick.id);
      check("a request answered before the host's alert went out: the alert is not sent", quickRow?.status === "not_wanted");

      // A request on a call for which nothing was taken in the end: there is nothing to give back, and the alert is not sent.
      const freeStart = new Date(farStart.getTime() + 24 * 60 * MINUTE);
      const { callId: freeCallId } = await B.createTestCall({ hostId: hana.id, customerId: lee.id, startsAt: freeStart, endsAt: new Date(freeStart.getTime() + 15 * MINUTE), pricePer15Cents: 0, freeCancelMinutes: 0 });
      const [idle] = await db.insert(schema.refundRequests).values({ callId: freeCallId, customerId: lee.id, reason: "other", note: "", askedAt: new Date() }).returning();
      await db.transaction((tx) => RE.queueRequestEmail(tx, { ...refundCall, id: freeCallId, startsAt: freeStart }, idle, "taken"));
      await deliver();
      const idleRow = (await rowsOf(hana.id, "refund_asked")).find((row) => row.aboutId === idle.id);
      check("a request on a call with no money held or taken: the alert is not sent", idleRow?.status === "not_wanted");

      // ------------------------------------------------------------------
      console.log("\n9. A membership that needs its member, only while memberships are fully on for the apps");
      // (The emails' own writers are called as the membership's steps call them; the membership itself is written by hand.)
      const [membership] = await db.insert(schema.memberships).values({ hostId: hana.id, customerId: lee.id, status: "unpaid", since: new Date() }).returning();
      const month = (id: string) => ({ id, totalCents: 2000 }) as MembershipMonth;
      const failed = (tryNo: number) => db.transaction((tx) => ME.queuePaymentFailedEmail(tx, membership, month(randomUUID()), { failedTry: tryNo, needsAction: false, giveUpAt: new Date(Date.now() + 7 * 24 * 60 * MINUTE) }));
      await setSwitches({ memberships: "everyone", appMemberships: "off" });
      await failed(1);
      await setSwitches({ appMemberships: "use_only" });
      await failed(2);
      check("with memberships off for the apps, or in \"use only\": a failed monthly payment writes no alert", (await rowsOf(lee.id, "membership_needs_you")).length === 0);
      await setSwitches({ appMemberships: "on" });
      await failed(3);
      const needs = await rowsOf(lee.id, "membership_needs_you");
      check("fully on: one alert for the member's phone, none for the host", needs.length === 1 && needs[0].phoneId === leesPhone && needs[0].variant === "pay" && needs[0].aboutId === membership.id && (await rowsOf(hana.id, "membership_needs_you")).length === 0);
      const needsOut = await deliver();
      check("it says that a membership needs attention, and nothing of the host, the amount or the reason", bodies(needsOut.handed).includes("A membership of yours needs your attention.") && !/[$]|\d/.test(needsOut.handed.map((message) => message.body).join(" ")) && !JSON.stringify(needsOut.handed).includes(hana.name));
      check("touched by the member, it leads to that membership's own screen; the host cannot open it", JSON.stringify((await touch(lee.jar, needs[0].id, leesPhone)).json) === JSON.stringify({ screen: "membership", id: membership.id }) && refusal(await touch(hana.jar, needs[0].id, hanasPhone)) === "not_found");

      // An offer of less time: once for the offer, and only while that very offer is still to be answered.
      // (The membership is running again, so that it is the missing offer that stops the alert, and nothing else.)
      await db.update(schema.memberships).set({ status: "active" }).where(eq(schema.memberships.id, membership.id));
      const offerId = randomUUID();
      const offered = () => db.transaction((tx) => ME.queueLessTimeOfferEmail(tx, membership, { offerId, offeredMinutes: 30, minutesNow: 60, pricePer15Cents: 500, answerBy: new Date(Date.now() + 24 * 60 * MINUTE) }));
      await offered();
      await offered();
      const offers = (await rowsOf(lee.id, "membership_needs_you")).filter((row) => row.variant === `offer:${offerId}`);
      await deliver();
      check("an offer of less time: one alert for the offer, not sent while the membership holds no such offer", offers.length === 1 && (await noticeOf(offers[0].id)).status === "not_wanted");

      // The way to resume after a pause: written while fully on, and not sent once the apps may no longer say where to pay.
      await db.update(schema.memberships).set({ status: "paused" }).where(eq(schema.memberships.id, membership.id));
      await db.transaction((tx) => ME.queueCanResumeEmail(tx, { ...membership, status: "paused" }, new Date()));
      const resume = (await rowsOf(lee.id, "membership_needs_you")).filter((row) => row.variant === "resume");
      await setSwitches({ appMemberships: "use_only" });
      await deliver();
      check("the way to resume: one alert, not sent after the apps' switch was turned to \"use only\", and the payment's alert now leads nowhere", resume.length === 1 && (await noticeOf(resume[0].id)).status === "not_wanted" && refusal(await touch(lee.jar, needs[0].id, leesPhone)) === "not_found");
      // "Connect has written to you" about a membership's money: only while memberships are fully on for the apps.
      // (The real messages, about a call, a tip and a collection, are played in dispute-answers-check, owed-check,
      // payments-check and tip-check, each with a phone for its host.)
      const aboutMonth = { monthId: randomUUID() };
      const inUseOnly = await P.mayWriteAbout(db, aboutMonth);
      await setSwitches({ appMemberships: "on" });
      const fullyOn = await P.mayWriteAbout(db, aboutMonth);
      check("the rule for a message from Connect about a membership month: yes only while memberships are fully on for the apps; about nothing at all, never", inUseOnly === false && fullyOn === true && (await P.mayWriteAbout(db, {})) === false);
      await restoreSwitches();

      // ------------------------------------------------------------------
      console.log("\n10. A new message from a host or a customer (part 17b)");
      {
        const { openConversation, sendMessage } = await import("../src/lib/conversations/send");
        const { markShownUpTo } = await import("../src/lib/conversations/read");
        await setSwitches({ appConversations: true, conversationsOff: false });
        // A phone of her own for this part, and one for the customer she writes to: whatever the parts above left open or ended.
        const hanasOwn = await registered(hana.jar, "messages");
        // A second phone of hers: every message writes a row for it too, and an alert sent to one phone opens nothing from the other.
        const hanasOther = await registered(hana.jar, "messages-two");
        const custsOwn = await registered(cust.jar, "cust-messages");
        const DAYS = 24 * 60 * MINUTE;
        /** A call still to come between Hana and a customer, written by hand: around a call both may write. */
        const callWith = async (customerId: string) => {
          const startsAt = new Date(Math.floor((Date.now() + 3 * DAYS) / 1000) * 1000);
          const endsAt = new Date(startsAt.getTime() + 30 * MINUTE);
          const [call] = await db.insert(schema.calls).values({ hostId: hana.id, customerId, startsAt, endsAt, roomName: `appnotice-${randomUUID()}` }).returning({ id: schema.calls.id });
          await db.insert(schema.bookings).values({ hostId: hana.id, customerId, startsAt, endsAt, lengthMinutes: 30, breakMinutes: 5, pricePer15Cents: 0, totalCents: 0, freeCancelMinutes: 0, note: "", stage: "accepted", source: "customer", requestKey: randomUUID(), requestedAt: new Date(), decidedAt: new Date(), callId: call.id });
          return call.id;
        };
        const withLee = await openConversation({ userId: lee.id, callId: await callWith(lee.id) });
        const withCust = await openConversation({ userId: cust.id, callId: await callWith(cust.id) });
        if (!withLee || !withCust) throw new Error("Could not open the conversations for the part about messages.");
        // A random id as letters that make no word: by chance a random id can spell a word the filter refuses ("abeed"), and the message would not be sent.
        const lettersOf = (id: string) => id.replace(/[0-9a-f]/g, (one) => "hjlmnqrvwxyzhjlm"[parseInt(one, 16)]);
        const SECRET = `only-in-the-message-${lettersOf(RUN)}`;
        const write = (conversationId: string, senderId: string, sendKey: string = randomUUID()) => sendMessage({ conversationId, senderId, text: `${SECRET} ${lettersOf(randomUUID().slice(0, 6))}`, sendKey });
        /** The rows about new messages in one conversation, on one phone, oldest first. */
        const rowsOn = async (conversationId: string, phoneId: string) => (await db.select().from(notices).where(and(eq(notices.kind, "new_message"), eq(notices.aboutId, conversationId), eq(notices.phoneId, phoneId))).orderBy(notices.createdAt)).sort((a, b) => Number(a.variant) - Number(b.variant));
        const statesOn = async (conversationId: string, phoneId: string) => (await rowsOn(conversationId, phoneId)).map((row) => `${row.variant}:${row.status}`).join(" ");
        const toHana = (messages: Outgoing[]) => messages.filter((message) => message.to === address("messages"));
        const lastOn = async (conversationId: string, phoneId: string) => (await rowsOn(conversationId, phoneId)).at(-1)!;
        /** A message is written, and the very row it wrote for one phone is found by the message's own number. */
        const writtenFor = async (conversationId: string, senderId: string, phoneId: string) => {
          const sent = await write(conversationId, senderId);
          const row = sent.ok ? (await rowsOn(conversationId, phoneId)).find((one) => one.variant === String(sent.number)) : undefined;
          return { sent: sent.ok, queued: row?.status === "queued", id: row?.id ?? null };
        };
        /** That message was saved and wrote its row; that very row was not wanted when its turn came; and its id never reached the outside service. */
        const heldBack = async (one: { sent: boolean; queued: boolean; id: string | null }, handed: Outgoing[]) =>
          one.sent && one.queued && one.id !== null && (await noticeOf(one.id)).status === "not_wanted" && !JSON.stringify(handed).includes(one.id);

        // Lee writes to Hana, as from the website: the sending step itself writes the row.
        const firstSent = await write(withLee, lee.id);
        const firstRows = await rowsOn(withLee, hanasOwn);
        const allOfHers = await db.select().from(notices).where(and(eq(notices.kind, "new_message"), eq(notices.userId, hana.id)));
        const herOpenPhones = await db.select({ id: phones.id }).from(phones).where(and(eq(phones.userId, hana.id), sql`${phones.endedAt} is null`));
        check("a saved message writes one row for each open phone of the person it was written to, and none for its writer", firstSent.ok && firstRows.length === 1 && allOfHers.length === herOpenPhones.length && (await rowsOf(lee.id, "new_message")).length === 0);
        check("the row names the conversation and the message's number, under a key of its own, and is not looked at for about ten seconds", firstRows[0]?.aboutId === withLee && firstRows[0].variant === "1" && firstRows[0].eventKey === `message:${withLee}:1` && firstRows[0].alert === 1 && firstRows[0].notBefore.getTime() - firstRows[0].createdAt.getTime() > 8000 && firstRows[0].notBefore.getTime() - Date.now() < 11_000 && firstRows[0].expiresAt === null);
        check("before that time nothing is handed over", toHana((await deliver()).handed).length === 0 && (await statesOn(withLee, hanasOwn)) === "1:queued");

        // Three quick messages: one row each, and only the newest is sent.
        await write(withLee, lee.id);
        await write(withLee, lee.id);
        check("two more messages: a row for each saved message", (await statesOn(withLee, hanasOwn)) === "1:queued 2:queued 3:queued");
        await dueNow(withLee);
        const burst = await deliver();
        const out = toHana(burst.handed);
        check("of three quick messages only the newest is handed over to that phone", out.length === 1 && (await statesOn(withLee, hanasOwn)) === "1:not_wanted 2:not_wanted 3:taken");
        const third = await lastOn(withLee, hanasOwn);
        check("it says only \"You have a new message.\", on the channel \"Messages\", as an ordinary alert", out[0]?.body === "You have a new message." && out[0].title === APP_NAME && out[0].urgent === false && out[0].channelId === "messages" && out[0].sound === "default");
        check("it carries the notice's own id and nothing else: no name, no word of the message, no id of the conversation", JSON.stringify(out[0]?.data) === JSON.stringify({ notice: third.id }) && !JSON.stringify(out).includes(SECRET) && !JSON.stringify(out).includes(lee.name) && !JSON.stringify(out).includes(withLee));

        // Touched.
        check("touched by the person it was written for, on that phone, it opens the conversation", JSON.stringify((await touch(hana.jar, third.id, hanasOwn)).json) === JSON.stringify({ screen: "conversation", id: withLee }));
        await markShownUpTo(hana.id, withLee, 3);
        check("it still opens after she has read the message elsewhere", JSON.stringify((await touch(hana.jar, third.id, hanasOwn)).json) === JSON.stringify({ screen: "conversation", id: withLee }));
        check("touched as the conversation's other person, from another phone of hers, or by nobody: it opens nothing", refusal(await touch(lee.jar, third.id, leesPhone)) === "not_found" && refusal(await touch(lee.jar, third.id, hanasOwn)) === "not_found" && refusal(await touch(hana.jar, third.id, hanasOther)) === "not_found" && refusal(await touch(undefined, third.id, hanasOwn)) === "not_signed_in");
        await setSwitches({ appConversations: false });
        const offTouch = refusal(await touch(hana.jar, third.id, hanasOwn));
        await setSwitches({ appConversations: true });
        check("with messages off for the apps a touch opens nothing; switched on again, it opens", offTouch === "not_found" && (await touch(hana.jar, third.id, hanasOwn)).status === 200);

        // The look before sending.
        const fourth = await writtenFor(withLee, lee.id, hanasOwn);
        await markShownUpTo(hana.id, withLee, 4);
        await dueNow(withLee);
        check("a message she was shown before the alert was due: nothing is sent", await heldBack(fourth, (await deliver()).handed));
        // Lee's fifth message, and then Hana's own reply, which has the higher number.
        await write(withLee, lee.id);
        const reply = await write(withLee, hana.id);
        await dueNow(withLee);
        const afterReply = await deliver();
        check("her own later reply does not hold back the alert about his unread message", reply.ok && toHana(afterReply.handed).length === 1 && (await statesOn(withLee, hanasOwn)).endsWith("5:taken"));
        check("her reply writes a row for his phone, and that is handed over too", (await rowsOn(withLee, leesPhone)).map((row) => `${row.variant}:${row.status}`).join(" ") === "6:taken" && afterReply.handed.some((message) => message.to === address("lee") && message.body === "You have a new message."));

        // The same press again, and a refused message.
        const key = randomUUID();
        const seventh = `${SECRET} the seventh`;
        const once = await sendMessage({ conversationId: withLee, senderId: lee.id, text: seventh, sendKey: key });
        const rowsBefore = (await rowsOn(withLee, hanasOwn)).length;
        // Other words under a key that was used are refused; the very same press is answered "sent" again.
        const twice = await sendMessage({ conversationId: withLee, senderId: lee.id, text: "other words under the same key", sendKey: key });
        const samePress = await sendMessage({ conversationId: withLee, senderId: lee.id, text: seventh, sendKey: key });
        check("the same press again, and a message that is refused, write no row", once.ok && !twice.ok && samePress.ok && (await rowsOn(withLee, hanasOwn)).length === rowsBefore);

        // The message is deleted before the alert is due (messages are deleted after 12 months; the conversation stays).
        await db.delete(schema.conversationMessages).where(and(eq(schema.conversationMessages.conversationId, withLee), eq(schema.conversationMessages.sendKey, key)));
        const seventhRow = once.ok ? (await rowsOn(withLee, hanasOwn)).find((one) => one.variant === String(once.number)) : undefined;
        await dueNow(withLee);
        check("a message that is no longer there: nothing is sent", await heldBack({ sent: once.ok, queued: seventhRow?.status === "queued", id: seventhRow?.id ?? null }, (await deliver()).handed));

        // A block, in either direction, after the message was saved.
        const beforeHerBlock = await writtenFor(withLee, lee.id, hanasOwn);
        await db.insert(schema.blocks).values({ blockerId: hana.id, blockedId: lee.id });
        await dueNow(withLee);
        const blockedByHer = await heldBack(beforeHerBlock, (await deliver()).handed);
        await db.delete(schema.blocks).where(and(eq(schema.blocks.blockerId, hana.id), eq(schema.blocks.blockedId, lee.id)));
        const beforeHisBlock = await writtenFor(withLee, lee.id, hanasOwn);
        await db.insert(schema.blocks).values({ blockerId: lee.id, blockedId: hana.id });
        await dueNow(withLee);
        const blockedByHim = await heldBack(beforeHisBlock, (await deliver()).handed);
        await db.delete(schema.blocks).where(and(eq(schema.blocks.blockerId, lee.id), eq(schema.blocks.blockedId, hana.id)));
        check("across a block, in either direction: the message was saved, and its own alert is not sent", blockedByHer && blockedByHim);

        // Her own switch for these alerts, and the apps' switch.
        const herReply = await write(withLee, hana.id);
        const beforeAlertsOff = await writtenFor(withLee, lee.id, hanasOwn);
        await db.update(schema.user).set({ messageAlerts: false }).where(eq(schema.user.id, hana.id));
        await dueNow(withLee);
        const withAlertsOff = await heldBack(beforeAlertsOff, (await deliver()).handed);
        await db.update(schema.user).set({ messageAlerts: true }).where(eq(schema.user.id, hana.id));
        const beforeAppsOff = await writtenFor(withLee, lee.id, hanasOwn);
        await setSwitches({ appConversations: false });
        await dueNow(withLee);
        const withAppsOff = await heldBack(beforeAppsOff, (await deliver()).handed);
        await setSwitches({ appConversations: true });
        check("with her own switch for these alerts off, and with messages off for the apps: the message was saved, and its own alert is not sent", herReply.ok && withAlertsOff && withAppsOff);

        // Two conversations on one phone: each saved message has a row of its own, also where the numbers are the same.
        await write(withCust, cust.id);
        const second = await rowsOn(withCust, hanasOwn);
        check("a first message in another conversation writes its own row on the same phone, under another key", second.length === 1 && second[0].variant === "1" && second[0].eventKey === `message:${withCust}:1` && second[0].eventKey !== firstRows[0].eventKey);
        await dueNow(withCust);
        check("and it is handed over", toHana((await deliver()).handed).length === 1 && (await statesOn(withCust, hanasOwn)) === "1:taken");

        // He signed out before the alert was due.
        await write(withCust, hana.id);
        const waiting = await rowsOn(withCust, custsOwn);
        await asApp("/api/app/phones/end", { body: { phone: custsOwn, address: address("cust-messages") } });
        await dueNow(withCust);
        const afterSignOut = await deliver();
        check("a phone whose registration ended before the alert was due is sent nothing", waiting.length === 1 && waiting[0].status === "queued" && (await statesOn(withCust, custsOwn)) === "2:not_wanted" && !afterSignOut.handed.some((message) => message.to === address("cust-messages")));
      }

      const all = JSON.stringify(await db.select().from(notices).where(inArray(notices.userId, [hana.id, cust.id, lee.id])));
      check("no row of any kind holds a word about a project, a contribution, a diary or a tip", !/project|contribut|diary|\btip\b/i.test(all));
    }
  } finally {
    clearInterval(beating);
    await beat;
    await restoreSwitches();
    const ids = made.length ? made : ["-"];
    const mine = await db.select({ id: schema.bookings.id, callId: schema.bookings.callId, setup: schema.bookings.stripeSetupIntentId }).from(schema.bookings).where(or(inArray(schema.bookings.customerId, ids), inArray(schema.bookings.hostId, ids)));
    // Nothing of this run stays open at Stripe.
    for (const booking of mine) if (booking.setup) await stripe().setupIntents.cancel(booking.setup).catch(() => undefined);
    const bookingIds = mine.length ? mine.map((b) => b.id) : [randomUUID()];
    const callIds = mine.flatMap((b) => (b.callId ? [b.callId] : []));
    await db.delete(schema.busyEntries).where(inArray(schema.busyEntries.bookingId, bookingIds));
    await db.delete(schema.bookingCards).where(inArray(schema.bookingCards.bookingId, bookingIds));
    await db.delete(schema.bookings).where(inArray(schema.bookings.id, bookingIds));
    if (callIds.length) await db.delete(schema.refundRequests).where(inArray(schema.refundRequests.callId, callIds));
    if (callIds.length) await db.delete(schema.payments).where(inArray(schema.payments.callId, callIds));
    if (callIds.length) await db.delete(schema.calls).where(inArray(schema.calls.id, callIds));
    await db.delete(schema.phoneNotices).where(inArray(schema.phoneNotices.userId, ids));
    await db.delete(schema.appPhones).where(inArray(schema.appPhones.userId, ids));
    await db.delete(schema.memberships).where(or(inArray(schema.memberships.hostId, ids), inArray(schema.memberships.customerId, ids)));
    await db.delete(schema.identityChecks).where(inArray(schema.identityChecks.userId, ids));
    // The test customer this run made at Stripe goes too. One that could not be removed there is said, and counts as
    // a failed check: its id (not a secret) is the way to remove it by hand.
    for (const one of await db.select().from(schema.stripeCustomers).where(inArray(schema.stripeCustomers.userId, ids))) {
      const gone = await stripe()
        .customers.del(one.stripeCustomerId)
        .then(() => true)
        .catch((error: { code?: string }) => error?.code === "resource_missing");
      if (!gone) check(`the test customer ${one.stripeCustomerId} was removed at Stripe`, false, "remove it by hand in Stripe's test dashboard");
    }
    await db.delete(schema.stripeCustomers).where(inArray(schema.stripeCustomers.userId, ids));
    await db.delete(schema.blocks).where(or(inArray(schema.blocks.blockerId, ids), inArray(schema.blocks.blockedId, ids)));
    // The conversations of the part about messages, with what was written in them.
    const talks = (await db.select({ id: schema.conversations.id }).from(schema.conversations).where(or(inArray(schema.conversations.hostId, ids), inArray(schema.conversations.customerId, ids)))).map((row) => row.id);
    if (talks.length) await db.delete(schema.conversationMessages).where(inArray(schema.conversationMessages.conversationId, talks));
    if (talks.length) await db.delete(schema.conversations).where(inArray(schema.conversations.id, talks));
    await db.delete(schema.weeklyHours).where(inArray(schema.weeklyHours.hostId, ids));
    await db.delete(schema.hostCalendars).where(inArray(schema.hostCalendars.userId, ids));
    await db.delete(schema.hostSettings).where(inArray(schema.hostSettings.userId, ids));
    await db.delete(schema.hostProfiles).where(inArray(schema.hostProfiles.userId, ids));
    await db.delete(schema.emailOutbox).where(like(schema.emailOutbox.to, `appnotice-${RUN}-%`));
    await db.delete(schema.user).where(inArray(schema.user.id, ids));
    await db.delete(schema.rateLimit);
  }

  console.log(failures === 0 ? "\nAll checks passed." : `\n${failures} check(s) FAILED.`);
  process.exit(failures === 0 ? 0 : 1);
}

main().catch((error) => {
  // The error's own words, never the whole error: it can carry what was sent, or a line of the database's.
  console.error(error instanceof Error ? error.message : String(error));
  process.exit(1);
});

