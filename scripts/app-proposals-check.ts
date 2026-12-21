/**
 * Testing tool: walks "Propose another time" with every time that works the way the phone app does it
 * (plans/131-propose-all-free-times.md, part 3), against the app running on this computer. A host answers a
 * request with other times, the person chooses one in the booking box, and the call is booked at once. Then the
 * call is moved: one of the two proposes, the other chooses, and it is the same call at its new time. And "None of
 * these work", "Take back", a time that is not offered, and somebody else's proposal.
 *
 * The host is free, so nothing is made at Stripe. It empties the table of attempt limits, so it only runs against
 * a database made for checking (its name must end in "_check"), and it leaves its rows there: such a database is
 * thrown away. **Start the app it talks to on the same database.**
 *
 * Usage: DATABASE_URL=…/something_check npx tsx scripts/app-proposals-check.ts [--app=http://localhost:3000]
 */
import { config } from "dotenv";
config({ path: ".env.local", quiet: true });

import { randomBytes, randomUUID } from "node:crypto";
import http from "node:http";
import { and, desc, eq, like, sql } from "drizzle-orm";
import { Temporal } from "@js-temporal/polyfill";
import { APP_ORIGIN } from "../src/lib/auth-rules";
import { APP_HEADER, SIGN_IN_HEADER } from "../src/lib/app-door/rules";
import type { AppBooking, AppBookSent, AppBookSummary, AppCallPage, AppConnectMessages, AppHome, AppMoveForm, AppMoveSent, AppNoticeOpened, AppPhoneRegistered, AppProposal, AppProposeWeek, AppRequests, Refusal } from "../src/lib/app-door/types";
import { HOST_NOTE_WORDS } from "../src/lib/booking/host-note";
import { WAITING_WORDS } from "../src/lib/booking/waiting-words";
import { INVITE_WORDS, MOVE_WORDS, PROPOSAL_WORDS } from "../src/lib/booking/proposal-words";
import { TERMS_VERSION } from "../src/lib/terms";
import { requireLocalDatabase } from "./local-only";

const BASE = process.argv.find((arg) => arg.startsWith("--app="))?.slice("--app=".length).replace(/\/$/, "") ?? "http://localhost:3000";
const RUN = randomUUID().slice(0, 8);
const ZONE = "America/New_York";

let failures = 0;
function check(label: string, ok: boolean, detail = "") {
  console.log(`${ok ? "  ok  " : " FAIL "} ${label}${detail ? `  (${detail})` : ""}`);
  if (!ok) failures++;
}

type Jar = Map<string, string>;
type Reply = { status: number; json: unknown; text: string };

/** One request sent exactly as given, with nothing added (the usual `fetch` adds a browser's mark, which the door refuses). */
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
          const value = pair.slice(at + 1);
          if (!value || attributes.some((a) => /^\s*max-age=0\s*$/i.test(a))) options.jar?.delete(pair.slice(0, at).trim());
          else options.jar?.set(pair.slice(0, at).trim(), value);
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
const asBrowser = (path: string) => plain(path, { headers: { origin: BASE, "sec-fetch-site": "same-origin", "sec-fetch-mode": "cors", "sec-fetch-dest": "empty" }, jar: new Map() });
const pause = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));
const refusal = (reply: Reply) => (reply.json as Refusal | null)?.error?.code ?? `no code, status ${reply.status}`;
const sentence = (reply: Reply) => (reply.json as Refusal | null)?.error?.message ?? `no sentence, status ${reply.status}`;

async function main() {
  requireLocalDatabase();
  const { db, schema } = await import("../src/db");
  const [{ name: database }] = (await db.execute(sql`select current_database() as name`)) as unknown as { name: string }[];
  if (!database.endsWith("_check")) throw new Error(`This script only runs against a database made for checking (a name ending in "_check"), not "${database}".`);
  const up = await asBrowser("/login").catch(() => null);
  if (!up || up.status !== 200) throw new Error(`The app is not running at ${BASE}. Start it first.`);
  await db.delete(schema.rateLimit);
  const now = new Date();

  /** Someone who signs up and signs in the app's own way, with an ID check that passed (pretended). */
  async function newPerson(name: string) {
    const person = { name: `${name} ${RUN}`, email: `appprop-${RUN}-${name.toLowerCase()}@example.test`, password: randomBytes(12).toString("base64url"), jar: new Map() as Jar };
    await asApp("/api/auth/sign-up/email", { body: { name: person.name, email: person.email, password: person.password, callbackURL: `${BASE}/welcome` } });
    let link = "";
    for (let i = 0; i < 25 && !link; i++) {
      const found = await db.select().from(schema.emailOutbox).where(and(eq(schema.emailOutbox.to, person.email), like(schema.emailOutbox.subject, "%Confirm your email%"))).orderBy(desc(schema.emailOutbox.createdAt));
      link = found[0]?.body.match(/https?:\/\/\S+/)?.[0] ?? "";
      if (!link) await pause(200);
    }
    if (!link) throw new Error(`No confirmation email for ${person.email}`);
    await asBrowser(link);
    const [row] = await db.select().from(schema.user).where(eq(schema.user.email, person.email));
    await db.update(schema.user).set({ adultConfirmedAt: now, termsAcceptedAt: now, termsVersion: TERMS_VERSION, timeZone: ZONE }).where(eq(schema.user.id, row.id));
    await db.insert(schema.identityChecks).values({ userId: row.id, stripeSessionId: `vs_appprop_${randomUUID()}`, status: "verified", adult: true, verifiedName: person.name, checkedAt: now });
    const signIn = await asApp("/api/auth/sign-in/email", { body: { email: person.email, password: person.password }, jar: person.jar });
    if (signIn.status !== 200) throw new Error(`Could not sign in ${person.email} the app's way: ${signIn.status}`);
    return { ...person, id: row.id };
  }

  const today = Temporal.Now.zonedDateTimeISO(ZONE).toPlainDate();
  /** A moment so many days from today, at this time of day in New York; and the same as it is typed into a form. */
  const at = (days: number, hour: number, minute = 0) => new Date(today.add({ days }).toPlainDateTime({ hour, minute }).toZonedDateTime(ZONE).epochMilliseconds).toISOString();
  const typed = (days: number, hour: number) => today.add({ days }).toPlainDateTime({ hour }).toString().slice(0, 16);
  const callRow = async (id: string) => (await db.select().from(schema.calls).where(eq(schema.calls.id, id)))[0];

  // Maya is a free host: calls of 30 minutes, a 5-minute break, open from 9 to 12 every day (New York time).
  const maya = await newPerson("Maya");
  const sam = await newPerson("Sam");
  const bob = await newPerson("Bob");
  const handle = `ap${RUN}`;
  await db.insert(schema.hostProfiles).values({ userId: maya.id, handle, handleKey: handle, displayName: "Maya", pricePer15Cents: 0, status: "approved", usConfirmedAt: now });
  await db.insert(schema.hostSettings).values({ userId: maya.id, payoutsReady: false, freeCancelMinutes: 0 });
  await db.insert(schema.hostCalendars).values({ userId: maya.id, timeZone: ZONE, lengths: "30", noticeHours: 24, horizonWeeks: 2, breakMinutes: 5 });
  await db.insert(schema.weeklyHours).values([1, 2, 3, 4, 5, 6, 7].map((weekday) => ({ hostId: maya.id, weekday, startMinute: 540, endMinute: 720 })));

  const get = async <T>(path: string, jar: Jar) => {
    const reply = await asApp(path, { jar });
    return { reply, body: reply.status === 200 ? (reply.json as T) : null };
  };
  const post = async <T>(path: string, jar: Jar, body: unknown = {}) => {
    const reply = await asApp(path, { jar, body });
    return { reply, body: reply.status === 200 ? (reply.json as T) : null };
  };
  type Ok = Extract<AppBookSummary, { kind: "ok" }>;
  const send = (s: Ok, jar: Jar, more: Record<string, unknown> = {}) =>
    post<AppBookSent>(`/api/app/hosts/${handle}/book`, jar, { start: s.startsAt, length: s.minutes, note: "", requestKey: s.requestKey, ...(s.cardTerms ? { cardTerms: true, cardTermsVersion: s.cardTermsVersion } : {}), seen: s.seen, ...more });

  // ------------------------------------------------------------------
  console.log("\n1. A host answers a request with every time that works");
  const first = (await get<AppBookSummary>(`/api/app/hosts/${handle}/book?length=30&start=${encodeURIComponent(at(5, 9))}`, sam.jar)).body;
  if (first?.kind !== "ok") throw new Error(`No summary for the first request: ${JSON.stringify(first)}`);
  const request = (await send(first, sam.jar)).body;
  if (!request) throw new Error("The first request was not sent.");
  // His phone is registered before she answers: the alert about her answer is written for it.
  const samsPhone = ((await asApp("/api/app/phones", { jar: sam.jar, body: { address: `ExponentPushToken[made-up-${RUN}-sam]`, platform: "android" } })).json as AppPhoneRegistered).phone;

  const week = (await post<AppProposeWeek>(`/api/app/bookings/${request.id}/propose-week`, maya.jar)).body;
  const times = week?.times;
  check("her form comes with the calendar to mark times on: her clock, the call's length, her open hours, and the button names him", !!times && times.timeZone === ZONE && times.minutes === 30 && times.open.length > 0 && times.words.send === PROPOSAL_WORDS.send(sam.name) && times.opensOn === at(5, 9), JSON.stringify(times)?.slice(0, 200));
  check("somebody else is sent no such form", refusal((await post(`/api/app/bookings/${request.id}/propose-week`, bob.jar)).reply) === "not_found");

  const nothing = await post<AppBooking>(`/api/app/bookings/${request.id}/propose-times`, maya.jar, { zone: "Europe/Berlin", stretches: [{ start: typed(6, 20), end: typed(6, 22) }] });
  check("times marked on another clock than her calendar's are refused, in a sentence", nothing.reply.status !== 200 && sentence(nothing.reply).length > 10, `${nothing.reply.status} ${sentence(nothing.reply)}`);
  const sent = await post<AppBooking>(`/api/app/bookings/${request.id}/propose-times`, maya.jar, { zone: ZONE, stretches: [{ start: typed(6, 20), end: typed(6, 22) }] });
  check("she sends her open hours and an evening: the request ends, and her screen says it was sent", sent.body?.stage === "passed_over" && sent.body.notice === PROPOSAL_WORDS.sent, `${sent.reply.status} ${sent.reply.text.slice(0, 200)}`);
  const [proposal] = await db.select().from(schema.timeProposals).where(eq(schema.timeProposals.bookingId, request.id));
  const listed = (await get<AppRequests>("/api/app/requests", maya.jar)).body;
  check("her list of requests names what she proposed", listed?.proposed?.rows.length === 1 && listed.proposed.rows[0].id === proposal.id && listed.proposed.rows[0].until === proposal.expiresAt.toISOString());

  // ------------------------------------------------------------------
  console.log("\n2. The person chooses a time, in the booking box");
  const his = (await get<AppBooking>(`/api/app/bookings/${request.id}`, sam.jar)).body;
  check("his ended request leads to the times", his?.chooseTime?.proposal === proposal.id && his.chooseTime.words === MOVE_WORDS.theirsRequest("Maya"));
  check("her page of the request offers no such thing", !(await get<AppBooking>(`/api/app/bookings/${request.id}`, maya.jar)).body?.chooseTime);
  const [alert] = await db.select().from(schema.phoneNotices).where(and(eq(schema.phoneNotices.userId, sam.id), eq(schema.phoneNotices.variant, "proposed")));
  const touched = alert ? await asApp("/api/app/phones/notice", { jar: sam.jar, body: { notice: alert.id, phone: samsPhone } }) : null;
  check("the alert on his phone leads to the proposal's own screen", touched?.status === 200 && (touched.json as AppNoticeOpened).screen === "proposal" && (touched.json as { id?: string }).id === proposal.id, `${touched?.status} ${touched?.text.slice(0, 120)}`);

  const toChoose = (await get<AppProposal>(`/api/app/proposals/${proposal.id}`, sam.jar)).body;
  check("his proposal screen: the times, the host whose booking box takes one, and 'None of these work'", toChoose?.about === "request" && toChoose.role === "chooser" && toChoose.state === "open" && toChoose.starts.includes(at(6, 9)) && toChoose.starts.includes(at(6, 20, 30)) && !toChoose.starts.includes(at(5, 9)) && toChoose.book?.handle === handle && toChoose.move === null && toChoose.none?.button === PROPOSAL_WORDS.none && toChoose.takeBack === null, JSON.stringify(toChoose)?.slice(0, 300));
  const hers = (await get<AppProposal>(`/api/app/proposals/${proposal.id}`, maya.jar)).body;
  check("hers: nothing to press but 'Take back'", hers?.role === "sender" && hers.starts.length === 0 && hers.book === null && hers.none === null && hers.takeBack?.button === PROPOSAL_WORDS.takeBack);
  check("somebody else's proposal, and one that does not exist, are the same 'not found'", refusal((await get(`/api/app/proposals/${proposal.id}`, bob.jar)).reply) === "not_found" && refusal((await get(`/api/app/proposals/${randomUUID()}`, sam.jar)).reply) === "not_found" && refusal((await get("/api/app/proposals/not-an-id", sam.jar)).reply) === "not_found");
  check("and nobody else can answer it", refusal((await post(`/api/app/proposals/${proposal.id}/none`, bob.jar)).reply) === "not_found" && refusal((await post(`/api/app/proposals/${proposal.id}/take-back`, sam.jar)).reply) !== "no code, status 200");

  const box = (await get<AppBookSummary>(`/api/app/hosts/${handle}/book?proposal=${proposal.id}&start=${encodeURIComponent(at(6, 20, 30))}`, sam.jar)).body;
  check("the booking box for 8:30 pm out of it: the proposal's own length, 'Choose this time', no line about an ID, and nothing said of a kept time", box?.kind === "ok" && box.proposal === proposal.id && box.minutes === 30 && box.startsAt === at(6, 20, 30) && box.button === PROPOSAL_WORDS.chooseSend && !box.idLine && box.title === "Call with Maya", JSON.stringify(box)?.slice(0, 300));
  const fullDetails = box?.kind === "ok" ? JSON.stringify(box.points) : "";
  check("its full details do not promise that nobody else can take the time: it is not kept for Sam until he books", fullDetails.includes("This time is not kept for you yet") && !fullDetails.includes("Nobody else can ask") && !fullDetails.includes("kept for you."), fullDetails.slice(0, 400));
  const notOffered = (await get<AppBookSummary>(`/api/app/hosts/${handle}/book?proposal=${proposal.id}&start=${encodeURIComponent(at(5, 9))}`, sam.jar)).body;
  check("the time she could not do gets no such box", notOffered?.kind !== "ok", JSON.stringify(notOffered)?.slice(0, 200));
  if (box?.kind !== "ok") throw new Error("No booking box for the proposed time.");
  const booked = await send(box, sam.jar, { proposal: proposal.id });
  const [bookedRow] = booked.body ? await db.select().from(schema.bookings).where(eq(schema.bookings.id, booked.body.id)) : [];
  check("he chooses it and the call is booked at once, at that time, with no step by her", booked.reply.status === 200 && bookedRow?.stage === "accepted" && bookedRow.callId !== null && bookedRow.startsAt.toISOString() === at(6, 20, 30), `${booked.reply.status} ${booked.reply.text.slice(0, 200)}`);
  const after = (await get<AppProposal>(`/api/app/proposals/${proposal.id}`, sam.jar)).body;
  check("the proposal's screen then says a time was chosen, with nothing left to press, and leads on", after?.state === "chosen" && after.starts.length === 0 && after.none === null && after.link !== null);
  check("and her list of requests no longer names it", !(await get<AppRequests>("/api/app/requests", maya.jar)).body?.proposed);
  const callId = bookedRow?.callId;
  if (!callId) throw new Error("No call was booked.");

  // ------------------------------------------------------------------
  console.log("\n3. The booked call is moved: he proposes, she chooses");
  const page = (await get<AppCallPage>(`/api/app/calls/${callId}`, sam.jar)).body;
  check("the call's screen offers 'Propose another time' to him, and to her", page?.move?.propose?.label === MOVE_WORDS.button && page.move.theirs === null && page.move.mine === null && (await get<AppCallPage>(`/api/app/calls/${callId}`, maya.jar)).body?.move?.propose?.label === MOVE_WORDS.button);
  const form = (await get<AppMoveForm>(`/api/app/calls/${callId}/move`, sam.jar)).body;
  check("his form: the call as it is, until when she can choose, and a calendar with her open hours in it", form?.refused === null && form.nowAt.startsAt === at(6, 20, 30) && form.nowAt.minutes === 30 && form.until !== null && !!form.times && form.times.open.length > 0 && form.times.words.keyOpen === MOVE_WORDS.keyOpen("Maya"), JSON.stringify(form)?.slice(0, 300));
  check("somebody else gets no form, and can send none", refusal((await get(`/api/app/calls/${callId}/move`, bob.jar)).reply) === "not_found" && refusal((await post(`/api/app/calls/${callId}/move`, bob.jar, { zone: ZONE, stretches: [{ start: typed(7, 9), end: typed(7, 12) }] })).reply) === "not_found");
  const empty = await post<AppMoveSent>(`/api/app/calls/${callId}/move`, sam.jar, { zone: ZONE, stretches: [] });
  check("with no time marked nothing is sent, and a sentence says why", empty.reply.status !== 200 && sentence(empty.reply).length > 10, `${empty.reply.status} ${sentence(empty.reply)}`);
  const moved = (await post<AppMoveSent>(`/api/app/calls/${callId}/move`, sam.jar, { zone: ZONE, stretches: [{ start: typed(7, 9), end: typed(7, 12) }] })).body;
  check("he marks the morning of another day and sends it: the answer names the proposal and says it was sent", !!moved && moved.notice === MOVE_WORDS.sent("Maya"), JSON.stringify(moved));
  if (!moved) throw new Error("The proposal for the call was not sent.");
  check("nothing changed about the call", (await callRow(callId)).startsAt.toISOString() === at(6, 20, 30));
  const hersNow = (await get<AppCallPage>(`/api/app/calls/${callId}`, maya.jar)).body;
  const hisNow = (await get<AppCallPage>(`/api/app/calls/${callId}`, sam.jar)).body;
  check("her call screen says he proposes another time, and leads to it; his says until when she can choose", hersNow?.move?.theirs?.proposal === moved.proposal && hersNow.move.theirs.words === MOVE_WORDS.theirs(sam.name) && hisNow?.move?.mine?.proposal === moved.proposal);
  const choosing = (await get<AppProposal>(`/api/app/proposals/${moved.proposal}`, maya.jar)).body;
  check("her proposal screen: the call as it is, the times, the box's words and its one button", choosing?.about === "call" && choosing.role === "chooser" && choosing.lines[0]?.at === at(6, 20, 30) && choosing.starts.includes(at(7, 9)) && choosing.starts.includes(at(7, 9, 30)) && choosing.move?.button === PROPOSAL_WORDS.chooseSend && choosing.book === null && choosing.none !== null, JSON.stringify(choosing)?.slice(0, 300));
  const wrong = await post<AppProposal>(`/api/app/proposals/${moved.proposal}/choose`, maya.jar, { start: at(8, 20) });
  check("a time that is not offered is refused in a sentence, and the call stays", wrong.reply.status !== 200 && sentence(wrong.reply) === MOVE_WORDS.startGone && (await callRow(callId)).startsAt.toISOString() === at(6, 20, 30), `${wrong.reply.status} ${sentence(wrong.reply)}`);
  check("he cannot choose out of his own proposal", (await post(`/api/app/proposals/${moved.proposal}/choose`, sam.jar, { start: at(7, 9) })).reply.status !== 200);
  const chosen = await post<AppProposal>(`/api/app/proposals/${moved.proposal}/choose`, maya.jar, { start: at(7, 9, 30) });
  check("she chooses 9:30 (a customer's times start on every quarter of an hour): it is the same call, at its new time, and her screen says so", chosen.body?.state === "chosen" && chosen.body.starts.length === 0 && chosen.body.link?.call === callId && (await callRow(callId)).startsAt.toISOString() === at(7, 9, 30), `${chosen.reply.status} ${chosen.reply.text.slice(0, 200)}`);
  check("the call's screen has the new time and no open proposal", (await get<AppCallPage>(`/api/app/calls/${callId}`, sam.jar)).body?.startsAt === at(7, 9, 30) && (await get<AppCallPage>(`/api/app/calls/${callId}`, sam.jar)).body?.move?.mine === null);
  check("choosing again changes nothing", (await post(`/api/app/proposals/${moved.proposal}/choose`, maya.jar, { start: at(7, 9) })).reply.status !== 200 && (await callRow(callId)).startsAt.toISOString() === at(7, 9, 30));

  // ------------------------------------------------------------------
  console.log("\n4. 'None of these work' and 'Take back' leave the call where it is");
  const second = (await post<AppMoveSent>(`/api/app/calls/${callId}/move`, maya.jar, { zone: ZONE, stretches: [{ start: typed(8, 20), end: typed(8, 22) }] })).body;
  if (!second) throw new Error("Her proposal for the call was not sent.");
  const none = await post<AppProposal>(`/api/app/proposals/${second.proposal}/none`, sam.jar);
  check("he answers 'None of these work': the proposal is over, and his screen says the call stays", none.body?.state === "none" && none.body.starts.length === 0 && none.body.none === null && typeof none.body.notice === "string" && (await callRow(callId)).startsAt.toISOString() === at(7, 9, 30), `${none.reply.status} ${none.reply.text.slice(0, 200)}`);
  const third = (await post<AppMoveSent>(`/api/app/calls/${callId}/move`, maya.jar, { zone: ZONE, stretches: [{ start: typed(8, 20), end: typed(8, 22) }] })).body;
  if (!third) throw new Error("Her second proposal for the call was not sent.");
  const back = await post<AppProposal>(`/api/app/proposals/${third.proposal}/take-back`, maya.jar);
  check("she takes her next one back: it is over, with nothing left to press", back.body?.state === "taken_back" && back.body.takeBack === null && (await callRow(callId)).startsAt.toISOString() === at(7, 9, 30), `${back.reply.status} ${back.reply.text.slice(0, 200)}`);
  check("and he can no longer choose out of it", (await post(`/api/app/proposals/${third.proposal}/choose`, sam.jar, { start: at(8, 20) })).reply.status !== 200 && (await callRow(callId)).startsAt.toISOString() === at(7, 9, 30));
  check("a step the door does not know is 'not found'", refusal((await post(`/api/app/proposals/${third.proposal}/accept`, sam.jar)).reply) === "not_found");

  // ------------------------------------------------------------------
  console.log("\n5. She invites someone whose request ended without a call (plans/155, part 3)");
  const asked = (await get<AppBookSummary>(`/api/app/hosts/${handle}/book?length=30&start=${encodeURIComponent(at(9, 9))}`, bob.jar)).body;
  if (asked?.kind !== "ok") throw new Error(`No summary for Bob's request: ${JSON.stringify(asked)}`);
  const missed = (await send(asked, bob.jar)).body;
  if (!missed) throw new Error("Bob's request was not sent.");
  await post(`/api/app/bookings/${missed.id}/decline`, maya.jar);
  // Someone who took his own request back is not on her list.
  const eve = await newPerson("Eve");
  const evesAsk = (await get<AppBookSummary>(`/api/app/hosts/${handle}/book?length=30&start=${encodeURIComponent(at(9, 10, 10))}`, eve.jar)).body;
  if (evesAsk?.kind !== "ok") throw new Error(`No summary for Eve's request: ${JSON.stringify(evesAsk)}`);
  const withdrawn = (await send(evesAsk, eve.jar)).body;
  if (!withdrawn) throw new Error("Eve's request was not sent.");
  await post(`/api/app/bookings/${withdrawn.id}/take-back`, eve.jar);

  const withEarlier = (await get<AppRequests>("/api/app/requests", maya.jar)).body;
  const row = withEarlier?.earlier?.rows[0];
  check("her list of requests has 'Earlier requests': Bob, once, with what he asked for and 'Invite'; Eve, who took hers back, is not on it", withEarlier?.earlier?.title === INVITE_WORDS.listTitle && withEarlier.earlier.rows.length === 1 && row?.id === missed.id && row.name === bob.name && row.minutes === 30 && row.askedFor === at(9, 9) && row.invite?.label === INVITE_WORDS.button && row.invite.zone === ZONE, JSON.stringify(withEarlier?.earlier)?.slice(0, 400));
  const inviteWeek = (await post<AppProposeWeek>(`/api/app/bookings/${missed.id}/propose-week`, maya.jar)).body;
  check("'Invite' is sent her calendar for the ended request, and its hint does not say a request ends", inviteWeek?.times?.words.hint === INVITE_WORDS.hint && inviteWeek.times.words.send === PROPOSAL_WORDS.send(bob.name) && inviteWeek.times.opensOn === at(9, 9), JSON.stringify(inviteWeek?.times?.words)?.slice(0, 300));
  check("no calendar for a request whose person cannot be invited, and none for the person himself", (await post(`/api/app/bookings/${withdrawn.id}/propose-week`, maya.jar)).reply.status !== 200 && refusal((await post(`/api/app/bookings/${missed.id}/propose-week`, bob.jar)).reply) === "not_found");
  const noInvite = await post<AppBooking>(`/api/app/bookings/${withdrawn.id}/invite`, maya.jar, { zone: ZONE, stretches: [] });
  check("an invitation to someone who is not on the list is refused, in the list's own sentence", noInvite.reply.status !== 200 && sentence(noInvite.reply) === INVITE_WORDS.notInvitable, `${noInvite.reply.status} ${sentence(noInvite.reply)}`);
  check("the person himself cannot send it", refusal((await post(`/api/app/bookings/${missed.id}/invite`, bob.jar, { zone: ZONE, stretches: [] })).reply) === "not_found");
  const invited = await post<AppBooking>(`/api/app/bookings/${missed.id}/invite`, maya.jar, { zone: ZONE, stretches: [] });
  const [invitation] = await db.select().from(schema.timeProposals).where(eq(schema.timeProposals.bookingId, missed.id));
  check("she sends it: her screen says so, and the old request stays as it ended", invited.body?.notice === INVITE_WORDS.sent && invited.body.stage === "declined" && invitation?.invitation === true, `${invited.reply.status} ${invited.reply.text.slice(0, 200)}`);
  const afterInvite = (await get<AppRequests>("/api/app/requests", maya.jar)).body;
  check("Bob has left 'Earlier requests' and is under 'Times you proposed'", !afterInvite?.earlier && afterInvite?.proposed?.rows.some((one) => one.id === invitation.id) === true);
  check("a second invitation to him is refused", sentence((await post(`/api/app/bookings/${missed.id}/invite`, maya.jar, { zone: ZONE, stretches: [] })).reply) === INVITE_WORDS.notInvitable);

  const bobsHome = (await get<AppHome>("/api/app/home", bob.jar)).body;
  const homeRow = bobsHome?.ownRequests?.choices?.find((one) => one.id === invitation.id);
  check("his home screen: 'Invites you to a call.' with 'Choose a time', and no time she 'cannot do'", homeRow?.before === INVITE_WORDS.homeLine && homeRow.at === null && homeRow.button === INVITE_WORDS.homeButton, JSON.stringify(bobsHome?.ownRequests?.choices)?.slice(0, 300));
  const bobsScreen = (await get<AppProposal>(`/api/app/proposals/${invitation.id}`, bob.jar)).body;
  check("the invitation's screen is titled as an invitation and offers the time he first asked for", bobsScreen?.title === INVITE_WORDS.chooseTitle("Maya", 30) && bobsScreen.starts.includes(at(9, 9)), `${bobsScreen?.title} ${bobsScreen?.starts.slice(0, 3).join(",")}`);
  const bobsBox = (await get<AppBookSummary>(`/api/app/hosts/${handle}/book?proposal=${invitation.id}&start=${encodeURIComponent(at(9, 9))}`, bob.jar)).body;
  if (bobsBox?.kind !== "ok") throw new Error(`No booking box for the invitation: ${JSON.stringify(bobsBox)}`);
  const bobsCall = await send(bobsBox, bob.jar, { proposal: invitation.id });
  const [bobsRow] = bobsCall.body ? await db.select().from(schema.bookings).where(eq(schema.bookings.id, bobsCall.body.id)) : [];
  check("he chooses it and the call is booked at once", bobsRow?.stage === "accepted" && bobsRow.callId !== null && bobsRow.startsAt.toISOString() === at(9, 9), `${bobsCall.reply.status} ${bobsCall.reply.text.slice(0, 200)}`);

  // A host who is not taking calls is sent no calendar for an invitation, as the website opens none.
  const again = (await get<AppBookSummary>(`/api/app/hosts/${handle}/book?length=30&start=${encodeURIComponent(at(9, 10, 10))}`, eve.jar)).body;
  if (again?.kind !== "ok") throw new Error(`No summary for Eve's second request: ${JSON.stringify(again)}`);
  const evesNo = (await send(again, eve.jar)).body;
  if (!evesNo) throw new Error("Eve's second request was not sent.");
  await post(`/api/app/bookings/${evesNo.id}/decline`, maya.jar);
  const earlierRow = (await get<AppRequests>("/api/app/requests", maya.jar)).body?.earlier?.rows.find((one) => one.id === evesNo.id);
  check("Eve, who then got a 'no', is on the list, with no word about her ID", !!earlierRow?.invite && !("idConfirmed" in (earlierRow as object)));
  await db.update(schema.hostProfiles).set({ callsPausedAt: now, callsPauseLift: "self" }).where(eq(schema.hostProfiles.userId, maya.id));
  const paused = (await get<AppRequests>("/api/app/requests", maya.jar)).body?.earlier?.rows.find((one) => one.id === evesNo.id);
  check("while she is not taking calls: no 'Invite', and no calendar for it either", paused !== undefined && paused.invite === null && (await post(`/api/app/bookings/${evesNo.id}/propose-week`, maya.jar)).reply.status !== 200);
  await db.update(schema.hostProfiles).set({ callsPausedAt: null, callsPauseLift: null }).where(eq(schema.hostProfiles.userId, maya.id));

  // ------------------------------------------------------------------
  console.log("\n6. Her own words with a 'no' and with times she proposes (plans/155, part 4)");
  const NOTE = "Sorry I missed you, I was somewhere with spotty internet.";
  const fay = await newPerson("Fay");
  const gus = await newPerson("Gus");
  const ask = async (who: { jar: Jar }, start: string) => {
    const summary = (await get<AppBookSummary>(`/api/app/hosts/${handle}/book?length=30&start=${encodeURIComponent(start)}`, who.jar)).body;
    if (summary?.kind !== "ok") throw new Error(`No summary: ${JSON.stringify(summary)}`);
    const made = (await send(summary, who.jar)).body;
    if (!made) throw new Error("A request was not sent.");
    return made;
  };
  const faysAsk = await ask(fay, at(10, 9));
  const waitingRow = (await get<AppRequests>("/api/app/requests", maya.jar)).body?.groups.flatMap((group) => group.requests).find((one) => one.id === faysAsk.id);
  check("her list hands the app the field for a note: its button, its name, 300 characters", waitingRow?.answer.note?.add === HOST_NOTE_WORDS.add && waitingRow.answer.note.max === 300, JSON.stringify(waitingRow?.answer.note));
  // "Decline" asks first, in a box that holds the field for her own words (the founder, 21 December 2026).
  const sure = waitingRow?.answer.declineSure;
  check("and the box 'Decline' opens: the question with his name, 'Decline' and 'Cancel', and the field for a note with nothing to unfold", sure?.title === WAITING_WORDS.declineSure(waitingRow?.name ?? "") && /^Decline .+'s request\?$/.test(sure.title) && sure.yes === "Decline" && sure.no === "Cancel" && sure.note?.label === HOST_NOTE_WORDS.box && sure.note.max === 300, JSON.stringify(sure));
  const hostSite = await plain("/host/requests", { headers: { cookie: asCookie(maya.jar) } });
  const hostRow = hostSite.text.slice(hostSite.text.indexOf(`data-request="${faysAsk.id}"`)).split("data-request=")[1] ?? "";
  check("the website's row: 'Decline' opens the same box with the field in it, and no 'Add a note' stands beside the button", hostSite.status === 200 && hostRow.includes("data-decline-sure") && hostRow.includes(`placeholder="${HOST_NOTE_WORDS.box}"`) && hostRow.includes('name="note"') && !hostRow.includes("data-note-fold") && !hostRow.split("data-propose-fold")[0].includes(`>${HOST_NOTE_WORDS.add}<`), JSON.stringify({ status: hostSite.status, box: hostRow.includes("data-decline-sure"), field: hostRow.includes(`placeholder="${HOST_NOTE_WORDS.box}"`), named: hostRow.includes('name="note"'), fold: hostRow.includes("data-note-fold"), link: hostRow.split("data-propose-fold")[0].includes(`>${HOST_NOTE_WORDS.add}<`) }));
  const tooLong = await post<AppBooking>(`/api/app/bookings/${faysAsk.id}/decline`, maya.jar, { note: "a".repeat(301) });
  check("a 'no' with 301 characters is refused in a sentence, and the request still waits", tooLong.reply.status !== 200 && sentence(tooLong.reply) === HOST_NOTE_WORDS.tooLong && (await db.select().from(schema.bookings).where(eq(schema.bookings.id, faysAsk.id)))[0].stage === "waiting", `${tooLong.reply.status} ${sentence(tooLong.reply)}`);
  const said = await post<AppBooking>(`/api/app/bookings/${faysAsk.id}/decline`, maya.jar, { note: NOTE });
  check("she declines with her own words", said.body?.stage === "declined", `${said.reply.status} ${said.reply.text.slice(0, 200)}`);
  const faysMessages = (await get<AppConnectMessages>("/api/app/messages", fay.jar)).body;
  const faysNo = faysMessages?.list.find((one) => one.note);
  check("his message from Creator Blvd carries her words as hers, with 'Report' for that request; the message's own words do not hold them", faysNo?.note?.words === HOST_NOTE_WORDS.wrote("Maya", NOTE) && faysNo.note.report.booking === faysAsk.id && faysNo.note.report.label === HOST_NOTE_WORDS.report && !faysNo.words.includes("spotty") && !faysNo.subject.includes("spotty"), JSON.stringify(faysNo)?.slice(0, 300));
  check("the report form opens for that request", (await get(`/api/app/report?booking=${faysAsk.id}`, fay.jar)).reply.status === 200);
  const gusMessages = await get<AppConnectMessages>("/api/app/messages", gus.jar);
  check("nobody else's messages carry it", gusMessages.reply.status === 200 && gusMessages.body !== null && !gusMessages.body.list.some((one) => one.note), String(gusMessages.reply.status));

  const gusAsk = await ask(gus, at(10, 9, 35));
  const withWords = await post<AppBooking>(`/api/app/bookings/${gusAsk.id}/propose-times`, maya.jar, { zone: ZONE, stretches: [], note: NOTE });
  const [gusProposal] = await db.select().from(schema.timeProposals).where(eq(schema.timeProposals.bookingId, gusAsk.id));
  const gusScreen = gusProposal ? (await get<AppProposal>(`/api/app/proposals/${gusProposal.id}`, gus.jar)).body : null;
  check("times she proposes with her own words: his screen of the times shows them as hers", withWords.reply.status === 200 && gusScreen?.note?.words === HOST_NOTE_WORDS.wrote("Maya", NOTE) && gusScreen.note.report.booking === gusAsk.id, `${withWords.reply.status} ${JSON.stringify(gusScreen?.note)}`);
  const hersOfIt = gusProposal ? await get<AppProposal>(`/api/app/proposals/${gusProposal.id}`, maya.jar) : null;
  check("her own screen of what she sent does not", hersOfIt?.reply.status === 200 && hersOfIt.body !== null && hersOfIt.body.role === "sender" && !hersOfIt.body.note, String(hersOfIt?.reply.status));

  console.log(failures === 0 ? "\nAll checks passed." : `\n${failures} check(s) FAILED.`);
  process.exit(failures === 0 ? 0 : 1);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
