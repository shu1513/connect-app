/**
 * Testing tool: asks the app running on this computer for a person's calls and for one call's page
 * the way the phone app does, and checks them (plans/45-phone-apps/08-the-calls-page.md): the
 * coming and the past calls, a page at a time; one call's page in each of its states, in the
 * website's own sentences; the customer's confirm-and-pay step, where a hold started from the app
 * is the very hold the website would start, and only Stripe's word counts; and cancelling: free,
 * late, as the host, after the start, and when it turned from free to charged while the person
 * was looking. And "Add to calendar" on a booked call
 * (plans/145-calls-in-your-own-calendar/02-add-to-calendar.md, part 2a): the button in the app's answer, and
 * the file's address on the website, for a person who is signed in there and for the phone's browser with the
 * app's key.
 *
 * It places holds at Stripe with Stripe's test cards, so it runs only with Stripe's test key
 * (start the app it talks to with the same `.env.local`). It empties the table of attempt limits
 * as it goes, so it only runs against a database made for checking (its name must end in
 * "_check"). It removes what it made, here and at Stripe. It never prints a secret.
 *
 * Usage: DATABASE_URL=…/something_check npx tsx scripts/app-calls-check.ts [--app=http://localhost:3000]
 */
import { config } from "dotenv";
config({ path: ".env.local", quiet: true });

import { randomBytes, randomUUID } from "node:crypto";
import http from "node:http";
import { and, desc, eq, inArray, like, sql } from "drizzle-orm";
import { APP_ORIGIN } from "../src/lib/auth-rules";
import { APP_HEADER, SIGN_IN_HEADER } from "../src/lib/app-door/rules";
import type { AppCallPage, AppCalls, AppEndedScreen, AppHome, AppPayStep, Refusal } from "../src/lib/app-door/types";
import { payOpensAt } from "../src/lib/payments/rules";
import { TERMS_VERSION } from "../src/lib/terms";
import { isOwnEntry, readCalendarFile } from "./calendar-file-facts";
import { inTheRoomNow } from "./room-visits";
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
/** The hidden fields of the website form that holds a field of this name, as the page was sent. */
function formFields(html: string, holding: string): Record<string, string> | null {
  for (const form of html.match(/<form[\s\S]*?<\/form>/g) ?? []) {
    if (!form.includes(`name="${holding}"`)) continue;
    const fields: Record<string, string> = {};
    for (const input of form.match(/<input[^>]*>/g) ?? []) {
      const name = /name="([^"]*)"/.exec(input)?.[1];
      const value = /value="([^"]*)"/.exec(input)?.[1] ?? "";
      if (name && /type="hidden"/.test(input)) fields[name] = value.replace(/&amp;/g, "&").replace(/&quot;/g, '"');
    }
    return fields;
  }
  return null;
}
/** Sends a website form as a browser does when its button is pressed, and says where the website sends the person next. */
function postForm(path: string, fields: Record<string, string>, jar: Jar): Promise<{ status: number; to: string }> {
  const boundary = `----check${randomUUID()}`;
  const body = Buffer.from(Object.entries(fields).map(([name, value]) => `--${boundary}\r\nContent-Disposition: form-data; name="${name}"\r\n\r\n${value}\r\n`).join("") + `--${boundary}--\r\n`);
  const headers = { origin: BASE, "sec-fetch-site": "same-origin", "sec-fetch-mode": "navigate", "sec-fetch-dest": "document", cookie: asCookie(jar), "content-type": `multipart/form-data; boundary=${boundary}`, "content-length": String(body.length) };
  return new Promise((resolve, reject) => {
    const request = http.request(new URL(`${BASE}${path}`), { method: "POST", headers }, (response) => {
      response.resume();
      response.on("end", () => resolve({ status: response.statusCode ?? 0, to: String(response.headers.location ?? "") }));
    });
    request.on("error", reject);
    request.end(body);
  });
}
const refusal = (reply: Reply) => (reply.json as Refusal | null)?.error?.code ?? `no code, status ${reply.status}`;
const sentence = (reply: Reply) => (reply.json as Refusal | null)?.error?.message ?? `no sentence, status ${reply.status}`;
const keys = (value: unknown) => Object.keys((value ?? {}) as object).sort().join(",");

const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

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
  const { createPaymentForCall } = await import("../src/lib/payments/hold");
  await db.delete(schema.rateLimit);

  const now = new Date();
  const made: string[] = [];
  const callIds: string[] = [];
  /** Signs up the app's way, confirms the email in a browser, finishes "18 and terms" (pretended), and signs in the app's way. */
  async function newPerson(name: string) {
    const person = { name: `Caller ${name} ${RUN}`, email: `appcalls-${RUN}-${name}@example.test`, password: randomBytes(12).toString("base64url"), jar: new Map() as Jar };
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
  /**
   * A call between two people, written straight to the database (as the website's own payments check makes them),
   * with its payment when it has a price. `startsIn` and `minutes` in minutes; a negative start is a call in the past.
   */
  async function newCall(hostId: string, customerId: string, options: { startsIn: number; minutes?: number; price?: number; freeCancel?: number; cancelled?: boolean }) {
    const startsAt = new Date(Math.ceil((Date.now() + options.startsIn * MINUTE) / 1000) * 1000);
    const endsAt = new Date(startsAt.getTime() + (options.minutes ?? 30) * MINUTE);
    return db.transaction(async (tx) => {
      const [call] = await tx
        .insert(schema.calls)
        .values({ hostId, customerId, startsAt, endsAt, roomName: `appcalls-${randomUUID()}`, pricePer15Cents: options.price ?? 0, freeCancelMinutes: options.freeCancel ?? 0, ...(options.cancelled ? { cancelledAt: now, cancelledBy: "customer" } : {}) })
        .returning();
      callIds.push(call.id);
      if ((options.price ?? 0) > 0) await createPaymentForCall(tx, call);
      const [payment] = await tx.select().from(schema.payments).where(eq(schema.payments.callId, call.id));
      return { call, payment: payment ?? null };
    });
  }
  const calls = async (kind: string, jar?: Jar, page = "1") => {
    const reply = await asApp(`/api/app/calls?kind=${kind}&page=${page}`, { jar });
    return { reply, body: reply.status === 200 ? (reply.json as AppCalls) : null };
  };
  const callPage = async (id: string, jar?: Jar) => {
    const reply = await asApp(`/api/app/calls/${id}`, { jar });
    return { reply, body: reply.status === 200 ? (reply.json as AppCallPage) : null };
  };
  const step = (id: string, name: string, jar?: Jar, body: unknown = {}) => asApp(`/api/app/calls/${id}/${name}`, { jar, body });
  const callRow = async (id: string) => (await db.select().from(schema.calls).where(eq(schema.calls.id, id)))[0];
  const paymentOf = async (callId: string) => (await db.select().from(schema.payments).where(eq(schema.payments.callId, callId)))[0];
  /** Confirms the hold of a call at Stripe with one of Stripe's test cards, as the card sheet would. */
  const confirmAtStripe = async (callId: string, testCard: string) => {
    const payment = await paymentOf(callId);
    // What Stripe said, so a check can tell "the card was declined" from anything else that went wrong.
    return stripe()
      .paymentIntents.confirm(payment.stripePaymentIntentId!, { payment_method: testCard, return_url: "https://example.com/return" })
      .then(
        (intent) => ({ status: String(intent.status), code: "" }),
        (error: { code?: string }) => ({ status: "", code: String(error?.code ?? "unknown") }),
      );
  };
  /** The database's own number of the step that holds a lock: handed to `seenWaitingBehind`. */
  const stepNumber = async (tx: { execute: typeof db.execute }) => ((await tx.execute(sql`select pg_backend_pid() as pid`)) as unknown as { pid: number }[])[0].pid;
  /**
   * Waits (up to ten seconds) until another step of the database is seen waiting for a lock that THIS step holds:
   * the proof that the cancellation under test has reached the very lock it is meant to wait for.
   */
  const seenWaitingBehind = async (holder: number) => {
    for (let i = 0; i < 100; i++) {
      const [{ n }] = (await db.execute(sql`select count(*)::int as n from pg_stat_activity a where a.wait_event_type = 'Lock' and ${holder} = any(pg_blocking_pids(a.pid))`)) as unknown as { n: number }[];
      if (n > 0) return true;
      await pause(100);
    }
    return false;
  };
  const CHANGED = "Cancelling this call is no longer free: it would now be charged in full. Nothing was cancelled. Please read what cancelling means now.";

  try {
    const host = await newPerson("host");
    const cust = await newPerson("cust");
    const stranger = await newPerson("stranger");
    const handle = `ac${RUN}host`;
    await db.insert(schema.hostProfiles).values({ userId: host.id, handle, handleKey: handle, displayName: `Hana Calls ${RUN}`, pricePer15Cents: 2000, status: "approved", usConfirmedAt: now });
    const hostName = `Hana Calls ${RUN}`;

    // ----------------------------------------------------------------------
    console.log("\n1. The Calls place: coming calls and past calls");
    const soon = await newCall(host.id, cust.id, { startsIn: 3 * 60 });
    const farAhead = await newCall(host.id, cust.id, { startsIn: 40 * 24 * 60 });
    {
      for (const hours of [26, 50, 74]) await newCall(host.id, cust.id, { startsIn: hours * 60 });
      const over = await newCall(host.id, cust.id, { startsIn: -26 * 60 });
      const called = await newCall(host.id, cust.id, { startsIn: 5 * 24 * 60, cancelled: true });
      check("nobody signed in, and a browser, get nothing", refusal((await calls("coming")).reply) === "not_signed_in" && refusal(await asBrowser("/api/app/calls?kind=coming", { jar: cust.jar })) === "not_the_app");
      check("a kind or a page that is none is refused", refusal((await calls("all", cust.jar)).reply) === "not_valid" && refusal((await calls("coming", cust.jar, "0")).reply) === "not_valid" && refusal((await calls("past", cust.jar, "x")).reply) === "not_valid");
      const { reply, body } = await calls("coming", cust.jar);
      check("the customer's coming calls, the soonest first, each once", reply.status === 200 && body?.kind === "coming" && body.title === "Coming calls" && body.calls.length === 5 && body.calls[0].id === soon.call.id && body.calls.map((c) => c.startsAt).join() === [...body.calls.map((c) => c.startsAt)].sort().join() && body.more === false && body.empty === null, `${reply.status} ${body?.calls.length}`);
      check("a call far ahead is among them", body?.calls.at(-1)?.id === farAhead.call.id);
      const home = (await asApp("/api/app/home", { jar: cust.jar })).json as AppHome;
      // (The home page loads it too since "Upcoming calls" lists the soonest five, wherever in time: plans/141.)
      check("which the home page loads too, for \"Upcoming calls\"", home.calls.some((c) => c.id === farAhead.call.id));
      const one = body?.calls[0];
      check("a call says who with (the host by the name on her page), and nothing of an account", one?.name === hostName && one.hosting === false && one.status === null && one.finished === false && !reply.text.includes(host.id) && !reply.text.includes(cust.id) && !reply.text.includes("@example.test"));
      check("each call has exactly the parts the app knows", keys(one) === "endsAt,finished,hosting,id,minutes,name,open,ownRating,payment,photoId,sayHosting,startsAt,status" && one?.ownRating === null, keys(one));
      check("it has exactly the parts the app knows, and is not kept on the way", keys(body) === "calls,empty,kind,more,page,serverNow,title" && String(reply.headers["cache-control"]).includes("no-store"));
      const hosted = await calls("coming", host.jar);
      check("the host sees the same calls from her side, by the customer's name", hosted.body?.calls.length === 5 && hosted.body.calls[0].name === cust.name && hosted.body.calls[0].hosting === true);
      check("a stranger has none, and is told so", (await calls("coming", stranger.jar)).body?.calls.length === 0 && (await calls("coming", stranger.jar)).body?.empty === "You have no call coming up.");
      const past = await calls("past", cust.jar);
      check("past calls: the ones that are over and the cancelled ones, the newest first", past.body?.kind === "past" && past.body.title === "Past calls" && past.body.calls.length === 2 && past.body.calls[0].id === called.call.id && past.body.calls[0].status === "Cancelled" && past.body.calls[1].id === over.call.id && past.body.calls[1].status === "Finished", JSON.stringify(past.body?.calls.map((c) => c.status)));
      check("a past call is never open, also one that was cancelled before its time", past.body?.calls.every((c) => c.open === false && c.finished === true) === true);
      check("the page after the last says there are no more", (await calls("past", cust.jar, "2")).body?.empty === "No more calls." && (await calls("past", stranger.jar)).body?.empty === "No past calls yet.");
      const web = await asBrowser("/calls", { jar: cust.jar });
      check("the website's Past calls lists the same two", web.status === 200 && web.text.includes(`data-call="${over.call.id}"`) && web.text.includes(`data-call="${called.call.id}"`) && !web.text.includes(`data-call="${soon.call.id}"`), `${web.status}`);
      // A host whose page is hidden is still named in one's own calls, but without her photo: nothing says whether she has one.
      const [{ id: photoId }] = await db.insert(schema.hostPhotos).values({ userId: host.id, network: "upload", width: 8, height: 8, byteLength: 5, sha256: randomUUID(), bytes: Buffer.from("photo"), takenAt: now, checkedBy: "appcallscheck", rulesVersion: "appcallscheck" }).returning({ id: schema.hostPhotos.id });
      const withPhoto = (await calls("coming", cust.jar)).body?.calls[0];
      await db.update(schema.hostProfiles).set({ hidden: true }).where(eq(schema.hostProfiles.userId, host.id));
      const hiddenNow = (await calls("coming", cust.jar)).body?.calls[0];
      const hiddenPast = (await calls("past", cust.jar)).body?.calls[0];
      await db.update(schema.hostProfiles).set({ hidden: false }).where(eq(schema.hostProfiles.userId, host.id));
      await db.delete(schema.hostPhotos).where(eq(schema.hostPhotos.userId, host.id));
      check("a host's photo goes with her calls while her page is open, and not once it is hidden; her name stays", withPhoto?.photoId === photoId && hiddenNow?.photoId === null && hiddenNow.name === hostName && hiddenPast?.photoId === null, `${withPhoto?.photoId} ${hiddenNow?.photoId} ${hiddenPast?.photoId}`);
      // One more than a page holds.
      const many = await newPerson("many");
      const base = Date.now() - 3 * DAY;
      const rows = await db
        .insert(schema.calls)
        .values(Array.from({ length: 51 }, (_, i) => ({ hostId: host.id, customerId: many.id, startsAt: new Date(base - i * HOUR), endsAt: new Date(base - i * HOUR + 30 * MINUTE), roomName: `appcalls-${randomUUID()}`, pricePer15Cents: 0, freeCancelMinutes: 0 })))
        .returning({ id: schema.calls.id });
      callIds.push(...rows.map((row) => row.id));
      const first = (await calls("past", many.jar)).body;
      const second = (await calls("past", many.jar, "2")).body;
      check("51 past calls: 50 on the first page with more to come, the oldest alone on the second", first?.calls.length === 50 && first.more === true && first.calls[0].id === rows[0].id && first.calls[49].id === rows[49].id && second?.calls.length === 1 && second.calls[0].id === rows[50].id && second.more === false && second.empty === null && second.page === 2, `${first?.calls.length} ${second?.calls.length}`);
    }

    // ----------------------------------------------------------------------
    console.log("\n2. One call's page, in each of its states");
    const early = await newCall(host.id, cust.id, { startsIn: 4 * 24 * 60, price: 2000, minutes: 10 });
    const payable = await newCall(host.id, cust.id, { startsIn: 20, price: 2000, minutes: 10 });
    {
      const { reply, body } = await callPage(soon.call.id, cust.jar);
      check("a free call for its customer: who with, when, and that it is free", reply.status === 200 && body?.role === "customer" && body.title === `Call with ${hostName}` && body.roleWords === "" && body.paidHow === "Free call" && body.startsAt === soon.call.startsAt.toISOString() && body.endsAt === soon.call.endsAt.toISOString(), reply.text.slice(0, 160));
      check("nothing stands in its way: the room, when it opens (5 minutes before), and that it is not open yet", body?.state === "room" && body.room?.open === false && body.room.opensAt === new Date(soon.call.startsAt.getTime() - 5 * MINUTE).toISOString() && body.words === null && body.pay === null);
      check("cancelling now is free, and says so", body?.cancel?.shown === "free" && body.cancel.words === "Cancelling now is free. Nothing is charged." && body.cancel.button === "Cancel this call" && body.cancel.yes === "Cancel the call" && body.cancel.no === "Keep it");
      check("it has exactly the parts the app knows, and is not kept on the way", keys(body) === "about,afterEnd,cancel,details,endsAt,id,latestNote,move,notice,paidHow,pay,refreshSeconds,role,roleWords,room,serverNow,small,startsAt,state,title,together,words" && String(reply.headers["cache-control"]).includes("no-store"), keys(body));
      check("no account id and no email address travels", !reply.text.includes(host.id) && !reply.text.includes(cust.id) && !reply.text.includes("@example.test"));
      const forHost = (await callPage(soon.call.id, host.jar)).body;
      check("the host reads the same call from her side", forHost?.role === "host" && forHost.title === `Call with ${cust.name}` && forHost.roleWords === "" && forHost.state === "room" && forHost.about === null);
      check("nobody signed in, a stranger, a browser, and something that is no id get nothing", refusal((await callPage(soon.call.id)).reply) === "not_signed_in" && refusal((await callPage(soon.call.id, stranger.jar)).reply) === "not_found" && refusal(await asBrowser(`/api/app/calls/${soon.call.id}`, { jar: cust.jar })) === "not_the_app" && refusal((await callPage("-".repeat(36), cust.jar)).reply) === "not_found" && (await callPage(randomUUID(), cust.jar)).reply.text === (await callPage(soon.call.id, stranger.jar)).reply.text);

      const tooEarly = (await callPage(early.call.id, cust.jar)).body;
      const opens = payOpensAt(early.call.startsAt).toISOString();
      check("a paid call more than 2 days ahead: when it can be paid for, as a moment for the phone to write", tooEarly?.state === "too_early" && tooEarly.words?.[0] === "You can confirm your card for this call from " && typeof tooEarly.words[1] === "object" && "time" in tooEarly.words[1] && tooEarly.words[1].time === opens && tooEarly.small === "That is 2 days before it starts." && tooEarly.pay === null && tooEarly.room === null && tooEarly.paidHow === "up to $13.33", JSON.stringify(tooEarly?.words));
      const waits = (await callPage(early.call.id, host.jar)).body;
      check("its host is told she waits for the customer to pay", waits?.state === "host_waits" && waits.words?.[0] === `Waiting for ${cust.name} to confirm their card.` && waits.small?.startsWith("The call can only start once $13.33 is held on their card.") === true && waits.pay === null);

      const toPay = (await callPage(payable.call.id, cust.jar)).body;
      check("a paid call that can be paid for: the confirm-and-pay step in the website's words", toPay?.state === "pay" && toPay.pay?.title === "Confirm my card" && toPay.pay.points.length === 5 && toPay.pay.button === "Confirm the call" && JSON.stringify(toPay.pay.points[0]) === JSON.stringify([{ bold: "$13.33" }, " for 10 minutes."]) && JSON.stringify(toPay.pay.points).includes("$13.33 is held on your card now. Nothing is charged until after the call") && JSON.stringify(toPay.pay.points).includes("That includes time the host spends waiting if you are late or do not join."), JSON.stringify(toPay?.pay?.points).slice(0, 200));
      check("with what to say after the card sheet; the page asks again every half minute", keys(toPay?.pay) === "button,checkAgain,givenUp,notConfirmed,notHeld,points,title" && toPay?.refreshSeconds === 30);
      const near = await newCall(host.id, cust.id, { startsIn: 8, price: 2000, minutes: 10 });
      check("within ten minutes of the call the hold may land any second: the page then asks every few seconds", (await callPage(near.call.id, cust.jar)).body?.refreshSeconds === 3 && (await callPage(near.call.id, host.jar)).body?.refreshSeconds === 3);
      const web = await asBrowser(`/calls/${payable.call.id}`, { jar: cust.jar });
      const shown = web.text.replace(/<script[\s\S]*?<\/script>/g, "").replace(/<[^>]+>/g, "").replace(/<!-- -->/g, "");
      check("the website's page for the same call says the same sentences", web.status === 200 && shown.includes("Confirm my card") && shown.includes("$13.33 for 10 minutes.") && shown.includes("$13.33 is held on your card now. Nothing is charged until after the call.") && !shown.includes("per 15 minutes") && shown.includes("You can cancel for free at any time before the call starts.") && shown.includes(`Call with ${hostName}`), `${web.status} ${["Confirm my card", "$13.33 for 10 minutes.", "Nothing is charged until after the call.", "per 15 minutes"].map((one) => shown.includes(one)).join(" ")}`);
      const past = await newCall(host.id, cust.id, { startsIn: -5, minutes: 30 });
      const running = (await callPage(past.call.id, cust.jar)).body;
      check("a call that has started can no longer be cancelled, and its room is open", running?.state === "room" && running.room?.open === true && running.cancel === null);
      const gone = await newCall(host.id, cust.id, { startsIn: 60, cancelled: true });
      const cancelled = (await callPage(gone.call.id, cust.jar)).body;
      check("a cancelled call says so, and offers nothing", cancelled?.state === "cancelled" && cancelled.words?.[0] === "This call was cancelled." && cancelled.cancel === null && cancelled.pay === null && cancelled.room === null && cancelled.refreshSeconds === null);
      // Over by the clock: nothing is offered and nothing is asked again, whatever was still open about the call.
      const done = await newCall(host.id, cust.id, { startsIn: -90, minutes: 30 });
      const donePage = (await callPage(done.call.id, cust.jar)).body;
      check("a call whose booked end has passed is over: it says so, offers nothing, and the page does not ask again", donePage?.state === "ended" && donePage.words?.[0] === "This call has ended." && donePage.room === null && donePage.cancel === null && donePage.pay === null && donePage.refreshSeconds === null, JSON.stringify(donePage).slice(0, 200));
      const unpaidOver = await newCall(host.id, cust.id, { startsIn: -90, minutes: 30, price: 2000 });
      const unpaidPage = (await callPage(unpaidOver.call.id, cust.jar)).body;
      const unpaidHost = (await callPage(unpaidOver.call.id, host.jar)).body;
      check("the same for one that was never paid: no pay step for the customer, no waiting for the host", unpaidPage?.state === "ended" && unpaidPage.pay === null && unpaidPage.refreshSeconds === null && unpaidHost?.state === "ended" && unpaidHost.words?.[0] === "This call has ended.", `${unpaidPage?.state} ${unpaidHost?.state}`);
    }

    // ----------------------------------------------------------------------
    console.log("\n3. Confirm your card: a hold, and only Stripe's word counts");
    {
      const id = payable.call.id;
      check("nobody signed in, a stranger, a browser and the host cannot start it", refusal(await step(id, "pay")) === "not_signed_in" && refusal(await step(id, "pay", stranger.jar)) === "not_found" && refusal(await asBrowser(`/api/app/calls/${id}/pay`, { jar: cust.jar, body: {} })) === "not_the_app" && refusal(await step(id, "pay", host.jar)) === "not_found" && (await paymentOf(id)).stripePaymentIntentId === null);
      check("a free call has nothing to pay, and a step that does not exist is not found", refusal(await step(soon.call.id, "pay", cust.jar)) === "not_found" && refusal(await step(id, "charge", cust.jar)) === "not_found");
      check("too early is refused in the website's sentence", sentence(await step(early.call.id, "pay", cust.jar)) === "You can confirm your card for this call from 2 days before it starts." && (await paymentOf(early.call.id)).stripePaymentIntentId === null);
      await db.update(schema.user).set({ pausedAt: now }).where(eq(schema.user.id, cust.id));
      check("a paused customer is told so", refusal(await step(id, "pay", cust.jar)) === "paused" && (await paymentOf(id)).stripePaymentIntentId === null);
      await db.update(schema.user).set({ pausedAt: null }).where(eq(schema.user.id, cust.id));

      const started = await step(id, "pay", cust.jar);
      const card = started.json as AppPayStep;
      if (started.status !== 200) throw new Error("The app at " + BASE + " did not hand out a pay step (" + started.status + "). Stopping.");
      // The app this tool talks to must be on this tool's own Stripe test key: what is confirmed and removed at Stripe must be what the app made there.
      if (!String(card.publishableKey).startsWith("pk_test_") || card.publishableKey !== process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY) throw new Error("The app at " + BASE + " is not using this tool's Stripe test key (.env.local). Stopping.");
      const intentId = (await paymentOf(id)).stripePaymentIntentId;
      check("the customer starts it: the card sheet gets what it needs to place a hold, and nothing else", keys(card) === "clientSecret,merchant,publishableKey" && /^pi_[A-Za-z0-9]+_secret_[A-Za-z0-9]+$/.test(card.clientSecret) && card.merchant === APP_NAME && Boolean(intentId) && String(started.headers["cache-control"]).includes("no-store"), `${started.status} ${keys(card)}`);
      const again = await step(id, "pay", cust.jar);
      const viaWeb = await asBrowser(`/api/calls/${id}/payment/start`, { jar: cust.jar, body: {} });
      check("started again, and started from the website, it is the same one hold", (again.json as AppPayStep).clientSecret === card.clientSecret && viaWeb.status === 200 && (viaWeb.json as { clientSecret?: string }).clientSecret === card.clientSecret && (await paymentOf(id)).stripePaymentIntentId === intentId && (await db.select().from(schema.payments).where(eq(schema.payments.callId, id))).length === 1);
      const early2 = await step(id, "pay-check", cust.jar);
      check("asking where the hold stands before a card is in changes nothing", early2.status === 200 && (early2.json as AppCallPage).state === "pay" && (await paymentOf(id)).status === "awaiting_payment");
      const declined = await confirmAtStripe(id, "pm_card_chargeDeclined");
      check("after a refused card (the bank's own no), nothing is held", declined.code === "card_declined" && ((await step(id, "pay-check", cust.jar)).json as AppCallPage).state === "pay" && (await paymentOf(id)).status === "awaiting_payment", declined.code);
      check("a stranger cannot ask about it", refusal(await step(id, "pay-check", stranger.jar)) === "not_found");
      const approved = await confirmAtStripe(id, "pm_card_visa");
      check("a good card is approved at Stripe as a hold to be taken later", approved.status === "requires_capture", `${approved.status} ${approved.code}`);
      const held = await step(id, "pay-check", cust.jar);
      const page = held.json as AppCallPage;
      check("once Stripe says the money is held, the page moves on to the room", held.status === 200 && page.state === "room" && page.pay === null && (await paymentOf(id)).status === "held", `${held.status} ${page.state}`);
      // What is held is said to the customer in one line, in the app and on the website; the host is not told it (plans/63-three-small-decisions.md).
      const HELD_LINE = "$13.33 is held on your card. You are charged after the call.";
      // (The website hands the line to its countdown, which is drawn in the browser, and this tool has no browser: the line is
      // looked for in what the page sends to that countdown. That it stands on the screen is looked at by eye.)
      const heldWeb = await asBrowser(`/calls/${id}`, { jar: cust.jar });
      const hostWeb = await asBrowser(`/calls/${id}`, { jar: host.jar });
      // (Since plans/171, piece 2m, the page hands the room the bar's whole list of sentences for more time, for either role, and one of
      // them says "The price is held on your card when you ask…": so the line itself and its amount are looked for, not three of its words.)
      check("the customer's page then says what is held, in one line, in the app and on the website", JSON.stringify(page.words) === JSON.stringify([HELD_LINE]) && page.small === null && heldWeb.status === 200 && heldWeb.text.includes(HELD_LINE), JSON.stringify(page.words));
      check("the host's page does not say it, in the app or on the website", (await callPage(id, host.jar)).body?.words === null && hostWeb.status === 200 && !hostWeb.text.includes(HELD_LINE) && !hostWeb.text.includes("$13.33 is held"));
      check("it is a hold, not a charge", (await paymentOf(id)).status === "held" && (await stripe().paymentIntents.retrieve(intentId!)).status === "requires_capture");
      check("the host's page moves on too", (await callPage(id, host.jar)).body?.state === "room");
      const once = await step(id, "pay", cust.jar);
      check("starting it again when the money is held answers with the page, not a second hold", once.status === 200 && (once.json as AppCallPage).state === "room" && (await paymentOf(id)).stripePaymentIntentId === intentId);
      // A card that waits for its bank's approval holds nothing yet.
      const bank = await newCall(host.id, cust.id, { startsIn: 25, price: 2000, minutes: 10 });
      await step(bank.call.id, "pay", cust.jar);
      const waiting = await confirmAtStripe(bank.call.id, "pm_card_threeDSecure2Required");
      check("a card waiting for its bank's approval holds nothing yet", waiting.status === "requires_action" && ((await step(bank.call.id, "pay-check", cust.jar)).json as AppCallPage).state === "pay" && (await paymentOf(bank.call.id)).status === "awaiting_payment", `${waiting.status} ${waiting.code}`);
      // A card approved through a card form left open, after the call was cancelled or was over, does not count,
      // and what tidies up after such a call lets that approval go at Stripe.
      const { settleCancelledCall } = await import("../src/lib/payments/cancel");
      const { settleFinishedCalls } = await import("../src/lib/payments/jobs");
      const stale = await newCall(host.id, cust.id, { startsIn: 22, price: 2000, minutes: 10 });
      await step(stale.call.id, "pay", cust.jar);
      await db.update(schema.calls).set({ cancelledAt: new Date(), cancelledBy: "host" }).where(eq(schema.calls.id, stale.call.id));
      const lateCard = await confirmAtStripe(stale.call.id, "pm_card_visa");
      await step(stale.call.id, "pay-check", cust.jar);
      check("a card approved after the call was cancelled does not count as held", lateCard.status === "requires_capture" && (await paymentOf(stale.call.id)).status === "awaiting_payment", `${lateCard.status} ${(await paymentOf(stale.call.id)).status}`);
      await settleCancelledCall(await callRow(stale.call.id), await paymentOf(stale.call.id));
      check("and that approval is let go at Stripe", (await stripe().paymentIntents.retrieve((await paymentOf(stale.call.id)).stripePaymentIntentId!)).status === "canceled" && (await paymentOf(stale.call.id)).status !== "held");
      const overNow = await newCall(host.id, cust.id, { startsIn: 24, price: 2000, minutes: 10 });
      await step(overNow.call.id, "pay", cust.jar);
      await db.update(schema.calls).set({ startsAt: new Date(Date.now() - 40 * MINUTE), endsAt: new Date(Date.now() - 30 * MINUTE) }).where(eq(schema.calls.id, overNow.call.id));
      const overCard = await confirmAtStripe(overNow.call.id, "pm_card_visa");
      await step(overNow.call.id, "pay-check", cust.jar);
      check("nor does one approved after the call's booked end", overCard.status === "requires_capture" && (await paymentOf(overNow.call.id)).status === "awaiting_payment", `${overCard.status} ${(await paymentOf(overNow.call.id)).status}`);
      // The helper's own job for calls that are over then closes that payment and lets the approval go at Stripe.
      await settleFinishedCalls(new Date());
      const closed = await paymentOf(overNow.call.id);
      check("and the helper closes it unpaid and lets the approval go at Stripe", closed.status === "closed_uncharged" && (await stripe().paymentIntents.retrieve(closed.stripePaymentIntentId!)).status === "canceled", closed.status);
      // "End call now": a card the bank approved before the press still counts, and the call's money settles by
      // itself (nothing waits for the founder); one approved after the press does not.
      const stopLater = await newCall(host.id, cust.id, { startsIn: 3, price: 2000, minutes: 10 });
      await step(stopLater.call.id, "pay", cust.jar);
      const beforeStop = await confirmAtStripe(stopLater.call.id, "pm_card_visa");
      await pause(1_500);
      await inTheRoomNow(await callRow(stopLater.call.id));
      const stopped = await asBrowser(`/api/calls/${stopLater.call.id}/end-now`, { jar: host.jar, body: {} });
      await step(stopLater.call.id, "pay-check", cust.jar);
      const reviewed = await paymentOf(stopLater.call.id);
      check("a card approved before the call was ended with \"End call now\" is kept, and nothing waits for the founder's review", beforeStop.status === "requires_capture" && stopped.status === 200 && reviewed.status === "held" && reviewed.needsReview === false, `${stopped.status} ${reviewed.status} ${reviewed.needsReview}`);
      const stopFirst = await newCall(host.id, cust.id, { startsIn: 3, price: 2000, minutes: 10 });
      await step(stopFirst.call.id, "pay", cust.jar);
      await inTheRoomNow(await callRow(stopFirst.call.id));
      const stoppedFirst = await asBrowser(`/api/calls/${stopFirst.call.id}/end-now`, { jar: host.jar, body: {} });
      await pause(1_500);
      const afterStop = await confirmAtStripe(stopFirst.call.id, "pm_card_visa");
      await step(stopFirst.call.id, "pay-check", cust.jar);
      check("one approved after the press does not count", stoppedFirst.status === 200 && afterStop.status === "requires_capture" && (await paymentOf(stopFirst.call.id)).status === "awaiting_payment", `${stoppedFirst.status} ${(await paymentOf(stopFirst.call.id)).status}`);
      // (A call paid from a membership has no card step: that refusal is in the one function both the website's
      // address and this one call, src/lib/payments/steps.ts. Making a member's call needs a whole membership with a
      // paid month, which the website's own member-calls-check sets up; it is not made again here.)
    }

    // ----------------------------------------------------------------------
    console.log("\n4. Cancelling");
    {
      const free = await newCall(host.id, cust.id, { startsIn: 6 * 60 });
      check("what cancelling was said to mean must come with the press", refusal(await step(free.call.id, "cancel", cust.jar)) === "not_valid" && refusal(await step(free.call.id, "cancel", cust.jar, { shown: "yes" })) === "not_valid" && (await callRow(free.call.id)).cancelledAt === null);
      check("nobody signed in, a stranger and a browser cannot cancel", refusal(await step(free.call.id, "cancel", undefined, { shown: "free" })) === "not_signed_in" && refusal(await step(free.call.id, "cancel", stranger.jar, { shown: "free" })) === "not_found" && refusal(await asBrowser(`/api/app/calls/${free.call.id}/cancel`, { jar: cust.jar, body: { shown: "free" } })) === "not_the_app" && (await callRow(free.call.id)).cancelledAt === null);
      const done = await step(free.call.id, "cancel", cust.jar, { shown: "free" });
      const page = done.json as AppCallPage;
      check("the customer cancels for free, and the answer is the page as it stands", done.status === 200 && page.state === "cancelled" && page.notice === "The call was cancelled. Nothing is charged." && page.cancel === null && (await callRow(free.call.id)).cancelledBy === "customer" && (await callRow(free.call.id)).cancelledLate === false, done.text.slice(0, 160));
      check("cancelled twice, it says so", sentence(await step(free.call.id, "cancel", cust.jar, { shown: "free" })) === "This call was already cancelled.");
      // The host cancels a call whose money is held: free, and the hold is let go.
      await db.update(schema.user).set({ pausedAt: now }).where(eq(schema.user.id, host.id));
      const byHost = await step(payable.call.id, "cancel", host.jar, { shown: "free" });
      await db.update(schema.user).set({ pausedAt: null }).where(eq(schema.user.id, host.id));
      check("the host cancels (a paused host too): free for the customer, and the hold is let go", byHost.status === 200 && (byHost.json as AppCallPage).state === "cancelled" && (await callRow(payable.call.id)).cancelledBy === "host" && (await callRow(payable.call.id)).cancelledLate === false && (await paymentOf(payable.call.id)).status !== "held", `${byHost.status} ${(await paymentOf(payable.call.id)).status}`);
      check("it says that the hold is being let go, and at Stripe it is", (byHost.json as AppCallPage).notice === "The call was cancelled. Nothing is charged, and the hold on the card is being let go." && (await stripe().paymentIntents.retrieve((await paymentOf(payable.call.id)).stripePaymentIntentId!)).status === "canceled", String((byHost.json as AppCallPage).notice));

      // Late: inside the host's hour, with the money held.
      const late = await newCall(host.id, cust.id, { startsIn: 30, price: 2000, minutes: 10, freeCancel: 60 });
      const lateStart = await step(late.call.id, "pay", cust.jar);
      const before = (await callPage(late.call.id, cust.jar)).body;
      check("before the money is held, cancelling is free whatever the hour (there is nothing to charge)", lateStart.status === 200 && before?.cancel?.shown === "free");
      await confirmAtStripe(late.call.id, "pm_card_visa");
      // The person was shown "free"; meanwhile the money was held, and the free hour is long over.
      const changed = await step(late.call.id, "cancel", cust.jar, { shown: "free" });
      check("cancelling that has turned from free to charged while the person was looking cancels nothing, and says so", refusal(changed) === "not_valid" && sentence(changed) === CHANGED && (await callRow(late.call.id)).cancelledAt === null && (await paymentOf(late.call.id)).status === "held", sentence(changed));
      const after = (await callPage(late.call.id, cust.jar)).body;
      check("the page then says what it means now", after?.cancel?.shown === "late_charge" && after.cancel.words === "Cancelling now is past the free period: the full $13.33 is charged. The host may choose to refund you.");
      const lateDone = await step(late.call.id, "cancel", cust.jar, { shown: "late_charge" });
      check("confirmed as shown, the late cancellation goes through, and says the price is charged", lateDone.status === 200 && (lateDone.json as AppCallPage).state === "cancelled" && (lateDone.json as AppCallPage).notice === "The call was cancelled after the free period, so the booked price is charged." && (await callRow(late.call.id)).cancelledLate === true, lateDone.text.slice(0, 160));
      const charged = await paymentOf(late.call.id);
      const taken = await stripe().paymentIntents.retrieve(charged.stripePaymentIntentId!);
      check("the late charge is the booked price, taken once at Stripe", charged.status === "charged" && charged.bookedCents === 1333 && taken.status === "succeeded" && taken.amount_received === 1333, `${charged.status} ${taken.status} ${taken.amount_received}`);
      // A call that cannot go ahead costs nothing to cancel (plans/45-phone-apps/09a-what-is-built-put-right.md,
      // decision 6). The same kind of call: inside the host's hour, with the money held. With a block between the
      // two (written straight into the database, so nothing has cancelled the call), the person who cancels it by
      // hand gets what the cancelling after a block would have given: nothing is taken.
      {
        const stuck = await newCall(host.id, cust.id, { startsIn: 30, price: 2000, minutes: 10, freeCancel: 60 });
        await step(stuck.call.id, "pay", cust.jar);
        await confirmAtStripe(stuck.call.id, "pm_card_visa");
        await step(stuck.call.id, "pay-check", cust.jar);
        const asItStands = (await callPage(stuck.call.id, cust.jar)).body;
        check("(without a block this very call costs the late charge, and its page says so)", (await paymentOf(stuck.call.id)).status === "held" && asItStands?.cancel?.shown === "late_charge" && asItStands.cancel.words === "Cancelling now is past the free period: the full $13.33 is charged. The host may choose to refund you.", JSON.stringify(asItStands?.cancel));
        await db.insert(schema.blocks).values({ blockerId: host.id, blockedId: cust.id });
        try {
          const quoted = (await callPage(stuck.call.id, cust.jar)).body;
          check("with a block between the two, the page says beforehand that cancelling is free, although the free hour is over and the money is held", quoted?.cancel?.shown === "free" && quoted.cancel.words === "Cancelling now is free. Nothing is charged." && (await callPage(stuck.call.id, host.jar)).body?.cancel?.shown === "free", JSON.stringify(quoted?.cancel));
          const webQuote = await asBrowser(`/calls/${stuck.call.id}`, { jar: cust.jar });
          check("the website's page says the same, and its form carries it", webQuote.status === 200 && formFields(webQuote.text, "callId")?.shown === "free", `${webQuote.status}`);
          const freed = await step(stuck.call.id, "cancel", cust.jar, { shown: "free" });
          const freedPage = freed.status === 200 ? (freed.json as AppCallPage) : null;
          const freedCall = await callRow(stuck.call.id);
          check("the customer cancels: it is cancelled as a free cancellation", freedPage?.state === "cancelled" && freedPage.notice === "The call was cancelled. Nothing is charged, and the hold on the card is being let go." && freedCall.cancelledAt !== null && freedCall.cancelledBy === "customer" && freedCall.cancelledLate === false, `${freed.status} ${freed.text.slice(0, 160)}`);
          const letGo = await paymentOf(stuck.call.id);
          const atStripe = await stripe().paymentIntents.retrieve(letGo.stripePaymentIntentId!);
          check("nothing is taken, and the hold is let go, here and at Stripe", letGo.status === "closed_uncharged" && (letGo.chargedCents ?? 0) === 0 && atStripe.status === "canceled" && atStripe.amount_received === 0, `${letGo.status} ${atStripe.status} ${atStripe.amount_received}`);
        } finally {
          await db.delete(schema.blocks).where(and(eq(schema.blocks.blockerId, host.id), eq(schema.blocks.blockedId, cust.id)));
        }
      }
      // The same for a host whose page was suspended: the step that suspends her cancels her coming calls at no charge,
      // and a customer who cancels one by hand first gets what it would have given. (Written straight into the
      // database, so nothing has cancelled the call.)
      {
        const hers = await newCall(host.id, cust.id, { startsIn: 30, price: 2000, minutes: 10, freeCancel: 60 });
        await step(hers.call.id, "pay", cust.jar);
        await confirmAtStripe(hers.call.id, "pm_card_visa");
        await step(hers.call.id, "pay-check", cust.jar);
        const before = (await callPage(hers.call.id, cust.jar)).body;
        await db.update(schema.hostProfiles).set({ status: "suspended" }).where(eq(schema.hostProfiles.userId, host.id));
        try {
          const quoted = (await callPage(hers.call.id, cust.jar)).body;
          check("a held call of a host whose page was suspended: late by the clock before, free to cancel once she is suspended", before?.cancel?.shown === "late_charge" && quoted?.cancel?.shown === "free", `${before?.cancel?.shown} ${quoted?.cancel?.shown}`);
          const freed = await step(hers.call.id, "cancel", cust.jar, { shown: "free" });
          const letGo = await paymentOf(hers.call.id);
          check("the customer cancels it: nothing is taken, and the hold is let go", freed.status === 200 && letGo.status === "closed_uncharged" && (letGo.chargedCents ?? 0) === 0, `${freed.status} ${letGo.status}`);
        } finally {
          await db.update(schema.hostProfiles).set({ status: "approved" }).where(eq(schema.hostProfiles.userId, host.id));
        }
      }
      // The free period ends while the cancelling waits its turn (here: for the call's own lock). What it means is
      // decided when it happens, not when the button was pressed: nothing is cancelled, and the person is told.
      const edge = await newCall(host.id, cust.id, { startsIn: 60 + 16 / 60, price: 2000, minutes: 10, freeCancel: 60 });
      await step(edge.call.id, "pay", cust.jar);
      await confirmAtStripe(edge.call.id, "pm_card_visa");
      await step(edge.call.id, "pay-check", cust.jar);
      const freeEnds = edge.call.startsAt.getTime() - 60 * MINUTE;
      const edgeShown = (await callPage(edge.call.id, cust.jar)).body?.cancel?.shown;
      let lockTaken = () => {};
      const locked = new Promise<void>((done) => (lockTaken = done));
      const holding = db.transaction(async (tx) => {
        await tx.select({ id: schema.calls.id }).from(schema.calls).where(eq(schema.calls.id, edge.call.id)).for("update");
        lockTaken();
        await pause(Math.max(0, freeEnds + 1_500 - Date.now()));
      });
      await locked;
      const inTime = Date.now() < freeEnds - 300;
      const waited = await step(edge.call.id, "cancel", cust.jar, { shown: "free" });
      await holding;
      check("a free cancellation that had to wait until the free period was over cancels nothing, and says so", edgeShown === "free" && inTime && refusal(waited) === "not_valid" && sentence(waited) === CHANGED && (await callRow(edge.call.id)).cancelledAt === null && (await paymentOf(edge.call.id)).status === "held", `shown ${edgeShown}, sent in time ${inTime}, ${waited.status} ${sentence(waited)}`);
      // The bank says yes while the cancelling waits its turn, and our own record has not heard of it yet. Stripe
      // is asked in the very step that cancels: the cancellation is not free any more, nothing is cancelled, and
      // the hold is written down (the host does not lose a charge that was hers).
      const gap = await newCall(host.id, cust.id, { startsIn: 35, price: 2000, minutes: 10, freeCancel: 60 });
      await step(gap.call.id, "pay", cust.jar);
      let gapHolder = 0;
      let gapLocked = () => {};
      let gapLetGo = () => {};
      const gapHeld = new Promise<void>((done) => (gapLocked = done));
      const gapUntil = new Promise<void>((done) => (gapLetGo = done));
      const gapHolding = db.transaction(async (tx) => {
        await tx.select({ id: schema.calls.id }).from(schema.calls).where(eq(schema.calls.id, gap.call.id)).for("update");
        gapHolder = await stepNumber(tx);
        gapLocked();
        await gapUntil;
      });
      await gapHeld;
      const gapCancel = step(gap.call.id, "cancel", cust.jar, { shown: "free" });
      let gapCard = { status: "", code: "not tried" };
      let gapWaited = false;
      try {
        // Only once the cancelling is seen waiting for the call's lock: the bank's yes, which our record does not hear of.
        gapWaited = await seenWaitingBehind(gapHolder);
        gapCard = await confirmAtStripe(gap.call.id, "pm_card_visa");
      } finally {
        gapLetGo();
      }
      await gapHolding;
      const gapAnswer = await gapCancel;
      check("a hold placed at the bank while the cancelling waited is found in the step that cancels: nothing is cancelled", gapWaited && gapCard.status === "requires_capture" && refusal(gapAnswer) === "not_valid" && sentence(gapAnswer) === CHANGED && (await callRow(gap.call.id)).cancelledAt === null && (await paymentOf(gap.call.id)).status === "held", `${gapCard.status} ${gapAnswer.status} ${sentence(gapAnswer)} ${(await paymentOf(gap.call.id)).status}`);
      // The helper cancels a call as "unpaid" only if it still is. Here the hold is written down while the helper's
      // cancellation is already under way and waiting for the call's lock (after it had read the payment as unpaid):
      // the call stands.
      const { cancelCall } = await import("../src/lib/payments/cancel");
      const { syncHold } = await import("../src/lib/payments/hold");
      const racing = await newCall(host.id, cust.id, { startsIn: 40, price: 2000, minutes: 10 });
      await step(racing.call.id, "pay", cust.jar);
      const racingCard = await confirmAtStripe(racing.call.id, "pm_card_visa");
      let raceHolder = 0;
      let raceLocked = () => {};
      let raceLetGo = () => {};
      const raceHeld = new Promise<void>((done) => (raceLocked = done));
      const raceUntil = new Promise<void>((done) => (raceLetGo = done));
      const raceHolding = db.transaction(async (tx) => {
        await tx.select({ id: schema.calls.id }).from(schema.calls).where(eq(schema.calls.id, racing.call.id)).for("update");
        raceHolder = await stepNumber(tx);
        raceLocked();
        await raceUntil;
      });
      await raceHeld;
      const unpaidBefore = await paymentOf(racing.call.id);
      const asUnpaidRun = cancelCall({ call: await callRow(racing.call.id), payment: unpaidBefore, by: "admin", now: new Date(), reason: "unpaid" }).then(
        () => "cancelled",
        (error: Error) => error.message,
      );
      let raceWaited = false;
      try {
        raceWaited = await seenWaitingBehind(raceHolder);
        await syncHold(unpaidBefore.id, new Date());
      } finally {
        raceLetGo();
      }
      await raceHolding;
      const asUnpaid = await asUnpaidRun;
      check("a call that was paid for while the helper's 'unpaid' cancellation waited is not cancelled", racingCard.status === "requires_capture" && unpaidBefore.status === "awaiting_payment" && raceWaited && asUnpaid === "This call has been paid for meanwhile, so it is not cancelled as unpaid." && (await callRow(racing.call.id)).cancelledAt === null && (await paymentOf(racing.call.id)).status === "held", `${raceWaited} ${asUnpaid}`);
      // A "no" for another reason (the call has started) does not undo a hold that the cancelling step itself found.
      const begun = await newCall(host.id, cust.id, { startsIn: 2, price: 2000, minutes: 10 });
      await step(begun.call.id, "pay", cust.jar);
      const begunCard = await confirmAtStripe(begun.call.id, "pm_card_visa");
      await db.update(schema.calls).set({ startsAt: new Date(Date.now() - MINUTE) }).where(eq(schema.calls.id, begun.call.id));
      const tooLate = await step(begun.call.id, "cancel", cust.jar, { shown: "free" });
      check("a hold found by a cancellation that is then refused for another reason stays written down", begunCard.status === "requires_capture" && sentence(tooLate) === "This call has started, so it can no longer be cancelled." && (await callRow(begun.call.id)).cancelledAt === null && (await paymentOf(begun.call.id)).status === "held", `${sentence(tooLate)} ${(await paymentOf(begun.call.id)).status}`);
      // The helper that closes a finished call's payment as "never paid" asked Stripe a moment before. If a hold was
      // written down in between, the payment is not closed and the hold is not let go (on a call stopped for safety
      // it belongs to the review); if it really is still unpaid, it is closed.
      const { releasePayment, NoLongerUnpaidError } = await import("../src/lib/payments/actions");
      const paidLate = await newCall(host.id, cust.id, { startsIn: 40, price: 2000, minutes: 10 });
      await step(paidLate.call.id, "pay", cust.jar);
      const lateBefore = await paymentOf(paidLate.call.id);
      await confirmAtStripe(paidLate.call.id, "pm_card_visa");
      await syncHold(lateBefore.id, new Date());
      const lateClose = await releasePayment({ paymentId: lateBefore.id, note: "The call ended without a payment.", unpaidWith: lateBefore.stripePaymentIntentId ?? null }).then(
        () => "closed",
        (error: Error) => (error instanceof NoLongerUnpaidError ? "no longer unpaid" : error.message),
      );
      const lateAfter = await paymentOf(paidLate.call.id);
      const lateAtStripe = await stripe().paymentIntents.retrieve(lateAfter.stripePaymentIntentId!);
      check("a hold written down after the helper's 'unpaid' answer is not let go by it", lateBefore.status === "awaiting_payment" && lateClose === "no longer unpaid" && lateAfter.status === "held" && lateAtStripe.status === "requires_capture", `${lateClose} ${lateAfter.status} ${lateAtStripe.status}`);
      const never = await newCall(host.id, cust.id, { startsIn: 40, price: 2000, minutes: 10 });
      await step(never.call.id, "pay", cust.jar);
      const neverBefore = await paymentOf(never.call.id);
      const otherStep = await releasePayment({ paymentId: neverBefore.id, note: "The call ended without a payment.", unpaidWith: "pi_another_card_step" }).then(
        () => "closed",
        (error: Error) => (error instanceof NoLongerUnpaidError ? "no longer unpaid" : error.message),
      );
      check("nor is a payment closed as unpaid when the answer was about another card step", otherStep === "no longer unpaid" && (await paymentOf(never.call.id)).status === "awaiting_payment", otherStep);
      await releasePayment({ paymentId: neverBefore.id, note: "The call ended without a payment.", unpaidWith: neverBefore.stripePaymentIntentId ?? null });
      check("a payment that is still unpaid on the same card step is closed", neverBefore.stripePaymentIntentId !== null && (await paymentOf(never.call.id)).status === "closed_uncharged");
      const neverTwice = await releasePayment({ paymentId: neverBefore.id, note: "The call ended without a payment.", unpaidWith: neverBefore.stripePaymentIntentId ?? null }).then(
        () => "closed",
        (error: Error) => (error instanceof NoLongerUnpaidError ? "no longer unpaid" : error.message),
      );
      check("a second helper that finds it already let go is told it is no longer unpaid", neverTwice === "no longer unpaid", neverTwice);
      // The same for a payment nobody ever started paying (no card step at Stripe): closed once; and when somebody
      // else has closed it meanwhile, the helper is told so instead of taking it for its own doing.
      const bare = await newCall(host.id, cust.id, { startsIn: 40, price: 2000, minutes: 10 });
      const bareBefore = await paymentOf(bare.call.id);
      const closeBare = () =>
        releasePayment({ paymentId: bareBefore.id, note: "The call ended without a payment.", unpaidWith: null }).then(
          () => "closed",
          (error: Error) => (error instanceof NoLongerUnpaidError ? "no longer unpaid" : error.message),
        );
      const bareOnce = await closeBare();
      const bareTwice = await closeBare();
      check("a payment without a card step is closed once, and a second helper is told it is no longer unpaid", bareBefore.stripePaymentIntentId === null && bareOnce === "closed" && bareTwice === "no longer unpaid" && (await paymentOf(bare.call.id)).status === "closed_uncharged", bareOnce + " " + bareTwice);
      // Shown as charged, but free by now (the hold fell away): cancelling as shown or cheaper always goes through.
      const cheaper = await newCall(host.id, cust.id, { startsIn: 45, price: 2000, minutes: 10, freeCancel: 60 });
      const cheaperDone = await step(cheaper.call.id, "cancel", cust.jar, { shown: "late_charge" });
      check("cancelling that costs less than was shown goes through", cheaperDone.status === 200 && (cheaperDone.json as AppCallPage).notice === "The call was cancelled. Nothing is charged.");
      // After the start.
      const started = await newCall(host.id, cust.id, { startsIn: -2, minutes: 30 });
      check("a call that has started cannot be cancelled", sentence(await step(started.call.id, "cancel", cust.jar, { shown: "free" })) === "This call has started, so it can no longer be cancelled." && (await callRow(started.call.id)).cancelledAt === null);
      // The website's own form carries what it showed, too.
      const web = await asBrowser(`/calls/${soon.call.id}`, { jar: cust.jar });
      const fields = formFields(web.text, "callId");
      check("the website's form carries what it showed", web.status === 200 && fields?.shown === "free" && fields.callId === soon.call.id, JSON.stringify(Object.keys(fields ?? {})));
      // The website's own button, pressed: once without saying what the page showed, once as the page sent it.
      const { shown: _left, ...withoutShown } = fields ?? {};
      void _left;
      const notSaid = await postForm(`/calls/${soon.call.id}`, withoutShown, cust.jar);
      check("the website's form sent without what it showed cancels nothing, and goes back to the call's page", notSaid.status === 303 && notSaid.to.startsWith(`/calls/${soon.call.id}?`) && (await callRow(soon.call.id)).cancelledAt === null, `${notSaid.status} ${notSaid.to}`);
      const said = await postForm(`/calls/${soon.call.id}`, fields ?? {}, cust.jar);
      check("sent as the page sent it, the call is cancelled, and the website goes on to its results", said.status === 303 && said.to.startsWith(`/calls/${soon.call.id}/results`) && (await callRow(soon.call.id)).cancelledBy === "customer", `${said.status} ${said.to}`);
    }

    // ----------------------------------------------------------------------
    console.log("\n6. While a pause, a closure or a block is not tidied up yet (part 09a)");
    {
      // (plans/45-phone-apps/09a-what-is-built-put-right.md, decision 6. A pause, a closure and a block are written
      // straight into the database here, so the step that cancels the calls of the people concerned has not run.)
      const CANNOT = "This call can no longer go ahead.";
      const setPaused = (userId: string, on: boolean) => db.update(schema.user).set({ pausedAt: on ? new Date() : null }).where(eq(schema.user.id, userId));
      const pageOf = async (id: string, jar: Jar) => (await callPage(id, jar)).body;
      const toPay = await newCall(host.id, cust.id, { startsIn: 25, price: 2000, minutes: 10 });
      const open = await newCall(host.id, cust.id, { startsIn: 200 });
      const over = await newCall(host.id, cust.id, { startsIn: -90, minutes: 30 });
      // A paid call more than 2 days ahead: the customer is told from when it can be paid for, the host that she waits.
      const farAhead = await newCall(host.id, cust.id, { startsIn: 4 * 24 * 60, price: 2000, minutes: 10 });
      const asThingsStand = async () =>
        (await pageOf(toPay.call.id, cust.jar))?.state === "pay" && (await pageOf(toPay.call.id, host.jar))?.state === "host_waits" && (await pageOf(farAhead.call.id, cust.jar))?.state === "too_early" && (await pageOf(farAhead.call.id, host.jar))?.state === "host_waits" && (await pageOf(open.call.id, cust.jar))?.state === "room" && (await pageOf(open.call.id, host.jar))?.state === "room";
      check("(as things stand: the pay step or its date for the customer, the host waiting for it, and the way to the room for both)", await asThingsStand());
      /** No step that would be refused: neither the pay step nor the way into the room, and one sentence in their place. Cancelling stays. */
      const stopped = (page: AppCallPage | null) => page !== null && page.state === "blocked" && page.words?.length === 1 && page.words[0] === CANNOT && page.small === null && page.pay === null && page.room === null && page.cancel !== null && page.afterEnd === null;
      /** Turned away at the room's door for the other person's pause or closure: the sentence, and the code "not_valid", which is what makes the phone read the room again. */
      const refusedAtTheDoor = async (id: string, jar: Jar) => {
        const reply = await step(id, "enter", jar);
        return reply.status === 400 && refusal(reply) === "not_valid" && sentence(reply) === "You cannot join this call right now.";
      };
      /**
       * ANOTHER call of the two, one that is over: its page still leads to "Report" and "Block". (The calls above, which
       * can no longer go ahead, are not over: their page has no "Report" and no "Block", now as before.) The page must
       * really have been read, and really be an ended call's.
       */
      const stillLeads = async (jar: Jar) => {
        const page = await pageOf(over.call.id, jar);
        const screen = await asApp(`/api/app/calls/${over.call.id}/ended`, { jar });
        const body = screen.status === 200 ? (screen.json as AppEndedScreen | null) : null;
        return page !== null && page.state === "ended" && page.afterEnd !== null && page.afterEnd.label !== "" && body !== null && Boolean(body.report?.label) && Boolean(body.block?.label);
      };
      try {
        // A paused person.
        await setPaused(cust.id, true);
        check("a paused customer is not offered the pay step, which the address refuses: the page says that the call can no longer go ahead", stopped(await pageOf(toPay.call.id, cust.jar)) && refusal(await step(toPay.call.id, "pay", cust.jar)) === "paused", JSON.stringify(await pageOf(toPay.call.id, cust.jar)).slice(0, 200));
        check("both people read the same about the unpaid call: the host is not told that she waits for a payment that cannot come", stopped(await pageOf(toPay.call.id, host.jar)));
        check("nor is the customer told from when a call far ahead can be paid for, or its host that she waits", stopped(await pageOf(farAhead.call.id, cust.jar)) && stopped(await pageOf(farAhead.call.id, host.jar)));
        check("nor is either of the two offered the way into a room nobody can enter", stopped(await pageOf(open.call.id, cust.jar)) && stopped(await pageOf(open.call.id, host.jar)) && refusal(await step(open.call.id, "enter", cust.jar)) === "paused" && (await refusedAtTheDoor(open.call.id, host.jar)));
        check('another call of theirs, one that is over, still leads to "Report" and "Block", for the paused person and for the other', (await stillLeads(cust.jar)) && (await stillLeads(host.jar)));
        await setPaused(cust.id, false);

        // Each of a blocked pair.
        await db.insert(schema.blocks).values({ blockerId: host.id, blockedId: cust.id });
        check("across a block neither of the two is offered the pay step or the way into the room, and both read the same", stopped(await pageOf(toPay.call.id, cust.jar)) && stopped(await pageOf(toPay.call.id, host.jar)) && stopped(await pageOf(farAhead.call.id, cust.jar)) && stopped(await pageOf(open.call.id, cust.jar)) && stopped(await pageOf(open.call.id, host.jar)));
        check("and the steps behind them refuse, in their own sentences", sentence(await step(toPay.call.id, "pay", cust.jar)) === "This call can no longer be paid for." && sentence(await step(open.call.id, "enter", host.jar)) === "This call has ended." && sentence(await step(open.call.id, "enter", cust.jar)) === "This call has ended." && (await paymentOf(toPay.call.id)).stripePaymentIntentId === null);
        check('another call of theirs, one that is over, still leads to "Report" and "Block" for each of the two', (await stillLeads(cust.jar)) && (await stillLeads(host.jar)));
        await db.delete(schema.blocks).where(and(eq(schema.blocks.blockerId, host.id), eq(schema.blocks.blockedId, cust.id)));

        // The other account closed a moment ago.
        await db.update(schema.user).set({ closedAt: new Date() }).where(eq(schema.user.id, host.id));
        const refusedHold = await step(toPay.call.id, "pay", cust.jar);
        check("a call's money is not held when the other account was closed: no pay step is offered, and the step refuses", stopped(await pageOf(toPay.call.id, cust.jar)) && refusal(refusedHold) === "not_valid" && sentence(refusedHold) === "This call can no longer be paid for." && (await paymentOf(toPay.call.id)).stripePaymentIntentId === null && (await paymentOf(toPay.call.id)).status === "awaiting_payment", `${refusedHold.status} ${sentence(refusedHold)}`);
        check("nor is its room offered or entered", stopped(await pageOf(open.call.id, cust.jar)) && (await refusedAtTheDoor(open.call.id, cust.jar)));
      } finally {
        await db.update(schema.user).set({ closedAt: null }).where(eq(schema.user.id, host.id));
        await setPaused(cust.id, false);
        await db.delete(schema.blocks).where(and(eq(schema.blocks.blockerId, host.id), eq(schema.blocks.blockedId, cust.id)));
      }
      check("with all of that lifted, the steps are offered as before", await asThingsStand());
    }

    // ----------------------------------------------------------------------
    console.log("\n7. \"Add to calendar\" on a booked call (plans/145, part 2a)");
    {
      const { fileKeyFor } = await import("../src/lib/calendar/button");
      /**
       * A booked call: a call with the request it came from, as the host's yes leaves them. (The calls above have no
       * request: they stand for the calls a check script makes, which go into no calendar.)
       */
      const bookedCall = async (options: { startsIn: number; cancelled?: boolean; source?: string; moves?: number }) => {
        const { call } = await newCall(host.id, cust.id, { startsIn: options.startsIn, cancelled: options.cancelled });
        const [booking] = await db
          .insert(schema.bookings)
          .values({ hostId: host.id, customerId: cust.id, startsAt: call.startsAt, endsAt: call.endsAt, lengthMinutes: 30, breakMinutes: 5, pricePer15Cents: 0, totalCents: 0, freeCancelMinutes: 0, stage: options.cancelled ? "cancelled" : "accepted", source: options.source ?? "customer", requestKey: randomUUID(), requestedAt: now, decidedAt: now, callId: call.id, moves: options.moves ?? 0 })
          .returning();
        return { call, bookingId: booking.id };
      };
      /** The file's address, asked by a browser with a sign-in, or by one with none (the phone's, which comes with a key). */
      const fileAt = async (path: string, jar?: Jar) => {
        const got = jar ? await asBrowser(path, { jar }) : await plain(path);
        return { got, file: got.status === 200 ? readCalendarFile(got.text) : null };
      };
      const nothing = async (path: string, jar?: Jar) => {
        const { got } = await fileAt(path, jar);
        return got.status === 404 && !got.text.includes("BEGIN:VCALENDAR");
      };
      const stamp = (at: Date) => at.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}Z$/, "Z");
      /** A text for a check's detail, with no key in it: a key that still holds is never printed. */
      const noKey = (text: string | undefined) => (text ?? "").replace(/key=[^"&\s]*/g, "key=…");
      /**
       * What the two links hand a calendar, as that calendar reads it: their decoded fields. (Not the raw answer:
       * there an "@" inside a link is written "%40", and the file's key is made of chance letters.)
       */
      const handed = (one: AppCallPage["calendar"]) => {
        const google = new URL(one?.google.address ?? "https://none.example").searchParams;
        const outlook = new URL(one?.outlook.address ?? "https://none.example").searchParams;
        return [google.get("text"), google.get("details"), google.get("location"), outlook.get("subject"), outlook.get("body"), outlook.get("location")].map((field) => field ?? "").join("\n");
      };

      // Moved twice already, so the file's count is 2.
      const { call: booked, bookingId } = await bookedCall({ startsIn: 3 * 24 * 60, moves: 2 });
      const address = `/calls/${booked.id}/calendar`;
      const webPage = `${BASE}/calls/${booked.id}`;
      const says = `To move or cancel this call, open it on ${APP_NAME}.\n${webPage}`;
      const want = { callId: booked.id, startsAt: booked.startsAt, minutes: 30, count: 2 };

      console.log("   …in the app's answer");
      const { reply, body } = await callPage(booked.id, cust.jar);
      const calendar = body?.calendar;
      check("a booked call that has not started has the button and its three choices, in the server's words, and no sentence beside them", reply.status === 200 && keys(calendar) === "button,file,google,notOpened,outlook" && calendar?.button === "Add to calendar" && calendar.google.label === "Google Calendar" && calendar.outlook.label === "Outlook" && calendar.file.label === "Apple Calendar or another (file)" && calendar.notOpened === "The calendar could not be opened on this phone. Please try again.", noKey(JSON.stringify(calendar)).slice(0, 200));
      const google = new URL(calendar?.google.address ?? "https://none.example");
      check("\"Google Calendar\" is Google's own \"new event\" page with the title, the time in world time, the sentence and the call's address", `${google.origin}${google.pathname}` === "https://calendar.google.com/calendar/render" && google.searchParams.get("action") === "TEMPLATE" && google.searchParams.get("text") === `Call with ${hostName} (${APP_NAME})` && google.searchParams.get("dates") === `${stamp(booked.startsAt)}/${stamp(booked.endsAt)}` && google.searchParams.get("details") === says && google.searchParams.get("location") === webPage, calendar?.google.address);
      const outlook = new URL(calendar?.outlook.address ?? "https://none.example");
      check("\"Outlook\" is Outlook's own, for a private account, with the same", `${outlook.origin}${outlook.pathname}` === "https://outlook.live.com/calendar/0/deeplink/compose" && outlook.searchParams.get("path") === "/calendar/action/compose" && outlook.searchParams.get("rru") === "addevent" && outlook.searchParams.get("subject") === `Call with ${hostName} (${APP_NAME})` && outlook.searchParams.get("startdt") === booked.startsAt.toISOString().replace(".000Z", "Z") && outlook.searchParams.get("enddt") === booked.endsAt.toISOString().replace(".000Z", "Z") && outlook.searchParams.get("body") === says && outlook.searchParams.get("location") === webPage, calendar?.outlook.address);
      // (An account id is never rewritten inside a link, so the whole answer is searched for one.)
      check("no account id, no email address and nothing about money travels in the two links", !reply.text.includes(host.id) && !reply.text.includes(cust.id) && handed(calendar).includes(`Call with ${hostName}`) && !handed(calendar).includes("@") && !/pay|paid|held|charge|price|\$|refund/i.test(handed(calendar)));
      const hers = (await callPage(booked.id, host.jar)).body?.calendar;
      check("the host has the same button, and her entry names the customer", hers?.button === "Add to calendar" && new URL(hers.google.address).searchParams.get("text") === `Call with ${cust.name} (${APP_NAME})` && new URL(hers.outlook.address).searchParams.get("subject") === `Call with ${cust.name} (${APP_NAME})`);

      console.log("   …the file, for the phone's browser: the app's key and no sign-in");
      const keyed = calendar?.file.page ?? "";
      check("the file's address in the app's answer is a page of this site with a key in it", new RegExp(`^/calls/${booked.id}/calendar\\?key=[0-9]{13}\\.[A-Za-z0-9_-]{43}$`).test(keyed), noKey(keyed));
      const byKey = await fileAt(keyed);
      check("with the key and no sign-in, the customer's own file comes as a download named call.ics, of the calendar kind, and is not kept on the way", byKey.got.status === 200 && byKey.got.headers["content-type"] === "text/calendar; charset=utf-8" && byKey.got.headers["content-disposition"] === 'attachment; filename="call.ics"' && String(byKey.got.headers["cache-control"]).includes("no-store"), `${byKey.got.status} ${byKey.got.headers["content-type"]} ${byKey.got.headers["content-disposition"]} ${byKey.got.headers["cache-control"]}`);
      check("it is a plain entry: his own number, the count of the moves, the host's name, no method, no sender, no guest, no address, no account id, nothing about money", isOwnEntry(byKey.file, { ...want, role: "customer", otherName: hostName }) && !byKey.got.text.includes(host.id) && !byKey.got.text.includes(cust.id), byKey.got.text.slice(0, 400));
      const herKeyed = hers?.file.page ?? "";
      const herByKey = await fileAt(herKeyed);
      check("the host's key opens the host's own file, which names the customer", herKeyed !== keyed && isOwnEntry(herByKey.file, { ...want, role: "host", otherName: cust.name }) && !herByKey.got.text.includes("@"), herByKey.got.text.slice(0, 400));
      check("a key opens its own person's file in any browser, also one that is signed in as somebody else", isOwnEntry((await fileAt(keyed, stranger.jar)).file, { ...want, role: "customer", otherName: hostName }) && isOwnEntry((await fileAt(keyed, host.jar)).file, { ...want, role: "customer", otherName: hostName }));
      const [until, mark] = keyed.split("key=")[1]?.split(".") ?? ["", ""];
      const other = await bookedCall({ startsIn: 4 * 24 * 60 });
      check("a key that was changed, cut short, made to last longer, or is none at all opens nothing", (await nothing(`${address}?key=${until}.${mark.slice(0, -2)}${mark.endsWith("AA") ? "BB" : "AA"}`)) && (await nothing(`${address}?key=${until}.${mark.slice(0, 20)}`)) && (await nothing(`${address}?key=${Number(until) + 3_600_000}.${mark}`)) && (await nothing(`${address}?key=`)) && (await nothing(`${address}?key=x`)));
      check("a key for one call opens nothing at another call of the same two people", await nothing(`/calls/${other.call.id}/calendar?key=${until}.${mark}`));
      // Keys made here with the server's own secret: a fresh one opens the file (so the next line means something), one made 6 minutes ago does not.
      const madeHere = (at: Date, userId = cust.id) => `${address}?key=${fileKeyFor(booked.id, userId, at)}`;
      check("a key is good for 5 minutes: one made 4 minutes ago opens the file, one made 6 minutes ago opens nothing", isOwnEntry((await fileAt(madeHere(new Date(Date.now() - 4 * MINUTE)))).file, { ...want, role: "customer", otherName: hostName }) && (await nothing(madeHere(new Date(Date.now() - 6 * MINUTE)))));
      check("a key made for somebody who is not one of the call's two people opens nothing", await nothing(madeHere(new Date(), stranger.id)));
      check("a key decides alone: a wrong one opens nothing also in the customer's own signed-in browser", await nothing(`${address}?key=x`, cust.jar));

      console.log("   …the file, for a browser that is signed in on the website");
      const web = await fileAt(address, cust.jar);
      check("the customer, signed in, gets his own file as a download named call.ics", web.got.status === 200 && web.got.headers["content-type"] === "text/calendar; charset=utf-8" && web.got.headers["content-disposition"] === 'attachment; filename="call.ics"' && String(web.got.headers["cache-control"]).includes("no-store") && isOwnEntry(web.file, { ...want, role: "customer", otherName: hostName }), `${web.got.status} ${web.got.text.slice(0, 300)}`);
      check("the host, signed in, gets her own", isOwnEntry((await fileAt(address, host.jar)).file, { ...want, role: "host", otherName: cust.name }));
      check("a third person and a visitor who is not signed in get \"not found\", for this call and for one that does not exist", (await nothing(address, stranger.jar)) && (await nothing(address)) && (await nothing(`/calls/${randomUUID()}/calendar`, cust.jar)) && (await nothing(`/calls/${randomUUID()}/calendar`)) && (await nothing("/calls/not-a-call/calendar", cust.jar)));

      console.log("   …a customer whose saved name is his own email address");
      await db.update(schema.user).set({ name: cust.email }).where(eq(schema.user.id, cust.id));
      try {
        const named = (await callPage(booked.id, host.jar)).body?.calendar;
        const namedFile = await fileAt(named?.file.page ?? "");
        check("the host's two links call him \"your customer\", and hold his address nowhere", new URL(named?.google.address ?? "https://none.example").searchParams.get("text") === `Call with your customer (${APP_NAME})` && new URL(named?.outlook.address ?? "https://none.example").searchParams.get("subject") === `Call with your customer (${APP_NAME})` && !handed(named).includes("@") && !handed(named).toLowerCase().includes(cust.email.toLowerCase()), handed(named).slice(0, 200));
        check("so does her file", isOwnEntry(namedFile.file, { ...want, role: "host", otherName: "your customer" }) && !namedFile.got.text.includes("@") && !namedFile.got.text.toLowerCase().includes(cust.email.toLowerCase()), namedFile.got.text.slice(0, 400));
      } finally {
        await db.update(schema.user).set({ name: cust.name }).where(eq(schema.user.id, cust.id));
      }

      console.log("   …which calls have the button");
      const has = async (id: string, jar: Jar) => (await callPage(id, jar)).body?.calendar !== undefined;
      const noButton = async (id: string) => !(await has(id, cust.jar)) && !(await has(id, host.jar)) && (await nothing(`/calls/${id}/calendar`, cust.jar)) && (await nothing(`/calls/${id}/calendar`, host.jar));
      const cancelled = await bookedCall({ startsIn: 3 * 24 * 60, cancelled: true });
      check("a cancelled call has no button and no file", (await callPage(cancelled.call.id, cust.jar)).body?.state === "cancelled" && (await noButton(cancelled.call.id)));
      check("nor does a key made while it stood open the file of a cancelled call", await nothing(`/calls/${cancelled.call.id}/calendar?key=${fileKeyFor(cancelled.call.id, cust.id, new Date())}`));
      const begun = await bookedCall({ startsIn: -2 });
      check("a call that has started has none", await noButton(begun.call.id));
      const callNow = await bookedCall({ startsIn: 1, source: "now" });
      check("a \"call now\" has none, also before it starts", (await callPage(callNow.call.id, cust.jar)).body?.state === "room" && (await noButton(callNow.call.id)));
      check("a call made by a check script, with no request behind it, has none", await noButton(farAhead.call.id));
      const [waits] = await db.insert(schema.bookings).values({ hostId: host.id, customerId: cust.id, startsAt: new Date(Date.now() + 5 * DAY), endsAt: new Date(Date.now() + 5 * DAY + 30 * MINUTE), lengthMinutes: 30, breakMinutes: 5, pricePer15Cents: 0, totalCents: 0, freeCancelMinutes: 0, stage: "waiting", requestKey: randomUUID(), requestedAt: now, respondBy: new Date(Date.now() + DAY) }).returning();
      check("a request that waits has no file: it is no call yet, and its own number opens nothing", waits.callId === null && (await nothing(`/calls/${waits.id}/calendar`, cust.jar)) && (await nothing(`/calls/${waits.id}/calendar`, host.jar)));

      console.log("   …on the website's page");
      const shown = await asBrowser(`/calls/${booked.id}`, { jar: cust.jar });
      check("the booked call's page has the button with its three choices: the two links open in a new tab, the file is a download", shown.status === 200 && shown.text.includes("data-add-to-calendar") && shown.text.includes(">Add to calendar<") && /<a href="https:\/\/calendar\.google\.com\/calendar\/render\?[^"]*" target="_blank" rel="noopener noreferrer"[^>]*data-calendar-choice="google"/.test(shown.text) && /<a href="https:\/\/outlook\.live\.com\/calendar\/0\/deeplink\/compose\?[^"]*" target="_blank" rel="noopener noreferrer"[^>]*data-calendar-choice="outlook"/.test(shown.text) && new RegExp(`<a href="${address}" download="call.ics"[^>]*data-calendar-choice="file"`).test(shown.text), `${shown.status}`);
      const gone = await asBrowser(`/calls/${cancelled.call.id}`, { jar: cust.jar });
      check("the cancelled call's page has none", gone.status === 200 && gone.text.includes("This call was cancelled.") && !gone.text.includes("data-add-to-calendar") && !gone.text.includes("Add to calendar"));
      const fromEmail = await asBrowser(`/bookings/${bookingId}`, { jar: cust.jar });
      check("the address in the customer's \"accepted\" email, the booking's own, leads on to the call's page, where the button is", [303, 307].includes(fromEmail.status) && String(fromEmail.headers.location) === `/calls/${booked.id}`, `${fromEmail.status} ${fromEmail.headers.location}`);
    }
  } finally {
    const ids = made.length ? made : ["-"];
    const mine = callIds.length ? callIds : [randomUUID()];
    const payments = await db.select({ id: schema.payments.id, intent: schema.payments.stripePaymentIntentId }).from(schema.payments).where(inArray(schema.payments.callId, mine));
    // Nothing of this run stays open at Stripe: a hold that is still there is let go.
    for (const payment of payments) if (payment.intent) await stripe().paymentIntents.cancel(payment.intent).catch(() => undefined);
    const paymentIds = payments.length ? payments.map((p) => p.id) : [randomUUID()];
    const quietly = async (what: Promise<unknown>) => what.catch((error: Error) => console.log(`  (could not remove something of this run: ${error.message.slice(0, 120)})`));
    await quietly(db.delete(schema.ledgerEntries).where(inArray(schema.ledgerEntries.paymentId, paymentIds)));
    await quietly(db.delete(schema.payoutFees).where(inArray(schema.payoutFees.paymentId, paymentIds)));
    await quietly(db.delete(schema.collectionItems).where(inArray(schema.collectionItems.paymentId, paymentIds)));
    await quietly(db.delete(schema.moneyOperations).where(inArray(schema.moneyOperations.paymentId, paymentIds)));
    await quietly(db.delete(schema.attendanceEvents).where(inArray(schema.attendanceEvents.callId, mine)));
    await quietly(db.delete(schema.payments).where(inArray(schema.payments.id, paymentIds)));
    // (The booked calls of step 7 came with a request each; so did the one request that waits.)
    await quietly(db.delete(schema.bookings).where(inArray(schema.bookings.hostId, ids)));
    await quietly(db.delete(schema.calls).where(inArray(schema.calls.id, mine)));
    for (const one of await db.select().from(schema.stripeCustomers).where(inArray(schema.stripeCustomers.userId, ids))) {
      const gone = await stripe()
        .customers.del(one.stripeCustomerId)
        .then(() => true)
        .catch((error: { code?: string }) => error?.code === "resource_missing");
      if (!gone) check(`the test customer ${one.stripeCustomerId} was removed at Stripe`, false, "remove it by hand in Stripe's test dashboard");
    }
    await quietly(db.delete(schema.stripeCustomers).where(inArray(schema.stripeCustomers.userId, ids)));
    await quietly(db.delete(schema.hostPhotos).where(inArray(schema.hostPhotos.userId, ids)));
    await quietly(db.delete(schema.hostProfiles).where(inArray(schema.hostProfiles.userId, ids)));
    await quietly(db.delete(schema.emailOutbox).where(like(schema.emailOutbox.to, `appcalls-${RUN}-%`)));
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
