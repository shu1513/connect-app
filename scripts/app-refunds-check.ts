/**
 * Testing tool: asks the app running on this computer about a refund after a call, the way the
 * phone app does, and checks it (plans/45-phone-apps/10b-refunds.md): the customer's way to ask,
 * with both reasons, inside and after the time for it, a second request, and the connection
 * record that changed between showing and sending; the host's answer before the money is taken
 * (in full, less, nothing), each asked once more first; "no refund" and giving back after it was
 * taken; a host giving money back with no request at all, more than was charged, and the same
 * refund sent twice; a charge that is still being taken, and nothing charged; a member's call;
 * that the customer, the host of another call, a stranger and a founder who is not this call's
 * host can decide nothing through the app, with a payment of another call or without; that no
 * address closes a request; that a host who has collected can give nothing back, for a call
 * paid by card and for a member's call, with nothing written and no debt made; that words a
 * person at Connect typed are on the website and not in the app's answer; and that the website's
 * own page still says the same sentences.
 *
 * Money really moves, in Stripe's test mode only: four test calls are held with a test card and
 * then charged, let go or refunded, and one month of a test membership is paid (start the app it
 * talks to with the same `.env.local`). The other calls are written straight into the database,
 * as our own record only. It changes the founder's switches and puts them back, and empties the
 * attempt limits, so it only runs against a database made for checking (its name must end in
 * "_check"). Run it without the helper that settles calls: it would take the pretended holds for
 * real ones. It removes what it made, here and at Stripe. It never prints a secret, and on a
 * failure it prints an answer's code and sentence, never the answer itself.
 *
 * Usage: DATABASE_URL=…/something_check npx tsx scripts/app-refunds-check.ts [--app=http://localhost:3000]
 */
import { config } from "dotenv";
config({ path: ".env.local", quiet: true });

import { randomBytes, randomUUID } from "node:crypto";
import http from "node:http";
import { and, desc, eq, inArray, like, or, sql } from "drizzle-orm";
import { APP_ORIGIN } from "../src/lib/auth-rules";
import { APP_HEADER, SIGN_IN_HEADER } from "../src/lib/app-door/rules";
import type { AppHome, AppPart, AppRefund, AppRefundAsked, AppRefundLook, AppRefundStep, Refusal } from "../src/lib/app-door/types";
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
const keys = (value: unknown) => Object.keys((value ?? {}) as object).sort().join(",");
/** A website page's words as a person reads them: no tags, the few marks React writes for quotes put back. */
const words = (html: string) => html.replace(/<!--.*?-->/g, "").replace(/<[^>]+>/g, " ").replace(/&quot;/g, '"').replace(/&#x27;/g, "'").replace(/&amp;/g, "&").replace(/\s+/g, " ");
/** A sentence the app is sent in parts, as plain words (a moment as it is sent). */
const said = (parts: AppPart[] | null | undefined) => (parts ?? []).map((part) => (typeof part === "string" ? part : "bold" in part ? part.bold : part.time)).join("");
/** Nothing in an answer is about a project, a contribution, a diary or a tip. */
const nothingForbidden = (text: string) => !/\btips?\b|tipped|project|contribut|diary/i.test(text);

/** Every part of the answer, and no other: a field that is added must be added here knowingly. */
const PARTS = "ask,givenBack,id,lookAgain,notConfirmed,payments,refundNotKnown,request,role";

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
  const { createPaymentForCall, startHold, syncHold } = await import("../src/lib/payments/hold");
  const { settleOrdinaryCharges } = await import("../src/lib/payments/take");
  const { COLLECTED_WORDS } = await import("../src/lib/payments/rules");
  // The sentences of a refund stand in two words objects since plans/171, part 4 (piece 4f): what a step answers
  // with, and what it refuses with. Read here under the one name this script always used.
  const { REFUND_WORDS: refundWords } = await import("../src/lib/home/refund-words");
  const { REFUND_REFUSALS } = await import("../src/lib/refunds/refusal-words");
  const { reasonElsewhere } = await import("../src/lib/call-page/refund-words");
  const REFUND_WORDS = { ...refundWords, noLongerSo: REFUND_REFUSALS.noLongerSo, reasonElsewhere: reasonElsewhere() };
  const J = await import("../src/lib/membership/join");
  const C = await import("../src/lib/membership/charge");
  const MB = await import("../src/lib/membership/book");
  const { MEMBERSHIP_WORDING_VERSION } = await import("../src/lib/membership/wording");
  const { setSwitches, switches } = await import("../src/lib/safety/switches");
  const { qualityMemberSwitch, setQualityMember } = await import("../src/lib/quality-member/switch");
  await db.delete(schema.rateLimit);

  const now = new Date();
  const made: string[] = [];
  const months = schema.membershipMonths;
  type Person = { id: string; name: string; email: string; jar: Jar };
  /** Signs up the app's way, confirms the email in a browser, finishes "18 and terms" (pretended), and signs in the app's way. */
  async function newPerson(name: string): Promise<Person> {
    const person = { name: `Caller ${name} ${RUN}`, email: `apprefunds-${RUN}-${name}@example.test`, password: randomBytes(12).toString("base64url"), jar: new Map() as Jar };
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
  type PaymentRow = typeof schema.payments.$inferSelect;
  type Made = { call: CallRow; payment: PaymentRow };
  const PRICE = 2000; // $20 per 15 minutes
  const LENGTH = 10; // minutes: $13.33 booked
  const reload = async (id: string) => (await db.select().from(schema.payments).where(eq(schema.payments.id, id)))[0];
  const requestOf = async (callId: string) => (await db.select().from(schema.refundRequests).where(eq(schema.refundRequests.callId, callId)))[0];
  const answersOf = async (callId: string) => {
    const request = await requestOf(callId);
    return request ? db.select().from(schema.refundRequestAnswers).where(eq(schema.refundRequestAnswers.requestId, request.id)) : [];
  };
  const refundsOf = (paymentId: string) => db.select().from(schema.refunds).where(eq(schema.refunds.paymentId, paymentId));
  const debtsOf = (paymentId: string) => db.select().from(schema.hostDebts).where(eq(schema.hostDebts.paymentId, paymentId));

  /** Writes the call's record as the helper leaves it once the room is closed: both people there for the whole booked time. */
  async function attended(call: CallRow) {
    const seconds = Math.round((call.endsAt.getTime() - call.startsAt.getTime()) / 1000);
    for (const who of [call.hostId, call.customerId]) {
      const session = `PA_${randomUUID().slice(0, 12)}`;
      for (const [type, at] of [["participant_joined", 0], ["participant_left", seconds]] as const) {
        await db.insert(schema.attendanceEvents).values({ provider: "livekit", providerEventId: `apprefunds-${randomUUID()}`, callId: call.id, type, roomSessionId: "RM_apprefunds", participantIdentity: who, participantSessionId: session, providerTime: new Date(call.startsAt.getTime() + at * 1000), payload: "{}" });
      }
    }
    await db.update(schema.calls).set({ closedAt: new Date(call.endsAt.getTime() + MINUTE) }).where(eq(schema.calls.id, call.id));
  }
  /** Moves a call into the past, with the stretch its payment covers: it ended `endedMinutesAgo` ago. */
  async function moved(call: CallRow, endedMinutesAgo: number): Promise<CallRow> {
    const endsAt = new Date(Math.floor((Date.now() - endedMinutesAgo * MINUTE) / 1000) * 1000);
    const startsAt = new Date(endsAt.getTime() - (call.endsAt.getTime() - call.startsAt.getTime()));
    await db.update(schema.payments).set({ coversFrom: startsAt, coversUntil: endsAt }).where(eq(schema.payments.callId, call.id));
    const [row] = await db.update(schema.calls).set({ startsAt, endsAt }).where(eq(schema.calls.id, call.id)).returning();
    return row;
  }
  /**
   * A paid call of 10 minutes ($13.33) that took place in full and ended `endedMinutesAgo` ago (20 unless said).
   * `real`: its money is really on hold at Stripe, placed with a test card while the call was still to come, as a
   * customer's browser would; the call is then moved into the past. Otherwise the payment is our own record only,
   * and a case says what state it is in.
   */
  async function pastCall(host: Person, customer: Person, options: { real?: boolean; endedMinutesAgo?: number } = {}): Promise<Made> {
    const startsAt = new Date(Math.ceil((Date.now() + 10 * MINUTE) / 1000) * 1000);
    const { call, payment } = await db.transaction(async (tx) => {
      const [row] = await tx.insert(schema.calls).values({ hostId: host.id, customerId: customer.id, startsAt, endsAt: new Date(startsAt.getTime() + LENGTH * MINUTE), roomName: `apprefunds-${randomUUID()}`, pricePer15Cents: PRICE, freeCancelMinutes: 0 }).returning();
      await createPaymentForCall(tx, row);
      const [paid] = await tx.select().from(schema.payments).where(eq(schema.payments.callId, row.id));
      return { call: row, payment: paid };
    });
    if (options.real) {
      const started = await startHold({ payment, call, customer: { id: customer.id, name: customer.name, email: customer.email }, now: new Date() });
      if (!("alreadyHeld" in started)) {
        const [withIntent] = await db.select().from(schema.payments).where(eq(schema.payments.id, payment.id));
        await stripe().paymentIntents.confirm(withIntent.stripePaymentIntentId!, { payment_method: "pm_card_visa", return_url: "https://example.com/return" });
      }
      const held = await syncHold(payment.id, new Date());
      if (held.status !== "held") throw new Error(`A test hold could not be placed at Stripe: the payment is "${held.status}".`);
    }
    const past = await moved(call, options.endedMinutesAgo ?? 20);
    await attended(past);
    return { call: past, payment: await reload(payment.id) };
  }
  /** A hold only in our own record: nothing is asked of Stripe, and the payment is removed at the end. */
  const pretendHeld = (c: Made) => db.update(schema.payments).set({ status: "held", heldAt: c.call.startsAt, holdExpiresAt: new Date(c.call.endsAt.getTime() + 5 * DAY) }).where(eq(schema.payments.id, c.payment.id));
  /** A charge only in our own record (no money moved): $13.33, with the host's share not collected yet. */
  const pretendCharged = (c: Made) =>
    db
      .update(schema.payments)
      .set({ status: "charged", heldAt: c.call.startsAt, chargedCents: 1333, chargeReason: "attendance", chargedAt: new Date(c.call.endsAt.getTime() + 5 * MINUTE), originalFeeCents: 496, originalHostShareCents: 837, frozenHostSeconds: 600, frozenCustomerSeconds: 600, frozenTogetherSeconds: 600, transferStatus: "due", transferDueAt: new Date(c.call.endsAt.getTime() + DAY) })
      .where(eq(schema.payments.id, c.payment.id));

  const box = async (id: string, jar?: Jar) => {
    const reply = await asApp(`/api/app/calls/${id}/refund`, { jar });
    return { reply, body: reply.status === 200 ? (reply.json as AppRefund) : null };
  };
  const record = async (id: string, jar?: Jar) => {
    const reply = await asApp(`/api/app/calls/${id}/refund/record`, { jar });
    return { reply, body: reply.status === 200 ? (reply.json as AppRefundLook) : null };
  };
  const to = (id: string, name: string, jar: Jar | undefined, body: unknown = {}) => asApp(`/api/app/calls/${id}/refund/${name}`, { jar, body });
  const asked = (reply: Reply) => (reply.status === 200 ? (reply.json as AppRefundAsked) : null);
  const question = (reply: Reply) => (reply.status === 200 ? (reply.json as AppRefundStep).ask : null);
  const notice = (reply: Reply) => (reply.status === 200 ? (reply.json as AppRefundStep).notice : null);
  /** What an answer said, for a failed check: its code and sentence, or that it was an answer. Never the answer itself. */
  const told = (reply: Reply) => (reply.status === 200 ? "an answer" : `${refusal(reply)}: ${sentence(reply)}`);
  /** The website's own page as a person reads it, with the same sign-in, handed over the way a browser does. */
  const page = async (id: string, jar: Jar, query = "") => words((await asBrowser(`/calls/${id}/results${query}`, { jar })).text);
  /**
   * The row "… asked for a refund" for this call on a person's home page (the founder, 24 December 2026): as the apps
   * are sent it, and where it stands on the website's home page (-1: not there), with what stands around it.
   */
  const homeRow = async (c: Made, jar: Jar) => {
    const reply = await asApp("/api/app/home", { jar });
    const html = (await asBrowser("/", { jar })).text;
    const at = html.indexOf(`data-refund-row="${c.call.id}"`);
    const [requests, waiting, coming, calendar] = [html.indexOf("data-requests-to-answer"), html.indexOf("data-waiting-count="), html.indexOf("data-upcoming-calls"), html.indexOf("data-calendar")];
    const top = html.indexOf("data-home-main");
    return {
      app: reply.status === 200 ? ((reply.json as AppHome).refundRequests?.find((row) => row.callId === c.call.id) ?? null) : undefined,
      site: at >= 0,
      link: html.includes(`href="/calls/${c.call.id}/results#refund"`),
      // Her calendar and the page's main column are always there: the row stands in that column, above the calendar,
      // and above or below the other rows where she has them.
      inPlace: at >= 0 && top >= 0 && top < at && calendar >= 0 && at < calendar && (requests < 0 || requests < at) && (waiting < 0 || at < waiting) && (coming < 0 || at < coming),
      by: at >= 0 && html.slice(at, html.indexOf("</a>", at)).includes("data-refund-row-by"),
    };
  };
  const ask = (c: Made, who: Person, reason = "other", note = `The picture kept freezing ${RUN}.`, seen: string | null = null) => to(c.call.id, "ask", who.jar, { reason, note, seen });

  const before = await switches();
  const memberBefore = await qualityMemberSwitch();
  try {
    const host = await newPerson("host");
    const other = await newPerson("otherhost");
    const cust = await newPerson("cust");
    const member = await newPerson("member");
    const stranger = await newPerson("stranger");
    const founder = await newPerson("founder");
    // A founder, as far as a script can make one: on the list of admins, with the second step marked as set up.
    await db.insert(schema.admins).values({ userId: founder.id, securedAt: new Date(0) });
    const handle = `rf${RUN}host`;
    const hostName = `Rita Refunds ${RUN}`;
    // A host with a page, who can be paid (marked so: a payout account cannot be made ready from a script), a
    // calendar open every day, and a membership of 2 hours at $7.50 per 15 minutes (for the member's call).
    await db.insert(schema.hostProfiles).values({ userId: host.id, handle, handleKey: handle, displayName: hostName, pricePer15Cents: PRICE, status: "approved", usConfirmedAt: now });
    await db.insert(schema.hostSettings).values({ userId: host.id, payoutsReady: true }).onConflictDoUpdate({ target: schema.hostSettings.userId, set: { payoutsReady: true } });
    await db.insert(schema.hostCalendars).values({ userId: host.id, timeZone: "America/New_York", lengths: "30", noticeHours: 24, noticeMinutes: 1440, horizonWeeks: 2, breakMinutes: 5 });
    await db.insert(schema.weeklyHours).values([1, 2, 3, 4, 5, 6, 7].map((weekday) => ({ hostId: host.id, weekday, startMinute: 540, endMinute: 720 })));
    await db.insert(schema.membershipOffers).values({ hostId: host.id, on: true, pricePer15Cents: 750, includedMinutes: 120 });
    // Memberships on for this host and for the apps. Put back at the end.
    await setSwitches({ memberships: "named", membershipsHosts: [...new Set([...before.membershipsHosts, host.id])], appMemberships: "on" });
    // The hidden member's switch (plans/77) is born "on" and adds a sentence before the form and an answer by the
    // app itself; what this script checks is the host's own way, so it is "off" here (scripts/auto-refund-check.ts plays "on").
    await setQualityMember("off");
    /** Everyone who must not be able to decide anything about a call of `host` and `cust`. */
    const notTheHost: Array<[string, Person]> = [["the customer", cust], ["the host of another call", other], ["a stranger", stranger], ["a founder who is not this call's host", founder]];
    // The other host has a call of her own with the same customer: she is a host, only not of the calls below.
    const elsewhere = await pastCall(other, cust);
    await pretendCharged(elsewhere);

    // ----------------------------------------------------------------------
    console.log("\n1. Asking: who may, the two reasons, and the connection record");
    const a = await pastCall(host, cust, { real: true });
    {
      const mine = await box(a.call.id, cust.jar);
      check("nobody signed in, a stranger, a browser and a call that is not there get nothing", refusal((await box(a.call.id)).reply) === "not_signed_in" && refusal((await box(a.call.id, stranger.jar)).reply) === "not_found" && refusal(await asBrowser(`/api/app/calls/${a.call.id}/refund`, { jar: cust.jar })) === "not_the_app" && refusal((await box(randomUUID(), cust.jar)).reply) === "not_found" && refusal((await box("nothing", cust.jar)).reply) === "not_found");
      const intro = said(mine.body?.ask?.intro);
      check("the customer is offered the way to ask: who decides, until when, and the two reasons", mine.body?.role === "customer" && mine.body.ask?.title === "Ask for a refund" && intro.startsWith(`If something went wrong on this call, you can ask ${hostName} for a refund until `) && intro.endsWith(`. ${hostName} decides.`) && mine.body.ask.reasons.map((one) => `${one.reason}:${one.label}:${one.record}`).join() === "connection:Connection issue:true,other:Something else:false" && mine.body.request === null, told(mine.reply));
      check("it has exactly the parts the app knows, names no payment to a customer, and is not kept on the way", keys(mine.body) === PARTS && mine.body?.payments.length === 0 && String(mine.reply.headers["cache-control"]).includes("no-store"), keys(mine.body));
      check("no account id and no email address travels, and nothing is about a project, a contribution, a diary or a tip", !mine.reply.text.includes(host.id) && !mine.reply.text.includes(cust.id) && !mine.reply.text.includes("@example.test") && nothingForbidden(mine.reply.text));
      const hers = await box(a.call.id, host.jar);
      const paid = hers.body?.payments[0];
      check("the host is offered nothing while nobody has asked: her payment is before its money is taken, with nothing to choose", hers.body?.role === "host" && hers.body.ask === null && hers.body.request === null && hers.body.payments.length === 1 && paid?.paymentId === a.payment.id && paid.title === "Payment" && paid.moment === "before" && paid.charge === null && paid.giveBack === null && paid.collected === null, told(hers.reply));
      check("the website's page offers the customer the same", (await page(a.call.id, cust.jar)).includes("Ask for a refund") && (await page(a.call.id, cust.jar, "?ask=connection")).includes("Call connection") && !(await page(a.call.id, host.jar)).includes("Ask for a refund"));

      check('a reason is needed, and "something else" needs a sentence', sentence(await ask(a, cust, "because", "x")) === "Choose a reason." && sentence(await ask(a, cust, "other", "   ")) === "Please write a sentence about what went wrong." && !(await requestOf(a.call.id)));
      check("the host and a stranger cannot ask: for them there is no such call", refusal(await ask(a, host)) === "not_found" && refusal(await ask(a, stranger)) === "not_found" && refusal(await ask(a, founder)) === "not_found" && !(await requestOf(a.call.id)));

      const first = await record(a.call.id, cust.jar);
      check("before asking about the connection the customer is shown the record: both people, the warning, and the mark of exactly this record", first.body?.record.title === "Call connection" && first.body.record.about.lines.length === 3 && first.body.record.rows.length === 0 && first.body.record.source === null && first.body.record.connections.length >= 2 && first.body.record.unknown === "No connection reports; quality unknown." && /^[0-9a-f]{24}$/.test(first.body.seen), told(first.reply));
      check("nobody else is shown it before a request", refusal((await record(a.call.id, host.jar)).reply) === "not_found" && refusal((await record(a.call.id, stranger.jar)).reply) === "not_found" && refusal((await record(a.call.id)).reply) === "not_signed_in");
      const unseen = await ask(a, cust, "connection", "", "not-what-was-shown");
      check("a request about the connection without the mark of what was shown sends nothing", asked(unseen)?.state === "changed" && asked(unseen)?.notice === REFUND_WORDS.recordChanged && !(await requestOf(a.call.id)), told(unseen));
      // Something arrives late that changes the record and nothing else: a note about the connection, from the customer's own device.
      await db.insert(schema.qualityNotes).values({ callId: a.call.id, reporterId: cust.id, aboutId: cust.id, grade: "poor", connectionId: `apprefunds-${RUN}`, seq: 1, seenAt: new Date(a.call.startsAt.getTime() + 5 * MINUTE) });
      const stale = await ask(a, cust, "connection", "", first.body?.seen ?? "");
      const second = await record(a.call.id, cust.jar);
      check("the record changed between showing and sending: nothing is sent, and it is shown again as it now stands", asked(stale)?.state === "changed" && !(await requestOf(a.call.id)) && Boolean(second.body) && second.body?.seen !== first.body?.seen, told(stale));
      const people = `${hostName},${cust.name}`;
      const rowsOf = (look: Awaited<ReturnType<typeof record>>) => JSON.stringify(look.body?.record.rows);
      check("with no trusted record the table is what each person's own device reported, and says so (plans/173)", second.body?.record.source === "Reported by the two devices." && second.body.record.unknown === null && second.body.record.rows.map((row) => row.label).join() === people && second.body.record.rows[1].cells[2] !== "—", rowsOf(second));
      // The trusted record arrives: what the video service told the hidden member. From then on the table is that record and nothing else.
      await db.insert(schema.qualityMemberGrades).values(
        (["host", "customer"] as const).flatMap((about) => [1, 2, 3, 4].map((seq) => ({ callId: a.call.id, about, grade: "excellent", memberSession: `apprefunds-${RUN}`, seq, seenAt: new Date(a.call.startsAt.getTime() + seq * 30_000) }))),
      );
      const third = await record(a.call.id, cust.jar);
      check("with a trusted record the table is that record, one row for each person, and no longer says where it is from", third.body?.record.source === null && third.body.record.unknown === null && third.body.record.rows.map((row) => row.label).join() === people && third.body.record.rows[1].cells[2] === "—" && third.body.record.rows[0].cells[0] !== "—" && third.body.seen !== second.body?.seen, rowsOf(third));
      // A browser that was tampered with: the customer's own device says the host's connection was poor, and his own too.
      await db.insert(schema.qualityNotes).values([cust.id, host.id].map((aboutId, at) => ({ callId: a.call.id, reporterId: cust.id, aboutId, grade: "poor", connectionId: `apprefunds-fake-${RUN}`, seq: 10 + at, seenAt: new Date(a.call.startsAt.getTime() + 2 * MINUTE) })));
      const fourth = await record(a.call.id, cust.jar);
      check("what a browser reports changes nothing in that table, and does not make the record \"changed\"", rowsOf(fourth) === rowsOf(third) && fourth.body?.seen === third.body?.seen && (await page(a.call.id, cust.jar, "?ask=connection")).includes("Connection quality") && !(await page(a.call.id, cust.jar, "?ask=connection")).includes("(host)") && !(await page(a.call.id, cust.jar, "?ask=connection")).includes("browser reported it"), rowsOf(fourth));
      const sent = await ask(a, cust, "connection", `It froze for minutes ${RUN}.`, fourth.body?.seen ?? "");
      const saved = await requestOf(a.call.id);
      check("with the record as it now stands, the request is sent", asked(sent)?.state === "sent" && asked(sent)?.notice === REFUND_WORDS.sent && saved?.status === "asked" && saved.reason === "connection" && saved.customerId === cust.id && saved.summary !== null, told(sent));
      const again = await ask(a, cust, "other", "Once more.");
      check("a second request for the same call is refused, and the record is no longer handed out", sentence(again) === "A refund can no longer be asked for on this call." && (await db.select().from(schema.refundRequests).where(eq(schema.refundRequests.callId, a.call.id))).length === 1 && refusal((await record(a.call.id, cust.jar)).reply) === "not_found", told(again));

      const his = await box(a.call.id, cust.jar);
      const standing = said(his.body?.request?.standing);
      check("the customer reads where the request stands, with the record that was saved, and has nothing to decide", his.body?.ask === null && said(his.body?.request?.asked).startsWith("You asked for a refund for the ") && said(his.body?.request?.asked).endsWith(" call. Reason: Connection issue.") && his.body?.request?.note === `"It froze for minutes ${RUN}."` && his.body.request.record?.rows.length === 2 && standing.startsWith(`Waiting for ${hostName}'s answer. Nothing is taken from your card before `) && his.body.request.answer === null && his.body.request.decline === null && his.body.payments.length === 0, standing);

      // After the time to ask: a call that ended more than a day ago, its money taken.
      const late = await pastCall(host, cust, { endedMinutesAgo: 25 * 60 });
      await pretendCharged(late);
      const tooLate = await ask(late, cust);
      check("after the time to ask, the way to ask is gone and a request is refused", (await box(late.call.id, cust.jar)).body?.ask === null && sentence(tooLate) === "A refund can no longer be asked for on this call." && !(await requestOf(late.call.id)), told(tooLate));
    }

    // ----------------------------------------------------------------------
    console.log("\n2. Only the host of that very call decides, and nothing closes a request");
    const full = { answers: [{ paymentId: a.payment.id, choice: "full", max: "" }], message: "" };
    {
      for (const [who, person] of notTheHost) {
        const tries = [
          await to(a.call.id, "answer", person.jar, full),
          await to(a.call.id, "answer", person.jar, { ...full, sure: true, as: "admin" }),
          await to(a.call.id, "decline", person.jar, { message: "" }),
          await to(a.call.id, "decline", person.jar, { message: "", sure: true, as: "admin" }),
          await to(a.call.id, "give-back", person.jar, { paymentId: a.payment.id, amount: "1", message: "", requestId: randomUUID() }),
          await to(a.call.id, "give-back", person.jar, { paymentId: a.payment.id, amount: "1", message: "", requestId: randomUUID(), sure: true, as: "admin" }),
        ];
        check(`${who} can answer, decline and give back nothing through the app: for them there is no such step`, tries.every((reply) => refusal(reply) === "not_found"), tries.map(refusal).join());
      }
      const closing = [await to(a.call.id, "close", host.jar, { sure: true }), await to(a.call.id, "close", founder.jar, { sure: true }), await asApp(`/api/app/calls/${a.call.id}/refund/close`, { jar: founder.jar })];
      check("no address closes a request, for the host or for a founder", closing.every((reply) => refusal(reply) === "not_found"), closing.map(refusal).join());
      check("after all of that the request still waits, nothing was answered, and nothing was given back", (await requestOf(a.call.id)).status === "asked" && (await answersOf(a.call.id)).length === 0 && (await refundsOf(a.payment.id)).length === 0 && (await reload(a.payment.id)).status === "held");
    }

    // ----------------------------------------------------------------------
    console.log("\n3. The host's answer before the money is taken: what to CHARGE");
    {
      const hers = await box(a.call.id, host.jar);
      const paid = hers.body?.payments[0];
      const intro = said(hers.body?.request?.answer?.intro);
      check('the host is asked "Full refund", "Partial refund" or "No refund", with only the time to answer by above them, and sees the record that came with the request', hers.body?.request?.decline === null && intro.startsWith("Answer by ") && !intro.includes("charge") && !intro.includes("no answer") && intro.endsWith("You can collect this call's money once you have answered.") && paid?.moment === "before" && paid.charge?.legend === "The call itself: $13.33 by the call's record" && paid.charge.full === "No refund" && paid.charge.less === "Partial refund:" && paid.charge.nothing === "Full refund" && paid.charge.lessHint === "US dollars" && paid.charge.lessMostCents === 1283 && paid.charge.lessOver === 'A partial refund can be $12.83 at most. For more, choose "Full refund".' && hers.body.request.answer?.messageLabel === `Message to ${cust.name} (optional)` && hers.body.request.answer.small === "An answer cannot be changed afterwards." && paid.giveBack === null && hers.body.request.record?.rows.length === 2 && said(hers.body.request.asked).startsWith(`${cust.name} asked for a refund for the `), `${intro} / ${paid?.charge?.legend}`);
      const [herRow, hisRow] = [await homeRow(a, host.jar), await homeRow(a, cust.jar)];
      check(
        'her home page has the row "… asked for a refund" for this call, with the time to answer by: in the apps and on the website, right under "Requests for me", the way to the request',
        herRow.app?.lead === `${cust.name} asked for a refund` && herRow.app.callAt === a.call.startsAt.toISOString() && herRow.app.call === " call" && herRow.app.answerBy?.words === "Answer by " && new Date(herRow.app.answerBy.at).getTime() > Date.now() && herRow.site && herRow.link && herRow.inPlace && herRow.by,
        JSON.stringify(herRow),
      );
      check("the customer who asked has no such row", hisRow.app === null && !hisRow.site, JSON.stringify(hisRow));
      const site = await page(a.call.id, host.jar);
      check("the website's page asks her the same, sentence for sentence", site.includes(paid?.charge?.legend ?? "no legend") && site.includes("Partial refund:") && site.indexOf("Full refund") >= 0 && site.indexOf("Full refund") < site.indexOf("Partial refund:") && site.indexOf("Partial refund:") < site.lastIndexOf("No refund") && !site.includes("50 cents") && site.includes(`Message to ${cust.name} (optional)`) && site.includes(hers.body?.request?.answer?.small ?? "no small print") && site.includes("You can collect this call's money once you have answered.") && (await page(a.call.id, cust.jar)).includes(`Waiting for ${hostName}'s answer.`));

      const message = `Everything worked on my side ${RUN}.`;
      const first = await to(a.call.id, "answer", host.jar, { ...full, message });
      check('"No refund" is asked once more first, with the amount, and nothing is changed by that', question(first)?.title === "Send this answer?" && question(first)?.words.startsWith("The call itself: no refund ($13.33 is charged).") === true && question(first)?.words.includes("An answer cannot be changed afterwards.") === true && question(first)?.yes === "Send answer" && (await requestOf(a.call.id)).status === "asked" && (await answersOf(a.call.id)).length === 0 && (await reload(a.payment.id)).status === "held", told(first));
      const done = await to(a.call.id, "answer", host.jar, { ...full, message, sure: true });
      const request = await requestOf(a.call.id);
      const taken = await reload(a.payment.id);
      check("said again with \"sure\", it is saved as the host's answer, and the money is taken as the record gives it", notice(done) === REFUND_WORDS.answerSaved && request.status === "answered" && request.decidedBy === host.id && request.decidedAs === "host" && request.message === message && (await answersOf(a.call.id)).map((one) => one.choice).join() === "full" && taken.status === "charged" && taken.chargedCents === 1333, `${told(done)} / ${taken.status} ${taken.chargedCents}`);
      const rowAfter = await homeRow(a, host.jar);
      check("once she has answered, the row is gone from her home page", rowAfter.app === null && !rowAfter.site, JSON.stringify(rowAfter));
      const twice = [await to(a.call.id, "answer", host.jar, { ...full, sure: true }), await to(a.call.id, "decline", host.jar, { message: "", sure: true })];
      check("the first answer stands: a second one, and a \"no\", are refused", twice.every((reply) => sentence(reply) === "This request has already been answered."), twice.map(sentence).join(" / "));
      const his = await box(a.call.id, cust.jar);
      const after = (await box(a.call.id, host.jar)).body;
      check("the customer reads the answer and her message; the host's payment is now after its money was taken", said(his.body?.request?.decided?.head).startsWith(`${hostName} answered on `) && his.body?.request?.decided?.lines.join() === "no refund" && his.body.request.message === `Message from ${hostName}: "${message}"` && after?.request?.answer === null && after?.payments[0].moment === "after" && after.payments[0].charge === null && after.payments[0].giveBack !== null);

      // A partial refund, on a second call, asked for with the other reason. (`max` is the amount typed: how much goes back.)
      const b = await pastCall(host, cust, { real: true });
      check('"something else", with a sentence, is sent; the host then sees the sentence and no connection record', asked(await ask(b, cust))?.state === "sent" && (await box(b.call.id, host.jar)).body?.request?.note === `"The picture kept freezing ${RUN}."` && (await box(b.call.id, host.jar)).body?.request?.record === null && (await box(b.call.id, cust.jar)).body?.request?.record === null);
      const less = (max: string, sure = false, paymentId = b.payment.id) => to(b.call.id, "answer", host.jar, { answers: [{ paymentId, choice: "less", max }], message: "", ...(sure ? { sure: true } : {}) });
      const refused = [await less("13"), await less("13", true), await less("13.33"), await less("13.33", true), await less("a lot", true), await to(b.call.id, "answer", host.jar, { answers: [], message: "", sure: true }), await less("7", true, a.payment.id), await less("7", false, a.payment.id)];
      check("a partial refund that would leave less than 50 cents to charge is refused with the most it can be, asked or sure; one that is no amount, an answer that names no charge, and a payment of another call are refused too", refused.slice(0, 4).every((reply) => sentence(reply) === 'A partial refund can be $12.83 at most. For more, choose "Full refund".') && sentence(refused[4]) === "Type how much to refund." && refused.slice(5).every((reply) => sentence(reply) === "Choose an answer for each charge.") && (await requestOf(b.call.id)).status === "asked" && (await answersOf(b.call.id)).length === 0, refused.map(sentence).join(" / "));
      const lessAsked = await less("6.33");
      const lessDone = await less("6.33", true);
      const lowered = await reload(b.payment.id);
      check("a partial refund of $6.33: asked once more with what goes back and what is charged, then that is taken", question(lessAsked)?.words.startsWith("The call itself: partial refund of $6.33 ($7.00 is charged).") === true && notice(lessDone) === REFUND_WORDS.answerSaved && (await answersOf(b.call.id))[0]?.maxCents === 700 && lowered.status === "charged" && lowered.chargedCents === 700 && lowered.loweredBy === "host", `${told(lessDone)} / ${lowered.status} ${lowered.chargedCents}`);

      // "Nothing", on a third call.
      const c = await pastCall(host, cust, { real: true });
      await ask(c, cust);
      const nothing = { answers: [{ paymentId: c.payment.id, choice: "nothing", max: "" }], message: "" };
      const nothingAsked = await to(c.call.id, "answer", host.jar, nothing);
      const nothingDone = await to(c.call.id, "answer", host.jar, { ...nothing, sure: true });
      const let_go = await reload(c.payment.id);
      check('"Full refund": asked once more, then nothing is taken and the hold is let go', question(nothingAsked)?.words.startsWith("The call itself: full refund.") === true && notice(nothingDone) === REFUND_WORDS.answerSaved && let_go.status === "closed_uncharged" && (await box(c.call.id, cust.jar)).body?.request?.decided?.lines.join() === "full refund", `${told(nothingDone)} / ${let_go.status}`);
      const afterNothing = (await box(c.call.id, host.jar)).body?.payments[0];
      check("a payment for which nothing was charged is in neither moment: nothing to charge, nothing to give back", afterNothing?.moment === null && afterNothing.charge === null && afterNothing.giveBack === null && afterNothing.collected === null);
    }

    // ----------------------------------------------------------------------
    console.log("\n4. A charge that is still being taken, and nothing charged");
    {
      const d = await pastCall(host, cust);
      await pretendHeld(d);
      await ask(d, cust);
      // The taking of the money is written down and not finished: the charge is not open for an answer.
      const [taking] = await db.insert(schema.moneyOperations).values({ paymentId: d.payment.id, kind: "capture", label: `apprefunds-${RUN}-being-taken`, params: "{}", status: "started" }).returning();
      const hers = (await box(d.call.id, host.jar)).body;
      const his = (await box(d.call.id, cust.jar)).body;
      const rowBeing = await homeRow(d, host.jar);
      check("while the charge is being taken there is nothing for her to answer: no row on her home page", rowBeing.app === null && !rowBeing.site, JSON.stringify(rowBeing));
      const answer = { answers: [{ paymentId: d.payment.id, choice: "full", max: "" }], message: "" };
      const tries = [await to(d.call.id, "answer", host.jar, answer), await to(d.call.id, "answer", host.jar, { ...answer, sure: true }), await to(d.call.id, "decline", host.jar, { message: "" }), await to(d.call.id, "decline", host.jar, { message: "", sure: true })];
      check('a charge that is being taken is said as "being decided" to both, with nothing to answer', said(hers?.request?.standing).startsWith("The charge for this call is still being decided") && said(his?.request?.standing) === said(hers?.request?.standing) && hers?.request?.answer === null && hers.request.decline === null && hers.payments[0].moment === "before" && hers.payments[0].charge === null, said(hers?.request?.standing));
      check("an answer and a \"no\" sent anyway are refused, and the request still waits", sentence(tries[0]) === REFUND_WORDS.noLongerSo && sentence(tries[1]).startsWith("The charge for this call is being decided right now") && sentence(tries[2]) === REFUND_WORDS.noLongerSo && sentence(tries[3]) === "The charge for this call is still being decided, so there is nothing to say no to yet." && (await requestOf(d.call.id)).status === "asked", tries.map(sentence).join(" / "));
      await db.delete(schema.moneyOperations).where(eq(schema.moneyOperations.id, taking.id));
      // Nothing was charged in the end (the hold was let go after a review).
      await db.update(schema.payments).set({ status: "closed_uncharged", reviewReason: "Nothing was owed for this call." }).where(eq(schema.payments.id, d.payment.id));
      const none = (await box(d.call.id, host.jar)).body;
      const rowNone = await homeRow(d, host.jar);
      check("nothing charged in the end: no row either", rowNone.app === null && !rowNone.site, JSON.stringify(rowNone));
      check("nothing charged: both are told that there is nothing to refund, and the host is asked nothing", said(none?.request?.standing) === "Nothing was charged for this call, so there is nothing to refund. The payment below says why." && said((await box(d.call.id, cust.jar)).body?.request?.standing) === said(none?.request?.standing) && none?.request?.answer === null && none.request.decline === null && none.payments[0].moment === null, said(none?.request?.standing));
    }

    // ----------------------------------------------------------------------
    console.log(`\n5. After the money was taken: "no refund", and words a person at ${APP_NAME} typed`);
    {
      const f = await pastCall(host, cust);
      await pretendCharged(f);
      await ask(f, cust);
      const hers = (await box(f.call.id, host.jar)).body;
      const rowTaken = await homeRow(f, host.jar);
      check('after the money was taken the row stays, for she can still refund or say no: without "Answer by"', rowTaken.app?.lead === `${cust.name} asked for a refund` && rowTaken.app.answerBy === null && rowTaken.site && rowTaken.link && !rowTaken.by, JSON.stringify(rowTaken));
      check('the host can say no here, or give back with the form of the payment; she is not asked what to charge', hers?.request?.answer === null && hers.request.decline?.intro === "The money for this call has been taken. To answer, give a refund with the form below (all or part), or say no here. You can collect this call's money once you have answered." && hers.request.decline.button === "No refund" && hers.payments[0].moment === "after" && hers.payments[0].charge === null && hers.payments[0].giveBack?.label === "Refund to the customer (US dollars, up to $13.33)" && hers.payments[0].giveBack.button === "Refund", hers?.request?.decline?.intro ?? "no way to decline");
      check("the website's page has the one box with the three choices, and no form of the payment's own beside it", (await page(f.call.id, host.jar)).includes("The call itself: $13.33 charged") && (await page(f.call.id, host.jar)).includes("Send answer") && !(await page(f.call.id, host.jar)).includes("say no here") && !(await page(f.call.id, host.jar)).includes("Refund to the customer (US dollars") && said((await box(f.call.id, cust.jar)).body?.request?.standing) === `Waiting for ${hostName}'s answer. The money for this call has been taken; a refund is still possible.`);
      const lower = await to(f.call.id, "answer", host.jar, { answers: [{ paymentId: f.payment.id, choice: "nothing", max: "" }], message: "", sure: true });
      check("an answer about what to charge is refused once the money was taken", sentence(lower) === "The money for this call has already been taken, so it can no longer be lowered. You can still give a refund, or say no.", told(lower));
      const message = `The call went fine on my side ${RUN}.`;
      const first = await to(f.call.id, "decline", host.jar, { message });
      check('"no refund" is asked once more first, and nothing is changed by that', question(first)?.title === "No refund?" && question(first)?.words === `${cust.name} is told that there is no refund. An answer cannot be changed afterwards.` && question(first)?.yes === "No refund" && (await requestOf(f.call.id)).status === "asked", told(first));
      const done = await to(f.call.id, "decline", host.jar, { message, sure: true });
      const declined = await requestOf(f.call.id);
      const rowDeclined = await homeRow(f, host.jar);
      check('after her "no" the row is gone', rowDeclined.app === null && !rowDeclined.site, JSON.stringify(rowDeclined));
      const his = (await box(f.call.id, cust.jar)).body;
      check("said again with \"sure\", it is saved as the host's answer, and the customer reads it with her message", notice(done) === REFUND_WORDS.declineSaved && declined.status === "declined" && declined.decidedBy === host.id && declined.decidedAs === "host" && said(his?.request?.decided?.head).endsWith(": no refund.") && his?.request?.message === `Message from ${hostName}: "${message}"`, told(done));

      // The same request as if Connect had decided it, with a reason a person there typed; and a refund Connect gave, with another.
      const typed = `Typed by the team ${RUN}`;
      await db.update(schema.refundRequests).set({ decidedAs: "admin", decidedBy: founder.id, message: `${typed}, about the request.` }).where(eq(schema.refundRequests.id, declined.id));
      await db.insert(schema.refunds).values({ paymentId: f.payment.id, amountCents: 100, decidedBy: founder.id, decidedAs: "admin", reason: `${typed}, about the refund.`, status: "done", finishedAt: new Date() });
      await db.insert(schema.refunds).values({ paymentId: f.payment.id, amountCents: 200, decidedBy: host.id, decidedAs: "host", reason: `Sorry about the noise ${RUN}.`, status: "done", finishedAt: new Date() });
      await db.update(schema.payments).set({ refundedCents: 300 }).where(eq(schema.payments.id, f.payment.id));
      const toHim = await box(f.call.id, cust.jar);
      const toHer = await box(f.call.id, host.jar);
      const site = await page(f.call.id, cust.jar);
      check("what a person at Connect typed is on the website's page and in neither answer: a sentence says where to read it", site.includes(`${typed}, about the request.`) && site.includes(`${typed}, about the refund.`) && !toHim.reply.text.includes(typed) && !toHer.reply.text.includes(typed) && toHim.body?.request?.message === REFUND_WORDS.reasonElsewhere && toHer.body?.request?.message === REFUND_WORDS.reasonElsewhere && toHim.body.givenBack.includes(`Refund of $1.00 by ${APP_NAME}: sent. ${REFUND_WORDS.reasonElsewhere}`), JSON.stringify(toHim.body?.givenBack));
      check("what the host wrote to the customer with a refund is read by both, as on the website", toHim.body?.givenBack.includes(`Refund of $2.00 by the host: sent. Message: "Sorry about the noise ${RUN}."`) === true && toHer.body?.givenBack.join() === toHim.body?.givenBack.join() && site.includes(`Sorry about the noise ${RUN}.`), JSON.stringify(toHer.body?.givenBack));
    }

    // ----------------------------------------------------------------------
    console.log("\n5b. After the money was taken: the one answer box (really refunded, in test money)");
    {
      const k = await pastCall(host, cust, { real: true, endedMinutesAgo: 120 });
      await ask(k, cust);
      // She let her day pass: the money is taken as the helper would take it then, and the request still waits.
      await settleOrdinaryCharges(k.call.id, new Date(Date.now() + 25 * 60 * 60_000));
      if ((await reload(k.payment.id)).status !== "charged") throw new Error(`The test charge was not taken at Stripe: the payment is "${(await reload(k.payment.id)).status}".`);
      const hers = (await box(k.call.id, host.jar)).body;
      const after = hers?.request?.after;
      const one = after?.charges[0];
      check(
        'the host is sent the one box: the same three choices for the payment, one message, one button; and what an app from before it reads stays beside it',
        hers?.request?.answer === null && after?.intro === "You can collect this call's money once you have answered." && after.charges.length === 1 && one?.paymentId === k.payment.id && one.legend === "The call itself: $13.33 charged" && one.nothing === "Full refund" && one.less === "Partial refund:" && one.full === "No refund" && one.lessMostCents === 1332 && /^[0-9a-f-]{36}$/.test(one.requestId) && after.messageLabel === `Message to ${cust.name} (optional)` && after.send === "Send answer" && hers.request.decline?.button === "No refund" && hers.payments[0].giveBack !== null,
        JSON.stringify(after),
      );
      check("the customer is sent no such box", (await box(k.call.id, cust.jar)).body?.request?.after == null);
      const requestId = one?.requestId ?? randomUUID();
      const send = (choice: string, max: string, sure = false, jar = host.jar, id = requestId) => to(k.call.id, "answer-after", jar, { answers: [{ paymentId: k.payment.id, choice, max, requestId: id }], message: `Sorry about the picture ${RUN}.`, ...(sure ? { sure: true } : {}) });
      const refused = [await send("less", "", true), await send("less", "13.33", true), await send("", "", true), await to(k.call.id, "answer-after", host.jar, { answers: [], message: "", sure: true }), await send("less", "4", true, host.jar, "not-a-number")];
      check("no amount, the whole amount as a partial refund, no choice, and a number that is not the form's own are refused in the server's sentence", sentence(refused[0]) === "Type how much to refund." && sentence(refused[1]) === 'A partial refund can be $13.32 at most. For more, choose "Full refund".' && sentence(refused[2]) === "Choose an answer for each charge." && sentence(refused[3]) === "Choose an answer for each charge." && sentence(refused[4]) === REFUND_WORDS.noLongerSo, refused.map(told).join(" | "));
      check("the customer cannot answer: for him there is no such step", refusal(await send("nothing", "", true, cust.jar)) === "not_found" && refusal(await send("nothing", "", false, cust.jar)) === "not_found");
      const other = [await to(k.call.id, "answer-after", host.jar, { answers: [{ paymentId: k.payment.id, choice: "full", max: "", requestId }, { paymentId: elsewhere.payment.id, choice: "nothing", max: "", requestId: randomUUID() }], message: "", sure: true }), await to(k.call.id, "answer-after", host.jar, { answers: [{ paymentId: k.payment.id, choice: "nothing", max: "", most: 999, requestId }], message: "", sure: true })];
      check("an answer that also names a payment her page does not ask about, and a refund of another amount than her screen showed, are not carried out", sentence(other[0]) === REFUND_WORDS.noLongerSo && sentence(other[1]) === "The amount for this call changed while you were looking. Nothing was saved. Look again.", other.map(told).join(" | "));
      check("none of that wrote anything down", (await refundsOf(k.payment.id)).length === 0 && (await requestOf(k.call.id)).status === "asked");
      const first = await send("less", "4");
      check("the answer is asked once more first, with what goes back, and nothing is changed by that", question(first)?.title === "Send this answer?" && question(first)?.words === "The call itself: partial refund of $4.00\n\nA refund cannot be taken back afterwards." && question(first)?.yes === "Send answer" && (await refundsOf(k.payment.id)).length === 0, told(first));
      const done = await send("less", "4", true);
      const lines = await refundsOf(k.payment.id);
      check("said again with \"sure\", $4.00 is refunded under the form's own number, with her message", /^The refund of \$4\.00 (was sent to the customer\.|is on its way)/.test(notice(done) ?? "") && lines.length === 1 && lines[0].id === requestId && lines[0].amountCents === 400 && lines[0].decidedAs === "host" && lines[0].reason === `Sorry about the picture ${RUN}.`, told(done));
      const again = await send("less", "4", true);
      const then = (await box(k.call.id, host.jar)).body;
      if (lines[0]?.status === "done") {
        check("that refund is her answer: the box is gone, both read \"Answered: partial refund.\", and the same answer sent again gives nothing back", then?.request?.after == null && then?.request?.decline === null && said(then?.request?.standing) === "Answered: partial refund." && said((await box(k.call.id, cust.jar)).body?.request?.standing) === "Answered: partial refund." && sentence(again) === REFUND_WORDS.noLongerSo && (await refundsOf(k.payment.id)).length === 1, told(again));
        check("the payment's own form is back, folded to the one line \"Refund more\"", then?.payments[0].giveBack?.open === "Refund more" && then.payments[0].giveBack.label === "Refund to the customer (US dollars, up to $9.33)");
        const pastCalls = [words((await asBrowser("/calls", { jar: host.jar })).text), words((await asBrowser("/calls", { jar: cust.jar })).text)];
        check('"Past calls" says "Partial refund" on that call\'s line, to both', pastCalls.every((text) => text.includes("Partial refund")));
        check("her payment says when she can collect again, now that she has answered", (await page(k.call.id, host.jar)).includes("Ready to collect from") && !(await page(k.call.id, host.jar)).includes("It waits for your answer to the refund request."));
      } else console.log(`       (Stripe has the refund "${lines[0]?.status}": what follows an answer is not checked in this run.)`);

      // "No refund" for the payment is the request's "no", as the button of before said it.
      const n = await pastCall(host, cust);
      await pretendCharged(n);
      await ask(n, cust);
      check("while the request waits, her payment promises no date to collect", (await page(n.call.id, host.jar)).includes("It waits for your answer to the refund request.") && !(await page(n.call.id, host.jar)).includes("Ready to collect from"));
      const box2 = (await box(n.call.id, host.jar)).body?.request?.after?.charges[0];
      const no = (sure: boolean) => to(n.call.id, "answer-after", host.jar, { answers: [{ paymentId: n.payment.id, choice: "full", max: "", requestId: box2?.requestId ?? "" }], message: `It went fine on my side ${RUN}.`, ...(sure ? { sure: true } : {}) });
      const asked = await no(false);
      // A refund of the call that has no outcome yet: neither a "no" nor a second refund is taken meanwhile.
      const [begun] = await db.insert(schema.refunds).values({ paymentId: n.payment.id, amountCents: 100, decidedBy: host.id, decidedAs: "host", reason: null, status: "in_progress" }).returning();
      const meanwhile = [await no(true), await to(n.call.id, "decline", host.jar, { message: "", sure: true })];
      check("while a refund is on its way, neither the box nor the old button takes a \"no\"", meanwhile.every((reply) => sentence(reply) === "A refund for this call is on its way. Look again in a minute.") && (await requestOf(n.call.id)).status === "asked", meanwhile.map(told).join(" | "));
      await db.delete(schema.refunds).where(eq(schema.refunds.id, begun.id));
      const said2 = await no(true);
      const declined = await requestOf(n.call.id);
      check('"No refund" in the one box is asked once more, then saved as her "no", with her message; nothing is given back', question(asked)?.words === "The call itself: no refund\n\nA refund cannot be taken back afterwards." && notice(said2) === REFUND_WORDS.declineSaved && declined.status === "declined" && declined.decidedBy === host.id && declined.message === `It went fine on my side ${RUN}.` && (await refundsOf(n.payment.id)).length === 0, told(said2));
    }

    // ----------------------------------------------------------------------
    console.log("\n6. A host gives money back on her own, with no request (really refunded, in test money)");
    const g = await pastCall(host, cust, { real: true, endedMinutesAgo: 25 * 60 });
    {
      // Nobody asked, and the day is over: the money is taken by the real clock, as the helper would.
      await settleOrdinaryCharges(g.call.id, new Date());
      const taken = await reload(g.payment.id);
      if (taken.status !== "charged") throw new Error(`The test charge was not taken at Stripe: the payment is "${taken.status}".`);
      const hers = (await box(g.call.id, host.jar)).body;
      const form = hers?.payments[0].giveBack;
      check("with no request the host is offered the form to give back, and nothing else; the customer is offered nothing", hers?.ask === null && hers.request === null && hers.payments[0].moment === "after" && form?.label === "Refund to the customer (US dollars, up to $13.33)" && /^[0-9a-f-]{36}$/.test(form.requestId) && (await box(g.call.id, cust.jar)).body?.ask === null && (await box(g.call.id, cust.jar)).body?.payments.length === 0);
      const give = (amount: string, requestId: string, sure = false, paymentId = g.payment.id, message = "") => to(g.call.id, "give-back", host.jar, { paymentId, amount, message, requestId, ...(sure ? { sure: true } : {}) });
      const refused = [await give("", randomUUID(), true), await give("a lot", randomUUID(), true), await give("0", randomUUID()), await give("20", randomUUID(), true), await give("4", "not-a-number", true)];
      check("no amount, something that is no amount, and more than was charged are refused in the server's sentence", sentence(refused[0]) === "Enter an amount to refund." && sentence(refused[1]) === "Enter an amount to refund." && sentence(refused[2]) === "Enter an amount to refund." && sentence(refused[3]) === "That is more than what is left to refund." && refusal(refused[4]) === "not_valid", refused.map(sentence).join(" / "));
      const foreign = [await give("1", randomUUID(), true, elsewhere.payment.id), await give("1", randomUUID(), false, elsewhere.payment.id), await to(elsewhere.call.id, "give-back", host.jar, { paymentId: g.payment.id, amount: "1", message: "", requestId: randomUUID(), sure: true })];
      check("a payment of another call is not found, whichever way round it is named", foreign.every((reply) => refusal(reply) === "not_found") && (await refundsOf(elsewhere.payment.id)).length === 0, foreign.map(refusal).join());
      check("none of that wrote anything down", (await refundsOf(g.payment.id)).length === 0 && (await reload(g.payment.id)).refundedCents === 0);

      const requestId = form?.requestId ?? randomUUID();
      const message = `Sorry about the sound ${RUN}.`;
      const first = await give("4", requestId, false, g.payment.id, message);
      check("giving back is asked once more first, with the amount as the server read it, and nothing is given back by that", question(first)?.title === "Refund?" && question(first)?.words === "Refund $4.00 to the customer? A refund cannot be taken back afterwards." && question(first)?.yes === "Refund" && (await refundsOf(g.payment.id)).length === 0, told(first));
      const done = await give("4", requestId, true, g.payment.id, message);
      const lines = await refundsOf(g.payment.id);
      check("said again with \"sure\", the refund is the host's own, under the form's own number, and the answer says what the record says", /^The refund of \$4\.00 (was sent to the customer\.|is on its way)/.test(notice(done) ?? "") && lines.length === 1 && lines[0].id === requestId && lines[0].amountCents === 400 && lines[0].decidedBy === host.id && lines[0].decidedAs === "host" && lines[0].afterCollection === false && lines[0].reason === message, told(done));
      const twice = await give("4", requestId, true, g.payment.id, message);
      const atStripe = await stripe().refunds.list({ payment_intent: taken.stripePaymentIntentId!, limit: 10 });
      check("the same refund sent twice counts once, here and at Stripe, and is answered from the record", notice(twice) === notice(done) && (await refundsOf(g.payment.id)).length === 1 && atStripe.data.length === 1 && atStripe.data[0].amount === 400 && (await reload(g.payment.id)).refundedCents === (lines[0].status === "done" ? 400 : 0), told(twice));
      const afterwards = await box(g.call.id, host.jar);
      const toHim = (await box(g.call.id, cust.jar)).body;
      check("the form then offers what is left, under a new number; and both read her message with the refund", (lines[0].status !== "done" || afterwards.body?.payments[0].giveBack?.label === "Refund to the customer (US dollars, up to $9.33)") && afterwards.body?.payments[0].giveBack?.requestId !== requestId && toHim?.givenBack.length === 1 && toHim.givenBack[0].startsWith("Refund of $4.00 by the host: ") && toHim.givenBack[0].endsWith(`. Message: "${message}"`), JSON.stringify(toHim?.givenBack));
      check("nothing in these answers is about a project, a contribution, a diary or a tip, and no account id travels", nothingForbidden(afterwards.reply.text) && !afterwards.reply.text.includes(host.id) && !afterwards.reply.text.includes(cust.id) && keys(afterwards.body) === PARTS);
    }

    // ----------------------------------------------------------------------
    console.log("\n7. After the host has collected: a sentence, no form, and a press is refused");
    {
      const h = await pastCall(host, cust);
      await pretendCharged(h);
      // Collected, in our own record only.
      await db.update(schema.payments).set({ transferStatus: "sent", transferCents: 837, transferredAt: new Date() }).where(eq(schema.payments.id, h.payment.id));
      const hers = (await box(h.call.id, host.jar)).body;
      check("the host is shown the server's sentence and no way to give back; the website's page shows no form either", hers?.payments[0].moment === "after" && hers.payments[0].giveBack === null && hers.payments[0].collected === COLLECTED_WORDS.card && !(await page(h.call.id, host.jar)).includes("Refund to the customer"), hers?.payments[0].collected ?? "no sentence");
      const press = await to(h.call.id, "give-back", host.jar, { paymentId: h.payment.id, amount: "5", message: "", requestId: randomUUID(), sure: true, afterCollection: true });
      const paid = await reload(h.payment.id);
      check("a press sent anyway is refused by the money step itself: nothing written, nothing given back, no debt made", sentence(press) === COLLECTED_WORDS.card && (await refundsOf(h.payment.id)).length === 0 && (await debtsOf(h.payment.id)).length === 0 && paid.refundedCents === 0 && paid.transferStatus === "sent", told(press));
    }

    // ----------------------------------------------------------------------
    console.log("\n8. A member's call (one month of a test membership is paid at Stripe, in test money)");
    {
      // A member the real way: the two have talked, the host invites, the person joins and pays the month.
      const payer = { id: member.id, name: member.name, email: member.email };
      const talked = await pastCall(host, member, { endedMinutesAgo: 2 * 24 * 60 });
      await pretendCharged(talked);
      // (An invitation is for someone she has had a booked call with: the call's booking is written down too.)
      await db.insert(schema.bookings).values({ hostId: host.id, customerId: member.id, startsAt: talked.call.startsAt, endsAt: talked.call.endsAt, lengthMinutes: LENGTH, breakMinutes: 5, pricePer15Cents: PRICE, totalCents: 1333, freeCancelMinutes: 0, stage: "accepted", source: "customer", requestKey: randomUUID(), requestedAt: talked.call.startsAt, decidedAt: talked.call.startsAt, cardConsentVersion: CARD_CONSENT_VERSION, callId: talked.call.id });
      const invitation = await J.invite({ hostId: host.id, customerId: member.id, now: new Date() });
      const started = await J.join({ customerId: member.id, inviteId: invitation.inviteId, requestId: randomUUID(), agreed: true, wordingVersion: MEMBERSHIP_WORDING_VERSION, now: new Date() });
      const monthNow = async () => (await db.select().from(months).where(eq(months.id, started.monthId)))[0];
      await C.payNow({ monthId: started.monthId, memberId: member.id });
      await stripe().paymentIntents.confirm((await monthNow()).stripePaymentIntentId!, { payment_method: "pm_card_visa", return_url: "https://example.com/return" });
      await C.syncMonth(started.monthId, new Date());
      // A 30-minute call booked from the month at the member's first open time, then moved into the past: it took place in full.
      const view = await MB.memberBookingView(member.id, host.id, new Date());
      const [open] = view ? await MB.memberOpenTimes(view, 30, new Date()) : [];
      if (!view || !open) throw new Error("The test member has no open time to book.");
      const booked = await MB.bookAsMember({ customer: payer, hostId: host.id, startsAt: open.startsAt, lengthMinutes: 30, requestKey: randomUUID(), seen: { pricePer15Cents: (await monthNow()).pricePer15Cents, freeCancelMinutes: view.offer.freeCancelMinutes, wordsVersion: CARD_CONSENT_VERSION }, now: new Date() });
      if (booked.outcome !== "booked" || !booked.booking.callId) throw new Error(`The test member's call could not be booked: ${booked.outcome} ${booked.message ?? ""}`);
      const [bookedCall] = await db.select().from(schema.calls).where(eq(schema.calls.id, booked.booking.callId));
      const call = await moved(bookedCall, 20);
      await attended(call);
      const [payment] = await db.select().from(schema.payments).where(eq(schema.payments.callId, call.id));
      const m: Made = { call, payment };

      check("the member can ask, like any customer", payment.kind === "member_call" && asked(await ask(m, member))?.state === "sent");
      const hers = (await box(call.id, host.jar)).body;
      const intro = said(hers?.request?.answer?.intro);
      check("the host is asked what to charge in the membership's own words", intro.startsWith("Nothing has been used from the member's membership for this call yet. If you answer before ") && hers?.payments[0].title === "Paid from the membership" && hers.payments[0].moment === "before" && hers.payments[0].charge?.legend === "The call itself: $15.00 by the call's record", `${intro} / ${hers?.payments[0].charge?.legend}`);
      const less = { answers: [{ paymentId: payment.id, choice: "less", max: "10" }], message: "" };
      const lessAsked = await to(call.id, "answer", host.jar, less);
      const lessDone = await to(call.id, "answer", host.jar, { ...less, sure: true });
      const used = await reload(payment.id);
      check("a partial refund of $10.00 on a member's call: asked once more, then $5.00 of the membership time is used", question(lessAsked)?.words.startsWith("The call itself: partial refund of $10.00 ($5.00 is charged).") === true && notice(lessDone) === REFUND_WORDS.answerSaved && used.status === "charged" && used.chargedCents === 500, `${told(lessDone)} / ${used.status} ${used.chargedCents}`);

      const form = (await box(call.id, host.jar)).body?.payments[0].giveBack;
      const requestId = form?.requestId ?? randomUUID();
      const give = (sure: boolean, id = requestId) => to(call.id, "give-back", host.jar, { paymentId: payment.id, amount: "2", message: "", requestId: id, ...(sure ? { sure: true } : {}) });
      const first = await give(false);
      const done = await give(true);
      const twice = await give(true);
      const back = await refundsOf(payment.id);
      check("the host gives time back: in the member's own words, asked once more, and the same press twice gives back once", form?.label === "Give back to the member (US dollars, up to $5.00)" && form.button === "Give back" && question(first)?.words === "Give $2.00 back to the member? It cannot be taken back afterwards." && question(first)?.yes === "Give back" && (notice(done) ?? "").startsWith("The time was given back.") && notice(twice) === notice(done) && back.length === 1 && back[0].id === requestId && back[0].amountCents === 200 && back[0].decidedAs === "host" && (await reload(payment.id)).refundedCents === 200, `${told(first)} / ${told(done)}`);
      check("nothing in the member's answer, or the host's, is about a project, a contribution, a diary or a tip", nothingForbidden((await box(call.id, member.jar)).reply.text) && nothingForbidden((await box(call.id, host.jar)).reply.text));

      // Collected, in our own record only.
      await db.update(schema.payments).set({ transferStatus: "sent", transferCents: 100, transferredAt: new Date() }).where(eq(schema.payments.id, payment.id));
      const owedBefore = (await db.select().from(schema.membershipRefunds).where(eq(schema.membershipRefunds.paymentId, payment.id))).length;
      const collected = (await box(call.id, host.jar)).body?.payments[0];
      const press = await to(call.id, "give-back", host.jar, { paymentId: payment.id, amount: "1", message: "", requestId: randomUUID(), sure: true, afterCollection: true });
      check("after she has collected a member's call: the server's sentence, no form, and a press is refused with nothing written and no debt made", collected?.giveBack === null && collected.collected === COLLECTED_WORDS.member && sentence(press) === COLLECTED_WORDS.member && (await refundsOf(payment.id)).length === 1 && (await debtsOf(payment.id)).length === 0 && (await reload(payment.id)).refundedCents === 200 && (await db.select().from(schema.membershipRefunds).where(eq(schema.membershipRefunds.paymentId, payment.id))).length === owedBefore, told(press));
    }
  } finally {
    // The founder's switches go back first, whatever becomes of the rest.
    await setQualityMember(memberBefore).catch(() => {
      failures++;
      console.error("The hidden member's switch could not be put back: look at /admin/connection.");
    });
    await setSwitches({ memberships: before.memberships, membershipsHosts: before.membershipsHosts, appMemberships: before.appMemberships }).catch(() => {
      failures++;
      console.log(" FAIL  could not put the founder's switches back as they were");
    });
    // An account of this run that was made but never noted (its confirmation email did not come, say) is removed too.
    for (const lost of await db.select({ id: schema.user.id }).from(schema.user).where(like(schema.user.email, `apprefunds-${RUN}-%`))) if (!made.includes(lost.id)) made.push(lost.id);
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
    // Nothing of this run stays open at Stripe: a hold that is still there is let go. (What was charged stays charged, in test money.)
    for (const payment of payments) if (payment.intent) await stripe().paymentIntents.cancel(payment.intent).catch(() => undefined);
    for (const month of theirMonths) if (month.stripePaymentIntentId && (month.status === "to_pay" || month.status === "held")) await stripe().paymentIntents.cancel(month.stripePaymentIntentId).catch(() => undefined);
    const paymentIds = payments.length ? payments.map((p) => p.id) : [randomUUID()];
    const requests = (await db.select({ id: schema.refundRequests.id }).from(schema.refundRequests).where(inArray(schema.refundRequests.callId, callIds))).map((row) => row.id);
    const requestIds = requests.length ? requests : [randomUUID()];
    await quietly(db.delete(schema.refundRequestAnswers).where(inArray(schema.refundRequestAnswers.requestId, requestIds)));
    await quietly(db.delete(schema.refundRequests).where(inArray(schema.refundRequests.id, requestIds)));
    await quietly(db.delete(schema.hostDebts).where(inArray(schema.hostDebts.paymentId, paymentIds)));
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
    await quietly(db.delete(schema.qualityNotes).where(inArray(schema.qualityNotes.callId, callIds)));
    await quietly(db.delete(schema.qualityMemberGrades).where(inArray(schema.qualityMemberGrades.callId, callIds)));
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
    await quietly(db.delete(schema.admins).where(inArray(schema.admins.userId, ids)));
    await quietly(db.delete(schema.emailOutbox).where(like(schema.emailOutbox.to, `apprefunds-${RUN}-%`)));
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
