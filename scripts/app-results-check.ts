/**
 * Testing tool: asks the app running on this computer for the page after a call, the way the
 * phone app does, and checks it (plans/45-phone-apps/10-after-a-call.md): the answer for a
 * finished call as its customer and as its host, and "not found" for a stranger; the host's share
 * and Connect's fee in the host's answer and not in the customer's; one receipt for each payment
 * of a call with added time; a free call; a cancelled call, from which "Report" and "Block" both
 * work; a call ended with "End call now" by the host and by the customer, one where the
 * customer's report lowered the charge (said in his answer, absent from hers), and one ended with
 * the earlier button; rating a call inside and outside each of its conditions, and a second
 * rating refused; the host's note; following from this screen; "Book another call" absent when
 * the host's page cannot be opened and across a block; that the answer of a call that was tipped
 * holds no word of the tip; and a member's call.
 *
 * Almost all of it is written straight into the database, as our own record only: no money
 * moves. The one exception is the member's call at the end, which pays one month of a test
 * membership, so the script runs only with Stripe's test key (start the app it talks to with the
 * same `.env.local`). It changes the founder's switches and puts them back, and empties the
 * attempt limits, so it only runs against a database made for checking (its name must end in
 * "_check"). Run it without the helper that settles calls: it would take the pretended holds for
 * real ones. It removes what it made, here and at Stripe. It never prints a secret.
 *
 * Usage: DATABASE_URL=…/something_check npx tsx scripts/app-results-check.ts [--app=http://localhost:3000]
 */
import { config } from "dotenv";
config({ path: ".env.local", quiet: true });

import { randomBytes, randomUUID } from "node:crypto";
import http from "node:http";
import { and, desc, eq, inArray, like, or, sql } from "drizzle-orm";
import { APP_ORIGIN } from "../src/lib/auth-rules";
import { APP_HEADER, SIGN_IN_HEADER } from "../src/lib/app-door/rules";
import type { AppCallPage, AppEndedScreen, AppNoteSaved, AppPart, AppRated, AppReportForm, AppResults, Refusal } from "../src/lib/app-door/types";
import { CARD_CONSENT_VERSION } from "../src/lib/booking/rules";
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
/** An answer's text without the numbers of calls and people in it: a number can hold "fee" by chance (its letters are a to f), and a test for a word must not trip over it. */
const noIds = (text: string) => text.replace(/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/gi, "");
const keys = (value: unknown) => Object.keys((value ?? {}) as object).sort().join(",");
/** A website page's words as a person reads them: no tags, the few marks React writes for quotes put back. */
const words = (html: string) => html.replace(/<!--.*?-->/g, "").replace(/<[^>]+>/g, " ").replace(/&quot;/g, '"').replace(/&#x27;/g, "'").replace(/&amp;/g, "&").replace(/\s+/g, " ");
/** A sentence the app is sent in parts, as plain words (a moment as it is sent). */
const said = (parts: AppPart[] | null | undefined) => (parts ?? []).map((part) => (typeof part === "string" ? part : "bold" in part ? part.bold : part.time)).join("");
/** Nothing in an answer is about a project, a contribution, a diary or a tip. */
const nothingForbidden = (text: string) => !/\btips?\b|tipped|project|contribut|diary/i.test(text);

/** Every part of the answer, and no other: a field that is added must be added here knowingly. */
// ("write": "Write to …", added with messages in the apps: plans/45-phone-apps/17b-messages-between-two-people.md.)
// (`invite`: inviting the customer to a membership right after the call, plans/124; null in a customer's answer.)
// (`summary`: the one page after a call, plans/153-after-a-call-less-to-read.md.)
const PARTS = "afterEnd,block,bookAgain,booked,cancelled,coming,datedNotes,ended,follow,free,id,idChoice,invite,note,periods,rating,receipts,record,report,role,roleWords,summary,title,who,write";
/** A host's answer has one part more wherever she may keep notes about the customer: `callAt`, the call's start, the day a touch on her notes writes (plans/139, rule 7). Never in a customer's answer. */
// A host's answer has two more: the call's start, for an app from before plans/164, and her notes for each call (plans/164, part 4).
const HOST_PARTS = [...PARTS.split(","), "callAt", "callNotes", "ownNoteHint"].sort().join(",");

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
  const { createPaymentForCall } = await import("../src/lib/payments/hold");
  const { RESULTS_WORDS } = await import("../src/lib/call-page/results-words");
  const { END_WORDS } = await import("../src/lib/call-page/end-words");
  const { CALL_WORDS, callTitle, youAreWords } = await import("../src/lib/call-page/words");
  const { BLOCK_WORDS } = await import("../src/lib/safety/block-words");
  const { REPORT_WORDS } = await import("../src/lib/safety/report-words");
  const { WAITING_WORDS } = await import("../src/lib/booking/waiting-words");
  const J = await import("../src/lib/membership/join");
  const C = await import("../src/lib/membership/charge");
  const MB = await import("../src/lib/membership/book");
  const { MEMBERSHIP_WORDING_VERSION } = await import("../src/lib/membership/wording");
  const { setSwitches, switches } = await import("../src/lib/safety/switches");
  await db.delete(schema.rateLimit);

  const now = new Date();
  const made: string[] = [];
  const months = schema.membershipMonths;
  type Person = { id: string; name: string; email: string; jar: Jar };
  /** Signs up the app's way, confirms the email in a browser, finishes "18 and terms" (pretended), and signs in the app's way. */
  async function newPerson(name: string): Promise<Person> {
    const person = { name: `Caller ${name} ${RUN}`, email: `appresults-${RUN}-${name}@example.test`, password: randomBytes(12).toString("base64url"), jar: new Map() as Jar };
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

  type CallRow = typeof schema.calls.$inferSelect;
  /** The call's own payment (not one for added time). */
  const paymentOf = async (callId: string) => (await db.select().from(schema.payments).where(eq(schema.payments.callId, callId)).orderBy(schema.payments.coversFrom))[0];
  /**
   * A call with its booking and the room's record, written straight to the database as the helper leaves a call
   * once its room is closed. It ended `endedMinutesAgo` ago (30 minutes long unless said). `host` and `customer`
   * say when each was connected, in seconds from the start (null: never came). With a price it has its payment,
   * which waits for its money until a case says otherwise.
   */
  async function pastCall(
    host: Person,
    customer: Person,
    options: {
      endedMinutesAgo?: number;
      minutes?: number;
      price?: number;
      source?: string;
      host?: [number, number] | null;
      customer?: [number, number] | null;
      /** Cancelled by the host, an hour before its start. */
      cancelled?: boolean;
      /** Ended with "End call now" by this person, `pressedAt` seconds after the start (600 unless said). */
      endedNow?: "host" | "customer";
      pressedAt?: number;
      /** Ended with the earlier button, "End call and report", by the host. */
      oldStop?: boolean;
      /** The room is not written down as closed. */
      open?: boolean;
    } = {},
  ): Promise<CallRow> {
    const minutes = options.minutes ?? 30;
    const endsAt = new Date(Math.floor((Date.now() - (options.endedMinutesAgo ?? 20) * MINUTE) / 1000) * 1000);
    const startsAt = new Date(endsAt.getTime() - minutes * MINUTE);
    const pressed = options.endedNow || options.oldStop ? new Date(startsAt.getTime() + (options.pressedAt ?? 600) * 1000) : null;
    const price = options.price ?? 0;
    const call = await db.transaction(async (tx) => {
      const [row] = await tx
        .insert(schema.calls)
        .values({
          hostId: host.id,
          customerId: customer.id,
          startsAt,
          endsAt,
          roomName: `appresults-${randomUUID()}`,
          pricePer15Cents: price,
          freeCancelMinutes: 0,
          // Closed a little after the press for a call that was ended, a minute after the booked end otherwise.
          closedAt: options.open ? null : pressed ? new Date(pressed.getTime() + 5_000) : new Date(endsAt.getTime() + MINUTE),
          cancelledAt: options.cancelled ? new Date(startsAt.getTime() - 60 * MINUTE) : null,
          cancelledBy: options.cancelled ? "host" : null,
          safetyEndedAt: pressed,
          safetyEndedBy: pressed ? (options.endedNow === "customer" ? customer.id : host.id) : null,
          endedNowBy: options.endedNow ?? null,
        })
        .returning();
      if (price > 0) await createPaymentForCall(tx, row);
      return row;
    });
    await db.insert(schema.bookings).values({
      hostId: host.id,
      customerId: customer.id,
      startsAt,
      endsAt,
      lengthMinutes: minutes,
      breakMinutes: 5,
      pricePer15Cents: price,
      totalCents: Math.round((price * minutes) / 15),
      freeCancelMinutes: 0,
      stage: "accepted",
      source: options.source ?? "customer",
      requestKey: randomUUID(),
      requestedAt: options.source === "admin" ? null : startsAt,
      decidedAt: startsAt,
      cardConsentVersion: price > 0 ? CARD_CONSENT_VERSION : null,
      callId: call.id,
    });
    // An ended call's two people were there until a second after the press; otherwise for the whole booked time.
    const whole: [number, number] = [0, pressed ? (options.pressedAt ?? 600) + 1 : minutes * 60];
    const visits: Array<[string, [number, number] | null]> = [
      [host.id, options.host === undefined ? whole : options.host],
      [customer.id, options.customer === undefined ? whole : options.customer],
    ];
    for (const [who, span] of visits) {
      if (!span || options.cancelled) continue;
      const session = `PA_${randomUUID().slice(0, 12)}`;
      for (const [type, at] of [["participant_joined", span[0]], ["participant_left", span[1]]] as const) {
        await db.insert(schema.attendanceEvents).values({ provider: "livekit", providerEventId: `appresults-${randomUUID()}`, callId: call.id, type, roomSessionId: "RM_appresults", participantIdentity: who, participantSessionId: session, providerTime: new Date(startsAt.getTime() + at * 1000), payload: "{}" });
      }
    }
    return call;
  }
  /**
   * Marks a call's own payment as charged, in our own record only (no money moves). The fee and the share are odd
   * figures on purpose, so that they can be looked for in an answer: $4.96 and the rest.
   */
  async function charged(call: CallRow, cents: number, reason: "attendance" | "customer_ended" = "attendance", hostSeconds = 1800) {
    const payment = await paymentOf(call.id);
    await db
      .update(schema.payments)
      .set({ status: "charged", heldAt: call.startsAt, chargedCents: cents, chargeReason: reason, chargedAt: new Date(call.endsAt.getTime() + 5 * MINUTE), originalFeeCents: 496, originalHostShareCents: cents - 496, frozenHostSeconds: hostSeconds, frozenCustomerSeconds: hostSeconds, frozenTogetherSeconds: hostSeconds, transferStatus: "due", transferDueAt: new Date(call.endsAt.getTime() + DAY) })
      .where(eq(schema.payments.id, payment.id));
  }
  /** A hold only in our own record: nothing is asked of Stripe, and the payment is removed at the end. */
  async function pretendHeld(call: CallRow) {
    const payment = await paymentOf(call.id);
    await db.update(schema.payments).set({ status: "held", heldAt: call.startsAt, holdExpiresAt: new Date(call.endsAt.getTime() + 5 * DAY) }).where(eq(schema.payments.id, payment.id));
  }
  const results = async (id: string, jar?: Jar) => {
    const reply = await asApp(`/api/app/calls/${id}/results`, { jar });
    return { reply, body: reply.status === 200 ? (reply.json as AppResults) : null };
  };
  const step = (id: string, name: string, jar?: Jar, body: unknown = {}) => asApp(`/api/app/calls/${id}/${name}`, { jar, body });
  const rate = (id: string, jar: Jar | undefined, stars: unknown) => step(id, "rate", jar, { stars });
  const page = async (id: string, jar: Jar) => (await asBrowser(`/calls/${id}/results`, { jar })).text;
  const rowsOf = (body: AppResults | null, at = 0) => (body?.receipts[at]?.rows ?? []).map((row) => row.label).join(" | ");
  const rowOf = (body: AppResults | null, label: string, at = 0) => said(body?.receipts[at]?.rows.find((row) => row.label === label)?.value);

  const before = await switches();
  try {
    const host = await newPerson("host");
    const cust = await newPerson("cust");
    const second = await newPerson("second");
    const member = await newPerson("member");
    const stranger = await newPerson("stranger");
    const handle = `rs${RUN}host`;
    const hostName = `Rita Results ${RUN}`;
    // A host with a page, who can be paid (marked so: a payout account cannot be made ready from a script), a
    // calendar open every day, and a membership of 2 hours at $7.50 per 15 minutes (for the member's call at the end).
    await db.insert(schema.hostProfiles).values({ userId: host.id, handle, handleKey: handle, displayName: hostName, pricePer15Cents: 2000, status: "approved", usConfirmedAt: now });
    await db.insert(schema.hostSettings).values({ userId: host.id, payoutsReady: true }).onConflictDoUpdate({ target: schema.hostSettings.userId, set: { payoutsReady: true } });
    await db.insert(schema.hostCalendars).values({ userId: host.id, timeZone: "America/New_York", lengths: "30", noticeHours: 24, noticeMinutes: 1440, horizonWeeks: 2, breakMinutes: 5 });
    await db.insert(schema.weeklyHours).values([1, 2, 3, 4, 5, 6, 7].map((weekday) => ({ hostId: host.id, weekday, startMinute: 540, endMinute: 720 })));
    await db.insert(schema.membershipOffers).values({ hostId: host.id, on: true, pricePer15Cents: 750, includedMinutes: 120 });
    // Memberships on for this host and for the apps. Put back at the end.
    await setSwitches({ memberships: "named", membershipsHosts: [...new Set([...before.membershipsHosts, host.id])], appMemberships: "on" });
    const names = { host: hostName, customer: cust.name };

    // ----------------------------------------------------------------------
    console.log("\n1. A finished call, for its customer and for its host");
    // 30 minutes at $20 per 15 minutes, both there all along, charged in full.
    const fin = await pastCall(host, cust, { price: 2000 });
    await charged(fin, 4000);
    {
      const { reply, body } = await results(fin.id, cust.jar);
      check("nobody signed in, a stranger, a browser and a call that is not there get nothing", refusal((await results(fin.id)).reply) === "not_signed_in" && refusal((await results(fin.id, stranger.jar)).reply) === "not_found" && refusal(await asBrowser(`/api/app/calls/${fin.id}/results`, { jar: cust.jar })) === "not_the_app" && refusal((await results(randomUUID(), cust.jar)).reply) === "not_found" && refusal((await results("nothing", cust.jar)).reply) === "not_found");
      check("the customer's answer: whose call, in which role, and when it was booked", reply.status === 200 && body?.id === fin.id && body.role === "customer" && body.title === RESULTS_WORDS.title && body.who === callTitle(CALL_WORDS, hostName, "en") && body.roleWords === youAreWords("customer") && said(body.booked) === `Booked ${fin.startsAt.toISOString()} to ${fin.endsAt.toISOString()} (30 minutes).`, reply.text.slice(0, 160));
      check("it has exactly the parts the app knows, and is not kept on the way", keys(body) === PARTS && String(reply.headers["cache-control"]).includes("no-store"), keys(body));
      check("no account id and no email address travels", !reply.text.includes(host.id) && !reply.text.includes(cust.id) && !reply.text.includes("@example.test"));
      check("one receipt: what was charged, and the figures both people may read", body?.receipts.length === 1 && body.free === null && body.receipts[0].title === "Payment" && body.receipts[0].headline === "Charged $40.00 of the $40.00 booked." && rowsOf(body) === "Price | Time together | Total" && rowOf(body, "Total") === "$40.00" && rowOf(body, "Price") === "$40.00 for 30 minutes", `${body?.receipts[0]?.headline} / ${rowsOf(body)}`);
      check("Connect's fee, the host's share and its payout are nowhere in the customer's answer: no row, no figure, no word", !reply.text.includes("$4.96") && !reply.text.includes("$35.04") && !/fee|share|payout|collect/i.test(noIds(reply.text)));
      const hers = await results(fin.id, host.jar);
      check("the host's answer has them: the fee in its two parts and in total, her share, and that it is not collected yet", hers.body?.role === "host" && hers.body.who === callTitle(CALL_WORDS, cust.name, "en") && rowsOf(hers.body) === `Price | Time together | Total | Stripe's payment processing fee | ${APP_NAME}'s fee for hosting | The fee in total | My share | Payout` && rowOf(hers.body, "Stripe's payment processing fee") === "$4.16 (10.4% of the payment)" && rowOf(hers.body, `${APP_NAME}'s fee for hosting`) === "$0.80 (2%)" && rowOf(hers.body, "The fee in total") === "$4.96 (12.4%)" && rowOf(hers.body, "My share") === "$35.04 (87.6%)" && rowOf(hers.body, "Payout") === `Not collected yet. Ready to collect from ${new Date(fin.endsAt.getTime() + DAY).toISOString()}`, rowsOf(hers.body));
      check("her answer has the same parts and the one for her notes, and no account id either", keys(hers.body) === HOST_PARTS && !hers.reply.text.includes(host.id) && !hers.reply.text.includes(cust.id) && !hers.reply.text.includes("@example.test"), keys(hers.body));
      check("the record under the receipt: nothing of it while it is complete and the receipt says the time together; when each was connected is not sent", body?.record.label === null && body.record.note === null && body.record.byHand === null && body.record.totals.length === 0 && body.record.small === null && body.periods === null && body.receipts[0].rows.some((row) => row.label === RESULTS_WORDS.timeTogether), JSON.stringify(body?.record));
      check("both can rate it: the stars, each with the question to ask before it is sent", [body, hers.body].every((one) => one?.rating?.state === "open" && one.rating.choices.length === 5 && one.rating.send === RESULTS_WORDS.rateSend && one.rating.no === RESULTS_WORDS.rateNo) && body?.rating?.state === "open" && body.rating.title === RESULTS_WORDS.rateTitle(hostName) && body.rating.choices[3].sure === RESULTS_WORDS.rateSure(hostName, 4) && hers.body?.rating?.state === "open" && hers.body.rating.choices[0].sure === RESULTS_WORDS.rateSure(cust.name, 1));
      // Plans/157: an app that comes from the call screen asks whether "Next call with …" is first (`?next=1`).
      {
        const asked = (jar: Jar) => asApp(`/api/app/calls/${fin.id}/results?next=1`, { jar });
        const his = (await asked(cust.jar)).json as AppResults;
        const her = (await asked(host.jar)).json as AppResults;
        check('asked for, the customer is told that "Next call with …" is first: her page, the title, "Skip", the words for a request that was sent, and the length that has times', keys(his) === [...PARTS.split(","), "next"].sort().join(",") && (() => {
          // (With the length that has times, so that her page opens on it: Astra's read of part 2.)
          const { length, ...words } = (his.next ?? {}) as Record<string, unknown>;
          return JSON.stringify(words) === JSON.stringify({ handle, title: RESULTS_WORDS.nextTitle(hostName), skip: RESULTS_WORDS.nextSkip, sent: RESULTS_WORDS.nextSent(hostName) }) && typeof length === "number" && length > 0;
        })(), JSON.stringify(his.next));
        check("the host is told that nothing is first; and an answer that was not asked has no such part", her.next === null && !("next" in (body ?? {})) && !("next" in (hers.body ?? {})), JSON.stringify(her.next));
        // A call he already has with her, still to come (plans/157, part 3): nothing is first, and the answer says when it is.
        check("with no call booked with her, nothing is said about one", his.coming === null && her.coming === null);
        const later = new Date(Date.now() + 2 * DAY);
        const [booked] = await db.insert(schema.calls).values({ hostId: host.id, customerId: cust.id, startsAt: later, endsAt: new Date(later.getTime() + 30 * MINUTE), roomName: `appresults-${randomUUID()}`, pricePer15Cents: 0, freeCancelMinutes: 0 }).returning();
        const withOne = (await asked(cust.jar)).json as AppResults;
        const herWithOne = (await asked(host.jar)).json as AppResults;
        await db.delete(schema.calls).where(eq(schema.calls.id, booked.id));
        check('with a call booked with her, "Next call with …" is not first, and the answer says when that call is; the host is told nothing of it', withOne.next === null && JSON.stringify(withOne.coming) === JSON.stringify({ words: RESULTS_WORDS.nextBooked(hostName), parts: { before: `${RESULTS_WORDS.nextBooked(hostName)} `, after: "" }, at: later.toISOString(), call: booked.id }) && herWithOne.coming === null, JSON.stringify(withOne.coming));
        check("once it is gone, her calendar is first again", JSON.stringify(((await asked(cust.jar)).json as AppResults).next) === JSON.stringify(his.next));
      }
      check('it took place, so "Report" and "Block" are the screen of three choices, for both', body?.afterEnd?.label === END_WORDS.reportOrBlock(hostName) && body.report === null && body.block === null && hers.body?.afterEnd?.label === END_WORDS.reportOrBlock(cust.name) && hers.body.report === null && hers.body.block === null && (await asApp(`/api/app/calls/${fin.id}/ended`, { jar: cust.jar })).status === 200);
      // (plans/153-after-a-call-less-to-read.md.) The one page after a call: when it was, one line about the money, and
      // "Report" and "Block" for the app's three dots, with the app's own sentence before a block.
      const [sum, hersSum] = [body?.summary, hers.body?.summary];
      check("the one page: the call's start and length, \"Details\" closed, and one line about the money for her: her share. He is not told again what he paid (the founder, 21 December 2026)", sum?.when.at === fin.startsAt.toISOString() && sum.when.minutes === 30 && sum.details === RESULTS_WORDS.details && sum.more === RESULTS_WORDS.more && sum.open === false && sum.money === null && hersSum?.money === "You earned $35.04" && hersSum.open === false, `${sum?.money} | ${hersSum?.money}`);
      check("\"Report\" and \"Block\" for a call that simply took place: behind the three dots, for both, with the app's own sentence before a block", sum?.actions?.front === false && sum.actions.report === REPORT_WORDS.reportPerson(hostName) && sum.actions.block.label === BLOCK_WORDS.label(hostName) && sum.actions.block.sure.startsWith(`You will have no more calls with ${hostName}, and ${hostName} can no longer write to you.`) && sum.actions.block.sure.endsWith(`${hostName} is not told that you blocked them.`) && !/contribution/i.test(sum.actions.block.sure) && hersSum?.actions?.front === false && hersSum.actions.block.label === BLOCK_WORDS.label(cust.name), JSON.stringify(sum?.actions).slice(0, 200));
      check("nothing is said about the follow that is still to come (\"Unfollow\" is on her page), and there is no \"Book another call\" (her calendar came first); the same for the host", body?.bookAgain === null && body.follow === null && hers.body?.bookAgain === null && hers.body.follow === null, JSON.stringify(body?.follow));
      check("the host has her notepad about the customer, with the call's start for a line in it; the customer's answer has neither", hers.body?.note?.title === WAITING_WORDS.noteTitle(cust.name) && hers.body.note.text === null && hers.body.note.save === WAITING_WORDS.noteSave && hers.body.callAt === fin.startsAt.toISOString() && body?.note === null && body.callAt === undefined);
      check("nothing in either answer is about a project, a contribution, a diary or a tip", nothingForbidden(reply.text) && nothingForbidden(hers.reply.text));
      // This call's own note (plans/153, "My notes on this call"): while it is empty it says in grey what to write there: anything that helps her future calls with him.
      {
        const hint = `Anything that helps my future calls with ${cust.name}`;
        const [drawnHers, drawnHis] = [await page(fin.id, host.jar), await page(fin.id, cust.jar)];
        // (The sentence's pattern, with "{name}" in it, travels with every page among the words of the notes: what the customer's page must not have is the note itself.)
        check("this call's own note says in grey what the host can write there, anything that helps her future calls with him, in her answer and on the website's page under \"My notes on this call\"; the customer has no such note", hers.body?.ownNoteHint === hint && body?.ownNoteHint === undefined && drawnHers.includes(`placeholder="${hint}"`) && drawnHers.includes(">My notes on this call<") && drawnHers.includes("data-call-note=") && !drawnHis.includes("data-call-note=") && !drawnHis.includes(">My notes on this call<"), `${hers.body?.ownNoteHint} | ${body?.ownNoteHint}`);
      }
      // The website's page of the same call, from the same reading: the same sentence, and the same split by role.
      const webHis = words(await page(fin.id, cust.jar));
      const webHers = words(await page(fin.id, host.jar));
      check("the website's page says the same to each of them", webHis.includes("Charged $40.00 of the $40.00 booked.") && !webHis.includes("Stripe's payment processing fee") && !webHis.includes("The fee in total") && !webHis.includes("$35.04") && webHers.includes("Stripe's payment processing fee") && webHers.includes("The fee in total") && webHers.includes("$4.96") && webHers.includes("My share") && webHers.includes("$35.04") && webHis.includes(RESULTS_WORDS.rateTitle(hostName)) && !webHis.includes("data-follow-box") && !webHis.includes(RESULTS_WORDS.periodsTitle) && !webHis.includes(RESULTS_WORDS.hostTime) && !webHis.includes("Paid by the customer") && webHis.includes("Total") && !webHis.includes("After a call you follow") && !webHis.includes("You paid") && !webHis.includes(RESULTS_WORDS.bookAgain(hostName)));
      // The app's page of a call leads here once the call is over, and not before.
      const coming = await db.insert(schema.calls).values({ hostId: host.id, customerId: cust.id, startsAt: new Date(Date.now() + 3 * DAY), endsAt: new Date(Date.now() + 3 * DAY + 30 * MINUTE), roomName: `appresults-${randomUUID()}`, pricePer15Cents: 0, freeCancelMinutes: 0 }).returning();
      const over = (await asApp(`/api/app/calls/${fin.id}`, { jar: cust.jar })).json as AppCallPage | null;
      const ahead = (await asApp(`/api/app/calls/${coming[0].id}`, { jar: cust.jar })).json as AppCallPage | null;
      check('the app\'s page of a call that is over leads to its results ("See the details"); a call still to come does not', over?.state === "ended" && over.details?.label === "See the details" && ahead?.state === "room" && ahead.details === null, `${over?.state} ${JSON.stringify(over?.details)} ${ahead?.state}`);
      const notOver = await results(coming[0].id, cust.jar);
      check('a call still to come has no screen of three choices: its answer offers the report form and "Block", and no rating', notOver.body?.afterEnd === null && notOver.body.report?.label === REPORT_WORDS.reportPerson(hostName) && notOver.body.block?.label === BLOCK_WORDS.label(hostName) && notOver.body.rating === null && notOver.body.free === RESULTS_WORDS.free && notOver.body.receipts.length === 0);
      await db.delete(schema.calls).where(eq(schema.calls.id, coming[0].id));
    }

    // ----------------------------------------------------------------------
    console.log("\n2. Rating: once, for good, and only a call that can be rated");
    {
      const ratingsOf = (callId: string) => db.select().from(schema.ratings).where(eq(schema.ratings.callId, callId));
      check("stars that are no whole number from 1 to 5 are refused, in the rule's own sentence", sentence(await rate(fin.id, cust.jar, 0)) === "Choose 1 to 5 stars." && sentence(await rate(fin.id, cust.jar, 6)) === "Choose 1 to 5 stars." && sentence(await rate(fin.id, cust.jar, "5")) === "Choose 1 to 5 stars." && sentence(await rate(fin.id, cust.jar, 4.5)) === "Choose 1 to 5 stars." && (await ratingsOf(fin.id)).length === 0);
      check("nobody signed in, a stranger and a browser rate nothing", refusal(await rate(fin.id, undefined, 5)) === "not_signed_in" && refusal(await rate(fin.id, stranger.jar, 5)) === "not_found" && refusal(await asBrowser(`/api/app/calls/${fin.id}/rate`, { jar: cust.jar, body: { stars: 5 } })) === "not_the_app" && (await ratingsOf(fin.id)).length === 0);
      const sent = await rate(fin.id, cust.jar, 4);
      const [mine] = await ratingsOf(fin.id);
      check("the customer gives 4 stars: saved, about the host, in her role as host", sent.status === 200 && (sent.json as AppRated).notice === RESULTS_WORDS.rateSaved && keys(sent.json) === "notice" && mine?.stars === 4 && mine.raterId === cust.id && mine.ratedId === host.id && mine.ratedAs === "host", `${sent.status} ${sent.text.slice(0, 120)}`);
      const after = await results(fin.id, cust.jar);
      const hers = await results(fin.id, host.jar);
      check("his answer now says what he gave; hers is as it was, and holds nothing of his rating", after.body?.rating?.state === "given" && after.body.rating.words === RESULTS_WORDS.rated(hostName, 4) && hers.body?.rating?.state === "open" && !hers.reply.text.includes("4 stars."));
      // Plans/157: the stars given travel as a number too, with their title (what he gave, in the question's place) and the stars' names, and until when another can be pressed.
      {
        const given = after.body?.rating?.state === "given" ? after.body.rating : null;
        const until = given?.changeUntil ? new Date(given.changeUntil).getTime() : 0;
        check("his answer carries the 4 stars to draw, and the moment until which he can press another: five minutes from his press", given?.stars === 4 && given.title === RESULTS_WORDS.rated(hostName, 4) && given.labels?.length === 5 && given.labels[3] === RESULTS_WORDS.stars(4) && Math.abs(until - (mine.createdAt.getTime() + 5 * 60_000)) < 1000, JSON.stringify(given));
        const next = ((await asApp(`/api/app/calls/${fin.id}/results?next=1`, { jar: cust.jar })).json as AppResults).next;
        check('once he has rated, "Next call with …" is behind him: nothing is first', next === null, JSON.stringify(next));
      }
      // Plans/157: for five minutes from the first press another star changes the rating; after them it stands.
      const changed = await rate(fin.id, cust.jar, 1);
      check("another star right away changes the rating: still one row", changed.status === 200 && (await ratingsOf(fin.id)).length === 1 && (await ratingsOf(fin.id))[0].stars === 1);
      // After 1 or 2 stars "Report" and "Block" also stand right under the stars (plans/203-after-a-bad-call.md, part A).
      {
        const low = (await results(fin.id, cust.jar)).body;
        check("after 1 star \"Report\" and \"Block\" stand under the stars too; nobody gets an ID choice who has none to make", JSON.stringify(low?.summary?.actions?.under) === JSON.stringify({ block: true }) && low?.idChoice === null && (await results(fin.id, host.jar)).body?.summary?.actions?.under === null, JSON.stringify(low?.summary?.actions));
        check("and after 2 stars", (await rate(fin.id, cust.jar, 2)).status === 200 && JSON.stringify((await results(fin.id, cust.jar)).body?.summary?.actions?.under) === JSON.stringify({ block: true }));
        check("after 3 stars they are behind the three dots only", (await rate(fin.id, cust.jar, 3)).status === 200 && (await results(fin.id, cust.jar)).body?.summary?.actions?.under === null);
      }
      check("and back to 4", (await rate(fin.id, cust.jar, 4)).status === 200 && (await ratingsOf(fin.id))[0].stars === 4);
      await db.update(schema.ratings).set({ createdAt: new Date(Date.now() - 6 * 60_000) }).where(eq(schema.ratings.id, mine.id));
      const again = await rate(fin.id, cust.jar, 1);
      {
        const late = (await results(fin.id, cust.jar)).body?.rating;
        check("six minutes after the first press his answer says that the stars stand", late?.state === "given" && late.stars === 4 && late.changeUntil === null, JSON.stringify(late));
      }
      check("six minutes after the first press a rating is refused, and the one given stands", refusal(again) === "not_valid" && sentence(again) === "You have already rated this call. A rating can no longer be changed." && (await ratingsOf(fin.id)).length === 1 && (await ratingsOf(fin.id))[0].stars === 4);
      check("the host rates too, about the customer", (await rate(fin.id, host.jar, 5)).status === 200 && (await ratingsOf(fin.id)).some((one) => one.raterId === host.id && one.ratedId === cust.id && one.ratedAs === "customer" && one.stars === 5) && (await results(fin.id, host.jar)).body?.rating?.state === "given");
      // (On the website the sentence is the title over the stars given, which are only drawn: plans/153, "Rate Sam Lee".)
      {
        const drawn = await page(fin.id, cust.jar);
        check("the website's page says the same of his rating, as the title over the stars that stand", drawn.includes(`>${RESULTS_WORDS.rated(hostName, 4)}</h2>`) && drawn.includes('data-star-row="given"') && !drawn.includes(RESULTS_WORDS.rateTitle(hostName)));
      }

      // Outside each condition: no stars are offered, and the step refuses in the rule's sentence.
      // (`state`: what the answer says in the rating's place. A call that can no longer, or never, be rated keeps its
      // own state and sentence, plans/61; one that was never to be rated, ended with the earlier button, has none.)
      const saysWhy = { not_yet: RESULTS_WORDS.rateNotYet("running"), too_late: RESULTS_WORDS.rateTooLate, never: RESULTS_WORDS.rateNever };
      const cannot = async (label: string, call: CallRow, state: "not_yet" | "too_late" | "never" | null, why: string) => {
        const read = await results(call.id, cust.jar);
        const tried = await rate(call.id, cust.jar, 5);
        check(label, read.reply.status === 200 && (state === null ? read.body?.rating === null : read.body?.rating?.state === state && read.body.rating.words === saysWhy[state]) && refusal(tried) === "not_valid" && sentence(tried) === why && (await ratingsOf(call.id)).length === 0, `${JSON.stringify(read.body?.rating)} / ${sentence(tried)}`);
      };
      await cannot("a call that ended 8 days ago: too late", await pastCall(host, cust, { endedMinutesAgo: 8 * 24 * 60 }), "too_late", "The 7 days to rate this call are over.");
      await cannot("the two were together for under 2 minutes: never", await pastCall(host, cust, { host: [0, 60], customer: [0, 60] }), "never", "This call cannot be rated.");
      await cannot("the customer never came: never", await pastCall(host, cust, { customer: null }), "never", "This call cannot be rated.");
      // (Since plans/125 the stars come the moment a call is over: only a call that is still running is "not yet".)
      await cannot("a call whose booked end is 10 minutes away: not yet, and the answer says when", await pastCall(host, cust, { open: true, endedMinutesAgo: -10 }), "not_yet", "This call can be rated as soon as it is over.");
      const justOver = await pastCall(host, cust, { open: true, endedMinutesAgo: 0 });
      check("a call that is just over, its room not written down as closed yet: the stars are there at once", (await results(justOver.id, cust.jar)).body?.rating?.state === "open");
      await cannot("a call from the admin test page: never", await pastCall(host, cust, { source: "admin" }), "never", "This call cannot be rated.");
      const old = await pastCall(host, cust, { oldStop: true });
      await cannot('a call ended with the earlier button, "End call and report": never', old, null, "This call cannot be rated.");
      const oldRead = await results(old.id, cust.jar);
      check("such a call keeps its own line, and the customer is not offered to book again", said(oldRead.body?.ended) === said(RESULTS_WORDS.endedOld(old.safetyEndedAt!)) && oldRead.body?.bookAgain === null && oldRead.body.afterEnd !== null, said(oldRead.body?.ended));
    }

    // ----------------------------------------------------------------------
    console.log("\n3. The host's private note");
    {
      const note = (jar: Jar | undefined, body: unknown) => step(fin.id, "note", jar, body);
      const text = `Likes mornings ${RUN}`;
      check("only the call's host has this step", refusal(await note(cust.jar, { text, shown: null })) === "not_found" && refusal(await note(stranger.jar, { text, shown: null })) === "not_found" && refusal(await note(undefined, { text, shown: null })) === "not_signed_in" && refusal(await note(host.jar, { text })) === "not_valid" && refusal(await note(host.jar, { shown: null })) === "not_valid");
      const saved = await note(host.jar, { text, shown: null });
      const [stored] = await db.select().from(schema.hostNotes).where(and(eq(schema.hostNotes.hostId, host.id), eq(schema.hostNotes.customerId, cust.id)));
      check("she saves a note: stored, and answered with the note as it now stands", saved.status === 200 && (saved.json as AppNoteSaved).text === text && (saved.json as AppNoteSaved).words === WAITING_WORDS.noteSaved && stored?.text === text, `${saved.status} ${saved.text.slice(0, 120)}`);
      check("her answer shows it; the customer's answer holds no word of it", (await results(fin.id, host.jar)).body?.note?.text === text && !(await results(fin.id, cust.jar)).reply.text.includes(text));
      const stale = await note(host.jar, { text: "Something else", shown: null });
      check("a save from a box that is out of date is refused, and nothing is lost", refusal(stale) === "not_valid" && sentence(stale).endsWith(WAITING_WORDS.noteNotSaved) && (await db.select().from(schema.hostNotes).where(and(eq(schema.hostNotes.hostId, host.id), eq(schema.hostNotes.customerId, cust.id))))[0]?.text === text, sentence(stale));
      check("the website's page shows her the same note", (await page(fin.id, host.jar)).includes(text) && !(await page(fin.id, cust.jar)).includes(text));
    }

    // ----------------------------------------------------------------------
    console.log("\n4. Following from this screen, on the addresses the host's page already has");
    {
      const follow = (name: string, body: unknown = {}) => asApp(`/api/app/hosts/${handle}/${name}`, { jar: cust.jar, body });
      const box = async () => (await results(fin.id, cust.jar)).body?.follow ?? null;
      const lineOf = async () => (await db.select().from(schema.follows).where(and(eq(schema.follows.followerId, cust.id), eq(schema.follows.hostId, host.id))))[0];
      check('"Don\'t follow": no call will make him follow her', (await follow("unfollow")).status === 200 && (await lineOf())?.unfollowedAt != null);
      const offered = await box();
      check("the box then offers the plain Follow button", offered?.box === "offer" && offered.button === RESULTS_WORDS.follow && offered.words === null && offered.standing === null && offered.online === null, JSON.stringify(offered));
      check("he follows", (await follow("follow")).status === 200 && (await lineOf())?.unfollowedAt === null);
      const following = await box();
      check("the box says so, with the way out", following?.box === "following" && following.words === RESULTS_WORDS.following(hostName) && following.standing === RESULTS_WORDS.followingNow && following.button === RESULTS_WORDS.unfollow, JSON.stringify(following));
      // The email about "available now" is offered only while those emails are set up where the app runs.
      if (following?.online) {
        check("he is offered an email when she is available now, in the website's words", following.online.label === RESULTS_WORDS.emailWhenOnline(hostName) && following.online.small === RESULTS_WORDS.emailWhenOnlineSmall);
        check("he says yes: saved, and the offer is gone", (await follow("choices", { tellOnline: true })).status === 200 && (await lineOf())?.tellOnline === true && (await box())?.online === null);
      } else console.log("  --   (the emails about \"available now\" are not set up where the app runs: that offer is not in the answer, and was not tried)");
      // Her page hidden: he cannot be sent there to book, and the box of someone who follows stays.
      await db.update(schema.hostProfiles).set({ hidden: true }).where(eq(schema.hostProfiles.userId, host.id));
      const hidden = await results(fin.id, cust.jar);
      await db.update(schema.hostProfiles).set({ hidden: false }).where(eq(schema.hostProfiles.userId, host.id));
      check('while her page cannot be opened, "Book another call" is not offered; his following still shows', hidden.reply.status === 200 && hidden.body?.bookAgain === null && hidden.body.follow?.box === "following");
      check("he unfollows", (await follow("unfollow")).status === 200 && (await box())?.box === "offer");
    }

    // ----------------------------------------------------------------------
    console.log("\n5. Time added to a call, a refund, and a free call");
    {
      // 10 minutes, then 10 more that the host accepted: the call's own payment, and one for the added time.
      const call = await pastCall(host, cust, { minutes: 20, price: 2000 });
      const firstEnd = new Date(call.startsAt.getTime() + 10 * MINUTE);
      const own = await paymentOf(call.id);
      await db.update(schema.payments).set({ coversUntil: firstEnd, bookedCents: 1333 }).where(eq(schema.payments.id, own.id));
      const [extension] = await db.insert(schema.callExtensions).values({ callId: call.id, minutes: 10, oldEndsAt: firstEnd, newEndsAt: call.endsAt, priceCents: 1333, status: "accepted", decidedAt: firstEnd }).returning();
      await charged(call, 1333, "attendance", 600);
      const charge = await paymentOf(call.id);
      await db.insert(schema.payments).values({ ...charge, id: randomUUID(), extensionId: extension.id, coversFrom: firstEnd, coversUntil: call.endsAt, stripePaymentIntentId: null });
      const his = await results(call.id, cust.jar);
      const hers = await results(call.id, host.jar);
      check("two receipts, one for each payment: the call itself, then the added minutes", his.body?.receipts.length === 2 && his.body.receipts[0].title === "Payment" && his.body.receipts[0].headline === "Charged $13.33 of the $13.33 booked." && his.body.receipts[1].title === "Payment for 10 more minutes" && his.body.receipts[1].headline === "Charged $13.33 of the $13.33 held." && hers.body?.receipts.length === 2, JSON.stringify(his.body?.receipts.map((receipt) => receipt.title)));
      check("the booked time says what of it was added", said(his.body?.booked).endsWith("(20 minutes). That includes 10 minutes added during the call."), said(his.body?.booked));
      check("the added time has a receipt of its own, with no line about why (an ordinary charge by the time); and the host's share is on each of her receipts, on none of his", his.body?.receipts.length === 2 && !rowsOf(his.body, 1).includes("Why this amount") && rowsOf(hers.body, 1).includes("My share") && !/fee|share|payout|collect/i.test(noIds(his.reply.text)));
      // The host gives $5.00 back on the call's own payment, with a message.
      const message = `Sorry about the noise ${RUN}`;
      await db.insert(schema.refunds).values({ paymentId: charge.id, amountCents: 500, decidedBy: host.id, decidedAs: "host", reason: message, status: "done", finishedAt: new Date() });
      await db.update(schema.payments).set({ refundedCents: 500 }).where(eq(schema.payments.id, charge.id));
      const back = await results(call.id, cust.jar);
      check("what was given back is on the receipt as figures: how much, by whom, where it stands, and what was paid in the end", back.body?.receipts[0].givenBack.join() === "Refund of $5.00 by the host: sent" && rowOf(back.body, "Refunded") === "$5.00" && rowOf(back.body, "Total") === "$8.33" && back.body.receipts[1].givenBack.length === 0, JSON.stringify(back.body?.receipts[0]?.givenBack));
      check("the message that went with it is on the website's page, and not in the app's answer; nor is anything about asking for a refund", words(await page(call.id, cust.jar)).includes(message) && !back.reply.text.includes(message) && !(await results(call.id, host.jar)).reply.text.includes(message) && !/refund request|ask for a refund/i.test(back.reply.text) && keys(back.body) === PARTS);

      const free = await pastCall(host, cust);
      const read = await results(free.id, cust.jar);
      check("a free call: no receipt, and one sentence that says so", read.body?.receipts.length === 0 && read.body.free === RESULTS_WORDS.free && (await results(free.id, host.jar)).body?.free === RESULTS_WORDS.free);
    }

    // ----------------------------------------------------------------------
    console.log('\n6. Calls ended with "End call now"');
    {
      // The host ended it 10 minutes in: her 10 minutes, $13.33.
      const hostEnds = await pastCall(host, cust, { price: 2000, endedNow: "host" });
      await charged(hostEnds, 1333, "attendance", 600);
      const his = await results(hostEnds.id, cust.jar);
      const hers = await results(hostEnds.id, host.jar);
      check("the host ended it: his answer names her and the rule, hers says \"You\"", said(his.body?.ended) === said(RESULTS_WORDS.endedNow(hostName, hostEnds.safetyEndedAt!, END_WORDS.money("customer", "minutes", names))) && said(hers.body?.ended) === said(RESULTS_WORDS.endedNow("You", hostEnds.safetyEndedAt!, END_WORDS.money("host", "minutes", names))), `${said(his.body?.ended)} / ${said(hers.body?.ended)}`);
      check("both can rate it", his.body?.rating?.state === "open" && hers.body?.rating?.state === "open");
      // With no word yet from him about following her (what he said in part 4 is taken away again): after a call
      // that ran to its end the follow is still to come, after one that was ended it is not.
      await db.delete(schema.follows).where(and(eq(schema.follows.followerId, cust.id), eq(schema.follows.hostId, host.id)));
      const plainBox = (await results(fin.id, cust.jar)).body?.follow?.box ?? "nothing";
      const endedBox = (await results(hostEnds.id, cust.jar)).body?.follow?.box;
      check("no follow comes by itself after it: the plain Follow button, where a call that ran to its end shows nothing", plainBox === "nothing" && endedBox === "offer", `${plainBox} ${endedBox}`);
      check("its answer has the same parts as any other, and nothing about a tip", keys(his.body) === PARTS && nothingForbidden(his.reply.text) && nothingForbidden(hers.reply.text));
      check("the website's page says the same sentence to him", words(await page(hostEnds.id, cust.jar)).includes(`${hostName} ended this call on`) && words(await page(hostEnds.id, cust.jar)).includes(END_WORDS.money("customer", "minutes", names)!));

      // The customer ended it 10 minutes in: his whole booked time, and the receipt says why.
      // Whether an answer says that somebody was reported. (Every answer's record says its times are "as reported by the
      // video service": that sentence is about no person, and is set aside first.)
      const saysReported = (text: string) => /reported/i.test(text.replaceAll("as reported by the video service", ""));
      const custEnds = await pastCall(host, cust, { price: 2000, endedNow: "customer" });
      await charged(custEnds, 4000, "customer_ended", 600);
      const mine = await results(custEnds.id, cust.jar);
      const theirs = await results(custEnds.id, host.jar);
      check("the customer ended it: the box says who, and the rule, to each in their own words", said(mine.body?.ended) === said(RESULTS_WORDS.endedNow("You", custEnds.safetyEndedAt!, END_WORDS.money("customer", "whole", names))) && said(theirs.body?.ended) === said(RESULTS_WORDS.endedNow(cust.name, custEnds.safetyEndedAt!, END_WORDS.money("host", "whole", names))), `${said(mine.body?.ended)} / ${said(theirs.body?.ended)}`);
      check("the receipt says why the charge includes the rest of the booking, by role", rowOf(mine.body, "Why this amount") === END_WORDS.whyWhole("customer") && rowOf(theirs.body, "Why this amount") === END_WORDS.whyWhole("host") && mine.body?.receipts[0].headline === "Charged $40.00 of the $40.00 booked.");
      check("both can rate that one too", mine.body?.rating?.state === "open" && theirs.body?.rating?.state === "open");

      // He ended it and reported her, and the report lowered the charge to the minutes.
      const lowered = await pastCall(host, cust, { price: 2000, endedNow: "customer" });
      await db.update(schema.calls).set({ endReportEffect: "minutes", endReportAt: new Date(lowered.safetyEndedAt!.getTime() + MINUTE) }).where(eq(schema.calls.id, lowered.id));
      await charged(lowered, 1333, "attendance", 600);
      const told = await results(lowered.id, cust.jar);
      const untold = await results(lowered.id, host.jar);
      check("his report lowered the charge: his answer says so", said(told.body?.ended).endsWith(END_WORDS.money("customer", "lowered", names)!) && said(told.body?.ended).includes(`You reported ${hostName}`), said(told.body?.ended));
      check("her answer reads like any charge by the minutes, and nowhere says that she was reported", said(untold.body?.ended).endsWith("It is charged for your time in the call up to that moment.") && !saysReported(untold.reply.text) && keys(untold.body) === HOST_PARTS && !rowsOf(untold.body).includes("Why this amount"), said(untold.body?.ended));
      // He ended it and reported her, and the guard did not lower it.
      const kept = await pastCall(host, cust, { price: 2000, endedNow: "customer" });
      await db.update(schema.calls).set({ endReportEffect: "whole", endReportAt: new Date(kept.safetyEndedAt!.getTime() + MINUTE) }).where(eq(schema.calls.id, kept.id));
      await charged(kept, 4000, "customer_ended", 600);
      const keptHis = await results(kept.id, cust.jar);
      const keptHers = await results(kept.id, host.jar);
      check("a report that did not lower it: said to him, and her answer is exactly as for a call he simply ended", said(keptHis.body?.ended).includes("Your report was saved. It does not change what this call is charged") && said(keptHers.body?.ended) === said(RESULTS_WORDS.endedNow(cust.name, kept.safetyEndedAt!, END_WORDS.money("host", "whole", names))) && !saysReported(keptHers.reply.text), said(keptHis.body?.ended));

      // The screen of three choices now points to this screen with both of its lines about the money.
      const settled = (await asApp(`/api/app/calls/${custEnds.id}/ended`, { jar: cust.jar })).json as AppEndedScreen | null;
      check("once the money is settled, the line after \"End call now\" points to the call's page, not to the website", settled?.lines.includes(END_WORDS.moneyDone) === true && !settled.lines.join(" ").includes("website") && settled.results === END_WORDS.toResults, JSON.stringify(settled?.lines));
      check("and that screen says that he can still rate the call", settled?.rate === END_WORDS.rate(hostName, true), String(settled?.rate));
      const waits = await pastCall(host, cust, { price: 2000, endedNow: "host" });
      await pretendHeld(waits);
      const waiting = (await asApp(`/api/app/calls/${waits.id}/ended`, { jar: cust.jar })).json as AppEndedScreen | null;
      check("while the money is still to be taken, its line says when and where the amount will be", waiting?.lines.includes(END_WORDS.moneyWhen) === true && !waiting.lines.includes(END_WORDS.moneyDone), JSON.stringify(waiting?.lines));
      const receipt = (await results(waits.id, cust.jar)).body?.receipts[0];
      const takeAt = new Date(waits.startsAt.getTime() + DAY + 3 * MINUTE).toISOString();
      check("and the receipt there says what the record gives now, and when it is taken", receipt?.headline === "$40.00 is held on your card. The charge is worked out after the call." && said(receipt.toBe) === `To be charged: $13.33, on ${takeAt}. Nothing is taken from the card before then.` && receipt.rows.length === 0, `${receipt?.headline} / ${said(receipt?.toBe)}`);
      check("after he has rated, that screen no longer says he can", (await rate(custEnds.id, cust.jar, 3)).status === 200 && ((await asApp(`/api/app/calls/${custEnds.id}/ended`, { jar: cust.jar })).json as AppEndedScreen | null)?.rate === null);
    }

    // ----------------------------------------------------------------------
    console.log("\n7. A call that was tipped on the website");
    {
      // A tip of $5.00 for the first call, paid ($4.55 of it the host's: the payment fee comes out of it), written as our own record only.
      const [tip] = await db.insert(schema.contributions).values({ callId: fin.id, hostId: host.id, contributorId: cust.id, kind: "tip", amountCents: 500, tipCents: 455, status: "ended", endedAt: new Date(), endedHow: "paid", requestKey: `appresults-${randomUUID()}` }).returning();
      await db.insert(schema.contributionPayments).values({ contributionId: tip.id, number: 1, originKey: `appresults-${randomUUID()}`, amountCents: 500, feePercentBps: 0, feeFixedCents: 0, feeForeignCardBps: 0, status: "taken", authorisedAt: new Date(), takenAt: new Date(), takenCents: 500 });
      const web = await page(fin.id, cust.jar);
      check("the website's page of that call shows the tip", web.includes("data-tip=") && words(web).includes(`My tip for ${hostName}: $5.00`), web.includes("data-tip=") ? "" : "no tip line on the page");
      const his = await results(fin.id, cust.jar);
      const hers = await results(fin.id, host.jar);
      check("the app's answer for that call holds no word of it, for either of the two, and no figure of it", his.reply.status === 200 && nothingForbidden(his.reply.text) && nothingForbidden(hers.reply.text) && !his.reply.text.includes("5.46") && !hers.reply.text.includes("$5.00") && keys(his.body) === PARTS && keys(hers.body) === HOST_PARTS);
      check("and the call's own receipt is as it was", his.body?.receipts.length === 1 && his.body.receipts[0].headline === "Charged $40.00 of the $40.00 booked." && rowOf(hers.body, "My share") === "$35.04 (87.6%)");
      check("no step about a tip is open to the app", refusal(await step(fin.id, "tip", cust.jar)) === "not_found" && refusal(await step(fin.id, "tips", cust.jar, { amount: 5 })) === "not_found");
    }

    // ----------------------------------------------------------------------
    console.log('\n8. A cancelled call: "Report" and "Block" from this screen');
    {
      // A finished call between the host and a second customer, and one the host cancelled.
      const had = await pastCall(host, second, { endedMinutesAgo: 3 * 24 * 60 });
      const gone = await pastCall(host, second, { price: 2000, cancelled: true });
      await db.update(schema.payments).set({ status: "closed_uncharged", reviewReason: "The call was cancelled.", transferStatus: "not_owed" }).where(eq(schema.payments.callId, gone.id));
      const { reply, body } = await results(gone.id, second.jar);
      const hers = await results(gone.id, host.jar);
      check("it says who cancelled it and when, and that nothing was charged", reply.status === 200 && said(body?.cancelled) === said(RESULTS_WORDS.cancelled({ cancelledAt: gone.cancelledAt!, cancelledBy: "host", cancelledLate: false })) && body?.receipts[0].headline === "Nothing was charged for this call." && body.receipts[0].small.join() === "The call was cancelled." && body.receipts[0].rows.length === 0, `${said(body?.cancelled)} / ${body?.receipts[0]?.headline}`);
      check("it is not rated, and no follow comes from it", body?.rating === null && hers.body?.rating === null && body?.follow?.box === "offer");
      check("a cancelled call has no screen of three choices", refusal(await asApp(`/api/app/calls/${gone.id}/ended`, { jar: second.jar })) === "not_found" && body?.afterEnd === null && hers.body?.afterEnd === null);
      check('so this screen offers the report form and "Block" itself, to both, with the question to ask first', body?.report?.label === REPORT_WORDS.reportPerson(hostName) && body.block?.label === BLOCK_WORDS.label(hostName) && body.block.sure.startsWith(`You will have no more calls with ${hostName}, and ${hostName} can no longer write to you.`) && body.block.sure.endsWith(`${hostName} is not told that you blocked them.`) && body.block.yes === BLOCK_WORDS.yes && body.block.no === BLOCK_WORDS.no && hers.body?.report?.label === REPORT_WORDS.reportPerson(second.name) && hers.body.block?.label === BLOCK_WORDS.label(second.name), JSON.stringify(body?.block));
      check("that question names no contribution", !/contribution/i.test(body?.block?.sure ?? "contribution"));
      await setSwitches({ appMemberships: "off" });
      const off = (await results(gone.id, second.jar)).body?.block?.sure;
      await setSwitches({ appMemberships: "on" });
      check("with memberships off for the apps it names none", (off ?? "").startsWith(`You will have no more calls with ${hostName}, and ${hostName} can no longer write to you.`) && !/membership|contribution/i.test(off ?? "membership"), String(off));
      check('"Book another call" is not offered on their earlier call either', (await results(had.id, second.jar)).body?.bookAgain === null);

      // The host reports him from the cancelled call: the form opens for it, and the report is taken.
      const form = await asApp(`/api/app/report?call=${gone.id}`, { jar: host.jar });
      const reason = (form.json as AppReportForm | null)?.reasons?.[0]?.key ?? "other";
      const reported = await asApp("/api/app/report", { jar: host.jar, body: { place: "call", id: gone.id, reason, text: `About the cancelled call ${RUN}` } });
      const [report] = await db.select().from(schema.reports).where(and(eq(schema.reports.reporterId, host.id), eq(schema.reports.reportedId, second.id)));
      check('"Report" works from a cancelled call: the form opens, and the report is saved about the other person', form.status === 200 && (form.json as AppReportForm | null)?.stopped === null && reported.status === 200 && report?.context === "call" && report.contextId === gone.id, `${form.status} ${reported.status} ${reported.text.slice(0, 120)}`);
      await db.delete(schema.blocks).where(or(eq(schema.blocks.blockerId, host.id), eq(schema.blocks.blockedId, host.id)));

      // He blocks her from the cancelled call: the step names only the call.
      const blocked = await step(gone.id, "block", second.jar);
      const [block] = await db.select().from(schema.blocks).where(and(eq(schema.blocks.blockerId, second.id), eq(schema.blocks.blockedId, host.id)));
      check('"Block" works from a cancelled call: the block stands', blocked.status === 200 && (blocked.json as { notice?: string }).notice === BLOCK_WORDS.done && Boolean(block), `${blocked.status} ${blocked.text.slice(0, 120)}`);
      const across = await results(had.id, second.jar);
      check('across a block "Book another call" is not offered, and his own block takes the follow box away', across.reply.status === 200 && across.body?.bookAgain === null && across.body.follow === null);
      const hersAcross = await results(had.id, host.jar);
      check('across a block "Write to" is offered to neither of the two (plans/61)', across.body?.write === null && hersAcross.reply.status === 200 && hersAcross.body?.write === null);
      check("both still read the results of their calls across the block", (await results(gone.id, host.jar)).reply.status === 200 && (await results(had.id, host.jar)).reply.status === 200 && (await results(gone.id, second.jar)).reply.status === 200);
    }

    // ----------------------------------------------------------------------
    console.log("\n9. A member's call (one month of a test membership is paid at Stripe, in test money)");
    {
      // A member the real way: the two have talked, the host invites, the person joins and pays the month.
      const payer = { id: member.id, name: member.name, email: member.email };
      await pastCall(host, member, { endedMinutesAgo: 2 * 24 * 60 });
      const invitation = await J.invite({ hostId: host.id, customerId: member.id, now: new Date() });
      const started = await J.join({ customerId: member.id, inviteId: invitation.inviteId, requestId: randomUUID(), agreed: true, wordingVersion: MEMBERSHIP_WORDING_VERSION, now: new Date() });
      const monthNow = async () => (await db.select().from(months).where(eq(months.id, started.monthId)))[0];
      await C.payNow({ monthId: started.monthId, memberId: member.id });
      await stripe().paymentIntents.confirm((await monthNow()).stripePaymentIntentId!, { payment_method: "pm_card_visa", return_url: "https://example.com/return" });
      await C.syncMonth(started.monthId, new Date());
      // A 30-minute call booked from the month at the member's first open time.
      const view = await MB.memberBookingView(member.id, host.id, new Date());
      const [first] = view ? await MB.memberOpenTimes(view, 30, new Date()) : [];
      if (!view || !first) throw new Error("The test member has no open time to book.");
      const booked = await MB.bookAsMember({ customer: payer, hostId: host.id, startsAt: first.startsAt, lengthMinutes: 30, requestKey: randomUUID(), seen: { pricePer15Cents: (await monthNow()).pricePer15Cents, freeCancelMinutes: view.offer.freeCancelMinutes, wordsVersion: CARD_CONSENT_VERSION }, now: new Date() });
      if (booked.outcome !== "booked" || !booked.booking.callId) throw new Error(`The test member's call could not be booked: ${booked.outcome} ${booked.message ?? ""}`);
      const id = booked.booking.callId;
      const payment = await paymentOf(id);
      const his = await results(id, member.jar);
      const hers = await results(id, host.jar);
      check("a member's call: its receipt says that membership time is set aside, to both", payment?.kind === "member_call" && his.body?.receipts.length === 1 && his.body.receipts[0].title === "Paid from the membership" && his.body.receipts[0].headline === "$15.00 of membership time is set aside for this call. What is used is worked out after the call." && hers.body?.receipts[0].headline === his.body.receipts[0].headline, `${payment?.kind} / ${his.body?.receipts[0]?.title} / ${his.body?.receipts[0]?.headline}`);
      check("nothing of the month's own payment, the fee or her share is in the member's answer", keys(his.body) === PARTS && !/fee|share|payout|collect/i.test(noIds(his.reply.text)) && nothingForbidden(his.reply.text) && nothingForbidden(hers.reply.text));
      check("the website's page says the same sentence", words(await page(id, member.jar)).includes(his.body?.receipts[0]?.headline ?? "no receipt"));
    }

    // ----------------------------------------------------------------------
    console.log("\n10. A host who has no membership yet: the way to her first one, after a good call (plans/199)");
    {
      // A second host, able to offer a membership (a page with a price, paid out, her ID confirmed, memberships open
      // for her) who has never made one.
      const fresh = await newPerson("fresh");
      const freshHandle = `rs${RUN}fresh`;
      await db.insert(schema.hostProfiles).values({ userId: fresh.id, handle: freshHandle, handleKey: freshHandle, displayName: `Nora New ${RUN}`, pricePer15Cents: 2000, status: "approved", usConfirmedAt: now });
      await db.insert(schema.hostSettings).values({ userId: fresh.id, payoutsReady: true }).onConflictDoUpdate({ target: schema.hostSettings.userId, set: { payoutsReady: true } });
      await db.insert(schema.hostCalendars).values({ userId: fresh.id, timeZone: "America/New_York", lengths: "30", noticeHours: 24, noticeMinutes: 1440, horizonWeeks: 2, breakMinutes: 5 });
      await db.insert(schema.weeklyHours).values([1, 2, 3, 4, 5].map((weekday) => ({ hostId: fresh.id, weekday, startMinute: 540, endMinute: 1020 })));
      await db.insert(schema.identityChecks).values({ userId: fresh.id, stripeSessionId: `vs_appresults_${RUN}`, status: "verified", adult: true, checkedAt: now });
      await setSwitches({ membershipsHosts: [...new Set([...(await switches()).membershipsHosts, fresh.id])] });
      const call = await pastCall(fresh, cust, { price: 2000 });
      await charged(call, 4000);
      const web = async (query = "") => (await asBrowser(`/calls/${call.id}/results${query}`, { jar: fresh.jar })).text;
      const first = async () => (await results(call.id, fresh.jar)).body?.createMembership ?? null;
      const WITH_FIRST = [...HOST_PARTS.split(","), "createMembership"].sort().join(",");

      check("before she rates there is nothing about a membership, in the app's answer or on the website's page", (await first()) === null && keys((await results(call.id, fresh.jar)).body) === HOST_PARTS && !(await web()).includes("data-invite-after-call="));
      check("she gives 5 stars", (await rate(call.id, fresh.jar, 5)).status === 200);
      const shown = await results(call.id, fresh.jar);
      check('then her answer has the one button "Offer … a membership", the form\'s heading and "Not now", and no invitation', JSON.stringify(shown.body?.createMembership) === JSON.stringify({ button: `Offer ${cust.name} a membership`, title: "My membership", notNow: "Not now" }) && shown.body?.invite === null && keys(shown.body) === WITH_FIRST, JSON.stringify(shown.body?.createMembership));
      check("the customer's answer and page hold nothing of it", !("createMembership" in ((await results(call.id, cust.jar)).body ?? {})) && !(await page(call.id, cust.jar)).includes("data-invite-after-call="));
      const closed = await web();
      check("the website's page has the same one button, and the form is not drawn until it is asked for", closed.includes('data-invite-after-call="create"') && closed.includes("data-create-ask") && closed.includes(`>Offer ${cust.name} a membership<`) && !closed.includes("data-create-membership"));
      const opened = await web("?member=open");
      check('asked for, the form stands in the box: "My membership", her regular price per hour in the field, "Add members-only hours", "Create membership" and "Not now"', opened.includes("data-create-membership") && opened.includes(">My membership<") && opened.includes('name="price"') && opened.includes('value="80.00"') && opened.includes(">Add members-only hours<") && opened.includes(">Create membership<") && opened.includes("data-create-not-now"));

      check("3 stars take it away, and 5 bring it back", (await rate(call.id, fresh.jar, 3)).status === 200 && (await first()) === null && !(await web()).includes("data-invite-after-call=") && (await rate(call.id, fresh.jar, 5)).status === 200 && (await first()) !== null);
      await setSwitches({ appMemberships: "off" });
      const appOff = await first();
      await setSwitches({ appMemberships: "on" });
      check("with memberships off for the apps her answer has none; the website's page still has it", appOff === null && (await web()).includes('data-invite-after-call="create"'));
      await db.update(schema.user).set({ pausedAt: now }).where(eq(schema.user.id, cust.id));
      const custPaused = await first();
      await db.update(schema.user).set({ pausedAt: null }).where(eq(schema.user.id, cust.id));
      check("not for a customer whose account is paused: she could not invite them afterwards", custPaused === null && (await first()) !== null);

      // Ten times, then never again: counted by her other calls with 4 or 5 stars for the customer.
      const regulars = [second, member, stranger];
      const others: CallRow[] = [];
      for (let at = 0; at < 10; at++) others.push(await pastCall(fresh, regulars[at % 3], { endedMinutesAgo: (2 + at) * 24 * 60 }));
      const asCustomer = await pastCall(host, fresh, { endedMinutesAgo: 13 * 24 * 60 });
      await db.insert(schema.ratings).values([
        // 3 stars is no good call (the tenth), and stars she gave as a customer are not hers as a host.
        ...others.map((other, at) => ({ callId: other.id, raterId: fresh.id, ratedId: regulars[at % 3].id, ratedAs: "customer" as const, stars: at === 9 ? 3 : at % 2 ? 4 : 5 })),
        { callId: asCustomer.id, raterId: fresh.id, ratedId: host.id, ratedAs: "host" as const, stars: 5 },
      ]);
      check("after nine other good calls it is still there (3 stars, and stars she gave as a customer, do not count)", (await first()) !== null);
      await db.update(schema.ratings).set({ stars: 4 }).where(and(eq(schema.ratings.callId, others[9].id), eq(schema.ratings.raterId, fresh.id)));
      check("after ten other good calls it is gone, in the app's answer and on the website's page", (await first()) === null && !(await web()).includes("data-invite-after-call="));
      await db.update(schema.ratings).set({ stars: 3 }).where(and(eq(schema.ratings.callId, others[9].id), eq(schema.ratings.raterId, fresh.id)));

      // A host who gives no stars (the founder, 31 December 2026): once she has left two calls without stars, the
      // button is on her later calls with no stars asked, above the stars, for ten calls.
      const late = await pastCall(fresh, second, { price: 2000, endedMinutesAgo: 30 });
      await charged(late, 4000);
      const lateFirst = async () => (await results(late.id, fresh.jar)).body?.createMembership ?? null;
      const latePage = async () => (await asBrowser(`/calls/${late.id}/results`, { jar: fresh.jar })).text;
      const unrated = [await pastCall(fresh, member, { endedMinutesAgo: 14 * 24 * 60 })];
      check("a call she has not rated, with one other call left without stars: nothing yet", (await lateFirst()) === null && !(await latePage()).includes("data-invite-after-call="));
      unrated.push(await pastCall(fresh, stranger, { endedMinutesAgo: 15 * 24 * 60 }));
      // (A cancelled call, and one the customer never joined, are not calls she left without stars.)
      const noCalls = [await pastCall(fresh, stranger, { endedMinutesAgo: 40 * 24 * 60, cancelled: true }), await pastCall(fresh, stranger, { endedMinutesAgo: 41 * 24 * 60, customer: null })];
      const above = await lateFirst();
      const abovePage = await latePage();
      check("with two left without stars the button is there with no stars given, and the app is told to draw it above the stars", JSON.stringify(above) === JSON.stringify({ button: `Offer ${second.name} a membership`, title: "My membership", notNow: "Not now", above: true }), JSON.stringify(above));
      check("the website's page has it above the stars too", abovePage.includes('data-first-above="yes"') && abovePage.includes("data-stars-box") && abovePage.indexOf('data-invite-after-call="create"') < abovePage.indexOf("data-stars-box"));
      check("the page of the call she gave 5 stars has it above the stars as well, now that she leaves calls unrated", (await first())?.above === true && (await web()).includes('data-first-above="yes"'));
      check("5 stars leave it where it is, above the stars; 3 take it away", (await rate(late.id, fresh.jar, 5)).status === 200 && (await lateFirst())?.above === true && (await latePage()).includes('data-first-above="yes"') && (await rate(late.id, fresh.jar, 3)).status === 200 && (await lateFirst()) === null);
      await db.delete(schema.ratings).where(and(eq(schema.ratings.callId, late.id), eq(schema.ratings.raterId, fresh.id)));
      for (let at = 0; at < 9; at++) unrated.push(await pastCall(fresh, regulars[at % 3], { endedMinutesAgo: (16 + at) * 24 * 60 }));
      check("with eleven left without stars it is still there", (await lateFirst())?.above === true);
      unrated.push(await pastCall(fresh, member, { endedMinutesAgo: 25 * 24 * 60 }));
      check("with twelve it is gone, in the app's answer and on the website's page", (await lateFirst()) === null && !(await latePage()).includes("data-invite-after-call="));
      // (What follows is about a host who rates: those calls get 3 stars, which is no good call and no call left unrated.)
      await db.insert(schema.ratings).values([late, ...unrated].map((left) => ({ callId: left.id, raterId: fresh.id, ratedId: left.customerId, ratedAs: "customer" as const, stars: 3 })));
      void noCalls;

      // She makes it, the way the app's box does: the Membership screen's own two steps.
      const asked = await asApp("/api/app/host/membership/change?on=1&price=60&minutes=60", { jar: fresh.jar });
      const change = asked.json as { kind?: string; atOnce?: boolean; save?: { on: boolean; priceCents: number; minutes: number; mark: string } } | null;
      const saved = change?.save ? await asApp("/api/app/host/membership/change", { jar: fresh.jar, body: { on: change.save.on, priceCents: change.save.priceCents, minutes: change.save.minutes, mark: change.save.mark } }) : null;
      const [made1] = await db.select().from(schema.membershipOffers).where(eq(schema.membershipOffers.hostId, fresh.id));
      check("a first membership touches nobody: the server says it may be saved at once, and it is", change?.kind === "ok" && change.atOnce === true && saved?.status === 200 && made1?.on === true && made1.pricePer15Cents === 1500 && made1.includedMinutes === 60, `${asked.status} ${saved?.status} ${saved?.text.slice(0, 120)}`);
      const after = await results(call.id, fresh.jar);
      check("then the box is gone and the ordinary invitation stands in its place, with its question", !("createMembership" in (after.body ?? {})) && after.body?.invite?.kind === "invite" && Boolean(after.body.invite.ask) && keys(after.body) === HOST_PARTS, JSON.stringify(after.body?.invite).slice(0, 200));
      const invitePage = await web("?invite=1");
      check("the website's page, come back from \"Create membership\", has the invitation's box and no form of a first membership", invitePage.includes('data-invite-after-call="invite"') && !invitePage.includes("data-create-ask") && !invitePage.includes("data-create-membership"));
    }
  } finally {
    // The founder's switches go back first, whatever becomes of the rest.
    await setSwitches({ memberships: before.memberships, membershipsHosts: before.membershipsHosts, appMemberships: before.appMemberships }).catch(() => {
      failures++;
      console.log(" FAIL  could not put the founder's switches back as they were");
    });
    // An account of this run that was made but never noted (its confirmation email did not come, say) is removed too.
    for (const lost of await db.select({ id: schema.user.id }).from(schema.user).where(like(schema.user.email, `appresults-${RUN}-%`))) if (!made.includes(lost.id)) made.push(lost.id);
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
    const tips = (await db.select({ id: schema.contributions.id }).from(schema.contributions).where(or(inArray(schema.contributions.hostId, ids), inArray(schema.contributions.contributorId, ids)))).map((row) => row.id);
    const tipIds = tips.length ? tips : [randomUUID()];
    await quietly(db.delete(schema.contributionPayments).where(inArray(schema.contributionPayments.contributionId, tipIds)));
    await quietly(db.delete(schema.contributions).where(inArray(schema.contributions.id, tipIds)));
    await quietly(db.delete(schema.reports).where(or(inArray(schema.reports.reporterId, ids), inArray(schema.reports.reportedId, ids))));
    await quietly(db.delete(schema.blocks).where(or(inArray(schema.blocks.blockerId, ids), inArray(schema.blocks.blockedId, ids))));
    await quietly(db.delete(schema.ratings).where(inArray(schema.ratings.callId, callIds)));
    await quietly(db.delete(schema.follows).where(or(inArray(schema.follows.followerId, ids), inArray(schema.follows.hostId, ids))));
    await quietly(db.delete(schema.hostNotes).where(or(inArray(schema.hostNotes.hostId, ids), inArray(schema.hostNotes.customerId, ids))));
    await quietly(db.delete(schema.refunds).where(inArray(schema.refunds.paymentId, paymentIds)));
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
    await quietly(db.delete(schema.identityChecks).where(inArray(schema.identityChecks.userId, ids)));
    await quietly(db.delete(schema.weeklyHours).where(inArray(schema.weeklyHours.hostId, ids)));
    await quietly(db.delete(schema.hostCalendars).where(inArray(schema.hostCalendars.userId, ids)));
    await quietly(db.delete(schema.hostSettings).where(inArray(schema.hostSettings.userId, ids)));
    await quietly(db.delete(schema.hostProfiles).where(inArray(schema.hostProfiles.userId, ids)));
    await quietly(db.delete(schema.emailOutbox).where(like(schema.emailOutbox.to, `appresults-${RUN}-%`)));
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
