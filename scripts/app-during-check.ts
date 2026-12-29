/**
 * Testing tool: asks the app running on this computer for what the phone app does during a call,
 * the way the phone app does, and checks it (plans/45-phone-apps/09b-during-the-call.md): the
 * notes about connection quality sent to the app's own address (accepted, and refused for a
 * stranger, outside the room's time, or too large; a note sent twice kept once); a call with one
 * person in the app and one on the website, whose refund summary holds both people's grades; and
 * more time asked and answered the app's way: on a free call, by card, with the bank refusing,
 * from a membership's month, with the way changed meanwhile, with memberships off for the apps,
 * for a customer with a bank dispute, and on a call that is ended with "End call now" while a
 * request waits.
 *
 * More time can only be asked in a call's last 2 minutes, by the server's own clock. So
 * each of those calls is written to end about a minute and a half from the moment it is made, and
 * its checks run at once. A website that answers very slowly (its first answers after a start,
 * say) can make such a call run out under a check: run the script again then.
 *
 * It places holds at Stripe with test cards and pays one month of a test membership, so it runs
 * only with Stripe's test key (start the app it talks to with the same `.env.local`), and it asks
 * the video service to close the room of the call it ends. It changes the founder's switches and
 * puts them back, and empties the attempt limits, so it only runs against a database made for
 * checking (its name must end in "_check"). It removes what it made, here and at Stripe. It never
 * prints a secret.
 *
 * Usage: DATABASE_URL=…/something_check npx tsx scripts/app-during-check.ts [--app=http://localhost:3000]
 */
import { config } from "dotenv";
config({ path: ".env.local", quiet: true });

import { randomBytes, randomUUID } from "node:crypto";
import http from "node:http";
import { and, desc, eq, inArray, like, or, sql } from "drizzle-orm";
import { APP_ORIGIN } from "../src/lib/auth-rules";
import { APP_HEADER, SIGN_IN_HEADER } from "../src/lib/app-door/rules";
import type { AppCallLive, AppMoreTime, Refusal } from "../src/lib/app-door/types";
import { CARD_CONSENT_VERSION } from "../src/lib/booking/rules";
import { extensionPriceCents } from "../src/lib/extend/rules";
import { asksSaid, choiceSaid, endedSaid, ENGLISH_MORE_TIME as ENGLISH_BAR, MORE_TIME_WORDS, otherRangeSaid, shownFor, smallSaid, waitingSaid, type MoreTimeChoices } from "../src/lib/extend/words";
import { NOT_ASKED_IN_APP } from "../src/lib/app-door/more-time";
import { TERMS_VERSION } from "../src/lib/terms";
import { cameEarly } from "./came-early";
import { requireLocalDatabase } from "./local-only";
import { whileDisputed } from "./stopped-customer";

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
      // (A connection that breaks after the first lines of the answer says so here, not on the request.)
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
const refusal = (reply: Reply) => (reply.json as Refusal | null)?.error?.code ?? `no code, status ${reply.status}`;
const sentence = (reply: Reply) => (reply.json as Refusal | null)?.error?.message ?? `no sentence, status ${reply.status}`;
const keys = (value: unknown) => Object.keys((value ?? {}) as object).sort().join(",");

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
  const { placeHoldWithSavedCard, startHold, stripeCustomerFor } = await import("../src/lib/payments/hold");
  const { ownPaymentOf } = await import("../src/lib/payments/own");
  const B = await import("../src/lib/booking/bookings");
  const X = await import("../src/lib/extend/extend");
  const J = await import("../src/lib/membership/join");
  const C = await import("../src/lib/membership/charge");
  const MB = await import("../src/lib/membership/book");
  const { MEMBERSHIP_WORDING_VERSION } = await import("../src/lib/membership/wording");
  const { STOPPED_IN_APP, STOPPED_WHILE_OPEN } = await import("../src/lib/disputes/paying");
  const { loadSummary } = await import("../src/lib/refunds/requests");
  const { setSwitches, switches } = await import("../src/lib/safety/switches");
  await db.delete(schema.rateLimit);

  const now = new Date();
  const made: string[] = [];
  const months = schema.membershipMonths;
  type Person = { id: string; name: string; email: string; jar: Jar };
  /** Signs up the app's way, confirms the email in a browser, finishes "18 and terms" (pretended), and signs in the app's way. */
  async function newPerson(name: string): Promise<Person> {
    const person = { name: `Caller ${name} ${RUN}`, email: `appduring-${RUN}-${name}@example.test`, password: randomBytes(12).toString("base64url"), jar: new Map() as Jar };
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
  const callRow = async (id: string) => (await db.select().from(schema.calls).where(eq(schema.calls.id, id)))[0];
  const bookingOf = async (callId: string) => (await db.select().from(schema.bookings).where(eq(schema.bookings.callId, callId)))[0];
  const requestsOf = (callId: string) => db.select().from(schema.callExtensions).where(eq(schema.callExtensions.callId, callId)).orderBy(schema.callExtensions.createdAt);
  const paymentOfRequest = async (extensionId: string) => (await db.select().from(schema.payments).where(eq(schema.payments.extensionId, extensionId)))[0];
  /** A call written straight to the database, with no booking behind it: for the notes about the connection, which need none. `startsIn` in minutes; negative is in the past. */
  async function plainCall(hostId: string, customerId: string, options: { startsIn: number; minutes?: number; cancelled?: boolean }) {
    const startsAt = new Date(Math.ceil((Date.now() + options.startsIn * MINUTE) / 1000) * 1000);
    const [call] = await db
      .insert(schema.calls)
      .values({ hostId, customerId, startsAt, endsAt: new Date(startsAt.getTime() + (options.minutes ?? 30) * MINUTE), roomName: `appduring-${randomUUID()}`, pricePer15Cents: 0, freeCancelMinutes: 0, ...(options.cancelled ? { cancelledAt: now, cancelledBy: "customer" } : {}) })
      .returning();
    return call;
  }
  /**
   * A 15-minute call with its booking, made the way the admin test page makes one, that ends 88 seconds from now:
   * asking for more time is open at once (it opens with 2 minutes left and closes with 15 seconds left).
   */
  async function callNearItsEnd(hostId: string, customerId: string, pricePer15Cents: number) {
    const endsAt = new Date(Math.floor(Date.now() / 1000) * 1000 + 88_000);
    const { callId } = await B.createTestCall({ hostId, customerId, startsAt: new Date(endsAt.getTime() - 15 * MINUTE), endsAt, pricePer15Cents, freeCancelMinutes: 0 });
    return callRow(callId);
  }
  /** Once a call's checks are done its two people are free again for the next one: what it reserved in their calendars is let go. */
  async function setFree(callId: string) {
    const booking = await bookingOf(callId);
    if (booking) await db.delete(schema.busyEntries).where(eq(schema.busyEntries.bookingId, booking.id));
  }
  const live = async (id: string, jar?: Jar) => {
    const reply = await asApp(`/api/app/calls/${id}/live`, { jar });
    const body = reply.status === 200 ? (reply.json as AppCallLive) : null;
    return { reply, body, more: body?.moreTime ?? null };
  };
  const step = (id: string, name: string, jar?: Jar, body: unknown = {}) => asApp(`/api/app/calls/${id}/${name}`, { jar, body });
  /** Asks for more time as the app does: with exactly what the server said about that choice. */
  const askAs = (id: string, jar: Jar | undefined, choice: { minutes: number; shown: unknown }) => step(id, "more-time", jar, { minutes: choice.minutes, shown: choice.shown });
  const choiceOf = (more: AppMoreTime | null, minutes: number) => more?.ask?.choices.find((choice) => choice.minutes === minutes);
  const labels = (more: AppMoreTime | null) => (more?.ask?.choices ?? []).map((choice) => choice.label).join(" | ");
  /** "Other", a number the customer types: the entry the server sent for that number, which the app sends back as it came. */
  const otherOf = (more: AppMoreTime | null, minutes: number) => more?.ask?.other?.choices.find((choice) => choice.minutes === minutes);
  /** The numbers that can be typed, as "5-60" when they are one unbroken run of whole numbers (else listed, so a gap shows). */
  const otherRun = (more: AppMoreTime | null) => {
    const minutes = (more?.ask?.other?.choices ?? []).map((choice) => choice.minutes);
    return minutes.length > 0 && minutes.every((one, index) => one === minutes[0] + index) ? `${minutes[0]}-${minutes[minutes.length - 1]}` : minutes.join(",");
  };
  /**
   * Whether every number that can be typed is written as the website writes a choice of that many minutes on a call
   * like this one (its words, and what goes back with the press), with the words for the field around them, and
   * whether a quick choice's number says there exactly what its button says.
   */
  const otherAsWritten = (more: AppMoreTime | null, choices: MoreTimeChoices) => {
    const same = (one: unknown, two: unknown) => JSON.stringify(one) === JSON.stringify(two);
    const other = more?.ask?.other;
    if (!other || other.label !== MORE_TIME_WORDS.other || other.fieldLabel !== MORE_TIME_WORDS.otherLabel || other.ask !== MORE_TIME_WORDS.ask) return false;
    if (other.range !== otherRangeSaid(ENGLISH_BAR, other.choices[0]?.minutes, other.choices[other.choices.length - 1]?.minutes)) return false;
    return other.choices.every((choice) => choice.label === choiceSaid(ENGLISH_BAR, choices, choice.minutes) && same(choice.shown, shownFor(choices, choice.minutes) ?? null)) && (more?.ask?.choices ?? []).every((quick) => same(otherOf(more, quick.minutes), quick));
  };
  /** A batch of notes as a call screen sends it. */
  const batch = (connectionId: string, notes: Array<[about: "me" | "other", grade: string, seq: number, secondsAgo?: number]>) => ({ connectionId, notes: notes.map(([about, grade, seq, secondsAgo]) => ({ about, grade, seq, seenAt: Date.now() - (secondsAgo ?? 5) * 1000 })) });
  const notesOf = (callId: string) => db.select().from(schema.qualityNotes).where(eq(schema.qualityNotes.callId, callId));

  const before = await switches();
  try {
    const host = await newPerson("host");
    const cust = await newPerson("cust");
    const second = await newPerson("second");
    const member = await newPerson("member");
    const stranger = await newPerson("stranger");
    const handle = `ad${RUN}host`;
    const hostName = `Dora During ${RUN}`;
    // A host with a page, who can be paid (marked so: a payout account cannot be made ready from a script), a
    // calendar open every day, and a membership of 2 hours at $7.50 per 15 minutes.
    await db.insert(schema.hostProfiles).values({ userId: host.id, handle, handleKey: handle, displayName: hostName, pricePer15Cents: 2000, status: "approved", usConfirmedAt: now });
    await db.insert(schema.hostSettings).values({ userId: host.id, payoutsReady: true }).onConflictDoUpdate({ target: schema.hostSettings.userId, set: { payoutsReady: true } });
    await db.insert(schema.hostCalendars).values({ userId: host.id, timeZone: "America/New_York", lengths: "30", noticeHours: 24, noticeMinutes: 1440, horizonWeeks: 2, breakMinutes: 5 });
    await db.insert(schema.weeklyHours).values([1, 2, 3, 4, 5, 6, 7].map((weekday) => ({ hostId: host.id, weekday, startMinute: 540, endMinute: 720 })));
    await db.insert(schema.membershipOffers).values({ hostId: host.id, on: true, pricePer15Cents: 750, includedMinutes: 120 });
    // Memberships on for this host and for the apps, and nothing switched off that the checks need. Put back at the end.
    await setSwitches({ memberships: "named", membershipsHosts: [...new Set([...before.membershipsHosts, host.id])], appMemberships: "on", requestsOff: false, joiningOff: false });

    // A free call that is under way (it began 2 minutes ago), one far ahead, one cancelled, one over.
    const open = await plainCall(host.id, cust.id, { startsIn: -2 });
    const ahead = await plainCall(host.id, cust.id, { startsIn: 3 * 60 });
    const gone = await plainCall(host.id, cust.id, { startsIn: -2, cancelled: true });
    const over = await plainCall(host.id, cust.id, { startsIn: -90, minutes: 30 });
    const notesTo = (id: string, jar: Jar | undefined, body: unknown) => asApp(`/api/app/calls/${id}/quality`, { jar, body });

    // The website's first answer from an address can take seconds (it puts the address together then). Each address
    // the timed checks below use is asked once here, so that none of them spends a call's last minute on that.
    await live(open.id, cust.jar);
    await step(open.id, "more-time", cust.jar, { minutes: 5, shown: null });
    await step(open.id, "more-time-answer", host.jar, { extensionId: randomUUID(), accept: false });
    await asBrowser(`/api/calls/${open.id}/extend`, { jar: cust.jar, body: { minutes: 5 } });
    await asBrowser(`/api/calls/${open.id}/live`, { jar: cust.jar });

    // ----------------------------------------------------------------------
    console.log("\n1. The notes about connection quality, sent the app's way");
    {
      const connection = `check-${RUN}-cust`;
      const sent = await notesTo(open.id, cust.jar, batch(connection, [["me", "good", 0, 20], ["other", "poor", 1, 20]]));
      const saved = await notesOf(open.id);
      check("the customer's notes are accepted, with nothing in the answer but that they arrived", sent.status === 204 && sent.text === "" && String(sent.headers["cache-control"]).includes("no-store"), `${sent.status} ${sent.text.slice(0, 80)}`);
      check("each is saved about the right person, worked out on the server: \"me\" is the customer, \"other\" the host", saved.length === 2 && saved.every((note) => note.reporterId === cust.id && note.connectionId === connection) && saved.find((note) => note.seq === 0)?.aboutId === cust.id && saved.find((note) => note.seq === 0)?.grade === "good" && saved.find((note) => note.seq === 1)?.aboutId === host.id && saved.find((note) => note.seq === 1)?.grade === "poor", JSON.stringify(saved.map((note) => [note.seq, note.grade])));
      const again = await notesTo(open.id, cust.jar, batch(connection, [["me", "good", 0, 20], ["other", "poor", 1, 20]]));
      check("the same notes sent twice are kept once, and the second sending still succeeds", again.status === 204 && (await notesOf(open.id)).length === 2, `${again.status}`);
      check("nobody signed in, a stranger and a browser are refused", refusal(await notesTo(open.id, undefined, batch(connection, [["me", "good", 5]]))) === "not_signed_in" && (await notesTo(open.id, stranger.jar, batch(`check-${RUN}-else`, [["me", "good", 0]]))).status === 404 && refusal(await asBrowser(`/api/app/calls/${open.id}/quality`, { jar: cust.jar, body: batch(connection, [["me", "good", 5]]) })) === "not_the_app");
      check("so is a call that does not exist, in the stranger's very answer", (await notesTo(randomUUID(), cust.jar, batch(connection, [["me", "good", 5]]))).status === 404 && (await notesTo("nothing", cust.jar, batch(connection, [["me", "good", 5]]))).status === 404);
      check("outside the room's time nothing is taken: before it opens, after the end, after a cancellation", (await notesTo(ahead.id, cust.jar, batch(connection, [["me", "good", 5]]))).status === 409 && (await notesTo(over.id, cust.jar, batch(connection, [["me", "good", 5]]))).status === 409 && (await notesTo(gone.id, cust.jar, batch(connection, [["me", "good", 5]]))).status === 409);
      const tooMany = batch(connection, Array.from({ length: 61 }, (_, index): ["me", string, number] => ["me", "good", 100 + index]));
      check("too large is refused: more notes than one sending holds, and more words than a sending may have", (await notesTo(open.id, cust.jar, tooMany)).status === 400 && (await notesTo(open.id, cust.jar, { ...batch(connection, [["me", "good", 5]]), filler: "x".repeat(21_000) })).status === 400);
      check("so is what a call screen never sends: a grade that is none, a name of a connection that is none, something that is no batch", (await notesTo(open.id, cust.jar, batch(connection, [["me", "superb", 5]]))).status === 400 && (await notesTo(open.id, cust.jar, batch("x", [["me", "good", 5]]))).status === 400 && (await notesTo(open.id, cust.jar, "notes")).status === 400);
      check("none of those left a note behind", (await notesOf(open.id)).length === 2 && (await notesOf(ahead.id)).length === 0);
      // A note whose time is outside the room's opening is dropped; the rest of its batch is kept.
      const mixed = await notesTo(open.id, cust.jar, { connectionId: connection, notes: [{ about: "me", grade: "good", seq: 2, seenAt: Date.now() - 2 * 60 * MINUTE }, { about: "me", grade: "excellent", seq: 3, seenAt: Date.now() - 4000 }] });
      const after = await notesOf(open.id);
      check("a note from outside the room's time is dropped, and the rest of its batch is kept", mixed.status === 204 && after.length === 3 && after.some((note) => note.seq === 3 && note.grade === "excellent") && !after.some((note) => note.seq === 2));
      await db.update(schema.user).set({ pausedAt: now }).where(eq(schema.user.id, cust.id));
      let paused: Reply = { status: 0, json: null, text: "not asked", headers: {} };
      try {
        paused = await notesTo(open.id, cust.jar, batch(connection, [["me", "poor", 4]]));
      } finally {
        await db.update(schema.user).set({ pausedAt: null }).where(eq(schema.user.id, cust.id));
      }
      check("someone whose account was paused a moment ago may still be in the call: their notes are taken, as on the website", paused.status === 204 && (await notesOf(open.id)).some((note) => note.seq === 4 && note.grade === "poor"), `${paused.status}`);
    }

    // ----------------------------------------------------------------------
    console.log("\n2. One person in the app, the other on the website");
    {
      const fromSite = await asBrowser(`/api/calls/${open.id}/quality`, { jar: host.jar, body: batch(`check-${RUN}-host`, [["me", "excellent", 0, 20], ["other", "good", 1, 20]]) });
      check("the host's notes go to the website's own address, as before", fromSite.status === 204, `${fromSite.status}`);
      check("that address still takes only what one of our own pages sent: the app's way is refused there", (await asApp(`/api/calls/${open.id}/quality`, { jar: cust.jar, body: batch(`check-${RUN}-cust`, [["me", "good", 9]]) })).status === 403);
      const { summary } = await loadSummary(await callRow(open.id));
      check(
        "a refund request's summary of that call holds both people's grades, each as their own screen and as the other's saw it",
        summary.anyNotes && summary.customer.ownBrowser.good > 0 && summary.host.otherBrowser.poor > 0 && summary.host.ownBrowser.excellent > 0 && summary.customer.otherBrowser.good > 0,
        JSON.stringify({ customer: [summary.customer.ownBrowser.reported, summary.customer.otherBrowser.reported], host: [summary.host.ownBrowser.reported, summary.host.otherBrowser.reported] }),
      );
    }

    // ----------------------------------------------------------------------
    console.log("\n3. More time on a free call: asked and accepted through the app");
    {
      const call = await callNearItsEnd(host.id, cust.id, 0);
      const id = call.id;
      const { reply, body, more } = await live(id, cust.jar);
      check("where the call stands now also says what there is about more time, and nothing else new", reply.status === 200 && keys(body) === "cancelled,endsAt,moreTime,safetyEnded,serverNow" && keys(more) === "answer,ask,words", `${reply.status} ${keys(body)}`);
      check("the customer is offered the choices that fit, in the website's words, with nothing to pay", more?.ask?.title === MORE_TIME_WORDS.title && labels(more) === "+5 min | +10 min | +15 min" && more.ask.choices.every((choice) => choice.shown === null && choice.busy === MORE_TIME_WORDS.asking) && more.ask.small === smallSaid(ENGLISH_BAR, { fits: 60, pricePer15Cents: 0 }) && more.words === null && more.answer === null, `${labels(more)} / ${more?.ask?.small}`);
      check("\"Other\": every whole number from 5 to 60 can be typed, each written as a quick choice of that number would be", otherRun(more) === "5-60" && otherAsWritten(more, { fits: 60, pricePer15Cents: 0 }) && more?.ask?.other?.choices.every((choice) => choice.busy === MORE_TIME_WORDS.asking) === true, `${otherRun(more)} / ${more?.ask?.other?.range}`);
      check("no account id travels, and it is not kept on the way", !reply.text.includes(host.id) && !reply.text.includes(cust.id) && String(reply.headers["cache-control"]).includes("no-store"));
      check("the host is told nothing yet", (await live(id, host.jar)).body?.moreTime === null);
      check("only the call's customer can ask: not the host, a stranger, nobody, or a browser", refusal(await askAs(id, host.jar, { minutes: 10, shown: null })) === "not_found" && refusal(await askAs(id, stranger.jar, { minutes: 10, shown: null })) === "not_found" && refusal(await askAs(id, undefined, { minutes: 10, shown: null })) === "not_signed_in" && refusal(await asBrowser(`/api/app/calls/${id}/more-time`, { jar: cust.jar, body: { minutes: 10, shown: null } })) === "not_the_app" && refusal(await askAs("nothing", cust.jar, { minutes: 10, shown: null })) === "not_found");
      check("a number of minutes that cannot be asked for is refused in the server's sentence", sentence(await askAs(id, cust.jar, { minutes: 4, shown: null })) === "The least you can add is 5 minutes." && sentence(await step(id, "more-time", cust.jar, {})) === "Enter a whole number of minutes." && (await requestsOf(id)).length === 0);
      const asked = await askAs(id, cust.jar, choiceOf(more, 10) ?? { minutes: 10, shown: null });
      const [request] = await requestsOf(id);
      check("the customer asks for 10 minutes: the host is asked at once", asked.status === 200 && keys(asked.json) === "state" && (asked.json as { state?: string }).state === "waiting" && request?.minutes === 10 && request.status === "open" && request.priceCents === 0, `${asked.status} ${asked.text.slice(0, 120)}`);
      const waiting = (await live(id, cust.jar)).more;
      check("the customer reads that the host was asked, and is offered nothing more meanwhile", waiting?.words === waitingSaid(ENGLISH_BAR, 10, hostName) && waiting.ask === null && waiting.answer === null, `${waiting?.words}`);
      check("a second request while one waits is refused in the server's sentence", refusal(await askAs(id, cust.jar, { minutes: 5, shown: null })) === "not_valid" && sentence(await askAs(id, cust.jar, { minutes: 5, shown: null })) === "You have already asked. Wait for the host's answer.");
      const forHost = (await live(id, host.jar)).more;
      check("the host is asked, by the customer's name, with both buttons", forHost?.answer?.id === request?.id && forHost.answer.words === asksSaid(ENGLISH_BAR, cust.name, 10, 0) && forHost.answer.accept === MORE_TIME_WORDS.accept && forHost.answer.decline === MORE_TIME_WORDS.decline && forHost.ask === null && forHost.words === null, JSON.stringify(forHost));
      const answer = (jar: Jar | undefined, sent: unknown, callId = id) => step(callId, "more-time-answer", jar, sent);
      check("only the call's host can answer: not the customer, a stranger, nobody, or a browser", refusal(await answer(cust.jar, { extensionId: request.id, accept: true })) === "not_found" && refusal(await answer(stranger.jar, { extensionId: request.id, accept: true })) === "not_found" && refusal(await answer(undefined, { extensionId: request.id, accept: true })) === "not_signed_in" && refusal(await asBrowser(`/api/app/calls/${id}/more-time-answer`, { jar: host.jar, body: { extensionId: request.id, accept: true } })) === "not_the_app");
      check("a request named with another call, one that does not exist, and an answer that is none are \"not found\"", refusal(await answer(host.jar, { extensionId: request.id, accept: true }, open.id)) === "not_found" && refusal(await answer(host.jar, { extensionId: randomUUID(), accept: true })) === "not_found" && refusal(await answer(host.jar, { extensionId: request.id, accept: "yes" })) === "not_found" && refusal(await answer(host.jar, {})) === "not_found" && (await requestsOf(id))[0].status === "open");
      const accepted = await answer(host.jar, { extensionId: request.id, accept: true });
      const longer = await callRow(id);
      check("the host accepts: the same call ends 10 minutes later", accepted.status === 200 && keys(accepted.json) === "answer" && (accepted.json as { answer?: string }).answer === "accepted" && longer.endsAt.getTime() === call.endsAt.getTime() + 10 * MINUTE, `${accepted.status} ${accepted.text.slice(0, 120)}`);
      const moved = await live(id, cust.jar);
      const web = (await asBrowser(`/api/calls/${id}/live`, { jar: cust.jar })).json as { endsAt?: string };
      check("the new end is what both are told, by the app's address and by the website's, and nothing more is said about more time", moved.body?.endsAt === longer.endsAt.toISOString() && (await live(id, host.jar)).body?.endsAt === longer.endsAt.toISOString() && web.endsAt === longer.endsAt.toISOString() && moved.more === null);
      check("answered once: a second answer is refused in the server's sentence", sentence(await answer(host.jar, { extensionId: request.id, accept: false })) === "This request is no longer waiting for an answer.");
      await setFree(id);
    }

    // ----------------------------------------------------------------------
    console.log("\n4. More time by card: held on the saved card, refused by the bank, and a bank dispute");
    {
      // The card that holds the money for the call is one saved with Stripe for this customer: the server can use it again.
      const payer = { id: cust.id, name: cust.name, email: cust.email };
      const card = await stripe().paymentMethods.attach("pm_card_visa", { customer: await stripeCustomerFor(payer) });
      const call = await callNearItsEnd(host.id, cust.id, 2000);
      const id = call.id;
      const held = await placeHoldWithSavedCard({ payment: (await ownPaymentOf(id))!, call, customer: payer, paymentMethodId: card.id, now: new Date() });
      const { more } = await live(id, cust.jar);
      check("the call's own $20.00 is held on a saved card, and the customer is offered each choice with its price", held === "held" && labels(more) === "+5 min $6.67 | +10 min $13.33 | +15 min $20.00" && more?.ask?.choices.every((choice) => choice.shown === null && choice.busy === MORE_TIME_WORDS.checkingCard) === true && more.ask.small === smallSaid(ENGLISH_BAR, { fits: 60, pricePer15Cents: 2000 }), `${held} ${labels(more)}`);
      // 7 minutes: a number no quick choice has, which a customer types under "Other". It is the one asked for below.
      const seven = extensionPriceCents(2000, 7);
      check("\"Other\": every whole number from 5 to 60 can be typed, each with its price: 7 minutes are $9.33", otherRun(more) === "5-60" && otherAsWritten(more, { fits: 60, pricePer15Cents: 2000 }) && more?.ask?.other?.choices.every((choice) => choice.busy === MORE_TIME_WORDS.checkingCard) === true && seven === 933 && otherOf(more, 7)?.label === "+7 min $9.33", `${otherRun(more)} / ${JSON.stringify(otherOf(more, 7))}`);

      // A customer whose bank has an open dispute cannot start a new card payment (plans/47, decision 9).
      await whileDisputed(cust.id, host.id, async () => {
        const stopped = await live(id, cust.jar);
        check("with an open bank dispute no choice by card is offered: the sentence written for the apps stands there, and nothing else", stopped.more?.ask?.choices.length === 0 && stopped.more.ask.small === STOPPED_IN_APP && stopped.more.words === null, JSON.stringify(stopped.more));
        check("and no number can be typed either: every one of them would be by card", stopped.more?.ask?.other === null, String(JSON.stringify(stopped.more?.ask?.other)).slice(0, 160));
        check("that sentence names no bank and no dispute", !/bank|dispute/i.test(stopped.reply.text), stopped.reply.text.slice(0, 200));
        const refused = await askAs(id, cust.jar, { minutes: 10, shown: null });
        check("asked all the same, it is refused in that same sentence, with nothing written and nothing held", refusal(refused) === "not_valid" && sentence(refused) === STOPPED_IN_APP && (await requestsOf(id)).length === 0, `${refused.status} ${refused.text.slice(0, 160)}`);
        const onSite = await asBrowser(`/api/calls/${id}/extend`, { jar: cust.jar, body: { minutes: 10 } });
        check("the website's own address keeps its own sentence", onSite.status === 409 && (onSite.json as { error?: string } | null)?.error === STOPPED_WHILE_OPEN && (await requestsOf(id)).length === 0, `${onSite.status}`);
      });

      // Asked as the app asks a typed number: with the entry the server sent for it, the way a quick choice is sent.
      check("7 is among the numbers the server sent for typing", otherOf(more, 7) !== undefined);
      const asked = await askAs(id, cust.jar, otherOf(more, 7) ?? { minutes: 7, shown: null });
      const [request] = await requestsOf(id);
      const extra = request ? await paymentOfRequest(request.id) : undefined;
      check("the customer types 7 minutes and asks: the server holds $9.33 on the saved card itself, and the host is asked", asked.status === 200 && (asked.json as { state?: string }).state === "waiting" && request?.minutes === 7 && extra?.status === "held" && extra.bookedCents === seven, `${asked.status} ${keys(asked.json)} ${request?.minutes} ${extra?.bookedCents}`);
      check("there is no card sheet: the answer carries no secret of Stripe's, only where the request stands", keys(asked.json) === "state" && !/secret|pi_|seti_/.test(asked.text));
      const intent = extra?.stripePaymentIntentId ? await stripe().paymentIntents.retrieve(extra.stripePaymentIntentId) : null;
      check("Stripe holds it as a payment of its own, on the same card", intent?.status === "requires_capture" && intent.amount_capturable === seven && intent.payment_method === card.id, `${intent?.status}`);
      check("the customer reads that the host was asked", (await live(id, cust.jar)).more?.words === waitingSaid(ENGLISH_BAR, 7, hostName));
      const forHost = (await live(id, host.jar)).more;
      check("the host is asked once the money is ready, and reads what it adds", forHost?.answer?.words === asksSaid(ENGLISH_BAR, cust.name, 7, seven) && forHost.answer.accept === MORE_TIME_WORDS.accept, JSON.stringify(forHost?.answer));
      const accepted = await step(id, "more-time-answer", host.jar, { extensionId: request.id, accept: true });
      const booking = await bookingOf(id);
      check("the host accepts: the call ends 7 minutes later and the booking's total is the two prices added up", (accepted.json as { answer?: string } | null)?.answer === "accepted" && (await callRow(id)).endsAt.getTime() === call.endsAt.getTime() + 7 * MINUTE && booking.totalCents === 2000 + seven, `${accepted.status} ${accepted.text.slice(0, 120)} ${booking.totalCents}`);
      await setFree(id);

      // A card the bank refuses when it is used (saving it works). The call's own money is written down as held on it:
      // the card that would be tried for more time is read from the call's own hold at Stripe.
      const other = { id: second.id, name: second.name, email: second.email };
      const badCard = await stripe().paymentMethods.attach("pm_card_chargeCustomerFail", { customer: await stripeCustomerFor(other) });
      const refusedCall = await callNearItsEnd(host.id, second.id, 2000);
      await startHold({ payment: (await ownPaymentOf(refusedCall.id))!, call: refusedCall, customer: other, now: new Date() });
      const own = (await ownPaymentOf(refusedCall.id))!;
      await stripe().paymentIntents.update(own.stripePaymentIntentId!, { payment_method: badCard.id });
      await db.update(schema.payments).set({ status: "held", heldAt: new Date(), holdExpiresAt: new Date(Date.now() + 6 * DAY) }).where(eq(schema.payments.id, own.id));
      const declined = await askAs(refusedCall.id, second.jar, { minutes: 5, shown: null });
      const [failed] = await requestsOf(refusedCall.id);
      const failedPayment = failed ? await paymentOfRequest(failed.id) : undefined;
      check("the bank refuses the card: the customer is told in the server's sentence, and the request ends at once", refusal(declined) === "not_valid" && /could not be used for the extra time/.test(sentence(declined)) && failed?.status === "failed", `${declined.status} ${declined.text.slice(0, 200)}`);
      check("nothing is left held for it, and the call ends as booked", failedPayment?.status === "closed_uncharged" && (await callRow(refusedCall.id)).endsAt.getTime() === refusedCall.endsAt.getTime(), `${failedPayment?.status}`);
      const afterwards = (await live(refusedCall.id, second.jar)).more;
      check("where the call stands says what became of it, and the customer may ask again", afterwards?.words === endedSaid(ENGLISH_BAR, "failed", hostName) && (afterwards.ask?.choices.length ?? 0) > 0, JSON.stringify(afterwards));
      await setFree(refusedCall.id);
    }

    // ----------------------------------------------------------------------
    console.log("\n5. A member's call: from the month, the way changed meanwhile, the switch for the apps, a bank dispute");
    {
      // A member the real way: the two have talked, the host invites, the person joins and pays the month.
      const payer = { id: member.id, name: member.name, email: member.email };
      const talkedAt = new Date(Date.now() - 2 * DAY);
      const [talked] = await db.insert(schema.calls).values({ hostId: host.id, customerId: member.id, startsAt: talkedAt, endsAt: new Date(talkedAt.getTime() + 30 * MINUTE), roomName: `appduring-${randomUUID()}`, pricePer15Cents: 2000, closedAt: new Date(talkedAt.getTime() + 31 * MINUTE) }).returning();
      await db.insert(schema.bookings).values({ hostId: host.id, customerId: member.id, startsAt: talkedAt, endsAt: talked.endsAt, lengthMinutes: 30, breakMinutes: 5, pricePer15Cents: 2000, totalCents: 4000, freeCancelMinutes: 0, stage: "accepted", requestKey: randomUUID(), callId: talked.id });
      for (const who of [host.id, member.id]) {
        await db.insert(schema.attendanceEvents).values({ provider: "livekit", providerEventId: `EV_${randomUUID()}`, callId: talked.id, type: "participant_joined", roomSessionId: "RM_appduring", participantIdentity: who, participantSessionId: `PA_${randomUUID().slice(0, 8)}`, providerTime: talkedAt, payload: "{}" });
      }
      const invitation = await J.invite({ hostId: host.id, customerId: member.id, now: new Date() });
      const started = await J.join({ customerId: member.id, inviteId: invitation.inviteId, requestId: randomUUID(), agreed: true, wordingVersion: MEMBERSHIP_WORDING_VERSION, now: new Date() });
      const monthNow = async () => (await db.select().from(months).where(eq(months.id, started.monthId)))[0];
      await C.payNow({ monthId: started.monthId, memberId: member.id });
      await stripe().paymentIntents.confirm((await monthNow()).stripePaymentIntentId!, { payment_method: "pm_card_visa", return_url: "https://example.com/return" });
      await C.syncMonth(started.monthId, new Date());
      // A 30-minute call booked from the month at the member's first open time (the first booking takes the month's money) ...
      const view = await MB.memberBookingView(member.id, host.id, new Date());
      const [first] = view ? await MB.memberOpenTimes(view, 30, new Date()) : [];
      if (!view || !first) throw new Error("The test member has no open time to book.");
      const made5 = await MB.bookAsMember({ customer: payer, hostId: host.id, startsAt: first.startsAt, lengthMinutes: 30, requestKey: randomUUID(), seen: { pricePer15Cents: (await monthNow()).pricePer15Cents, freeCancelMinutes: view.offer.freeCancelMinutes, wordsVersion: CARD_CONSENT_VERSION }, now: new Date() });
      if (made5.outcome !== "booked" || !made5.booking.callId) throw new Error(`The test member's call could not be booked: ${made5.outcome} ${made5.message ?? ""}`);
      const id = made5.booking.callId;
      // ... and moved so that it ends 88 seconds from now, with its payment's stretch.
      const endsAt = new Date(Math.floor(Date.now() / 1000) * 1000 + 88_000);
      await db.update(schema.calls).set({ startsAt: new Date(endsAt.getTime() - 30 * MINUTE), endsAt }).where(eq(schema.calls.id, id));
      await db.update(schema.payments).set({ coversFrom: new Date(endsAt.getTime() - 30 * MINUTE), coversUntil: endsAt }).where(eq(schema.payments.callId, id));
      const call = await callRow(id);
      const choices = await X.addTimeChoices(call);

      const { more } = await live(id, member.jar);
      check("the month covers every choice: each says so, and carries what the app sends back with the press", (choices.membershipCovers ?? 0) >= 15 && labels(more) === "+5 min · from your membership | +10 min · from your membership | +15 min · from your membership" && more?.ask?.choices.every((choice) => choice.shown?.paidFrom === "membership" && choice.busy === MORE_TIME_WORDS.asking) === true && more.ask.small === smallSaid(ENGLISH_BAR, choices), `${choices.membershipCovers} ${labels(more)}`);
      check("\"Other\" on a member's call: every whole number that fits, from the month where the month covers it and by card with its price above that", otherRun(more) === `5-${choices.fits}` && otherAsWritten(more, choices), `${otherRun(more)} fits ${choices.fits} covers ${choices.membershipCovers}`);

      // Memberships off for the apps: time from the month is not offered in the app, and refused by the address.
      try {
        await setSwitches({ appMemberships: "off" });
        check("with memberships off for the apps nothing is offered while the month would pay, and nothing is said", (await live(id, member.jar)).body?.moreTime === null);
        const off = await askAs(id, member.jar, { minutes: 5, shown: { paidFrom: "membership" } });
        check("and a press that names the month is refused as switched off, with nothing written", refusal(off) === "switched_off" && (await requestsOf(id)).length === 0, `${off.status} ${off.text.slice(0, 120)}`);
      } finally {
        await setSwitches({ appMemberships: "on" });
      }

      // The way changed meanwhile: the month no longer covers what the screen showed as paid from it.
      // (What is free is moved to "expired", so that the month's places still add up to its total, as the database asks.)
      const before = await monthNow();
      try {
        await db.update(months).set({ freeCents: 0, expiredCents: before.expiredCents + before.freeCents }).where(eq(months.id, started.monthId));
        const changed = await askAs(id, member.jar, choiceOf(more, 5) ?? { minutes: 5, shown: { paidFrom: "membership" } });
        const byCard = extensionPriceCents(call.pricePer15Cents, 5);
        check("a press that shows \"from your membership\" when the month no longer covers it asks nothing, and says how it stands now", refusal(changed) === "not_valid" && /no longer covers this/.test(sentence(changed)) && sentence(changed).includes(`$${(byCard / 100).toFixed(2)}`) && (await requestsOf(id)).length === 0, `${changed.status} ${changed.text.slice(0, 200)}`);
        const now5 = choiceOf((await live(id, member.jar)).more, 5);
        check("read again, the choice is now by card, at its price, to be pressed again", now5?.label === `+5 min · $${(byCard / 100).toFixed(2)} by card` && now5.shown?.paidFrom === "card" && now5.shown.priceCents === byCard && now5.busy === MORE_TIME_WORDS.checkingCard, JSON.stringify(now5));
        await setSwitches({ appMemberships: "off" });
        const offByCard = await live(id, member.jar);
        check("with memberships off for the apps it is still offered by card, since the server itself puts it on the card, and no word names a membership", (offByCard.more?.ask?.choices.length ?? 0) > 0 && offByCard.more?.ask?.choices.every((choice) => choice.shown?.paidFrom === "card") === true && !/membership/i.test(JSON.stringify(offByCard.more)), JSON.stringify(offByCard.more));
        check("and the numbers that can be typed are those by card only, in a sentence that names no membership", otherRun(offByCard.more) === `5-${choices.fits}` && offByCard.more?.ask?.other?.choices.every((choice) => choice.shown?.paidFrom === "card") === true && offByCard.more.ask.other.range === otherRangeSaid(ENGLISH_BAR, 5, choices.fits), `${otherRun(offByCard.more)} / ${offByCard.more?.ask?.other?.range}`);
        // A press that the shared code refuses in a sentence about a membership (here: the card price sent is not the price) is told otherwise.
        const wrongPrice = await askAs(id, member.jar, { minutes: 5, shown: { paidFrom: "card", priceCents: byCard + 1 } });
        check("and a press refused there is told so in words that name no membership, with nothing written", refusal(wrongPrice) === "not_valid" && sentence(wrongPrice) === NOT_ASKED_IN_APP && (await requestsOf(id)).length === 0, `${wrongPrice.status} ${refusal(wrongPrice)}`);
      } finally {
        await db.update(months).set({ freeCents: before.freeCents, expiredCents: before.expiredCents }).where(eq(months.id, started.monthId));
        await setSwitches({ appMemberships: "on" });
      }

      // Time from a membership's month is no new payment: a bank dispute does not stop it.
      await whileDisputed(member.id, host.id, async () => {
        const stillOffered = (await live(id, member.jar)).more;
        check("with an open bank dispute the same member is still offered time from the month", stillOffered?.ask?.choices.length === 3 && stillOffered.ask.choices.every((choice) => choice.shown?.paidFrom === "membership") && stillOffered.ask.small === smallSaid(ENGLISH_BAR, choices), JSON.stringify(stillOffered?.ask));
        check("and can type only a number the month covers: none by card", otherRun(stillOffered) === `5-${Math.min(choices.fits, choices.membershipCovers ?? 0)}` && stillOffered?.ask?.other?.choices.every((choice) => choice.shown?.paidFrom === "membership") === true, `${otherRun(stillOffered)} fits ${choices.fits} covers ${choices.membershipCovers}`);
        const asked = await askAs(id, member.jar, choiceOf(stillOffered, 5) ?? { minutes: 5, shown: { paidFrom: "membership" } });
        check("and it goes through: the host is asked at once", asked.status === 200 && (asked.json as { state?: string }).state === "waiting", `${asked.status} ${asked.text.slice(0, 160)}`);
      });
      const [request] = await requestsOf(id);
      const itsPayment = request ? await paymentOfRequest(request.id) : undefined;
      check("it is set aside in the month as a payment of its own, with nothing held at Stripe", request?.paidFrom === "membership" && itsPayment?.kind === "member_call" && itsPayment.status === "held" && itsPayment.stripePaymentIntentId === null, `${request?.paidFrom} ${itsPayment?.kind} ${itsPayment?.status}`);
      const declined = await step(id, "more-time-answer", host.jar, { extensionId: request.id, accept: false });
      const told = (await live(id, member.jar)).more;
      check("the host declines through the app: the member reads so, the call ends as booked, and can ask again", (declined.json as { answer?: string } | null)?.answer === "declined" && told?.words === endedSaid(ENGLISH_BAR, "declined", hostName) && (await callRow(id)).endsAt.getTime() === call.endsAt.getTime() && (told.ask?.choices.length ?? 0) > 0, `${declined.status} ${told?.words}`);
      await setFree(id);
    }

    // ----------------------------------------------------------------------
    console.log("\n6. \"End call now\" while a request for more time waits");
    {
      const call = await callNearItsEnd(host.id, cust.id, 0);
      const id = call.id;
      await askAs(id, cust.jar, { minutes: 5, shown: null });
      const [request] = await requestsOf(id);
      check("a request waits for the host", request?.status === "open" && (await live(id, host.jar)).more?.answer?.id === request.id);
      await cameEarly(await callRow(id));
      const ended = await step(id, "end-now", cust.jar);
      check("the customer ends the call for both", ended.status === 200 && (await callRow(id)).safetyEndedAt !== null, `${ended.status} ${ended.text.slice(0, 120)}`);
      const late = await step(id, "more-time-answer", host.jar, { extensionId: request.id, accept: true });
      check("the request can no longer be accepted, and the call's end has not moved", refusal(late) === "not_valid" && sentence(late) === "This call has ended." && (await callRow(id)).endsAt.getTime() === call.endsAt.getTime(), `${late.status} ${late.text.slice(0, 120)}`);
      const forHost = await live(id, host.jar);
      check("where the call stands says that it was ended, and nothing more about the request: its box leaves the screen", forHost.body?.safetyEnded === true && forHost.body.moreTime === null && (await live(id, cust.jar)).body?.moreTime === null);
      check("nothing more can be asked on it either", sentence(await askAs(id, cust.jar, { minutes: 5, shown: null })) === "This call has ended.");
      await X.closeFinishedExtensions(new Date());
      check("and the helper closes the request", (await requestsOf(id))[0]?.status === "ran_out");
      await setFree(id);
    }
  } finally {
    // The founder's switches go back first, whatever becomes of the rest.
    await setSwitches({ memberships: before.memberships, membershipsHosts: before.membershipsHosts, appMemberships: before.appMemberships, requestsOff: before.requestsOff, joiningOff: before.joiningOff }).catch(() => {
      failures++;
      console.log(" FAIL  could not put the founder's switches back as they were");
    });
    // An account of this run that was made but never noted (its confirmation email did not come, say) is removed too.
    for (const lost of await db.select({ id: schema.user.id }).from(schema.user).where(like(schema.user.email, `appduring-${RUN}-%`))) if (!made.includes(lost.id)) made.push(lost.id);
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
    // Nothing of this run stays open at Stripe: a hold that is still there is let go. (A month that was paid stays paid, in test money.)
    for (const payment of payments) if (payment.intent) await stripe().paymentIntents.cancel(payment.intent).catch(() => undefined);
    for (const month of theirMonths) if (month.stripePaymentIntentId && (month.status === "to_pay" || month.status === "held")) await stripe().paymentIntents.cancel(month.stripePaymentIntentId).catch(() => undefined);
    const paymentIds = payments.length ? payments.map((p) => p.id) : [randomUUID()];
    await quietly(db.delete(schema.disputes).where(inArray(schema.disputes.customerId, ids)));
    await quietly(db.delete(schema.qualityNotes).where(inArray(schema.qualityNotes.callId, callIds)));
    await quietly(db.delete(schema.membershipRefunds).where(inArray(schema.membershipRefunds.monthId, monthIds)));
    await quietly(db.delete(schema.ledgerEntries).where(or(inArray(schema.ledgerEntries.paymentId, paymentIds), inArray(schema.ledgerEntries.monthId, monthIds))));
    await quietly(db.delete(schema.payoutFees).where(inArray(schema.payoutFees.paymentId, paymentIds)));
    await quietly(db.delete(schema.collectionItems).where(inArray(schema.collectionItems.paymentId, paymentIds)));
    await quietly(db.delete(schema.moneyOperations).where(or(inArray(schema.moneyOperations.paymentId, paymentIds), inArray(schema.moneyOperations.monthId, monthIds))));
    await quietly(db.delete(schema.payments).where(inArray(schema.payments.id, paymentIds)));
    const bookings = (await db.select({ id: schema.bookings.id }).from(schema.bookings).where(or(inArray(schema.bookings.hostId, ids), inArray(schema.bookings.customerId, ids)))).map((row) => row.id);
    const bookingIds = bookings.length ? bookings : [randomUUID()];
    await quietly(db.delete(schema.busyEntries).where(inArray(schema.busyEntries.bookingId, bookingIds)));
    await quietly(db.delete(schema.bookingCards).where(inArray(schema.bookingCards.bookingId, bookingIds)));
    await quietly(db.delete(schema.bookings).where(inArray(schema.bookings.id, bookingIds)));
    await quietly(db.delete(schema.attendanceEvents).where(inArray(schema.attendanceEvents.callId, callIds)));
    await quietly(db.delete(schema.callExtensions).where(inArray(schema.callExtensions.callId, callIds)));
    await quietly(db.delete(schema.calls).where(inArray(schema.calls.id, callIds)));
    await quietly(db.update(schema.memberships).set({ currentMonthId: null, agreementId: null, offerMonthId: null }).where(inArray(schema.memberships.id, membershipIds)));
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
    await quietly(db.delete(schema.emailOutbox).where(like(schema.emailOutbox.to, `appduring-${RUN}-%`)));
    await quietly(db.delete(schema.user).where(inArray(schema.user.id, ids)));
    await db.delete(schema.rateLimit);
  }

  console.log(failures === 0 ? "\nAll checks passed." : `\n${failures} check(s) FAILED.`);
  process.exit(failures === 0 ? 0 : 1);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
