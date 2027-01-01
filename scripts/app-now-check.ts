/**
 * Testing tool: asks the app running on this computer about "available now" the way the phone app
 * does, and checks the answers (plans/45-phone-apps/11-available-now.md): a host's switch (on,
 * off, "still here", silence), which place may keep a period alive, the requests waiting for her
 * and her three answers, a customer asking for a call now with every refusal, what a pause hides
 * before its tidying-up has run, and the apps' own switch.
 *
 * It needs Stripe's test key for one thing: a paid request makes a saved-card step at Stripe (no
 * card is saved and nothing is held). It empties the table of attempt limits and rewrites the
 * founder's switches as it goes, so it only runs against a database made for checking (its name
 * must end in "_check"). It removes what it made, and puts the switches back.
 *
 * Usage: DATABASE_URL=…/something_check npx tsx scripts/app-now-check.ts [--app=http://localhost:3000]
 */
import { config } from "dotenv";
config({ path: ".env.local", quiet: true });

import { randomBytes, randomUUID } from "node:crypto";
import http from "node:http";
import { and, desc, eq, inArray, isNotNull, like, or, sql } from "drizzle-orm";
import { HOST_ID_WORDS } from "../src/lib/safety/identity-words";
import { APP_ORIGIN } from "../src/lib/auth-rules";
import { APP_HEADER, SIGN_IN_HEADER } from "../src/lib/app-door/rules";
import type { AppBookSent, AppBooking, AppBookSummary, AppHostPage, AppNow, AppNowAgain, AppNowAnswered, AppRequests, AppStart, Refusal } from "../src/lib/app-door/types";
import { TERMS_VERSION } from "../src/lib/terms";
import { requireLocalDatabase } from "./local-only";
import { refusalWhileDisputed, whileDisputed } from "./stopped-customer";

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
const sentence = (reply: Reply) => (reply.json as Refusal | null)?.error?.message ?? `no sentence, status ${reply.status}`;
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
  const { NOW, NO_END } = await import("../src/lib/booking/now-rules");
  const { PAY_AFTER_CARD_VERSION } = await import("../src/lib/booking/rules");
  const { NOW_WORDS } = await import("../src/lib/booking/now-words");
  const { STOPPED_IN_APP, STOPPED_WHILE_OPEN } = await import("../src/lib/disputes/paying");
  const { setSwitches } = await import("../src/lib/safety/switches");
  // The founder's switches exactly as they were, to put back at the end.
  const [saved] = (await db.execute(sql`select row_to_json(s)::text as row from site_switches s where id = 1`)) as unknown as { row: string }[];
  async function restoreSwitches() {
    await db.transaction(async (tx) => {
      await tx.delete(schema.siteSwitches).where(eq(schema.siteSwitches.id, 1));
      if (saved) await tx.execute(sql`insert into site_switches select * from json_populate_record(null::site_switches, ${saved.row}::json)`);
    });
  }

  const now = new Date();
  const made: string[] = [];
  /** Signs up the app's way, confirms the email in a browser, finishes "18 and terms" (pretended), and signs in the app's way. */
  async function newPerson(name: string) {
    const person = { name: `Nower ${name} ${RUN}`, email: `appnow-${RUN}-${name}@example.test`, password: randomBytes(12).toString("base64url"), jar: new Map() as Jar };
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
    const id = `an-${RUN}-${name}`;
    const email = `appnow-${RUN}-${name}@example.test`;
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
    const handle = `an${RUN}${name}`.toLowerCase();
    await db.insert(schema.hostProfiles).values({ userId: who.id, handle, handleKey: handle, displayName, pricePer15Cents: price, status: "approved", usConfirmedAt: now });
    // A host needs a passed ID check to accept a call or use "Available now", a membership, a kept time or a project (plans/82): pretended here.
    await db.insert(schema.identityChecks).values({ userId: who.id, stripeSessionId: `vs_host_${who.id}`, status: "verified", adult: true, verifiedName: "Check Host", checkedAt: new Date() });
    await db.insert(schema.hostCalendars).values({ userId: who.id, timeZone: "America/Chicago", lengths: "15,30", noticeHours: 24, noticeMinutes: 1440, horizonWeeks: 2, breakMinutes: 5 });
    await db.insert(schema.weeklyHours).values([1, 2, 3, 4, 5, 6, 7].map((weekday) => ({ hostId: who.id, weekday, startMinute: 0, endMinute: 1440 })));
    await db.insert(schema.hostSettings).values({ userId: who.id, payoutsReady: price > 0 });
    return { ...who, handle, displayName };
  }
  const row = async (id: string) => (await db.select().from(schema.bookings).where(eq(schema.bookings.id, id)))[0];
  const calendarOf = async (hostId: string) => (await db.select().from(schema.hostCalendars).where(eq(schema.hostCalendars.userId, hostId)))[0];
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
  const PHONE = `phone-one-${RUN}`;
  const PHONE2 = `phone-two-${RUN}`;
  const TAB = `tab-one-${RUN}`;
  const nowOf = async (jar?: Jar, place = PHONE) => {
    const reply = await asApp(`/api/app/now?place=${place}`, { jar });
    return { reply, body: reply.status === 200 ? (reply.json as AppNow) : null };
  };
  const nowStep = async (step: string, jar: Jar | undefined, body: Record<string, unknown> = {}, place: string | null = PHONE) => {
    const reply = await asApp(`/api/app/now/${step}`, { jar, body: place ? { place, ...body } : body });
    return { reply, body: reply.status === 200 ? (reply.json as AppNow) : null, answered: reply.status === 200 ? (reply.json as AppNowAnswered) : null };
  };
  type Now = Extract<AppBookSummary, { kind: "now" }>;
  const nowSummary = async (handle: string, length: number | string | null, jar?: Jar) => {
    const reply = await asApp(`/api/app/hosts/${handle}/now${length === null ? "" : `?length=${length}`}`, { jar });
    return { reply, body: reply.status === 200 ? (reply.json as AppBookSummary) : null };
  };
  const okNow = async (handle: string, jar: Jar, length: number | null = 15) => {
    const { body } = await nowSummary(handle, length, jar);
    if (body?.kind !== "now") throw new Error(`Expected a summary for a call now with ${handle}, got ${JSON.stringify(body)}`);
    return body as Now;
  };
  /** Sends the request the way the app does: with what the summary gave it, and no length for a call that is paid for afterwards. */
  const sendNow = (handle: string, s: Now, jar: Jar, change: Record<string, unknown> = {}) =>
    asApp(`/api/app/hosts/${handle}/now`, { jar, body: { ...(s.payAfter ? {} : { length: s.minutes }), requestKey: s.requestKey, ...(s.cardTerms ? { cardTerms: true, cardTermsVersion: s.cardTermsVersion } : {}), seen: s.seen, ...change } });
  const requestPage = async (id: string, jar?: Jar) => {
    const reply = await asApp(`/api/app/bookings/${id}`, { jar });
    return { reply, body: reply.status === 200 ? (reply.json as AppBooking) : null };
  };
  /** An instant request made by the website's own function, as a customer's browser would make it. */
  const askByFunction = async (customer: { id: string; name: string; email: string }, hostId: string, price = 0) =>
    // (A host who charges: no length, and the words about the card of a call that is paid for afterwards, plans/85.)
    (await B.askNow({ customer, hostId, ...(price > 0 ? {} : { lengthMinutes: 15 }), requestKey: randomUUID(), agreedToCardTerms: true, seen: { pricePer15Cents: price, ...(price > 0 ? { cardTermsVersion: PAY_AFTER_CARD_VERSION } : {}) }, now: new Date() })).booking;
  /** A row for an instant request of the past, written by hand: for the limits that count them. */
  const pastTry = (customerId: string, hostId: string, values: Record<string, unknown>) =>
    db
      .insert(schema.bookings)
      .values({ hostId, customerId, startsAt: now, endsAt: new Date(now.getTime() + 15 * MINUTE), lengthMinutes: 15, breakMinutes: 5, pricePer15Cents: 0, totalCents: 0, freeCancelMinutes: 0, note: "", source: "now", stage: "taken_back", requestKey: randomUUID(), ...values })
      .returning({ id: schema.bookings.id });

  try {
    const hana = await asHost(await newPerson("hana"), "hana", `Hana Now ${RUN}`);
    const other = await asHost(await newPerson("other"), "other", `Other Now ${RUN}`);
    const paid = await asHost(await person("paid"), "paid", `Paid Now ${RUN}`, 2000);
    const cust = await newPerson("cust");
    await passId(cust.id);
    const noId = await newPerson("noid");
    const [ann, ben, cy, dee, eve] = await Promise.all(["ann", "ben", "cy", "dee", "eve"].map((name) => person(name)));
    const custAsPerson = { id: cust.id, name: cust.name, email: cust.email };

    // ----------------------------------------------------------------------
    console.log("\n1. The host's switch: on, still here, silence, off");
    {
      check("nobody signed in, and a browser, get nothing", refusal((await nowOf()).reply) === "not_signed_in" && refusal(await asBrowser(`/api/app/now?place=${PHONE}`, { jar: hana.jar })) === "not_the_app" && refusal((await nowStep("on", undefined)).reply) === "not_signed_in");
      const off = await nowOf(hana.jar);
      check("off to begin with: the words for sliding it on, the slide's name, and no time to choose (plan 84)", off.reply.status === 200 && off.body?.on === null && off.body.cannot === null && off.body.off.heading === NOW_WORDS.offHeading && off.body.off.words === NOW_WORDS.offWords && keys(off.body.off) === "heading,words" && off.body.slide === NOW_WORDS.slide && off.body.requests.list.length === 0 && off.body.requests.empty === NOW_WORDS.switchOnFirst, off.reply.text.slice(0, 200));
      check("the answer has exactly the parts the app knows, is not kept on the way, and carries the server's own clock", keys(off.body) === "arrived,cannot,hereSeconds,idNeeded,intro,lapsed,off,on,refreshSeconds,requests,serverNow,slide,title,words" && String(off.reply.headers["cache-control"]).includes("no-store") && Math.abs(Date.parse(off.body?.serverNow ?? "") - Date.now()) < 10_000 && off.body?.hereSeconds === NOW.heartbeatSeconds, keys(off.body));
      // A host who has not passed the identity check (plans/82, part 2): the slide's words are still sent, to be
      // drawn greyed out, with the line and the button; a press is refused. Her check is taken away and put back.
      await db.delete(schema.identityChecks).where(eq(schema.identityChecks.userId, hana.id));
      const noId = await nowOf(hana.jar);
      check("a host who has not passed the identity check is sent the line and the button, beside the slide's words", noId.body?.cannot === null && noId.body.idNeeded?.line === HOST_ID_WORDS.toUse && noId.body.idNeeded.button === HOST_ID_WORDS.button && noId.body.off.heading === NOW_WORDS.offHeading, JSON.stringify(noId.body?.idNeeded));
      // In the website's order: the identity check comes before payouts. (She charges for this one line, with no payout account.)
      await db.update(schema.hostProfiles).set({ pricePer15Cents: 2000 }).where(eq(schema.hostProfiles.userId, hana.id));
      const neither = await nowOf(hana.jar);
      check("a host who has finished neither the check nor her payouts is shown the way to the check, not the sentence about payouts", neither.body?.cannot === null && neither.body.idNeeded?.line === HOST_ID_WORDS.toUse, JSON.stringify([neither.body?.cannot, neither.body?.idNeeded]));
      await db.update(schema.hostProfiles).set({ pricePer15Cents: 0 }).where(eq(schema.hostProfiles.userId, hana.id));
      const pressed = await nowStep("on", hana.jar);
      check("a press all the same is refused in the server's sentence, and she is not available", (pressed.reply.json as Refusal | null)?.error?.message === HOST_ID_WORDS.refusedNow && !(await calendarOf(hana.id))?.availableUntil, pressed.reply.text.slice(0, 160));
      await db.insert(schema.identityChecks).values({ userId: hana.id, stripeSessionId: `vs_host_${hana.id}`, status: "verified" as const, adult: true, verifiedName: "Check Host", checkedAt: new Date() });
      check("once she has passed, nothing stands beside the slide", (await nowOf(hana.jar)).body?.idNeeded === null);
      const notHost = await nowOf(cust.jar);
      check("someone who is no host is shown why, and no switch works for them", notHost.body?.cannot === NOW_WORDS.notApproved && refusal((await nowStep("on", cust.jar)).reply) === "not_valid" && (await calendarOf(cust.id)) === undefined);
      check("without the phone's own name nothing is done", refusal((await nowStep("on", hana.jar, {}, null)).reply) === "not_valid" && refusal((await nowStep("on", hana.jar, {}, "x y")).reply) === "not_valid" && (await calendarOf(hana.id)).availableUntil === null);
      check("a step that does not exist is not found", refusal(await asApp("/api/app/now/somewhere", { jar: hana.jar, body: { place: PHONE } })) === "not_found");

      const on = await nowStep("on", hana.jar);
      const calendar = await calendarOf(hana.id);
      check("switched on from the phone: on, this phone's own, with the line that says what keeps it on", on.reply.status === 200 && on.body?.on?.mine === true && isUuid(on.body.on.period) && on.body.on.heading === NOW_WORDS.onHeading && on.body.on.line === NOW_WORDS.keepOpen && on.body.on.line.includes("Keep the app open") && keys(on.body.on) === "heading,line,mine,period" && calendar.availableUntil?.getTime() === NO_END.getTime(), on.reply.text.slice(0, 200));
      check("the period is written down with its name and this phone as its place", calendar.availablePeriod === on.body?.on?.period && calendar.availablePlace === `app:${PHONE}`);
      const page = (await asApp(`/api/app/hosts/${hana.handle}`, { jar: cust.jar })).json as AppHostPage;
      check("her page says \"available now\" to a customer, with the lengths that fit", page.now !== null && page.now.lengths.map((one) => one.minutes).join() === "15,30");

      const pinned = await seenAgo(hana.id, 10);
      const here = await nowStep("here", hana.jar);
      check("\"still here\" from this phone keeps it alive", here.body?.on?.mine === true && here.body.on.period === on.body?.on?.period && ((await calendarOf(hana.id)).availableSeenAt?.getTime() ?? 0) > pinned.getTime());

      // Silence: the phone's "still here" stops coming (the app was left, or stopped). The server's 15 seconds decide.
      await seenAgo(hana.id, NOW.presenceSeconds + 1);
      const silent = await nowOf(hana.jar);
      check("after 15 seconds of silence it is off, whatever the phone remembers", silent.body?.on === null && ((await asApp(`/api/app/hosts/${hana.handle}`, { jar: cust.jar })).json as AppHostPage).now === null);
      const late = await nowStep("here", hana.jar);
      check("a \"still here\" that comes too late does not bring it back, and the row is cleared", late.body?.on === null && (await calendarOf(hana.id)).availableUntil === null && (await calendarOf(hana.id)).availablePeriod === null && typeof late.body.lapsed === "string" && late.body.lapsed === NOW_WORDS.lapsed("app"));
      const again = await nowStep("on", hana.jar);
      check("switched on again it is a new period", again.body?.on?.mine === true && isUuid(again.body.on.period) && again.body.on.period !== on.body?.on?.period);
      const offNow = await nowStep("off", hana.jar);
      check("switched off on purpose", offNow.reply.status === 200 && offNow.body?.on === null && (await calendarOf(hana.id)).availableUntil === null);
    }

    // ----------------------------------------------------------------------
    console.log("\n2. Only the place that started a period keeps it alive, or ends it by leaving");
    {
      const on = await nowStep("on", hana.jar);
      const period = on.body?.on?.period ?? "";
      const elsewhere = await nowOf(hana.jar, PHONE2);
      check("another phone shows the period, and is told it is not its own", elsewhere.body?.on?.mine === false && elsewhere.body.on.period === period && elsewhere.body.on.line === NOW_WORDS.elsewhere("app"));
      // (Three seconds ago, so that the period still runs while the next steps are tried.)
      const pinned = await seenAgo(hana.id, 3);
      const foreign = await nowStep("here", hana.jar, {}, PHONE2);
      check("the other phone's \"still here\" changes nothing", foreign.body?.on?.mine === false && (await calendarOf(hana.id)).availableSeenAt?.getTime() === pinned.getTime());
      const tabBeat = await asBrowser("/api/host/now", { jar: hana.jar, body: { heartbeat: true, place: TAB } });
      const tabState = tabBeat.json as { on?: boolean; mine?: boolean; period?: string | null } | null;
      check("nor does a page of the website that is open: it shows the period as another place's", tabBeat.status === 200 && tabState?.on === true && tabState.mine === false && tabState.period === period && (await calendarOf(hana.id)).availableSeenAt?.getTime() === pinned.getTime(), tabBeat.text.slice(0, 160));
      const tabLook = (await asBrowser(`/api/host/now?place=${TAB}`, { jar: hana.jar })).json as { on?: boolean; mine?: boolean } | null;
      check("the website's page reads the same", tabLook?.on === true && tabLook.mine === false);
      const leftElsewhere = await nowStep("off", hana.jar, { period }, PHONE2);
      const tabClosed = await asBrowser("/api/host/now", { jar: hana.jar, body: { minutes: null, period, place: TAB } });
      check("the other phone leaving the front, and the website's page closing, do not end it", leftElsewhere.body?.on?.period === period && tabClosed.status === 200 && (tabClosed.json as { on?: boolean } | null)?.on === true && (await calendarOf(hana.id)).availablePeriod === period);
      const stale = await nowStep("off", hana.jar, { period: randomUUID() });
      check("nor does this phone's own goodbye for an earlier period (it arrived late)", stale.body?.on?.period === period && (await calendarOf(hana.id)).availablePeriod === period);
      check("a goodbye that names no real period is refused", refusal((await nowStep("off", hana.jar, { period: "the-last-one" })).reply) === "not_valid");
      const own = await nowStep("here", hana.jar);
      check("this phone's own \"still here\" still counts", own.body?.on?.mine === true && ((await calendarOf(hana.id)).availableSeenAt?.getTime() ?? 0) > pinned.getTime());
      const offOnPurpose = await nowStep("off", hana.jar, {}, PHONE2);
      check("the other phone can switch it off on purpose", offOnPurpose.body?.on === null && (await calendarOf(hana.id)).availableUntil === null);

      // The other way round: started on the website, the phone looks on.
      const tabOn = await asBrowser("/api/host/now", { jar: hana.jar, body: { on: true, place: TAB } });
      const tabPeriod = (tabOn.json as { period?: string | null; mine?: boolean } | null)?.period ?? "";
      check("switched on in a browser tab: the tab's own period", tabOn.status === 200 && (tabOn.json as { mine?: boolean } | null)?.mine === true && isUuid(tabPeriod) && (await calendarOf(hana.id)).availablePlace === `web:${TAB}`);
      const phoneLooks = await nowOf(hana.jar);
      check("the phone shows it as started somewhere else", phoneLooks.body?.on?.mine === false && phoneLooks.body.on.period === tabPeriod);
      const webPinned = await seenAgo(hana.id, 3);
      await nowStep("here", hana.jar);
      const phoneLeft = await nowStep("off", hana.jar, { period: tabPeriod });
      check("the phone's \"still here\" does not keep the website's period alive, and the app leaving the front does not end it", (await calendarOf(hana.id)).availableSeenAt?.getTime() === webPinned.getTime() && phoneLeft.body?.on?.period === tabPeriod);
      const tabGone = await asBrowser("/api/host/now", { jar: hana.jar, body: { minutes: null, period: tabPeriod, place: TAB } });
      check("the tab that started it ends it by closing (said the old way, with minutes, which is still understood)", tabGone.status === 200 && (tabGone.json as { on?: boolean } | null)?.on === false && (await calendarOf(hana.id)).availableUntil === null);
      // A page that was open before the slide came still speaks the old way (plans/84-available-now-slide.md, decision 7).
      const oldOn = await asBrowser("/api/host/now", { jar: hana.jar, body: { minutes: 30, place: TAB } });
      check("the old form of \"on\" (a number of minutes) is read as on, with no end time", oldOn.status === 200 && (oldOn.json as { on?: boolean } | null)?.on === true && (await calendarOf(hana.id)).availableUntil?.getTime() === NO_END.getTime());
      const oldOff = await asBrowser("/api/host/now", { jar: hana.jar, body: { minutes: null, place: TAB } });
      check("and the old form of \"off\" as off", oldOff.status === 200 && (oldOff.json as { on?: boolean } | null)?.on === false && (await calendarOf(hana.id)).availableUntil === null);
      const neitherForm = await asBrowser("/api/host/now", { jar: hana.jar, body: { place: TAB } });
      check("a press that says neither on nor off changes nothing", neitherForm.status === 400 && (await calendarOf(hana.id)).availableUntil === null);
    }

    // ----------------------------------------------------------------------
    console.log("\n3. A customer asks for a call now, from the app");
    let waitingId = "";
    {
      await nowStep("on", hana.jar);
      staying.add(hana.id);
      const period = (await calendarOf(hana.id)).availablePeriod;
      check("nobody signed in, and a browser, get nothing", refusal((await nowSummary(hana.handle, 15)).reply) === "not_signed_in" && refusal(await asBrowser(`/api/app/hosts/${hana.handle}/now?length=15`, { jar: cust.jar })) === "not_the_app");
      const { reply, body } = await nowSummary(hana.handle, 15, cust.jar);
      const s = body?.kind === "now" ? body : null;
      check("what the customer reads first: the website's summary, in the app's words where a tab is spoken of", s !== null && s.title === `Call ${hana.displayName} now` && s.minutes === 15 && s.price === "Free" && s.what.startsWith("A live, private one-on-one video call.") && s.pointsTitle === NOW_WORDS.pointsTitle && JSON.stringify(s.points).includes("Keep the app open") && !JSON.stringify(s.points).includes("this tab") && s.button === "Ask now" && s.cardTerms === null && s.cardTermsVersion === null && s.seen.price === 0 && isUuid(s.requestKey), reply.text.slice(0, 200));
      check("it has exactly the parts the app knows", keys(s) === "button,cardTerms,cardTermsVersion,confirmed,heading,idLine,kind,length,minutes,points,pointsTitle,price,requestKey,seen,seller,title,what", keys(s));
      // The host's heading, also before a call right now: her name, and her confirmed account below it (15 December 2026; plans/62-stand-in-hosts.md, decision 28).
      check("with no confirmed account the heading is the name she typed, with nothing below it", s?.heading.main === hana.displayName && s.heading.below === null, JSON.stringify(s?.heading));
      await db.insert(schema.socialAccounts).values({ userId: hana.id, network: "youtube", nameTyped: `anhana${RUN}`, nameKey: `anhana${RUN}`, url: `https://example.test/youtube/anhana${RUN}`, code: "check", codeExpiresAt: new Date(Date.now() + 86_400_000), claimedAt: new Date(), confirmedAt: new Date() });
      const headed = (await nowSummary(hana.handle, 15, cust.jar)).body;
      const webNow = await asBrowser(`/@${hana.handle}/now?length=15`, { jar: cust.jar });
      check("with one, it is the typed name with that account below it; the title keeps the typed name; and the website's old address forwards to her page with the box open (plans/151, part 5)", headed?.kind === "now" && headed.heading.main === hana.displayName && headed.heading.below === `YouTube @anhana${RUN}` && headed.title === `Call ${hana.displayName} now` && webNow.status >= 300 && webNow.status < 400 && String(webNow.headers.location ?? "").endsWith(`/@${hana.handle}?call=now&length=15#call-now`), JSON.stringify(headed?.kind === "now" ? headed.heading : headed?.kind));
      await db.delete(schema.socialAccounts).where(eq(schema.socialAccounts.userId, hana.id));
      check("a length that does not fit, and a host nobody can find, are said the website's way", (await nowSummary(hana.handle, 45, cust.jar)).body?.kind === "gone" && (await nowSummary(hana.handle, 45, cust.jar)).body?.title === `${hana.displayName} is not available right now` && refusal((await nowSummary(`an${RUN}nobody`, 15, cust.jar)).reply) === "not_found");
      check("her own page is her own", (await nowSummary(hana.handle, 15, hana.jar)).body?.kind === "own");
      // No ID: a free call needs one, said before anything is sent, and held again when it is sent anyway.
      const first = await nowSummary(hana.handle, 15, noId.jar);
      const forced = await sendNow(hana.handle, await okNow(hana.handle, cust.jar), noId.jar);
      check("someone without a confirmed ID is sent to the ID check first, and a request sent anyway is refused", first.body?.kind === "confirm_id" && refusal(forced) === "not_valid" && sentence(forced).startsWith("Before your first free call") && (await db.select().from(schema.bookings).where(eq(schema.bookings.customerId, noId.id))).length === 0);

      const mine = await okNow(hana.handle, cust.jar);
      // A free call now has a length: a sending without one is refused before anything is done with its key, so the
      // same key still makes the request just below.
      const noLength = await asApp(`/api/app/hosts/${hana.handle}/now`, { jar: cust.jar, body: { requestKey: mine.requestKey, seen: mine.seen } });
      check("a free call now sent without a length is refused, and its key is not used up", refusal(noLength) === "not_valid", noLength.text.slice(0, 120));
      const sent = await sendNow(hana.handle, mine, cust.jar);
      waitingId = (sent.json as AppBookSent | null)?.id ?? "";
      const made = await row(waitingId);
      check("sent: one request for a call now, waiting, with the website's 2 minutes to answer", sent.status === 200 && keys(sent.json) === "id" && made?.source === "now" && made.stage === "waiting" && made.customerId === cust.id && Math.abs((made.respondBy?.getTime() ?? 0) - (Date.now() + NOW.answerMinutes * MINUTE)) < 15_000, sent.text.slice(0, 160));
      check("it remembers the period it was asked in", made?.nowPeriod === period && isUuid(period));
      const twice = await sendNow(hana.handle, mine, cust.jar);
      check("sent twice with one key it is one request", (twice.json as AppBookSent | null)?.id === waitingId && (await db.select().from(schema.bookings).where(and(eq(schema.bookings.customerId, cust.id), eq(schema.bookings.source, "now")))).length === 1);
      const second = await sendNow(hana.handle, await okNow(hana.handle, cust.jar), cust.jar);
      check("a second request while one is outstanding is refused", refusal(second) === "not_valid" && sentence(second).startsWith("You already have a request for a call now."));

      const waiting = await requestPage(waitingId, cust.jar);
      const count = waiting.body?.countdown ?? null;
      check("the customer's screen counts the wait down from the server's own clock, and asks again every 2 seconds", count !== null && count.by === made.respondBy?.toISOString() && Math.abs(Date.parse(count.now) - Date.now()) < 10_000 && count.title === `Asking ${hana.displayName}…` && count.before === "They have " && count.words.startsWith("Keep the app open") && waiting.body?.refreshSeconds === 2 && waiting.body.waitingWords === null && waiting.body.takeBack !== null && waiting.body.call === null, waiting.reply.text.slice(0, 200));

      const hers = await nowOf(hana.jar);
      const one = hers.body?.requests.list[0];
      check("the host's screen shows who is asking: what the website's panel shows", hers.body?.requests.heading === "Asking for a call now (1)" && hers.body.requests.list.length === 1 && one?.id === waitingId && one.name === cust.name && one.line === "15 minutes, free" && one.rating === null && one.ratingWords === "Rating: New" && one.idConfirmed === true && one.respondBy === made.respondBy?.toISOString() && one.blockSure === NOW_WORDS.blockSure(cust.name, "app") && !one.blockSure.includes("account page"), hers.reply.text.slice(0, 200));
      check("each request has exactly the parts the app knows, with the buttons' words beside the list", keys(one) === "accounts,blockSure,id,idConfirmed,line,name,note,photoId,rating,ratingWords,respondBy" && hers.body?.words.accept === "Accept and start" && hers.body.words.block === "Decline and block");
      check("no account id and no email address travels", !hers.reply.text.includes(cust.id) && !hers.reply.text.includes(hana.id) && !hers.reply.text.includes("@example.test") && !waiting.reply.text.includes(hana.id));
      check("somebody else cannot answer it, and it is not answered the booked way", refusal((await nowStep("accept", other.jar, { id: waitingId })).reply) === "not_found" && refusal((await nowStep("accept", cust.jar, { id: waitingId })).reply) === "not_found" && refusal((await nowStep("decline", hana.jar, { id: "7" })).reply) === "not_found" && refusal(await asApp(`/api/app/bookings/${waitingId}/accept`, { jar: hana.jar, body: {} })) === "not_valid" && (await row(waitingId)).stage === "waiting");
      const back = await asApp(`/api/app/bookings/${waitingId}/take-back`, { jar: cust.jar, body: {} });
      check("the customer takes it back, and it is gone from the host's screen", back.status === 200 && (await row(waitingId)).stage === "taken_back" && (await nowOf(hana.jar)).body?.requests.list.length === 0);
    }

    // ----------------------------------------------------------------------
    console.log("\n4. Each refusal of asking");
    {
      // A key that was answered "no request was made" makes nothing afterwards, so each case takes a summary of its own first.
      const refusedWith = async (label: string, send: () => Promise<Reply>, words: string) => {
        const before = (await db.select().from(schema.bookings).where(and(eq(schema.bookings.customerId, cust.id), inArray(schema.bookings.stage, ["card", "waiting"])))).length;
        const reply = await send();
        const after = (await db.select().from(schema.bookings).where(and(eq(schema.bookings.customerId, cust.id), inArray(schema.bookings.stage, ["card", "waiting"])))).length;
        check(label, refusal(reply) === "not_valid" && sentence(reply).includes(words) && after === before, `${refusal(reply)}: ${sentence(reply)}`);
        return reply;
      };

      // Asked too soon after a decline.
      const declinedKey = await okNow(hana.handle, cust.jar);
      const toDecline = (await sendNow(hana.handle, declinedKey, cust.jar)).json as AppBookSent;
      await nowStep("decline", hana.jar, { id: toDecline.id });
      await refusedWith("asked again within 15 minutes of a decline", async () => sendNow(hana.handle, await okNow(hana.handle, cust.jar), cust.jar), "You can ask again 15 minutes after your last request ended");
      await db.update(schema.bookings).set({ endedAt: new Date(Date.now() - 16 * MINUTE) }).where(eq(schema.bookings.id, toDecline.id));

      // A key the app was told "no" for is used up: sent again, also once nothing stands in the way, it makes nothing.
      const used = await okNow(hana.handle, cust.jar);
      await db.insert(schema.blocks).values({ blockerId: hana.id, blockedId: cust.id });
      check("across a block her page says she is not available", (await nowSummary(hana.handle, 15, cust.jar)).body?.kind === "gone");
      await refusedWith("blocked: refused as a host who is not available", () => sendNow(hana.handle, used, cust.jar), "This host is not available right now.");
      await db.delete(schema.blocks).where(and(eq(schema.blocks.blockerId, hana.id), eq(schema.blocks.blockedId, cust.id)));
      await refusedWith("a key that was answered \"no request was made\" makes nothing later, when nothing stands in the way any more", () => sendNow(hana.handle, used, cust.jar), "This request can no longer be sent as it is.");

      // Too many waiting: five people are waiting for her answer.
      const full = await okNow(hana.handle, cust.jar);
      const five = [ann, ben, cy, dee, eve];
      for (const asker of five) {
        await askByFunction(asker, hana.id);
        await pause(5);
      }
      check("with five people waiting her page says she is not available", (await nowSummary(hana.handle, 15, cust.jar)).body?.kind === "gone" && (await nowOf(hana.jar)).body?.requests.list.length === 5);
      await refusedWith("too many waiting: refused", () => sendNow(hana.handle, full, cust.jar), "This host is not available right now.");
      for (const asker of five) await db.update(schema.bookings).set({ stage: "taken_back", endedAt: new Date() }).where(and(eq(schema.bookings.customerId, asker.id), eq(schema.bookings.hostId, hana.id), eq(schema.bookings.stage, "waiting")));
      await db.delete(schema.busyEntries).where(inArray(schema.busyEntries.userId, five.map((asker) => asker.id)));

      // No length fits: a call of her own begins in ten minutes.
      const noFit = await okNow(hana.handle, cust.jar);
      const soon = await B.createTestCall({ hostId: hana.id, customerId: eve.id, startsAt: new Date(Date.now() + 10 * MINUTE), endsAt: new Date(Date.now() + 40 * MINUTE), pricePer15Cents: 0, freeCancelMinutes: 0 });
      check("with a call of her own in ten minutes no length fits, and her page says she is not available", (await nowSummary(hana.handle, 15, cust.jar)).body?.kind === "gone");
      await refusedWith("no length fits: refused", () => sendNow(hana.handle, noFit, cust.jar), "This host is not available right now.");
      const [soonBooking] = await db.select().from(schema.bookings).where(eq(schema.bookings.callId, soon.callId));
      await db.delete(schema.busyEntries).where(eq(schema.busyEntries.bookingId, soonBooking.id));
      await db.delete(schema.bookings).where(eq(schema.bookings.id, soonBooking.id));
      await db.delete(schema.calls).where(eq(schema.calls.id, soon.callId));

      // The daily limit: every try of the last 24 hours counts, also ones taken back.
      const tries = (await Promise.all(Array.from({ length: 10 }, () => pastTry(cust.id, other.id, {})))).flat();
      await refusedWith("the eleventh try of the day is refused", async () => sendNow(hana.handle, await okNow(hana.handle, cust.jar), cust.jar), "You have asked for a lot of calls today.");
      await db.delete(schema.bookings).where(inArray(schema.bookings.id, tries.map((one) => one.id)));

      // A paused customer cannot ask at all.
      await db.update(schema.user).set({ pausedAt: new Date() }).where(eq(schema.user.id, cust.id));
      const pausedLook = await nowSummary(hana.handle, 15, cust.jar);
      const pausedSend = await asApp(`/api/app/hosts/${hana.handle}/now`, { jar: cust.jar, body: { length: 15, requestKey: randomUUID(), seen: { price: 0 } } });
      await db.update(schema.user).set({ pausedAt: null }).where(eq(schema.user.id, cust.id));
      check("a customer whose account is paused cannot ask, and is told they are paused", refusal(pausedLook.reply) === "paused" && refusal(pausedSend) === "paused");

      // A paid call now: the box, the price that was shown, and an open bank dispute.
      await N.setAvailableNow({ hostId: paid.id, on: true, now: new Date() });
      staying.add(paid.id);
      const paidLook = await okNow(paid.handle, cust.jar, null);
      check("a paid call now has no length and is paid for afterwards: the price by the minute, and the words beside the box with their version", paidLook.payAfter === true && paidLook.price.includes("a minute") && paidLook.button === "Save my card and ask now" && (paidLook.cardTerms ?? "").includes("no fixed length") && paidLook.cardTermsVersion === PAY_AFTER_CARD_VERSION && paidLook.seen.price === 2000, JSON.stringify({ price: paidLook.price, button: paidLook.button, payAfter: paidLook.payAfter }));
      await refusedWith("without the tick nothing is sent", () => sendNow(paid.handle, paidLook, cust.jar, { cardTerms: false }), "Please tick the box about your card");
      await refusedWith("nor with a tick given for other words", async () => sendNow(paid.handle, await okNow(paid.handle, cust.jar, null), cust.jar, { cardTermsVersion: "an-older-wording" }), "The words about your card have changed");
      await refusedWith("nor from a screen that showed another price", async () => sendNow(paid.handle, await okNow(paid.handle, cust.jar, null), cust.jar, { seen: { price: 1500 } }), "price changed");
      const disputedKey = await okNow(paid.handle, cust.jar, null);
      const disputed = await whileDisputed(cust.id, paid.id, () => sendNow(paid.handle, disputedKey, cust.jar));
      check("with an open bank dispute a paid call now is refused, in the app's sentence, which names no bank and no dispute", refusal(disputed) === "not_valid" && sentence(disputed) === STOPPED_IN_APP && !/bank|dispute/i.test(disputed.text), sentence(disputed));
      const onWebsite = await refusalWhileDisputed(cust.id, paid.id, () => askByFunction(custAsPerson, paid.id, 2000));
      check("the website's own function keeps its sentence, which says why", onWebsite === STOPPED_WHILE_OPEN, onWebsite ?? "it went through");
      // And one that goes through: it stands at its card step, with its period, and the app is offered the card step.
      const paidPeriod = (await calendarOf(paid.id)).availablePeriod;
      const paidSent = await sendNow(paid.handle, await okNow(paid.handle, cust.jar, null), cust.jar);
      const paidRow = await row((paidSent.json as AppBookSent | null)?.id ?? randomUUID());
      const paidPage = await requestPage(paidRow?.id ?? randomUUID(), cust.jar);
      check("a paid request for a call now stands at its card step, and already carries its period", paidSent.status === 200 && paidRow?.stage === "card" && paidRow.source === "now" && paidRow.totalCents === 2000 && paidRow.nowPeriod === paidPeriod && isUuid(paidPeriod) && paidPage.body?.card !== null && paidPage.body?.countdown === null, paidSent.text.slice(0, 160));

      // The box on her own screen (plans/151, part 5b): the card right there with no box to tick, and a saved card in one step.
      const { stripe } = await import("../src/lib/payments/stripe");
      const { stripeCustomerFor } = await import("../src/lib/payments/hold");
      const S = await import("../src/lib/booking/saved-cards");
      const boxer = await newPerson("boxer");
      const boxerAsPerson = { id: boxer.id, name: boxer.name, email: boxer.email };
      const saveFor = async (testCard: string) => {
        const method = await stripe().paymentMethods.attach(testCard, { customer: await stripeCustomerFor(boxerAsPerson) });
        await db.transaction((tx) => S.keepCard(tx, { userId: boxer.id, paymentMethodId: method.id, card: method.card, version: PAY_AFTER_CARD_VERSION, now: new Date() }));
        return (await db.select().from(schema.savedCards).where(eq(schema.savedCards.stripePaymentMethodId, method.id)))[0];
      };
      const inBox = (s: Now, savedCardId?: string) => sendNow(paid.handle, s, boxer.jar, { cardTerms: true, cardTermsVersion: s.box?.version, ...(savedCardId ? { savedCardId } : {}) });
      const emptyBox = await okNow(paid.handle, boxer.jar, null);
      check(
        "the summary carries the box: its line, its button, the wording a press agrees to, Stripe's public key, and no card yet",
        emptyBox.box?.version === PAY_AFTER_CARD_VERSION && emptyBox.box.button === NOW_WORDS.callNow && emptyBox.box.nothing === NOW_WORDS.nothingNow && /^pk_test_/.test(emptyBox.box.card.publishableKey) && emptyBox.box.card.saved.length === 0 && emptyBox.box.card.full === null && emptyBox.box.card.termsNew.includes("save this card"),
        JSON.stringify(emptyBox.box ?? null).slice(0, 160),
      );
      const strict = await saveFor("pm_card_authenticationRequired");
      const strictBox = await okNow(paid.handle, boxer.jar, null);
      check("a saved card stands in the box under its own words", strictBox.box?.card.saved.length === 1 && strictBox.box.card.saved[0].id === strict.id && strictBox.box.card.saved[0].terms.includes(`ending ${strict.last4}`) && !strictBox.box.card.saved[0].terms.includes("save this card"));
      await refusedWith("a card that is not in this person's account is refused, and nothing is made", async () => inBox(await okNow(paid.handle, boxer.jar, null), randomUUID()), "no longer in your account");
      check("and something that is no card's name at all is not looked at", refusal(await inBox(await okNow(paid.handle, boxer.jar, null), "pm_card_visa")) === "not_valid");
      const toApprove = await inBox(strictBox, strict.id);
      const approveBody = toApprove.json as AppBookSent | null;
      const approveRow = await row(approveBody?.id ?? randomUUID());
      const approveAgain = (await inBox(strictBox, strict.id)).json as AppBookSent | null;
      const approvePage = await requestPage(approveRow?.id ?? randomUUID(), boxer.jar);
      check(
        "a saved card whose bank wants to be asked: the answer carries the bank's step, the same sending again finds the same one, the host is not asked yet, and the request's screen offers no card form",
        toApprove.status === 200 && /^seti_[A-Za-z0-9]+_secret_[A-Za-z0-9]+$/.test(approveBody?.approve?.clientSecret ?? "") && /^pk_test_/.test(approveBody?.approve?.publishableKey ?? "") && approveAgain?.id === approveBody?.id && approveAgain?.approve?.clientSecret === approveBody?.approve?.clientSecret && approveRow?.stage === "card" && approveRow.stripePaymentMethodId === strict.stripePaymentMethodId && approvePage.body?.card === null && approvePage.body?.stage === "card",
        toApprove.text.slice(0, 160),
      );
      // Another saved card, which needs no approval: asking again takes the place of the one that waits for its bank.
      const visa = await saveFor("pm_card_visa");
      const oneStep = await inBox(await okNow(paid.handle, boxer.jar, null), visa.id);
      const oneBody = oneStep.json as AppBookSent | null;
      const oneRow = await row(oneBody?.id ?? randomUUID());
      check(
        "with a saved card that needs no approval the request is sent in one step: no card step, no bank's step, and the one before is over",
        oneStep.status === 200 && oneBody?.approve === undefined && oneRow?.stage === "waiting" && oneRow.stripePaymentMethodId === visa.stripePaymentMethodId && oneRow.cardConsentVersion === PAY_AFTER_CARD_VERSION && (await row(approveRow?.id ?? randomUUID()))?.stage === "ran_out",
        oneStep.text.slice(0, 160),
      );
      if (oneRow) await B.takeBack({ bookingId: oneRow.id, customerId: boxer.id, now: new Date() });
      // A saved card whose check ends with a "no" (here: the check that waited for the bank is called off at Stripe, which
      // a script can do; a bank's refusal ends the same way): the "no" is the answer, read in the box, and not an ended
      // request to open.
      const toRefuse = await okNow(paid.handle, boxer.jar, null);
      const begunRow = await row(((await inBox(toRefuse, strict.id)).json as AppBookSent | null)?.id ?? randomUUID());
      if (begunRow?.stripeSetupIntentId) await stripe().setupIntents.cancel(begunRow.stripeSetupIntentId);
      const refusedSent = await inBox(toRefuse, strict.id);
      const refusedRow = await row(begunRow?.id ?? randomUUID());
      check(
        "a saved card whose check ends with a \"no\": the answer is the refusal with its sentence, the request that was begun has ended, and nothing went to the host",
        begunRow?.stage === "card" && refusal(refusedSent) === "not_valid" && refusedSent.text.includes("This card could not be checked. Choose another card.") && refusedRow?.stage === "ran_out" && refusedRow.endedAt !== null,
        `${refusedSent.status} ${refusedSent.text.slice(0, 160)} ${refusedRow?.stage}`,
      );
      const afterRefusal = await inBox(await okNow(paid.handle, boxer.jar, null), visa.id);
      const afterRow = await row((afterRefusal.json as AppBookSent | null)?.id ?? randomUUID());
      check("and the next press, with another card, is a new request that is sent", afterRefusal.status === 200 && afterRow?.stage === "waiting", afterRefusal.text.slice(0, 160));
      if (afterRow) await B.takeBack({ bookingId: afterRow.id, customerId: boxer.id, now: new Date() });
      // The check's two cards leave the account, and Stripe, with it.
      for (const card of [strict, visa]) await S.removeCard(boxer.id, card.id, new Date());
      await S.deleteLeftCards(new Date(Date.now() + 86_400_000), boxer.id);
      await stopStaying(paid.id);
      await offClean(paid.id);
    }

    // ----------------------------------------------------------------------
    console.log("\n5. The host answers: decline, decline and block, accept");
    {
      await offClean(hana.id);
      await nowStep("on", hana.jar);
      const toDecline = await askByFunction(ann, hana.id);
      const declined = await nowStep("decline", hana.jar, { id: toDecline.id });
      check("Decline: the request ends, and the answer is the screen as it stands, with what was done", declined.reply.status === 200 && keys(declined.answered) === "blockAgain,callId,notice,now" && declined.answered?.callId === null && declined.answered.notice === NOW_WORDS.declined && declined.answered.blockAgain === null && declined.answered.now.requests.list.length === 0 && declined.answered.now.on?.mine === true && (await row(toDecline.id)).stage === "declined");
      const twice = await nowStep("decline", hana.jar, { id: toDecline.id });
      check("declined a second time it says the request no longer waits", refusal(twice.reply) === "not_valid" && sentence(twice.reply) === "This request is no longer waiting for an answer.");

      const toBlock = await askByFunction(ben, hana.id);
      const blocked = await nowStep("block", hana.jar, { id: toBlock.id });
      const blockRows = async (blockedId: string) => (await db.select().from(schema.blocks).where(and(eq(schema.blocks.blockerId, hana.id), eq(schema.blocks.blockedId, blockedId)))).length;
      check("Decline and block: declined, and the person is blocked", blocked.reply.status === 200 && blocked.answered?.notice === NOW_WORDS.declinedAndBlocked && (await row(toBlock.id)).stage === "declined" && (await blockRows(ben.id)) === 1);
      // The decline went through earlier and only the block is left to do: asked for again, it blocks.
      const laterBlock = await askByFunction(cy, hana.id);
      await nowStep("decline", hana.jar, { id: laterBlock.id });
      const blockOnly = await nowStep("block", hana.jar, { id: laterBlock.id });
      check("\"Decline and block\" asked for after the decline went through still blocks", blockOnly.reply.status === 200 && blockOnly.answered?.notice === NOW_WORDS.declinedAndBlocked && (await blockRows(cy.id)) === 1 && (await row(laterBlock.id)).stage === "declined");

      // A host who has gone cannot accept.
      const tooLate = await askByFunction(dee, hana.id);
      await stopStaying(hana.id);
      await seenAgo(hana.id, NOW.presenceSeconds + 1);
      const gone = await nowStep("accept", hana.jar, { id: tooLate.id });
      check("a host whose period has lapsed cannot accept what was asked in it", refusal(gone.reply) === "not_valid" && sentence(gone.reply) === "You are no longer available, so this request cannot be accepted." && (await row(tooLate.id)).callId === null);
      await offClean(hana.id);

      // Accept: the call is made, the period ends, and the customer's screen has the call to open.
      await nowStep("on", hana.jar);
      staying.add(hana.id);
      const mine = (await sendNow(hana.handle, await okNow(hana.handle, cust.jar), cust.jar)).json as AppBookSent;
      const watching = await requestPage(mine.id, cust.jar);
      const accepted = await nowStep("accept", hana.jar, { id: mine.id });
      const callId = accepted.answered?.callId ?? "";
      const after = await row(mine.id);
      const [call] = await db.select().from(schema.calls).where(eq(schema.calls.id, isUuid(callId) ? callId : randomUUID()));
      check("Accept: the call exists, is charged for the time together, and starts at that moment (plans/151)", accepted.reply.status === 200 && isUuid(callId) && accepted.answered?.notice === null && after.stage === "accepted" && after.callId === callId && call?.billing === "together" && Math.abs(call.startsAt.getTime() - (Date.now() + NOW.startAfterSeconds * 1000)) < 15_000, accepted.reply.text.slice(0, 160));
      check("accepting ended the period: the screen that comes back is off, and so is the row", accepted.answered?.now.on === null && (await calendarOf(hana.id)).availableUntil === null && (await calendarOf(hana.id)).availablePeriod === null);
      const seen = await requestPage(mine.id, cust.jar);
      check("the customer's screen, which was counting down, now has the call to open", watching.body?.countdown !== null && seen.body?.countdown === null && seen.body?.call?.id === callId && seen.body.stage === "accepted");
      // When this call is over she is available again, from her phone (plans/151, part 6).
      const during = await nowStep("again", hana.jar);
      const duringBody = during.reply.status === 200 ? (during.reply.json as AppNowAgain) : null;
      check("\"again\" while her call now runs: told to ask later, and nothing is switched", duringBody?.wait === true && duringBody.now.on === null && (await nowOf(hana.jar)).body?.again === undefined, `${during.reply.status} ${JSON.stringify(duringBody).slice(0, 120)}`);
      // The call would take both of them for the next quarter of an hour: their time is given back, so the cases below can go on.
      // (And the call itself is called off: it started at her "Accept" (plans/151), and a host with a call under way cannot switch on.)
      await db.delete(schema.busyEntries).where(eq(schema.busyEntries.bookingId, mine.id));
      await db.update(schema.calls).set({ cancelledAt: new Date() }).where(eq(schema.calls.id, callId));
      check("once the call is over, her phone's reading says so", (await nowOf(hana.jar)).body?.again === true);
      const onAgain = await nowStep("again", hana.jar);
      const onAgainBody = onAgain.reply.status === 200 ? (onAgain.reply.json as AppNowAgain) : null;
      check("\"again\" once it is over: she is available again, and this phone keeps it", onAgainBody?.wait === false && onAgainBody.now.on?.mine === true && (await calendarOf(hana.id)).availablePlace === `app:${PHONE}` && (await nowOf(hana.jar)).body?.again === undefined, `${onAgain.reply.status} ${JSON.stringify(onAgainBody?.now.on)} ${(await calendarOf(hana.id)).availablePlace}`);
      const second = await nowStep("again", hana.jar, {}, PHONE2);
      const secondBody = second.reply.status === 200 ? (second.reply.json as AppNowAgain) : null;
      check("asked again from another phone, the period that runs stays the first phone's", secondBody?.wait === false && secondBody.now.on?.mine === false && (await calendarOf(hana.id)).availablePlace === `app:${PHONE}`);
      await offClean(hana.id);
    }

    // ----------------------------------------------------------------------
    console.log("\n6. A pause, before its tidying-up has run");
    {
      await db.update(schema.user).set({ pausedAt: new Date() }).where(eq(schema.user.id, hana.id));
      check("a host whose account is paused cannot switch on, and is told she is paused", refusal((await nowStep("on", hana.jar)).reply) === "paused" && refusal((await nowOf(hana.jar)).reply) === "paused" && (await calendarOf(hana.id)).availableUntil === null);
      await db.update(schema.user).set({ pausedAt: null }).where(eq(schema.user.id, hana.id));

      await nowStep("on", hana.jar);
      const instant = await askByFunction(dee, hana.id);
      const times = await B.openTimes((await B.offerOf(hana.id))!, 30, new Date());
      const booked = (await B.askForCall({ customer: eve, hostId: hana.id, startsAt: times[10], lengthMinutes: 30, note: "", requestKey: randomUUID(), agreedToCardTerms: false, seen: { pricePer15Cents: 0, freeCancelMinutes: 0 }, now: new Date() })).booking;
      const listOf = async () => ((await asApp("/api/app/requests", { jar: hana.jar })).json as AppRequests).groups.flatMap((group) => group.requests);
      check("both requests are in her lists to begin with", (await nowOf(hana.jar)).body?.requests.list.some((one) => one.id === instant.id) === true && (await listOf()).filter((one) => one.id === instant.id || one.id === booked.id).length === 2);

      // The customer of the instant request is paused a moment ago: the pause is written straight into the database.
      await db.update(schema.user).set({ pausedAt: new Date() }).where(eq(schema.user.id, dee.id));
      const during = await nowOf(hana.jar);
      const duringList = await asApp("/api/app/requests", { jar: hana.jar });
      check("the paused customer's request is in no list of hers and in no number, and his name is nowhere", during.reply.status === 200 && during.body?.requests.list.length === 0 && during.body.requests.heading === "Asking for a call now (0)" && !during.reply.text.includes(dee.name) && duringList.status === 200 && !duringList.text.includes(dee.name) && !duringList.text.includes(instant.id) && (await row(instant.id)).stage === "waiting", during.reply.text.slice(0, 160));
      const refusedAccept = await nowStep("accept", hana.jar, { id: instant.id });
      check("and it cannot be accepted", refusal(refusedAccept.reply) === "not_valid" && (await row(instant.id)).callId === null, sentence(refusedAccept.reply));
      await db.update(schema.user).set({ pausedAt: null }).where(eq(schema.user.id, dee.id));
      check("with the pause lifted it is back", (await nowOf(hana.jar)).body?.requests.list.some((one) => one.id === instant.id) === true);

      // The host herself is paused a moment ago.
      const open = (await requestPage(booked.id, hana.jar)).body;
      const web = await asBrowser(`/bookings/${booked.id}`, { jar: hana.jar });
      // (The website's own page of a request is only a way on since plans/141, part 2: it shows nothing of the customer itself.)
      const onward = (reply: Reply) => reply.status >= 300 && reply.status < 400 && !reply.text.includes("Their ID") && !reply.text.includes("Their rating as a customer");
      check("before the pause, one request's own screen has the customer's ID mark and rating line in the app; the website's old page only sends her on", open?.host?.idConfirmed === true && open.host.ratingWords === "Rating: New" && onward(web), `website ${web.status}`);
      await db.update(schema.user).set({ pausedAt: new Date() }).where(eq(schema.user.id, hana.id));
      const hersList = await asApp("/api/app/requests", { jar: hana.jar });
      const hersBooked = (await requestPage(booked.id, hana.jar)).body;
      const hersInstant = (await requestPage(instant.id, hana.jar)).body;
      const hersWeb = await asBrowser(`/bookings/${booked.id}`, { jar: hana.jar });
      await db.update(schema.user).set({ pausedAt: null }).where(eq(schema.user.id, hana.id));
      check("a paused host's lists are empty", hersList.status === 200 && (hersList.json as AppRequests).groups.length === 0 && !hersList.text.includes(eve.name) && !hersList.text.includes(dee.name));
      const bare = (host: AppBooking["host"] | undefined) => host !== null && host !== undefined && host.rating === null && host.ratingWords === null && host.idConfirmed === false && host.photoId === null;
      check("and one request's own screen sends her no rating, no ID mark and no photo, for a booked request and for an instant one", bare(hersBooked?.host) && bare(hersInstant?.host) && hersBooked?.host?.customerName === eve.name && hersBooked.host.answer?.accept === null && hersInstant?.host?.answer === null, JSON.stringify(hersBooked?.host).slice(0, 200));
      check("the website's old page of the request shows her neither of the two either", onward(hersWeb), `website ${hersWeb.status}`);
      // The same for a customer who is paused: the host's page of his booked request.
      await db.update(schema.user).set({ pausedAt: new Date() }).where(eq(schema.user.id, eve.id));
      const custPausedWeb = await asBrowser(`/bookings/${booked.id}`, { jar: hana.jar });
      await db.update(schema.user).set({ pausedAt: null }).where(eq(schema.user.id, eve.id));
      check("nor while its customer is paused", onward(custPausedWeb), `website ${custPausedWeb.status}`);
      await offClean(hana.id);
    }

    // ----------------------------------------------------------------------
    console.log("\n7. \"Available now\" switched off for the apps");
    {
      await N.setAvailableNow({ hostId: hana.id, on: true, now: new Date(), place: `app:${PHONE}` });
      const usable = await okNow(hana.handle, cust.jar);
      const asked = async () => (await db.select().from(schema.bookings).where(and(eq(schema.bookings.customerId, cust.id), eq(schema.bookings.source, "now")))).length;
      const before = await asked();
      await setSwitches({ appAvailableNow: false });
      const start = (await asApp("/api/app/start", { jar: hana.jar })).json as AppStart;
      check("the app is told so when it opens", start.switches.availableNow === false);
      check("the host's switch refuses: reading, switching on, \"still here\", switching off, answering", [await nowOf(hana.jar).then((got) => got.reply), (await nowStep("on", hana.jar)).reply, (await nowStep("here", hana.jar)).reply, (await nowStep("off", hana.jar)).reply, (await nowStep("accept", hana.jar, { id: randomUUID() })).reply].every((reply) => refusal(reply) === "switched_off"));
      check("the customer's button refuses: reading and sending", refusal((await nowSummary(hana.handle, 15, cust.jar)).reply) === "switched_off" && refusal(await sendNow(hana.handle, usable, cust.jar)) === "switched_off" && (await asked()) === before);
      const page = (await asApp(`/api/app/hosts/${hana.handle}`, { jar: cust.jar })).json as AppHostPage;
      check("and her page in the app does not say \"available now\", though she is", page.now === null && (await B.instantOffer(hana.id, new Date())) !== null);
      await setSwitches({ appAvailableNow: true });
      check("switched on again, the switch is there again", (await nowOf(hana.jar)).body?.on?.mine === true && ((await asApp("/api/app/start", { jar: hana.jar })).json as AppStart).switches.availableNow === true);
      await offClean(hana.id);
    }

    // ----------------------------------------------------------------------
    console.log("\n8. The rule above all others");
    {
      const about = /project|contribut|diary|\btips?\b/i;
      // (The opening answer is left out: it carries the founder's switch named "tips", which the app needs and prints nowhere.)
      const wrong = answered.filter((one) => !one.path.startsWith("/api/app/start") && about.test(one.text));
      check(`none of the ${answered.length} answers the door gave in this run is about a project, a contribution, a diary or a tip`, answered.length > 40 && wrong.length === 0, wrong.map((one) => one.path).join(" "));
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
    if (callIds.length) await db.delete(schema.calls).where(inArray(schema.calls.id, callIds));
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
    await db.delete(schema.weeklyHours).where(inArray(schema.weeklyHours.hostId, ids));
    await db.delete(schema.hostCalendars).where(inArray(schema.hostCalendars.userId, ids));
    await db.delete(schema.hostSettings).where(inArray(schema.hostSettings.userId, ids));
    // (The confirmed account of the heading's check, also when that part stopped half way: the person could not be removed with it.)
    await db.delete(schema.socialAccounts).where(inArray(schema.socialAccounts.userId, ids));
    await db.delete(schema.hostProfiles).where(inArray(schema.hostProfiles.userId, ids));
    await db.delete(schema.emailOutbox).where(like(schema.emailOutbox.to, `appnow-${RUN}-%`));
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
