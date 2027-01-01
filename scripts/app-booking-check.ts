/**
 * Testing tool: asks the app running on this computer for a call the way the phone app does, and
 * checks it (plans/45-phone-apps/06-asking-for-a-call.md): what a customer reads before sending,
 * in the website's own sentences; that a request sent from the app is the same row, with the same
 * deadlines and the same email, as one made by the website's own function; every refusal; the
 * card step, where only Stripe's word counts; taking a request back; and the identity check,
 * started from the app and read for the person signed in to the app.
 *
 * It saves test cards at Stripe and starts identity checks there, so it runs only with Stripe's
 * test key (nothing is ever held or charged, and nothing real is made). **Start the app it talks
 * to with the same test key** (the same `.env.local`): the app, not this tool, makes the first
 * things at Stripe. The app itself refuses a key that is not a test key unless it was started with
 * ALLOW_LIVE_STRIPE=yes, and this tool stops at the app's first answer about a card if that does
 * not carry this tool's own test key (the same key means the same Stripe test account). By then
 * the app has made one test customer and one card step, and no more. It empties the table of
 * attempt limits as it goes, so it only runs against a database made for checking (its name must
 * end in "_check"). It removes what it made, here and at Stripe. It never prints a secret.
 *
 * Usage: DATABASE_URL=…/something_check npx tsx scripts/app-booking-check.ts [--app=http://localhost:3000]
 */
import { config } from "dotenv";
config({ path: ".env.local", quiet: true });

import { randomBytes, randomUUID } from "node:crypto";
import http from "node:http";
import { and, desc, eq, inArray, like, or, sql } from "drizzle-orm";
import { APP_ORIGIN } from "../src/lib/auth-rules";
import { APP_HEADER, SIGN_IN_HEADER } from "../src/lib/app-door/rules";
import type { AppBooking, AppBookSent, AppBookSummary, AppCards, AppCardStep, AppHome, AppHostPage, AppIdentity, AppIdentityStart, AppProposeWeek, AppRequests, Refusal } from "../src/lib/app-door/types";
import { answerDeadline, CARD_CONSENT_VERSION, LIMITS, newRequestKey, payByAtAsking, REQUEST_KEY_LIFE_MS, requestKeyMadeAt } from "../src/lib/booking/rules";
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
  if (!database.endsWith("_check")) throw new Error(`This script empties the attempt limits, so it only runs against a database made for checking (a name ending in "_check"), not "${database}".`);
  const up = await asBrowser("/login").catch(() => null);
  if (!up || up.status !== 200) throw new Error(`The app is not running at ${BASE}. Start it first.`);
  const { stripe } = await import("../src/lib/payments/stripe");
  await db.delete(schema.rateLimit);

  const B = await import("../src/lib/booking/bookings");
  const { runBookingJobs } = await import("../src/lib/booking/jobs");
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
    const person = { name: `Booker ${name} ${RUN}`, email: `appbook-${RUN}-${name}@example.test`, password: randomBytes(12).toString("base64url"), jar: new Map() as Jar };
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
  /** A person who never signs in here, written straight to the database. */
  async function person(name: string) {
    const id = `ab-${RUN}-${name}`;
    const email = `appbook-${RUN}-${name}@example.test`;
    await db.insert(schema.user).values({ id, name: `Account ${name} ${RUN}`, email, emailVerified: true, adultConfirmedAt: now, termsAcceptedAt: now, termsVersion: TERMS_VERSION, timeZone: "America/Chicago" });
    made.push(id);
    return { id, name: `Account ${name} ${RUN}`, email };
  }
  /**
   * Makes someone a host who can be asked for a call at a time: a page open to everyone and a calendar open all week.
   * A host who charges is marked as able to be paid straight in the database (this check never pays anyone: it stops
   * at the request, and a request never touches the host's own account at Stripe).
   */
  async function asHost<T extends { id: string }>(who: T, name: string, displayName: string, options: { price?: number; freeCancel?: number; verifiedOnly?: boolean } = {}) {
    const handle = `ab${RUN}${name}`.toLowerCase();
    await db.insert(schema.hostProfiles).values({ userId: who.id, handle, handleKey: handle, displayName, pricePer15Cents: options.price ?? 0, status: "approved", usConfirmedAt: now });
    // A host needs a passed ID check to accept a call or use "Available now", a membership, a kept time or a project (plans/82): pretended here.
    await db.insert(schema.identityChecks).values({ userId: who.id, stripeSessionId: `vs_host_${who.id}`, status: "verified", adult: true, verifiedName: "Check Host", checkedAt: new Date() });
    await db.insert(schema.hostCalendars).values({ userId: who.id, timeZone: "America/Chicago", lengths: "15,30", noticeHours: 24, horizonWeeks: 2, breakMinutes: 5 });
    await db.insert(schema.weeklyHours).values([1, 2, 3, 4, 5, 6, 7].map((weekday) => ({ hostId: who.id, weekday, startMinute: 0, endMinute: 1440 })));
    await db.insert(schema.hostSettings).values({ userId: who.id, payoutsReady: (options.price ?? 0) > 0, freeCancelMinutes: options.freeCancel ?? 0, verifiedOnly: options.verifiedOnly ?? false });
    return { ...who, handle, displayName };
  }
  /** Marks someone as having passed the identity check (pretended: no check at Stripe stands behind it). */
  const passId = (userId: string) => db.insert(schema.identityChecks).values({ userId, stripeSessionId: `vs_check_${RUN}_${randomUUID().slice(0, 8)}`, status: "verified", adult: true, checkedAt: now });
  const openTimes = async (handle: string, jar: Jar) => ((await asApp(`/api/app/hosts/${handle}?length=30`, { jar })).json as AppHostPage).ask.starts;
  const summary = async (handle: string, start: string, jar?: Jar, length = 30) => {
    const reply = await asApp(`/api/app/hosts/${handle}/book?length=${length}&start=${encodeURIComponent(start)}`, { jar });
    return { reply, body: reply.status === 200 ? (reply.json as AppBookSummary) : null };
  };
  type Ok = Extract<AppBookSummary, { kind: "ok" }>;
  const okSummary = async (handle: string, start: string, jar: Jar) => {
    const { body } = await summary(handle, start, jar);
    if (body?.kind !== "ok") throw new Error(`Expected a summary for ${handle} at ${start}, got ${JSON.stringify(body)}`);
    return body as Ok;
  };
  /** Sends the request the way the app does: with what the summary gave it. */
  const send = (handle: string, s: Ok, jar: Jar, change: Record<string, unknown> = {}) =>
    asApp(`/api/app/hosts/${handle}/book`, { jar, body: { start: s.startsAt, length: s.minutes, note: "", requestKey: s.requestKey, ...(s.cardTerms ? { cardTerms: true, cardTermsVersion: s.cardTermsVersion } : {}), seen: s.seen, ...change } });
  const row = async (id: string) => (await db.select().from(schema.bookings).where(eq(schema.bookings.id, id)))[0];
  const requestPage = async (id: string, jar?: Jar) => {
    const reply = await asApp(`/api/app/bookings/${id}`, { jar });
    return { reply, body: reply.status === 200 ? (reply.json as AppBooking) : null };
  };
  const step = (id: string, name: string, jar?: Jar) => asApp(`/api/app/bookings/${id}/${name}`, { jar, body: {} });
  const busyOf = async (userId: string) => db.select().from(schema.busyEntries).where(eq(schema.busyEntries.userId, userId));
  const emailsTo = async (to: string, subjectPart: string) => (await db.select().from(schema.emailOutbox).where(and(eq(schema.emailOutbox.to, to), like(schema.emailOutbox.subject, `%${subjectPart}%`)))).length;
  const CARD_TERMS = (total: string) =>
    `I allow ${APP_NAME} to save this card for my future calls and, if my request is accepted, to charge up to ${total} after the call. Where I have a 14-day right to cancel (United Kingdom and Europe), I ask for the call as booked and know that the right ends once the call has taken place.`;
  // What is folded under "Card terms" right below the box (plans/120).
  const CARD_MORE = (total: string) =>
    `If your request is accepted, up to ${total} is held on your card while you are not present. If you ask for more time during the call, the price of that extra time is held on the same card and charged in the same way. You can remove the card at any time under "My cards" in your account.`;

  try {
    const cust = await newPerson("cust");
    const second = await newPerson("second");
    const third = await newPerson("third");
    // (Her cancelling rule is for paid calls; her calls are free, which can always be cancelled for free.)
    const maya = await asHost(await person("maya"), "maya", `Maya Free ${RUN}`, { freeCancel: 1440 });
    const noor = await asHost(await person("noor"), "noor", `Noor Paid ${RUN}`, { price: 2000, freeCancel: 60 });
    const olly = await asHost(await person("olly"), "olly", `Olly Checks ${RUN}`, { price: 2000, verifiedOnly: true });
    const freeTimes = await openTimes(maya.handle, cust.jar);
    const paidTimes = await openTimes(noor.handle, cust.jar);
    if (freeTimes.length < 40 || paidTimes.length < 40) throw new Error(`Too few open times to check with: ${freeTimes.length} free, ${paidTimes.length} paid.`);
    // Times well apart, so that one request never stands in the way of the next.
    let used = 0;
    const nextFree = () => freeTimes[4 + used++ * 3];
    const nextPaid = () => paidTimes[5 + used++ * 3];

    // ----------------------------------------------------------------------
    console.log("\n1. What a customer reads before sending");
    {
      const slot = nextFree();
      check("someone not signed in is told to sign in", refusal((await summary(maya.handle, slot)).reply) === "not_signed_in");
      check("a browser cannot ask through the app's address", refusal(await asBrowser(`/api/app/hosts/${maya.handle}/book?length=30&start=${encodeURIComponent(slot)}`, { jar: cust.jar })) === "not_the_app");
      check("a host that does not exist is not found", refusal((await summary(`nobody${RUN}`, slot, cust.jar)).reply) === "not_found");

      const first = await summary(maya.handle, slot, cust.jar);
      check(
        "before a first free call the identity check comes first, in the website's own words",
        first.body?.kind === "confirm_id" && first.body.title === "One thing first" && first.body.words.startsWith("Before your first free call, please confirm who you are: a photo of your ID and a selfie on Stripe's own pages") && first.body.button === "Verify who I am",
        JSON.stringify(first.body).slice(0, 160),
      );
      const strict = await summary(olly.handle, (await openTimes(olly.handle, cust.jar))[6], cust.jar);
      check("and so it does for a host who only takes people with a confirmed ID", strict.body?.kind === "confirm_id" && strict.body.words.startsWith(`${olly.displayName} only takes calls from people who have confirmed their ID.`));
      // The box an app since plans/200 draws in the place of the form (rule 9): the website's box, sentence for sentence.
      const idBox = strict.body?.kind === "confirm_id" ? strict.body.id : undefined;
      check(
        "with it comes the box for the app: her rule, what to do with Stripe's name marked, the button, and the notice a press agrees to",
        idBox?.stand === "start" &&
          idBox.rule === `${olly.displayName} only takes calls from people who have confirmed their ID.` &&
          idBox.what === "To confirm who you are and that you are 18 or older, follow <stripe>Stripe</stripe>'s identity confirmation steps." &&
          idBox.button === "Verify who I am" &&
          idBox.agree?.name === "identity-check-notice" &&
          idBox.agree.line === "By continuing you agree to the <notice>Identity Check Notice</notice>." &&
          idBox.agreed === undefined,
        JSON.stringify(idBox).slice(0, 300),
      );
      check("before a first free call the box has no rule of a host's", first.body?.kind === "confirm_id" && first.body.id?.stand === "start" && first.body.id.rule === null);
      // Stripe is looking at a check of theirs: the two lines, and nothing to start.
      const [looking] = await db.insert(schema.identityChecks).values({ userId: cust.id, stripeSessionId: `vs_appbook_${RUN}`, status: "processing" }).returning({ id: schema.identityChecks.id });
      const waiting = await summary(olly.handle, (await openTimes(olly.handle, cust.jar))[6], cust.jar);
      const waitBox = waiting.body?.kind === "confirm_id" ? waiting.body.id : undefined;
      check("while Stripe is looking at their check the box says only that, with no notice to agree to", waitBox?.stand === "checking" && waitBox.agree === null && waitBox.verifying === "Stripe is verifying…" && waitBox.how === "This may take 1 to 2 minutes.", JSON.stringify(waitBox).slice(0, 200));
      // A check that did not go through: something to read first, so the button leads to the ID screen.
      await db.update(schema.identityChecks).set({ status: "failed", checkedAt: new Date() }).where(eq(schema.identityChecks.id, looking.id));
      const failed = await summary(olly.handle, (await openTimes(olly.handle, cust.jar))[6], cust.jar);
      check("after a check that did not go through the box leads to the ID screen", failed.body?.kind === "confirm_id" && failed.body.id?.stand === "see" && failed.body.id.agree === null, JSON.stringify(failed.body).slice(0, 200));
      const idScreen = (await asApp("/api/app/identity", { jar: cust.jar })).json as AppIdentity | null;
      check("and the ID screen says that it did not go through, in its box, with the tries left", idScreen?.refused === "The check did not go through. You can try again." && idScreen.tries === "2 of 3 tries left" && idScreen.waiting === null, JSON.stringify(idScreen).slice(0, 300));
      await db.delete(schema.identityChecks).where(eq(schema.identityChecks.id, looking.id));
      await passId(cust.id);

      const free = await summary(maya.handle, slot, cust.jar);
      const f = free.body?.kind === "ok" ? free.body : null;
      check("with a confirmed ID, the summary of a free call", free.reply.status === 200 && f !== null && f.title === `Call with ${maya.displayName}` && f.price === "Free" && f.startsAt === slot && f.minutes === 30, JSON.stringify(free.body).slice(0, 200));
      check("it has exactly the parts the app knows, and no account id", keys(f) === "button,card,cardTerms,cardTermsFold,cardTermsVersion,confirmed,heading,hostTime,idLine,inView,kept,kind,minutes,note,points,pointsTitle,price,requestKey,seen,seller,startsAt,title,what" && !free.reply.text.includes(maya.id), keys(f));
      // Whether she offers calls as a business or as a private person: her own statement, and nothing until she has made it (plans/46, decision 10).
      const sellerOf = async () => {
        const again = await summary(maya.handle, slot, cust.jar);
        const page = await asApp(`/api/app/hosts/${maya.handle}`, { jar: cust.jar });
        return [again.body?.kind === "ok" ? again.body.seller : "(no summary)", (page.json as AppHostPage | null)?.seller];
      };
      const notSaid = f?.seller;
      await db.update(schema.hostProfiles).set({ sellerKind: "private" }).where(eq(schema.hostProfiles.userId, maya.id));
      const asPrivate = await sellerOf();
      await db.update(schema.hostProfiles).set({ sellerKind: "business" }).where(eq(schema.hostProfiles.userId, maya.id));
      const asBusiness = await sellerOf();
      await db.update(schema.hostProfiles).set({ sellerKind: null }).where(eq(schema.hostProfiles.userId, maya.id));
      check(
        "business or private person: nothing until the host has said, then the website's own line before asking; her page no longer says it (the founder, 13 December 2026)",
        notSaid === null && asPrivate[0] === `${maya.displayName} says these calls are offered as a private person, not as a business. Consumer law about buying from a business may then not apply between you and ${maya.displayName}; ${APP_NAME}'s own terms do.` && asPrivate[1] === null && asBusiness[0] === `${maya.displayName} says these calls are offered as a business.` && asBusiness[1] === null,
        JSON.stringify([notSaid, asPrivate, asBusiness]).slice(0, 300),
      );
      check("a free call has no box about a card, and its button sends the request", f?.cardTerms === null && f.cardTermsVersion === null && f.button === "Request to book" && f.seen.price === 0 && f.seen.freeCancel === 1440);
      check("it says what is asked for: a live one-on-one call that is not recorded, and a free call's own cancelling rule", f?.what === "A live, private one-on-one video call. It is not recorded. You can cancel for free any time before the call starts." && !JSON.stringify(f).includes("24 hours"), f?.what);
      check("the host's own time is written in her time zone", f?.hostTime.startsWith(`For ${maya.displayName}: `) === true && /C[SD]T$/.test(f?.hostTime ?? ""), f?.hostTime);
      const answerBy = answerDeadline({ startsAt: new Date(slot), requestedAt: new Date() }).getTime();
      const said = f?.points.flat().find((part): part is { time: string } => typeof part === "object" && "time" in part);
      check("the points are the website's, with the moment the answer comes by as a moment for the phone to write", f?.points.length === 5 && typeof f.points[0][0] === "object" && "bold" in f.points[0][0] && f.points[0][0].bold === `${maya.displayName} has to accept before the call is booked.` && said !== undefined && Math.abs(new Date(said.time).getTime() - answerBy) < 5000, JSON.stringify(f?.points[1]));
      // Which points are in view from the start (plans/75-easier-to-use.md, part 6): every point still travels, and three of them are named.
      check("one of the five is in view from the start: the cancelling rule (plans/120)", JSON.stringify(f?.inView) === "[4]" && f?.points[4][0] === "You can cancel for free any time before the call starts.", JSON.stringify(f?.inView));
      check("it says that her ID is seen as confirmed, and nothing more", f?.idLine === `${maya.displayName} can see that your ID is confirmed, never your ID or the name on it.`);
      check("the note can hold what the website allows", f?.note.max === LIMITS.noteMax && f.note.label === `Message to ${maya.displayName}`);
      const again = await summary(maya.handle, slot, cust.jar);
      check("each summary brings a key of its own, the kind the server takes", /^[0-9a-f-]{36}$/.test(f?.requestKey ?? "") && again.body?.kind === "ok" && again.body.requestKey !== f?.requestKey);
      check("it may not be kept by anything on the way", String(free.reply.headers["cache-control"]).includes("no-store"));

      const paidSlot = nextPaid();
      const paid = await summary(noor.handle, paidSlot, cust.jar);
      const p = paid.body?.kind === "ok" ? paid.body : null;
      check("a paid call: its price for the booked length, and the price it is worked out from", p?.price === "$40.00 for 30 minutes" && p.seen.price === 2000 && p.seen.freeCancel === 60, p?.price);
      check("the box about the card carries the website's wording, word for word: whole for an app from before, and in the two parts the website shows", p?.cardTerms === `${CARD_TERMS("$40.00")} ${CARD_MORE("$40.00")}` && p.cardTermsFold?.beside === CARD_TERMS("$40.00") && p.cardTermsFold.title === "Card terms" && p.cardTermsFold.more === CARD_MORE("$40.00") && p.cardTermsVersion === CARD_CONSENT_VERSION && p.button === "Request to book");
      // The card on the same screen, with no box to tick (plans/121-saved-cards.md, plans/122-book-on-the-calendar.md).
      check("the card part of a paid call: Stripe's public key, no saved card yet, and the words the button stands under", p?.card?.title === "My card" && /^pk_test_/.test(p.card.publishableKey) && p.card.saved.length === 0 && p.card.full === null && p.card.termsNew.startsWith(`By pressing "Request to book" you allow ${APP_NAME} to save this card for your future calls`) && p.card.termsNew.includes("$40.00") && p.card.savedLine === "Your card is saved for your next calls.", JSON.stringify(p?.card).slice(0, 300));
      check("a free call has no card part", f?.card === null);
      check("a paid call says the same, without her cancelling rule when it costs something: that rule is in view among the points, and not said twice", p?.what === "A live, private one-on-one video call. It is not recorded.", p?.what);
      check("the points about the money are all there, with what ending the call himself costs", p?.points.length === 9 && JSON.stringify(p.points).includes("Nothing is charged now.") && JSON.stringify(p.points).includes("If you end the call yourself with") && JSON.stringify(p.points).includes("until 1 hour before the call starts") && (() => {
        // The card point says what can be said before the host's yes (plans/101, rule 3): the moment itself for a time more than 3 days ahead, "24 hours" closer in.
        const promised = payByAtAsking({ startsAt: new Date(paidSlot), now: new Date() });
        return promised.kind === "day_before" ? p.points[8].some((part) => typeof part === "object" && "time" in part && new Date(part.time).getTime() === new Date(paidSlot).getTime() - 24 * 3_600_000) : JSON.stringify(p.points[8]).includes(promised.kind === "a_day" ? "you have 24 hours to fix it" : "you have 15 minutes to fix it");
      })());
      check("two of the nine are in view from the start: the founder's words (nothing is charged now, the money is held 48 hours before the call, the charge comes after it), and her cancelling rule, which costs something (plans/120)", JSON.stringify(p?.inView) === "[4,5]" && // ("or immediately if the call is sooner" stands there unless the call is far enough ahead; the unit tests hold that rule.)
        ["", ", or immediately if the call is sooner"].some((sooner) => JSON.stringify(p?.points[4]) === JSON.stringify([{ bold: "Nothing is charged now." }, ` If ${noor.displayName} accepts the call, $40.00 is held on your card 48 hours before the call starts${sooner}. You will be charged after the call.`])) && JSON.stringify(p?.points[5]) === JSON.stringify(["You can cancel for free until 1 hour before the call starts. After that, cancelling costs the full booked price."]), JSON.stringify(p?.points[4]));
      // The website asks right on her page, in a box under the chosen time (plans/122-book-on-the-calendar.md), with no tick box
      // (plans/121-saved-cards.md): the same points, and the card's wording as a press on the button, under "Card terms".
      const web = await asBrowser(`/@${noor.handle}?length=30&start=${encodeURIComponent(paidSlot)}`, { jar: cust.jar });
      check("the website's box for the same time says the same points, with no tick box and the card's wording under \"Card terms\"", web.status === 200 && web.text.includes('data-request-box="ok"') && !web.text.includes('name="cardTerms"') && web.text.includes(`you allow ${APP_NAME} to save this card for your future calls and, if your request is accepted, to charge up to $40.00 after the call.`) && web.text.includes("If your request is accepted, up to $40.00 is held on your card while you are not present.") && web.text.includes(`Request a call with ${noor.displayName}`) && web.text.includes(`${noor.displayName} has to accept before the call is booked.`) && !web.text.includes("not a reservation") && !web.text.includes("at most"), `${web.status}`);
      const old = await asBrowser(`/@${noor.handle}/book?length=30&start=${encodeURIComponent(paidSlot)}`, { jar: cust.jar });
      check("an address of the old booking page leads to her page with that time chosen", [307, 308].includes(old.status) && String(old.headers.location ?? "").endsWith(`/@${noor.handle}?length=30&start=${encodeURIComponent(paidSlot)}#ask`), `${old.status} ${old.headers.location}`);

      // plans/62-stand-in-hosts.md, decision 28: the host's heading at the top of the summary, so that two hosts who typed
      // the very same name can still be told apart at the last step. The sentences keep the typed name.
      check("a host with no confirmed account: the heading is the name she typed, with nothing below it", f?.heading.main === maya.displayName && f.heading.below === null, JSON.stringify(f?.heading));
      {
        const twin = await asHost(await person("twin"), "twin", noor.displayName, { price: 2000, freeCancel: 60 });
        const proven = (userId: string, network: string, nameKey: string, confirmedAt: Date) => ({ userId, network, nameTyped: nameKey, nameKey, url: `https://example.test/${network}/${nameKey}`, code: "check", codeExpiresAt: new Date(Date.now() + 86_400_000), claimedAt: confirmedAt, confirmedAt });
        const at = new Date();
        await db.insert(schema.socialAccounts).values([proven(noor.id, "youtube", `abnoor${RUN}`, at), proven(noor.id, "tiktok", `abnoorlater${RUN}`, new Date(at.getTime() + 60_000)), proven(twin.id, "instagram", `abtwin${RUN}`, at)]);
        const one = await summary(noor.handle, paidSlot, cust.jar);
        const other = await summary(twin.handle, (await openTimes(twin.handle, cust.jar))[6], cust.jar);
        const a = one.body?.kind === "ok" ? one.body : null;
        const b = other.body?.kind === "ok" ? other.body : null;
        check("two hosts who typed the same name: the same title, and told apart by the heading, the typed name with each her own confirmed account (the one proven first) below", a !== null && b !== null && a.title === b.title && a.heading.below === `YouTube @abnoor${RUN}` && b.heading.below === `Instagram @abtwin${RUN}` && a.heading.main === noor.displayName && b.heading.main === noor.displayName, JSON.stringify([a?.heading, b?.heading]));
        // (The website has no page of its own for an ordinary time any more: the request's box stands on her page, under its heading.)
        await db.update(schema.hostProfiles).set({ status: "suspended" }).where(eq(schema.hostProfiles.userId, twin.id));
        await db.delete(schema.socialAccounts).where(inArray(schema.socialAccounts.userId, [noor.id, twin.id]));
      }

      const gone = await summary(maya.handle, new Date(new Date(slot).getTime() + 7 * MINUTE).toISOString(), cust.jar);
      check("a time that is not open is said to be gone", gone.body?.kind === "gone" && gone.body.title === "That time is no longer open" && keys(gone.body) === "button,kind,title");
      check("so is a time that is no time at all, and a length she does not offer", (await summary(maya.handle, "soon", cust.jar)).body?.kind === "gone" && (await summary(maya.handle, slot, cust.jar, 45)).body?.kind === "gone");
      await db.insert(schema.blocks).values({ blockerId: maya.id, blockedId: cust.id });
      const blocked = await summary(maya.handle, slot, cust.jar);
      check("a block looks exactly like a time that is gone", blocked.reply.text === gone.reply.text);
      await db.delete(schema.blocks).where(eq(schema.blocks.blockerId, maya.id));
      // A host looking at her own page.
      const self = await asHost(second, "self", `Second Self ${RUN}`);
      const own = await summary(self.handle, (await openTimes(self.handle, second.jar))[6], second.jar);
      check("nobody books themselves", own.body?.kind === "own" && own.body.words === "You cannot book a call with yourself.");
      await db.update(schema.user).set({ pausedAt: now }).where(eq(schema.user.id, cust.id));
      check("a paused person is told so, and shown no summary", refusal((await summary(maya.handle, slot, cust.jar)).reply) === "paused");
      await db.update(schema.user).set({ pausedAt: null }).where(eq(schema.user.id, cust.id));
    }

    // ----------------------------------------------------------------------
    console.log("\n2. Sending a request for a free call");
    let freeId = "";
    {
      const slot = nextFree();
      const s = await okSummary(maya.handle, slot, cust.jar);
      check("what is sent must be whole: no key, a length in words, a tick that is not a tick", refusal(await send(maya.handle, s, cust.jar, { requestKey: undefined })) === "not_valid" && refusal(await send(maya.handle, s, cust.jar, { length: "30" })) === "not_valid" && refusal(await send(maya.handle, s, cust.jar, { cardTerms: "on" })) === "not_valid" && refusal(await send(maya.handle, s, cust.jar, { seen: null })) === "not_valid");
      check("nobody signed in sends nothing", refusal(await send(maya.handle, s, undefined as unknown as Jar)) === "not_signed_in");
      check("a browser cannot send through the app's address", refusal(await asBrowser(`/api/app/hosts/${maya.handle}/book`, { jar: cust.jar, body: { start: s.startsAt, length: 30, requestKey: s.requestKey, seen: s.seen } })) === "not_the_app");
      check("nothing was made by any of those", (await db.select().from(schema.bookings).where(eq(schema.bookings.customerId, cust.id))).length === 0);

      const sent = await send(maya.handle, s, cust.jar, { note: "  About   my garden.  " });
      freeId = (sent.json as AppBookSent | null)?.id ?? "";
      const made1 = await row(freeId);
      check("a free request goes straight to the host", sent.status === 200 && keys(sent.json) === "id" && made1?.stage === "waiting" && made1.customerId === cust.id && made1.hostId === maya.id && made1.source === "customer", `${sent.status} ${sent.text.slice(0, 120)}`);
      check("with the note tidied, the time asked for, and no card", made1?.note === "About my garden." && made1.startsAt.toISOString() === slot && made1.lengthMinutes === 30 && made1.totalCents === 0 && made1.cardConsentVersion === null && made1.stripeSetupIntentId === null);
      check("the customer's time is kept for it", (await busyOf(cust.id)).some((b) => b.bookingId === freeId));
      // The same request made by the website's own function, for someone else at the same time.
      await passId(second.id);
      const { booking: web } = await B.askForCall({ customer: { id: second.id, name: second.name, email: second.email }, hostId: maya.id, startsAt: new Date(slot), lengthMinutes: 30, note: "About my garden.", requestKey: randomUUID(), agreedToCardTerms: false, seen: { pricePer15Cents: 0, freeCancelMinutes: 1440 }, now: new Date() });
      const same = (a: typeof web, b: typeof web) =>
        a.stage === b.stage && a.source === b.source && a.note === b.note && a.totalCents === b.totalCents && a.pricePer15Cents === b.pricePer15Cents && a.freeCancelMinutes === b.freeCancelMinutes && a.breakMinutes === b.breakMinutes && a.endsAt.getTime() === b.endsAt.getTime() && a.payBy === b.payBy && Math.abs((a.respondBy?.getTime() ?? 0) - (b.respondBy?.getTime() ?? 1e15)) < 5000 && a.hostNotifiedAt === b.hostNotifiedAt;
      check("it is the same row, with the same deadlines, as one made by the website's own function", same(made1, web), `${made1?.respondBy?.toISOString()} ${web.respondBy?.toISOString()}`);
      check("and no email is written to either of the two about it (plans/140)", (await emailsTo(cust.email, `Your request to ${maya.displayName} was sent`)) === 0 && (await emailsTo(second.email, `Your request to ${maya.displayName} was sent`)) === 0);

      const twice = await send(maya.handle, s, cust.jar, { note: "Something else" });
      check("sent again with the same key it is the same one request", twice.status === 200 && (twice.json as AppBookSent).id === freeId && (await db.select().from(schema.bookings).where(eq(schema.bookings.customerId, cust.id))).length === 1 && (await row(freeId)).note === "About my garden.");
      // Two sendings with the same key at the very same moment (a second tap, a retry that crosses the first): they
      // are taken one after the other, and both are answered with the one request.
      const both = await okSummary(maya.handle, nextFree(), second.jar);
      const [one, two] = await Promise.all([send(maya.handle, both, second.jar), send(maya.handle, both, second.jar)]);
      check("two sendings with one key at the same moment make one request, and both are told so", one.status === 200 && two.status === 200 && (one.json as AppBookSent).id === (two.json as AppBookSent).id && (await db.select().from(schema.bookings).where(eq(schema.bookings.requestKey, both.requestKey))).length === 1, `${one.status} ${two.status}`);
      const stolen = await send(maya.handle, s, second.jar);
      check("somebody else's key is refused, and gives nothing away", refusal(stolen) === "not_valid" && sentence(stolen) === "This form is out of date. Please reload the page." && !stolen.text.includes(freeId));
      // The answer to a sending can be lost on the way. Sent again later, the request is found as it was made,
      // whatever has changed since: the host's price, or her page being hidden.
      await db.update(schema.hostProfiles).set({ hidden: true, pricePer15Cents: 500 }).where(eq(schema.hostProfiles.userId, maya.id));
      const later = await send(maya.handle, s, cust.jar);
      const laterNew = await send(maya.handle, s, cust.jar, { seen: { price: 500, freeCancel: 1440 } });
      check("sent again after the host changed her price and hid her page, it is still that one request", later.status === 200 && (later.json as AppBookSent).id === freeId && laterNew.status === 200 && (laterNew.json as AppBookSent).id === freeId && (await row(freeId)).totalCents === 0);
      check("while a new request to a hidden page is not found, and somebody else's key still opens nothing", refusal(await send(maya.handle, s, cust.jar, { requestKey: randomUUID() })) === "not_found" && refusal(await send(maya.handle, s, second.jar)) === "not_found");
      await db.update(schema.hostProfiles).set({ hidden: false, pricePer15Cents: 0 }).where(eq(schema.hostProfiles.userId, maya.id));
    }

    // ----------------------------------------------------------------------
    console.log("\n3. Every refusal, in the website's own sentence");
    {
      const s = await okSummary(maya.handle, nextFree(), cust.jar);
      const fresh = () => ({ requestKey: randomUUID() });
      const old = await send(maya.handle, s, cust.jar, { ...fresh(), seen: { price: 500, freeCancel: 1440 } });
      check("a price that is not the one shown", sentence(old) === "This host's price or cancelling rule changed while you were looking. Please check the details again.");
      const rule = await send(maya.handle, s, cust.jar, { ...fresh(), seen: { price: 0, freeCancel: 60 } });
      check("a cancelling rule that is not the one shown", sentence(rule) === sentence(old));
      check("a time that is not open", sentence(await send(maya.handle, s, cust.jar, { ...fresh(), start: new Date(new Date(s.startsAt).getTime() + 7 * MINUTE).toISOString() })) === "That time is no longer open. Please choose another.");
      check("a time that is no time at all", refusal(await send(maya.handle, s, cust.jar, { ...fresh(), start: "soon" })) === "not_valid");
      check("a length she does not offer", sentence(await send(maya.handle, s, cust.jar, { ...fresh(), length: 45 })) === "This host cannot be booked right now.");
      check("a key that is no key", sentence(await send(maya.handle, s, cust.jar, { requestKey: "again" })) === "This form is out of date. Please reload the page.");
      check("a note that is too long", sentence(await send(maya.handle, s, cust.jar, { ...fresh(), note: "x".repeat(LIMITS.noteMax + 1) })) === `The note can be up to ${LIMITS.noteMax} characters.`);
      check("a host that does not exist", refusal(await send(`nobody${RUN}`, s, cust.jar, fresh())) === "not_found");

      // A "no" for good uses its key up. A sending with the same key that was held up on its way, and only arrives
      // after everything is in order again, makes nothing: what the app was told stays true.
      const spentKeys = async (userId: string, key: string) => (await db.select().from(schema.spentRequestKeys).where(and(eq(schema.spentRequestKeys.customerId, userId), eq(schema.spentRequestKeys.requestKey, key)))).length;
      const withKey = async (key: string) => (await db.select().from(schema.bookings).where(eq(schema.bookings.requestKey, key))).length;
      const refused = await send(maya.handle, s, cust.jar, { seen: { price: 500, freeCancel: 1440 } });
      const heldUp = await send(maya.handle, s, cust.jar);
      check("a key that was refused for good makes nothing afterwards, though all is in order now", sentence(refused) === sentence(old) && refusal(heldUp) === "not_valid" && sentence(heldUp) === B.KEY_SPENT && (await withKey(s.requestKey)) === 0 && (await spentKeys(cust.id, s.requestKey)) === 1, sentence(heldUp));
      // The same after "not found": her page was hidden when the second try came, and is back when the first arrives.
      const hid = await okSummary(maya.handle, s.startsAt, cust.jar);
      await db.update(schema.hostProfiles).set({ hidden: true }).where(eq(schema.hostProfiles.userId, maya.id));
      const notThere = await send(maya.handle, hid, cust.jar);
      await db.update(schema.hostProfiles).set({ hidden: false }).where(eq(schema.hostProfiles.userId, maya.id));
      const backAgain = await send(maya.handle, hid, cust.jar);
      check("the same after 'not found': the key is used up", refusal(notThere) === "not_found" && sentence(backAgain) === B.KEY_SPENT && (await withKey(hid.requestKey)) === 0);
      check("somebody else's sending is not touched by it: a key is used up for its own person only", (await spentKeys(second.id, s.requestKey)) === 0 && (await spentKeys(second.id, hid.requestKey)) === 0);

      // A sending that has to give up waiting for another with its key (here the place in the queue is held for
      // longer than the app's limit) is told nothing certain: no answer of the door's at all. Its key is not used
      // up, and sent again it goes through. The website's own function has no such limit: it waits, as it always did.
      const pause = (ms: number) => new Promise((done) => setTimeout(done, ms));
      const waitApp = await okSummary(maya.handle, nextFree(), cust.jar);
      const webKey = randomUUID();
      const webTime = nextFree();
      // Each place in the queue is held until it is let go, and the sendings only start once both are held: nothing
      // here depends on how fast anything is.
      const hold = (userId: string, key: string) => {
        let got = () => {};
        let letGo = () => {};
        const held = new Promise<void>((done) => (got = done));
        const until = new Promise<void>((done) => (letGo = done));
        const through = db.transaction(async (tx) => {
          await B.queueForKey(tx, userId, key, { bounded: false });
          got();
          await until;
        });
        return { held, letGo, through };
      };
      const appPlace = hold(cust.id, waitApp.requestKey);
      const webPlace = hold(second.id, webKey);
      await Promise.all([appPlace.held, webPlace.held]);
      const began = Date.now();
      const webCall = B.askForCall({ customer: { id: second.id, name: second.name, email: second.email }, hostId: maya.id, startsAt: new Date(webTime), lengthMinutes: 30, note: "", requestKey: webKey, agreedToCardTerms: false, seen: { pricePer15Cents: 0, freeCancelMinutes: 1440 }, now: new Date() }).then(
        (made) => ({ id: made.booking.id as string | null, after: Date.now() - began, error: "" }),
        (error: Error) => ({ id: null, after: Date.now() - began, error: error.message }),
      );
      // The app's sending comes back by itself, after its waits have run out, while both places are still held.
      // (If it ever lost its limit it would wait for ever: this check gives it 40 seconds, and lets go either way.)
      let gaveUp: Reply = { status: 0, json: null, text: "the app's sending did not come back within 40 seconds", headers: {} };
      let gaveUpAfter = 0;
      let webStillWaits = false;
      try {
        gaveUp = await Promise.race([send(maya.handle, waitApp, cust.jar), pause(40_000).then(() => gaveUp)]);
        gaveUpAfter = Date.now() - began;
        webStillWaits = await Promise.race([webCall.then(() => false), pause(300).then(() => true)]);
      } finally {
        appPlace.letGo();
        webPlace.letGo();
      }
      await Promise.all([appPlace.through, webPlace.through]);
      const web = await webCall;
      check("the app's sending gives up after its limit and is told nothing certain", gaveUp.status === 503 && gaveUp.text === "" && gaveUpAfter >= 8_000 && (await withKey(waitApp.requestKey)) === 0, `${gaveUp.status} after ${gaveUpAfter} ms ${gaveUp.text.slice(0, 80)}`);
      check("its key is not used up: sent again, it goes through", (await spentKeys(cust.id, waitApp.requestKey)) === 0 && (await send(maya.handle, waitApp, cust.jar)).status === 200 && (await withKey(waitApp.requestKey)) === 1);
      check("the website's function is still waiting when the app has given up, and makes its request once the place is free", webStillWaits && web.id !== null && web.after >= gaveUpAfter, JSON.stringify(web));
      // Used-up keys are limited for each person and kept for a day. With the list full, a "no" cannot be written
      // down, so it is not said for good either: the answer is "it cannot be told".
      const full = await okSummary(maya.handle, s.startsAt, second.jar);
      // (This person's list starts empty here: a key used up earlier in this run is still alive, and would rightly be kept.)
      await db.delete(schema.spentRequestKeys).where(eq(schema.spentRequestKeys.customerId, second.id));
      await db.insert(schema.spentRequestKeys).values(Array.from({ length: B.SPENT_KEYS_MAX }, () => ({ customerId: second.id, requestKey: randomUUID() })));
      const notSaid = await send(maya.handle, full, second.jar, { seen: { price: 500, freeCancel: 1440 } });
      check("with a person's list of used-up keys full, a refusal is not said for good", notSaid.status === 503 && notSaid.text === "" && (await spentKeys(second.id, full.requestKey)) === 0, `${notSaid.status}`);
      await db.update(schema.spentRequestKeys).set({ at: new Date(Date.now() - 25 * 3_600_000) }).where(eq(schema.spentRequestKeys.customerId, second.id));
      const saidNow = await send(maya.handle, full, second.jar, { seen: { price: 500, freeCancel: 1440 } });
      const leftOver = (await db.select().from(schema.spentRequestKeys).where(eq(schema.spentRequestKeys.customerId, second.id))).length;
      check("used-up keys older than a day are tidied away, and the refusal is then said", sentence(saidNow) === sentence(old) && leftOver === 1 && (await spentKeys(second.id, full.requestKey)) === 1, `${saidNow.status} ${leftOver}`);
      // Two refusals at the same moment with one place left in the list: one is written down and said, the other is not said for good.
      await db.delete(schema.spentRequestKeys).where(eq(schema.spentRequestKeys.customerId, second.id));
      await db.insert(schema.spentRequestKeys).values(Array.from({ length: B.SPENT_KEYS_MAX - 1 }, () => ({ customerId: second.id, requestKey: randomUUID() })));
      const [pairA, pairB] = [await okSummary(maya.handle, s.startsAt, second.jar), await okSummary(maya.handle, s.startsAt, second.jar)];
      const pair = await Promise.all([send(maya.handle, pairA, second.jar, { seen: { price: 500, freeCancel: 1440 } }), send(maya.handle, pairB, second.jar, { seen: { price: 500, freeCancel: 1440 } })]);
      const inList = (await db.select().from(schema.spentRequestKeys).where(eq(schema.spentRequestKeys.customerId, second.id))).length;
      check("two refusals at once for the last place in the list: one is said, the other is not, and the list is not overfull", pair.map((reply) => reply.status).sort().join() === "400,503" && inList === B.SPENT_KEYS_MAX, `${pair.map((reply) => reply.status).join()} ${inList}`);
      await db.delete(schema.spentRequestKeys).where(eq(schema.spentRequestKeys.customerId, second.id));
      // A key only makes a request for half a day. An older one (a sending held up for longer than a used-up key is
      // remembered, say) makes nothing, though everything else is in order; so does a key the server did not make for the app.
      const fresh2 = await okSummary(maya.handle, s.startsAt, cust.jar);
      const oldKey = newRequestKey(new Date(Date.now() - REQUEST_KEY_LIFE_MS - 60_000));
      const tooOld = await send(maya.handle, fresh2, cust.jar, { requestKey: oldKey });
      const notOurs = await send(maya.handle, fresh2, cust.jar, { requestKey: randomUUID() });
      check("a key older than half a day makes nothing, and neither does one the server did not make for the app", sentence(tooOld) === B.KEY_TOO_OLD && sentence(notOurs) === B.KEY_TOO_OLD && (await withKey(oldKey)) === 0 && requestKeyMadeAt(fresh2.requestKey) !== null && Math.abs(requestKeyMadeAt(fresh2.requestKey)!.getTime() - Date.now()) < 60_000, `${sentence(tooOld)} | ${sentence(notOurs)}`);
      // A request that was made is still found by its key, however old the key has become. (The key is aged in the
      // database: no request can be made with an old key any more.)
      const agedTime = nextFree();
      const agedSummary = await okSummary(maya.handle, agedTime, cust.jar);
      const agedMade = await send(maya.handle, agedSummary, cust.jar);
      const agedKey = newRequestKey(new Date(Date.now() - REQUEST_KEY_LIFE_MS - 60_000));
      await db.update(schema.bookings).set({ requestKey: agedKey }).where(eq(schema.bookings.requestKey, agedSummary.requestKey));
      const agedAgain = await send(maya.handle, agedSummary, cust.jar, { requestKey: agedKey });
      check("a request that was made is still found by its key, however old the key", agedMade.status === 200 && agedAgain.status === 200 && (agedAgain.json as AppBookSent).id === (agedMade.json as AppBookSent).id);
      // The website's own form does not take a key of the app's kind for a new request: an old app key cannot get in that way.
      let throughForm = "made a request";
      const appKind = newRequestKey(new Date());
      await B.askForCall({ customer: { id: cust.id, name: cust.name, email: cust.email }, hostId: maya.id, startsAt: new Date(s.startsAt), lengthMinutes: 30, note: "", requestKey: appKind, agreedToCardTerms: false, seen: { pricePer15Cents: 0, freeCancelMinutes: 1440 }, now: new Date() }).catch((error: Error) => (throughForm = error.message));
      check("the website's form does not make a request with a key of the app's kind", throughForm === "This form is out of date. Please reload the page." && (await withKey(appKind)) === 0, throughForm);
      // A used-up key that names a moment still to come is not forgotten after a day: it is kept until it can make nothing.
      const future = newRequestKey(new Date(Date.now() + 3 * 24 * 3_600_000));
      await db.insert(schema.spentRequestKeys).values([{ customerId: second.id, requestKey: future, at: new Date(Date.now() - 30 * 3_600_000) }, { customerId: second.id, requestKey: newRequestKey(new Date(Date.now() - 40 * 3_600_000)), at: new Date(Date.now() - 30 * 3_600_000) }]);
      const tidying = await okSummary(maya.handle, s.startsAt, second.jar);
      await send(maya.handle, tidying, second.jar, { seen: { price: 500, freeCancel: 1440 } });
      const leftKeys = (await db.select().from(schema.spentRequestKeys).where(eq(schema.spentRequestKeys.customerId, second.id))).map((row) => row.requestKey);
      check("a used-up key that could still make a request later is kept past the day; a dead one is forgotten", leftKeys.includes(future) && leftKeys.includes(tidying.requestKey) && leftKeys.length === 2, String(leftKeys.length));
      await db.delete(schema.spentRequestKeys).where(eq(schema.spentRequestKeys.customerId, second.id));
      // The limit is for the wait for the key only: what was in force before is put back.
      const limits = await db.transaction(async (tx) => {
        await tx.execute(sql`select set_config('lock_timeout', '5s', true)`);
        await B.queueForKey(tx, cust.id, randomUUID(), { bounded: true });
        const [after] = await tx.execute(sql`select current_setting('lock_timeout') as now`);
        return String((after as { now?: unknown }).now);
      });
      check("the wait limit that was in force before is put back after the key is taken", limits === "5s", limits);
      const self = (await db.select().from(schema.hostProfiles).where(eq(schema.hostProfiles.userId, second.id)))[0];
      const own = await asApp(`/api/app/hosts/${self.handle}/book`, { jar: second.jar, body: { start: s.startsAt, length: 30, requestKey: randomUUID(), seen: { price: 0, freeCancel: 0 } } });
      check("booking oneself", sentence(own) === "You cannot book a call with yourself.");
      await db.insert(schema.blocks).values({ blockerId: cust.id, blockedId: maya.id });
      check("a block, which reads as a time that is gone", sentence(await send(maya.handle, s, cust.jar, fresh())) === "That time is no longer open. Please choose another.");
      await db.delete(schema.blocks).where(eq(schema.blocks.blockerId, cust.id));
      // Someone without a confirmed ID: a free call, and a host who asks it of everyone.
      const noId = await asApp(`/api/app/hosts/${maya.handle}/book`, { jar: third.jar, body: { start: s.startsAt, length: 30, requestKey: randomUUID(), seen: { price: 0, freeCancel: 1440 } } });
      check("a free call without a confirmed ID", sentence(noId) === "Before your first free call, please confirm who you are on your account page.");
      const ollyTime = (await openTimes(olly.handle, third.jar))[8];
      const strict = await asApp(`/api/app/hosts/${olly.handle}/book`, { jar: third.jar, body: { start: ollyTime, length: 30, requestKey: randomUUID(), cardTerms: true, cardTermsVersion: CARD_CONSENT_VERSION, seen: { price: 2000, freeCancel: 0 } } });
      check("a host who only takes people with a confirmed ID", sentence(strict) === "This host only takes calls from people who have confirmed their ID. Please confirm who you are on your account page.");
      const paidS = await okSummary(noor.handle, nextPaid(), cust.jar);
      const noTick = await send(noor.handle, paidS, cust.jar, { ...fresh(), cardTerms: false });
      const noBox = await send(noor.handle, paidS, cust.jar, { ...fresh(), cardTerms: undefined });
      check("a paid call without the box ticked, or with no box at all: nothing is sent", sentence(noTick) === "Please tick the box about your card to continue." && sentence(noBox) === sentence(noTick));
      // A tick is for the words it stood beside. Without saying which, or for words that have been changed since, it is no tick.
      check("a tick that does not say which words it was given for is not taken", refusal(await send(noor.handle, paidS, cust.jar, { ...fresh(), cardTermsVersion: undefined })) === "not_valid" && refusal(await send(noor.handle, paidS, cust.jar, { ...fresh(), cardTermsVersion: 7 })) === "not_valid");
      // The website's form hands the same function what it was sent, or "none" when the field was missing: for a paid call that is refused too.
      let noVersion = "";
      await B.askForCall({ customer: { id: cust.id, name: cust.name, email: cust.email }, hostId: noor.id, startsAt: new Date(paidS.startsAt), lengthMinutes: 30, note: "", requestKey: randomUUID(), agreedToCardTerms: true, seen: { pricePer15Cents: 2000, freeCancelMinutes: 60, cardTermsVersion: null }, now: new Date() }).catch((error: Error) => (noVersion = error.message));
      check("a paid form that does not say which wording was ticked sends nothing, on the website either", noVersion === "The words about your card have changed since you opened this page. Please read them again.", noVersion);
      check("a tick given for an earlier wording sends nothing", sentence(await send(noor.handle, paidS, cust.jar, { ...fresh(), cardTermsVersion: "2020-01-a" })) === "The words about your card have changed since you opened this page. Please read them again.");
      await setSwitches({ requestsOff: true });
      check("requests switched off by the founder", sentence(await send(maya.handle, s, cust.jar, fresh())) === `${APP_NAME} is not taking new requests right now. Please try again later.`);
      await restoreSwitches();
      await db.update(schema.user).set({ pausedAt: now }).where(eq(schema.user.id, cust.id));
      check("a paused person", refusal(await send(maya.handle, s, cust.jar, fresh())) === "paused");
      await db.update(schema.user).set({ pausedAt: null }).where(eq(schema.user.id, cust.id));
      // (Two requests were made on purpose above: the sending that gave up waiting, sent again; and the one with the aged key.)
      check("none of those made a request", (await db.select().from(schema.bookings).where(and(inArray(schema.bookings.customerId, [cust.id, third.id]), sql`${schema.bookings.requestKey} not in (${waitApp.requestKey}, ${agedKey})`))).length === 1 && (await db.select().from(schema.bookings).where(eq(schema.bookings.hostId, second.id))).length === 0);
      // The limit on requests waiting with one host.
      const more = [await okSummary(maya.handle, nextFree(), cust.jar), await okSummary(maya.handle, nextFree(), cust.jar)];
      for (const one of more) await send(maya.handle, one, cust.jar);
      const over = await send(maya.handle, await okSummary(maya.handle, nextFree(), cust.jar), cust.jar);
      check("more waiting requests with one host than allowed", sentence(over) === `You already have ${LIMITS.waitingPerHost} requests waiting with this host. Wait for an answer, or cancel one.`, sentence(over));
    }

    // ----------------------------------------------------------------------
    console.log("\n4. The request's own page");
    {
      const { reply, body } = await requestPage(freeId, cust.jar);
      const made1 = await row(freeId);
      check("the customer reads their request", reply.status === 200 && body?.id === freeId && body.title === `Call request to ${maya.displayName}` && body.stage === "waiting" && body.stageWords === "Sent. Waiting for the host's answer.", reply.text.slice(0, 160));
      check("it has exactly the parts the app knows", keys(body) === "block,call,card,countdown,finish,hearBy,host,hostCard,hostHandle,id,minutes,notice,opened,price,reason,refreshSeconds,report,role,stage,stageWords,startsAt,takeBack,takeBackSure,title,waitingWords,write" && body?.role === "customer" && body.host === null, keys(body));
      check("a customer whose request waits reads neither \"Report\" nor \"Block\" on it: both are on the host's page", body?.report === null && body.block === null, JSON.stringify([body?.report, body?.block]));
      check("with when, the price, and by when the answer comes", body?.startsAt === made1.startsAt.toISOString() && body.minutes === 30 && body.price.label === "Price" && body.price.words === "Free" && body.hearBy?.at === made1.respondBy?.toISOString() && body.hearBy?.label === "You will hear by");
      check("taking it back is asked about once more, in words that promise only what is true", body?.takeBackSure?.words === "The host will no longer be able to accept it. This cannot be undone." && body.takeBackSure.yes === "Cancel request" && body.takeBackSure.no === "Keep it");
      check("it can be taken back, asks again by itself, and has no card step", body?.takeBack === "Cancel request" && body.refreshSeconds === 20 && body.card === null && body.call === null && body.notice === null && body.waitingWords === null);
      check("no account id, no email address and no note travels", !reply.text.includes(maya.id) && !reply.text.includes(cust.id) && !reply.text.includes("@example.test") && !reply.text.includes("garden") && body?.hostHandle === maya.handle);
      check("it may not be kept by anything on the way", String(reply.headers["cache-control"]).includes("no-store"));
      check("nobody signed in, somebody else, and a browser get nothing", refusal((await requestPage(freeId)).reply) === "not_signed_in" && refusal((await requestPage(freeId, second.jar)).reply) === "not_found" && refusal(await asBrowser(`/api/app/bookings/${freeId}`, { jar: cust.jar })) === "not_the_app");
      const none = await requestPage(randomUUID(), cust.jar);
      check("a request that does not exist, and an id that is no id, are not found, in the same words as somebody else's", refusal(none.reply) === "not_found" && none.reply.text === (await requestPage(freeId, second.jar)).reply.text && refusal((await requestPage("abc", cust.jar)).reply) === "not_found");
      // Thirty-six characters that only look like an id never reach the database: the same "not found", not an error.
      const dashes = "-".repeat(36);
      const almost = freeId.replace(/-/g, "") + "----";
      check("something that only looks like an id is not found either, at every address", refusal((await requestPage(dashes, cust.jar)).reply) === "not_found" && refusal((await requestPage(almost, cust.jar)).reply) === "not_found" && refusal(await step(dashes, "card", cust.jar)) === "not_found" && refusal(await step(almost, "card-saved", cust.jar)) === "not_found" && refusal(await step(dashes, "take-back", cust.jar)) === "not_found");
      const capitals = await requestPage(freeId.toUpperCase(), cust.jar);
      check("the id written in capitals opens the same request, and the answer names it the server's way", capitals.reply.status === 200 && capitals.body?.id === freeId);
      // The host of a request reads it as its host (scripts/app-requests-check.ts looks at what she is shown), and never has the customer's steps.
      const self = (await db.select().from(schema.hostProfiles).where(eq(schema.hostProfiles.userId, second.id)))[0];
      await passId(third.id);
      const toSelf = await send(self.handle, await okSummary(self.handle, (await openTimes(self.handle, third.jar))[10], third.jar), third.jar);
      const asHostOf = (toSelf.json as AppBookSent | null)?.id ?? "";
      const hostSide = (await requestPage(asHostOf, second.jar)).body;
      check("the host reads it as the host, without anything that is the customer's to do", toSelf.status === 200 && hostSide?.role === "host" && hostSide.takeBack === null && hostSide.takeBackSure === null && hostSide.card === null && hostSide.waitingWords === null && hostSide.host !== null);
      check("and the customer's steps are not hers: the same 'not found' as for a stranger", refusal(await step(asHostOf, "take-back", second.jar)) === "not_found" && refusal(await step(asHostOf, "card", second.jar)) === "not_found" && refusal(await step(asHostOf, "card-saved", second.jar)) === "not_found" && (await row(asHostOf)).stage === "waiting");
      await db.update(schema.user).set({ pausedAt: now }).where(eq(schema.user.id, cust.id));
      check("a paused person can still read their own request", (await requestPage(freeId, cust.jar)).reply.status === 200);
      await db.update(schema.user).set({ pausedAt: null }).where(eq(schema.user.id, cust.id));
    }

    // ----------------------------------------------------------------------
    console.log("\n5. A paid request: the card step, where only Stripe's word counts");
    {
      const slot = nextPaid();
      const s = await okSummary(noor.handle, slot, second.jar);
      const sent = await send(noor.handle, s, second.jar);
      const id = (sent.json as AppBookSent | null)?.id ?? "";
      let made1 = await row(id);
      check("a paid request waits for its card: nothing has gone to the host", sent.status === 200 && made1?.stage === "card" && made1.requestedAt === null && made1.totalCents === 4000 && made1.freeCancelMinutes === 60, `${sent.status} ${sent.text.slice(0, 160)}`);
      check("the tick is recorded with the wording's version, and Stripe's step is made", made1?.cardConsentVersion === CARD_CONSENT_VERSION && made1.cardConsentAt !== null && Boolean(made1.stripeSetupIntentId));
      check("nobody's time is taken yet, and no email has gone", !(await busyOf(second.id)).some((b) => b.bookingId === id) && (await emailsTo(second.email, `Your request to ${noor.displayName} was sent`)) === 0);
      const page = (await requestPage(id, second.jar)).body;
      check("its page shows the card step with no sentence at all: none above it, none under \"My card\", no \"enter your card by\"", page?.stage === "card" && page.stageWords === "" && typeof page.card?.publishableKey === "string" && page.card.publishableKey.startsWith("pk_") && page.card?.title === "My card" && page.card.words === "" && page.card.button === "Request to book" && page.card.deadline.length === 0 && keys(page.card) === "button,checkAgain,deadline,givenUp,heading,notConfirmed,notSaved,publishableKey,title,words" && page.card.checkAgain === "Check again" && page.refreshSeconds === 30 && page.takeBack === null && page.takeBackSure === null && page.hearBy === null, keys(page?.card));
      check("a request that was not sent yet offers no report", page?.report === null);
      // Her confirmed account stood at the card step too (plans/62, decision 28). The founder took it off on 14 December 2026
      // (plans/120, decision 19): with or without a confirmed account the card step carries no heading, in the app and on the website.
      check("with no confirmed account to show, the card step carries no heading", page?.card?.heading === null);
      await db.insert(schema.socialAccounts).values({ userId: noor.id, network: "youtube", nameTyped: `abcard${RUN}`, nameKey: `abcard${RUN}`, url: `https://example.test/youtube/abcard${RUN}`, code: "check", codeExpiresAt: new Date(Date.now() + 86_400_000), claimedAt: new Date(), confirmedAt: new Date() });
      const headedCard = (await requestPage(id, second.jar)).body?.card;
      const webCard = (await asBrowser(`/bookings/${id}`, { jar: second.jar })).text;
      await db.delete(schema.socialAccounts).where(eq(schema.socialAccounts.userId, noor.id));
      check("and none with one either: the card step is headed \"Call request to …\" and names no account, in the app and on the website's page", headedCard !== null && headedCard !== undefined && headedCard.heading === null && !webCard.includes(`abcard${RUN}`) && webCard.includes(`Call request to ${noor.displayName}`), JSON.stringify(headedCard?.heading));
      check("the price line says the most it can cost", page?.price.words === "$40.00");

      const card = await step(id, "card", second.jar);
      const c = card.json as AppCardStep;
      if (card.status !== 200) throw new Error("The app at " + BASE + " did not hand out a card step (" + card.status + "). Stopping: what it made at Stripe cannot be checked.");
      // The app this tool talks to must be on Stripe's test key too. Anything else: stop here, before more is made.
      // And on this tool's own test account: what this tool confirms and removes at Stripe must be what the app made there.
      if (card.status === 200 && (!String(c.publishableKey).startsWith("pk_test_") || c.publishableKey !== process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY)) throw new Error("The app at " + BASE + " is not using this tool's Stripe test key (.env.local). Stopping.");
      check("the card sheet gets what it needs, and nothing else", card.status === 200 && keys(c) === "clientSecret,merchant,publishableKey" && /^seti_[A-Za-z0-9]+_secret_[A-Za-z0-9]+$/.test(c.clientSecret) && c.publishableKey.startsWith("pk_test_") && c.merchant === APP_NAME, `${card.status} ${keys(c)}`);
      check("and the secret is never kept on the way", String(card.headers["cache-control"]).includes("no-store"));
      check("nobody else gets it: somebody else, nobody, a browser", refusal(await step(id, "card", cust.jar)) === "not_found" && refusal(await step(id, "card")) === "not_signed_in" && refusal(await asBrowser(`/api/app/bookings/${id}/card`, { jar: second.jar, body: {} })) === "not_the_app");
      check("a step that does not exist is not found", refusal(await step(id, "charge", second.jar)) === "not_found");
      // Stripe's step is made again when it is missing (Stripe had not answered when the request was made).
      const stepId = made1.stripeSetupIntentId;
      await db.update(schema.bookings).set({ stripeSetupIntentId: null }).where(eq(schema.bookings.id, id));
      const remade = await step(id, "card", second.jar);
      made1 = await row(id);
      check("a card step that was never made is made when asked for, and it is the same one step", remade.status === 200 && made1.stripeSetupIntentId === stepId && (remade.json as AppCardStep).clientSecret === c.clientSecret);

      const early = await step(id, "card-saved", second.jar);
      check("saying 'the card is saved' before it is changes nothing", early.status === 200 && (early.json as AppBooking).stage === "card" && (await row(id)).stage === "card");
      // A card the bank refuses: Stripe does not save it.
      await stripe().setupIntents.confirm(stepId!, { payment_method: "pm_card_chargeDeclined", return_url: "https://example.com/return" }).catch(() => undefined);
      const refusedCard = await step(id, "card-saved", second.jar);
      check("after a refused card, nothing is sent either", (refusedCard.json as AppBooking).stage === "card" && (await row(id)).requestedAt === null);
      check("somebody else cannot say it for them", refusal(await step(id, "card-saved", cust.jar)) === "not_found");

      await stripe().setupIntents.confirm(stepId!, { payment_method: "pm_card_visa", return_url: "https://example.com/return" });
      const saved = await step(id, "card-saved", second.jar);
      const after = saved.json as AppBooking;
      made1 = await row(id);
      check("once Stripe says the card is saved, the request goes to the host", saved.status === 200 && after.stage === "waiting" && made1.stage === "waiting" && made1.requestedAt !== null && Boolean(made1.stripePaymentMethodId), `${saved.status} ${after.stage}`);
      check("the answer is the request's page as it stands now", keys(after) === keys(page) && after.card === null && after.takeBack === "Cancel request" && after.hearBy?.at === made1.respondBy?.toISOString() && after.waitingWords === null);
      check("with the website's deadline for the answer, and no time to pay by before the host's yes (plans/101, rule 3)", made1.payBy === null && Math.abs((made1.respondBy?.getTime() ?? 0) - answerDeadline({ startsAt: new Date(slot), requestedAt: made1.requestedAt! }).getTime()) < 1000);
      check("the customer's time is kept, and no email is written about it (plans/140)", (await busyOf(second.id)).some((b) => b.bookingId === id) && (await emailsTo(second.email, `Your request to ${noor.displayName} was sent`)) === 0);
      const repeat = await step(id, "card-saved", second.jar);
      check("said again, nothing changes and still no email", (repeat.json as AppBooking).stage === "waiting" && (await emailsTo(second.email, `Your request to ${noor.displayName} was sent`)) === 0);
      check("a request that is sent needs no card any more", sentence(await step(id, "card", second.jar)) === "This request does not need a card any more.");

      // The card he typed is now one of his cards (plans/121-saved-cards.md): the next request goes with it in one step.
      {
        const cards = (await asApp("/api/app/cards", { jar: second.jar })).json as AppCards;
        const mine = cards.cards[0];
        check('"My cards" over the app door: the card he typed, by Stripe\'s own words for it, used first', cards.title === "My cards" && cards.cards.length === 1 && mine.label === "Visa ending 4242" && mine.first && !mine.expired && /^expires \d\d\/\d\d$/.test(mine.line), JSON.stringify(cards).slice(0, 300));
        check("nobody else reads them, and somebody else has none", ((await asApp("/api/app/cards", { jar: cust.jar })).json as AppCards).cards.every((card) => card.id !== mine.id) && (await asApp("/api/app/cards", {})).status !== 200);
        const nextS = await okSummary(noor.handle, nextPaid(), second.jar);
        check("the next summary offers that card, with the words for it", nextS.card?.saved.length === 1 && nextS.card.saved[0].id === mine.id && nextS.card.saved[0].label === "Visa ending 4242" && nextS.card.saved[0].terms.includes("to charge your Visa ending 4242 up to $40.00"), JSON.stringify(nextS.card?.saved).slice(0, 300));
        const notHis = await send(noor.handle, await okSummary(noor.handle, nextS.startsAt, cust.jar), cust.jar, { savedCardId: mine.id });
        check("somebody else cannot ask with his card: nothing is made", sentence(notHis) === "That card is no longer in your account. Choose another.", `${notHis.status} ${sentence(notHis)}`);
        const oneStep = await send(noor.handle, nextS, second.jar, { savedCardId: mine.id });
        const oneId = (oneStep.json as AppBookSent | null)?.id ?? "";
        const oneRow = oneId ? await row(oneId) : null;
        check("with his saved card the request is sent in the one step: no card step, and the card on it", oneStep.status === 200 && oneRow?.stage === "waiting" && oneRow.requestedAt !== null && oneRow.stripePaymentMethodId === made1.stripePaymentMethodId && oneRow.stripeSetupIntentId === null, `${oneStep.status} ${oneRow?.stage}`);
        const foreign = await asApp(`/api/app/cards/${mine.id}/remove`, { jar: cust.jar, body: {} });
        check("somebody else cannot remove it", (foreign.json as AppCards | null)?.said === "That card is no longer in your account." && ((await asApp("/api/app/cards", { jar: second.jar })).json as AppCards).cards.length === 1);
        await db.update(schema.bookings).set({ stage: "taken_back", endedAt: new Date() }).where(eq(schema.bookings.id, oneId));
        await db.delete(schema.busyEntries).where(eq(schema.busyEntries.bookingId, oneId));
      }

      // The card step lasts as long as the customer was told. Past it nothing can be entered or sent on, also in
      // the moments before the helper has ended the request.
      {
        const lateS = await okSummary(noor.handle, nextPaid(), third.jar);
        const lateId = ((await send(noor.handle, lateS, third.jar)).json as AppBookSent).id;
        const lateRow = await row(lateId);
        await db.update(schema.bookings).set({ createdAt: new Date(Date.now() - (LIMITS.cardStepMinutes + 1) * MINUTE) }).where(eq(schema.bookings.id, lateId));
        const latePage = (await requestPage(lateId, third.jar)).body;
        check("past its time the request's page offers no card step, says why in place of 'enter your card', and asks again by itself", latePage?.stage === "card" && latePage.card === null && latePage.stageWords === "The time to enter a card for this request has passed. Nothing was sent." && latePage.reason === null && latePage.refreshSeconds === 20, JSON.stringify(latePage).slice(0, 200));
        const lateWeb = await asBrowser(`/bookings/${lateId}`, { jar: third.jar });
        // What the page shows (its own bookkeeping, which repeats the words for the browser, is left out).
        const lateShown = lateWeb.text.replace(/<script[\s\S]*?<\/script>/g, "").replace(/<[^>]+>/g, " ");
        check("the website's page says the same and shows no card form", lateWeb.status === 200 && lateShown.split("The time to enter a card for this request has passed. Nothing was sent.").length === 2 && !lateShown.includes("Almost there") && lateShown.includes("Choose the time again") && !lateShown.includes("Request to book") && !lateShown.includes("The card form could not be loaded"), `${lateWeb.status} ${lateShown.split("The time to enter a card").length - 1} ${lateShown.includes("Almost there")}`);
        check("and the card sheet is refused", sentence(await step(lateId, "card", third.jar)) === "The time to enter a card for this request has passed. Nothing was sent.");
        // Even a card that Stripe has saved by then sends nothing: the request ends, and the helper removes the card.
        await stripe().setupIntents.confirm(lateRow.stripeSetupIntentId!, { payment_method: "pm_card_visa", return_url: "https://example.com/return" });
        const lateSaved = await step(lateId, "card-saved", third.jar);
        const ended = lateSaved.json as AppBooking;
        check("a card saved after the time sends nothing: the request ends, in the helper's own words", lateSaved.status === 200 && ended.stage === "ran_out" && ended.reason === "Reason: the card was not entered in time." && (await row(lateId)).requestedAt === null && (await emailsTo(third.email, `Your request to ${noor.displayName} was sent`)) === 0, `${lateSaved.status} ${ended.stage} ${ended.reason}`);

        // Requests standing at the card step are counted: they cannot be made without end.
        const drafts: string[] = [];
        for (let i = 0; i < LIMITS.cardStepsOpen; i++) {
          const made2 = await send(noor.handle, await okSummary(noor.handle, nextPaid(), third.jar), third.jar);
          drafts.push((made2.json as AppBookSent | null)?.id ?? "");
        }
        const over = await send(noor.handle, await okSummary(noor.handle, nextPaid(), third.jar), third.jar);
        check(`${LIMITS.cardStepsOpen} requests can stand at the card step, and the next is refused`, drafts.every((id) => /^[0-9a-f-]{36}$/.test(id)) && sentence(over) === "You have several requests waiting for their card. Finish one of them first, or wait until they have ended.", sentence(over));
        check("nothing was made for the one refused", (await db.select().from(schema.bookings).where(and(eq(schema.bookings.customerId, third.id), eq(schema.bookings.stage, "card")))).length === LIMITS.cardStepsOpen);
        // One whose time is up no longer stands at the card step, also before the helper has ended it.
        await db.update(schema.bookings).set({ createdAt: new Date(Date.now() - (LIMITS.cardStepMinutes + 1) * MINUTE) }).where(eq(schema.bookings.id, drafts[1]));
        const room = await send(noor.handle, await okSummary(noor.handle, nextPaid(), third.jar), third.jar);
        check("a request whose card time is up no longer counts as standing there", room.status === 200, sentence(room));

        // A call asked for "now" (begun on the website) at its card step, while "available now" is switched off for the apps.
        const [instant] = await db
          .insert(schema.bookings)
          .values({ hostId: noor.id, customerId: cust.id, startsAt: new Date(Date.now() + 5 * MINUTE), endsAt: new Date(Date.now() + 35 * MINUTE), lengthMinutes: 30, breakMinutes: 5, pricePer15Cents: 2000, totalCents: 4000, freeCancelMinutes: 0, note: "", stage: "card", source: "now", requestKey: randomUUID(), cardConsentVersion: CARD_CONSENT_VERSION, cardConsentAt: now })
          .returning();
        check("a call asked for now can have its card entered from the app while that is switched on", (await requestPage(instant.id, cust.jar)).body?.card !== null);
        await setSwitches({ appAvailableNow: false });
        const offPage = await requestPage(instant.id, cust.jar);
        check("with 'available now' switched off for the apps, its page can be read but offers no card step", offPage.reply.status === 200 && offPage.body?.stage === "card" && offPage.body.card === null);
        check("and neither card address sends it on", refusal(await step(instant.id, "card", cust.jar)) === "switched_off" && refusal(await step(instant.id, "card-saved", cust.jar)) === "switched_off" && (await row(instant.id)).stage === "card" && (await row(instant.id)).stripeSetupIntentId === null);
        check("an ordinary request's card step is not touched by that switch", (await requestPage(drafts[0], third.jar)).body?.card !== null);
        await restoreSwitches();
      }

      // ----------------------------------------------------------------------
      console.log("\n6. Taking a request back");
      check("somebody else, nobody and a browser cannot take it back", refusal(await step(id, "take-back", cust.jar)) === "not_found" && refusal(await step(id, "take-back")) === "not_signed_in" && refusal(await asBrowser(`/api/app/bookings/${id}/take-back`, { jar: second.jar, body: {} })) === "not_the_app" && (await row(id)).stage === "waiting");
      await db.update(schema.user).set({ pausedAt: now }).where(eq(schema.user.id, second.id));
      const back = await step(id, "take-back", second.jar);
      await db.update(schema.user).set({ pausedAt: null }).where(eq(schema.user.id, second.id));
      const b = back.json as AppBooking;
      check("the customer takes it back (a paused person too), and is told nothing was held", back.status === 200 && b.stage === "taken_back" && b.stageWords === "You cancelled this request." && b.notice === "Your request was cancelled. Nothing was held or charged." && b.takeBack === null && b.refreshSeconds === null, back.text.slice(0, 160));
      check("their time is free again", (await row(id)).stage === "taken_back" && !(await busyOf(second.id)).some((entry) => entry.bookingId === id));
      check("it cannot be taken back twice", sentence(await step(id, "take-back", second.jar)) === "This request can no longer be cancelled.");
      await runBookingJobs(new Date());
      made1 = await row(id);
      const method = await stripe().paymentMethods.retrieve((saved.json ? (await stripe().setupIntents.retrieve(stepId!)).payment_method : null) as string);
      // The card was typed under the wording that keeps it (plans/121-saved-cards.md): the request forgets it, and it stays in the person's cards.
      const [keptCard] = await db.select().from(schema.savedCards).where(eq(schema.savedCards.stripePaymentMethodId, method.id));
      check("after the helper's clean-up the request has forgotten the card, which stays in the person's cards and at Stripe", made1.stripeSetupIntentId === null && made1.stripePaymentMethodId === null && method.customer !== null && keptCard?.userId === second.id && keptCard.removedAt === null, `${made1.stripeSetupIntentId} ${method.customer}`);
      // He removes it himself, from the phone app. No request of his names it any more, so it is deleted at Stripe too.
      const gone = (await asApp(`/api/app/cards/${keptCard.id}/remove`, { jar: second.jar, body: {} })).json as AppCards;
      check("he removes the card in the app: the list is empty, and he is told", gone.cards.length === 0 && gone.said === "Card removed.", gone.said);
      const afterGone = await send(noor.handle, await okSummary(noor.handle, nextPaid(), second.jar), second.jar, { savedCardId: keptCard.id });
      check("a removed card sends nothing new", sentence(afterGone) === "That card is no longer in your account. Choose another.", sentence(afterGone));
      await runBookingJobs(new Date());
      const [left] = await db.select().from(schema.savedCards).where(eq(schema.savedCards.id, keptCard.id));
      check("and the helper deletes it at Stripe", left?.deletedAt !== null && (await stripe().paymentMethods.retrieve(method.id)).customer === null, String(left?.deletedAt));
    }

    // ----------------------------------------------------------------------
    console.log("\n7. The identity check");
    {
      const fresh = await newPerson("fresh");
      const read = async (jar?: Jar) => {
        const reply = await asApp("/api/app/identity", { jar });
        return { reply, body: reply.status === 200 ? (reply.json as AppIdentity) : null };
      };
      check("nobody signed in, and a browser, get nothing", refusal((await read()).reply) === "not_signed_in" && refusal(await asBrowser("/api/app/identity", { jar: fresh.jar })) === "not_the_app" && refusal(await asBrowser("/api/app/identity/start", { jar: fresh.jar, body: {} })) === "not_the_app");
      const before = await read(fresh.jar);
      check("someone who never did it: what it is and the button, and no count of tries before one is used", before.body?.passed === false && before.body.pending === false && before.body.title === "Verify who I am" && before.body.words.length === 1 && before.body.words[0] === "To confirm who you are and that you are 18 or older, follow Stripe's identity confirmation steps." && before.body.button === "Verify who I am" && before.body.tries === null, JSON.stringify(before.body).slice(0, 200));
      // The Identity Check Notice in effect (plans/46-agreements-live.md, decision 9). Since plans/176, part 4, the app
      // shows one small line with a link to it (`agreeLine`); the notice in full and the old box's sentence are still
      // sent, for a copy of the app from before then, which shows its button only with them.
      check("the first sentence comes once more with the mark around \"Stripe\", for the link the app draws", before.body?.whatLine === "To confirm who you are and that you are 18 or older, follow <stripe>Stripe</stripe>'s identity confirmation steps.");
      check("under the button stands one small line, whose marked words are the link to the notice", before.body?.agreeLine === "By continuing you agree to the <notice>Identity Check Notice</notice>.");
      // Someone who has agreed already (a host, with the Host Agreement) is told so, and the app draws no line for them.
      check("he has not agreed to the notice yet, and the app is told so: it draws the line", before.body?.agreed === false);
      const { currentVersion, linkFor, textOf, versionHref } = await import("../src/legal/registry");
      const { parse } = await import("../src/legal/parse");
      const due = currentVersion("identity-check-notice", new Date());
      const notice = before.body?.notice ?? null;
      // The whole text, piece for piece, as the website's own reader gives it for the version in effect.
      const whole = parse(textOf("identity-check-notice", due.version) ?? "", linkFor);
      check("for an older copy of the app the notice in effect is still sent whole (every piece of the website's text), with the address of exactly that version", notice?.name === "identity-check-notice" && notice.version === due.version && notice.href === versionHref("identity-check-notice", due.version) && notice.title.startsWith("Identity Check Notice") && notice.agree === "By continuing you agree to the Identity Check Notice." && whole.blocks.length > 5 && whole.problems.length === 0 && JSON.stringify(notice.blocks) === JSON.stringify(whole.blocks), `${notice?.version} ${notice?.blocks.length} of ${whole.blocks.length}`);
      const agreed = [{ name: "identity-check-notice", version: due.version }];
      const acceptedLines = () => db.select().from(schema.agreementAcceptances).where(and(eq(schema.agreementAcceptances.userId, fresh.id), eq(schema.agreementAcceptances.document, "identity-check-notice")));
      // Pressing the button is the agreement, and the app must say which notice it showed.
      for (const [label, body] of [
        ["without saying which notice it showed", { own: true }],
        ["naming an older version of the notice", { own: true, agreements: [{ name: "identity-check-notice", version: "2020-01-01" }] }],
        ["naming another document", { own: true, agreements: [{ name: "terms-of-service", version: due.version }] }],
      ] as const) {
        const tried = await asApp("/api/app/identity/start", { jar: fresh.jar, body });
        check(`a check is not started ${label}: refused in the website's sentence, with no check of this person's and no line of agreement written down`, refusal(tried) === "not_valid" && sentence(tried) === "These documents have changed since this page was opened. Please read them again." && (await db.select().from(schema.identityChecks).where(eq(schema.identityChecks.userId, fresh.id))).length === 0 && (await acceptedLines()).length === 0, `${tried.status} ${tried.text.slice(0, 120)}`);
      }
      check("it has exactly the parts the app knows, and is not kept on the way", keys(before.body) === "agreeLine,agreed,button,notice,own,passed,pending,refused,small,title,tries,waiting,whatLine,words" && keys(before.body?.notice) === "agree,blocks,href,name,open,title,version" && String(before.reply.headers["cache-control"]).includes("no-store"));
      // The promise that the check is the person's own (plans/62-stand-in-hosts.md, part 2, decision 23) is no longer
      // a box to tick (plans/176, part 4): it stands in the notice the press agrees to. Its sentence is still sent, for
      // an older copy of the app.
      check("the old box's sentence is still sent for an older copy of the app, and the notice in effect holds that sentence", before.body?.own === "I am doing this check myself, with my own ID. If I host calls, I am the person customers will see on them. If someone else manages my page, they must hand this step to me." && (textOf("identity-check-notice", due.version) ?? "").replace(/\s+/g, " ").includes(before.body.own));
      // No tick is asked for: the press with the notice it was shown starts the check. (An older copy still sends
      // `own: true`, as the later presses here do; it is not read.)
      const started = await asApp("/api/app/identity/start", { jar: fresh.jar, body: { agreements: agreed } });
      const url = (started.json as AppIdentityStart | null)?.url ?? "";
      const checks = await db.select().from(schema.identityChecks).where(eq(schema.identityChecks.userId, fresh.id));
      check("starting it answers with Stripe's own page, and the check is this person's", started.status === 200 && keys(started.json) === "check,url" && (started.json as AppIdentityStart).check === checks[0]?.id && new URL(url).protocol === "https:" && new URL(url).hostname.endsWith(".stripe.com") && checks.length === 1 && checks[0].status === "started", `${started.status} ${keys(started.json)}`);
      const lines = await acceptedLines();
      check("the agreement to the notice is written down, once, and the check's own line keeps the notice's version", lines.length === 1 && lines[0].version === due.version && lines[0].occasion === "identity_check" && checks[0]?.noticeVersion === due.version, JSON.stringify(lines.map((l) => [l.version, l.occasion])));
      const session = await stripe().identity.verificationSessions.retrieve(checks[0].stripeSessionId);
      check("at Stripe it names this person, and nobody else", session.metadata?.userId === fresh.id);
      const during = await read(fresh.jar);
      // A check that was opened and not sent in is said nowhere and is no used try (plans/200-confirm-id-where-you-book.md, rule 1).
      check("while it is opened and not sent in, the page is as before: the button, no count of tries, and nothing about a check being looked at", during.body?.passed === false && during.body.pending === false && during.body.words.length === 1 && during.body.button === "Verify who I am" && during.body.tries === null && during.body.notice?.version === due.version, JSON.stringify(during.body).slice(0, 200));
      check("somebody else's page knows nothing of it", (await read(cust.jar)).body?.passed === true && (await read(second.jar)).body?.pending === false);

      // The page Stripe sends the person to: for anyone, saying nothing about anyone.
      const done = await asBrowser("/identity/done");
      const doneAs = await asBrowser("/identity/done?next=https://example.com/&user=" + fresh.id, { jar: cust.jar });
      const visible = (html: string) => html.replace(/<script[\s\S]*?<\/script>/g, "").replace(/<[^>]+>/g, " ");
      check("the page Stripe sends people to opens for a browser that never signed in", done.status === 200 && done.text.includes(`Return to the ${APP_NAME} app`) && done.text.includes('href="connect://identity"'));
      // The one button "Confirm my ID and set up payouts" asks for the other fixed page (plans/176, part 3): the same
      // page, whose link opens no screen of the app, so the app stays where the button was pressed.
      const stay = await asBrowser("/identity/done/stay");
      check("the page for the one button is the same page, with the fixed link that opens no screen", stay.status === 200 && stay.text.includes(`Return to the ${APP_NAME} app`) && stay.text.includes('href="connect://stay"') && !stay.text.includes('href="connect://identity"'));
      // (What is looked at is what the page shows. The address asked for is also in the page's own bookkeeping, as on every page of the site.)
      const shown = visible(doneAs.text);
      check("it shows nobody, whoever is signed in to that browser and whatever its address carries", doneAs.status === 200 && !shown.includes(cust.name) && !shown.includes("example.com") && !shown.includes(fresh.id) && !/href="[^"]*example\.com/.test(doneAs.text) && shown.trim() === visible(done.text).trim(), shown.replace(/\s+/g, " ").slice(0, 200));
      check("and opening it changed nothing", (await db.select().from(schema.identityChecks).where(eq(schema.identityChecks.userId, fresh.id)))[0].status === "started");

      // The outcomes (pretended: this tool cannot hold an ID up to a camera).
      await db.update(schema.identityChecks).set({ status: "verified", adult: true }).where(eq(schema.identityChecks.userId, fresh.id));
      const passed = await read(fresh.jar);
      check("passed: it says so, and offers nothing more", passed.body?.passed === true && passed.body.words.length === 1 && passed.body.words[0] === "Done. Your identity is confirmed." && passed.body.button === null && passed.body.tries === null && passed.body.notice === null);
      check("a check cannot be started again after passing", sentence(await asApp("/api/app/identity/start", { jar: fresh.jar, body: { agreements: agreed, own: true } })) === "You have already passed the identity check.");
      const s = await summary(maya.handle, nextFree(), fresh.jar);
      check("and the summary of a free call now opens for them", s.body?.kind === "ok");
      // Out of tries.
      const spent = await newPerson("spent");
      await db.insert(schema.identityChecks).values([1, 2, 3].map((n) => ({ userId: spent.id, stripeSessionId: `vs_check_${RUN}_spent${n}`, status: "failed", checkedAt: now })));
      // (Their checks are not at Stripe, so asking Stripe about them fails, and what is known stays.)
      const out = await read(spent.jar);
      check("out of tries: it says to write to us, and offers no button", out.body?.passed === false && out.body.button === null && out.body.tries === null && out.body.notice === null && out.body.words.includes("You have used all 3 tries. Please write to us."), JSON.stringify(out.body).slice(0, 200));
      check("and none can be started", sentence(await asApp("/api/app/identity/start", { jar: spent.jar, body: { agreements: agreed, own: true } })) === "You have used all your tries. Please write to us.");
      // One ID, one account (plans/86-one-id-one-account.md). Pretended: a check of this person's that was refused
      // because its ID is linked to another account, as the saving step writes it (the mark on the check's line, and
      // the line that links the mark to the other account).
      {
        // (More people sign up here than the app lets one address do in a row: the count of attempts is emptied, as further down.)
        await db.delete(schema.rateLimit);
        const twin = await newPerson("idtwin");
        const holder = await person("idholder");
        const mark = `test:check-${RUN}-twin`;
        await db.insert(schema.identityChecks).values({ userId: holder.id, stripeSessionId: `vs_check_${RUN}_holder`, status: "verified", adult: true, idMark: mark, checkedAt: now });
        await db.insert(schema.idClaims).values({ mark, userId: holder.id });
        await db.insert(schema.identityChecks).values({ userId: twin.id, stripeSessionId: `vs_check_${RUN}_twin`, status: "same_id", adult: true, idMark: mark, checkedAt: now });
        const refused = await read(twin.jar);
        check("a check refused because its ID is linked to another account: the sentence in a field of its own, naming nobody, and the try is used", refused.body?.passed === false && refused.body.refused === `This ID is already linked to another ${APP_NAME} account. One person can have one account. We have sent an email to that account's address, so you can find it. If you cannot use that account, write to us.` && !JSON.stringify(refused.body).includes(holder.email) && !JSON.stringify(refused.body).includes(holder.name) && refused.body.tries === "2 of 3 tries left" && refused.body.button === "Verify who I am" && !refused.body.words.includes(refused.body.refused), JSON.stringify(refused.body).slice(0, 200));
        await db.update(schema.user).set({ closedAt: now }).where(eq(schema.user.id, holder.id));
        const gone = await read(twin.jar);
        check("when the other account is closed, it says only that the ID cannot be used", gone.body?.refused === `This ID cannot be used for a new ${APP_NAME} account. If you think this is a mistake, write to us.`);
        // The other account lets the ID go (as its deletion does): the refused check passes on the next look, with nothing asked of Stripe.
        await db.delete(schema.idClaims).where(eq(schema.idClaims.mark, mark));
        const later = await read(twin.jar);
        const [claim] = await db.select().from(schema.idClaims).where(eq(schema.idClaims.mark, mark));
        check("once the ID is free, the next look passes that check by itself and links the ID to this person", later.body?.passed === true && later.body.refused === null && later.body.button === null && claim?.userId === twin.id);
        await db.delete(schema.rateLimit);
        const blurry = await newPerson("idblurry");
        await db.insert(schema.identityChecks).values({ userId: blurry.id, stripeSessionId: `vs_check_${RUN}_blurry`, status: "unreadable", checkedAt: now });
        const unread = await read(blurry.jar);
        check("a check whose ID number could not be read: it says so, and no try is used", unread.body?.passed === false && unread.body.refused === "We could not read the number on this ID. Please try again, or use another ID (a passport, a driving licence or an ID card). This did not use up one of your tries." && unread.body.tries === null && unread.body.button !== null);
        check("someone with nothing refused gets no such sentence", before.body?.refused === null && passed.body?.refused === null);
      }
      // A paused account (an "under 18" result pauses it) is told so, and is offered no check.
      await db.update(schema.user).set({ pausedAt: now }).where(eq(schema.user.id, spent.id));
      check("a paused account is told that it is paused, not where the check stands", refusal((await read(spent.jar)).reply) === "paused");
      check("and a paused account starts no check", refusal(await asApp("/api/app/identity/start", { jar: spent.jar, body: { agreements: agreed, own: true } })) === "paused");
      await db.update(schema.user).set({ pausedAt: null }).where(eq(schema.user.id, spent.id));
      // Cancel the open check at Stripe, so nothing of this run stays open there.
      await stripe().identity.verificationSessions.cancel(checks[0].stripeSessionId).catch(() => undefined);
    }

    // ----------------------------------------------------------------------
    console.log("\n8. While a pause or a block is not tidied up yet, and a refusal that names no cause (part 09a)");
    {
      // (plans/45-phone-apps/09a-what-is-built-put-right.md, decisions 5 and 6. A pause and a block are written
      // straight into the database here, so the step that ends the requests of the people concerned has not run.)
      const { STOPPED_IN_APP, STOPPED_WHILE_OPEN } = await import("../src/lib/disputes/paying");
      const { whileDisputed } = await import("./stopped-customer");
      const GONE = "This request is no longer available.";
      const guest = await newPerson("guest");
      await passId(guest.id);
      const self = (await db.select().from(schema.hostProfiles).where(eq(schema.hostProfiles.userId, second.id)))[0];
      const selfTimes = await openTimes(self.handle, guest.jar);
      const sentTo = await send(self.handle, await okSummary(self.handle, selfTimes[14], guest.jar), guest.jar);
      const id = (sentTo.json as AppBookSent | null)?.id ?? "";
      if (!id) throw new Error(`The request for part 8 could not be made: ${sentTo.status} ${sentTo.text.slice(0, 160)}`);
      // A second request to the same host, for her to decline while her own account is paused.
      const sentToo = await send(self.handle, await okSummary(self.handle, selfTimes[17], guest.jar), guest.jar);
      const declineId = (sentToo.json as AppBookSent | null)?.id ?? "";
      if (!declineId) throw new Error(`The second request for part 8 could not be made: ${sentToo.status} ${sentToo.text.slice(0, 160)}`);
      /** Whether this very request's page was really read, and offers the card step with its button. (A reading that failed, or of something else, offers nothing.) */
      const offersCard = async (bookingId: string, jar: Jar) => {
        const page = (await requestPage(bookingId, jar)).body;
        const card = page?.card ?? null;
        return page !== null && page.id === bookingId && page.stage === "card" && card !== null && typeof card === "object" && card.button === "Request to book" && typeof card.title === "string" && card.title !== "";
      };
      const setPaused = (userId: string, on: boolean) => db.update(schema.user).set({ pausedAt: on ? new Date() : null }).where(eq(schema.user.id, userId));
      /** A page whose details are withheld: the one sentence, a heading that names nobody, no step, and none of the other person's names anywhere in the answer. */
      const withheld = (reply: Reply, otherNames: string[]) => {
        const page = reply.status === 200 ? (reply.json as AppBooking) : null;
        if (!page || page.stageWords !== GONE || page.title !== "A request for a call" || page.hostHandle !== null || page.reason !== null) return false;
        if (page.hearBy !== null || page.card !== null || page.takeBack !== null || page.takeBackSure !== null || page.waitingWords !== null || page.refreshSeconds !== null) return false;
        const host = page.host;
        if (host !== null && !(host.customerName === "" && host.known === false && host.rating === null && host.ratingWords === null && host.idConfirmed === false && host.words === null && host.note === null && host.answer === null && host.photoId === null)) return false;
        return otherNames.every((name) => !reply.text.includes(name));
      };

      // A customer paused a moment ago.
      await setPaused(guest.id, true);
      const own = await requestPage(id, guest.jar);
      check(
        "a customer paused a moment ago still reads their own request, and is offered only what a paused person may do there: cancel it (\"Report\" and \"Block\" are on the host's page)",
        own.body?.stageWords === "Sent. Waiting for the host's answer." && own.body.title === `Call request to ${self.displayName}` && own.body.takeBack !== null && own.body.card === null && own.body.report === null && own.body.block === null,
        own.reply.text.slice(0, 200),
      );
      const herPage = await asApp(`/api/app/hosts/${self.handle}`, { jar: guest.jar });
      check("and the host's page offers the paused customer to report it and to block her", herPage.status === 200 && (herPage.json as { report?: string | null; block?: { label?: string } | null }).block?.label === `Block ${self.displayName}` && (herPage.json as { report?: string | null }).report === "Report this page", herPage.text.slice(0, 160));
      const hostLooks = await requestPage(id, second.jar);
      check("the host, asking for that request directly, is told it is no longer available: no name in any field, and no step", withheld(hostLooks.reply, [guest.name]) && hostLooks.body?.role === "host", hostLooks.reply.text.slice(0, 240));
      check('"Report" and "Block" are still there for her, under labels that name nobody', hostLooks.body?.report === "Report this person" && hostLooks.body.block?.label === "Block this person" && hostLooks.body.block.sure.startsWith("This person and you will have no more calls with each other"), JSON.stringify([hostLooks.body?.report, hostLooks.body?.block]));
      const noNote = await asApp(`/api/app/bookings/${id}/note`, { jar: second.jar, body: { text: "Written during the pause.", shown: null } });
      check("the note that hangs on the request is not taken while its details are withheld, and nothing is written", refusal(noNote) === "not_valid" && sentence(noNote) === `${GONE} Nothing was saved. What you typed is still in the box.` && (await db.select().from(schema.hostNotes).where(eq(schema.hostNotes.hostId, second.id))).length === 0, sentence(noNote));
      check("accepting it is refused by the step itself", sentence(await step(id, "accept", second.jar)) === "This customer's account is no longer active." && (await row(id)).stage === "waiting");
      await setPaused(guest.id, false);

      // A host paused a moment ago.
      await setPaused(second.id, true);
      const hers = await requestPage(id, second.jar);
      const offered = hers.body?.host?.answer ?? null;
      check("a host paused a moment ago still reads the request, and is offered declining only: no Accept, which the address refuses", hers.body?.role === "host" && hers.body.host?.customerName === guest.name && offered !== null && offered.accept === null && offered.decline === "Decline" && offered.kind === "booked" && refusal(await step(id, "accept", second.jar)) === "paused" && (await row(id)).stage === "waiting", JSON.stringify(hers.body?.host).slice(0, 300));
      const declined = await step(declineId, "decline", second.jar);
      const declinedPage = declined.status === 200 ? (declined.json as AppBooking) : null;
      check("and she can decline from the phone while paused: the request is declined, and the answer is its page as it stands", declinedPage !== null && declinedPage.stage === "declined" && declinedPage.stageWords === "You declined this request." && declinedPage.host?.answer === null && (await row(declineId)).stage === "declined", `${declined.status} ${declined.text.slice(0, 160)}`);
      const custLooks = await requestPage(id, guest.jar);
      check("her customer, asking for the request directly, is told it is no longer available: no name, no host's page, nothing to take back", withheld(custLooks.reply, [self.displayName, self.handle]) && custLooks.body?.role === "customer" && custLooks.body.host === null, custLooks.reply.text.slice(0, 240));
      check('and can still report or block, under labels that name nobody', custLooks.body?.report === "Report this person" && custLooks.body.block?.label === "Block this person");
      // Her own pause keeps her own things for her only while it is the ONE thing in the way. With the customer's
      // account paused as well, or a block between the two, it gives her nothing of the customer: no name, no words,
      // no note, and no note can be saved.
      await setPaused(guest.id, true);
      const bothPaused = await requestPage(id, second.jar);
      const noteBoth = await asApp(`/api/app/bookings/${id}/note`, { jar: second.jar, body: { text: "Written while both are paused.", shown: null } });
      check("a paused host whose customer is paused too is told the request is no longer available, with no name in any field", withheld(bothPaused.reply, [guest.name]) && bothPaused.body?.role === "host", bothPaused.reply.text.slice(0, 240));
      check("and she can save no note on it", refusal(noteBoth) === "not_valid" && sentence(noteBoth) === `${GONE} Nothing was saved. What you typed is still in the box.` && (await db.select().from(schema.hostNotes).where(eq(schema.hostNotes.hostId, second.id))).length === 0, sentence(noteBoth));
      check("the same for the paused customer of a paused host: his own pause gives him nothing of her", withheld((await requestPage(id, guest.jar)).reply, [self.displayName, self.handle]));
      await setPaused(guest.id, false);
      await db.insert(schema.blocks).values({ blockerId: guest.id, blockedId: second.id });
      const pausedAndBlocked = await requestPage(id, second.jar);
      const noteBlocked = await asApp(`/api/app/bookings/${id}/note`, { jar: second.jar, body: { text: "Written across a block.", shown: null } });
      check("nor does a paused host get anything of a customer across a block: no name, and no note is taken", withheld(pausedAndBlocked.reply, [guest.name]) && refusal(noteBlocked) === "not_valid" && sentence(noteBlocked).startsWith(GONE) && (await db.select().from(schema.hostNotes).where(eq(schema.hostNotes.hostId, second.id))).length === 0, pausedAndBlocked.reply.text.slice(0, 240));
      await db.delete(schema.blocks).where(eq(schema.blocks.blockerId, guest.id));
      await setPaused(second.id, false);

      // A block between the two that has not ended the request (yet).
      await db.insert(schema.blocks).values({ blockerId: guest.id, blockedId: second.id });
      const blocker = await requestPage(id, guest.jar);
      const blockedOne = await requestPage(id, second.jar);
      check("across a block each of the two is told the request is no longer available, with no name and no step", withheld(blocker.reply, [self.displayName, self.handle]) && withheld(blockedOne.reply, [guest.name]), `${blocker.reply.text.slice(0, 120)} | ${blockedOne.reply.text.slice(0, 120)}`);
      check('"Report" stays for both; "Block" stays for the one who has not blocked, and is not offered a second time to the one who has', blocker.body?.report === "Report this person" && blockedOne.body?.report === "Report this person" && blockedOne.body.block?.label === "Block this person" && blocker.body.block === null);
      await db.delete(schema.blocks).where(eq(schema.blocks.blockerId, guest.id));
      check("with the block gone the request reads as before, for both", (await requestPage(id, guest.jar)).body?.title === `Call request to ${self.displayName}` && (await requestPage(id, second.jar)).body?.host?.customerName === guest.name);

      // A paid request at its card step, and its host paused a moment ago: no card is saved for it.
      const paidSummary = await okSummary(noor.handle, nextPaid(), guest.jar);
      const paidSent = await send(noor.handle, paidSummary, guest.jar);
      const cardId = (paidSent.json as AppBookSent | null)?.id ?? "";
      check("(a paid request stands at its card step, and offers the card)", (await offersCard(cardId, guest.jar)) && (await row(cardId))?.stage === "card", `${paidSent.status} ${paidSent.text.slice(0, 120)}`);
      await setPaused(noor.id, true);
      const stopped = await requestPage(cardId, guest.jar);
      check("with the host paused a moment ago, the request's page shows the sentence alone: no card step, no Report, no Block", withheld(stopped.reply, [noor.displayName, noor.handle]) && stopped.body?.report === null && stopped.body.block === null, stopped.reply.text.slice(0, 240));
      const noCard = await step(cardId, "card", guest.jar);
      check(
        "and no card can be saved for it: the address refuses in the page's sentence, the step behind it hands out nothing, and blocking through it stays refused",
        refusal(noCard) === "not_valid" && sentence(noCard) === GONE && (await B.cardStepOf({ bookingId: cardId, customer: { id: guest.id, name: guest.name, email: guest.email }, now: new Date() })) === null && refusal(await step(cardId, "block", guest.jar)) === "not_found" && (await row(cardId)).stage === "card",
        `${noCard.status} ${sentence(noCard)}`,
      );
      // The ORIGINAL request sent again with the same key while the host is paused (the first answer was lost on the
      // way, say): the same request comes back, with no card secret, and no card step is made at Stripe for it. So
      // that this can be seen, the request's card step is taken off its row for the moment (as if Stripe had not
      // answered when the request was made), and put back afterwards.
      {
        const stepId = (await row(cardId)).stripeSetupIntentId;
        await db.update(schema.bookings).set({ stripeSetupIntentId: null }).where(eq(schema.bookings.id, cardId));
        try {
          const again = await send(noor.handle, paidSummary, guest.jar);
          check("the same request sent again from the app while the host is paused: the same request comes back, and nothing but its id", again.status === 200 && (again.json as AppBookSent | null)?.id === cardId && keys(again.json) === "id", `${again.status}, fields: ${keys(again.json)}`);
          // The function behind the address, as it runs when a sending finds the request already made.
          const retried = await B.askForCall({ customer: { id: guest.id, name: guest.name, email: guest.email }, hostId: noor.id, startsAt: new Date(paidSummary.startsAt), lengthMinutes: paidSummary.minutes, note: "", requestKey: paidSummary.requestKey, agreedToCardTerms: true, seen: { pricePer15Cents: paidSummary.seen.price, freeCancelMinutes: paidSummary.seen.freeCancel, cardTermsVersion: paidSummary.cardTermsVersion }, fromApp: true, now: new Date() });
          const afterRetry = await row(cardId);
          check("and the step behind it hands out no card secret and makes no card step at Stripe", retried.booking.id === cardId && retried.clientSecret === null && afterRetry.stripeSetupIntentId === null && afterRetry.stage === "card" && (await db.select().from(schema.bookings).where(eq(schema.bookings.requestKey, paidSummary.requestKey))).length === 1, `${retried.booking.id === cardId}, ${retried.clientSecret === null ? "no secret" : "a secret was handed out"}, ${afterRetry.stripeSetupIntentId === null ? "no card step" : "a card step was made"}`);
        } finally {
          await db.update(schema.bookings).set({ stripeSetupIntentId: stepId }).where(eq(schema.bookings.id, cardId));
        }
      }
      await setPaused(noor.id, false);
      check("(with the pause lifted the card step is offered again)", await offersCard(cardId, guest.jar));
      await setPaused(guest.id, true);
      check("a paused customer's own request at its card step shows the sentence alone too: entering a card is refused to a paused person", withheld((await requestPage(cardId, guest.jar)).reply, [noor.displayName, noor.handle]) && refusal(await step(cardId, "card", guest.jar)) === "paused");
      await setPaused(guest.id, false);

      // A request that ran out at its card step was never sent: no "Report" (a report also blocks) and no "Block" on
      // its page, and the app takes no report from it. (Written straight into the database, as one that the helper ended.)
      {
        const { REPORT_REASONS } = await import("../src/lib/safety/reports");
        const slot = new Date(nextPaid());
        const [ranOut] = await db
          .insert(schema.bookings)
          .values({ hostId: noor.id, customerId: guest.id, startsAt: slot, endsAt: new Date(slot.getTime() + 30 * MINUTE), lengthMinutes: 30, breakMinutes: 5, pricePer15Cents: 2000, totalCents: 4000, freeCancelMinutes: 60, note: "", stage: "ran_out", source: "customer", requestKey: randomUUID(), endedReason: "the card was not entered in time", endedAt: now })
          .returning();
        const neverSent = (await requestPage(ranOut.id, guest.jar)).body;
        check('a request that ran out at its card step offers neither "Report" nor "Block"', neverSent !== null && neverSent.stage === "ran_out" && neverSent.report === null && neverSent.block === null, JSON.stringify([neverSent?.report, neverSent?.block]));
        const reported = await asApp("/api/app/report", { jar: guest.jar, body: { place: "booking", id: ranOut.id, reason: REPORT_REASONS[0].key, text: "" } });
        const written = await db.select().from(schema.reports).where(eq(schema.reports.reporterId, guest.id));
        const blocksMade = await db.select().from(schema.blocks).where(and(eq(schema.blocks.blockerId, guest.id), eq(schema.blocks.blockedId, noor.id)));
        check("and a report sent from it all the same is refused: nothing is written down, and nobody is blocked", refusal(reported) === "not_valid" && sentence(reported) === "Request not found." && written.length === 0 && blocksMade.length === 0, `${reported.status} ${reported.text.slice(0, 160)}`);
        // A request that does not exist, one that is somebody else's and one that was never sent get the very same
        // answer, before anything else about the report is looked at: the three cannot be told apart.
        const sameRefusal = async (bookingId: string, reason: string) => {
          const reply = await asApp("/api/app/report", { jar: guest.jar, body: { place: "booking", id: bookingId, reason, text: "" } });
          return reply.status === reported.status && reply.text === reported.text;
        };
        check(
          "a request that does not exist, and one that is somebody else's, are answered exactly as the one never sent, whatever else was sent with it",
          (await sameRefusal(randomUUID(), REPORT_REASONS[0].key)) && (await sameRefusal(freeId, REPORT_REASONS[0].key)) && (await sameRefusal(randomUUID(), "no such reason")) && (await sameRefusal(freeId, "no such reason")) && (await sameRefusal(ranOut.id, "no such reason")),
        );
        const fromSent = await asApp("/api/app/report", { jar: guest.jar, body: { place: "booking", id, reason: "no such reason", text: "" } });
        check("a report from a request that was sent still reaches the form's own checks", refusal(fromSent) === "not_valid" && sentence(fromSent) === "Choose a reason." && (await db.select().from(schema.reports).where(eq(schema.reports.reporterId, guest.id))).length === 0, `${fromSent.status} ${sentence(fromSent)}`);
        // (Should that ever fail, what it made is taken away again, so the rest of this run and its clean-up are not in its way.)
        await db.delete(schema.reports).where(eq(schema.reports.reporterId, guest.id));
        await db.delete(schema.blocks).where(and(eq(schema.blocks.blockerId, guest.id), eq(schema.blocks.blockedId, noor.id)));
      }

      // A customer whose bank has an open dispute cannot start anything new that costs money (plans/47, decision 9).
      // In the app the refusal names no bank and no dispute, whatever the dispute was about.
      /** The same as `whileDisputed`, for a dispute about a contribution: written straight into the database, and taken away again. */
      const whileContributionDisputed = async <T>(customerId: string, hostId: string, work: () => Promise<T>): Promise<T> => {
        const disputeId = `du_check_${randomUUID().replace(/-/g, "")}`;
        // All four rows in one step: either all of them are there, or (should one be refused) none is left behind.
        const { project, contribution, payment } = await db.transaction(async (tx) => {
          const [project] = await tx.insert(schema.projects).values({ hostId, name: `Album ${RUN}`, startedAt: new Date(Date.now() - 60 * 24 * 60 * MINUTE) }).returning();
          const [contribution] = await tx.insert(schema.contributions).values({ projectId: project.id, hostId, contributorId: customerId, kind: "once", amountCents: 2500, requestKey: randomUUID() }).returning();
          const [payment] = await tx.insert(schema.contributionPayments).values({ contributionId: contribution.id, number: 1, originKey: `check-${randomUUID()}`, amountCents: 2500, feePercentBps: 0, feeFixedCents: 0, feeForeignCardBps: 0 }).returning();
          await tx.insert(schema.disputes).values({ id: disputeId, contributionPaymentId: payment.id, hostId, customerId, amountCents: 2500, reason: "fraudulent", stage: "chargeback", status: "needs_response", openedAt: new Date(), stageBeganAt: new Date() });
          return { project, contribution, payment };
        });
        try {
          return await work();
        } finally {
          await db.delete(schema.disputes).where(eq(schema.disputes.id, disputeId));
          await db.delete(schema.contributionPayments).where(eq(schema.contributionPayments.id, payment.id));
          await db.delete(schema.contributions).where(eq(schema.contributions.id, contribution.id));
          await db.delete(schema.projects).where(eq(schema.projects.id, project.id));
        }
      };
      const disputeSlot = nextPaid();
      const tryPaid = async () => send(noor.handle, await okSummary(noor.handle, disputeSlot, guest.jar), guest.jar);
      const overCall = await whileDisputed(guest.id, noor.id, tryPaid);
      const overContribution = await whileContributionDisputed(guest.id, noor.id, tryPaid);
      check("a paid request refused in the app after a bank dispute about a call: the app's own sentence", overCall.status === 400 && refusal(overCall) === "not_valid" && sentence(overCall) === STOPPED_IN_APP, `${overCall.status} ${sentence(overCall)}`);
      check("after a dispute about a contribution the app's answer is the same, word for word and field for field", overContribution.status === overCall.status && overContribution.text === overCall.text, overContribution.text.slice(0, 200));
      check('neither answer holds "bank" or "dispute", or anything about a contribution', !/bank|dispute|chargeback|contribution/i.test(`${overCall.text} ${overContribution.text}`));
      let onWebsite = "";
      await whileContributionDisputed(guest.id, noor.id, () =>
        B.askForCall({ customer: { id: guest.id, name: guest.name, email: guest.email }, hostId: noor.id, startsAt: new Date(disputeSlot), lengthMinutes: 30, note: "", requestKey: randomUUID(), agreedToCardTerms: true, seen: { pricePer15Cents: 2000, freeCancelMinutes: 60, cardTermsVersion: CARD_CONSENT_VERSION }, now: new Date() }).then(
          () => undefined,
          (error: Error) => {
            onWebsite = error.message;
          },
        ),
      );
      check("the website's own function keeps its sentence, which says why", onWebsite === STOPPED_WHILE_OPEN, onWebsite);
      // (Two requests of his with her are there already: the one at its card step, and the one that ran out there.)
      check("and none of those made a request", (await db.select().from(schema.bookings).where(and(eq(schema.bookings.customerId, guest.id), eq(schema.bookings.hostId, noor.id)))).length === 2);
    }

    // ----------------------------------------------------------------------
    console.log("\n9. A time a host keeps for one person (part 15b)");
    {
      // The box's sentences are her page's own (plans/171, piece 2e), with a blank for her name.
      const { HOST_WORDS } = await import("../src/lib/home/host-words");
      const { say } = await import("../src/lib/home/say");
      const { BOOK_WORDS } = await import("../src/lib/booking/book-words");
      const { REQUEST_WORDS, stageWords } = await import("../src/lib/booking/request-words");
      const { removeKeptTime } = await import("../src/lib/booking/kept-times");
      const kira = await newPerson("kira");
      const lena = await newPerson("lena");
      // (Both have confirmed who they are: a first free call asks for that, as for any call.)
      await passId(kira.id);
      await passId(lena.id);
      const OVER = "The host is no longer keeping this time, so this request cannot be completed. Nothing was held or charged.";
      // Written straight into the database: who a host may keep a time for, and keeping it, are the host's side (app-calendar-check).
      const keepFor = async (host: { id: string }, who: { id: string }, startsAt: string) => (await db.insert(schema.keptTimes).values({ hostId: host.id, customerId: who.id, startsAt: new Date(startsAt), lengthMinutes: 30 }).returning())[0];
      const keptRow = async (id: string) => (await db.select().from(schema.keptTimes).where(eq(schema.keptTimes.id, id)))[0];
      const hostPage = async (handle: string, jar?: Jar) => (await asApp(`/api/app/hosts/${handle}?length=30`, { jar })).json as AppHostPage;
      const keptSummary = async (handle: string, keptId: string, jar: Jar) => (await asApp(`/api/app/hosts/${handle}/book?kept=${keptId}`, { jar })).json as AppBookSummary;
      // Times well ahead (a kept time must be far enough ahead to be booked and paid for), each on its own day.
      const far = (times: string[], days: number) => times.find((time) => new Date(time).getTime() > Date.now() + days * 24 * 3_600_000) ?? "";
      const freeAt = far(freeTimes, 5);
      const paidAt = far(paidTimes, 6);
      const paidAt2 = far(paidTimes, 7);
      if (!freeAt || !paidAt || !paidAt2) throw new Error("No open times far enough ahead to keep one.");

      const free = await keepFor(maya, kira, freeAt);
      const box = (await hostPage(maya.handle, kira.jar)).kept;
      check("the person it is kept for finds it at the top of the host's page, with the website's words", box?.title === say(HOST_WORDS.keptTitle, { host: maya.displayName }, "en") && box.words === say(HOST_WORDS.keptWords, { host: maya.displayName }, "en") && box.book === HOST_WORDS.keptBook && box.list.length === 1 && box.list[0].id === free.id && box.list[0].startsAt === new Date(freeAt).toISOString() && box.list[0].length === "30 minutes");
      check("nobody else does: not another person, not someone signed out; and for them that time is no longer open", (await hostPage(maya.handle, lena.jar)).kept === null && (await hostPage(maya.handle)).kept === null && !(await openTimes(maya.handle, lena.jar)).includes(freeAt) && freeTimes.includes(freeAt));
      const s = await keptSummary(maya.handle, free.id, kira.jar);
      check("its summary says what really happens: the call is booked at once, at the kept time's own start and length", s.kind === "ok" && s.kept === free.id && s.title === BOOK_WORDS.keptTitle(maya.displayName) && s.pointsTitle === BOOK_WORDS.keptPointsTitle && s.button === "Book this call" && s.startsAt === new Date(freeAt).toISOString() && s.minutes === 30 && JSON.stringify(s.points).includes("This time is kept for you."), JSON.stringify(s).slice(0, 200));
      check("a free kept time has three points, and two are in view: that it is booked at once, and the cancelling rule (plans/120)", s.kind === "ok" && s.points.length === 3 && JSON.stringify(s.inView) === "[1,2]", s.kind === "ok" ? JSON.stringify(s.inView) : s.kind);
      check("someone else, and a made-up id, get \"no longer open\"", (await keptSummary(maya.handle, free.id, lena.jar)).kind === "gone" && (await keptSummary(maya.handle, randomUUID(), kira.jar)).kind === "gone" && (await keptSummary(maya.handle, "not-an-id", kira.jar)).kind === "gone");
      const ok = s as Ok;
      const lenaTries = await send(maya.handle, { ...ok, requestKey: newRequestKey(new Date()) }, lena.jar, { kept: free.id });
      check("someone else cannot book it, with its id and its time", lenaTries.status !== 200 && (lenaTries.json as Refusal).error.message === "That time is no longer open. Please choose another." && (await keptRow(free.id)).endedAt === null, lenaTries.text.slice(0, 160));
      check("a kept id that is no text is refused", refusal(await send(maya.handle, ok, kira.jar, { kept: 7 })) === "not_valid" && (await keptRow(free.id)).endedAt === null);
      // The host has the app on a phone (a made-up registration): what is written for it is looked at below.
      const { phoneProbe } = await import("./phone-probe");
      const hostsPhone = await phoneProbe(maya.id);
      // What the app sends for the start and the length counts for nothing: the kept time itself says when it is and how
      // long. (15 minutes is a length she offers; the kept time is 30.)
      const booked = await send(maya.handle, ok, kira.jar, { kept: free.id, start: far(freeTimes, 9), length: 15 });
      const bookedId = (booked.json as AppBookSent | null)?.id ?? "";
      const bookedRow = await row(bookedId);
      check("booked in the same step: a call at the kept time's own start and of its own length, with nothing for the host to answer; the kept time is used up", booked.status === 200 && bookedRow?.stage === "accepted" && bookedRow.callId !== null && bookedRow.keptTimeId === free.id && bookedRow.startsAt.toISOString() === new Date(freeAt).toISOString() && bookedRow.lengthMinutes === 30 && (await keptRow(free.id)).endedHow === "booked", `${booked.status} ${booked.text.slice(0, 160)}`);
      const forKira = (await requestPage(bookedId, kira.jar)).body;
      // (This check's hosts never sign in: what the host's page of the request says is asked of the page's own function.)
      check("the host reads that the time she kept was booked (it is decided already, with nothing waiting for her answer); the person has their call", stageWords(bookedRow, "host") === "They booked the time you kept for them. The call is booked." && bookedRow.decidedAt !== null && forKira?.stage === "accepted" && forKira.call !== null && forKira.card === null && forKira.hearBy === null);
      check("the box is gone from her page", (await hostPage(maya.handle, kira.jar)).kept === null);
      const [toHost] = await hostsPhone.rows("kept_booked");
      const handedToHost = await hostsPhone.sent();
      const hostLeads = toHost ? await hostsPhone.opened(toHost.id) : null;
      check("the host's phone is told that a time she kept was booked, with no name and no time; touched, it leads to that request", (await hostsPhone.rows("kept_booked")).length === 1 && toHost?.aboutId === bookedId && handedToHost.join("|") === "A time you kept was booked." && JSON.stringify(hostLeads) === JSON.stringify({ screen: "booking", id: bookedId }), `${handedToHost.join("|")} ${JSON.stringify(hostLeads)}`);
      await hostsPhone.remove();

      // A paid one: the card books the call.
      const paid = await keepFor(noor, kira, paidAt);
      const ps = (await keptSummary(noor.handle, paid.id, kira.jar)) as Ok;
      const paidSent = await send(noor.handle, ps, kira.jar, { kept: paid.id });
      const paidId = (paidSent.json as AppBookSent | null)?.id ?? "";
      const atCard = (await requestPage(paidId, kira.jar)).body;
      check("a paid kept time: the summary leads to the card, and the card step's button says that the card BOOKS the call", ps.kind === "ok" && ps.button === "Book this call" && paidSent.status === 200 && atCard?.stage === "card" && atCard.stageWords === "" && atCard.card?.words === "" && atCard.card.button === REQUEST_WORDS.keptCardButton, `${paidSent.status} ${atCard?.stageWords}`);
      // Home's calendar holds a person's own requests while they are alive (plans/69-home-page-in-order.md, choice F, and part 5).
      const homeWords = async (id: string, jar: Jar) => ((await asApp("/api/app/home", { jar })).json as { calendar: { own: Array<{ id: string; words: string }> } }).calendar.own.find((one) => one.id === id)?.words;
      check("on Home's calendar it says that a card books it (not \"to send it\")", (await homeWords(paidId, kira.jar)) === "card details needed to book it");
      // The host removes the kept time while the request stands at its card step.
      await removeKeptTime({ hostId: noor.id, keptTimeId: paid.id, now: new Date() });
      const over = (await requestPage(paidId, kira.jar)).body;
      const sheet = await step(paidId, "card", kira.jar);
      check("once she no longer keeps it: the page says so, offers no card button, and the card sheet is refused with that sentence", over?.stage === "card" && over.stageWords === OVER && over.card === null && sheet.status !== 200 && (sheet.json as Refusal).error.message === OVER, `${over?.stageWords} / ${sheet.text.slice(0, 120)}`);
      const homeAfter = await homeWords(paidId, kira.jar);
      check("and Home no longer asks for a card: the request is off its calendar, as on the website's", homeAfter === undefined, `${homeAfter}`);
      // The request then ends at its card step (pretended: written straight into the database, as the helper would
      // write it). The host had said yes already, so it did not end "without an answer".
      await db.update(schema.bookings).set({ stage: "ran_out", endedReason: "the card was not entered in time.", endedAt: new Date() }).where(eq(schema.bookings.id, paidId));
      const ended = (await requestPage(paidId, kira.jar)).body;
      const homeEnded = await homeWords(paidId, kira.jar);
      check("ended at its card step, it \"was not booked\" on its page (with the reason under it); Home's calendar never holds a request that has ended", ended?.stage === "ran_out" && ended.stageWords === "This call was not booked." && ended.reason === "Reason: the card was not entered in time." && ended.card === null && homeEnded === undefined, `${ended?.stageWords} / ${ended?.reason} / ${homeEnded}`);

      // And one that is paid for to the end: saving the card fixes the call in that same step.
      const paid2 = await keepFor(noor, lena, paidAt2);
      const ls = (await keptSummary(noor.handle, paid2.id, lena.jar)) as Ok;
      const lenaSent = await send(noor.handle, ls, lena.jar, { kept: paid2.id });
      const lenaId = (lenaSent.json as AppBookSent | null)?.id ?? "";
      const lenaCard = await step(lenaId, "card", lena.jar);
      await stripe().setupIntents.confirm((await row(lenaId)).stripeSetupIntentId!, { payment_method: "pm_card_visa", return_url: "https://example.com/return" });
      const lenaSaved = await step(lenaId, "card-saved", lena.jar);
      const lenaRow = await row(lenaId);
      check("with the card saved the call is booked at once, and the kept time is used up", lenaCard.status === 200 && lenaSaved.status === 200 && (lenaSaved.json as AppBooking).stage === "accepted" && lenaRow.callId !== null && (await keptRow(paid2.id)).endedHow === "booked", `${lenaCard.status} ${lenaSaved.status} ${lenaRow.stage}`);

      // Kira is taken at the time of her call with Maya. Noor keeps that very time for her.
      const clash = await keepFor(noor, kira, freeAt);
      const taken = await keptSummary(noor.handle, clash.id, kira.jar);
      const takenSend = await send(noor.handle, { ...ps, requestKey: newRequestKey(new Date()) }, kira.jar, { kept: clash.id });
      check("an ordinary kept time says nothing about running out: only a proposed one has that sentence (plans/69, part 6)", box?.list[0].until === null);
      check("a kept time at which the person is taken themselves: said plainly, with a way to their calls, and it cannot be sent", taken.kind === "taken" && taken.words === BOOK_WORDS.keptOwnTaken && taken.button === BOOK_WORDS.keptOwnTakenLink && takenSend.status !== 200 && sentence(takenSend) === B.TAKEN_THEN && (await keptRow(clash.id)).endedAt === null, `${taken.kind} ${takenSend.status} ${sentence(takenSend)}`);
    }

    // ----------------------------------------------------------------------
    console.log("\n10. Propose another time, from the app (plans/69-home-page-in-order.md, part 6)");
    {
      const { KEPT_WORDS } = await import("../src/lib/booking/kept-words");
      const { WAITING_WORDS } = await import("../src/lib/booking/waiting-words");
      const K = await import("../src/lib/booking/kept-times");
      const { CalendarError } = await import("../src/lib/booking/calendar");
      const { phoneProbe } = await import("./phone-probe");
      // (Only a few people may sign up in a short while, and this script has signed up several already.)
      await db.delete(schema.rateLimit);
      const pia = await asHost(await newPerson("pia"), "pia", `Pia Proposes ${RUN}`);
      const ravi = await newPerson("ravi");
      const sana = await newPerson("sana");
      await passId(ravi.id);
      await passId(sana.id);
      const ZONE = "America/Chicago";
      /** A moment as a host sets it on the phone's wheels: the day and time on her calendar's own clock, "2026-12-05T17:00". */
      const wall = (moment: string | Date) => new Date(moment).toLocaleString("sv-SE", { timeZone: ZONE }).replace(" ", "T").slice(0, 16);
      const times = await openTimes(pia.handle, ravi.jar);
      const ahead = (days: number) => times.find((time) => new Date(time).getTime() > Date.now() + days * 24 * 3_600_000) ?? "";
      const asked = ahead(3);
      const offered = ahead(5);
      const another = ahead(6);
      if (!asked || !offered || !another) throw new Error("No open times far enough ahead to propose one.");
      const ask = async (who: { jar: Jar }) => ((await send(pia.handle, await okSummary(pia.handle, asked, who.jar), who.jar)).json as AppBookSent | null)?.id ?? "";
      const ravis = await ask(ravi);
      const sanas = await ask(sana);
      const propose = (id: string, sent: unknown, jar?: Jar) => asApp(`/api/app/bookings/${id}/propose`, { jar, body: sent });
      const keptFor = (customerId: string) => db.select().from(schema.keptTimes).where(and(eq(schema.keptTimes.hostId, pia.id), eq(schema.keptTimes.customerId, customerId)));
      const waitingList = async () => (await asApp("/api/app/requests", { jar: pia.jar })).json as AppRequests;
      const homeOf = async (jar: Jar) => (await asApp("/api/app/home", { jar })).json as AppHome;
      const hostPage = async (handle: string, jar?: Jar) => (await asApp(`/api/app/hosts/${handle}?length=30`, { jar })).json as AppHostPage;
      const FORM = { label: "Propose another time", start: "Start (America/Chicago)", zone: ZONE, send: "Propose this time", hint: KEPT_WORDS.proposeHint };

      const both = await waitingList();
      const group = both.groups[0];
      check(
        "two people asked for one time: the list no longer says \"propose before you accept\" (plans/135: accepting one ends nobody else's request), and each request has the form's words with her calendar's time zone",
        (await row(ravis))?.stage === "waiting" && (await row(sanas))?.stage === "waiting" && both.groups.length === 1 && group.requests.length === 2 && group.proposeFirst === null && group.requests.every((one) => JSON.stringify(one.answer.propose) === JSON.stringify(FORM)),
        JSON.stringify(group?.requests[0]?.answer.propose),
      );
      check("the request's own screen has the same form, for its host only", JSON.stringify((await requestPage(ravis, pia.jar)).body?.host?.answer?.propose) === JSON.stringify(FORM) && (await requestPage(ravis, ravi.jar)).body?.host === null);

      /** What the website's form would say to the same press: asked of the function that form calls. Only ever with something it refuses. */
      const websiteSays = async (bookingId: string, start: string, zone: string) => {
        try {
          await K.proposeAsTyped({ hostId: pia.id, bookingId, start, zone, now: new Date() });
          return "(the website proposed it)";
        } catch (error) {
          return error instanceof CalendarError ? error.message : "(another error)";
        }
      };
      /** One press the server must refuse: the website's sentence, the app's refusal and its sentence. `literal`: the sentence written out, where it is a fixed one. */
      const refusedAlike = async (bookingId: string, start: string, zone: string, literal: string | null) => {
        const expected = await websiteSays(bookingId, start, zone);
        const reply = await propose(bookingId, { start, zone }, pia.jar);
        return expected.startsWith("(") || refusal(reply) !== "not_valid" || sentence(reply) !== expected || (literal !== null && expected !== literal) ? `website "${expected}", app ${reply.status} "${sentence(reply)}"` : "";
      };
      const wrong = (
        await Promise.all([
          refusedAlike(ravis, wall(asked), ZONE, "That is the time they asked for. Accept the request."),
          refusedAlike(ravis, "", ZONE, KEPT_WORDS.noStart),
          refusedAlike(ravis, "tomorrow at five", ZONE, KEPT_WORDS.noStart),
          refusedAlike(ravis, wall(new Date(Date.now() + 5 * 60_000)), ZONE, null),
          refusedAlike(ravis, wall(new Date(Date.now() + 120 * 24 * 3_600_000)), ZONE, KEPT_WORDS.tooFar),
          refusedAlike(ravis, wall(offered), "Europe/Berlin", WAITING_WORDS.proposeZoneChanged),
        ])
      ).filter(Boolean);
      const tooSoon = await propose(ravis, { start: wall(new Date(Date.now() + 5 * 60_000)), zone: ZONE }, pia.jar);
      const noParts = await propose(ravis, {}, pia.jar);
      check(
        "the very time asked for, no time, a time too soon, one too far ahead, and a time zone her calendar no longer has: each refused in the website's own sentence, and nothing is kept",
        wrong.length === 0 && sentence(tooSoon).startsWith("That is too soon for the time to be booked.") && (await row(ravis))?.stage === "waiting" && (await keptFor(ravi.id)).length === 0,
        wrong.join(" / "),
      );
      // (A press that sends neither part is read as nothing chosen. Her calendar has a time zone, so that is said first.)
      check("a press with nothing in it proposes nothing", refusal(noParts) === "not_valid" && sentence(noParts) === WAITING_WORDS.proposeZoneChanged && (await keptFor(ravi.id)).length === 0);
      const notTheirs = await Promise.all([propose(ravis, { start: wall(offered), zone: ZONE }, ravi.jar), propose(ravis, { start: wall(offered), zone: ZONE }, sana.jar), propose(randomUUID(), { start: wall(offered), zone: ZONE }, pia.jar)]);
      check("only the host it was sent to: its own customer, a stranger to it and a made-up id get \"not found\"; nobody signed in is refused", notTheirs.every((reply) => refusal(reply) === "not_found") && refusal(await propose(ravis, { start: wall(offered), zone: ZONE })) === "not_signed_in" && (await keptFor(ravi.id)).length === 0, notTheirs.map((reply) => refusal(reply)).join());

      // The calendar she chooses the time on (plans/102-propose-on-a-calendar.md, part 2): asked for when she opens the form.
      const weekOf = (id: string, jar?: Jar) => asApp(`/api/app/bookings/${id}/propose-week`, { jar, body: {} });
      /** A time asked for as the calendar is sent it: when it starts and ends, and nothing about who asked. */
      const askedPart = (minutes: number) => ({ startsAt: new Date(asked).toISOString(), endsAt: new Date(Date.parse(asked) + minutes * MINUTE).toISOString() });
      const pickerReply = await weekOf(ravis, pia.jar);
      const picker = pickerReply.status === 200 ? (pickerReply.json as AppProposeWeek) : null;
      const rule = await K.keepWeekFor(pia.id, new Date());
      const todayThere = new Intl.DateTimeFormat("en-CA", { timeZone: ZONE, year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
      check(
        "the calendar of \"Propose another time\", for the request's host: her calendar's time zone and today's date in it, the taken times and the first and last start a proposal is itself held to, the length he asked for, and both waiting requests as times asked for; nothing else",
        picker !== null &&
          // (`times`: the form with every time that works, plans/131 part 3; its own script is app-proposals-check.ts.)
          // (`screen`: the words of the screen of its own, plans/156.)
          Object.keys(picker).sort().join() === "asked,askedFor,askedKey,lengthWords,minutes,screen,times,week" &&
          picker.week.timeZone === ZONE &&
          picker.week.today === todayThere &&
          JSON.stringify(picker.week.taken) === JSON.stringify(rule.taken) &&
          picker.week.breakMinutes === rule.breakMinutes &&
          Math.abs(Date.parse(picker.week.earliest) - Date.parse(rule.earliest)) <= MINUTE &&
          Math.abs(Date.parse(picker.week.latest) - Date.parse(rule.latest)) <= MINUTE &&
          picker.week.hints.taken === KEPT_WORDS.taken &&
          picker.minutes === 30 &&
          picker.lengthWords === "30 minutes" &&
          picker.askedFor === new Date(asked).toISOString() &&
          JSON.stringify(picker.asked) === JSON.stringify([askedPart(30), askedPart(30)]) &&
          picker.askedKey === "Asked for, not answered yet",
        `${pickerReply.status} ${pickerReply.text.slice(0, 200)}`,
      );
      // The length and the times asked for are each request's own: Sana's request, made 15 minutes long for a moment.
      await db.update(schema.bookings).set({ lengthMinutes: 15, endsAt: new Date(Date.parse(asked) + 15 * MINUTE) }).where(eq(schema.bookings.id, sanas));
      const shortPicker = (await weekOf(sanas, pia.jar)).json as AppProposeWeek | null;
      await db.update(schema.bookings).set({ lengthMinutes: 30, endsAt: new Date(Date.parse(asked) + 30 * MINUTE) }).where(eq(schema.bookings.id, sanas));
      check(
        "a request for 15 minutes gets a calendar for 15 minutes, and is drawn 15 minutes long beside the other's 30",
        shortPicker?.minutes === 15 && shortPicker.lengthWords === "15 minutes" && JSON.stringify([...(shortPicker.asked ?? [])].sort((a, b) => a.endsAt.localeCompare(b.endsAt))) === JSON.stringify([askedPart(15), askedPart(30)]),
        JSON.stringify(shortPicker?.asked),
      );
      const weekNotTheirs = await Promise.all([weekOf(ravis, ravi.jar), weekOf(ravis, sana.jar), weekOf(randomUUID(), pia.jar)]);
      check(
        "her calendar is for her only: the request's own customer, a stranger to it and a made-up id get \"not found\", nobody signed in is refused, and asking changes nothing",
        weekNotTheirs.every((reply) => refusal(reply) === "not_found" && !reply.text.includes("taken")) && refusal(await weekOf(ravis)) === "not_signed_in" && (await row(ravis))?.stage === "waiting" && (await keptFor(ravi.id)).length === 0,
        weekNotTheirs.map((reply) => refusal(reply)).join(),
      );

      // A paused host cannot propose (she can still decline).
      await db.update(schema.user).set({ pausedAt: new Date() }).where(eq(schema.user.id, pia.id));
      const pausedPage = (await requestPage(ravis, pia.jar)).body?.host?.answer;
      const pausedSays = await websiteSays(ravis, wall(offered), ZONE);
      const pausedPress = await propose(ravis, { start: wall(offered), zone: ZONE }, pia.jar);
      const pausedWeek = await weekOf(ravis, pia.jar);
      check(
        "a paused host is not offered the form on the request's screen (nor Accept; Decline stays), a press is refused in the website's sentence, and no calendar is sent",
        pausedPage?.propose === null && pausedPage.accept === null && pausedPage.decline === "Decline" && pausedSays === "Your host profile is not active, so you cannot propose a time." && refusal(pausedPress) === "not_valid" && sentence(pausedPress) === pausedSays && refusal(pausedWeek) === "paused" && !pausedWeek.text.includes("taken") && (await row(ravis))?.stage === "waiting" && (await keptFor(ravi.id)).length === 0,
        `${JSON.stringify(pausedPage?.propose)} ${pausedPress.status} "${sentence(pausedPress)}" ${pausedWeek.status} ${refusal(pausedWeek)}`,
      );
      await db.update(schema.user).set({ pausedAt: null }).where(eq(schema.user.id, pia.id));

      // A request for a call right now cannot be given another time.
      const [instant] = await db
        .insert(schema.bookings)
        .values({ hostId: pia.id, customerId: sana.id, startsAt: new Date(Date.now() + 3 * MINUTE), endsAt: new Date(Date.now() + 33 * MINUTE), lengthMinutes: 30, breakMinutes: 5, pricePer15Cents: 0, totalCents: 0, freeCancelMinutes: 0, note: "", stage: "waiting", source: "now", requestKey: randomUUID(), requestedAt: new Date(), respondBy: new Date(Date.now() + 2 * MINUTE) })
        .returning();
      const instantAnswer = (await waitingList()).groups.flatMap((one) => one.requests).find((one) => one.id === instant.id)?.answer;
      const instantWrong = await refusedAlike(instant.id, wall(offered), ZONE, "A request for a call right now cannot be given another time. Accept or decline it.");
      const instantWeek = await weekOf(instant.id, pia.jar);
      check("a request for a call right now has no such form, a press is refused in the website's sentence, and no calendar is sent for it", instantAnswer?.kind === "now" && instantAnswer.propose === null && instantWrong === "" && refusal(instantWeek) === "not_valid" && sentence(instantWeek) === KEPT_WORDS.proposeNotNow && (await row(instant.id))?.stage === "waiting", `${instantWrong} ${instantWeek.status}`);
      await db.delete(schema.bookings).where(eq(schema.bookings.id, instant.id));

      // She proposes another time to Ravi. He has the app on a phone (a made-up registration).
      const ravisPhone = await phoneProbe(ravi.id);
      try {
        const mailBefore = (await db.select({ id: schema.emailOutbox.id }).from(schema.emailOutbox).where(eq(schema.emailOutbox.to, ravi.email))).length;
        const done = await propose(ravis, { start: wall(offered), zone: ZONE }, pia.jar);
        const after = done.status === 200 ? (done.json as AppBooking) : null;
        const old = await row(ravis);
        const [kept] = await keptFor(ravi.id);
        check(
          "a time proposed in the app: she is told so in the website's sentence, and the old request has ended, not as a decline",
          after?.notice === "Proposed. Their request for the old time has ended, and they were told about the time you are keeping for them." && after.notice === WAITING_WORDS.proposed && after.stageWords === "You proposed another time." && after.host?.answer === null && old.stage === "passed_over" && old.endedReason === "the host proposed another time" && old.callId === null,
          `${done.status} ${done.text.slice(0, 160)}`,
        );
        // The other request still waits: its calendar now shows the proposed time as taken, and one request as asked for. The ended request has none.
        const pickerAfter = (await weekOf(sanas, pia.jar)).json as AppProposeWeek | null;
        const endedWeek = await weekOf(ravis, pia.jar);
        check(
          "afterwards the calendar of the request that still waits has the proposed time among what she is taken for and one time asked for; the request that ended gets no calendar",
          kept !== undefined &&
            // The whole list a proposal is held to, the kept time in it from its start to the end of its call or later (the break).
            JSON.stringify(pickerAfter?.week?.taken) === JSON.stringify((await K.keepWeekFor(pia.id, new Date())).taken) &&
            (pickerAfter?.week?.taken ?? []).some((one) => one.startsAt === kept.startsAt.toISOString() && Date.parse(one.endsAt) >= kept.startsAt.getTime() + 30 * MINUTE) &&
            JSON.stringify(pickerAfter?.asked) === JSON.stringify([askedPart(30)]) &&
            refusal(endedWeek) === "not_valid" &&
            sentence(endedWeek) === KEPT_WORDS.proposeNotWaiting,
          `${JSON.stringify(pickerAfter?.week?.taken)} ${endedWeek.status}`,
        );
        check(
          "the time she set on her calendar's clock is kept for him, with the length he asked for, and it expires within 24 hours",
          kept !== undefined && kept.startsAt.toISOString() === new Date(offered).toISOString() && kept.lengthMinutes === 30 && kept.endedAt === null && kept.expiresAt !== null && kept.expiresAt.getTime() > Date.now() + 23 * 3_600_000 && kept.expiresAt.getTime() <= Date.now() + 24 * 3_600_000,
          JSON.stringify(kept),
        );
        const told = await db.select().from(schema.messages).where(eq(schema.messages.userId, ravi.id));
        const mailAfter = await db.select().from(schema.emailOutbox).where(eq(schema.emailOutbox.to, ravi.email));
        const wrote = await ravisPhone.wrote();
        const handed = await ravisPhone.sent();
        const leads = wrote[0] ? await ravisPhone.opened(wrote[0].id) : null;
        check(
          'the customer is told once: one message and one email about the new time, with until when it is kept, and no "another request was accepted"',
          told.length === 1 && told[0].key === `kept-time:${kept?.id}:kept` && told[0].subject === KEPT_WORDS.proposedSubject(pia.displayName) && told[0].body.includes("It is kept for you until ") && mailAfter.length === mailBefore + 1 && !mailAfter.some((mail) => /accepted another request|was declined/i.test(`${mail.subject} ${mail.body}`)),
          `${told.length} messages, ${mailAfter.length - mailBefore} new emails`,
        );
        check("his phone is told only \"Connect has written to you.\", with no name and no time; touched, it leads to the kept time", wrote.length === 1 && handed.join("|") === `${APP_NAME} has written to you.` && JSON.stringify(leads).includes(kept?.id ?? "none") && JSON.stringify(leads).includes('"kept"'), `${handed.join("|")} ${JSON.stringify(leads)}`);
        const ravisPage = (await requestPage(ravis, ravi.jar)).body;
        check(
          "his old request says \"The host proposed another time.\"; it is off his calendar, and his time at the old slot is free again",
          ravisPage?.stage === "passed_over" && ravisPage.stageWords === "The host proposed another time." && !(await homeOf(ravi.jar)).calendar.own.some((one) => one.id === ravis) && !(await busyOf(ravi.id)).some((entry) => entry.bookingId === ravis),
          `${ravisPage?.stage} ${ravisPage?.stageWords}`,
        );
        const piasHome = await homeOf(pia.jar);
        const left = await waitingList();
        check(
          "the proposed time is on her own calendar in the app (and on nobody else's), and the other person's request still waits, now alone and without the line",
          piasHome.calendar.kept.length === 1 && piasHome.calendar.kept[0].id === kept?.id && piasHome.calendar.kept[0].name === ravi.name && piasHome.calendar.kept[0].startsAt === new Date(offered).toISOString() && (await homeOf(ravi.jar)).calendar.kept.length === 0 && left.groups.length === 1 && left.groups[0].requests.length === 1 && left.groups[0].requests[0].id === sanas && left.groups[0].proposeFirst === null && left.groups[0].many === null,
          JSON.stringify(piasHome.calendar.kept),
        );
        const touching = await refusedAlike(sanas, wall(offered), ZONE, KEPT_WORDS.taken);
        const nowOver = await refusedAlike(ravis, wall(another), ZONE, "This request is no longer waiting for an answer. Nothing was proposed, and no time is kept.");
        check("a second proposal that touches the first, and one for a request that no longer waits, are refused in the website's sentences", touching === "" && nowOver === "" && (await row(sanas))?.stage === "waiting" && (await keptFor(sana.id)).length === 0 && (await keptFor(ravi.id)).length === 1, `${touching} / ${nowOver}`);

        // He books it in the app, with no step by the host.
        const box = (await hostPage(pia.handle, ravi.jar)).kept;
        check(
          "he finds it on her page in the app, with the server's sentence about until when it is kept; nobody else does",
          box?.list.length === 1 && box.list[0].id === kept?.id && JSON.stringify(box.list[0].until) === JSON.stringify(["Kept for me until ", { time: kept?.expiresAt?.toISOString() }, "."]) && (await import("../src/lib/home/host-words")).HOST_WORDS.keptUntil === "Kept for me until <until></until>." && (await hostPage(pia.handle, sana.jar)).kept === null,
          JSON.stringify(box?.list),
        );
        const summary = (await asApp(`/api/app/hosts/${pia.handle}/book?kept=${kept?.id}`, { jar: ravi.jar })).json as AppBookSummary;
        const booked = summary.kind === "ok" ? await send(pia.handle, summary, ravi.jar, { kept: kept?.id }) : null;
        const bookedRow = await row((booked?.json as AppBookSent | null)?.id ?? "");
        const keptAfter = (await keptFor(ravi.id))[0];
        const piasAfter = await homeOf(pia.jar);
        check(
          "he books it in the app and the call is fixed at once, at the proposed time, with no step by the host; the kept time is used up and off her calendar, where the call now is",
          booked?.status === 200 && bookedRow?.stage === "accepted" && bookedRow.callId !== null && bookedRow.keptTimeId === kept?.id && bookedRow.startsAt.toISOString() === new Date(offered).toISOString() && bookedRow.lengthMinutes === 30 && keptAfter.endedHow === "booked" && piasAfter.calendar.kept.length === 0 && (await hostPage(pia.handle, ravi.jar)).kept === null,
          `${booked?.status} ${bookedRow?.stage} ${keptAfter?.endedHow}`,
        );
        // The other person's request is still hers to accept.
        const accepted = await step(sanas, "accept", pia.jar);
        check("and she can still accept the other person's request for the old time", accepted.status === 200 && (await row(sanas))?.stage === "accepted", `${accepted.status} ${accepted.text.slice(0, 120)}`);
      } finally {
        await ravisPhone.remove();
      }
    }

    // ----------------------------------------------------------------------
    console.log("\n11. A call with member time and the rest by card (plans/169-member-time-and-card-for-one-call.md, piece 4)");
    {
      // Emma: $20.00 for 15 minutes, calls of 15 or 30 minutes. Sam is her member at $15.00 for 15 minutes, with 10 minutes left.
      const emma = await asHost(await person("parthost"), "parthost", "Emma", { price: 2000 });
      const sam = await newPerson("partsam");
      // (`setSwitches`, not a plain update: a database where no switch was ever saved has no row to update.)
      await setSwitches({ memberships: "everyone", appMemberships: "on" });
      const DAY = 24 * 60 * MINUTE;
      const startsAt = new Date(now.getTime() - 9 * DAY);
      const [membership] = await db.insert(schema.memberships).values({ hostId: emma.id, customerId: sam.id, status: "active", period: 1, since: startsAt }).returning({ id: schema.memberships.id });
      const [agreement] = await db.insert(schema.membershipAgreements).values({ membershipId: membership.id, requestId: randomUUID(), kind: "joined", offerVersion: 1, pricePer15Cents: 1500, minutes: 120, firstMonthNumber: 1, at: startsAt }).returning({ id: schema.membershipAgreements.id });
      const [month] = await db
        .insert(schema.membershipMonths)
        .values({ membershipId: membership.id, period: 1, number: 1, agreementId: agreement.id, originKey: `appbook-${RUN}-part`, pricePer15Cents: 1500, includedMinutes: 120, totalCents: 12000, feePercentBps: 0, feeFixedCents: 0, feeForeignCardBps: 0, status: "running", freeCents: 1000, usedCents: 11000, startsAt, endsAt: new Date(startsAt.getTime() + 30 * DAY) } as typeof schema.membershipMonths.$inferInsert)
        .returning({ id: schema.membershipMonths.id });
      await db.update(schema.memberships).set({ currentMonthId: month.id, agreementId: agreement.id }).where(eq(schema.memberships.id, membership.id));

      const LINE = "15 minutes: your 10 member minutes + $6.67";
      const screen = ((await asApp(`/api/app/hosts/${emma.handle}`, { jar: sam.jar })).json as AppHostPage).membership?.member ?? null;
      check("her screen offers her shortest call with his 10 minutes and the rest by card, with her open times", screen?.tooLittle === true && screen.part?.words === LINE && screen.part.minutes === 15 && screen.part.starts.length > 0, JSON.stringify(screen?.part ?? null).slice(0, 200));
      const [first, second] = screen?.part?.starts ?? [];
      const partSummary = async (start: string) => (await asApp(`/api/app/hosts/${emma.handle}/book?part=1&start=${encodeURIComponent(start)}`, { jar: sam.jar })).json as AppBookSummary;
      const box = await partSummary(first);
      check("the box under a chosen time says both parts and hands back the two numbers", box.kind === "ok" && box.minutes === 15 && box.price === LINE && box.part?.memberMinutes === 10 && box.part.cardCents === 667 && box.cardTerms !== null, box.kind === "ok" ? box.price : box.kind);
      if (box.kind !== "ok") throw new Error("No box for a call with member time.");
      const noNumbers = await send(emma.handle, box, sam.jar, { part: "yes" });
      check("a sending whose two numbers are no numbers is refused, and nothing is made", refusal(noNumbers) === "not_valid" && (await db.select().from(schema.bookings).where(eq(schema.bookings.customerId, sam.id))).length === 0, refusal(noNumbers));
      // Memberships switched off for the apps: nothing of it is offered, and neither address takes it.
      await setSwitches({ appMemberships: "off" });
      const offScreen = (await asApp(`/api/app/hosts/${emma.handle}`, { jar: sam.jar })).json as AppHostPage;
      const offBox = await asApp(`/api/app/hosts/${emma.handle}/book?part=1&start=${encodeURIComponent(first)}`, { jar: sam.jar });
      const offSent = await send(emma.handle, box, sam.jar, { part: box.part });
      check(
        "with memberships off for the apps: no offer on her screen, the box is refused, a sending is refused, and nothing is made",
        (offScreen.membership?.member ?? null) === null && refusal(offBox) === "switched_off" && refusal(offSent) === "switched_off" && (await db.select().from(schema.bookings).where(eq(schema.bookings.customerId, sam.id))).length === 0,
        `${refusal(offBox)} ${refusal(offSent)}`,
      );
      await setSwitches({ appMemberships: "on" });
      const sent = await send(emma.handle, box, sam.jar, { part: box.part });
      const made1 = (await db.select().from(schema.bookings).where(eq(schema.bookings.customerId, sam.id)))[0];
      check(
        "sent from the app it is the request the website makes: 15 minutes, the card's part as its total, his 10 minutes written on it",
        sent.status === 200 && made1?.lengthMinutes === 15 && made1.totalCents === 667 && made1.partMonthId === month.id && made1.memberMinutes === 10 && made1.memberCents === 1000,
        `${sent.status} ${sent.text.slice(0, 160)}`,
      );
      // At its card step the request does not count yet (the rule is held when the card step ends, plans/169, rule 6).
      // Once it waits for her answer, no second one is offered: not on her screen, not in the box.
      await db.update(schema.bookings).set({ stage: "waiting", requestedAt: new Date() }).where(eq(schema.bookings.id, made1.id));
      const other = await partSummary(second);
      const screenThen = ((await asApp(`/api/app/hosts/${emma.handle}`, { jar: sam.jar })).json as AppHostPage).membership?.member ?? null;
      check("while that one waits for her answer, no second one is offered: not on her screen, not in the box", other.kind === "gone" && screenThen?.tooLittle === true && screenThen.part === null, `${other.kind} ${JSON.stringify(screenThen?.part ?? null).slice(0, 80)}`);
    }
  } finally {
    await restoreSwitches();
    const ids = made.length ? made : ["-"];
    const mine = await db.select({ id: schema.bookings.id, setup: schema.bookings.stripeSetupIntentId }).from(schema.bookings).where(or(inArray(schema.bookings.customerId, ids), inArray(schema.bookings.hostId, ids)));
    // Nothing of this run stays open at Stripe.
    for (const booking of mine) if (booking.setup) await stripe().setupIntents.cancel(booking.setup).catch(() => undefined);
    const bookingIds = mine.length ? mine.map((b) => b.id) : [randomUUID()];
    await db.delete(schema.busyEntries).where(inArray(schema.busyEntries.bookingId, bookingIds));
    await db.delete(schema.bookingCards).where(inArray(schema.bookingCards.bookingId, bookingIds));
    await db.delete(schema.bookings).where(inArray(schema.bookings.id, bookingIds));
    // The membership of journey 11, with its month and its agreement.
    const memberships = (await db.select({ id: schema.memberships.id }).from(schema.memberships).where(inArray(schema.memberships.customerId, ids))).map((one) => one.id);
    if (memberships.length) {
      await db.update(schema.memberships).set({ currentMonthId: null, agreementId: null }).where(inArray(schema.memberships.id, memberships));
      await db.delete(schema.membershipMonths).where(inArray(schema.membershipMonths.membershipId, memberships));
      await db.delete(schema.membershipAgreements).where(inArray(schema.membershipAgreements.membershipId, memberships));
      await db.delete(schema.memberships).where(inArray(schema.memberships.id, memberships));
    }
    // A kept time that was booked became a call: the calls of this run go, with what hangs on them, and the kept times and messages.
    const calls = (await db.select({ id: schema.calls.id }).from(schema.calls).where(or(inArray(schema.calls.hostId, ids), inArray(schema.calls.customerId, ids)))).map((call) => call.id);
    if (calls.length) {
      const payments = (await db.select({ id: schema.payments.id }).from(schema.payments).where(inArray(schema.payments.callId, calls))).map((payment) => payment.id);
      if (payments.length) {
        await db.delete(schema.ledgerEntries).where(inArray(schema.ledgerEntries.paymentId, payments));
        await db.delete(schema.moneyOperations).where(inArray(schema.moneyOperations.paymentId, payments));
        await db.delete(schema.payments).where(inArray(schema.payments.id, payments));
      }
      await db.delete(schema.attendanceEvents).where(inArray(schema.attendanceEvents.callId, calls));
      await db.delete(schema.calls).where(inArray(schema.calls.id, calls));
    }
    await db.delete(schema.keptTimes).where(or(inArray(schema.keptTimes.hostId, ids), inArray(schema.keptTimes.customerId, ids)));
    await db.delete(schema.messages).where(inArray(schema.messages.userId, ids));
    await db.delete(schema.idClaims).where(inArray(schema.idClaims.userId, ids));
    await db.delete(schema.identityChecks).where(inArray(schema.identityChecks.userId, ids));
    await db.delete(schema.agreementAcceptances).where(inArray(schema.agreementAcceptances.userId, ids));
    // The test customers this run made at Stripe go too (their saved cards with them).
    // One that could not be removed there is said, and counts as a failed check: its id is the way to remove it by hand.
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
    await db.delete(schema.socialAccounts).where(inArray(schema.socialAccounts.userId, ids));
    await db.delete(schema.hostProfiles).where(inArray(schema.hostProfiles.userId, ids));
    await db.delete(schema.emailOutbox).where(like(schema.emailOutbox.to, `appbook-${RUN}-%`));
    await db.delete(schema.user).where(inArray(schema.user.id, ids));
    await db.delete(schema.rateLimit);
  }

  console.log(failures === 0 ? "\nAll checks passed." : `\n${failures} check(s) FAILED.`);
  process.exit(failures === 0 ? 0 : 1);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
