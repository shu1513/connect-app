/**
 * Testing tool: the automatic face check before a call (plans/62-stand-in-hosts.md, part 4;
 * plans/179-someone-else-took-my-call-without-staff.md, part 2), against the local database, the
 * running app and Stripe's test area. Amazon's and Stripe's answers about a
 * face are PRETENDED: no picture exists anywhere in this script, and nothing is sent to Amazon.
 *
 * What it proves: nobody is asked without an open report "Someone else took my call"; a host with
 * one is asked once, before her next call, on the website's address and on the phone app's, and a
 * request made directly to either is refused; without her tick no check is started and Amazon is
 * not asked; a pass lets her in and closes the report by itself, with the reason written on it, so
 * she is not asked again, and the report still counts toward a second one; three fails keep her
 * out of that call, email staff once and pause nobody; a call that has not started is then
 * cancelled at no charge, its customer's real hold let go at once, and a booked one counts as a
 * missed call; one that has started is settled as for a host who did not come; when Stripe no
 * longer has the picture of her face she is asked to do the ID check again, the same ID closes the
 * report, and another ID waits for staff's eye; a try is counted once however often its result is
 * asked for; a host in the EU or the UK may say no and enter, and staff are asked to compare by
 * eye; a host elsewhere may not; a pass made for one call is refused for another; nothing but the
 * one line is written; the switch turns it all off; and nothing else opens the door: not a
 * missing setting, not a picture Stripe will not hand out, not Amazon or Stripe failing to answer.
 *
 * Needs: the app running WITH pretended settings for the face check, so that its join check
 * counts it as set up (nothing this script asks of the app reaches Amazon or Stripe's ID pictures):
 *   FACE_CHECK_AWS_REGION=us-east-1 FACE_CHECK_AWS_ACCESS_KEY_ID=pretend FACE_CHECK_AWS_SECRET_ACCESS_KEY=pretend
 *   FACE_CHECK_IDENTITY_POOL_ID=us-east-1:pretend FACE_CHECK_AWS_OPT_OUT_ON=yes STRIPE_IDENTITY_KEY=rk_test_pretend
 * and the test accounts (npm run seed, then scripts/secure-test-admin.ts) with test-accounts.local.md.
 * It only runs against a database made for checking (its name must end in "_check"): it empties
 * the attempt limits. It removes what it made, here and at Stripe.
 *
 * Usage: DATABASE_URL=…/something_check npx tsx scripts/face-check-check.ts [--app=http://localhost:3000]
 */
import { config } from "dotenv";
config({ path: ".env.local", quiet: true });
// This script's own surroundings: the face check counts as set up here too. (The answers are pretended below.)
const PRETENDED = { FACE_CHECK_AWS_REGION: "us-east-1", FACE_CHECK_AWS_ACCESS_KEY_ID: "pretend", FACE_CHECK_AWS_SECRET_ACCESS_KEY: "pretend", FACE_CHECK_IDENTITY_POOL_ID: "us-east-1:pretend", FACE_CHECK_AWS_OPT_OUT_ON: "yes", STRIPE_IDENTITY_KEY: "rk_test_pretend" };
Object.assign(process.env, PRETENDED);

import { randomBytes, randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";
import http from "node:http";
import { and, desc, eq, inArray, isNull, like, or, sql, type SQLWrapper } from "drizzle-orm";
import { APP_ORIGIN } from "../src/lib/auth-rules";
import { APP_HEADER, SIGN_IN_HEADER } from "../src/lib/app-door/rules";
import type { AppPass, Refusal } from "../src/lib/app-door/types";
import type { FaceServices } from "../src/lib/safety/face-services";
import { TERMS_VERSION } from "../src/lib/terms";
import { requireLocalDatabase } from "./local-only";
import { totpCode } from "./totp";
import { APP_NAME } from "../src/lib/home/app-name";

const BASE = process.argv.find((arg) => arg.startsWith("--app="))?.slice("--app=".length).replace(/\/$/, "") ?? "http://localhost:3000";
const RUN = randomUUID().slice(0, 8);
const MIN = 60_000;
const DAY = 24 * 60 * MIN;

let failures = 0;
function check(label: string, ok: boolean, detail = "") {
  console.log(`${ok ? "  ok  " : " FAIL "} ${label}${detail ? `  (${detail})` : ""}`);
  if (!ok) failures++;
}

type Jar = Map<string, string>;
type Reply = { status: number; json: unknown; text: string };

/** One request sent exactly as given, with nothing added (the usual `fetch` adds a browser's mark, which the app's door refuses). */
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
        resolve({ status: response.statusCode ?? 0, json, text });
      });
    });
    request.on("error", reject);
    request.setTimeout(60_000, () => request.destroy(new Error(`no answer from ${url.pathname} within a minute`)));
    if (payload !== undefined) request.write(payload);
    request.end();
  });
}
const asCookie = (jar: Jar) => [...jar].map(([name, value]) => `${name}=${value}`).join("; ");
/** A request the way the phone app sends it. */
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
/** The admin's login with its second step, and staff's page: sent the way the other check scripts send them. */
async function asStaff(path: string, jar: Jar, body?: unknown): Promise<Reply> {
  const headers: Record<string, string> = { origin: BASE };
  if (body !== undefined) headers["content-type"] = "application/json";
  if (jar.size) headers.cookie = asCookie(jar);
  const response = await fetch(`${BASE}${path}`, { method: body !== undefined ? "POST" : "GET", headers, body: body !== undefined ? JSON.stringify(body) : undefined, redirect: "manual" });
  for (const cookie of response.headers.getSetCookie()) {
    const [pair, ...attributes] = cookie.split(";");
    const at = pair.indexOf("=");
    const value = pair.slice(at + 1);
    if (!value || attributes.some((a) => /max-age=0/i.test(a))) jar.delete(pair.slice(0, at).trim());
    else jar.set(pair.slice(0, at).trim(), value);
  }
  return { status: response.status, json: null, text: await response.text() };
}
const pause = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));
/** A page's words as a person reads them. */
const words = (html: string) => html.replace(/<!--.*?-->/g, "").replace(/<[^>]+>/g, " ").replace(/&quot;/g, '"').replace(/&#x27;/g, "'").replace(/&amp;/g, "&").replace(/\s+/g, " ");

async function main() {
  requireLocalDatabase();
  if (!process.env.STRIPE_SECRET_KEY?.startsWith("sk_test_")) throw new Error("This script only runs with a Stripe test key.");
  const { db, schema } = await import("../src/db");
  const [{ name: database }] = (await db.execute(sql`select current_database() as name`)) as unknown as { name: string }[];
  if (!database.endsWith("_check")) throw new Error(`This script empties the attempt limits, so it only runs against a database made for checking (a name ending in "_check"), not "${database}".`);
  if ((await asBrowser("/login").catch(() => null))?.status !== 200) throw new Error(`The app is not running at ${BASE}. Start it first.`);

  const F = await import("../src/lib/safety/face-check");
  const { FACE_TRIES, FACE_WORDS, faceCheckPage, KEPT_OUT_BY_FACE_CHECK } = await import("../src/lib/safety/face-words");
  const { faceCheckConfigured, passMarks } = await import("../src/lib/safety/face-services");
  const R = await import("../src/lib/safety/reports");
  const { STAND_IN } = await import("../src/lib/safety/stand-in-words");
  const { setSwitches, switches } = await import("../src/lib/safety/switches");
  const { currentVersion } = await import("../src/legal/versions");
  const { STALE_AGREEMENTS } = await import("../src/legal/accept");
  const { createPaymentForCall, startHold, syncHold } = await import("../src/lib/payments/hold");
  const { settleFinishedCalls } = await import("../src/lib/payments/jobs");
  const { stripe } = await import("../src/lib/payments/stripe");
  const { SUPPORT_EMAIL } = await import("../src/lib/terms");
  type CallRow = typeof schema.calls.$inferSelect;

  const lines = readFileSync("test-accounts.local.md", "utf8").split("\n");
  const passwordOf = (email: string) => lines.find((l) => l.includes(email))?.split("|").map((c) => c.trim())[3] ?? "";
  const adminSecret = lines.find((l) => l.startsWith("admin TOTP secret:"))?.replace("admin TOTP secret:", "").trim();
  const [admin] = await db.select().from(schema.user).where(eq(schema.user.email, "admin@test.local"));
  if (!admin || !adminSecret) throw new Error("Run `npm run seed` and `npx tsx scripts/secure-test-admin.ts` first.");
  const adminCount = (await db.select().from(schema.admins)).length;
  await db.delete(schema.rateLimit);

  const now = new Date();
  const made: string[] = [];
  const callIds: string[] = [];
  const before = await switches();
  await setSwitches({ faceCheckOff: false, joiningOff: false });

  // ---- Amazon and Stripe, pretended -----------------------------------------------------------------------------
  // Two made-up "pictures": a few bytes that say what they stand for. They are looked for in the database at the end.
  const LIVE = new TextEncoder().encode(`pretended-live-picture-${RUN}`);
  const ID_PICTURE = new TextEncoder().encode(`pretended-id-picture-${RUN}`);
  const asked = { sessions: 0, results: 0, idPictures: [] as string[], compared: 0 };
  const next = { reachable: true, stripeAnswers: true, finished: true, confidence: 99, hasIdPicture: true, gone: false, similarity: 97 as number | null };
  const pretended: FaceServices = {
    async createSession() {
      if (!next.reachable) throw new Error("Amazon cannot be reached (pretended).");
      asked.sessions++;
      return `pretended-session-${randomUUID()}`;
    },
    async livenessResult() {
      if (!next.reachable) throw new Error("Amazon cannot be reached (pretended).");
      asked.results++;
      return { finished: next.finished, confidence: next.confidence, picture: next.finished ? LIVE : null };
    },
    async idPicture(stripeSessionId) {
      asked.idPictures.push(stripeSessionId);
      if (!next.stripeAnswers) throw new Error("Stripe answered 503 for the picture (pretended).");
      // "gone": Stripe clearly no longer has it. null: Stripe will not hand it out (a key that may not read it).
      return next.gone ? "gone" : next.hasIdPicture ? ID_PICTURE : null;
    },
    async idPictureLost() {
      return next.gone;
    },
    async similarity(live, idPicture) {
      asked.compared++;
      if (live !== LIVE || idPicture !== ID_PICTURE) throw new Error("The two pictures compared are not the live one and the ID one.");
      return next.similarity;
    },
  };
  const answer = (over: Partial<typeof next>) => Object.assign(next, { reachable: true, stripeAnswers: true, finished: true, confidence: 99, hasIdPicture: true, gone: false, similarity: 97 }, over);
  /** The look at Stripe when a report is saved: the same pretended answer, not counted among the pictures fetched for a check. */
  const atReport: Pick<FaceServices, "idPictureLost"> = { idPictureLost: async () => next.gone };

  // ---- People and calls -----------------------------------------------------------------------------------------
  /** Signs up through the website, confirms the email, finishes "18 and terms" (pretended), and signs in both ways: a browser's and the app's. */
  async function newPerson(name: string) {
    const person = { name: `Face ${name} ${RUN}`, email: `facecheck-${RUN}-${name}@example.test`, password: randomBytes(12).toString("base64url"), app: new Map() as Jar, web: new Map() as Jar };
    // (This run signs many people up and in from one address: the attempt limit is emptied so that the next one can.)
    await db.delete(schema.rateLimit);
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
    if ((await asApp("/api/auth/sign-in/email", { body: { email: person.email, password: person.password }, jar: person.app })).status !== 200) throw new Error(`Could not sign in ${person.email} the app's way.`);
    if ((await asBrowser("/api/auth/sign-in/email", { body: { email: person.email, password: person.password }, jar: person.web })).status !== 200) throw new Error(`Could not sign in ${person.email} in a browser.`);
    return { ...person, id: row.id };
  }
  type Person = Awaited<ReturnType<typeof newPerson>>;
  /** A host: a profile in a country, and a passed identity check whose Stripe number the pretended Stripe is asked for. */
  async function newHost(name: string, country: string, idMark: string | null = null) {
    const host = await newPerson(name);
    const handle = `fc${RUN}${name}`;
    await db.insert(schema.hostProfiles).values({ userId: host.id, handle, handleKey: handle, displayName: `Host ${name} ${RUN}`, pricePer15Cents: 2000, status: "approved", usConfirmedAt: now, country });
    const stripeSessionId = `vs_face${RUN}${name}`;
    // (`idMark`: the mark of her ID, plans/86. A check from before IDs were marked has none.)
    await db.insert(schema.identityChecks).values({ userId: host.id, stripeSessionId, status: "verified", adult: true, idMark });
    // (And the ID is linked to her account, as the real check links it.)
    if (idMark) await db.insert(schema.idClaims).values({ mark: idMark, userId: host.id });
    return { ...host, stripeSessionId };
  }
  /** Someone who never signs in: a customer in a call's record. */
  async function silentPerson(name: string) {
    const id = `fc-${RUN}-${name}`;
    await db.insert(schema.user).values({ id, name: `Face ${name}`, email: `facecheck-${RUN}-${name}@example.test`, emailVerified: true, adultConfirmedAt: now, termsAcceptedAt: now, termsVersion: TERMS_VERSION, timeZone: "America/New_York" });
    made.push(id);
    return { id, name: `Face ${name}`, email: `facecheck-${RUN}-${name}@example.test` };
  }
  const callOf = async (id: string): Promise<CallRow> => (await db.select().from(schema.calls).where(eq(schema.calls.id, id)))[0];
  /** A call written straight to the database. `startsIn` in minutes; a negative one is a call in the past. A call that starts in a minute has its room open. */
  async function newCall(hostId: string, customerId: string, startsIn: number, price = 0): Promise<CallRow> {
    const startsAt = new Date(Math.ceil((Date.now() + startsIn * MIN) / 1000) * 1000);
    return db.transaction(async (tx) => {
      const [call] = await tx.insert(schema.calls).values({ hostId, customerId, startsAt, endsAt: new Date(startsAt.getTime() + 30 * MIN), roomName: `facecheck-${randomUUID()}`, pricePer15Cents: price, freeCancelMinutes: 0 }).returning();
      callIds.push(call.id);
      if (price > 0) await createPaymentForCall(tx, call);
      return call;
    });
  }
  /** The room's record, as if the video service had sent it: seconds from the call's start. */
  async function attend(call: CallRow, visits: Array<["host" | "customer", number, number]>) {
    for (const [who, from, to] of visits) {
      const session = `PA_${who}_${randomUUID().slice(0, 8)}`;
      const row = (type: string, offset: number) => ({ provider: "livekit", providerEventId: `EV_${randomUUID()}`, callId: call.id, type, roomSessionId: "RM_facecheck", participantIdentity: who === "host" ? call.hostId : call.customerId, participantSessionId: session, providerTime: new Date(call.startsAt.getTime() + offset * 1000), payload: "{}" });
      await db.insert(schema.attendanceEvents).values([row("participant_joined", from), row("participant_left", to)]);
    }
    await db.update(schema.calls).set({ closedAt: new Date(call.endsAt.getTime() + 5_000) }).where(eq(schema.calls.id, call.id));
  }
  /** A customer reports that someone else took a call of this host: a past call the two were in together. The report stays open. `price`: what 15 minutes of that call cost (a report of a free call does not count toward a second one). */
  async function reportAbout(host: { id: string }, tag: string, price = 0) {
    const fan = await silentPerson(`fan${tag}`);
    const past = await newCall(host.id, fan.id, -120, price);
    await attend(past, [["host", 0, 1800], ["customer", 0, 1800]]);
    const sent = await R.createReport({ reporterId: fan.id, context: "call", contextId: past.id, reason: STAND_IN, text: "Check.", now: new Date(), faceServices: atReport });
    const [report] = await db.select().from(schema.reports).where(eq(schema.reports.reference, sent.reference));
    return report;
  }
  /** A call of this run that is done with: cancelled, and its room written down as closed, so that entering another call asks nothing about it of the video service. */
  const retire = (callId: string) => db.update(schema.calls).set({ cancelledAt: new Date(), cancelledBy: "customer", closedAt: new Date() }).where(eq(schema.calls.id, callId));
  /** A host who never signs in: only her account and her page. */
  async function silentHost(name: string) {
    const host = await silentPerson(name);
    await db.insert(schema.hostProfiles).values({ userId: host.id, handle: `fc${RUN}${name}`, handleKey: `fc${RUN}${name}`, displayName: `Host ${name} ${RUN}`, pricePer15Cents: 2000, status: "approved", usConfirmedAt: now, country: "US" });
    return host;
  }
  const linesOf = (userId: string, callId: string) => db.select().from(schema.faceChecks).where(and(eq(schema.faceChecks.userId, userId), eq(schema.faceChecks.callId, callId))).orderBy(schema.faceChecks.createdAt);
  const consentOf = (userId: string) => db.select().from(schema.agreementAcceptances).where(and(eq(schema.agreementAcceptances.userId, userId), eq(schema.agreementAcceptances.document, "face-check-notice")));
  const staffEmails = (subject: string, callId: string) => db.select().from(schema.emailOutbox).where(and(like(schema.emailOutbox.subject, `%${subject}%`), like(schema.emailOutbox.dedupeKey, `%${callId}%`)));
  const refused = (work: Promise<unknown>) => work.then(() => "not refused", (error: unknown) => (error instanceof F.FaceCheckError ? error.message : Promise.reject(error)));
  /** The two ways into a room: the website's address and the phone app's. */
  const enterWeb = (callId: string, person: Person) => asBrowser(`/api/calls/${callId}/token`, { body: {}, jar: person.web });
  const enterApp = (callId: string, person: Person) => asApp(`/api/app/calls/${callId}/enter`, { body: {}, jar: person.app });
  const gotPass = (reply: Reply) => reply.status === 200 && typeof (reply.json as AppPass | null)?.token === "string" && (reply.json as AppPass).token.length > 20;
  const noticeNow = currentVersion("face-check-notice", new Date()).version;
  /** One whole check with the pretended answers, the way the page does it: start, then finish. */
  const oneCheck = async (host: Person, callId: string) => {
    const started = await F.startFaceCheck({ userId: host.id, callId, agreed: true, shown: noticeNow, now: new Date() }, pretended);
    return F.finishFaceCheck({ userId: host.id, callId, ...started, now: new Date() }, pretended);
  };
  /** How many rows every table of the database has, to see exactly what one check wrote. */
  async function rowCounts(): Promise<Record<string, number>> {
    const tables = (await db.execute(sql`select table_name from information_schema.tables where table_schema = 'public' and table_type = 'BASE TABLE'`)) as unknown as { table_name: string }[];
    const counts: Record<string, number> = {};
    for (const { table_name } of tables) counts[table_name] = Number(((await db.execute(sql.raw(`select count(*) as n from "${table_name}"`))) as unknown as { n: string }[])[0].n);
    return counts;
  }
  const changed = (a: Record<string, number>, b: Record<string, number>) => Object.keys(b).filter((table) => a[table] !== b[table]).map((table) => `${table} ${b[table] - (a[table] ?? 0) > 0 ? "+" : ""}${b[table] - (a[table] ?? 0)}`).sort().join(", ");

  try {
    check("in this script the face check counts as set up, with both pass marks at 90", faceCheckConfigured() && passMarks().liveness === 90 && passMarks().match === 90);

    // ------------------------------------------------------------------------------------------------------------
    console.log("\n1. Nobody is asked without an open report");
    const mia = await newHost("mia", "US");
    const cust = await newPerson("cust");
    const free = await newCall(mia.id, cust.id, 1);
    {
      check("a host with no report: no face check is needed", (await F.faceCheckState(mia.id, free.id)).kind === "not_needed");
      check("she is handed an entry pass, on the website's address and on the app's", gotPass(await enterWeb(free.id, mia)) && gotPass(await enterApp(free.id, mia)));
      const page = await asBrowser(faceCheckPage(free.id), { jar: mia.web });
      check("the check's page says that none is needed, and shows no box", page.status === 200 && words(page.text).includes(FACE_WORDS.notNeeded) && !page.text.includes("data-face-check-notice"));
      check("starting one is refused, and Amazon is not asked", (await refused(F.startFaceCheck({ userId: mia.id, callId: free.id, agreed: true, shown: noticeNow, now: new Date() }, pretended))) === FACE_WORDS.notNeeded && asked.sessions === 0);
    }

    // ------------------------------------------------------------------------------------------------------------
    console.log("\n2. With an open report she is asked before her next call; a direct request for an entry pass is refused");
    // (The report at hand changes below: her pass closes one, and the next part needs one that is open.)
    let report = await reportAbout(mia, "1");
    {
      const told = await db.select().from(schema.emailOutbox).where(and(eq(schema.emailOutbox.to, mia.email), eq(schema.emailOutbox.subject, FACE_WORDS.hostSubject)));
      check("when the report opens she gets one email: one face check before her next call, come two minutes early; not who reported, and not \"before each call\"", told.length === 1 && told[0].body.includes(`A customer told ${APP_NAME} that someone else took one of your calls`) && told[0].body.includes("one quick face check before you enter your next call") && told[0].body.includes("two minutes early") && !told[0].body.includes("each call") && !told[0].body.includes("fan1"), String(told.length));
      const state = await F.faceCheckState(mia.id, free.id);
      check(`a face check is needed for her call, with ${FACE_TRIES} tries`, state.kind === "needed" && state.triesLeft === FACE_TRIES, JSON.stringify(state));
      const web = await enterWeb(free.id, mia);
      if (gotPass(web)) throw new Error(`The app at ${BASE} does not count the face check as set up. Start it with the pretended settings named at the top of this script.`);
      const webBody = web.json as { error?: string; why?: string } | null;
      check("the website's address hands out no pass: it says a face check comes first, and why it refuses", web.status === 403 && webBody?.error === FACE_WORDS.needed && webBody.why === "face_check", `${web.status} ${web.text.slice(0, 120)}`);
      const app = await enterApp(free.id, mia);
      const appError = (app.json as Refusal | null)?.error;
      check("the app's address hands out none either: the sentence, and the website's page to open", app.status === 400 && appError?.code === "not_valid" && appError.message === FACE_WORDS.needed && appError.page === faceCheckPage(free.id), `${app.status} ${app.text.slice(0, 160)}`);
      check("the customer of that call is not asked: he enters", gotPass(await enterApp(free.id, cust)));
      // She is the customer of somebody else's call: nobody asks a customer.
      const other = await newHost("other", "US");
      const asCustomer = await newCall(other.id, mia.id, 1);
      check("as a customer of another host's call she is not asked", (await enterWeb(asCustomer.id, mia)).status !== 403);
      await retire(asCustomer.id);
      check("nothing was written for any of this", (await linesOf(mia.id, free.id)).length === 0);
    }

    // ------------------------------------------------------------------------------------------------------------
    console.log("\n3. No consent, no check");
    {
      const page = await asBrowser(faceCheckPage(free.id), { jar: mia.web });
      check("the page shows the Face Check Notice in effect, with a box that is not ticked, and says how to say no", page.status === 200 && page.text.includes(`data-face-check-notice="${noticeNow}"`) && page.text.includes("data-face-check-agree") && !/data-face-check-agree[^>]*>\s*<input[^>]*checked/.test(page.text) && words(page.text).includes(FACE_WORDS.noElsewhere), String(page.status));
      check("a host outside the EU and the UK is offered no way in without it", !page.text.includes("data-face-check-decline"));
      const stranger = await asBrowser(faceCheckPage(free.id), { jar: cust.web });
      check("to anyone but the call's host the page does not exist", stranger.status === 404, String(stranger.status));
      check("without the tick no check is started, and Amazon is not asked", (await refused(F.startFaceCheck({ userId: mia.id, callId: free.id, agreed: false, shown: noticeNow, now: new Date() }, pretended))) === FACE_WORDS.agreeNeeded && asked.sessions === 0);
      check("a tick for a notice that is not the one in effect starts nothing either", (await refused(F.startFaceCheck({ userId: mia.id, callId: free.id, agreed: true, shown: "2020-01-01", now: new Date() }, pretended))) === STALE_AGREEMENTS && asked.sessions === 0);
      const byAddress = await asBrowser("/api/face-check/start", { body: { callId: free.id, agreed: false, shown: noticeNow }, jar: mia.web });
      check("the website's own address refuses it the same way", byAddress.status === 409 && (byAddress.json as { error?: string } | null)?.error === FACE_WORDS.agreeNeeded, `${byAddress.status} ${byAddress.text.slice(0, 100)}`);
      check("nobody signed in, or somebody else, starts nothing", (await asBrowser("/api/face-check/start", { body: { callId: free.id, agreed: true, shown: noticeNow } })).status === 401 && (await asBrowser("/api/face-check/start", { body: { callId: free.id, agreed: true, shown: noticeNow }, jar: cust.web })).status === 409);
      check("no agreement is written down, and no line", (await consentOf(mia.id)).length === 0 && (await linesOf(mia.id, free.id)).length === 0);
      // A finish without any agreement: also when Amazon's number and the mark are right.
      const { markFor } = await import("../src/lib/app-door/mark");
      const session = "pretended-session-without-consent";
      const attempt = randomUUID();
      check("a check cannot be finished without the agreement either", (await refused(F.finishFaceCheck({ userId: mia.id, callId: free.id, sessionId: session, attempt, proof: markFor("face-check", mia.id, free.id, session, attempt), now: new Date() }, pretended))) === FACE_WORDS.agreeNeeded && asked.results === 0);
    }

    // ------------------------------------------------------------------------------------------------------------
    console.log("\n4. A pass lets her in and closes the report; nothing but the one line is written");
    {
      const counts = await rowCounts();
      const [beforePass] = await db.select().from(schema.reports).where(eq(schema.reports.id, report.id));
      const started = await F.startFaceCheck({ userId: mia.id, callId: free.id, agreed: true, shown: noticeNow, now: new Date() }, pretended);
      const consent = await consentOf(mia.id);
      check("with the tick her agreement is written like the other agreements: the notice's version, the occasion, the moment", consent.length === 1 && consent[0].version === noticeNow && consent[0].occasion === "face_check", JSON.stringify(consent.map((c) => [c.version, c.occasion])));
      check("starting wrote that one agreement line and nothing else", changed(counts, await rowCounts()) === "agreement_acceptances +1", changed(counts, await rowCounts()));
      check("Amazon was asked for one session", asked.sessions === 1 && started.sessionId.startsWith("pretended-session-"));

      check("a mark that was not made for this session is refused", (await refused(F.finishFaceCheck({ userId: mia.id, callId: free.id, sessionId: started.sessionId, attempt: started.attempt, proof: "made-up", now: new Date() }, pretended))) === FACE_WORDS.notFinished && asked.results === 0);
      answer({ finished: false });
      check("a video that never came in whole counts for nothing", (await F.finishFaceCheck({ userId: mia.id, callId: free.id, ...started, now: new Date() }, pretended)).outcome === "not_finished" && (await linesOf(mia.id, free.id)).length === 0);
      answer({ reachable: false });
      check("Amazon cannot be reached: she is told to try again, and nothing is counted", (await refused(F.finishFaceCheck({ userId: mia.id, callId: free.id, ...started, now: new Date() }, pretended))) === FACE_WORDS.couldNot && (await linesOf(mia.id, free.id)).length === 0);
      answer({ stripeAnswers: false });
      check("Stripe does not hand over the picture just now: the same, and she is still kept out", (await refused(F.finishFaceCheck({ userId: mia.id, callId: free.id, ...started, now: new Date() }, pretended))) === FACE_WORDS.couldNot && (await linesOf(mia.id, free.id)).length === 0 && (await enterWeb(free.id, mia)).status === 403);

      answer({});
      const beforeFinish = await rowCounts();
      const result = await F.finishFaceCheck({ userId: mia.id, callId: free.id, ...started, now: new Date() }, pretended);
      const wrote = changed(beforeFinish, await rowCounts());
      check("a live person whose face matches: passed", result.outcome === "passed");
      check("the ID picture was fetched from Stripe at that moment, for her own passed identity check", asked.idPictures.length === 2 && asked.idPictures[1] === mia.stripeSessionId && asked.compared === 1, asked.idPictures.join(","));
      check("the check wrote exactly one line, in one table", wrote === "face_checks +1", wrote);
      const [line] = await linesOf(mia.id, free.id);
      const askedBefore = asked.results;
      const twice = await F.finishFaceCheck({ userId: mia.id, callId: free.id, ...started, now: new Date() }, pretended);
      check("the same try asked for again answers the same, writes nothing more, and asks Amazon nothing", twice.outcome === "passed" && (await linesOf(mia.id, free.id)).length === 1 && asked.results === askedBefore && line.id === started.attempt);
      check("the line says who, which call, how it came out and when, and has no other column", line.userId === mia.id && line.callId === free.id && line.outcome === "passed" && Object.keys(line).sort().join(",") === "callId,createdAt,id,outcome,userId");
      const columns = ((await db.execute(sql`select column_name from information_schema.columns where table_schema = 'public' and table_name = 'face_checks' order by column_name`)) as unknown as { column_name: string }[]).map((c) => c.column_name).join(",");
      check("the table itself has no place for a picture, a measurement or a score", columns === "call_id,created_at,id,outcome,user_id", columns);

      check("now she is handed an entry pass, both ways", gotPass(await enterWeb(free.id, mia)) && gotPass(await enterApp(free.id, mia)));
      check("and again when her connection drops and she comes back: the pass counts for the whole call", gotPass(await enterWeb(free.id, mia)));
      check("the page says she is done", words((await asBrowser(faceCheckPage(free.id), { jar: mia.web })).text).includes(FACE_WORDS.done));
      // The pass closes the report by itself, with the reason written on it (plans/179, decision 6).
      const [closed] = await db.select().from(schema.reports).where(eq(schema.reports.id, report.id));
      const { passedFaceNote } = await import("../src/lib/safety/stand-in-words");
      check("the pass closed the report by itself: the reason names her, the check and the day, and the report says which check did it", closed.status === "closed" && closed.closedAt !== null && closed.passedCheck === "face" && closed.adminNote === passedFaceNote(`Host mia ${RUN}`, closed.closedAt) && /^Host mia \w+ passed a face check before the call on \d{1,2} \w+ \d{4}\.$/.test(closed.adminNote ?? ""), `${closed.status} ${closed.adminNote}`);
      check("nobody is emailed about that: not the customer who reported, and not staff", (await db.select().from(schema.emailOutbox).where(like(schema.emailOutbox.dedupeKey, `report-closed:${report.id}%`))).length === 0);
      check("the report's money is not touched by it, and no staff action is written", closed.moneyOutcome === beforePass.moneyOutcome && String(closed.moneyDecidedAt) === String(beforePass.moneyDecidedAt) && (await db.select().from(schema.adminActions).where(eq(schema.adminActions.targetUserId, mia.id))).length === 0);

      // Her next call: not asked again. (The first is moved out of the way first, so that entering asks nothing of the video service.)
      await retire(free.id);
      const notAsked = await newCall(mia.id, (await silentPerson("c2a")).id, 1);
      check("for her next call she is not asked again: one pass was enough", (await F.faceCheckState(mia.id, notAsked.id)).kind === "not_needed" && gotPass(await enterWeb(notAsked.id, mia)) && gotPass(await enterApp(notAsked.id, mia)) && (await linesOf(mia.id, notAsked.id)).length === 0);
      await retire(notAsked.id);

      // Another customer reports her later: asked once more, before her next call.
      report = await reportAbout(mia, "1b");
      const second = await newCall(mia.id, (await silentPerson("c2")).id, 1);
      const again = await enterApp(second.id, mia);
      check("a new report asks her again, before her next call", (await F.faceCheckState(mia.id, second.id)).kind === "needed" && (again.json as Refusal | null)?.error?.page === faceCheckPage(second.id));
      check("a session that was started for one call is refused for another", (await refused(F.finishFaceCheck({ userId: mia.id, callId: second.id, ...started, now: new Date() }, pretended))) === FACE_WORDS.notFinished && (await linesOf(mia.id, second.id)).length === 0);
      const agreedPage = await asBrowser(faceCheckPage(second.id), { jar: mia.web });
      check("she agreed to this version of the notice, so the box is not shown again", agreedPage.status === 200 && agreedPage.text.includes("data-face-check-notice") && !agreedPage.text.includes("data-face-check-agree"));
      // A try that failed, then a pass, then the failed try's result asked for once more (a request that came twice).
      answer({ similarity: 0 });
      const failedTry = await F.startFaceCheck({ userId: mia.id, callId: second.id, agreed: true, shown: noticeNow, now: new Date() }, pretended);
      const failedOnce = await F.finishFaceCheck({ userId: mia.id, callId: second.id, ...failedTry, now: new Date() }, pretended);
      answer({});
      const passedThen = await oneCheck(mia, second.id);
      const askedAgain = await F.finishFaceCheck({ userId: mia.id, callId: second.id, ...failedTry, now: new Date() }, pretended);
      check("a failed try asked for again after she has passed says how things stand now, and changes nothing: the call is not cancelled, and no line is added", failedOnce.outcome === "failed" && failedOnce.triesLeft === 2 && passedThen.outcome === "passed" && askedAgain.outcome === "passed" && (await callOf(second.id)).cancelledAt === null && (await linesOf(mia.id, second.id)).map((l) => l.outcome).join(",") === "failed,passed", JSON.stringify(askedAgain));
      check("that pass closed the second report too", (await db.select().from(schema.reports).where(eq(schema.reports.id, report.id)))[0].passedCheck === "face");
      await retire(second.id);
      // The parts below need a report that is open.
      report = await reportAbout(mia, "1c");
    }

    // ------------------------------------------------------------------------------------------------------------
    console.log("\n5. Three fails: no entry, one email to staff, nobody paused; a call that has not started is cancelled at no charge");
    {
      /** A call of $40.00 that starts in two minutes, with a real hold in Stripe's test area. */
      const heldCall = async (customer: { id: string; name: string; email: string }) => {
        const call = await newCall(mia.id, customer.id, 2, 2000);
        const payOf = async () => (await db.select().from(schema.payments).where(eq(schema.payments.callId, call.id)))[0];
        await startHold({ payment: await payOf(), call, customer, now: new Date() });
        await stripe().paymentIntents.confirm((await payOf()).stripePaymentIntentId!, { payment_method: "pm_card_visa", return_url: "https://example.com/return" });
        await syncHold((await payOf()).id, new Date());
        return { call, payOf, intent: async () => stripe().paymentIntents.retrieve((await payOf()).stripePaymentIntentId!) };
      };
      const { call: paid, payOf, intent } = await heldCall(await silentPerson("payer"));
      // (The call was booked: its booking is there before anything is cancelled.)
      await db.insert(schema.bookings).values({ hostId: mia.id, customerId: paid.customerId, startsAt: paid.startsAt, endsAt: paid.endsAt, lengthMinutes: 30, breakMinutes: 0, pricePer15Cents: 2000, totalCents: 4000, freeCancelMinutes: 0, stage: "accepted", requestKey: randomUUID(), requestedAt: now, decidedAt: now, callId: paid.id });
      check("the customer's $40.00 is on hold, and the host is asked for a face check", (await payOf()).status === "held" && (await intent()).amount_capturable === 4000 && (await enterWeb(paid.id, mia)).status === 403);

      const fetched = asked.idPictures.length;
      answer({ confidence: 62 });
      check("before a first try her page shows no count of tries", !words((await asBrowser(faceCheckPage(paid.id), { jar: mia.web })).text).includes("tries left"));
      const first = await oneCheck(mia, paid.id);
      check("once a try is used, her page says how many are left", words((await asBrowser(faceCheckPage(paid.id), { jar: mia.web })).text).includes("2 of 3 tries left for this call"));
      check("not a live person (Amazon is 62 sure, the mark is 90): failed, 2 tries left, and no picture is fetched from Stripe", first.outcome === "failed" && first.triesLeft === 2 && asked.idPictures.length === fetched, JSON.stringify(first));
      answer({ similarity: 0 });
      const second = await oneCheck(mia, paid.id);
      check("a live person, but not the face of the ID picture: failed, 1 try left", second.outcome === "failed" && second.triesLeft === 1 && asked.idPictures.length === fetched + 1, JSON.stringify(second));
      check("no email to staff yet, and the call stands", (await staffEmails("Face check not passed", paid.id)).length === 0 && (await callOf(paid.id)).cancelledAt === null);
      answer({ similarity: 89.9 });
      const lastTry = await F.startFaceCheck({ userId: mia.id, callId: paid.id, agreed: true, shown: noticeNow, now: new Date() }, pretended);
      const third = await F.finishFaceCheck({ userId: mia.id, callId: paid.id, ...lastTry, now: new Date() }, pretended);
      check("just under the mark: failed, no try left", third.outcome === "failed" && third.triesLeft === 0);
      const sameAgain = await F.finishFaceCheck({ userId: mia.id, callId: paid.id, ...lastTry, now: new Date() }, pretended);
      check("a try is counted once: its result asked for again is the same answer, and still three lines", sameAgain.outcome === "failed" && sameAgain.triesLeft === 0 && (await linesOf(mia.id, paid.id)).map((l) => l.outcome).join(",") === "failed,failed,failed");
      check("the state says so, and a fourth check cannot be started", (await F.faceCheckState(mia.id, paid.id)).kind === "no_tries" && (await refused(F.startFaceCheck({ userId: mia.id, callId: paid.id, agreed: true, shown: noticeNow, now: new Date() }, pretended))) === FACE_WORDS.noTries(SUPPORT_EMAIL));
      const mails = await staffEmails("Face check not passed", paid.id);
      check("staff get one email each, once: who, which call, nothing paused", mails.length === adminCount && mails.some((mail) => mail.to === admin.email && mail.body.includes(`did not pass the face check ${FACE_TRIES} times`) && mail.body.includes(`R-${report.reference}`) && mail.body.includes("Nothing was paused")), `${mails.length} of ${adminCount}`);

      const cancelled = await callOf(paid.id);
      const let_go = await payOf();
      check("the call had not started: Connect cancelled it at once, at no charge", cancelled.cancelledAt !== null && cancelled.cancelledBy === "admin" && cancelled.cancelledLate === false, `${cancelled.cancelledBy} ${cancelled.cancelledLate}`);
      check("the customer's hold is let go then and there, at Stripe too: no way is left to charge him for this call", let_go.status === "closed_uncharged" && (let_go.chargedCents ?? 0) === 0 && (await intent()).status === "canceled" && (await intent()).amount_received === 0, `${let_go.status} ${(await intent()).status}`);
      const web = await enterWeb(paid.id, mia);
      const app = await enterApp(paid.id, mia);
      check("she cannot enter it, asked directly on either address", web.status === 409 && (app.json as Refusal | null)?.error?.code === "not_valid" && !gotPass(web) && !gotPass(app), `${web.status} ${app.status}`);
      check("her page says why: three tries, and that the customer is not charged", words((await asBrowser(faceCheckPage(paid.id), { jar: mia.web })).text).includes(FACE_WORDS.noTries(SUPPORT_EMAIL)));
      const [account] = await db.select().from(schema.user).where(eq(schema.user.id, mia.id));
      check("no automatic pause, and the report stays open", account.pausedAt === null && (await db.select().from(schema.reports).where(eq(schema.reports.id, report.id)))[0].status === "open");

      // plans/179, part 2, B: that call was booked, so it counts as a missed call (plans/99). A call a customer cancelled still says nothing.
      // (The helper writes this down once it has closed the room.)
      await db.update(schema.calls).set({ closedAt: new Date() }).where(eq(schema.calls.id, paid.id));
      const { runMissedCalls } = await import("../src/lib/missed-calls/missed-calls");
      await runMissedCalls(new Date(), { hostIds: [mia.id] });
      const [hostNow] = await db.select().from(schema.hostProfiles).where(eq(schema.hostProfiles.userId, mia.id));
      const judged = await callOf(paid.id);
      const byCustomer = await callOf(free.id);
      check("the booked call Connect cancelled after her last failed try counts as a missed call: one in a row, and nothing is paused", judged.hostMissed === true && hostNow.missedInARow === 1 && hostNow.callsPausedAt === null, `${judged.hostMissed} ${hostNow.missedInARow} ${judged.missCheckedAt?.toISOString()}`);
      check("a call the customer cancelled still says nothing about her", byCustomer.missCheckedAt !== null && byCustomer.hostMissed === null, `${byCustomer.hostMissed}`);
      const [released] = await db.select().from(schema.bookings).where(eq(schema.bookings.callId, paid.id));
      check("the reason is written on the booking when the call is cancelled", released.stage === "cancelled" && released.endedReason === KEPT_OUT_BY_FACE_CHECK, `${released.stage} ${released.endedReason}`);
      // A booked call Connect cancelled for another reason says nothing, whatever her tries for it were.
      const otherWay = await newCall(mia.id, (await silentPerson("c5x")).id, 3, 2000);
      await db.insert(schema.bookings).values({ hostId: mia.id, customerId: otherWay.customerId, startsAt: otherWay.startsAt, endsAt: otherWay.endsAt, lengthMinutes: 30, breakMinutes: 0, pricePer15Cents: 2000, totalCents: 4000, freeCancelMinutes: 0, stage: "cancelled", endedReason: "cancelled by Connect", requestKey: randomUUID(), requestedAt: now, decidedAt: now, callId: otherWay.id });
      await db.insert(schema.faceChecks).values(Array.from({ length: FACE_TRIES }, () => ({ userId: mia.id, callId: otherWay.id, outcome: "failed" })));
      await db.update(schema.calls).set({ cancelledAt: new Date(), cancelledBy: "admin", closedAt: new Date() }).where(eq(schema.calls.id, otherWay.id));
      await runMissedCalls(new Date(), { hostIds: [mia.id] });
      const notHers = await callOf(otherWay.id);
      check("a booked call Connect cancelled for another reason does not count, also with three failed tries on it", notHers.missCheckedAt !== null && notHers.hostMissed === null && (await db.select().from(schema.hostProfiles).where(eq(schema.hostProfiles.userId, mia.id)))[0].missedInARow === 1, `${notHers.hostMissed}`);

      // The last failed try stands for that call: a pass at the door of another call does not open it again (decision 7).
      const pat = await newHost("pat", "US");
      const patReport = await reportAbout(pat, "5p");
      const shut = await newCall(pat.id, (await silentPerson("c5pa")).id, 1);
      const open = await newCall(pat.id, (await silentPerson("c5pb")).id, 1);
      answer({ similarity: 12 });
      for (let i = 0; i < FACE_TRIES; i++) await oneCheck(pat, shut.id);
      answer({});
      const passOther = await oneCheck(pat, open.id);
      check("after three failed tries for one call, a pass for another call closes the report and does not open the first call to her", passOther.outcome === "passed" && (await db.select().from(schema.reports).where(eq(schema.reports.id, patReport.id)))[0].status === "closed" && (await F.faceCheckState(pat.id, shut.id)).kind === "no_tries" && (await F.faceCheckState(pat.id, open.id)).kind === "not_needed");
      await retire(shut.id);
      await retire(open.id);

      // A call that has already started when she fails for the third time: it cannot be cancelled any more.
      const payer2 = await newPerson("payer2");
      const { call: late, payOf: latePay, intent: lateIntent } = await heldCall(payer2);
      const back = (column: SQLWrapper, seconds: number) => sql`${column} + make_interval(secs => ${seconds}::double precision)`;
      await db.update(schema.calls).set({ startsAt: back(schema.calls.startsAt, -180), endsAt: back(schema.calls.endsAt, -180) }).where(eq(schema.calls.id, late.id));
      await db.update(schema.payments).set({ coversFrom: back(schema.payments.coversFrom, -180), coversUntil: back(schema.payments.coversUntil, -180) }).where(eq(schema.payments.callId, late.id));
      answer({ similarity: 12 });
      for (let i = 0; i < FACE_TRIES; i++) await oneCheck(mia, late.id);
      const web2 = await enterWeb(late.id, mia);
      const app2 = (await enterApp(late.id, mia)).json as Refusal | null;
      // No button that leads nowhere: the website is not sent the reason that shows its link, nor the app the page to open.
      const noWayShown = (web2.json as { why?: string } | null)?.why === undefined && app2?.error?.message === FACE_WORDS.noTries(SUPPORT_EMAIL) && app2.error.page === undefined;
      check("a call that has started is not cancelled: she is kept out of it, in the sentence that says the customer is not charged", (await callOf(late.id)).cancelledAt === null && web2.status === 403 && (web2.json as { error?: string } | null)?.error === FACE_WORDS.noTries(SUPPORT_EMAIL) && noWayShown && (await asBrowser(faceCheckPage(late.id), { jar: mia.web })).text.includes('data-face-check="no-tries"'), String(web2.status));
      check("its customer can enter all the same", gotPass(await enterApp(late.id, payer2)));
      // The call goes by without her: he was in the room alone. It is moved into the past, and the helper runs by the real clock.
      const seconds = Math.floor((Date.now() - DAY - 5 * MIN) / 1000) - Math.floor((await callOf(late.id)).startsAt.getTime() / 1000);
      await db.update(schema.calls).set({ startsAt: back(schema.calls.startsAt, seconds), endsAt: back(schema.calls.endsAt, seconds) }).where(eq(schema.calls.id, late.id));
      await db.update(schema.payments).set({ coversFrom: back(schema.payments.coversFrom, seconds), coversUntil: back(schema.payments.coversUntil, seconds) }).where(eq(schema.payments.callId, late.id));
      await attend(await callOf(late.id), [["customer", 0, 1800]]);
      await settleFinishedCalls(new Date());
      const after = await latePay();
      check("he is charged nothing, as when a host does not come: the helper lets the hold go, at Stripe too", after.status === "closed_uncharged" && (after.chargedCents ?? 0) === 0 && (await lateIntent()).status === "canceled" && (await lateIntent()).amount_received === 0, `${after.status} ${after.chargedCents}`);
      answer({});
    }

    // ------------------------------------------------------------------------------------------------------------
    console.log("\n6. A host in the EU or the UK may say no; a host elsewhere may not");
    {
      const lena = await newHost("lena", "DE");
      const lenaReport = await reportAbout(lena, "2");
      const call = await newCall(lena.id, (await silentPerson("c6")).id, 1);
      const page = await asBrowser(faceCheckPage(call.id), { jar: lena.web });
      check("a host based in Germany is shown the box, and a button to enter without the face check", page.text.includes("data-face-check-agree") && page.text.includes("data-face-check-decline") && words(page.text).includes(FACE_WORDS.noByEye));
      check("before she chooses she is asked, like everyone", (await enterWeb(call.id, lena)).status === 403);
      const sessionsBefore = asked.sessions;
      await F.enterWithoutFaceCheck({ userId: lena.id, callId: call.id, now: new Date() });
      const lenaLines = await linesOf(lena.id, call.id);
      check('she says no: one line "by eye", no agreement, and Amazon is not asked', lenaLines.map((l) => l.outcome).join(",") === "by_eye" && (await consentOf(lena.id)).length === 0 && asked.sessions === sessionsBefore, String(asked.sessions));
      const mails = await staffEmails("Please compare by eye", call.id);
      check("staff get an email to compare by eye instead, once, with the reason", mails.length === adminCount && mails[0].body.includes("the host did not agree to it") && mails[0].body.includes(`R-${lenaReport.reference}`), String(mails.length));
      check("she may enter that call", gotPass(await enterWeb(call.id, lena)) && gotPass(await enterApp(call.id, lena)));
      await F.enterWithoutFaceCheck({ userId: lena.id, callId: call.id, now: new Date() });
      check("pressing again writes nothing more", (await linesOf(lena.id, call.id)).length === 1 && (await staffEmails("Please compare by eye", call.id)).length === adminCount);
      await retire(call.id);
      const next6 = await newCall(lena.id, (await silentPerson("c6b")).id, 1);
      check("at her next call she is asked again", (await enterWeb(next6.id, lena)).status === 403);
      await retire(next6.id);

      // The founder's rule is "EU and UK": the 27 member states and the United Kingdom, and no other country.
      const { BY_EYE_COUNTRIES, mayDeclineFaceCheck } = await import("../src/lib/safety/face-words");
      check("the United Kingdom, Ireland and France may say no; the United States, Canada, Switzerland, Norway, Iceland and Liechtenstein may not", BY_EYE_COUNTRIES.length === 28 && ["GB", "IE", "FR"].every(mayDeclineFaceCheck) && !["US", "CA", "CH", "NO", "IS", "LI", ""].some(mayDeclineFaceCheck));
      const usCall = await newCall(mia.id, (await silentPerson("c6c")).id, 1);
      check("a host in the United States cannot enter without it, also when the server is asked directly: nothing is written", (await refused(F.enterWithoutFaceCheck({ userId: mia.id, callId: usCall.id, now: new Date() }))) === FACE_WORDS.noElsewhere && (await linesOf(mia.id, usCall.id)).length === 0 && (await enterWeb(usCall.id, mia)).status === 403);

      // ----------------------------------------------------------------------------------------------------------
      console.log("\n7. Stripe will not hand out the ID picture: the check cannot be made, and that does not let her in");
      answer({ hasIdPicture: false });
      const gone = await refused(oneCheck(mia, usCall.id));
      const noPicture = await staffEmails("Face check cannot be made", usCall.id);
      check("she is told that it cannot be made, no line is written and no try is counted", gone === FACE_WORDS.noIdPicture(SUPPORT_EMAIL) && (await linesOf(mia.id, usCall.id)).length === 0 && JSON.stringify(await F.faceCheckState(mia.id, usCall.id)) === JSON.stringify({ kind: "needed", triesLeft: FACE_TRIES }), gone);
      check("she is still kept out, and staff are told why, once; she is not sent to a new ID check", (await enterWeb(usCall.id, mia)).status === 403 && noPicture.length === adminCount && noPicture[0].body.includes("could not be fetched from Stripe") && (await db.select().from(schema.hostProfiles).where(eq(schema.hostProfiles.userId, mia.id)))[0].newIdAskedAt === null, String(noPicture.length));
      answer({ similarity: null });
      check("a picture Amazon cannot read is the same: not a failed try, and no way in", (await refused(oneCheck(mia, usCall.id))) === FACE_WORDS.noIdPicture(SUPPORT_EMAIL) && (await linesOf(mia.id, usCall.id)).length === 0 && (await staffEmails("Face check cannot be made", usCall.id)).length === adminCount && (await enterWeb(usCall.id, mia)).status === 403);
      answer({});
      await retire(usCall.id);
    }

    // ------------------------------------------------------------------------------------------------------------
    console.log("\n7b. Stripe no longer has the ID picture: the ID check again, which stands for the face check");
    {
      // (This run's people have signed in many times: the attempt limit is emptied so that two more can.)
      await db.delete(schema.rateLimit);
      const I = await import("../src/lib/safety/identity");
      const { passedIdNote } = await import("../src/lib/safety/stand-in-words");
      const marksOf = async (hostId: string) => (await db.select({ askedAt: schema.hostProfiles.newIdAskedAt, byEyeAt: schema.hostProfiles.newIdByEyeAt }).from(schema.hostProfiles).where(eq(schema.hostProfiles.userId, hostId)))[0];
      const reportOf = async (id: string) => (await db.select().from(schema.reports).where(eq(schema.reports.id, id)))[0];
      const idPage = (person: Person, next?: string) => asBrowser(next ? `/identity?next=${encodeURIComponent(next)}` : "/identity", { jar: person.web });
      /** A new ID check that Stripe passed, with the mark of the ID it showed: the step the app runs when it reads the result. */
      const passNewId = async (host: Person, tag: string, mark: string) => {
        const [started] = await db.insert(schema.identityChecks).values({ userId: host.id, stripeSessionId: `vs_face${RUN}${tag}`, status: "started" }).returning();
        return { saved: await I.saveAdultResult(host.id, started.id, { status: "verified", adult: true, verifiedName: host.name, checkedAt: new Date() }, mark), stripeSessionId: started.stripeSessionId, id: started.id };
      };

      // ---- Found out at the door of her next call; the new check shows the same ID.
      const nia = await newHost("nia", "US", `fcmark-${RUN}-nia`);
      const niaReport = await reportAbout(nia, "7a");
      const call = await newCall(nia.id, (await silentPerson("c7a")).id, 1);
      check("Stripe still had her picture when the report opened: she is asked for a face check, and her email says so", (await F.faceCheckState(nia.id, call.id)).kind === "needed" && (await marksOf(nia.id)).askedAt === null);
      // Stripe is asked outside the step that asks her: a finding about a picture that is no longer her newest asks nothing.
      const { askForNewId } = await import("../src/lib/safety/new-id");
      await db.transaction((tx) => askForNewId(tx, nia.id, new Date(), randomUUID()));
      check("a finding that Stripe lost a picture which is no longer her newest asks nothing of her", (await marksOf(nia.id)).askedAt === null);
      answer({ gone: true });
      const staffBefore = (await staffEmails("Face check cannot be made", call.id)).length;
      const told = await refused(oneCheck(nia, call.id));
      check("at her check Stripe says the picture is gone: she is told to do the identity check again, no try is counted, and staff are not emailed", told === FACE_WORDS.newIdNeeded && (await linesOf(nia.id, call.id)).length === 0 && (await staffEmails("Face check cannot be made", call.id)).length === staffBefore && (await marksOf(nia.id)).askedAt !== null, told);
      answer({});
      const web = await enterWeb(call.id, nia);
      const app = (await enterApp(call.id, nia)).json as Refusal | null;
      check("she is kept out of the call, on both addresses, with the way to the check's page", JSON.stringify(await F.faceCheckState(nia.id, call.id)) === JSON.stringify({ kind: "new_id" }) && web.status === 403 && (web.json as { error?: string; why?: string } | null)?.error === FACE_WORDS.newIdNeeded && (web.json as { why?: string } | null)?.why === "face_check" && app?.error?.message === FACE_WORDS.newIdNeeded && app.error.page === faceCheckPage(call.id), `${web.status} ${web.text.slice(0, 100)}`);
      const page = await asBrowser(faceCheckPage(call.id), { jar: nia.web });
      check("the check's page says so and leads to the identity check, with the way back to this page; it shows no notice to tick", page.status === 200 && page.text.includes('data-face-check="new-id"') && words(page.text).includes(FACE_WORDS.newIdNeeded) && page.text.includes(`/identity?next=${encodeURIComponent(faceCheckPage(call.id))}`) && !page.text.includes("data-face-check-agree"), String(page.status));
      check("no face check can be started meanwhile, and Amazon is not asked", (await refused(F.startFaceCheck({ userId: nia.id, callId: call.id, agreed: true, shown: noticeNow, now: new Date() }, pretended))) === FACE_WORDS.newIdNeeded);
      const idBefore = await idPage(nia, faceCheckPage(call.id));
      const pageState = await I.idPageState(nia.id);
      check("her identity page shows the check again, with three tries of its own; everywhere else she still counts as a host with a confirmed ID", idBefore.status === 200 && idBefore.text.includes("data-id-what") && !idBefore.text.includes("data-id-tries") && pageState.passed === false && pageState.triesLeft === I.IDENTITY_TRIES && (await I.identityState(nia.id)).passed === true, `${idBefore.status} ${JSON.stringify(pageState)}`);
      // A host nobody asked cannot start a second check.
      const startRefused = await I.startNumberedCheck({ id: mia.id, email: mia.email }, () => `${BASE}/identity/return`, "check").then(() => "started", (error: Error) => error.message);
      check("a host who passed and is not asked cannot start another ID check", startRefused === (await import("../src/lib/safety/identity-words")).ID_CHECK_REFUSALS.passedAlready, startRefused);
      // A try that did not go through: one of HER three tries for this new check is used.
      await db.insert(schema.identityChecks).values({ userId: nia.id, stripeSessionId: `vs_face${RUN}niafail`, status: "failed" });
      check("a new check that fails uses one of its three tries; she is still asked", (await I.idPageState(nia.id)).triesLeft === I.IDENTITY_TRIES - 1 && (await F.faceCheckState(nia.id, call.id)).kind === "new_id");
      // A check she began BEFORE she was asked is no new proof, also with the same ID.
      const [begunBefore] = await db.insert(schema.identityChecks).values({ userId: nia.id, stripeSessionId: `vs_face${RUN}niaold`, status: "started", createdAt: new Date((await marksOf(nia.id)).askedAt!.getTime() - 60_000) }).returning();
      const oldSaved = await I.saveAdultResult(nia.id, begunBefore.id, { status: "verified", adult: true, verifiedName: nia.name, checkedAt: new Date() }, `fcmark-${RUN}-nia`);
      check("a check she began before she was asked does not close the report, also with the same ID: she is still asked", oldSaved === "passed" && (await reportOf(niaReport.id)).status === "open" && (await marksOf(nia.id)).askedAt !== null && (await F.faceCheckState(nia.id, call.id)).kind === "new_id", `${oldSaved}`);
      const same = await passNewId(nia, "nianew", `fcmark-${RUN}-nia`);
      const closed = await reportOf(niaReport.id);
      check("the new check passes with the same ID: the report closes by itself, with its reason", same.saved === "passed" && closed.status === "closed" && closed.passedCheck === "id" && closed.adminNote === passedIdNote(`Host nia ${RUN}`, closed.closedAt!) && /passed a new ID check on \d{1,2} \w+ \d{4}\.$/.test(closed.adminNote ?? ""), `${same.saved} ${closed.status} ${closed.adminNote}`);
      const after = await marksOf(nia.id);
      check("nothing is asked of her any more: she enters, with no face check and no line, and her identity page says she passed", after.askedAt === null && after.byEyeAt === null && (await F.faceCheckState(nia.id, call.id)).kind === "not_needed" && gotPass(await enterWeb(call.id, nia)) && (await linesOf(nia.id, call.id)).length === 0 && (await I.idPageState(nia.id)).passed === true);
      check("staff got no email about any of it", (await db.select().from(schema.emailOutbox).where(like(schema.emailOutbox.dedupeKey, `new-id-by-eye:check:${same.id}:%`))).length === 0);
      const [claim] = await db.select().from(schema.idClaims).where(eq(schema.idClaims.mark, `fcmark-${RUN}-nia`));
      check("her ID stays linked to her account, once", claim?.userId === nia.id);
      // Another check of hers that was still open finishes afterwards, with another ID: it never becomes the picture by itself.
      const stray = await passNewId(nia, "niastray", `fcmark-${RUN}-nia-other`);
      const strayMarks = await marksOf(nia.id);
      check("a further check that passes with another ID, after the report closed, waits for staff's eye; with no report open nobody is emailed and she enters", stray.saved === "passed" && strayMarks.byEyeAt !== null && strayMarks.askedAt === null && (await db.select().from(schema.emailOutbox).where(like(schema.emailOutbox.dedupeKey, `new-id-by-eye:check:${stray.id}:%`))).length === 0 && (await F.faceCheckState(nia.id, call.id)).kind === "not_needed");
      const niaAgain = await reportAbout(nia, "7d");
      const niaNext = await newCall(nia.id, (await silentPerson("c7d")).id, 1);
      const withReport = await db.select().from(schema.emailOutbox).where(like(schema.emailOutbox.dedupeKey, `new-id-by-eye:report:${niaAgain.id}:%`));
      check("a new report then: she cannot enter until staff have compared, and staff are emailed with that report", (await F.faceCheckState(nia.id, niaNext.id)).kind === "by_eye_waits" && withReport.length === adminCount && (await enterWeb(niaNext.id, nia)).status === 403, `${withReport.length}`);
      await R.comparedByEye({ reportId: niaAgain.id, adminId: admin.id, seenNewId: strayMarks.byEyeAt!.toISOString() });
      check("staff compared: the report is closed and she enters", (await reportOf(niaAgain.id)).status === "closed" && (await marksOf(nia.id)).byEyeAt === null && gotPass(await enterWeb(niaNext.id, nia)));
      await retire(niaNext.id);
      await retire(call.id);

      // ---- Found out when the report is saved; the new check shows another ID.
      const ola = await newHost("ola", "US", `fcmark-${RUN}-ola`);
      answer({ gone: true });
      const olaReport = await reportAbout(ola, "7b");
      answer({});
      const olaMail = await db.select().from(schema.emailOutbox).where(and(eq(schema.emailOutbox.to, ola.email), eq(schema.emailOutbox.subject, FACE_WORDS.hostSubject)));
      check("Stripe has no picture when the report opens: she is asked at once, and her one email says to do the identity check again before her next call", (await marksOf(ola.id)).askedAt !== null && olaMail.length === 1 && olaMail[0].body.includes("Please do the identity check again before your next call") && olaMail[0].body.includes("/identity") && !olaMail[0].body.includes("face-check-notice"), `${olaMail.length}`);
      const olaCall = await newCall(ola.id, (await silentPerson("c7b")).id, 1);
      check("at her next call she is sent to the identity check", (await F.faceCheckState(ola.id, olaCall.id)).kind === "new_id" && (await enterWeb(olaCall.id, ola)).status === 403);
      const picturesBefore = asked.idPictures.length;
      const other = await passNewId(ola, "olanew", `fcmark-${RUN}-ola-renewed`);
      const waits = await marksOf(ola.id);
      const staffMail = await db.select().from(schema.emailOutbox).where(like(schema.emailOutbox.dedupeKey, `new-id-by-eye:check:${other.id}:%`));
      check("the new check passes as an ID check, but with another ID: the report stays open, and staff get one email each to compare by eye", other.saved === "passed" && (await reportOf(olaReport.id)).status === "open" && waits.askedAt === null && waits.byEyeAt !== null && staffMail.length === adminCount && staffMail[0].subject.includes("did the ID check again with another ID"), `${other.saved} ${staffMail.length}`);
      const olaWeb = await enterWeb(olaCall.id, ola);
      const olaApp = (await enterApp(olaCall.id, ola)).json as Refusal | null;
      check("until staff have compared she cannot enter, and is shown no button that leads nowhere", JSON.stringify(await F.faceCheckState(ola.id, olaCall.id)) === JSON.stringify({ kind: "by_eye_waits" }) && olaWeb.status === 403 && (olaWeb.json as { error?: string } | null)?.error === FACE_WORDS.byEyeWaits(SUPPORT_EMAIL) && (olaWeb.json as { why?: string } | null)?.why === undefined && olaApp?.error?.message === FACE_WORDS.byEyeWaits(SUPPORT_EMAIL) && olaApp.error.page === undefined && (await asBrowser(faceCheckPage(olaCall.id), { jar: ola.web })).text.includes('data-face-check="by-eye-waits"'), `${olaWeb.status} ${olaWeb.text.slice(0, 100)}`);
      check("no face check is made with the new picture meanwhile: starting one is refused, and Stripe is not asked for it", (await refused(F.startFaceCheck({ userId: ola.id, callId: olaCall.id, agreed: true, shown: noticeNow, now: new Date() }, pretended))) === FACE_WORDS.byEyeWaits(SUPPORT_EMAIL) && asked.idPictures.length === picturesBefore);
      // The press counts for the new ID check staff's page showed.
      const stalePress = await R.comparedByEye({ reportId: olaReport.id, adminId: admin.id }).then(() => "not refused", (error: Error) => error.message);
      check("a press from a page that did not show her new ID check is refused, and nothing changes", stalePress === "The host has done another ID check since this page was opened. Compare again, then press." && (await reportOf(olaReport.id)).status === "open" && (await marksOf(ola.id)).byEyeAt !== null, `${stalePress}`);
      await R.comparedByEye({ reportId: olaReport.id, adminId: admin.id, seenNewId: waits.byEyeAt!.toISOString() });
      const cleared = await marksOf(ola.id);
      check("staff press \"I compared: it is her\": the report closes, and she enters", (await reportOf(olaReport.id)).status === "closed" && (await reportOf(olaReport.id)).passedCheck === null && cleared.askedAt === null && cleared.byEyeAt === null && gotPass(await enterWeb(olaCall.id, ola)));
      await retire(olaCall.id);
      // A later report: a face check again, and now with the picture of the new ID check.
      await reportAbout(ola, "7c");
      const olaNext = await newCall(ola.id, (await silentPerson("c7c")).id, 1);
      const olaPass = await oneCheck(ola, olaNext.id);
      check("from then on a face check compares with the picture of her new ID check", olaPass.outcome === "passed" && asked.idPictures[asked.idPictures.length - 1] === other.stripeSessionId, asked.idPictures[asked.idPictures.length - 1]);
      await retire(olaNext.id);
    }

    // ------------------------------------------------------------------------------------------------------------
    console.log("\n7c. On hold after a second customer: nothing she has is touched, and a face check from her own pages lifts it");
    {
      await db.delete(schema.rateLimit);
      const H = await import("../src/lib/safety/hold");
      const I = await import("../src/lib/safety/identity");
      const { offerOf } = await import("../src/lib/booking/bookings");
      const { setAvailableNow } = await import("../src/lib/booking/now");
      const { HOLD_CHECK_PAGE, NO_CALL } = await import("../src/lib/safety/face-words");
      const { FACE_CHECK_TERMS } = await import("../src/lib/safety/face-sentences");
      const holdLines = (id: string) => db.select().from(schema.faceChecks).where(and(eq(schema.faceChecks.userId, id), isNull(schema.faceChecks.callId))).orderBy(schema.faceChecks.createdAt);
      const openReports = (id: string) => db.select().from(schema.reports).where(and(eq(schema.reports.reportedId, id), eq(schema.reports.status, "open")));
      const pausedAt = async (id: string) => (await db.select().from(schema.user).where(eq(schema.user.id, id)))[0].pausedAt;
      const holdStaffMails = (id: string, kind: string) => db.select().from(schema.emailOutbox).where(like(schema.emailOutbox.dedupeKey, `face-check:hold:${kind}:${id}:%`));
      const hostMails = (email: string) => db.select().from(schema.emailOutbox).where(and(eq(schema.emailOutbox.to, email), eq(schema.emailOutbox.subject, FACE_WORDS.holdSubject)));
      /** Hours people can book, so that "can she be booked" has an answer. */
      const withHours = async (id: string) => {
        await db.insert(schema.hostCalendars).values({ userId: id, timeZone: "America/Chicago", lengths: "15,30", noticeHours: 24, horizonWeeks: 2, breakMinutes: 5 });
        await db.insert(schema.weeklyHours).values([1, 2, 3, 4, 5, 6, 7].map((weekday) => ({ hostId: id, weekday, startMinute: 0, endMinute: 1440 })));
      };
      const tryOn = (id: string) => setAvailableNow({ hostId: id, on: true, now: new Date() }).then(() => "on", (error: Error) => error.message);

      // ---- Two customers: on hold, and nothing she has is touched.
      const hana = await newHost("hana", "US");
      await withHours(hana.id);
      const booked = await newCall(hana.id, (await silentPerson("c7h")).id, 3 * 24 * 60, 2000);
      check("before any report she can be booked", (await offerOf(hana.id)) !== null);
      await reportAbout(hana, "7h1", 2000);
      check("one customer's report: no hold, and she can still be booked", !(await H.isOnHold(db, hana.id)) && (await offerOf(hana.id)) !== null);
      // (She is "Available now" when the second report comes: written straight onto her calendar.)
      await db.update(schema.hostCalendars).set({ availableUntil: new Date(Date.now() + 365 * 86_400_000), availableSeenAt: new Date(), availablePeriod: randomUUID() }).where(eq(schema.hostCalendars.userId, hana.id));
      await reportAbout(hana, "7h2", 2000);
      const [after] = await db.select().from(schema.hostCalendars).where(eq(schema.hostCalendars.userId, hana.id));
      check("the hold switches her \"Available now\" off in the same step", after.availableUntil === null && after.availablePeriod === null && after.availableSeenAt === null);
      check("a second customer: she is on hold. Nobody can book her, and she cannot switch \"Available now\" on", (await H.isOnHold(db, hana.id)) && (await offerOf(hana.id)) === null && (await tryOn(hana.id)) === "You are not taking calls at the moment, so you cannot be available now.", await tryOn(hana.id));
      check("nothing she has is touched: her account is not paused, and her booked call stays", (await pausedAt(hana.id)) === null && (await callOf(booked.id)).cancelledAt === null);
      const told = await hostMails(hana.email);
      // (One email for each report, never two: the first report's "A face check before your next call", and for the
      // second the hold's own, which took the place of that report's.)
      const allToHer = (await db.select().from(schema.emailOutbox).where(eq(schema.emailOutbox.to, hana.email))).map((mail) => mail.subject).filter((subject) => subject === FACE_WORDS.hostSubject || subject === FACE_WORDS.holdSubject);
      check("the second report sends her the hold's email in place of a second \"A face check before your next call\"", allToHer.sort().join("|") === [FACE_WORDS.hostSubject, FACE_WORDS.holdSubject].sort().join("|"), allToHer.join("|"));
      check("she gets one email, in general words, with the way to the check", told.length === 1 && told[0].body.includes("someone other than you took their calls") && told[0].body.includes(HOLD_CHECK_PAGE) && !/\b(2|two|second)\b/i.test(told[0].body), told[0]?.body.slice(0, 300));
      const [home, hosting] = [await asBrowser("/", { jar: hana.web }), await asBrowser("/host", { jar: hana.web })];
      check("her Home and Hosting pages show the box, with the button to the face check", [home, hosting].every((page) => page.status === 200 && page.text.includes("data-on-hold") && words(page.text).includes(FACE_WORDS.holdNotice) && page.text.includes(`href="${HOLD_CHECK_PAGE}"`)), `${home.status} ${hosting.status}`);
      type Box = { sentence?: string; button?: string; page?: string } | null | undefined;
      const appHome = ((await asApp("/api/app/home", { jar: hana.app })).json as { hosting?: { hold?: Box } } | null)?.hosting?.hold;
      const appHosting = ((await asApp("/api/app/hosting", { jar: hana.app })).json as { hold?: Box } | null)?.hold;
      check("the phone apps get the same box for their home and Hosting screens, with the website's page to open", [appHome, appHosting].every((box) => box?.sentence === FACE_WORDS.holdNotice && box.button === FACE_WORDS.button && box.page === HOLD_CHECK_PAGE), JSON.stringify([appHome, appHosting]).slice(0, 200));
      const miaHosting = await asBrowser("/host", { jar: mia.web });
      check("a host who is not on hold has no such box, and her check's page says that none is needed", !miaHosting.text.includes("data-on-hold") && words((await asBrowser(HOLD_CHECK_PAGE, { jar: mia.web })).text).includes(FACE_WORDS.holdNotNeeded));
      const page = await asBrowser(HOLD_CHECK_PAGE, { jar: hana.web });
      check("the check's page, with no call in its address, shows why, the notice to tick, and no way around it for a host in the United States", page.status === 200 && page.text.includes("data-face-check-agree") && words(page.text).includes(FACE_WORDS.whyHold) && !page.text.includes("data-face-check-decline"));
      check("she cannot say no, also when the server is asked directly", (await refused(F.enterWithoutFaceCheck({ userId: hana.id, callId: NO_CALL, now: new Date() }))) === FACE_CHECK_TERMS.noHoldElsewhere && (await holdLines(hana.id)).length === 0);

      // ---- Three tries in a day. Nothing is cancelled, and nobody is emailed about a failed try.
      answer({ similarity: 10 });
      const fails = [await oneCheck(hana, NO_CALL), await oneCheck(hana, NO_CALL), await oneCheck(hana, NO_CALL)];
      answer({});
      check("three failed tries: each is counted, and after the third no more can be started for now", fails.map((one) => (one.outcome === "failed" ? one.triesLeft : one.outcome)).join() === "2,1,0" && (await F.holdCheckState(hana.id)).kind === "no_tries" && (await refused(F.startFaceCheck({ userId: hana.id, callId: NO_CALL, agreed: true, shown: noticeNow, now: new Date() }, pretended))) === FACE_WORDS.holdNoTries(SUPPORT_EMAIL));
      check("she stays on hold, her booked call still stays, and staff are not emailed about failed tries", (await H.isOnHold(db, hana.id)) && (await callOf(booked.id)).cancelledAt === null && (await holdStaffMails(hana.id, "%")).length === 0);
      check("her page says so", (await asBrowser(HOLD_CHECK_PAGE, { jar: hana.web })).text.includes('data-face-check="no-tries"'));
      // A day later (the three lines are moved back by 25 hours, and the hold with them, so that they still count as its own).
      await db.update(schema.faceChecks).set({ createdAt: new Date(Date.now() - 25 * 60 * MIN) }).where(and(eq(schema.faceChecks.userId, hana.id), isNull(schema.faceChecks.callId)));
      await db.update(schema.hostProfiles).set({ onHoldAt: new Date(Date.now() - 26 * 60 * MIN) }).where(eq(schema.hostProfiles.userId, hana.id));
      const nextDay = await F.holdCheckState(hana.id);
      check("a day later she has three tries again", nextDay.kind === "needed" && nextDay.triesLeft === FACE_TRIES, JSON.stringify(nextDay));

      // ---- A pass lifts the hold and closes nothing: the door of her next call asks for the one check.
      const pass = await oneCheck(hana, NO_CALL);
      check("a pass lifts the hold: she can be booked again, and the reports stay open", pass.outcome === "passed" && !(await H.isOnHold(db, hana.id)) && (await offerOf(hana.id)) !== null && (await openReports(hana.id)).length === 2);
      check("the pass is one line with no call", (await holdLines(hana.id)).map((line) => line.outcome).join() === "failed,failed,failed,passed");
      const doorCall = await newCall(hana.id, (await silentPerson("c7h2")).id, 1);
      check("the door of her next call still asks for the one face check", (await F.faceCheckState(hana.id, doorCall.id)).kind === "needed" && (await enterWeb(doorCall.id, hana)).status === 403);
      const door = await oneCheck(hana, doorCall.id);
      check("that one pass closes both reports, and she enters", door.outcome === "passed" && (await openReports(hana.id)).length === 0 && gotPass(await enterWeb(doorCall.id, hana)));
      await retire(doorCall.id);
      await reportAbout(hana, "7h3", 2000);
      check("a customer who reports afterwards is a first one again: no hold", !(await H.isOnHold(db, hana.id)) && (await hostMails(hana.email)).length === 1);

      // ---- A host on hold who has a call: the one check at its door lifts the hold and closes the reports.
      const ivy = await newHost("ivy", "US");
      await reportAbout(ivy, "7i1", 2000);
      await reportAbout(ivy, "7i2", 2000);
      const ivyCall = await newCall(ivy.id, (await silentPerson("c7i")).id, 1);
      const held = await H.isOnHold(db, ivy.id);
      // While staff have the face check switched off, nobody can be asked for one: a hold is not in effect, and none is placed.
      await setSwitches({ faceCheckOff: true });
      const zoe = await silentHost("zoe");
      await reportAbout(zoe, "7z1", 2000);
      await reportAbout(zoe, "7z2", 2000);
      const whileOff = { ivy: await H.isOnHold(db, ivy.id), zoe: (await db.select().from(schema.hostProfiles).where(eq(schema.hostProfiles.userId, zoe.id)))[0].onHoldAt };
      await setSwitches({ faceCheckOff: false });
      check("while the face check is switched off a hold is not in effect and none is placed; switched on again, hers is back", held && !whileOff.ivy && whileOff.zoe === null && (await H.isOnHold(db, ivy.id)));
      const ivyPass = await oneCheck(ivy, ivyCall.id);
      check("on hold, with a call: the one check at its door lifts the hold and closes the reports", ivyPass.outcome === "passed" && !(await H.isOnHold(db, ivy.id)) && (await openReports(ivy.id)).length === 0 && gotPass(await enterWeb(ivyCall.id, ivy)));
      await retire(ivyCall.id);

      // ---- A host in the EU says no: a person compares, and the hold stays until then.
      const kat = await newHost("kat", "DE");
      await reportAbout(kat, "7k1", 2000);
      await reportAbout(kat, "7k2", 2000);
      const katPage = await asBrowser(HOLD_CHECK_PAGE, { jar: kat.web });
      check("a host in Germany on hold is offered \"I do not agree: compare by eye\"", katPage.text.includes("data-face-check-decline") && words(katPage.text).includes(FACE_CHECK_TERMS.compareByEye));
      await F.enterWithoutFaceCheck({ userId: kat.id, callId: NO_CALL, now: new Date() });
      await F.enterWithoutFaceCheck({ userId: kat.id, callId: NO_CALL, now: new Date() });
      check("she says no: one line \"by eye\" with no call, staff are emailed once, and the hold stays", (await holdLines(kat.id)).map((line) => line.outcome).join() === "by_eye" && (await holdStaffMails(kat.id, "declined")).length === adminCount && (await H.isOnHold(db, kat.id)) && (await F.holdCheckState(kat.id)).kind === "said_no");
      check("her page says that a person compares, and offers no check meanwhile", (await asBrowser(HOLD_CHECK_PAGE, { jar: kat.web })).text.includes('data-face-check="said-no"') && (await refused(F.startFaceCheck({ userId: kat.id, callId: NO_CALL, agreed: true, shown: noticeNow, now: new Date() }, pretended))) === FACE_WORDS.holdSaidNo(SUPPORT_EMAIL));
      // (Staff's page showed her two reports. A third comes in after the page was drawn, and before the press.)
      const shown = await openReports(kat.id);
      const seenAt = new Date(Math.max(...shown.map((one) => one.createdAt.getTime()))).toISOString();
      await pause(20);
      await reportAbout(kat, "7k3", 2000);
      await R.comparedByEye({ reportId: shown[0].id, adminId: admin.id, seenNewId: "", seenAt });
      const left = await openReports(kat.id);
      check("staff's \"I compared: it is her\" lifts the hold and closes both reports their page showed; one that came in since stays open", !(await H.isOnHold(db, kat.id)) && (await F.holdCheckState(kat.id)).kind === "not_needed" && left.length === 1 && !shown.some((one) => one.id === left[0].id), `${left.length}`);
      const written = await db.select().from(schema.adminActions).where(and(eq(schema.adminActions.targetUserId, kat.id), eq(schema.adminActions.action, "report closed")));
      check("each of the two closings is in staff's record", written.length === 2, `${written.length}`);

      // ---- On hold, and Stripe no longer has her ID picture: the ID check again lifts the hold and closes nothing.
      const lou = await newHost("lou", "US", `fcmark-${RUN}-lou`);
      await reportAbout(lou, "7l1", 2000);
      await reportAbout(lou, "7l2", 2000);
      answer({ gone: true });
      const louTold = await refused(oneCheck(lou, NO_CALL));
      answer({});
      check("the check finds the picture gone: she is told to do the identity check again, and no try is counted", louTold === FACE_WORDS.holdNewIdNeeded && (await holdLines(lou.id)).length === 0 && (await F.holdCheckState(lou.id)).kind === "new_id");
      const louPage = await asBrowser(HOLD_CHECK_PAGE, { jar: lou.web });
      check("her page leads to the identity check, with the way back to this page", louPage.text.includes('data-face-check="new-id"') && louPage.text.includes(`/identity?next=${encodeURIComponent(HOLD_CHECK_PAGE)}`));
      const [started] = await db.insert(schema.identityChecks).values({ userId: lou.id, stripeSessionId: `vs_face${RUN}lounew`, status: "started" }).returning();
      const saved = await I.saveAdultResult(lou.id, started.id, { status: "verified", adult: true, verifiedName: lou.name, checkedAt: new Date() }, `fcmark-${RUN}-lou`);
      const louCall = await newCall(lou.id, (await silentPerson("c7l")).id, 1);
      const louMarks = (await db.select().from(schema.hostProfiles).where(eq(schema.hostProfiles.userId, lou.id)))[0];
      check("the new check shows the same ID: the hold is lifted and no report closes; the door of her next call asks for the one face check", saved === "passed" && !(await H.isOnHold(db, lou.id)) && louMarks.newIdAskedAt === null && (await openReports(lou.id)).length === 2 && (await F.faceCheckState(lou.id, louCall.id)).kind === "needed");
      const louDoor = await oneCheck(lou, louCall.id);
      check("that check compares with the picture of the new ID check, and closes the reports", louDoor.outcome === "passed" && asked.idPictures[asked.idPictures.length - 1] === started.stripeSessionId && (await openReports(lou.id)).length === 0);
      await retire(louCall.id);
      await retire(booked.id);
    }

    // ------------------------------------------------------------------------------------------------------------
    console.log("\n8. The switch, the missing settings, and the closed report");
    {
      const call = await newCall(mia.id, (await silentPerson("c8")).id, 1);
      check("asked, as before", (await enterWeb(call.id, mia)).status === 403);
      const none = await switches();
      check("the switch is on unless staff turn it off", none.faceCheckOff === false);
      await setSwitches({ faceCheckOff: true });
      check("switched off: nobody is asked, and she enters", (await F.faceCheckState(mia.id, call.id)).kind === "not_needed" && gotPass(await enterWeb(call.id, mia)) && gotPass(await enterApp(call.id, mia)));
      const quiet = await silentHost("quiet");
      await reportAbout(quiet, "3");
      check("and a host whose report opens meanwhile is not sent the email about face checks", (await db.select().from(schema.emailOutbox).where(and(eq(schema.emailOutbox.to, quiet.email), eq(schema.emailOutbox.subject, FACE_WORDS.hostSubject)))).length === 0);
      await setSwitches({ faceCheckOff: false });
      check("switched on again: asked again", (await enterWeb(call.id, mia)).status === 403);

      // Staff's page has the switch.
      const staffJar: Jar = new Map();
      // (This run's people have signed in many times: the attempt limit is emptied so that the admin's login is not turned away.)
      await db.delete(schema.rateLimit);
      const signedIn = await asStaff("/api/auth/sign-in/email", staffJar, { email: "admin@test.local", password: passwordOf("admin@test.local") });
      await asStaff("/api/auth/two-factor/verify-totp", staffJar, { code: totpCode(adminSecret), trustDevice: false });
      if (signedIn.status !== 200) throw new Error(`Could not log in as the test admin: ${signedIn.status}`);
      const staffPage = await asStaff("/admin/settings", staffJar);
      check("staff's page has the switch, ticked, and says that the check is set up", staffPage.status === 200 && /name="faceCheck"[^>]*checked/.test(staffPage.text) && words(staffPage.text).includes("It is set up."), String(staffPage.status));

      // A setting is missing (in this script's own surroundings): that never opens the door.
      const quietCall = await newCall(quiet.id, (await silentPerson("c8b")).id, 1);
      for (const missing of ["FACE_CHECK_AWS_ACCESS_KEY_ID", "FACE_CHECK_AWS_OPT_OUT_ON"] as const) {
        // A try that began while everything was set, and is finished after the setting has gone.
        const begun = await F.startFaceCheck({ userId: mia.id, callId: call.id, agreed: true, shown: noticeNow, now: new Date() }, pretended);
        delete process.env[missing];
        const sessionsBefore = asked.sessions;
        const resultsBefore = asked.results;
        const picturesBefore = asked.idPictures.length;
        check(`a try begun before ${missing} went missing cannot be finished: nothing is asked of Amazon or Stripe, and nothing is counted`, (await refused(F.finishFaceCheck({ userId: mia.id, callId: call.id, ...begun, now: new Date() }, pretended))) === FACE_WORDS.notSetUp(SUPPORT_EMAIL) && asked.results === resultsBefore && asked.idPictures.length === picturesBefore && (await linesOf(mia.id, call.id)).length === 0);
        const atDoor = await F.faceCheckAtEntry(mia.id, call);
        await F.faceCheckAtEntry(mia.id, call);
        const told = (await staffEmails("Face check cannot be made", call.id)).filter((mail) => mail.body.includes("not set up"));
        check(`without ${missing} the check is not set up: she is kept out all the same, and staff are told once for that call`, !faceCheckConfigured() && (await F.faceCheckState(mia.id, call.id)).kind === "needed" && atDoor?.sentence === FACE_WORDS.needed && atDoor.canCheck && told.length === adminCount, `${atDoor?.sentence.slice(0, 30)} ${told.length}`);
        check("no check can be started then, and she is not told to try again: no agreement is taken, Amazon is not asked, no line is written, and staff are told for that call too", (await refused(F.startFaceCheck({ userId: quiet.id, callId: quietCall.id, agreed: true, shown: noticeNow, now: new Date() }, pretended))) === FACE_WORDS.notSetUp(SUPPORT_EMAIL) && FACE_WORDS.notSetUp(SUPPORT_EMAIL).includes("not available right now") && (await staffEmails("Face check cannot be made", quietCall.id)).length === adminCount && (await consentOf(quiet.id)).length === 0 && asked.sessions === sessionsBefore && (await linesOf(quiet.id, quietCall.id)).length === 0);
        Object.assign(process.env, PRETENDED);
      }
      delete process.env.FACE_CHECK_AWS_ACCESS_KEY_ID;
      const unset = await silentHost("unset");
      await reportAbout(unset, "4");
      check("a host whose report opens then is still told that she will be asked: she will be", (await db.select().from(schema.emailOutbox).where(and(eq(schema.emailOutbox.to, unset.email), eq(schema.emailOutbox.subject, FACE_WORDS.hostSubject)))).length === 1);
      Object.assign(process.env, PRETENDED);
      await retire(quietCall.id);

      // Staff close the report: compared by eye, it was the host (plans/179, decision 10).
      await R.comparedByEye({ reportId: report.id, adminId: admin.id });
      check("once staff have closed the report she is no longer asked", (await F.faceCheckState(mia.id, call.id)).kind === "not_needed" && gotPass(await enterWeb(call.id, mia)) && words((await asBrowser(faceCheckPage(call.id), { jar: mia.web })).text).includes(FACE_WORDS.notNeeded));
    }

    // ------------------------------------------------------------------------------------------------------------
    console.log("\n9. Nothing of a face is kept anywhere");
    {
      // The two pretended pictures, looked for in every column of every table that holds words or bytes.
      const columns = (await db.execute(sql`select table_name, column_name, data_type from information_schema.columns where table_schema = 'public' and data_type in ('text', 'character varying', 'jsonb', 'json', 'bytea')`)) as unknown as { table_name: string; column_name: string; data_type: string }[];
      let found = "";
      for (const { table_name, column_name, data_type } of columns) {
        const hit = data_type === "bytea"
          ? await db.execute(sql.raw(`select 1 from "${table_name}" where position(convert_to('pretended-live-picture-${RUN}', 'UTF8') in "${column_name}") > 0 or position(convert_to('pretended-id-picture-${RUN}', 'UTF8') in "${column_name}") > 0 limit 1`))
          : await db.execute(sql.raw(`select 1 from "${table_name}" where "${column_name}"::text like '%pretended-live-picture-${RUN}%' or "${column_name}"::text like '%pretended-id-picture-${RUN}%' or "${column_name}"::text like '%pretended-session-%' limit 1`));
        if ((hit as unknown as unknown[]).length > 0) found += ` ${table_name}.${column_name}`;
      }
      check(`neither pretended picture, nor one of Amazon's session numbers, is in any of the ${columns.length} columns that could hold one`, found === "", found);
      const all = await db.select().from(schema.faceChecks).where(inArray(schema.faceChecks.userId, made));
      check("this run's lines: eight passes (four of them from the hold's part: one from her own pages, three at a door), sixteen fails (three for each of four calls, one before a pass, three of the hold's check), two by eye", all.map((l) => l.outcome).sort().join(",") === [...Array(2).fill("by_eye"), ...Array(16).fill("failed"), ...Array(8).fill("passed")].join(","), all.map((l) => l.outcome).sort().join(","));
      const notice = await asBrowser("/face-check-notice");
      const idNotice = await asBrowser("/identity-notice?version=2026-12-01");
      check("the Face Check Notice has its own page, a draft; the Identity Check Notice's next version has the face check and the rule for destroying face data", notice.status === 200 && notice.text.includes("Draft. Not in force yet.") && words(notice.text).includes("Amazon Web Services") && idNotice.status === 200 && words(idNotice.text).includes("The face check before a call") && words(idNotice.text).includes("Our rule for destroying face data"), `${notice.status} ${idNotice.status}`);
    }
  } finally {
    await setSwitches({ faceCheckOff: before.faceCheckOff, joiningOff: before.joiningOff }).catch(() => undefined);
    Object.assign(process.env, PRETENDED);
    for (const lost of await db.select({ id: schema.user.id }).from(schema.user).where(like(schema.user.email, `facecheck-${RUN}-%`))) if (!made.includes(lost.id)) made.push(lost.id);
    const ids = made.length ? made : ["-"];
    const mine = callIds.length ? callIds : [randomUUID()];
    const payments = await db.select({ id: schema.payments.id, intent: schema.payments.stripePaymentIntentId }).from(schema.payments).where(inArray(schema.payments.callId, mine));
    // Nothing of this run stays open at Stripe: a hold that is still there is let go.
    for (const payment of payments) if (payment.intent) await stripe().paymentIntents.cancel(payment.intent).catch(() => undefined);
    const paymentIds = payments.length ? payments.map((p) => p.id) : [randomUUID()];
    const quietly = async (what: Promise<unknown>) =>
      what.catch((error: Error) => {
        failures++;
        console.log(` FAIL  could not remove something of this run: ${error.message.slice(0, 160)}`);
      });
    const reports = await db.select({ id: schema.reports.id }).from(schema.reports).where(or(inArray(schema.reports.reporterId, ids), inArray(schema.reports.reportedId, ids)));
    for (const one of reports) await quietly(db.delete(schema.emailOutbox).where(or(like(schema.emailOutbox.dedupeKey, `report:${one.id}:%`), like(schema.emailOutbox.dedupeKey, `report-closed:${one.id}`), like(schema.emailOutbox.dedupeKey, `face-check:told:${one.id}`))));
    for (const id of mine) await quietly(db.delete(schema.emailOutbox).where(like(schema.emailOutbox.dedupeKey, `face-check:%:${id}:%`)));
    await quietly(db.delete(schema.emailOutbox).where(like(schema.emailOutbox.to, `facecheck-${RUN}-%`)));
    // (Staff's emails about a new ID go to the admins, not to this run's people: found by the run's mark in their subject.)
    await quietly(db.delete(schema.emailOutbox).where(and(like(schema.emailOutbox.dedupeKey, "new-id-by-eye:%"), like(schema.emailOutbox.subject, `% ${RUN} did the ID check again%`))));
    // (And staff's emails about a hold and its check: found by the host's id in their key.)
    for (const id of ids) await quietly(db.delete(schema.emailOutbox).where(or(like(schema.emailOutbox.dedupeKey, `hold:${id}:%`), like(schema.emailOutbox.dedupeKey, `face-check:hold:%:${id}:%`))));
    await quietly(db.delete(schema.weeklyHours).where(inArray(schema.weeklyHours.hostId, ids)));
    await quietly(db.delete(schema.hostCalendars).where(inArray(schema.hostCalendars.userId, ids)));
    await quietly(db.delete(schema.hostSettings).where(inArray(schema.hostSettings.userId, ids)));
    await quietly(db.delete(schema.faceChecks).where(inArray(schema.faceChecks.userId, ids)));
    await quietly(db.delete(schema.agreementAcceptances).where(inArray(schema.agreementAcceptances.userId, ids)));
    await quietly(db.delete(schema.idClaims).where(inArray(schema.idClaims.userId, ids)));
    await quietly(db.delete(schema.identityChecks).where(inArray(schema.identityChecks.userId, ids)));
    await quietly(db.delete(schema.adminActions).where(inArray(schema.adminActions.targetUserId, ids)));
    await quietly(db.delete(schema.reports).where(or(inArray(schema.reports.reporterId, ids), inArray(schema.reports.reportedId, ids))));
    await quietly(db.delete(schema.blocks).where(or(inArray(schema.blocks.blockerId, ids), inArray(schema.blocks.blockedId, ids))));
    await quietly(db.delete(schema.messages).where(inArray(schema.messages.userId, ids)));
    await quietly(db.delete(schema.ledgerEntries).where(inArray(schema.ledgerEntries.paymentId, paymentIds)));
    await quietly(db.delete(schema.payoutFees).where(inArray(schema.payoutFees.paymentId, paymentIds)));
    await quietly(db.delete(schema.collectionItems).where(inArray(schema.collectionItems.paymentId, paymentIds)));
    await quietly(db.delete(schema.moneyOperations).where(inArray(schema.moneyOperations.paymentId, paymentIds)));
    await quietly(db.delete(schema.bookings).where(inArray(schema.bookings.callId, mine)));
    await quietly(db.delete(schema.attendanceEvents).where(inArray(schema.attendanceEvents.callId, mine)));
    await quietly(db.delete(schema.payments).where(inArray(schema.payments.id, paymentIds)));
    await quietly(db.delete(schema.calls).where(inArray(schema.calls.id, mine)));
    for (const one of await db.select().from(schema.stripeCustomers).where(inArray(schema.stripeCustomers.userId, ids))) {
      const gone = await stripe()
        .customers.del(one.stripeCustomerId)
        .then(() => true)
        .catch((error: { code?: string }) => error?.code === "resource_missing");
      if (!gone) check(`the test customer ${one.stripeCustomerId} was removed at Stripe`, false, "remove it by hand in Stripe's test dashboard");
    }
    await quietly(db.delete(schema.stripeCustomers).where(inArray(schema.stripeCustomers.userId, ids)));
    await quietly(db.delete(schema.hostProfiles).where(inArray(schema.hostProfiles.userId, ids)));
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
